// The House of Time: choose a brief, visit the wardrobe shop, Lookbook, Archive, avatar and settings.
import { h, btn } from '../dom.js';
import { app, go, working, topbar, closeProfile, music } from '../app.js';
import { BRIEFS, BRIEF_ORDER, THEMES } from '../../content/index.js';
import { openShow, bestAttempt } from '../../core/game.js';

export function bestFor(profile, briefId) {
  let best = null;
  for (const s of profile.shows) {
    if (s.briefId !== briefId) continue;
    const b = bestAttempt(s);
    if (b && (!best || b.result.total > best.result.total)) best = b;
  }
  return best;
}

export function statusBadge(brief) {
  return brief.status === 'candidate'
    ? h('span', { class: 'badge candidate' }, 'Test candidate')
    : h('span', { class: 'badge preview' }, 'Preview: rewards held');
}

export function houseScreen() {
  const p = working();
  music('house');
  const open = openShow(p);
  const themes = Object.values(THEMES).map((t) => h('section', {},
    h('div', { class: 'theme-head' }, h('h3', {}, t.title)),
    h('div', { class: 'grid' }, BRIEF_ORDER.filter((id) => BRIEFS[id].theme === t.id).map((id) => {
      const b = BRIEFS[id];
      const best = bestFor(p, id);
      return h('button', { type: 'button', class: 'tile', id: `brief-${id}`, onclick: () => go('brief', { briefId: id }) },
        h('span', { class: 't' }, b.title),
        h('span', { class: 'small muted' }, `${b.fromYear}–${b.toYear} · ${b.occasion}`),
        h('span', {}, statusBadge(b)),
        h('span', { class: 'small' }, best ? `Best: ${best.result.total}` : 'Not walked yet'));
    }))));
  return h('div', {},
    topbar(`The House of Time`),
    h('main', { class: 'screen' },
      app.versionClosed ? h('p', { class: 'notice' }, 'A show you had open was scored under earlier rules. It closed with its best result and rewards as they stood.') : null,
      h('h2', {}, `Welcome back, ${p.nickname}`),
      open ? h('div', { class: 'card' },
        h('p', {}, `Your ${BRIEFS[open.briefId].title} show is still open.`),
        btn('Continue the show', () => { app.session = { showId: open.showId, look: open.attempts.length ? open.attempts.at(-1).look.map((e) => ({ ...e })) : [], undo: [], restyle: open.attempts.length > 0 }; go('styling'); }, { id: 'continue-show' }),
        // after an interruption (a reload or a closed tab during the walk) the judges were never seen
        open.attempts.length ? btn('See the judges for your last walk', () => {
          const last = open.attempts.at(-1);
          app.session = { showId: open.showId, lastAttemptN: last.n, lastEvents: null, saved: true, duplicate: false, look: last.look.map((e) => ({ ...e })), undo: [], restyle: false };
          go('results');
        }, { class: 'btn secondary', id: 'see-last-judging' }) : null) : null,
      themes,
      h('div', { class: 'hr' }),
      h('div', { class: 'row' },
        btn('Wardrobe shop', () => go('shop'), { class: 'btn secondary', id: 'nav-shop' }),
        btn('Lookbook', () => go('lookbook'), { class: 'btn secondary', id: 'nav-lookbook' }),
        btn('Archive', () => go('archive'), { class: 'btn secondary', id: 'nav-archive' }),
        btn('Avatar', () => go('avatar', { back: 'house' }), { class: 'btn secondary', id: 'nav-avatar' }),
        btn('Settings and saves', () => go('settings'), { class: 'btn secondary', id: 'nav-settings' }),
        btn('Research status', () => go('research'), { class: 'btn secondary', id: 'nav-research' }),
        btn('Switch profile', async () => { await closeProfile(); app.versionClosed = false; go('profiles'); }, { class: 'btn ghost', id: 'nav-switch' }))));
}
