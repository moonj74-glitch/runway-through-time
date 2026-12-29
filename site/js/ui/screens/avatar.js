// Avatar creator. These choices represent the player and are never inputs to any score.
import { h, btn, svgEl, toast, lookBar } from '../dom.js';
import { app, go, commit, working, topbar } from '../app.js';
import { figureSvg } from '../../art/render.js';
import { clone } from '../../core/game.js';
import { BODIES, SKIN_TONES, HAIR_STYLES, HAIR_VOLUME_NAMES, HAIR_COLORS, COVERINGS, COVERING_COLORS, PROSTHETICS, PRONOUNS, POSES } from '../../content/identity.js';
import { SWATCHES } from '../../content/swatches.js';

const PREVIEW_LOOK = [{ id: 'b-shirt-white' }, { id: 'l-trousers-relaxed', cw: 'royal' }, { id: 'b-oxfords' }];
const LABELS = {
  covering: { none: 'None', hijab: 'Hijab', turban: 'Turban', headwrap: 'Headwrap' },
  prosthetic: { none: 'None', left: 'Left leg', right: 'Right leg' },
  pronouns: { she: 'she / her', he: 'he / him', they: 'they / them' },
};

export function avatarScreen(_app, params) {
  const draft = app.avatarDraft || (app.avatarDraft = clone(working().avatar));
  const preview = h('div', { class: 'preview', id: 'avatar-preview' });
  // Phones: the avatar stays in view (and Save in reach) while choosing options further down.
  const mini = lookBar(preview, { id: 'avatar-bar', figureLabel: 'Back to the full view of your avatar', action: btn('Save', () => save(), { class: 'btn', id: 'save-avatar-mini' }) });
  const paint = () => {
    preview.replaceChildren(svgEl(figureSvg({ avatar: draft, look: PREVIEW_LOOK, pose: draft.pose, uid: 'av' }, { title: 'Your avatar' })));
    mini.setFigure(figureSvg({ avatar: draft, look: PREVIEW_LOOK, pose: draft.pose, uid: 'avm' }));
  };
  const group = (title, options, key, label = (o) => String(o), swatch = null) => {
    const wrap = h('div', { class: 'opt-grid', role: 'group', 'aria-label': title });
    for (const o of options) {
      const b = h('button', { type: 'button', class: swatch ? 'swatch-btn' : 'chip', 'aria-pressed': String(draft[key] === o), 'aria-label': swatch ? `${title}: ${label(o)}` : null }, swatch ? '' : label(o));
      if (swatch) b.style.background = swatch(o);
      b.addEventListener('click', () => {
        draft[key] = o;
        wrap.querySelectorAll('button').forEach((x, i) => x.setAttribute('aria-pressed', String(options[i] === draft[key])));
        paint();
      });
      wrap.append(b);
    }
    return h('section', {}, h('h3', {}, title), wrap);
  };
  const toggle = (title, key) => {
    const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(!!draft[key]) }, draft[key] ? 'On' : 'Off');
    b.setAttribute('aria-label', title);
    b.addEventListener('click', () => { draft[key] = !draft[key]; b.setAttribute('aria-pressed', String(draft[key])); b.textContent = draft[key] ? 'On' : 'Off'; paint(); });
    return h('div', { class: 'switch' }, h('span', {}, title), b);
  };
  paint();
  const save = async () => {
    const next = clone(working());
    next.avatar = clone(draft);
    const r = await commit(next, 'your avatar');
    if (r.ok) { app.avatarDraft = null; toast('Avatar saved.'); go(params.back || 'house'); }
  };
  return h('div', {},
    topbar('Your avatar', { back: () => { app.avatarDraft = null; go(params.back || 'house'); } }),
    h('main', { class: 'screen' },
      h('p', { class: 'notice' }, 'Build a look that represents you. None of these choices ever affect a score, a suggestion or a rival.'),
      h('div', { class: 'avatar-layout' },
        h('div', {}, preview, group('Pose (for the preview)', POSES, 'pose', (p) => p[0].toUpperCase() + p.slice(1))),
        h('div', {},
          group('Body', BODIES, 'body', (b) => `Body ${b}`),
          group('Skin tone', SKIN_TONES.map((s) => s.id), 'skin', (s) => `tone ${s}`, (s) => SKIN_TONES.find((t) => t.id === s).rgb),
          group('Hair', HAIR_STYLES, 'hair', (s) => s[0].toUpperCase() + s.slice(1)),
          group('Hair volume', [0, 1, 2], 'volume', (v) => HAIR_VOLUME_NAMES[v]),
          group('Hair color', Object.keys(HAIR_COLORS), 'hairColor', (c) => c.replace('-', ' '), (c) => HAIR_COLORS[c]),
          group('Head covering', COVERINGS, 'covering', (c) => LABELS.covering[c]),
          group('Covering color', COVERING_COLORS, 'coveringColor', (c) => SWATCHES[c].name, (c) => SWATCHES[c].rgb),
          h('section', {}, h('h3', {}, 'Glasses, hearing aids and mobility'), toggle('Glasses', 'glasses'), toggle('Hearing aids', 'hearingAids'), toggle('Wheelchair (rolls the runway)', 'wheelchair')),
          group('Prosthetic leg', PROSTHETICS, 'prosthetic', (p) => LABELS.prosthetic[p]),
          group('How the judges refer to you', PRONOUNS, 'pronouns', (p) => LABELS.pronouns[p]),
          h('div', { class: 'row', style: null }, btn('Save avatar', save, { class: 'btn big', id: 'save-avatar' })))),
      mini.bar));
}
