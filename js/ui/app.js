// App state and flow. New state is built in memory, written, and adopted only after the write is verified.
// If a write fails, the result stays pending in memory with a banner and a retry; nothing is shown as paid.
import { Store, requestPersistence, newId } from '../save/store.js';
import { validateProfile, encodeBackup, encodeSaveCode, MAX_TEXT_BYTES } from '../save/validate.js';
import { checkPin } from '../save/pin.js';
import { validateInWorker } from '../save/importer.js';
import { closeStaleShows, newProfile, openShow } from '../core/game.js';
import { defaultAvatar, defaultSettings } from '../content/identity.js';
import { GAME_VERSION } from '../content/index.js';
import { h, btn, openDialog, toast, announce } from './dom.js';
import { unlockAudio, setVolumes, playTheme, stopMusic } from '../audio/music.js';

export const app = {
  store: null,
  profile: null,
  admission: 0,
  pending: null,
  memoryOnly: false,
  memoryProfiles: new Map(),
  stale: false,
  otherTab: false,
  persist: 'unknown',
  screen: 'title',
  params: {},
  screens: {},
  session: null,
  swWaiting: null,
  busy: false,
};

// ---------- profile state ----------

export function working() {
  return app.profile && app.pending?.profile.profileId === app.profile.profileId ? app.pending.profile : app.profile;
}

export function adoptProfile(profile, versionClosed = false) {
  app.admission++;
  app.profile = profile;
  app.pending = null;
  // Replacement is a new admission even if the profile ID has not changed.
  app.session = app.studio = app.avatarDraft = null;
  app.versionClosed = versionClosed;
  app.busy = false;
}

export function adoptRestored(profile, versionClosed) {
  adoptProfile(profile, versionClosed);
  applySettings(profile.settings);
  renderBanner();
}

export async function waitForSave() {
  while (app.savingPromise) await app.savingPromise.catch(() => {});
}

