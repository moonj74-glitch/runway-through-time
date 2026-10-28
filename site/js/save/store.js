// Local saves (Pitch v2 section 13). One JSON snapshot per profile, written with a single setItem and
// adopted only after the write is verified. The previous good snapshot is kept as the backup.
// One writer per profile: a Web Lock held for as long as the profile is open (or, where Web Locks are
// missing, a localStorage lease with a heartbeat, which is best-effort), plus saveSeq checks before every
// write and the storage event, which marks other tabs stale immediately. There is never any merging.
import { validateProfile } from './validate.js';

export const NS = 'rtt1';
export const keyMain = (id) => `${NS}:profile:${id}`;
export const keyBackup = (id) => `${NS}:backup:${id}`;
const keyLease = (id) => `${NS}:lease:${id}`;
const LEASE_MS = 6000;

export function newId(prefix, bytes = 6) {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return `${prefix}-${[...b].map((x) => x.toString(36).padStart(2, '0')).join('').slice(0, bytes * 2)}`;
}

export class Store {
  constructor({ storage, locks, sessionId, onStale } = {}) {
    try { this.storage = storage ?? globalThis.localStorage; } catch { this.storage = null; }
    this.locks = locks === undefined ? (globalThis.navigator && navigator.locks) || null : locks;
    this.sessionId = sessionId || newId('t', 6);
    this.onStale = onStale || (() => {});
    this.openId = null;
    this.lastSeq = null;
    this.stale = false;
    this._release = null;
    this._heartbeat = null;
    if (typeof window !== 'undefined') window.addEventListener('storage', (e) => this._onStorage(e));
  }

  // Can we write at all? (Private browsing, blocked storage and full quotas all show up here.)
  probe() {
    if (!this.storage) return { ok: false, reason: 'no-storage' };
    try {
      const k = `${NS}:probe`;
      this.storage.setItem(k, '1');
      this.storage.removeItem(k);
      return { ok: true };
    } catch (e) {
      return { ok: false, reason: e && e.name === 'QuotaExceededError' ? 'quota' : 'blocked' };
    }
  }

  _get(key) {
    try { return this.storage ? this.storage.getItem(key) : null; } catch { return null; }
  }

  _parse(raw) {
    if (raw == null) return null;
    try {
      if (raw.length > 1_500_000) return { valid: false, error: 'too large' };
      const v = validateProfile(JSON.parse(raw));
      return v.ok ? { valid: true, profile: v.profile } : { valid: false, error: v.error };
    } catch {
      return { valid: false, error: 'unreadable' };
    }
  }

  listProfiles() {
    const out = [];
    if (!this.storage) return out;
    let n = 0;
    try { n = this.storage.length; } catch { return out; }
    const ids = new Set();
    for (let i = 0; i < n; i++) {
      const k = this.storage.key(i);
      const m = k && k.match(/^rtt1:(profile|backup):(p-[a-z0-9]+)$/);
      if (m) ids.add(m[2]);
    }
    for (const id of [...ids].sort()) {
      const main = this._parse(this._get(keyMain(id)));
      const bak = this._parse(this._get(keyBackup(id)));
      if (main && main.valid) out.push({ profileId: id, nickname: main.profile.nickname, hasPin: !!main.profile.pin, status: 'ok' });
      else if (bak && bak.valid) out.push({ profileId: id, nickname: bak.profile.nickname, hasPin: !!bak.profile.pin, status: 'needs-backup', error: main ? main.error : 'missing' });
      else out.push({ profileId: id, nickname: null, hasPin: false, status: 'damaged', error: (main && main.error) || 'missing' });
    }
    return out;
  }

  read(id) {
    return { main: this._parse(this._get(keyMain(id))), backup: this._parse(this._get(keyBackup(id))) };
  }

