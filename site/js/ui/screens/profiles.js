// Profiles: local nicknames only. Optional 4-digit PIN. Restores from a backup file or a Save Code.
import { h, btn, openDialog, confirmDialog, toast } from '../dom.js';
import { app, go, listProfiles, createProfile, openProfile, adoptRestored, topbar, rerender } from '../app.js';
import { closeStaleShows } from '../../core/game.js';
import { NICKNAME_RE } from '../../save/validate.js';
import { checkPin, authorizeReplacement } from '../../save/pin.js';
import { importInWorker } from '../../save/importer.js';
import { Store } from '../../save/store.js';
import { MAX_IMPORT_BYTES } from '../../save/validate.js';

export function pinPrompt({ title, text }) {
  return new Promise((resolve) => {
    const input = h('input', { type: 'password', inputmode: 'numeric', pattern: '[0-9]*', maxlength: '4', autocomplete: 'off', 'aria-label': '4-digit PIN', id: 'pin-input' });
    const err = h('p', { class: 'small', role: 'alert' });
    const d = openDialog({
      title,
      body: h('div', {}, h('p', {}, text), h('label', { class: 'field' }, h('span', {}, 'PIN'), input), err),
      actions: [
        { label: 'Cancel', value: null },
        { label: 'OK', kind: '', onClick: () => { if (!/^\d{4}$/.test(input.value)) { err.textContent = 'Enter four digits.'; return true; } resolve(input.value); return false; } },
      ],
      onClose: (v) => { if (v === null) resolve(null); },
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); d.box.querySelector('.actions .btn:last-child').click(); } });
    setTimeout(() => input.focus(), 50);
  });
}

async function choose(p) {
  let pin = null;
  if (p.hasPin) {
    pin = await pinPrompt({ title: `Open ${p.nickname}`, text: 'This profile has a PIN.' });
    if (pin === null) return;
  }
  const controller = new AbortController();
  const wait = openDialog({ title: 'Opening profile', body: h('p', {}, 'Checking your saved progress…'), actions:[{label:'Cancel',value:'cancel'}], onClose:v=>{if(v!=='done')controller.abort();} });
  const r = await openProfile(p.profileId, { pin, signal:controller.signal });
  wait.close('done');
  if (r.ok) { go('house'); return; }
  if (r.reason === 'pin') {
    openDialog({
      title: 'That PIN didn\'t match',
      body: h('div', {}, h('p', {}, 'Try again. If the PIN is forgotten, the only way forward is to start this profile over. Its progress can\'t be recovered, and that\'s on purpose.')),
      actions: [{ label: 'Try again', value: 'again', kind: '' }, { label: 'Forgot PIN: start over', value: 'forgot', kind: 'danger' }, { label: 'Cancel', value: null }],
      onClose: (v) => { if (v === 'again') choose(p); if (v === 'forgot') forgot(p); },
    });
  } else if (r.reason === 'other-tab') {
    openDialog({ title: 'Open in another tab', body: h('p', {}, 'This profile is open in another tab or window. Close it there, then try again here. Only one tab can change a save at a time.'), actions: [{ label: 'OK', kind: '' }] });
  } else if (r.reason === 'damaged') {
    damaged(p);
  } else if (r.reason !== 'cancelled') {
    toast('This profile could not be checked. Your save was kept; please try again.');
  }
}

async function forgot(p) {
  const ok = await confirmDialog({
    title: `Start ${p.nickname} over?`,
    text: ['Forgetting the PIN means starting over. This deletes this profile\'s shows, thread, wardrobe and Lookbook from this device.', 'A backup made before the PIN was set can still be restored. A backup made after it carries the same PIN.'],
    yes: 'Delete and start over', danger: true,
  });
  if (!ok) return;
  if (app.memoryOnly) app.memoryProfiles.delete(p.profileId); else app.store.remove(p.profileId);
  toast('Profile deleted. Make a new one to start over.');
  rerender();
}