export function applySettings(settings = (app.profile && app.profile.settings) || defaultSettings()) {
  const root = document.documentElement;
  root.dataset.text = settings.textSize;
  const reduce = settings.reducedMotion === 'on' || (settings.reducedMotion === 'system' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  root.classList.toggle('reduce-motion', reduce);
  root.classList.toggle('motion-ok', settings.reducedMotion === 'off');
  root.classList.toggle('high-contrast', !!settings.highContrast);
  setVolumes({ music: settings.music, sfx: settings.sfx });
}

export function reducedMotion() {
  return document.documentElement.classList.contains('reduce-motion');
}

// Writes a whole new snapshot. Resolves { ok } and adopts it only after a verified write.
// What to tell the player when commit() did not save. A save refused because another one was still
// being written has already said "Please wait…" and kept nothing, so there is no banner to point to;
// only a pending result (kept in memory, shown in the banner) can be retried from the banner.
export function notSavedText(c) {
  if (!c || c.ok || c.reason === 'busy' || c.reason === 'stale' || c.reason === 'not-open') return null;
  return app.pending ? 'Not saved yet. Try again from the banner.' : 'Not saved yet.';
}

export async function commit(next, label = 'your progress') {
  if(app.saving) { toast('Please wait for the current save.'); return {ok:false,reason:'busy'}; }
  app.saving=true;
  app.savingPromise = commitReady(next, label);
  try { return await app.savingPromise; } finally { app.saving = false; app.savingPromise = null; }
}

async function commitReady(next, label) {
  const admission = app.admission, id = app.profile?.profileId;
  const current = () => app.admission === admission && app.profile?.profileId === id;
  if (!id || next.profileId !== id) return {ok:false,reason:'not-open'};
  if (app.stale) return { ok: false, reason: 'stale' };
  if (app.memoryOnly) {
    const checked = await validateInWorker(next);
    if (!current()) return {ok:false,reason:'not-open'};
    if (!checked.ok || JSON.stringify(next).length > MAX_TEXT_BYTES) {
      toast('This change could not be saved safely.');
      return {ok:false,reason:'invalid'};
    }
    app.profile = next;
    app.memoryProfiles.set(next.profileId, next);
    app.pending = null;
    renderBanner();
    return { ok: true, memory: true };
  }
  const res = await app.store.write(next);
  if (!current()) return {ok:false,reason:'not-open'};
  if (res.ok) {
    app.profile = res.profile;
    app.pending = null;
    renderBanner();
    return { ok: true };
  }
  if (res.reason === 'stale') {
    showStale();
    return { ok: false, reason: 'stale' };
  }
  // A rejected snapshot cannot be repaired by retrying or exporting it.
  // Retain any earlier, valid pending snapshot rather than replacing it.
  if (res.reason === 'invalid' || res.reason === 'not-open' || JSON.stringify(next).length > MAX_TEXT_BYTES) {
    toast('This change could not be saved safely.');
    return { ok: false, reason: res.reason === 'not-open' ? 'not-open' : 'invalid' };
  }
  app.pending = { profile: next, label, reason: res.reason };
  renderBanner();
  return { ok: false, reason: res.reason };
}

export async function retryPending() {
  if (!app.pending || working() !== app.pending.profile) return { ok: false, reason:'not-open' };
  const r = await commit(app.pending.profile, app.pending.label);
  if (r.ok) { toast('Saved.'); rerender(); }
  return r;
}

export function renderBanner() {
  const slot = document.getElementById('banner-slot');
  if (!slot) return;
  slot.replaceChildren();
  if (app.memoryOnly) {
    slot.append(h('div', { class: 'banner info', role: 'status' },
      h('span', {}, 'This browser isn\'t letting the game save. You can play, and Settings can still download a backup, but closing the page loses progress.')));
  }
  if (app.profile && app.pending?.profile.profileId === app.profile.profileId) {
    const why = app.pending.reason === 'quota' ? ' (this device\'s storage is full)' : '';
    slot.append(h('div', { class: 'banner', role: 'alert' },
      h('strong', {}, 'Not saved yet. '),
      h('span', {}, app.pending.reason === 'partial' ? 'Storage and its recovery copy could not be verified. Download a backup now before reopening this game.' : `Try again — closing this page now could lose this result${why}.`),
      btn('Try again', () => retryPending(), { class: 'btn small secondary' }),
      btn('Download backup', () => downloadBackup(working()), { class: 'btn small secondary' })));
  }
  if (app.swWaiting && app.screen === 'title') {
    slot.append(h('div', { class: 'banner info', role: 'status' },
      h('span', {}, 'An update is ready. It will apply the next time you open the game. '),
      btn('Update now', () => applyUpdate(), { class: 'btn small secondary' })));
  }
}

function showStale() {
  app.stale = true;
  const cover = h('div', { class: 'overlay', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'stale-t' },
    h('div', { class: 'dialog' },
      h('h2', { id: 'stale-t' }, 'This game changed in another tab'),
      h('p', {}, 'To keep your save safe, this tab has stopped. Reload to continue.'),
      h('div', { class: 'actions' }, btn('Reload', () => location.reload()))));
  // hide the game behind the notice so nothing from this profile stays on screen
  const main = document.getElementById('app');
  if (main) main.replaceChildren();
  document.body.append(cover);
}

// ---------- profiles ----------

export async function listProfiles(options) {
  if (app.memoryOnly) return [...app.memoryProfiles.values()].map((p) => ({ profileId: p.profileId, nickname: p.nickname, hasPin: !!p.pin, status: 'ok' }));
  return app.store.listProfiles(options);
}

export async function createProfile(nickname) {
  const p = newProfile({ profileId: newId('p', 6), nickname, avatar: defaultAvatar(), settings: defaultSettings() });
  if (app.memoryOnly) {
    app.memoryProfiles.set(p.profileId, p);
    adoptProfile(p);
    return { ok: true };
  }
  const w = await app.store.write(p, { create: true });
  if (!w.ok) return w;
  return openProfile(p.profileId);
}

// Opens a profile after its PIN (if any). Returns { ok } or { ok: false, reason }.
export async function openProfile(id, { pin = null, signal } = {}) {
  let loaded;
  if (app.memoryOnly) {
    loaded = app.memoryProfiles.get(id);
  } else {
    const admitted = await app.store.admit(id, pin, {signal});
    if (!admitted.ok) return admitted;
    loaded = admitted.profile;
  }
  if (!loaded) return { ok: false, reason: 'missing' };
  if(signal?.aborted) { if(!app.memoryOnly)await app.store.close(); return {ok:false,reason:'cancelled'}; }
  if (app.memoryOnly && loaded.pin) {
    const good = await checkPin(pin || '', loaded.pin);
    if (!good) return { ok: false, reason: 'pin' };
  }
  if (app.memoryOnly && app.memoryProfiles.get(id) !== loaded) return { ok: false, reason: 'stale' };
  adoptProfile(loaded);
  const { profile, changed } = closeStaleShows(loaded);
  if (changed) {
    await commit(profile, 'closing a show from an earlier version');
    app.versionClosed = true;
  }
  applySettings(app.profile.settings);
  return { ok: true };
}

// Returns false, with the profile still open, when a save that was being written turns out to have failed:
// the banner then offers another try. `drop` closes it whatever happens (the profile is being deleted).
export async function closeProfile({ drop = false } = {}) {
  if (app.savingPromise) {
    toast('Finishing your save…');
    await waitForSave();
  }
  if (!drop && app.pending && working() === app.pending.profile) {
    renderBanner();
    document.querySelectorAll('#banner-slot [role=alert] button')[0]?.focus();
    return false;
  }
  adoptProfile(null); // invalidate pending results before the first asynchronous boundary
  applySettings(defaultSettings());
  renderBanner();
  if (!app.memoryOnly && app.store) await app.store.close();
  return true;
}

export function currentOpenShow() {
  return app.profile ? openShow(working()) : null;
}

// ---------- backups ----------

export function backupText(profile) {
  return encodeBackup(profile, GAME_VERSION);
}

export function saveCode(profile) {
  return encodeSaveCode(profile, GAME_VERSION);
}

export function backupFileName() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `runway-through-time-backup-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}.json`;
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadBackup(profile) {
  if (!profile) return;
  downloadBlob(new Blob([backupText(profile)], { type: 'application/json' }), backupFileName());
  toast('Backup downloaded. It\'s plain text: anyone with the file can read or change it.');
}

export async function shareBackup(profile) {
  const file = new File([backupText(profile)], backupFileName(), { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Runway Through Time backup' });
      return true;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return true;
  }
  return false;
}

// ---------- navigation ----------

export function go(screen, params = {}) {
  if(screen !== 'profiles') app.profileListController?.abort();
  app.screen = screen;
  app.params = params;
  rerender();
  window.scrollTo(0, 0);
}

export function rerender() {
  if (app.stale) return;
  const root = document.getElementById('app');
  const fn = app.screens[app.screen];
  if (!root || !fn) return;
  const focusId = app.screen === 'settings' && root.contains(document.activeElement)
    ? document.activeElement.id : '';
  const el = fn(app, app.params);
  root.replaceChildren(el);
  renderBanner();
  if (focusId) {
    const replacement = document.getElementById(focusId);
    if (replacement && root.contains(replacement)) replacement.focus();
  }
  const heading = root.querySelector('h1, h2');
  if (heading && !root.contains(document.activeElement)) {
    heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
  }
}

export function topbar(title, { back = null, thread = true } = {}) {
  const p = app.profile;
  return h('header', { class: 'topbar' },
    back ? btn('‹ Back', back, { class: 'btn ghost small', 'aria-label': 'Back' }) : null,
    h('h1', { class: 'title' }, title),
    p && thread ? h('span', { class: 'thread', 'aria-label': `${p.balance} thread` }, `🧵 ${p.balance}`) : null);
}

// ---------- startup ----------

export async function boot(screens) {
  app.screens = screens;
  app.store = new Store({ onStale: () => showStale() });
  const probe = app.store.probe();
  // Exhausted capacity need not make existing readable profiles disappear.
  app.memoryOnly = !probe.ok && !(probe.reason === 'quota' && app.store.hasSaveKeys());
  app.storageProblem = probe.ok ? null : probe.reason;
  applySettings(defaultSettings());
  const unlock = () => unlockAudio();
  document.addEventListener('pointerdown', unlock, { capture: true });
  document.addEventListener('keydown', unlock, { capture: true });
  requestPersistence().then((r) => { app.persist = r; });
  window.addEventListener('pagehide', () => { if (app.store) { app.store.finishNow(); app.store.close(); } });
  // A phone may put a hidden page to sleep without another word.
  document.addEventListener('visibilitychange', () => { if (document.hidden && app.store) app.store.finishNow(); });
  // Safari and Firefox can bring a page back exactly as it was. Its profile was given up above, so take it again.
  window.addEventListener('pageshow', async (e) => {
    if (!e.persisted || app.memoryOnly || !app.profile || app.stale) return;
    while (app.savingPromise) await app.savingPromise.catch(() => {});
    if (!app.profile || app.store.openId) return;
    const r = await app.store.resume(app.profile);
    if (!r.ok) showStale();
  });
  go('title');
}

export function music(theme) {
  if (!app.profile || app.profile.settings.music === 0) { stopMusic(); return; }
  playTheme(theme);
}

// ---------- service worker updates ----------

export function setSwWaiting(reg) {
  app.swWaiting = reg;
  renderBanner();
}

function applyUpdate() {
  const reg = app.swWaiting;
  if (!reg || !reg.waiting) { location.reload(); return; }
  if (currentOpenShow()) {
    toast('Finish or leave your current show first. The update will apply next time you open the game.');
    return;
  }
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  reg.waiting.postMessage({ type: 'SKIP_WAITING' });
}

export { announce, validateProfile };