  // Claims the writer role for a profile. Returns { ok: true } or { ok: false, reason: 'other-tab' }.
  async open(id) {
    await this.close();
    this.stale = false;
    if (this.locks) {
      const got = await new Promise((resolve) => {
        this.locks.request(`${NS}-profile-${id}`, { ifAvailable: true }, (lock) => {
          if (!lock) { resolve(false); return undefined; }
          resolve(true);
          return new Promise((release) => { this._release = release; });
        }).catch(() => resolve(false));
      });
      if (!got) return { ok: false, reason: 'other-tab' };
    } else {
      const now = Date.now();
      const lease = this._lease(id);
      if (lease && lease.sessionId !== this.sessionId && now - lease.ts < LEASE_MS) return { ok: false, reason: 'other-tab' };
      this._writeLease(id);
      await new Promise((r) => setTimeout(r, 80));
      const mine = this._lease(id);
      if (!mine || mine.sessionId !== this.sessionId) return { ok: false, reason: 'other-tab' };
      this._heartbeat = setInterval(() => this._writeLease(id), 2000);
    }
    this.openId = id;
    const cur = this.read(id).main;
    this.lastSeq = cur && cur.valid ? cur.profile.saveSeq : null;
    return { ok: true };
  }

  async close() {
    if (this._release) { this._release(); this._release = null; }
    if (this._heartbeat) {
      clearInterval(this._heartbeat);
      this._heartbeat = null;
      try { if (this.openId) this.storage.removeItem(keyLease(this.openId)); } catch { /* ignore */ }
    }
    this.openId = null;
    this.lastSeq = null;
  }

  _lease(id) {
    try { return JSON.parse(this._get(keyLease(id)) || 'null'); } catch { return null; }
  }

  _writeLease(id) {
    try { this.storage.setItem(keyLease(id), JSON.stringify({ sessionId: this.sessionId, ts: Date.now() })); } catch { /* ignore */ }
  }

  _onStorage(e) {
    if (!this.openId || this.stale) return;
    if (e.key === null || e.key === keyMain(this.openId)) {
      let seq = null;
      let writer = null;
      try { const p = JSON.parse(e.newValue); seq = p.saveSeq; writer = p.writer; } catch { /* deleted or unreadable */ }
      if (writer !== this.sessionId || seq !== this.lastSeq) this._markStale();
    }
  }

  _markStale() {
    this.stale = true;
    this.onStale();
  }

  async _withWriteLock(id, fn) {
    if (this.locks) return this.locks.request(`${NS}-write-${id}`, fn);
    return fn();
  }

  // Writes a whole snapshot. On success returns { ok: true, profile } (the adopted snapshot with its new saveSeq).
  // Failure leaves storage as it was: { ok: false, reason: 'stale' | 'quota' | 'blocked' | 'verify' | 'not-open' }.
  async write(profile, { create = false } = {}) {
    if (this.stale) return { ok: false, reason: 'stale' };
    if (!this.storage) return { ok: false, reason: 'blocked' };
    const id = profile.profileId;
    if (!create && this.openId !== id) return { ok: false, reason: 'not-open' };
    return this._withWriteLock(id, async () => {
      const curRaw = this._get(keyMain(id));
      let cur = null;
      if (curRaw != null) {
        try { cur = JSON.parse(curRaw); } catch { cur = null; }
      }
      const storedSeq = cur && Number.isSafeInteger(cur.saveSeq) ? cur.saveSeq : null;
      if (create) {
        if (curRaw != null) return { ok: false, reason: 'exists' };
      } else if (storedSeq !== this.lastSeq) {
        this._markStale();
        return { ok: false, reason: 'stale' };
      }
      const next = { ...profile, saveSeq: (storedSeq ?? 0) + 1, writer: this.sessionId };
      if (!validateProfile(next).ok) return { ok: false, reason: 'invalid' };
      const text = JSON.stringify(next);
      try {
        if (curRaw != null && cur && validateProfile(cur).ok) this.storage.setItem(keyBackup(id), curRaw);
        this.storage.setItem(keyMain(id), text);
      } catch (e) {
        return { ok: false, reason: e && e.name === 'QuotaExceededError' ? 'quota' : 'blocked' };
      }
      if (this._get(keyMain(id)) !== text) return { ok: false, reason: 'verify' };
      if (this.openId === id || create) this.lastSeq = next.saveSeq;
      return { ok: true, profile: next };
    });
  }