async function damaged(p) {
  const r = await app.store.read(p.profileId);
  if (r.main?.valid) { choose({ profileId: p.profileId, nickname: r.main.profile.nickname, hasPin: !!r.main.profile.pin }); return; }
  if (Store.unchecked(r.main) || (!r.backup?.valid && Store.unchecked(r.backup))) { toast('This save could not be checked just now. It was kept; please try again.'); rerender(); return; }
  const hasBackup = r.backup && r.backup.valid;
  openDialog({
    title: 'This save is damaged',
    body: h('div', {}, h('p', {}, hasBackup ? 'The main save didn\'t pass its checks, but the backup save (your previous good save) did. You can switch to the whole backup. Anything after it is lost.' : 'The main save didn\'t pass its checks, and there is no good backup. If you have a backup file or Save Code, restore it from this screen.')),
    actions: [
      { label: 'Cancel', value: null },
      ...(hasBackup ? [{ label: 'Use the backup save', value: 'use', kind: '' }] : []),
      { label: 'Delete this damaged profile', value: 'delete', kind: 'danger' },
    ],
    onClose: async (v) => {
      if (v === 'delete') {
        const ok = await confirmDialog({ title: 'Delete this damaged profile?', text: 'This removes only the selected damaged profile and its local backup. Other profiles and downloaded backup files are kept.', yes: 'Delete damaged profile', danger: true });
        if (ok) { toast(app.store.remove(p.profileId) ? 'Damaged profile deleted.' : 'The profile could not be deleted.'); rerender(); }
        return;
      }
      if (v !== 'use') return;
      let pin = null;
      if (r.backup.profile.pin) {
        pin = await pinPrompt({ title: 'PIN needed', text: 'Enter this profile\'s PIN to use its backup save.' });
        if (pin === null) return;
        if (!(await checkPin(pin, r.backup.profile.pin))) { toast('That PIN didn\'t match.'); return; }
      }
      const o = await app.store.open(p.profileId);
      if (!o.ok) { toast('This profile is open in another tab.'); return; }
      const u = await app.store.useBackup(p.profileId, pin);
      if (!u.ok) { toast(u.reason === 'partial' ? 'Recovery could not finish and storage could not be rolled back. Keep your downloaded backup and reopen the game before trying again.' : 'The backup could not be restored. Your existing saves were kept.'); await app.store.close(); return; }
      adoptRestored(u.profile, u.versionClosed);
      toast('Switched to the backup save.');
      go('house');
    },
  });
}

async function newProfileDialog() {
  let creating = false; // one tap makes one profile, however long the first save takes
  const input = h('input', { type: 'text', maxlength: '24', autocomplete: 'off', id: 'nick', 'aria-describedby': 'nick-help' });
  const err = h('p', { class: 'small', role: 'alert' });
  openDialog({
    title: 'New profile',
    body: h('div', {},
      h('label', { class: 'field' }, h('span', {}, 'Nickname'), input),
      h('p', { id: 'nick-help', class: 'small muted' }, 'A nickname for this device only. Please don\'t use your real name. It never appears on photos you export.'),
      err),
    actions: [
      { label: 'Cancel', value: null },
      { label: 'Create', kind: '', onClick: (close) => {
        if (creating) return true;
        const v = input.value.trim();
        if (!NICKNAME_RE.test(v)) { err.textContent = 'Use 1 to 24 characters (no < or >).'; return true; }
        creating = true;
        createProfile(v).then((r) => {
          close();
          if (r.ok) go('avatar', { first: true });
          else toast(r.reason === 'quota' ? 'This device\'s storage is full.' : 'The profile couldn\'t be saved here.');
        });
        return true;
      } },
    ],
  });
  setTimeout(() => input.focus(), 50);
}

