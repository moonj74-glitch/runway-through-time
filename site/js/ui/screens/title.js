import { h, btn, svgEl } from '../dom.js';
import { go } from '../app.js';
import { stageContent } from '../../art/stage.js';
import { renderFigure } from '../../art/render.js';
import { defaultAvatar } from '../../content/identity.js';
import { GAME_VERSION } from '../../content/index.js';

export function titleScreen() {
  const models = [
    { avatar: { ...defaultAvatar(), body: 3, skin: 8, hair: 'locs', volume: 2 }, look: [{ id: 'n-gown-velvet', cw: 'emerald' }, { id: 'n-pumps-embroidered' }] },
    { avatar: { ...defaultAvatar(), body: 2, skin: 3, hair: 'shaved', glasses: true }, look: [{ id: 'b-shirt-white' }, { id: 'h-tux-trousers' }, { id: 'h-tux-waistcoat' }, { id: 'h-tux-jacket' }, { id: 'b-bowtie', cw: 'gold' }, { id: 'b-oxfords' }] },
    { avatar: { ...defaultAvatar(), body: 4, skin: 6, covering: 'hijab', coveringColor: 'plum' }, look: [{ id: 'l-asoebi-buba' }, { id: 'l-asoebi-iro' }, { id: 'l-sandals', cw: 'teal' }] },
  ];
  const figs = models.map((m, i) => {
    const f = renderFigure({ ...m, uid: `tt${i}` });
    return `<svg x="${70 + i * 90}" y="96" width="80" height="179" viewBox="0 -56 240 536">${f.svg}</svg>`;
  }).join('');
  const art = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" role="img" aria-label="Three models on the House of Time runway">${stageContent('house', 'tst')}${figs}</svg>`;
  return h('div', {},
    h('main', { class: 'screen title-screen' },
      h('h1', { class: 'logo' }, 'Runway Through Time', h('small', {}, 'The House of Time')),
      svgEl(art, 'title-art'),
      h('p', {}, 'Style a look for a real place and time in history, walk the runway, and hear what four judges think.'),
      h('div', { class: 'row', style: null }, btn('Play', () => go('profiles'), { class: 'btn big', id: 'play' })),
      h('p', { class: 'small muted' }, `Version ${GAME_VERSION}, test build. Historical research checks are still open, so scores and rewards are for playtesting.`),
      h('p', { class: 'small' }, h('a', { href: 'privacy.html' }, 'Privacy: what this game stores'))));
}
