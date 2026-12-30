// Settings and saves. Backup download and restore sit at the top. Exports are private plain text.
import { h, btn, openDialog, confirmDialog, toast } from '../dom.js';
import { app, go, working, commit, topbar, applySettings, downloadBackup, shareBackup, saveCode, closeProfile, rerender, notSavedText } from '../app.js';
import { clone } from '../../core/game.js';
import { hashPin, checkPin } from '../../save/pin.js';
import { pinPrompt, pickBackupFile, pasteCodeDialog } from './profiles.js';
import { GAME_VERSION, CONTENT_VERSION } from '../../content/index.js';
import { SCORER_VERSION } from '../../core/scorer.js';
import { audioState } from '../../audio/music.js';

async function updateSettings(mut) {
  const next = clone(working());
  mut(next.settings);
  const r = await commit(next, 'your settings');
  applySettings(working().settings);
  const msg = notSavedText(r);
  if (msg) toast(msg);
}

function slider(label, key, min, max) {
  const s = working().settings;
  const out = h('output', {}, String(s[key]));
  const input = h('input', { type: 'range', min: String(min), max: String(max), step: '1', value: String(s[key]), id: `set-${key}` });
  input.addEventListener('input', () => { out.textContent = input.value; });
  input.addEventListener('change', () => updateSettings((st) => { st[key] = Number(input.value); }));
  return h('div', { class: 'field' },
    h('span', {}, h('label', { for: input.id }, label), ': ', out), input);
}

function choice(label, key, options) {
  const s = working().settings;
  const wrap = h('div', { class: 'opt-grid', role: 'group', 'aria-label': label });
  for (const [val, text] of options) {
    const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(s[key] === val), id: `set-${key}-${val}` }, text);
    b.addEventListener('click', async () => { await updateSettings((st) => { st[key] = val; }); rerender(); });
    wrap.append(b);
  }
  return h('div', {}, h('h3', {}, label), wrap);
}

function toggle(label, key) {
  const s = working().settings;
  const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(!!s[key]), id: `set-${key}` }, s[key] ? 'On' : 'Off');
  b.setAttribute('aria-label', label);
  b.addEventListener('click', async () => { await updateSettings((st) => { st[key] = !st[key]; }); rerender(); });
  return h('div', { class: 'switch' }, h('span', {}, label), b);
}

async function setPinFlow() {
  const p = working();
  if (p.pin) {
    const cur = await pinPrompt({ title: 'Current PIN', text: 'Enter the current PIN first.' });
    if (cur === null) return;
    if (!(await checkPin(cur, p.pin))) { toast('That PIN didn\'t match.'); return; }
  }
  const a = await pinPrompt({ title: p.pin ? 'New PIN' : 'Set a PIN', text: 'Choose four digits. This is a light lock for a shared device, not encryption: backups stay readable, and anyone with a backup file can remove the PIN from it. If you forget it, the only way forward is to start this profile over.' });
  if (a === null) return;
  const b = await pinPrompt({ title: 'Confirm PIN', text: 'Enter the same four digits again.' });
  if (b === null) return;
  if (a !== b) { toast('Those didn\'t match. No PIN was set.'); return; }
  const next = clone(working());
  next.pin = await hashPin(a);
  const r = await commit(next, 'your PIN');
  const msg = r.ok ? 'PIN saved.' : notSavedText(r);
  if (msg) toast(msg);
  rerender();
}

async function removePinFlow() {
  const p = working();
  const cur = await pinPrompt({ title: 'Remove PIN', text: 'Enter the current PIN to remove it.' });
  if (cur === null) return;
  if (!(await checkPin(cur, p.pin))) { toast('That PIN didn\'t match.'); return; }
  const next = clone(working());
  next.pin = null;
  const r = await commit(next, 'your PIN');
  const msg = r.ok ? 'PIN removed.' : notSavedText(r);
  if (msg) toast(msg);
  rerender();
}

function codeDialog() {
  const code = saveCode(working());
  const ta = h('textarea', { readonly: true, 'aria-label': 'Your Save Code', id: 'save-code' }, code);
  openDialog({
    title: 'Your Save Code',
    body: h('div', {},
      h('p', { class: 'small' }, 'This code holds your whole profile. Paste it on another device or in the Home Screen app to move your progress. It\'s plain text: anyone with it can read or change it, or remove a PIN from it.'),
      ta),
    actions: [
      { label: 'Copy', kind: '', onClick: () => {
        const done = () => toast('Save Code copied.');
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, () => { ta.select(); toast('Select and copy the code.'); });
        else { ta.select(); toast('Select and copy the code.'); }
        return true;
      } },
      { label: 'Close', value: null },
    ],
  });
}

