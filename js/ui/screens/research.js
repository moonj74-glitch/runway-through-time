// Research status: the content checks that are still open, shown to players and testers as they are.
import { h } from '../dom.js';
import { go, topbar } from '../app.js';
import { BRIEFS, BRIEF_ORDER, ITEMS_LIST, RULES, themeInBeta } from '../../content/index.js';
import { statusBadge } from './house.js';

export function researchScreen() {
  const provisional = ITEMS_LIST.filter((i) => i.provisional && themeInBeta(i.theme));
  return h('div', {},
    topbar('Research status', { back: () => go('house') }),
    h('main', { class: 'screen' },
      h('h2', {}, 'What\'s still being checked'),
      h('p', {}, 'This is a test build. The history behind the briefs comes from a research dossier that hasn\'t been independently re-checked yet, so no score here is final. Preview briefs hold their rewards until their specific checks are done.'),
      BRIEF_ORDER.filter((id) => themeInBeta(BRIEFS[id].theme)).map((id) => {
        const b = BRIEFS[id];
        return h('section', { class: 'card' }, h('h3', {}, `${b.title} `, statusBadge(b)), h('ul', {}, b.flags.map((f) => h('li', { class: 'small' }, f))));
      }),
      h('section', { class: 'card' },
        h('h3', {}, 'Craft rules'),
        h('ul', {}, Object.values(RULES).map((r) => h('li', { class: 'small' }, `${r.id}: ${r.text} Status: ${r.status}. ${r.note}`)))),
      h('section', { class: 'card' },
        h('h3', {}, `Pieces whose dates or places are still being checked (${provisional.length})`),
        h('ul', {}, provisional.map((i) => h('li', { class: 'small' }, `${i.name}: ${i.uses.map((u) => u.note || `${u.ev.toLowerCase()} (${u.src})`).join(' ')}`))))));
}
