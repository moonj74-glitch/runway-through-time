// Local saves (Pitch v2 section 13). One JSON snapshot per profile, written with a single setItem and
// adopted only after the write is verified. The previous good snapshot is kept as the backup.
// One writer per profile: a Web Lock held for as long as the profile is open (or, where Web Locks are
// missing, a localStorage lease with a heartbeat, which is best-effort), plus saveSeq checks before every
// write and the storage event, which marks other tabs stale immediately. There is never any merging.
import { validateProfile } from './validate.js';
import { prepareRestoreInWorker } from './importer.js';
import { checkPin } from './pin.js';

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

  // Lock first, then authenticate and adopt the same exact current snapshot.
  async admit(id, pin = null) {
    const opened = await this.open(id);
    if (!opened.ok) return opened;
    const raw = this._get(keyMain(id)), loaded = this._parse(raw);
    if (!loaded?.valid) { await this.close(); return { ok: false, reason: 'damaged' }; }
    if (loaded.profile.pin && !(await checkPin(pin, loaded.profile.pin))) { await this.close(); return { ok: false, reason: 'pin' }; }
    if (this.stale || this._get(keyMain(id)) !== raw) { await this.close(); return { ok: false, reason: 'stale' }; }
    return { ok: true, profile: loaded.profile };
  }

  // Compensating transaction for the two localStorage records. Report partial mutation
  // explicitly if the storage provider refuses rollback; never claim nothing changed then.
  _replace(id, text, nextBackup) {
    const keys = [keyMain(id), keyBackup(id)];
    let before;
    try { before = keys.map(k => this.storage.getItem(k)); } catch { return { ok: false, reason: 'blocked' }; }
    const desired = [text, nextBackup === undefined ? before[1] : nextBackup];
    const put = (key, value) => value === null ? this.storage.removeItem(key) : this.storage.setItem(key, value);
    const matches = values => { try { return keys.every((k,i) => this.storage.getItem(k) === values[i]); } catch { return false; } };
    let reason = 'verify';
    try {
      if (desired[1] !== before[1]) put(keys[1], desired[1]);
      put(keys[0], desired[0]);
      if (matches(desired)) return { ok: true };
    } catch (e) { reason = e?.name === 'QuotaExceededError' ? 'quota' : 'blocked'; }
    for (let i = 0; i < keys.length; i++) {
      try { put(keys[i], before[i]); } catch { /* verified below */ }
    }
    return { ok: false, reason: matches(before) ? reason : 'partial' };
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
  // Failure rolls back both records; 'partial' explicitly means rollback could not be verified.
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
      const written = this._replace(id, text, curRaw != null && cur && validateProfile(cur).ok ? curRaw : undefined);
      if (!written.ok) return written;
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
  async useBackup(id, pin = null) {
    if (this.openId !== id || this.stale) return { ok: false, reason: 'not-open' };
    return this._withWriteLock(id, async () => {
      const mainRaw = this._get(keyMain(id)), backupRaw = this._get(keyBackup(id));
      if (this._parse(mainRaw)?.valid) return { ok: false, reason: 'stale' };
      const bak = this._parse(backupRaw);
      if (!bak?.valid) return { ok: false, reason: 'no-backup' };
      const ready = await prepareRestoreInWorker({ snapshot: bak.profile, mainRaw, backupRaw, writer: this.sessionId, pin });
      if (!ready.ok) return ready;
      if (this.stale || this._get(keyMain(id)) !== mainRaw || this._get(keyBackup(id)) !== backupRaw) return { ok: false, reason: 'stale' };
      const written = this._replace(id, ready.text, undefined);
      if (!written.ok) return written;
      this.lastSeq = ready.profile.saveSeq;
      return { ok: true, profile: ready.profile };
    });
  }

  // Final authentication, semantic validation and serialization stay in a bounded worker.
  async restore(snapshot, { pin = null, signal } = {}) {
    if (!snapshot || !/^p-[a-z0-9]+$/.test(snapshot.profileId)) return { ok: false, reason: 'invalid' };
    const id = snapshot.profileId;
    return this._withWriteLock(id, async () => {
      const mainRaw = this._get(keyMain(id)), backupRaw = this._get(keyBackup(id));
      const ready = await prepareRestoreInWorker({ snapshot, mainRaw, backupRaw, writer: this.sessionId, pin }, { signal });
      if (!ready.ok) return ready;
      if (signal?.aborted) return { ok: false, reason: 'cancelled' };
      if (this._get(keyMain(id)) !== mainRaw || this._get(keyBackup(id)) !== backupRaw || (this.openId === id && this.stale)) return { ok: false, reason: 'stale' };
      const { text, profile: next } = ready;
      const written = this._replace(id, text, ready.backupRaw === null ? undefined : ready.backupRaw);
      if (!written.ok) return written;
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
