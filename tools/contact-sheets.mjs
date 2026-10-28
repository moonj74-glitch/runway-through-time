// Writes the fitting contact sheets to docs/contact-sheets/ (RTv5 section 17, test T20's visual record).
import { mkdirSync } from 'node:fs';
import { renderSheets } from './lib/sheet.mjs';
import { ITEMS_LIST, ITEMS_BY_ID } from '../site/js/content/items.js';
import { defaultAvatar, HAIR_STYLES, HAIR_VOLUMES, COVERINGS, SKIN_TONES } from '../site/js/content/identity.js';
import { FIT_TABLE, HEADWEAR } from '../site/js/content/fit.js';

const out = new URL('../docs/contact-sheets/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const BODIES = [1, 2, 3, 4, 5];
const POSES = [['standing', false], ['walking', false], ['seated', false], ['standing', true]];
const poseName = ([p, w]) => (w ? 'wheelchair' : p);

// A complete look around each item so every garment is seen in context.
function lookFor(item) {
  const base = { dress: [], top: [{ id: 'l-trousers-relaxed', cw: 'charcoal' }], bottom: [{ id: 'b-shirt-white' }], feet: [{ id: 'b-shirt-white' }, { id: 'l-trousers-relaxed', cw: 'charcoal' }] }[item.slot];
  const look = [{ id: item.id }];
  if (item.slot === 'dress' || item.slot === 'top' || item.slot === 'bottom' || item.slot === 'feet') look.push(...base);
  else look.push({ id: 'b-shirt-white' }, { id: 'l-trousers-relaxed', cw: 'charcoal' });
  if (item.slot !== 'feet') look.push({ id: 'b-oxfords' });
  if (item.slot === 'vest' || item.slot === 'pin') look.push({ id: 'h-tux-trousers' }, { id: 'h-tux-waistcoat' });
  const seen = new Set();
  return look.filter((e) => { const s = ITEMS_BY_ID[e.id].slot; if (seen.has(s)) return false; seen.add(s); return true; });
}

const sheets = [];
for (const theme of ['harlem', 'newyork', 'lagos', 'basics']) {
  const items = ITEMS_LIST.filter((i) => i.theme === theme);
  const rows = items.map((item) => ({
    label: item.name,
    cells: BODIES.flatMap((body) => POSES.map((p) => item.art.g === 'slip'
      ? { caption: `B${body} ${poseName(p)}`, note: 'hidden underlayer: not drawn' }
      : { caption: `B${body} ${poseName(p)}`, opts: { avatar: { ...defaultAvatar(), body, skin: [2, 9, 5, 7, 3][body - 1], hair: ['coils', 'locs', 'waves', 'braids', 'straight'][body - 1], volume: 1, wheelchair: p[1] }, look: lookFor(item), pose: p[0] } })),
  }));
  sheets.push({ title: `Garments: ${theme} (5 bodies x standing, walking, seated, wheelchair)`, file: `garments-${theme}.jpg`, rows, options: { cell: 64 } });
}

// Hair styles and volumes; skin tones
sheets.push({
  title: 'Hair: seven styles x three volumes; skin tones',
  file: 'identity-hair-skin.jpg',
  rows: [
    ...HAIR_VOLUMES.map((v) => ({ label: `volume ${v}`, cells: HAIR_STYLES.map((h) => ({ caption: h, opts: { avatar: { ...defaultAvatar(), hair: h, volume: v, skin: 6 }, look: [{ id: 'b-shirt-white' }, { id: 'l-trousers-relaxed', cw: 'charcoal' }, { id: 'b-oxfords' }] } })) })),
    { label: 'skin tones', cells: SKIN_TONES.map((s) => ({ caption: `tone ${s.id}`, opts: { avatar: { ...defaultAvatar(), skin: s.id, hair: 'waves' }, look: [{ id: 'l-dress-ankara' }, { id: 'l-sandals' }] } })) },
  ],
  options: { cell: 100 },
});

// Coverings with glasses and hearing aids, every body, standing and wheelchair
sheets.push({
  title: 'Head coverings with glasses and hearing aids (all bodies)',
  file: 'identity-coverings-aids.jpg',
  rows: COVERINGS.map((c) => ({ label: c, cells: BODIES.flatMap((body) => [false, true].map((aids) => ({ caption: `B${body}${aids ? ' glasses+aids' : ''}`, opts: { avatar: { ...defaultAvatar(), body, covering: c, coveringColor: 'plum', glasses: aids, hearingAids: aids, hair: 'coils', volume: 2, skin: body * 2 }, look: [{ id: 'l-buba-plain', cw: 'marigold' }, { id: 'l-iro-etu' }, { id: 'l-sandals' }] } }))) })),
  options: { cell: 90 },
});

// Headwear over each covering and hair volume (conflicts shown as notes)
for (const id of HEADWEAR) {
  const item = ITEMS_BY_ID[id];
  const rows = COVERINGS.map((c) => ({
    label: `${item.name} / ${c}`,
    cells: (c === 'none' ? HAIR_STYLES.slice(0, 7) : ['v0', 'v1', 'v2']).map((h, i) => {
      const fit = FIT_TABLE[id][c];
      if (!fit.ok) return { caption: c, note: `conflict: ${fit.reason}` };
      const volume = c === 'none' ? 2 : i;
      return { caption: c === 'none' ? `${h} large` : `volume ${i}`, opts: { avatar: { ...defaultAvatar(), covering: c, hair: c === 'none' ? h : 'coils', volume, skin: 5 + (i % 4) }, look: [{ id: 'l-buba-plain', cw: 'teal' }, { id: 'l-sokoto-plain', cw: 'ivory' }, { id: 'l-sandals' }, { id }] } };
    }),
  }));
  sheets.push({ title: `Headwear fit: ${item.name}`, file: `headwear-${id}.jpg`, rows, options: { cell: 96 } });
}

// Prosthetic leg with every shoe and hem
const shoes = ITEMS_LIST.filter((i) => i.slot === 'feet');
const hems = ['l-trousers-relaxed', 'h-tux-trousers', 'l-dress-ankara', 'n-dress-cocktail', 'h-dress-beaded-silver', 'n-gown-velvet', 'l-iro-etu'];
sheets.push({
  title: 'Prosthetic leg (figure\'s left and right) with every shoe and hem',
  file: 'prosthetic-shoes-hems.jpg',
  rows: shoes.flatMap((s) => ['left', 'right'].map((side) => ({ label: `${s.name} (${side})`, cells: hems.map((h) => ({ caption: ITEMS_BY_ID[h].name, opts: { avatar: { ...defaultAvatar(), prosthetic: side, skin: 4, body: 3 }, look: [{ id: s.id }, { id: h }, ...(ITEMS_BY_ID[h].slot === 'bottom' ? [{ id: 'b-shirt-white' }] : [])] } })) }))),
  options: { cell: 80 },
});

// Seated and wheelchair versions of long garments, every body
const longOnes = ITEMS_LIST.filter((i) => ['floor', 'ankle', 'calf'].includes(i.art.length) || ['agbada', 'cape', 'coat'].includes(i.art.g));
sheets.push({
  title: 'Long garments seated and in the wheelchair (all bodies)',
  file: 'seated-wheelchair-long.jpg',
  rows: longOnes.map((item) => ({ label: item.name, cells: BODIES.flatMap((body) => [false, true].map((w) => ({ caption: `B${body} ${w ? 'wheelchair' : 'seated'}`, opts: { avatar: { ...defaultAvatar(), body, wheelchair: w, skin: body + 3 }, look: lookFor(item), pose: 'seated' } }))) })),
  options: { cell: 64 },
});

// Layering: shirt, waistcoat, jacket, coat; buba and agbada; bodies 1-5
sheets.push({
  title: 'Layering: shirt + waistcoat + jacket + coat; buba + sokoto + agbada; dress + spencer + wrap',
  file: 'layering.jpg',
  rows: [
    { label: 'tuxedo + coat', cells: BODIES.map((body) => ({ caption: `B${body}`, opts: { avatar: { ...defaultAvatar(), body }, look: [{ id: 'b-shirt-white' }, { id: 'h-tux-trousers' }, { id: 'h-tux-waistcoat' }, { id: 'h-tux-jacket' }, { id: 'h-coat-fur' }, { id: 'b-oxfords' }, { id: 'b-bowtie', cw: 'gold' }] } })) },
    { label: 'agbada set', cells: BODIES.map((body) => ({ caption: `B${body}`, opts: { avatar: { ...defaultAvatar(), body }, look: [{ id: 'l-asoebi-buba' }, { id: 'l-asoebi-sokoto' }, { id: 'l-asoebi-agbada' }, { id: 'l-loafers' }] } })) },
    { label: 'cocktail set', cells: BODIES.map((body) => ({ caption: `B${body}`, opts: { avatar: { ...defaultAvatar(), body }, look: [{ id: 'n-dress-cocktail', cw: 'emerald' }, { id: 'n-jacket-spencer', cw: 'emerald' }, { id: 'n-wrap-satin' }, { id: 'n-pumps-embroidered' }, { id: 'n-gloves-suede' }, { id: 'b-bag' }] } })) },
  ],
  options: { cell: 110 },
});

const files = await renderSheets(sheets, out);
console.log(files.length, 'sheets');
