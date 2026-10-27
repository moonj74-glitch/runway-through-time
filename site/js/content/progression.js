// Starter wardrobe, fixed purchase order per theme, and fixed Archive order per theme.
// Values are playtest starting points (Pitch v2 section 12).

export const ECONOMY = Object.freeze({
  base: 10,
  placementBonus: Object.freeze({ 1: 15, 2: 10, 3: 5, 4: 0 }),
  highScore: 90,
  highScoreBonus: 5,
  unlockPrice: 20,
  goldenThread: 10,
  surpriseRejectAt: 4294960000, // 429496 * 10000: values at or above are rejected and redrawn
  goldenBelow: 250,
  archiveBelow: 500,
});

export const STARTER = Object.freeze([
  'h-dress-beaded-silver', 'h-tux-jacket', 'h-tux-waistcoat', 'h-tux-trousers', 'h-coat-fur', 'h-tstrap', 'h-bowler',
  'h-stage-top', 'h-chain-skirt', 'h-cape',
  'n-gown-velvet', 'n-gown-fauxwrap', 'n-gown-party', 'n-wrap-satin', 'n-coat-cocoon', 'n-pumps-embroidered',
  'n-dress-cocktail', 'n-jacket-spencer',
  'l-asoebi-iro', 'l-asoebi-buba', 'l-asoebi-gele', 'l-asoebi-agbada', 'l-asoebi-sokoto', 'l-iro-etu', 'l-buba-plain',
  'l-sokoto-plain', 'l-blazer-adire', 'l-dress-ankara', 'l-trousers-relaxed', 'l-sandals', 'l-loafers',
  'b-shirt-white', 'b-oxfords', 'b-slip', 'b-stockings', 'b-bag', 'b-stole', 'b-bowtie',
]);

export const PURCHASE_ORDER = Object.freeze({
  harlem: Object.freeze(['h-dress-beaded-long', 'h-cloche', 'h-headdress-feather']),
  newyork: Object.freeze(['n-gown-print', 'n-gloves-suede', 'n-jacket-dinner']),
  lagos: Object.freeze(['l-iro-adire', 'l-iro-ankara', 'l-gown-lace', 'l-tie-asooke']),
});

// Archive pieces come only from a surprise, in this fixed order per theme.
// `validated` marks a manifest that passed the build's content checks; an unvalidated manifest
// never counts as exhausted, and its outcomes are held.
export const ARCHIVE_ORDER = Object.freeze({
  harlem: Object.freeze({ items: Object.freeze(['h-watch-chain']), validated: true }),
  newyork: Object.freeze({ items: Object.freeze(['n-gown-birds']), validated: false }),
  lagos: Object.freeze({ items: Object.freeze(['l-agbada-sanyan']), validated: false }),
});