export async function runImport(text, { after } = {}) {
  const admission = app.admission;
  const initial = app.profile;
  const unchanged = () => !app.saving && !app.pending && !app.stale &&
    app.admission === admission && app.profile === initial;
  if (!unchanged()) {
    toast(app.pending ? 'Not saved yet. Try again from the banner.' : 'Please wait for the current save.');
    return;
  }
  if (text.length > MAX_IMPORT_BYTES) { toast('That file is too large to be a save. Nothing was changed.'); return; }
  const cancelBtn = h('p', { class: 'small muted' }, 'Checking the backup…');
  const job = importInWorker(text);
  const wait = openDialog({ title: 'Checking', body: cancelBtn, actions: [{ label: 'Cancel', value: 'cancel' }], onClose: (v) => { if (v !== 'done') job.cancel(); } });
  const res = await job.promise;
  wait.close('done');
  if (!unchanged()) return;
  if (!res.ok) {
    openDialog({ title: 'This backup wasn\'t restored', body: h('div', {}, h('p', {}, res.error.charAt(0).toUpperCase() + res.error.slice(1) + '.'), h('p', { class: 'small muted' }, 'Your existing saves were not touched.')), actions: [{ label: 'OK', kind: '' }] });
    return;
  }
  const s = res.summary;
  // A Store owns the active profile's writer session. A different destination
  // must be restored from Profiles, after the player has explicitly switched out.
  // Refuse before looking up or opening that destination, including failure paths.
  if (app.profile && app.profile.profileId !== s.profileId) {
    openDialog({ title: 'This backup belongs to another profile',
      body: h('p', {}, 'Your current profile is still open and safe to play. Return to the House, choose Switch profile, then restore this backup from the Profiles screen.'),
      actions: [{ label: 'OK', kind: '' }] });
    return;
  }
  const prior = app.memoryOnly ? app.memoryProfiles.get(s.profileId) : null;
  const stillCurrent = app.memoryOnly
    ? () => app.memoryProfiles.get(s.profileId) === prior
    : app.store.watchDestination(s.profileId);
  const existing = (await listProfiles()).find((p) => p.profileId === s.profileId);
  if (!unchanged()) return;
  if (existing?.status === 'unchecked') {
    toast('This save could not be checked just now. It was kept; please try again.');
    return;
  }
  const lines = [
    `Profile: ${s.nickname}`,
    `${s.shows} shows, ${s.attempts} walks, ${s.balance} thread, ${s.lookbook} Lookbook looks, ${s.owned} unlocked pieces, ${s.cards} cards.`,
    existing ? `This replaces the profile "${existing.nickname}" on this device as a whole snapshot. It keeps that profile's own PIN setting.` : 'This adds it as a new profile on this device.',
  ];
  const ok = await confirmDialog({ title: 'Restore this backup?', text: lines, yes: existing ? 'Replace and restore' : 'Restore', danger: !!existing });
  if (!ok || !unchanged()) return;
  const wasOpen = app.profile && app.profile.profileId === s.profileId;
  if (!app.memoryOnly && !wasOpen) {
    const o = await app.store.open(s.profileId);
    if (!o.ok) { toast('That profile is open in another tab. Nothing was changed.'); return; }
  }
  const release = async () => { if (!app.memoryOnly && !wasOpen) await app.store.close(); };
  if (!stillCurrent()) { await release(); toast('That profile changed. Please try again.'); return; }
  const stored = app.memoryOnly ? null : await app.store.read(s.profileId);
  if (stored && (Store.unchecked(stored.main) || (!stored.main?.valid && Store.unchecked(stored.backup)))) {
    await release();
    toast('This save could not be checked just now. It was kept; please try again.');
    return;
  }
  const local = stored && (stored.main?.valid ? stored.main : stored.backup?.valid ? stored.backup : null);
  const destination = app.memoryOnly ? app.memoryProfiles.get(s.profileId) : (local ? local.profile : null);
  let pin = null;
  if (destination && destination.pin) {
    pin = await pinPrompt({ title: 'PIN needed', text: `"${destination.nickname}" has a PIN. Enter it to replace that profile.` });
    if (pin === null) { await release(); return; }
  }
  const authorized = await authorizeReplacement(res.profile, destination, pin);
  if (!unchanged()) { await release(); return; }
  if (!authorized.ok) { await release(); toast('That PIN didn\'t match. Nothing was changed.'); return; }
  if (app.memoryOnly) {
    if (app.memoryProfiles.get(s.profileId) !== destination) { toast('That profile changed. Please try again.'); return; }
    const { profile, changed } = closeStaleShows(authorized.profile);
    app.memoryProfiles.set(s.profileId, profile);
    if (wasOpen) adoptRestored(profile, changed);
    toast('Restored for this session.');
    if (after) after(); else rerender();
    return;
  }
  const controller = new AbortController();
  const finalCheck = openDialog({ title: 'Preparing restore', body: h('p', {}, 'Checking the final save. Nothing is replaced until this finishes.'), actions: [{ label: 'Cancel', value: 'cancel' }], onClose: (v) => { if (v !== 'done') controller.abort(); } });
  const w = await app.store.restore(authorized.profile, { pin, signal: controller.signal, stillCurrent });
  finalCheck.close('done');
  if (!w.ok) {
    toast(w.reason === 'partial' ? 'Storage failed and recovery could not be verified. Keep your downloaded backup, close this game, and reopen it to inspect the saved profile.' : w.reason === 'pin' ? 'The destination PIN changed or did not match. Nothing was changed.' : w.reason === 'quota' ? 'This device\'s storage is full. Nothing was changed.' : 'The restore could not be completed. Nothing was changed.');
    if (!wasOpen) await app.store.close();
    return;
  }
  if (wasOpen) { adoptRestored(w.profile, w.versionClosed); } else await app.store.close();
  toast('Backup restored and saved.');
  if (after) after(); else rerender();
}