export function settingsScreen() {
  const p = working();
  const persistText = { granted: 'Your browser agreed to keep this game\'s saves.', denied: 'Your browser may clear saves if the device runs low on space. Keep a backup.', unsupported: 'This browser doesn\'t say whether saves are kept. Keep a backup.', unknown: 'Checking whether saves are kept…' }[app.persist] || '';
  return h('div', {},
    topbar('Settings and saves', { back: () => go('house') }),
    h('main', { class: 'screen' },
      h('section', { class: 'card', id: 'backup-section' },
        h('h2', {}, 'Save backup'),
        h('p', {}, 'Download a backup file of this profile, or restore one. Restoring replaces a profile as a whole, after you confirm.'),
        h('div', { class: 'row' },
          btn('Download save backup', () => downloadBackup(working()), { class: 'btn', id: 'download-backup' }),
          btn('Share or Save to Files', async () => { if (!(await shareBackup(working()))) { downloadBackup(working()); } }, { class: 'btn secondary', id: 'share-backup' }),
          btn('Restore backup from file', () => pickBackupFile(() => go('settings')), { class: 'btn secondary', id: 'restore-backup' })),
        h('div', { class: 'row' },
          btn('Copy Save Code', () => codeDialog(), { class: 'btn small secondary', id: 'copy-code' }),
          btn('Paste a Save Code', () => pasteCodeDialog(() => go('settings')), { class: 'btn small secondary', id: 'paste-code' })),
        h('p', { class: 'notice small' }, 'Backups and Save Codes are private plain text. Anyone holding one can read it, edit it or remove a PIN from it, so keep them somewhere private.'),
        h('p', { class: 'small muted' }, persistText),
        app.memoryOnly ? h('p', { class: 'notice bad small' }, 'Saving isn\'t working in this browser right now. Download a backup before you close the page.') : null,
        h('p', { class: 'small muted' }, 'Storage sharing between Safari and a Home Screen app varies by device and version. Use a backup file or Save Code if your progress does not appear in both.')),
      h('section', { class: 'card' },
        h('h2', {}, 'Sound'),
        slider('Music volume', 'music', 0, 10),
        slider('Effects volume', 'sfx', 0, 10),
        h('p', { class: 'small muted' }, 'On iPhone, the silent switch can mute the game. Sound starts after your first tap.'),
        h('p', { class: 'small muted' }, `Audio: ${audioState()}`)),
      h('section', { class: 'card' },
        h('h2', {}, 'Reading and motion'),
        choice('Text size', 'textSize', [['normal', 'Normal'], ['large', 'Large'], ['larger', 'Larger']]),
        choice('Motion', 'reducedMotion', [['system', 'Follow my device'], ['on', 'Reduce motion'], ['off', 'Full motion']]),
        toggle('High contrast', 'highContrast'),
        toggle('Read judges aloud automatically', 'readAloud')),
      h('section', { class: 'card' },
        h('h2', {}, 'Timer'),
        toggle('Relaxed styling timer', 'timer'),
        slider('Timer length (seconds)', 'timerSeconds', 60, 600),
        h('p', { class: 'small muted' }, 'The timer pauses while the game is in the background or a panel is open. An unfinished look never walks on its own.')),
      h('section', { class: 'card' },
        h('h2', {}, 'PIN'),
        h('p', {}, p.pin ? 'This profile has a PIN.' : 'No PIN set.'),
        h('div', { class: 'row' },
          btn(p.pin ? 'Change PIN' : 'Set a PIN', setPinFlow, { class: 'btn secondary', id: 'set-pin' }),
          p.pin ? btn('Remove PIN', removePinFlow, { class: 'btn ghost', id: 'remove-pin' }) : null),
        h('p', { class: 'small muted' }, 'The PIN is a light lock for a shared device. It is stored only as a scrambled hash. Forgetting it means starting this profile over.')),
      h('section', { class: 'card' },
        h('h2', {}, 'Profile'),
        btn('Delete this profile', async () => {
          if (p.pin) {
            const cur = await pinPrompt({ title: 'PIN needed', text: 'Enter the PIN to delete this profile.' });
            if (cur === null || !(await checkPin(cur, p.pin))) { toast('That PIN didn\'t match.'); return; }
          }
          if (!(await confirmDialog({ title: 'Delete this profile?', text: 'Its shows, thread, wardrobe and Lookbook leave this device. Download a backup first if you might want them.', yes: 'Delete', danger: true }))) return;
          const id = p.profileId;
          await closeProfile({ drop: true });
          if (app.memoryOnly) app.memoryProfiles.delete(id); else app.store.remove(id);
          go('profiles');
        }, { class: 'btn danger', id: 'delete-profile' })),
      h('section', { class: 'card small' },
        h('h2', {}, 'About'),
        h('p', {}, `Version ${GAME_VERSION}, test build. Scoring rules ${SCORER_VERSION}; content ${CONTENT_VERSION}.`),
        h('p', {}, h('a', { href: 'privacy.html' }, 'Privacy'), ' · ', btn('Research status', () => go('research'), { class: 'btn small ghost' })))));
}
