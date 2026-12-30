// Lookbook: ten saved looks with their stored score breakdowns and credits (never re-scored), plus PNG photos.
import { h, btn, svgEl, openDialog, confirmDialog, toast } from '../dom.js';
import { app, go, working, commit, topbar, downloadBlob } from '../app.js';
import { BRIEFS, ITEMS_BY_ID } from '../../content/index.js';
import { figureSvg } from '../../art/render.js';
import { removeFromLookbook, LOOKBOOK_SIZE } from '../../core/game.js';
import { lookPng, canShareFile } from '../export.js';
import { alterText } from '../../content/alterations.js';

export async function exportLook(opts) {
  let blob;
  try {
    blob = await lookPng(opts);
  } catch {
    toast('The photo couldn\'t be made in this browser.');
    return;
  }
  const name = `runway-through-time-${opts.briefId ? opts.briefId.toLowerCase() : 'studio'}-${opts.result ? opts.result.total : 'look'}.png`;
  const file = new File([blob], name, { type: 'image/png' });
  const url = URL.createObjectURL(blob);
  const img = h('img', { src: url, alt: 'Photo of your look with credits', id: 'png-preview' });
  const share = canShareFile(file);
  openDialog({
    title: 'Your photo',
    body: h('div', { class: 'png-preview' }, img, h('p', { class: 'small muted' }, 'Credits are added automatically. Your nickname is never on photos. On iPhone you can also press and hold the picture to save it.')),
    actions: [
      ...(share ? [{ label: 'Share or Save to Files', kind: '', onClick: () => { navigator.share({ files: [file], title: 'Runway Through Time' }).catch(() => {}); return true; } }] : []),
      { label: 'Download', kind: share ? 'secondary' : '', onClick: () => { downloadBlob(blob, name); return true; } },
      { label: 'Close', value: null },
    ],
    onClose: () => setTimeout(() => URL.revokeObjectURL(url), 1000),
  });
}

export function lookbookScreen() {
  const p = working();
  const entries = p.lookbook.map((e) => {
    const b = BRIEFS[e.briefId];
    const versionNote = e.contentVersion !== p.contentVersion ? 'Scored under earlier rules.' : '';
    const alts = e.look.map((x) => { const t = alterText(ITEMS_BY_ID[x.id], x.alt); return t && `${ITEMS_BY_ID[x.id].name}: ${t}`; }).filter(Boolean);
    return h('article', { class: 'card lb-entry', id: `lb-${e.id}` },
      svgEl(figureSvg({ avatar: e.avatar, look: e.look, uid: `lb${e.id}` }, { title: `Look for ${b.title}` })),
      h('h3', {}, `${b.title}`),
      h('p', { class: 'small' }, `Total ${e.result.total} · place ${e.placement} of 4`),
      h('p', { class: 'small muted' }, `Theme ${e.result.T} · Color ${e.result.C} · Craft ${e.result.K === null ? 'not scored' : e.result.K} · Creativity ${e.result.P}`),
      versionNote ? h('p', { class: 'small muted' }, versionNote) : null,
      alts.length ? h('p', { class: 'small lb-alts' }, `Alterations: ${alts.join('; ')}`) : null,
      h('details', {}, h('summary', {}, 'Credits'), h('ul', { class: 'small' }, e.credits.map((c) => h('li', {}, c)))),
      h('div', { class: 'row' },
        btn('Photo', () => exportLook({ look: e.look, avatar: e.avatar, briefId: e.briefId, result: e.result, placement: e.placement }), { class: 'btn small secondary' }),
        btn('Remove', async () => {
          if (!(await confirmDialog({ title: 'Remove this look?', text: 'It leaves your Lookbook. Your show results and thread don\'t change.', yes: 'Remove', danger: true }))) return;
          if (!working().lookbook.some((x) => x.id === e.id)) { toast('That look was already removed.'); return; }
          await commit(removeFromLookbook(working(), e.id), 'your Lookbook');
          go('lookbook');
        }, { class: 'btn small ghost' })));
  });
  return h('div', {},
    topbar('Lookbook', { back: () => go('house') }),
    h('main', { class: 'screen' },
      h('h2', {}, `Lookbook (${p.lookbook.length} of ${LOOKBOOK_SIZE})`),
      h('p', { class: 'muted small' }, 'Each look keeps the scores and credits it had when you saved it. Unlocking or changing your wardrobe never changes a saved look.'),
      entries.length ? h('div', { class: 'lb-grid' }, entries) : h('p', {}, 'No saved looks yet. After a show, tap "Save my look".')));
}

export { ITEMS_BY_ID, app };
