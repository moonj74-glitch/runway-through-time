// Judging and results: four scores and four lines, placements, What worked, Inés's Try this, and rewards
// (shown only after the result is saved).
import { h, btn, svgEl, openDialog, toast } from '../dom.js';
import { app, go, working, commit, topbar, retryPending, music, notSavedText, rerender } from '../app.js';
import { BRIEFS, CONTENT, ITEMS_BY_ID, CARDS, ECONOMY, themeInBeta } from '../../content/index.js';
import { JUDGES, PERSONAS } from '../../content/cast.js';
import { castPortrait } from '../../art/stage.js';
import { findShow, judgeLook, normalizeLook, saveToLookbook, ownedItems, LOOKBOOK_SIZE, entitlement } from '../../core/game.js';
import { judgeLines, whatWorked, render, inesLine, inesNext, walkDelta, rivalEdges, scoreLine } from '../../core/feedback.js';
import { figureSvg } from '../../art/render.js';
import { suggest } from '../../core/suggest.js';
import { headwearFits } from '../../content/fit.js';
import { placements } from '../../core/scorer.js';
import { speak } from '../../audio/speech.js';
import { chime } from '../../audio/music.js';
import { rivalById, rivalAvatar } from './runway.js';
import { showCard } from './brief.js';
import { exportLook } from './lookbook.js';

function rewardsPanel(show, s) {
  const p = app.profile;
  const box = h('section', { class: 'card', id: 'rewards', 'aria-live': 'polite' }, h('h3', {}, 'Rewards'));
  if (app.pending) {
    box.append(h('p', {}, 'Not saved yet, so no rewards are shown. Try again to save this result.'), btn('Try again', async () => { const r = await retryPending(); if (r.ok) go('results'); }, { class: 'btn secondary' }));
    return box;
  }
  if (s.duplicate) {
    box.append(h('p', {}, 'That was the same look as an earlier walk in this show, so it counts as the same attempt. Nothing new to pay.'));
    return box;
  }
  const ev = s.lastEvents;
  if (show.briefStatus !== 'candidate') {
    box.append(h('p', {}, 'Preview brief: rewards are held while research checks are open. Your score still counts for practice, the Lookbook and photos.'));
    if (ev && ev.surprise && ev.surprise.outcome !== 'none') {
      const what = ev.surprise.outcome === 'golden' ? 'a golden thread' : ev.surprise.itemId ? `an Archive piece (${ITEMS_BY_ID[ev.surprise.itemId].name})` : 'an Archive piece';
      box.append(h('p', { class: 'small muted' }, `This show's surprise would have been ${what}. It is held, not granted.`));
    }
  } else if (ev) {
    box.append(h('p', { class: 'reward' }, ev.paid > 0 ? `+${ev.paid} thread for this show.` : 'No extra thread this time: rematches pay only when your best result improves.'));
    if (ev.surprise) {
      const su = ev.surprise;
      if (su.outcome === 'golden') box.append(h('p', { class: 'reward' }, `✨ A golden thread! +${su.thread} thread.`));
      else if (su.outcome === 'archive' && !su.held) box.append(h('p', { class: 'reward' }, `✨ Found in the Archive: ${ITEMS_BY_ID[su.itemId].name}. It's in your wardrobe now.`));
      else if (su.outcome === 'archive-exhausted') box.append(h('p', { class: 'reward' }, `✨ The Archive has nothing new for this theme, so here's a golden thread instead: +${su.thread} thread.`));
      else if (su.held) box.append(h('p', { class: 'small muted' }, 'An Archive surprise was found but is held while this theme\'s Archive list is checked.'));
    }
  }
  if (ev && ev.card) box.append(h('p', {}, `New card in the Archive: ${CARDS[ev.card].title}. `, btn('Read it', () => showCard(ev.card), { class: 'btn small secondary' })));
  box.append(h('p', { class: 'small muted' }, `Thread now: ${p.balance}.${show.briefStatus === 'candidate' ? ` This show has paid ${show.rewardPaid} of the most it can pay (${entitlement(1, 100)}).` : ''}`));
  return box;
}

