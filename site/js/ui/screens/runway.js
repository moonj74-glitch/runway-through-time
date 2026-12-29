// The walk: three rivals and then the player walk (or roll) the runway to preset cheers and applause.
// Each model walks down with a four-frame step, holds a pose at the front, and turns away.
import { h, btn, svgEl } from '../dom.js';
import { app, go, working, topbar, reducedMotion, music } from '../app.js';
import { BRIEFS } from '../../content/index.js';
import { RIVALS, PERSONAS } from '../../content/cast.js';
import { defaultAvatar } from '../../content/identity.js';
import { stageContent, audienceContent } from '../../art/stage.js';
import { figureSvg } from '../../art/render.js';
import { findShow } from '../../core/game.js';
import { applause } from '../../audio/music.js';

export function rivalById(id) {
  return Object.values(RIVALS).flat().find((r) => r.id === id);
}

export function rivalAvatar(r) {
  return { ...defaultAvatar(), coveringColor: 'teal', pose: 'walking', pronouns: r.pronouns, ...r.identity };
}

const STEP_MS = 170;
const WALK_S = 3.4;

function modelEl(avatar, look, uid, label) {
  const wrap = h('div', { class: avatar.wheelchair ? 'model' : 'model walker', role: 'img', 'aria-label': label });
  const frames = avatar.wheelchair
    ? [svgEl(figureSvg({ avatar, look, pose: 'standing', uid: `${uid}r`, spin: true }), 'frame')]
    : ['walkA', 'standing', 'walkB', 'standing'].map((pose, i) => svgEl(figureSvg({ avatar, look, pose, uid: `${uid}${i}` }), 'frame'));
  frames.forEach((f, i) => { if (i) f.hidden = true; });
  const inner = h('div', { class: 'bob' }, frames);
  wrap.append(inner);
  let timer = null;
  let i = 0;
  wrap.startSteps = () => {
    wrap.classList.add('walking');
    if (frames.length < 2) return;
    timer = setInterval(() => {
      if (!document.body.contains(wrap)) { clearInterval(timer); return; }
      frames[i].hidden = true;
      i = (i + 1) % frames.length;
      frames[i].hidden = false;
    }, STEP_MS);
  };
  wrap.holdPose = () => {
    if (timer) clearInterval(timer);
    timer = null;
    wrap.classList.remove('walking');
    frames.forEach((f, k) => { f.hidden = k !== (frames.length > 1 ? 1 : 0); });
    // a small "present" at the front of the runway, then back to stillness
    wrap.classList.remove('posed');
    void wrap.offsetWidth;
    wrap.classList.add('posed');
    setTimeout(() => wrap.classList.remove('posed'), 900);
  };
  return wrap;
}

function stageBox(theme, models, { still = false } = {}) {
  const stage = h('div', { class: 'runway-wrap', id: 'runway' },
    svgEl(`<svg class="stage" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${stageContent(theme, 'rw')}</svg>`, 'layer'));
  stage.append(...models);
  stage.append(svgEl(`<svg class="stage front${still ? ' still' : ''}" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${audienceContent(theme, 'au')}</svg>`, 'layer front-layer'));
  return stage;
}

export function runwayScreen() {
  const s = app.session;
  const p = working();
  const show = s && findShow(p, s.showId);
  if (!show) { setTimeout(() => go('house'), 0); return h('div'); }
  const brief = BRIEFS[show.briefId];
  music(brief.theme);
  const attempt = show.attempts.find((a) => a.n === s.lastAttemptN);
  if (!attempt) {
    setTimeout(() => { if (app.screen === 'runway' && app.session === s) go('house'); }, 0);
    return h('div');
  }
  const models = [
    ...show.rivals.map((rv, i) => { const r = rivalById(rv.castId); return { avatar: rivalAvatar(r), look: rv.look, label: `${r.name}, ${PERSONAS[i].name}`, name: r.name, persona: PERSONAS[i].name, line: r.line }; }),
    { avatar: { ...p.avatar }, look: attempt.look, label: 'You', name: p.nickname, persona: 'for the House of Time', line: null },
  ];
  const next = btn('See the judges', () => go('results'), { class: 'btn big', id: 'to-judges' });
  if (reducedMotion()) {
    const lineup = h('div', { class: 'lineup' }, models.map((m, i) => h('figure', {}, svgEl(figureSvg({ avatar: m.avatar, look: m.look, uid: `ln${i}` }, { title: m.label })), h('figcaption', {}, m.label === 'You' ? 'You' : m.name))));
    return h('div', {},
      topbar(brief.title),
      h('main', { class: 'screen' },
        h('h2', {}, 'The lineup'),
        stageBox(brief.theme, [lineup], { still: true }),
        h('div', { class: 'row' }, next)));
  }
  const els = models.map((m, i) => modelEl(m.avatar, m.look, `rm${i}`, m.label));
  const card = h('div', { class: 'name-card', 'aria-live': 'polite' });
  const stage = stageBox(brief.theme, els);
  stage.append(card);
  const showCard = (m) => {
    // replaceChildren would print a missing line as the word "null", so only real parts are passed
    card.replaceChildren(...[h('strong', {}, m.label === 'You' ? `And now: ${m.name}!` : m.name), h('span', {}, m.persona), m.line ? h('em', {}, `“${m.line}”`) : null].filter(Boolean));
    card.classList.remove('in');
    void card.offsetWidth;
    card.classList.add('in');
  };
  els.forEach((el, i) => {
    el.style.setProperty('--dur', `${WALK_S}s`);
    setTimeout(() => {
      if (!document.body.contains(el)) return;
      el.classList.add('go');
      el.startSteps();
      showCard(models[i]);
      applause(i === els.length - 1 ? 2.8 : 1.5);
      setTimeout(() => el.holdPose && el.holdPose(), WALK_S * 450);
      setTimeout(() => { if (i < els.length - 1) el.startSteps(); }, WALK_S * 680);
      if (i === els.length - 1) {
        setTimeout(() => {
          if (!document.body.contains(el)) return;
          el.classList.remove('go');
          el.classList.add('final');
          el.holdPose();
          next.focus();
        }, WALK_S * 560);
      }
    }, 300 + i * WALK_S * 850);
  });
  return h('div', {},
    topbar(brief.title),
    h('main', { class: 'screen' },
      h('h2', {}, show.attempts.length > 1 ? 'Back on the runway' : 'On the runway'),
      stage,
      h('div', { class: 'row', style: null }, btn('Skip', () => go('results'), { class: 'btn secondary', id: 'skip-runway' }), next)));
}
