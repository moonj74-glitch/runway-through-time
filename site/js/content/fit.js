// Head-covering and headwear compatibility (Pitch v2 section 6). A head covering is the base layer.
// Wardrobe headwear may sit over it only when the pair is listed as compatible, with fit data.
// Pairs that don't fit are listed with a reason (docs/fit-conflicts.md) and show as unavailable;
// the game never asks the player to remove a covering. The art module draws every pair in this table,
// and the fitting test (T20) checks each compatible pair's geometry.

export const HEADWEAR = Object.freeze(['h-bowler', 'h-cloche', 'h-headdress-feather', 'l-asoebi-gele']);

const OK = (fit) => Object.freeze({ ok: true, ...fit });
const NO = (reason) => Object.freeze({ ok: false, reason });

// fit: scale (percent of the base head size) and lift (px the piece rises above the covering or hair).
export const FIT_TABLE = Object.freeze({
  'h-bowler': Object.freeze({
    none: OK({ scale: 100, lift: 0 }),
    hijab: OK({ scale: 106, lift: 3 }),
    turban: NO('A bowler\'s crown can\'t sit over the height of a wrapped turban.'),
    headwrap: NO('The headwrap\'s knot and volume sit where the bowler\'s crown would go.'),
  }),
  'h-cloche': Object.freeze({
    none: OK({ scale: 100, lift: 0 }),
    hijab: OK({ scale: 106, lift: 2 }),
    turban: NO('A close-fitting cloche can\'t cover a wrapped turban.'),
    headwrap: NO('A close-fitting cloche can\'t cover a headwrap\'s knot.'),
  }),
  'h-headdress-feather': Object.freeze({
    none: OK({ scale: 100, lift: 0 }),
    hijab: OK({ scale: 106, lift: 2 }),
    turban: OK({ scale: 110, lift: 8 }),
    headwrap: OK({ scale: 108, lift: 6 }),
  }),
  'l-asoebi-gele': Object.freeze({
    none: OK({ scale: 100, lift: 0 }),
    hijab: OK({ scale: 106, lift: 3 }),
    turban: NO('A gele and a turban are both wrapped head ties; one can\'t be tied over the other.'),
    headwrap: NO('A gele is itself a head tie, so it can\'t be tied over a headwrap.'),
  }),
});

// Hair volume never blocks headwear: pieces are drawn larger over fuller hair.
export const HAIR_VOLUME_SCALE = Object.freeze({ 0: 100, 1: 108, 2: 122 });

export function headwearFits(itemId, avatar) {
  const row = FIT_TABLE[itemId];
  if (!row) return { ok: true };
  return row[avatar.covering] || { ok: false, reason: 'Unknown covering.' };
}

// Headwear that fits every covering and every hair volume. Rivals choose only from these, so no rival
// decision ever depends on anyone's covering.
export const RIVAL_HEADWEAR = Object.freeze(HEADWEAR.filter((id) => Object.values(FIT_TABLE[id]).every((f) => f.ok)));
