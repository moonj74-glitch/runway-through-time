// The House of Time: choose a brief, visit the wardrobe shop, Lookbook, Archive, avatar and settings.
import { h, btn, openDialog, svgEl } from '../dom.js';
import { stageContent } from '../../art/stage.js';
import { app, go, working, topbar, closeProfile, music, waitForSave } from '../app.js';
import { BRIEFS, BRIEF_ORDER, THEMES, themeInBeta } from '../../content/index.js';
import { openShow, bestAttempt, careerRank, dailyBriefId } from '../../core/game.js';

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

// How a show works, in six short steps. Plain instructions; no history is stated here.
export function howToPlay() {
  const steps = [
    ['Pick a brief', 'Each brief is a real place and time. Its signature elements are what the judges look for.'],
    ['Style a look', 'Choose pieces from your wardrobe and their colors. Jun\'s color wheel shows how your colors go together.'],
    ['Walk the runway', 'You walk, or roll, after three rivals.'],
    ['Hear the judges', 'Four judges score Theme, Color, Craft and Creativity. They judge the look, never you.'],
    ['Restyle and walk again', 'Inés suggests one change. In test-candidate briefs a show pays thread once, for your best result.'],
    ['Grow your wardrobe', 'Spend thread in the Wardrobe shop, save looks in your Lookbook and read cards in the Archive.'],
  ];
  openDialog({
    title: 'How a show works',
    body: h('ol', { class: 'howto' }, steps.map(([t, d]) => h('li', {}, h('strong', {}, t), h('br'), h('span', {}, d)))),
    actions: [{ label: 'Got it', kind: '' }],
  });
}

function dailyCard() {
  // held themes (Lagos in the beta) are never today's suggestion
  const b = BRIEFS[dailyBriefId(new Date(), BRIEF_ORDER.filter((id) => themeInBeta(BRIEFS[id].theme)))];
  return h('div', { class: 'card', id: 'daily' },
    h('div', { class: 'cat' }, "Today's brief"),
    h('p', {}, h('strong', {}, b.title), ` · ${b.fromYear}–${b.toYear} · ${b.occasion} `, statusBadge(b)),
    h('p', { class: 'small muted' }, 'A new suggestion each day. It plays and pays like any other show.'),
    btn("Open today's brief", () => go('brief', { briefId: b.id }), { class: 'btn secondary small', id: 'daily-brief' }));
}

export function houseScreen() {
  const p = working();
  music('house');
  const open = openShow(p);
  const themes = Object.values(THEMES).filter((t) => themeInBeta(t.id)).map((t) => h('section', {},
    // a soft banner cut from the theme's own stage art, with the title on a dark pill for contrast
    h('div', { class: 'theme-head banner' }, svgEl(`<svg viewBox="0 40 400 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${stageContent(t.id, `hb-${t.id}`)}</svg>`, 'banner-art'), h('h3', {}, t.title)),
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
      h('h2', {}, p.shows.length ? `Welcome back, ${p.nickname}` : `Welcome to the House, ${p.nickname}`),
      h('p', { class: 'small muted', id: 'career-title' }, careerRank(p.shows.filter((s) => s.attempts.length).length).title),
      !p.shows.some((s) => s.attempts.length) ? h('div', { class: 'card', id: 'new-player' },
        h('p', {}, 'Choose a brief below to start your first show. You style a look, walk the runway and hear four judges explain their scores.'),
        btn('How a show works', howToPlay, { class: 'btn secondary', id: 'how-to-play-first' })) : null,
      open ? h('div', { class: 'card' },
        h('p', {}, `Your ${BRIEFS[open.briefId].title} show is still open.`),
        btn('Continue the show', async event => {
          const button = event.currentTarget;
          if (app.saving) await waitForSave();
          if (!button.isConnected || app.screen !== 'house' || !working()) return;
          const latest = openShow(working());
          if (latest?.showId !== open.showId) { go('house'); return; }
          if (app.session?.showId !== open.showId || !app.session.resumeDraft) {
            app.session = { showId: latest.showId, look: latest.attempts.at(-1)?.look.map(e => ({ ...e })) || [],
              undo: [], restyle: latest.attempts.length > 0 };
          }
          app.session.resumeDraft = false;
          go('styling');
        }, { id: 'continue-show' }),
        // after an interruption (a reload or a closed tab during the walk) the judges were never seen
        open.attempts.length ? btn('See the judges for your last walk', () => {
          const last = open.attempts.at(-1);
          app.session = { showId: open.showId, lastAttemptN: last.n, lastEvents: null, saved: true, duplicate: false, look: last.look.map((e) => ({ ...e })), undo: [], restyle: false };
          go('results');
        }, { class: 'btn secondary', id: 'see-last-judging' }) : null) : null,
      dailyCard(),
      themes,
      h('div', { class: 'hr' }),
      h('div', { class: 'row' },
        btn('Wardrobe shop', () => go('shop'), { class: 'btn secondary', id: 'nav-shop' }),
        btn('Design Studio', () => go('studio'), { class: 'btn secondary', id: 'nav-studio' }),
        btn('Lookbook', () => go('lookbook'), { class: 'btn secondary', id: 'nav-lookbook' }),
        btn('House record', () => go('record'), { class: 'btn secondary', id: 'nav-record' }),
        btn('Archive', () => go('archive'), { class: 'btn secondary', id: 'nav-archive' }),
        btn('Avatar', () => go('avatar', { back: 'house' }), { class: 'btn secondary', id: 'nav-avatar' }),
        btn('Settings and saves', () => go('settings'), { class: 'btn secondary', id: 'nav-settings' }),
        btn('Research status', () => go('research'), { class: 'btn secondary', id: 'nav-research' }),
        btn('How to play', howToPlay, { class: 'btn secondary', id: 'nav-how' }),
        btn('Switch profile', async () => { if (!(await closeProfile())) return; app.versionClosed = false; go('profiles'); }, { class: 'btn ghost', id: 'nav-switch' }))));
}