export function pickBackupFile(after) {
  const input = h('input', { type: 'file', accept: '.json,.txt,application/json,text/plain', class: 'visually-hidden', id: 'restore-file' });
  input.addEventListener('change', async () => {
    const f = input.files && input.files[0];
    input.remove();
    if (!f) return;
    if (f.size > MAX_IMPORT_BYTES) { toast('That file is too large to be a save. Nothing was changed.'); return; }
    const text = await f.text();
    runImport(text, { after });
  });
  document.body.append(input);
  input.click();
}

export function pasteCodeDialog(after) {
  const ta = h('textarea', { 'aria-label': 'Save Code or backup text', id: 'paste-code', spellcheck: 'false', autocapitalize: 'off' });
  openDialog({
    title: 'Paste a Save Code',
    body: h('div', {}, h('p', { class: 'small' }, 'Paste a Save Code (it starts with RTT1.) or the text of a backup file.'), ta),
    actions: [{ label: 'Cancel', value: null }, { label: 'Check and restore', kind: '', onClick: (close) => { const t = ta.value; close(); runImport(t, { after }); return true; } }],
  });
  setTimeout(() => ta.focus(), 50);
}

export function profilesScreen() {
  app.profileListController?.abort();
  const controller = new AbortController(); app.profileListController=controller;
  const rows = h('div', {class:'grid','aria-live':'polite'}, h('p', {}, 'Checking saved profiles…'));
  listProfiles({signal:controller.signal}).then(list=>{
    if(controller.signal.aborted || !rows.isConnected || app.screen!=='profiles')return;
    rows.replaceChildren(...(list.length ? list.map((p) => h('button', { type: 'button', class: 'tile', onclick: () => (p.status === 'ok' ? choose(p) : damaged(p)) },
      h('span', { class: 't' }, p.nickname || (p.status === 'unchecked' ? 'Save not checked yet' : 'Damaged save'), p.hasPin ? ' 🔒' : ''),
      h('span', { class: 'small muted' }, p.status === 'ok' ? 'Tap to play' : p.status === 'unchecked' ? 'Could not be checked just now. Tap to try again' : p.status === 'needs-backup' ? 'Main save damaged; a backup is available' : 'Could not validate; check recovery options'))) : [h('p',{class:'muted'},'No profiles on this device yet.')]));
  });
  return h('div', {},
    topbar('Profiles', { back: () => go('title'), thread: false }),
    h('main', { class: 'screen' },
      h('h2', {}, 'Who\'s styling?'),
      rows,
      h('div', { class: 'row', style: null }, btn('New profile', () => newProfileDialog(), { id: 'new-profile' })),
      h('h3', {}, 'Bring a save to this device'),
      h('div', { class: 'row' },
        btn('Restore backup from file', () => pickBackupFile(), { class: 'btn secondary', id: 'restore-file-btn' }),
        btn('Paste a Save Code', () => pasteCodeDialog(), { class: 'btn secondary', id: 'paste-code-btn' })),
      h('p', { class: 'small muted' }, 'Storage sharing between Safari and a Home Screen app varies by device and version. Use a backup file or Save Code if your progress does not appear in both.')));
}