// The rivals' looks, drawn small, with their scores, so the player can compare choices. Where a rival
// scored higher in a category it is noted plainly; nothing here is a judge's line.
function rivalLooks(show, mine) {
  const cards = show.rivals.map((rv, i) => {
    const rc = rivalById(rv.castId);
    const edges = rivalEdges(mine, rv.result);
    return h('figure', { class: 'rival-look', id: `rival-look-${i}` },
      svgEl(figureSvg({ avatar: rivalAvatar(rc), look: rv.look, uid: `rl${i}` }, { title: `${rc.name}'s look` }), 'rival-fig'),
      h('figcaption', {},
        h('strong', {}, rc.name), h('span', { class: 'small muted' }, PERSONAS[i].name),
        h('span', { class: 'small' }, `Total ${rv.result.total}`),
        h('span', { class: 'small muted' }, scoreLine(rv.result)),
        edges.length ? h('span', { class: 'small edge' }, `Beat you on ${edges.map((e) => `${e.name.toLowerCase()} (${e.theirs} to your ${e.mine})`).join(', ')}`) : h('span', { class: 'small muted' }, 'Did not beat you in any category.')));
  });
  return h('details', { class: 'card', id: 'rival-looks' },
    h('summary', {}, 'See the rivals\' looks'),
    h('p', { class: 'small muted' }, 'Compare what they wore with your look. Where a rival scored higher than you in a category, it says so.'),
    h('div', { class: 'rival-grid' }, cards));
}

