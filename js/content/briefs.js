// The six v0.1 briefs (RTv5 Appendix B.1). All use the focal invitation.
// status: 'candidate' briefs run the test economy; 'preview' briefs are playable but hold rewards
// because specific research checks are still open (docs/content-flags.md).

export const THEMES = Object.freeze({
  harlem: { id: 'harlem', title: 'Harlem, 1920s', short: 'Harlem', stage: 'harlem' },
  newyork: { id: 'newyork', title: 'New York, 1950s', short: 'New York', stage: 'newyork' },
  lagos: { id: 'lagos', title: 'Lagos today', short: 'Lagos', stage: 'lagos' },
});

export const RULES = Object.freeze({
  CL1: Object.freeze({
    id: 'CL1', type: 'requires', a: 'agbada', b: 'body-garment',
    text: 'An agbada is worn over other clothing.',
    scope: 'The agbada, at a Lagos owambe.',
    ev: 'DOCUMENTED', src: 'Lagos S11 (Met 2014.751.1: "always worn over other clothing")',
    status: 'provisional', note: 'LA Craft scope review is open (RTv33).',
  }),
  CL2: Object.freeze({
    id: 'CL2', type: 'requires', a: 'agbada', b: 'sokoto',
    text: 'An agbada is worn with sokoto.',
    scope: 'The agbada, at a Lagos owambe.',
    ev: 'INTERPRETATION', src: 'Lagos S12 (Penn 2026-4-17.1: part of the gbariye outfit)',
    status: 'held', note: 'Held, not scored: an ensemble association does not prove sokoto is required (RTv33).',
  }),
});

const B = (b) => Object.freeze({ invitation: 'focal', palette: null, clashCelebrated: false, craft: [], ...b });

