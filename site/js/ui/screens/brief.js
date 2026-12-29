// A brief: Odette introduces the place, years, occasion and creative invitation. No timer runs here.
import { h, btn, svgEl, openDialog, toast } from '../dom.js';
import { app, go, working, commit, topbar, music, rerender, waitForSave } from '../app.js';
import { BRIEFS, THEMES, CARDS, REGION_NAMES } from '../../content/index.js';
import { castPortrait, stageContent } from '../../art/stage.js';
import { createShow, findShow, startShow, markCardRead, canStartShow } from '../../core/game.js';
import { newId } from '../../save/store.js';
import { speak } from '../../audio/speech.js';
import { statusBadge } from './house.js';

export function readButton(text) {
  return btn('🔊 Read aloud', () => { if (!speak(text)) toast('Read-aloud isn\'t available in this browser.'); }, { class: 'btn small ghost', 'aria-label': 'Read aloud' });
}

export function showCard(cardId) {
  const c = CARDS[cardId];
  const text = `${c.title}. ${c.body.join(' ')}`;
  openDialog({
    title: c.title,
    body: h('div', { class: 'cardtext' }, ...c.body.map((p) => h('p', {}, p)), h('p', { class: 'small muted' }, `Sources: ${c.sources}`), readButton(text)),
    actions: [{ label: 'Close', kind: '' }],
    onClose: async () => {
      const p = working();
      if (!p || p.cardsRead.includes(cardId)) return;
      const r = await commit(markCardRead(p, cardId), 'Archive progress');
      // the save can finish after the player has already opened a screen that counts cards read
      if (r.ok && ['archive', 'record'].includes(app.screen)) rerender();
    },
  });
}

export function briefScreen(_app, { briefId }) {
  const b = BRIEFS[briefId];
  music(b.theme);
  const where = `${b.regions.map((r) => REGION_NAMES[r]).join(' and ')}, ${b.fromYear}–${b.toYear}`;
  const admission = app.admission;
  const route = app.params;
  const current = () => app.admission === admission && app.params === route &&
    app.screen === 'brief' && !app.stale && startButton.isConnected;
  const start = async () => {
    startButton.disabled = true;
    try {
      await waitForSave();
      if (!current() || !canStartShow(working())) return;
      await begin();
    } finally {
      if (current()) startButton.disabled = !canStartShow(working());
    }
  };
  async function begin() {
    const showId = newId('s', 8);
    const created = createShow(working(), briefId, showId);
    if (!created.ok) { toast('The rivals couldn\'t be seated for this show.'); return; }
    const next = startShow(working(), created.show);
    await commit(next, 'the new show');
    // The player may have left, or switched profile, while the show was being saved.
    if (!current() || !findShow(working(), showId)) return;
    app.session = { showId, look: [], undo: [], restyle: false, started: Date.now() };
    go('styling');
  }
  const startButton = btn('Start styling', start, { class: 'btn big', id: 'start-styling', disabled: !canStartShow(working()) });
  return h('div', {},
    topbar(b.title, { back: () => go('house') }),
    h('main', { class: 'screen' },
      h('div', { class: 'theme-head banner brief-banner' }, svgEl(`<svg viewBox="0 20 400 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${stageContent(b.theme, 'bb')}</svg>`, 'banner-art'), h('h3', {}, `${b.setting}, ${b.fromYear}–${b.toYear}`)),
      h('div', { class: 'judge card' },
        svgEl(castPortrait('odette', { size: 72 }), 'portrait'),
        h('div', {},
          h('strong', {}, 'Odette Bellamy'), h('div', { class: 'cat' }, 'Head of the House · judges Theme'),
          ...b.intro.map((l) => h('p', {}, l)),
          readButton(b.intro.join(' ')))),
      h('h2', {}, b.title),
      h('p', {}, statusBadge(b), ' ', h('span', { class: 'muted' }, `${where} · occasion: ${b.occasion} · ${THEMES[b.theme].title}`)),
      h('p', {}, h('strong', {}, 'Creative invitation: '), 'make one detail memorable.'),
      h('h3', {}, `Signature elements (any ${b.k})`),
      h('ul', {}, b.elements.map((e) => h('li', {}, e.label, e.headwear ? h('span', { class: 'small muted' }, ' (headwear; never needed for full marks)') : null))),
      b.status === 'preview' ? h('div', { class: 'notice warn' }, h('strong', {}, 'Preview brief. '), 'You can play it fully, but rewards are held while these research checks are open:', h('ul', {}, b.flags.map((f) => h('li', { class: 'small' }, f.replace(/^Preview: /, ''))))) : h('p', { class: 'notice small' }, 'Test candidate: rewards are paid in this test build. Research checks are still open, so nothing here is final.'),
      h('div', { class: 'row' },
        btn('Learn more', () => showCard(b.card), { class: 'btn secondary', id: 'learn-more' }),
        startButton)));
}
