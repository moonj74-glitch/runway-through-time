// The Archive: history cards unlocked by shows. Reading them fills the Archive and never changes scores or thread.
import { h, btn } from '../dom.js';
import { go, working, topbar } from '../app.js';
import { CARDS, CARD_ORDER, ARCHIVE_NOTE, BRIEFS, BRIEF_ORDER } from '../../content/index.js';
import { showCard } from './brief.js';

export function archiveScreen() {
  const p = working();
  const read = p.cardsRead.length;
  const cards = CARD_ORDER.map((id) => {
    const c = CARDS[id];
    const unlocked = p.cardsUnlocked.includes(id);
    const brief = BRIEF_ORDER.map((b) => BRIEFS[b]).find((b) => b.card === id);
    return h('div', { class: 'card', id: `card-${id}` },
      h('h3', {}, unlocked ? c.title : 'Locked card'),
      h('p', { class: 'small muted' }, unlocked ? (p.cardsRead.includes(id) ? 'Read' : 'New') : `Walk the ${brief.title} brief to unlock it. You can also read it from that brief's "Learn more".`),
      unlocked ? btn('Read', () => showCard(id), { class: 'btn small secondary', id: `read-${id}` }) : null);
  });
  return h('div', {},
    topbar('The Archive', { back: () => go('house') }),
    h('main', { class: 'screen' },
      h('h2', {}, 'The Archive'),
      h('p', {}, `Archive progress: ${read} of ${CARD_ORDER.length} cards read.`),
      h('div', { class: 'grid' }, cards),
      h('section', { class: 'card' }, h('h3', {}, ARCHIVE_NOTE.title), ...ARCHIVE_NOTE.body.map((t) => h('p', {}, t)))));
}