export const BRIEFS = Object.freeze({
  HA: B({
    id: 'HA', theme: 'harlem', title: 'Harlem portrait sitting', fromYear: 1924, toYear: 1929,
    regions: ['harlem', 'newyork'], nearRegions: ['us'], occasion: 'portrait', setting: 'A photographer\'s studio on a Harlem evening',
    k: 2, status: 'candidate', card: 'card-vanderzee',
    elements: [
      { id: 'E1', label: 'A beaded or sequined evening dress', any: ['beaded-dress'], src: 'Harlem S1, S6, S11' },
      { id: 'E2', label: 'A three-piece tuxedo with waistcoat, all one cloth', all: ['tux-jacket', 'tux-waistcoat', 'tux-trousers'], sameCloth: true, src: 'Harlem S1, S15, S16' },
      { id: 'E3', label: 'A fur or fur-trimmed coat', any: ['fur-coat'], src: 'Harlem S8, S9' },
      { id: 'E4', label: 'T-strap evening shoes', any: ['t-strap'], src: 'Harlem S22' },
      { id: 'E5', label: 'A bowler or a cloche', any: ['bowler', 'cloche'], headwear: true, src: 'Harlem S1, S20, S21' },
    ],
    intro: [
      'Welcome to a Harlem studio, somewhere between 1924 and 1929.',
      'Sitters came dressed for the camera, and the studio kept polished pieces on hand too. So a portrait shows what people wore to be photographed.',
      'Pick any two of these and make one detail unforgettable.',
    ],
    observations: [
      'In the 1924 portrait the bowler isn\'t worn at all. It\'s carried in the hand, with a cane.',
      'Van Der Zee sometimes drew jewelry straight onto his negatives, so I never trust a necklace in an old print.',
      'Those 1924 T-straps hold the strap with elastic in a channel round the top of the shoe. No buckle at all.',
      'Some pieces here are museum examples like the clothes in Van Der Zee\'s portraits. Not every one is documented in Harlem itself.',
    ],
    flags: ['Test candidate: scoring fields come from the dossier and await independent verification.', 'Retail sale in New York City counts as in-region (decision D3).'],
  }),
  HB: B({
    id: 'HB', theme: 'harlem', title: 'Harlem stage night', fromYear: 1925, toYear: 1929,
    regions: ['harlem', 'newyork'], nearRegions: ['us'], occasion: 'stage', setting: 'A Harlem stage, lights up',
    k: 2, status: 'candidate', card: 'card-walker',
    elements: [
      { id: 'E1', label: 'A sequined stage top', any: ['stage-top'], src: 'Harlem S5' },
      { id: 'E2', label: 'A chain-strand skirt', any: ['chain-skirt'], src: 'Harlem S5' },
      { id: 'E3', label: 'A draped cape', any: ['stage-cape'], src: 'Harlem S5' },
      { id: 'E4', label: 'A beaded or sequined evening dress', any: ['beaded-dress'], src: 'Harlem S1' },
      { id: 'E5', label: 'A three-piece tuxedo, all one cloth', all: ['tux-jacket', 'tux-waistcoat', 'tux-trousers'], sameCloth: true, src: 'Harlem S1, S15' },
      { id: 'E6', label: 'An ostrich-feather headdress', any: ['feather-headdress'], headwear: true, src: 'Harlem S5' },
    ],
    intro: [
      'Harlem, 1925 to 1929, and the lights are coming up.',
      'A dancer photographed in 1925 wore a sequined top, a skirt hung with chains, a draped cape and a crown of ostrich feathers.',
      'Two of these will carry the night. Give me one detail they\'ll talk about tomorrow.',
    ],
    observations: [
      'That 1925 costume hangs the cape from the shoulders and lets it fall down the back. All the movement is behind you.',
      'Strings of beads hung from that headdress toward the chest. Stage pieces are built to be seen from the back row.',
      'That dancer was a working professional, and the costume was built for performing. Dress it like an artist\'s, not a prop.',
    ],
    flags: ['Test candidate: scoring fields come from the dossier and await independent verification.'],
  }),
  FA: B({
    id: 'FA', theme: 'newyork', title: 'New York evening gala', fromYear: 1953, toYear: 1958,
    regions: ['newyork'], nearRegions: ['us'], occasion: 'evening', setting: 'A New York ballroom, 1950s',
    k: 3, status: 'candidate', card: 'card-lowe',
    elements: [
      { id: 'E1', label: 'A fitted boned bodice with a full skirt', any: ['boned-bodice-full-skirt'], src: 'New York items 1–4 (S9, S17, S20)' },
      { id: 'E2', label: 'A strapless or sweetheart neckline', any: ['strapless-sweetheart'], src: 'New York items 1, 4, 5' },
      { id: 'E3', label: 'Contrast-lined folds, bows or streamers', any: ['contrast-folds'], src: 'New York items 2–4' },
      { id: 'E4', label: 'An evening wrap or evening coat', any: ['evening-wrap', 'evening-coat'], src: 'New York items 8, 9' },
      { id: 'E5', label: 'Embroidered satin evening pumps', any: ['embroidered-pumps'], src: 'New York item 10 (S38)' },
    ],
    intro: [
      'New York, 1953 to 1958: a gala night.',
      'Some of Ann Lowe\'s gowns hid serious engineering inside: boned bodices, and petticoats hooked and snapped in place.',
      'This one asks for three signatures. Make one detail sing.',
    ],
    observations: [
      'In one documented Lowe ball gown the petticoat belongs to the dress. It\'s hooked and snapped inside, not a separate piece.',
      'Etiquette writers of these years did print glove rules, but this game hasn\'t checked them, so I won\'t grade gloves.',
    ],
    flags: ['Test candidate: item records were checked against the museums on Dec 8, 2026 (decision D32).', 'Most New York pieces are documented as made in New York; where they were worn is not recorded.'],
  }),
  FB: B({
    id: 'FB', theme: 'newyork', title: 'New York cocktail party', fromYear: 1955, toYear: 1958,
    regions: ['newyork'], nearRegions: ['us'], occasion: 'party', setting: 'A New York party, late 1950s',
    k: 2, status: 'candidate', card: 'card-valdes',
    elements: [
      { id: 'E1', label: 'A cocktail dress with its short jacket', all: ['cocktail-dress', 'spencer-jacket'], src: 'New York S36 (Met C.I.59.16.6a,b)' },
      { id: 'E2', label: 'A calf-length party gown with contrast bows', any: ['calf-party-gown'], src: 'New York S20 (1957)' },
      { id: 'E3', label: 'A matching evening wrap', any: ['matching-wrap'], src: 'New York S20' },
      { id: 'E4', label: 'Embroidered satin pumps', any: ['embroidered-pumps'], src: 'New York S38' },
    ],
    intro: [
      'A New York cocktail party, 1955 to 1958.',
      'One 1957 party gown came with a matching satin wrap. One cocktail dress came with a jacket that made it two outfits in one.',
      'Choose two of these and let one detail lead.',
    ],
    observations: [
      'That 1955 cocktail dress works with or without its spencer. The jacket covers the dress\'s trim.',
      'The 1957 party gown sat over netting and a crinoline. Whether the crinoline was attached isn\'t recorded.',
    ],
    flags: ['Test candidate: item records were checked against the museums on Dec 8, 2026 (decision D32).', 'Most New York pieces are documented as made in New York; where they were worn is not recorded.'],
  }),
  LA: B({
    id: 'LA', theme: 'lagos', title: 'Lagos owambe guest', fromYear: 2020, toYear: 2026,
    regions: ['lagos'], nearRegions: ['nigeria'], occasion: 'party', setting: 'An owambe party in Lagos',
    k: 2, status: 'preview', card: 'card-asooke',
    palette: [8, 45], paletteNote: 'The event cloth\'s hues (coral and gold). The celebrant sets colors for each event (Lagos S20, S26, S27); these colors are the game\'s choice.',
    craft: ['CL1'],
    elements: [
      { id: 'E1', label: 'Wear the event\'s aso-ebi cloth', any: ['asoebi'], src: 'Lagos S20, S26, S27, S28' },
      { id: 'E2', label: 'Iro and buba', all: ['iro', 'buba'], src: 'Lagos S25, S26, S32' },
      { id: 'E3', label: 'Agbada over buba and sokoto', all: ['agbada', 'buba', 'sokoto'], src: 'Lagos S11, S12, S26' },
      { id: 'E4', label: 'Lace with sequins or a metallic shine', any: ['gold-lace'], src: 'Lagos S26, S27' },
      { id: 'E5', label: 'A gele', any: ['gele'], headwear: true, src: 'Lagos S25, S26, S27' },
    ],
    intro: [
      'An owambe in Lagos, any time from 2020 to now.',
      'The celebrant sets the cloth or its colors, and guests wear them. Tonight\'s colors are coral and gold.',
      'Two signatures, one detail people remember.',
    ],
    observations: [
      'An aso oke wrapper is narrow hand-woven strips sewn edge to edge. Count the seams sometime.',
      'Adire wrappers are two lengths joined, and the seam is worn running across, not down.',
    ],
    flags: ['Preview: Lagos practice rests on reporting; corroborated-interpretation review is open.', 'Preview: Craft rule CL1 scope review is open; CL2 (sokoto) is held and not scored.', 'Preview: the event cloth colors are the game\'s choice.'],
  }),
  LB: B({
    id: 'LB', theme: 'lagos', title: 'Lagos office day', fromYear: 2022, toYear: 2026,
    regions: ['lagos'], nearRegions: ['nigeria'], occasion: 'work', setting: 'A Lagos office, a weekday morning',
    k: 1, status: 'preview', card: 'card-adire',
    elements: [
      { id: 'E1', label: 'A local textile worked into office clothes', any: ['office-local-textile'], src: 'Lagos S34, S35, S36 (corroboration open)' },
    ],
    intro: [
      'A weekday in a Lagos office, 2022 to now.',
      'Trend columns describe people working local cloth such as adire, aso oke and ankara into what they wear on weekdays.',
      'One signature is enough here. Make one detail count.',
    ],
    observations: [
      'Adire patterns are made before dyeing: tied with raffia, painted with cassava paste or stitched.',
      'Aso oke for a tie is still woven in narrow strips. Small pieces, same loom.',
    ],
    flags: ['Preview: office use rests on BusinessDay trend columns that share an author or describe off-duty wear; independent corroboration is open.', 'Preview: comfort footwear, senator suit, bubu and denim stay unscored (single-source).'],
  }),
});

export const BRIEF_ORDER = Object.freeze(['HA', 'HB', 'FA', 'FB', 'LA', 'LB']);