  // Keeps the backup snapshot's PIN in step with the main save, so an older backup can't undo a new PIN.
  alignBackupPin(id, pin) {
    const bak = this.read(id).backup;
    if (!bak || !bak.valid) return;
    try { this.storage.setItem(keyBackup(id), JSON.stringify({ ...bak.profile, pin })); } catch { /* the main save already holds the PIN */ }
  }

  // Replaces a damaged main save with the whole backup snapshot (never a partial merge).
  async useBackup(id, keepPin) {
    const bak = this.read(id).backup;
    if (!bak || !bak.valid) return { ok: false, reason: 'no-backup' };
    const curRaw = this._get(keyMain(id));
    let seq = 0;
    try { seq = JSON.parse(curRaw).saveSeq || 0; } catch { /* damaged */ }
    const next = { ...bak.profile, saveSeq: Math.max(seq, bak.profile.saveSeq) + 1, writer: this.sessionId, ...(keepPin !== undefined ? { pin: keepPin } : {}) };
    if (!validateProfile(next).ok) return { ok: false, reason: 'invalid' };
    const text = JSON.stringify(next);
    try { this.storage.setItem(keyMain(id), text); } catch (e) { return { ok: false, reason: e && e.name === 'QuotaExceededError' ? 'quota' : 'blocked' }; }
    if (this._get(keyMain(id)) !== text) return { ok: false, reason: 'verify' };
    if (this.openId === id) this.lastSeq = next.saveSeq;
    return { ok: true, profile: next };
  }

  // Restores a validated snapshot as a whole. If a profile with this ID exists it is replaced, keeping
  // that destination's own PIN setting; the caller must already have checked the destination's PIN.
  async restore(snapshot) {
    if (!validateProfile(snapshot).ok) return { ok: false, reason: 'invalid' };
    const id = snapshot.profileId;
    const existing = this.read(id).main;
    const pin = existing && existing.valid ? existing.profile.pin : snapshot.pin;
    return this._withWriteLock(id, async () => {
      const curRaw = this._get(keyMain(id));
      let seq = 0;
      try { seq = JSON.parse(curRaw).saveSeq || 0; } catch { /* none or damaged */ }
      const next = { ...snapshot, pin, saveSeq: Math.max(seq, snapshot.saveSeq) + 1, writer: this.sessionId };
      if (!validateProfile(next).ok) return { ok: false, reason: 'invalid' };
      const text = JSON.stringify(next);
      try {
        if (existing && existing.valid) this.storage.setItem(keyBackup(id), curRaw);
        this.storage.setItem(keyMain(id), text);
      } catch (e) {
        return { ok: false, reason: e && e.name === 'QuotaExceededError' ? 'quota' : 'blocked' };
      }
      const check = this._get(keyMain(id));
      if (check !== text || !validateProfile(JSON.parse(check)).ok) return { ok: false, reason: 'verify' };
      if (this.openId === id) this.lastSeq = next.saveSeq;
      return { ok: true, profile: next };
    });
  }

  remove(id) {
    try {
      this.storage.removeItem(keyMain(id));
      this.storage.removeItem(keyBackup(id));
      this.storage.removeItem(keyLease(id));
      return true;
    } catch {
      return false;
    }
  }
}

export async function requestPersistence() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      const already = navigator.storage.persisted ? await navigator.storage.persisted() : false;
      if (already) return 'granted';
      return (await navigator.storage.persist()) ? 'granted' : 'denied';
    }
  } catch { /* unsupported */ }
  return 'unsupported';
}
