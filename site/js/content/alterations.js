// Alterations Room (Design Studio only): cosmetic hem and sleeve changes. They change the drawing, never the
// item, its tags or a score, and Studio looks are not saved. Each list includes the piece's own value.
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

export const ALTER_LABELS = {
  length: { title: 'Hem', knee: 'Knee', calf: 'Calf', ankle: 'Ankle', floor: 'Floor' },
  sleeve: { title: 'Sleeves', none: 'None', cap: 'Cap', short: 'Short', long: 'Long' },
};

// The item as drawn with a look entry's alterations; values not on the item's list are ignored.
export function altered(item, alt) {
  const opts = ALTERATIONS[item.id];
  if (!alt || !opts) return item;
  const art = { ...item.art };
  for (const k of Object.keys(opts)) if (opts[k].includes(alt[k])) art[k] = alt[k];
  return { ...item, art };
}

// "floor hem, long sleeves" for the changed values only, or ''.
export function alterText(item, alt) {
  const opts = ALTERATIONS[item.id];
  if (!alt || !opts) return '';
  return Object.keys(opts).filter((k) => opts[k].includes(alt[k]) && alt[k] !== item.art[k])
    .map((k) => `${ALTER_LABELS[k][alt[k]].toLowerCase()} ${k === 'length' ? 'hem' : 'sleeves'}`).join(', ');
}
