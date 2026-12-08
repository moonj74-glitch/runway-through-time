// Alterations: cosmetic hem, sleeve and print changes, in the Design Studio and in shows. They change the drawing,
// never the item, its tags or a score. Each list includes the piece's own value. A walked look keeps only the
// changed values (canonicalAlt), so saves stay small and the same look always has the same key.
// Left out until research says otherwise: the train gown, strapless or one-shoulder sleeves, Lagos wrappers and bubas.
const HEMS4 = ['knee', 'calf', 'ankle', 'floor'];
const SLEEVES4 = ['none', 'cap', 'short', 'long'];

export const ALTERATIONS = {
  'h-dress-beaded-silver': { length: HEMS4, sleeve: SLEEVES4 },
  'h-dress-beaded-long': { length: HEMS4, sleeve: SLEEVES4 },
  'h-stage-top': { sleeve: SLEEVES4 },
  'h-chain-skirt': { length: ['knee', 'calf', 'ankle'] },
  'n-gown-velvet': { length: ['calf', 'ankle', 'floor'] },
  'n-gown-fauxwrap': { length: ['calf', 'ankle', 'floor'] },
  'n-gown-party': { length: HEMS4 },
  'n-dress-cocktail': { length: HEMS4, sleeve: SLEEVES4 },
  'n-gown-birds': { length: ['calf', 'ankle', 'floor'] },
  'l-gown-lace': { length: ['ankle', 'floor'], sleeve: ['cap', 'short', 'long'] },
  'l-dress-ankara': { length: ['knee', 'calf', 'ankle'], sleeve: SLEEVES4 },
  'b-shirt-white': { sleeve: ['short', 'long'] },
};

// Prints (the first step of the design mode): a motif drawn in the piece's own colorway. Lagos cloth and prints
// belong to their garments, and the fur coat keeps its fur, so those are left out.
export const PRINTS = ['plain', 'dots', 'stripes', 'checks', 'zigzag'];
export const PRINT_ITEMS = Object.freeze([
  'h-dress-beaded-silver', 'h-dress-beaded-long', 'h-tux-jacket', 'h-tux-waistcoat', 'h-tux-trousers', 'h-stage-top',
  'h-chain-skirt', 'h-cape', 'n-gown-velvet', 'n-gown-fauxwrap', 'n-gown-party', 'n-gown-print', 'n-coat-cocoon',
  'n-dress-cocktail', 'n-jacket-spencer', 'n-gown-birds', 'n-jacket-dinner', 'b-shirt-white',
]);

export const ALTER_LABELS = {
  length: { title: 'Hem', knee: 'Knee', calf: 'Calf', ankle: 'Ankle', floor: 'Floor' },
  sleeve: { title: 'Sleeves', none: 'None', cap: 'Cap', short: 'Short', long: 'Long' },
  texture: { title: 'Print', own: 'Original', plain: 'Plain', dots: 'Dots', stripes: 'Stripes', checks: 'Checks', zigzag: 'Zigzag' },
};
const TEXT = { plain: 'plain cloth', dots: 'dot print', stripes: 'stripe print', checks: 'check print', zigzag: 'zigzag print' };

// What can be changed on a piece: its shape options plus, where offered, prints (its own texture first).
export function alterOptions(item) {
  const shape = ALTERATIONS[item.id];
  if (!PRINT_ITEMS.includes(item.id)) return shape || null;
  const own = item.art.texture || 'plain';
  return { ...shape, texture: [own, ...PRINTS.filter((t) => t !== own)] };
}

const own = (item, k) => item.art[k] ?? (k === 'texture' ? 'plain' : undefined);

// The values that differ from the piece's own, in a fixed order, or null when nothing is changed.
export function canonicalAlt(item, alt) {
  const opts = alt && typeof alt === 'object' && alterOptions(item);
  if (!opts) return null;
  const out = {};
  for (const k of Object.keys(opts)) if (opts[k].includes(alt[k]) && alt[k] !== own(item, k)) out[k] = alt[k];
  return Object.keys(out).length ? out : null;
}

export function alterLabel(item, k, v) {
  return k === 'texture' && v === item.art.texture && !PRINTS.includes(v) ? ALTER_LABELS.texture.own : ALTER_LABELS[k][v];
}

// The item as drawn with a look entry's alterations; values not on the item's list are ignored.
export function altered(item, alt) {
  const opts = alt && alterOptions(item);
  if (!opts) return item;
  const art = { ...item.art };
  for (const k of Object.keys(opts)) if (opts[k].includes(alt[k])) art[k] = alt[k];
  return { ...item, art };
}

// "floor hem, long sleeves, dot print" for the changed values only, or ''.
export function alterText(item, alt) {
  const c = canonicalAlt(item, alt);
  if (!c) return '';
  return Object.keys(c)
    .map((k) => (k === 'texture' ? TEXT[c[k]] : `${ALTER_LABELS[k][c[k]].toLowerCase()} ${k === 'length' ? 'hem' : 'sleeves'}`)).join(', ');
}
