// House record: what this profile has done, worked out from its saves. Honors are for fun: they never
// pay thread, unlock anything or change a score.
import { h } from '../dom.js';
import { go, working, topbar, music } from '../app.js';
import { BRIEFS, BRIEF_ORDER, cardsShown, themeInBeta } from '../../content/index.js';
import { houseRecord } from '../../core/game.js';

export function recordScreen() {
  const p = working();
  music('house');
  const { stats, honors, career } = houseRecord(p, cardsShown(p.cardsUnlocked));
  const got = honors.filter((x) => x.got).length;
  const stat = (label, value) => h('div', { class: 'stat' }, h('span', { class: 'stat-v' }, String(value)), h('span', { class: 'stat-l small muted' }, label));
  return h('div', {},
    topbar('House record', { back: () => go('house') }),
    h('main', { class: 'screen' },
      h('h2', {}, `${p.nickname}'s House record`),
      h('section', { class: 'card', id: 'record-career' },
        h('h3', {}, `Career: ${career.title}`),
        h('p', { class: 'small muted' }, career.next
          ? `Walk ${career.next.showsToGo} more ${career.next.showsToGo === 1 ? 'show' : 'shows'} to become ${career.next.title}. Your title never changes a score.`
          : 'The top of the ladder. Your title never changes a score.')),
      h('section', { class: 'card' },
        h('div', { class: 'stats', id: 'record-stats' },
          stat('shows walked', stats.shows),
          stat('walks in all', stats.walks),
          stat('first places', stats.firsts),
          stat('Lookbook pages', `${stats.lookbook} of 10`),
          stat('pieces unlocked', `${stats.unlocked} of ${stats.unlockable}`),
          stat('Archive pieces found', `${stats.archiveFound} of ${stats.archiveTotal}`),
          stat('Archive cards read', `${stats.cardsRead} of ${stats.cardsTotal}`))),
      h('section', { class: 'card' },
        h('h3', {}, 'Best total for each brief'),
        h('ul', { class: 'plain', id: 'record-best' }, BRIEF_ORDER.filter((id) => themeInBeta(BRIEFS[id].theme)).map((id) => h('li', {}, h('span', {}, BRIEFS[id].title), h('strong', {}, id in stats.best ? String(stats.best[id]) : 'Not walked yet'))))),
      h('section', { class: 'card' },
        h('h3', {}, `Honors: ${got} of ${honors.length}`),
        h('p', { class: 'small muted' }, 'Honors are just for fun. They never pay thread or change a score.'),
        h('ul', { class: 'honors', id: 'record-honors' }, honors.map((x) => h('li', { class: x.got ? 'honor got' : 'honor' },
          h('span', { class: 'honor-mark', 'aria-hidden': 'true' }, x.got ? '★' : '☆'),
          h('span', {}, h('strong', {}, x.name), h('span', { class: 'visually-hidden' }, x.got ? ' (earned)' : ' (not yet)'), h('br'), h('span', { class: 'small muted' }, x.how))))))));
}
