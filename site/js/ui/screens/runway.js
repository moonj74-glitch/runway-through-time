// The walk: three rivals and then the player walk (or roll) the runway to preset cheers and applause.
import { h, btn, svgEl } from '../dom.js';
import { app, go, working, topbar, reducedMotion, music } from '../app.js';
import { BRIEFS } from '../../content/index.js';
import { RIVALS, PERSONAS } from '../../content/cast.js';
import { defaultAvatar } from '../../content/identity.js';
import { stageContent } from '../../art/stage.js';
import { figureSvg } from '../../art/render.js';
import { findShow } from '../../core/game.js';
import { applause } from '../../audio/music.js';

export function rivalById(id) {
  return Object.values(RIVALS).flat().find((r) => r.id === id);
}

export function rivalAvatar(r) {
  return { ...defaultAvatar(), coveringColor: 'teal', pose: 'walking', pronouns: r.pronouns, ...r.identity };
}

function modelEl(avatar, look, uid, label) {
  const wrap = h('div', { class: 'model', role: 'img', 'aria-label': label });
  const poseA = avatar.wheelchair ? 'standing' : 'walkA';
  const poseB = avatar.wheelchair ? 'standing' : 'walkB';
  wrap.append(svgEl(figureSvg({ avatar, look, pose: poseA, uid: `${uid}a`, spin: true }), 'f1'));
  if (!avatar.wheelchair) {
    wrap.append(svgEl(figureSvg({ avatar, look, pose: poseB, uid: `${uid}b` }), 'f2'));
    wrap.classList.add('two-frames');
  }
  return wrap;
}

export function runwayScreen() {
  const s = app.session;
  const p = working();
  const show = s && findShow(p, s.showId);
  if (!show) { setTimeout(() => go('house'), 0); return h('div'); }
  const brief = BRIEFS[show.briefId];
  music(brief.theme);
  const attempt = show.attempts.find((a) => a.n === s.lastAttemptN);
  const models = [
    ...show.rivals.map((rv, i) => { const r = rivalById(rv.castId); return { avatar: rivalAvatar(r), look: rv.look, label: `${r.name}, ${PERSONAS[i].name}` }; }),
    { avatar: { ...p.avatar }, look: attempt.look, label: 'You' },
  ];
  const next = btn('See the judges', () => go('results'), { class: 'btn big', id: 'to-judges' });
  if (reducedMotion()) {
    return h('div', {},
      topbar(brief.title),
      h('main', { class: 'screen' },
        h('h2', {}, 'The lineup'),
        h('div', { class: 'runway-wrap', style: null },
          svgEl(`<svg class="stage" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice">${stageContent(brief.theme, 'rw')}</svg>`, ''),
          h('div', { class: 'lineup', style: null }, models.map((m, i) => h('figure', {}, svgEl(figureSvg({ avatar: m.avatar, look: m.look, uid: `ln${i}` }, { title: m.label })), h('figcaption', {}, m.label))))),
        h('div', { class: 'row' }, next)));
  }
  const stage = h('div', { class: 'runway-wrap', id: 'runway' }, svgEl(`<svg class="stage" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${stageContent(brief.theme, 'rw')}</svg>`, ''));
  const caption = h('div', { class: 'runway-caption', 'aria-live': 'polite' });
  const els = models.map((m, i) => modelEl(m.avatar, m.look, `rm${i}`, m.label));
  stage.append(...els, caption);
  const dur = 2.6;
  els.forEach((el, i) => {
    el.style.setProperty('--dur', `${dur}s`);
    setTimeout(() => {
      if (!document.body.contains(el)) return;
      el.classList.add('walking', 'go');
      caption.textContent = models[i].label === 'You' ? 'And now, you!' : models[i].label;
      applause(i === els.length - 1 ? 2.6 : 1.4);
      if (i === els.length - 1) {
        setTimeout(() => {
          if (!document.body.contains(el)) return;
          el.classList.remove('go');
          el.classList.add('final');
          next.focus();
        }, dur * 550);
      }
    }, 300 + i * dur * 800);
  });
  return h('div', {},
    topbar(brief.title),
    h('main', { class: 'screen' },
      h('h2', {}, show.attempts.length > 1 ? 'Back on the runway' : 'On the runway'),
      stage,
      h('div', { class: 'row', style: null }, btn('Skip', () => go('results'), { class: 'btn secondary', id: 'skip-runway' }), next)));
}

