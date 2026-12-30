// Wardrobe shop: thread buys pieces in a fixed, visible order for each theme, at 20 each.
import { h, btn, confirmDialog, toast, dots } from '../dom.js';
import { app, go, working, commit, topbar, notSavedText } from '../app.js';
import { THEMES, themeInBeta, PURCHASE_ORDER, ARCHIVE_ORDER, ITEMS_BY_ID, ECONOMY } from '../../content/index.js';
import { nextPurchase, purchase } from '../../core/game.js';
import { colorsFor } from '../../art/render.js';
import { itemInfo } from './styling.js';
import { itemThumbSvg } from '../../art/thumb.js';
import { svgEl } from '../dom.js';

export function shopScreen() {
  const p = working();
  const sections = Object.values(THEMES).filter((t) => themeInBeta(t.id)).map((t) => {
    const next = nextPurchase(p, t.id);
    const rows = PURCHASE_ORDER[t.id].map((id, i) => {
      const it = ITEMS_BY_ID[id];
      const owned = !!p.owned[id];
      const isNext = id === next;
      const buy = async () => {
        const seqAtOpen = working().saveSeq;
        const ok = await confirmDialog({ title: `Unlock ${it.name}?`, text: `This costs ${ECONOMY.unlockPrice} thread. You have ${working().balance}.`, yes: 'Unlock' });
        if (!ok) return;
        if (working().saveSeq !== seqAtOpen && nextPurchase(working(), t.id) !== id) { toast('Things changed while that was open. Please try again.'); go('shop'); return; }
        const r = purchase(working(), t.id, id);
        if (!r.ok) { toast(r.reason === 'balance' ? 'Not enough thread yet.' : 'That piece is no longer next. Please try again.'); go('shop'); return; }
        const c = await commit(r.profile, 'your unlock');
        const msg = c.ok ? `${it.name} is in your wardrobe.` : notSavedText(c);
        if (msg) toast(msg);
        go('shop');
      };
      return h('div', { class: 'card', id: `shop-${id}` },
        h('div', { class: 'row shop-head' }, svgEl(itemThumbSvg(id, null, { size: 56 }), 'thumb'), h('strong', {}, `${i + 1}. ${it.name}`), dots(colorsFor(it, null))),
        h('p', { class: 'small muted' }, it.info),
        h('div', { class: 'row' },
          owned ? h('span', { class: 'badge candidate' }, 'Unlocked')
            : isNext ? btn(`Unlock for ${ECONOMY.unlockPrice} thread`, buy, { class: 'btn small', disabled: p.balance < ECONOMY.unlockPrice || null, id: `buy-${id}` })
              : h('span', { class: 'badge locked' }, 'Unlocks after the one before it'),
          btn('About', () => itemInfo(it), { class: 'btn small ghost', 'aria-label': `About ${it.name}` })));
    });
    const archive = ARCHIVE_ORDER[t.id].items.map((id) => h('li', { class: 'small' }, p.owned[id] ? `${ITEMS_BY_ID[id].name} (found)` : 'An Archive piece not yet found'));
    return h('section', {}, h('h3', {}, t.title), h('div', { class: 'stack' }, rows), h('p', { class: 'small muted' }, 'Archive pieces can only be found as rare surprises after a show:'), h('ul', {}, archive));
  });
  return h('div', {},
    topbar('Wardrobe shop', { back: () => go('house') }),
    h('main', { class: 'screen' },
      h('h2', {}, 'Wardrobe shop'),
      h('p', {}, `You have ${p.balance} thread. Each piece costs ${ECONOMY.unlockPrice}. Unlocks give you more ways to style; they never raise the best score possible.`),
      h('p', { class: 'small muted' }, 'Earn thread by walking test-candidate briefs. No real money, ever.'),
      sections));
}

export { app };