export function resultsScreen() {
  const s = app.session;
  const p = working();
  const show = s && findShow(p, s.showId);
  if (!show) { setTimeout(() => go('house'), 0); return h('div'); }
  const brief = BRIEFS[show.briefId];
  music(brief.theme);
  const attempt = show.attempts.find((a) => a.n === s.lastAttemptN);
  const r = judgeLook(show, attempt.look);
  const lines = judgeLines(r, attempt.look, brief, CONTENT, show.showId, attempt.n);
  const pron = p.avatar.pronouns;
  const texts = lines.map((l) => render(l, pron));
  const ww = whatWorked(lines);
  const fits = (id) => ITEMS_BY_ID[id].slot !== 'head' || headwearFits(id, p.avatar).ok;
  const sg = suggest(attempt.look, brief, CONTENT, ownedItems(p).filter((id) => show.unlocked.includes(id) && (themeInBeta(ITEMS_BY_ID[id].theme) || ITEMS_BY_ID[id].theme === brief.theme)), fits); // only pieces the wardrobe offers
  const ines = sg.ok ? inesLine(sg.best, CONTENT, show.showId, attempt.n) : { text: 'No single-change suggestion found.', gain: 0 };
  const next = sg.ok && !sg.best ? inesNext(lines) : null;
  if (next) ines.text += ` ${next.text}`;
  // after a Restyle, what changed since the walk before this one
  const earlier = show.attempts.filter((a) => a.n < attempt.n).sort((a, b) => b.n - a.n)[0];
  const since = earlier ? walkDelta(earlier.result, attempt.result) : null;
  const totals = [r.total, ...show.rivals.map((x) => x.result.total)];
  const places = placements(totals);
  const rows = [{ name: 'You', total: r.total, place: places[0], you: true }, ...show.rivals.map((x, i) => ({ name: `${rivalById(x.castId).name} (${PERSONAS[i].name})`, total: x.result.total, place: places[i + 1] }))].sort((a, b) => a.place - b.place || (a.you ? -1 : 1));
  if (!s.chimed) { chime(); s.chimed = true; }
  if (p.settings.readAloud && !s.spoken) { s.spoken = true; speak(lines.map((l, i) => `${JUDGES[i].name}: ${texts[i]}`).join(' ')); }

  const judgeCards = lines.map((l, i) => {
    const j = JUDGES[i];
    return h('div', { class: 'card judge', id: `judge-${j.id}` },
      svgEl(castPortrait(j.id, { size: 72 }), 'portrait'),
      h('div', {},
        h('div', { class: 'cat' }, `${j.categoryName} · ${j.name}`),
        h('div', { class: 'score' }, l.score === null ? 'Not scored' : String(l.score)),
        h('p', {}, texts[i]),
        l.score === null ? h('p', { class: 'small muted' }, 'No documented construction rule applies to this look, so Craft isn\'t scored and the total uses the other three judges.') : null));
  });

  // One Lookbook save at a time: the button rests while it is written, so a quick second tap
  // can neither be refused with a confusing message nor save the look twice.
  let saveBtn = null;
  const admission = app.admission;
  async function storeLook(profile, success) {
    const c = await commit(profile, 'your Lookbook');
    if (app.admission !== admission || app.stale) return;
    // A player can reach the Lookbook before the worker finishes. Update only
    // that still-open screen, without navigating back from anywhere else.
    if (app.screen === 'lookbook' && (c.ok || app.pending?.profile === profile)) rerender();
    const msg = c.ok ? success : notSavedText(c);
    if (msg) toast(msg);
  }
  const saveLook = async () => {
    if (app.saving) return;
    const res = saveToLookbook(working(), { showId: show.showId, attemptN: attempt.n, avatar: p.avatar });
    if (res.ok) {
      if (saveBtn) saveBtn.disabled = true;
      try {
        await storeLook(res.profile, 'Saved to your Lookbook.');
      } finally { if (saveBtn) saveBtn.disabled = false; }
      return;
    }
    if (res.reason === 'full') {
      const list = h('div', { class: 'stack' });
      const d = openDialog({ title: 'Your Lookbook is full', body: h('div', {}, h('p', {}, `The Lookbook holds ${LOOKBOOK_SIZE} looks. Choose one to replace, or cancel.`), list), actions: [{ label: 'Cancel', value: null }] });
      for (const e of working().lookbook) {
        list.append(btn(`Replace: ${BRIEFS[e.briefId].title}, total ${e.result.total}`, async () => {
          d.close();
          const again = saveToLookbook(working(), { showId: show.showId, attemptN: attempt.n, avatar: p.avatar }, e.id);
          if (!again.ok) { toast('That Lookbook entry changed. Please try again.'); return; }
          await storeLook(again.profile, 'Replaced in your Lookbook.');
        }, { class: 'btn secondary' }));
      }
    }
  };

  return h('div', {},
    topbar('The judges'),
    h('main', { class: 'screen' },
      h('h2', {}, `${brief.title}: total ${r.total}`),
      brief.status === 'preview' ? h('p', { class: 'notice warn small' }, 'Preview score: some of this brief\'s research checks are still open.') : null,
      since ? h('p', { class: 'notice small', id: 'since-last' }, since) : null,
      h('section', { class: 'card' },
        h('table', { class: 'scoreboard', id: 'scoreboard' },
          h('caption', { class: 'visually-hidden' }, 'Placements'),
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Place'), h('th', { scope: 'col' }, 'Model'), h('th', { scope: 'col' }, 'Total'))),
          h('tbody', {}, rows.map((x) => h('tr', { class: x.you ? 'you' : '' }, h('td', {}, String(x.place)), h('td', {}, x.name), h('td', {}, String(x.total))))))),
      h('div', { class: 'judges' }, judgeCards),
      rivalLooks(show, r),
      h('section', { class: 'card', id: 'what-worked' }, h('h3', {}, 'What worked'), h('p', {}, ww ? `${JUDGES.find((j) => j.id === ww.judge).name}: ${render(ww, pron)}` : '')),
      h('section', { class: 'card judge', id: 'try-this' },
        svgEl(castPortrait('ines', { size: 72 }), 'portrait'),
        h('div', {}, h('h3', {}, 'Try this'), h('p', {}, ines.text, ines.gain ? ` (+${ines.gain})` : ''),
          // one tap: open Restyle with Inés's change already made; Undo goes back to the look you walked
          sg.ok && sg.best ? btn('Restyle with this change', () => {
            s.restyle = true;
            s.look = normalizeLook(sg.best.look);
            s.undo = [attempt.look.map((e) => ({ ...e }))];
            s.chimed = false; s.spoken = false;
            go('styling');
          }, { class: 'btn small secondary', id: 'try-it-now' }) : null)),
      rewardsPanel(show, s),
      h('div', { class: 'row' },
        btn('Restyle with Inés', () => { s.restyle = true; s.look = attempt.look.map((e) => ({ ...e })); s.undo = []; s.chimed = false; s.spoken = false; go('styling'); }, { class: 'btn big', id: 'restyle' }),
        (saveBtn = btn('Save my look', saveLook, { class: 'btn secondary', id: 'save-look' })),
        btn('Photo', () => exportLook({ look: attempt.look, avatar: p.avatar, briefId: show.briefId, result: attempt.result, placement: attempt.placement }), { class: 'btn secondary', id: 'photo' }),
        btn('🔊 Read judges aloud', () => speak(lines.map((l, i) => `${JUDGES[i].name}: ${texts[i]}`).join(' ')), { class: 'btn ghost' }),
        btn('New brief', () => go('house'), { class: 'btn secondary', id: 'new-brief' }))));
}

export { ECONOMY };
