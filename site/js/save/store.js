// Local saves (Pitch v2 section 13). One JSON snapshot per profile, written with a single setItem and
// adopted only after the write is verified. The previous good snapshot is kept as the backup.
// One writer per profile: a Web Lock held for as long as the profile is open (or, where Web Locks are
// missing, a localStorage lease with a heartbeat, which is best-effort), plus saveSeq checks before every
// write and the storage event, which marks other tabs stale immediately. There is never any merging.
import { prepareRestoreInWorker, prepareWriteInWorker, validateRawInWorker } from './importer.js';
import { prepareWrite } from './restore.js';
import { checkPin } from './pin.js';

export const NS = 'rtt1';
export const keyMain = (id) => `${NS}:profile:${id}`;
export const keyBackup = (id) => `${NS}:backup:${id}`;
const keyLease = (id) => `${NS}:lease:${id}`;
const LEASE_MS = 6000;
// localStorage returns null for an absent key. An exception is NOT absence.
const UNREADABLE = Symbol('unreadable');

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
    this._job = null; // the snapshot being written now, for finishNow()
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
    try { return this.storage ? this.storage.getItem(key) : UNREADABLE; } catch { return UNREADABLE; }
  }

  hasSaveKeys() {
    try {
      for (let i = 0; i < this.storage.length; i++) {
        if (/^rtt1:(profile|backup):p-[a-z0-9]+$/.test(this.storage.key(i))) return true;
      }
    } catch { /* inaccessible origin */ }
    return false;
  }

  _pair(id) {
    const mainRaw = this._get(keyMain(id)), backupRaw = this._get(keyBackup(id));
    return mainRaw === UNREADABLE || backupRaw === UNREADABLE ? null : { mainRaw, backupRaw };
  }

  // Keep the confirmation bound to both exact records, including absence.
  // Do not hold the profile lock while waiting for a human decision.
  watchDestination(id) {
    const seen = this._pair(id);
    return () => {
      const now = this._pair(id);
      return !!seen && !!now && seen.mainRaw === now.mainRaw && seen.backupRaw === now.backupRaw;
    };
  }

  async _parse(raw, id, options) {
    if (raw == null) return null;
    const v = await validateRawInWorker(raw, id, options);
    return v.ok ? { valid: true, profile: v.profile } : { valid: false, error: v.error, reason: v.reason, timeout: v.timeout };
  }

  // A check that could not finish says nothing about the save: it is never called damaged.
  static unchecked(r) {
    return !!r && !r.valid && (r.timeout || ['blocked', 'stale', 'timeout', 'worker', 'cancelled'].includes(r.reason));
  }

  async listProfiles(options) {
    const out = [];
    if (!this.storage) return out;
    let n = 0;
    try { n = this.storage.length; } catch { return out; }
    const ids = new Set();
    for (let i = 0; i < n; i++) {
      let k;
      try { k = this.storage.key(i); } catch { continue; }
      const m = k && k.match(/^rtt1:(profile|backup):(p-[a-z0-9]+)$/);
      if (m) ids.add(m[2]);
    }
    for (const id of [...ids].sort()) {
      if (options?.signal?.aborted) return [];
      const { main, backup: bak } = await this.read(id, options);
      if (main && main.valid) out.push({ profileId: id, nickname: main.profile.nickname, hasPin: !!main.profile.pin, status: 'ok' });
      else if (Store.unchecked(main) || (!bak?.valid && Store.unchecked(bak))) out.push({ profileId: id, nickname: bak?.valid ? bak.profile.nickname : null, hasPin: false, status: 'unchecked', error: (main || bak).error });
      else if (bak && bak.valid) out.push({ profileId: id, nickname: bak.profile.nickname, hasPin: !!bak.profile.pin, status: 'needs-backup', error: main ? main.error : 'missing' });
      else out.push({ profileId: id, nickname: null, hasPin: false, status: 'damaged', error: (main && main.error) || 'missing' });
    }
    return out;
  }

  async read(id, options) {
    const pair = this._pair(id);
    const unchecked = reason => ({ main: { valid:false,error:'Save changed. Try again.',reason }, backup:null });
    if (!pair) return unchecked('blocked');
    const { mainRaw, backupRaw } = pair;
    const main = await this._parse(mainRaw, id, options);
    const backup = await this._parse(backupRaw, id, options);
    const latest = this._pair(id);
    if (!latest) return unchecked('blocked');
    if (latest.mainRaw !== mainRaw || latest.backupRaw !== backupRaw) return unchecked('stale');
    return { main, backup };
  }

  // Claims the writer role for a profile. Returns { ok: true } or { ok: false, reason: 'other-tab' }.
  async open(id) {
    // Switching out must be explicit. Never discard a live writer session as a
    // side effect of another restore/open, even if UI actions overlap.
    if (this.openId || this._opening) return { ok: false, reason: 'other-tab' };
    this._opening = true;
    try {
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
      if (lease === UNREADABLE) return { ok: false, reason: 'blocked' };
      if (lease && lease.sessionId !== this.sessionId && now - lease.ts < LEASE_MS) return { ok: false, reason: 'other-tab' };
      this._writeLease(id);
      await new Promise((r) => setTimeout(r, 80));
      const mine = this._lease(id);
      if (!mine || mine.sessionId !== this.sessionId) return { ok: false, reason: 'other-tab' };
      this._heartbeat = setInterval(() => this._renewLease(id), 2000);
    }
    this.openId = id;
    this.lastSeq = null; // admission adopts a validated exact snapshot below
    return { ok: true };
    } finally { this._opening = false; }
  }

  async close() {
    if (this._release) { this._release(); this._release = null; }
    if (this._heartbeat) {
      clearInterval(this._heartbeat);
      this._heartbeat = null;
      try { if (this.openId && this._lease(this.openId)?.sessionId === this.sessionId) this.storage.removeItem(keyLease(this.openId)); } catch { /* ignore */ }
    }
    this.openId = null;
    this.lastSeq = null;
  }

  // Lock first, then authenticate and adopt the same exact current snapshot.
  async admit(id, pin = null, options) {
    const opened = await this.open(id);
    if (!opened.ok) return opened;
    if (options?.signal?.aborted) { await this.close(); return {ok:false,reason:'cancelled'}; }
    const raw = this._get(keyMain(id));
    if (raw === UNREADABLE) { await this.close(); return { ok: false, reason: 'blocked' }; }
    const loaded = await this._parse(raw, id, options);
    if (!loaded?.valid) { await this.close(); return { ok: false, reason: loaded?.reason === 'cancelled' ? 'cancelled' : Store.unchecked(loaded) ? 'timeout' : 'damaged' }; }
    if (loaded.profile.pin && !(await checkPin(pin, loaded.profile.pin))) { await this.close(); return { ok: false, reason: 'pin' }; }
    if (options?.signal?.aborted) { await this.close(); return {ok:false,reason:'cancelled'}; }
    const current = this._get(keyMain(id));
    if (this.stale || current !== raw) { await this.close(); return { ok: false, reason: current === UNREADABLE ? 'blocked' : 'stale' }; }
    this.lastSeq = loaded.profile.saveSeq;
    return { ok: true, profile: loaded.profile };
  }

  // A page that went to sleep gave up its profile. When the browser brings it back as it was, take the
  // profile again, but only if the save is still the one this page last wrote or opened.
  async resume(profile) {
    const id = profile.profileId;
    let opened = await this.open(id);
    for (let i = 0; i < 15 && !opened.ok; i++) { // the browser may still be letting go of this page's own lock
      await new Promise((r) => setTimeout(r, 100));
      if (this.openId) return { ok: true };
      opened = await this.open(id);
    }
    if (!opened.ok) return opened;
    const raw = this._get(keyMain(id));
    if (raw === UNREADABLE) { await this.close(); return { ok: false, reason: 'blocked' }; }
    const loaded = await this._parse(raw, id);
    if (!loaded?.valid || loaded.profile.saveSeq !== profile.saveSeq || loaded.profile.writer !== profile.writer || this.stale || this._get(keyMain(id)) !== raw) {
      await this.close();
      return { ok: false, reason: 'stale' };
    }
    this.lastSeq = loaded.profile.saveSeq;
    return { ok: true };
  }

  // Compensating transaction for the two localStorage records. Report partial mutation
  // explicitly if the storage provider refuses rollback; never claim nothing changed then.
  _replace(id, text, nextBackup, expected) {
    const keys = [keyMain(id), keyBackup(id)];
    let before;
    try { before = keys.map(k => this.storage.getItem(k)); } catch { return { ok: false, reason: 'blocked' }; }
    // Compare the very bytes used for rollback, not a separate earlier read.
    if (expected && (expected.mainRaw !== before[0] || expected.backupRaw !== before[1])) return { ok: false, reason: 'stale' };
    if (!this.locks && this._heartbeat && this.openId === id) {
      const lease = this._lease(id);
      if (lease === UNREADABLE) return { ok: false, reason: 'blocked' };
      if (lease?.sessionId !== this.sessionId) return { ok: false, reason: 'stale' };
    }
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
    const raw = this._get(keyLease(id));
    if (raw === UNREADABLE) return UNREADABLE;
    try { return JSON.parse(raw || 'null'); } catch { return null; }
  }

  _writeLease(id) {
    try { this.storage.setItem(keyLease(id), JSON.stringify({ sessionId: this.sessionId, ts: Date.now() })); } catch { /* ignore */ }
  }

  // A tab that slept past its lease may wake to find another tab playing this profile. The profile is
  // that tab's now: this one stops, and leaves the other tab's lease alone.
  _renewLease(id) {
    const lease = this._lease(id);
    if (lease === UNREADABLE) return;
    if (lease && lease.sessionId !== this.sessionId) {
      clearInterval(this._heartbeat);
      if (this.openId === id && !this.stale) this._markStale();
      return;
    }
    this._writeLease(id);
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
    const job = this._job = { profile, create, done: null };
    try { return await this._withWriteLock(id, async () => {
      if (job.done) return job.done;
      const pair = this._pair(id);
      if (!pair) return { ok: false, reason: 'blocked' };
      const { mainRaw, backupRaw } = pair;
      const ready = await prepareWriteInWorker({ profile, mainRaw, backupRaw, writer: this.sessionId, lastSeq: this.lastSeq, create });
      if (job.done) return job.done; // the page was left meanwhile, and finishNow() has written this snapshot
      if (!ready.ok) { if (ready.reason === 'stale') this._markStale(); return ready; }
      if(!create && this.openId !== id) return {ok:false,reason:'not-open'};
      if (this.stale) return { ok: false, reason: 'stale' };
      const next = ready.profile;
      const written = this._replace(id, ready.text, ready.backupRaw === null ? undefined : ready.backupRaw, pair);
      if (written.reason === 'stale') this._markStale();
      if (!written.ok) return written;
      if (this.openId === id || create) this.lastSeq = next.saveSeq;
      return { ok: true, profile: next };
    }); } finally { if (this._job === job) this._job = null; }
  }

  // The page is being left, or a phone puts it to sleep: the checking worker may never answer. A write that is
  // under way is then finished here and now, by the same checks, the same rollback and against the same records.
  finishNow() {
    const job = this._job;
    if (!job || job.done || this.stale || !this.storage) return false;
    const id = job.profile.profileId;
    if (!job.create && this.openId !== id) return false;
    const pair = this._pair(id);
    if (!pair) return false;
    const ready = prepareWrite({ profile: job.profile, ...pair, writer: this.sessionId, lastSeq: this.lastSeq, create: job.create });
    if (!ready.ok) return false;
    if (!this._replace(id, ready.text, ready.backupRaw === null ? undefined : ready.backupRaw, pair).ok) return false;
    if (this.openId === id || job.create) this.lastSeq = ready.profile.saveSeq;
    job.done = { ok: true, profile: ready.profile };
    return true;
  }

  // Replaces a damaged main save with the whole backup snapshot (never a partial merge).
  async useBackup(id, pin = null) {
    if (this.openId !== id || this.stale) return { ok: false, reason: 'not-open' };
    return this._withWriteLock(id, async () => {
      const pair = this._pair(id);
      if (!pair) return { ok: false, reason: 'blocked' };
      const { mainRaw, backupRaw } = pair;
      const main = await this._parse(mainRaw, id);
      if (Store.unchecked(main)) return { ok: false, reason: 'blocked' };
      if (main?.valid) return { ok: false, reason: 'stale' };
      const bak = await this._parse(backupRaw, id);
      if (!bak?.valid) return { ok: false, reason: 'no-backup' };
      const ready = await prepareRestoreInWorker({ snapshot: bak.profile, mainRaw, backupRaw, writer: this.sessionId, pin });
      if (!ready.ok) return ready;
      if (this.stale || this.openId !== id) return { ok: false, reason: 'stale' };
      const written = this._replace(id, ready.text, undefined, pair);
      if (!written.ok) return written;
      this.lastSeq = ready.profile.saveSeq;
      return { ok: true, profile: ready.profile, versionClosed: ready.versionClosed };
    });
  }

  // Final authentication, semantic validation and serialization stay in a bounded worker.
  async restore(snapshot, { pin = null, signal, stillCurrent } = {}) {
    if (!snapshot || !/^p-[a-z0-9]+$/.test(snapshot.profileId)) return { ok: false, reason: 'invalid' };
    const id = snapshot.profileId;
    const owner = this.openId;
    if (owner && owner !== id) return { ok: false, reason: 'not-open' };
    return this._withWriteLock(id, async () => {
      const pair = this._pair(id);
      if (!pair) return { ok: false, reason: 'blocked' };
      const { mainRaw, backupRaw } = pair;
      if (stillCurrent && !stillCurrent()) return { ok: false, reason: 'stale' };
      const ready = await prepareRestoreInWorker({ snapshot, mainRaw, backupRaw, writer: this.sessionId, pin }, { signal });
      if (!ready.ok) return ready;
      if (signal?.aborted) return { ok: false, reason: 'cancelled' };
      if (this.openId !== owner || (this.openId === id && this.stale)) return { ok: false, reason: 'stale' };
      const { text, profile: next } = ready;
      const written = this._replace(id, text, ready.backupRaw === null ? undefined : ready.backupRaw, pair);
      if (!written.ok) return written;
      if (this.openId === id) this.lastSeq = next.saveSeq;
      return { ok: true, profile: next, versionClosed: ready.versionClosed };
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
