// Six history cards (RTv5 Appendix B.3), with the RTv33/RTv36 qualifications applied.
// Every card's sources are listed in docs/sources.md.

export const CARDS = Object.freeze({
  'card-vanderzee': Object.freeze({
    id: 'card-vanderzee', theme: 'harlem', title: 'James Van Der Zee (1886–1983)',
    body: [
      'By the late 1910s, James Van Der Zee had his own photography studio in Harlem.',
      'Sitters could choose painted backdrops, props and polished wardrobe options. He retouched and hand-colored his prints, and sometimes drew (and once in a while etched) extra jewelry onto the negative.',
      'His 1924 "Portrait of a Couple" shows a beaded evening dress and a three-piece tuxedo.',
    ],
    sources: 'National Gallery of Art: 2000.83.1 and the 2021 exhibition pages (Harlem S1–S3).',
  }),
  'card-walker': Object.freeze({
    id: 'card-walker', theme: 'harlem', title: 'A\'Lelia Walker (1885–1931)',
    body: [
      'A\'Lelia Walker hosted the Dark Tower, a Harlem gathering place in the Walker townhouse on West 136th Street. It opened in October 1927 and closed in October 1928.',
      'Langston Hughes called her "the joy goddess of Harlem\'s 1920s."',
      'Her signature turban was said to be as legendary as her parties.',
    ],
    sources: 'National Trust for Historic Preservation; BlackPast (Harlem S28, S29). Sources differ on her birthplace and the exact day she died.',
  }),
  'card-lowe': Object.freeze({
    id: 'card-lowe', theme: 'newyork', title: 'Ann Lowe (ca. 1898–1981)',
    body: [
      'Born in Clayton, Alabama, Ann Lowe ran salons on Madison and Lexington Avenues in New York.',
      'In 1953 she designed Jacqueline Bouvier\'s wedding dress: 50 yards of ivory silk taffeta with a bouffant skirt and tiny wax flowers. When a burst pipe ruined most of the wedding party\'s gowns ten days before the wedding, she remade them, and she wasn\'t credited at the time.',
      'Some of her ball gowns hide careful engineering: boned bodices, and petticoats attached inside with hooks and snaps.',
    ],
    sources: 'The Met; JFK Library; National Archives (Prologue); NMAAHC 2007.3.21 and 2007.3.25 (New York S3, S9, S10, S26–S28). The wedding dress is on this card only; it is not in the wardrobe.',
  }),
  'card-valdes': Object.freeze({
    id: 'card-valdes', theme: 'newyork', title: 'Zelda Wynn Valdes (1905–2001)',
    body: [
      'By 1948, Zelda Wynn Valdes had a dressmaking shop, Zelda Wynn, on upper Broadway in New York.',
      'In the 1950s she worked on 57th Street in midtown Manhattan, where the shop was known as Chez Zelda.',
      'Many of her clients were performers. She made a beaded gown that Eartha Kitt wore around 1955, and gowns for Ella Fitzgerald\'s 1955 shows at the Mocambo in Hollywood.',
    ],
    sources: 'The Met; NMAAHC; Amsterdam News; Women\'s Activism NYC; Wikipedia for the death year (New York S37, S47, S48, S50, S51, S53). Sources differ on the shop\'s exact opening date, address and when the name Chez Zelda was first used.',
  }),
  'card-asooke': Object.freeze({
    id: 'card-asooke', theme: 'lagos', title: 'Aso oke',
    body: [
      'Aso oke is cloth hand-woven by Yoruba weavers in narrow strips, which are then sewn edge to edge.',
      'Its three classic types are sanyan (tan wild silk), alaari (crimson-to-magenta dyed silk) and etu (dark indigo, often cotton). Later cloths add Lurex and rayon.',
      'Men traditionally weave the narrow strips on horizontal looms. Women also weave a broader cloth on upright looms.',
    ],
    sources: 'Saint Louis Art Museum, 2023, and its audio guide; Smithsonian NMAfA 2000-18-1; British Museum 2018,2036.11 (Lagos S7, S14, S15).',
  }),
  'card-adire': Object.freeze({
    id: 'card-adire', theme: 'lagos', title: 'Adire',
    body: [
      'Adire is indigo resist-dyed cloth, traditionally dyed by Yoruba women. Men cut the metal stencils and did the machine stitching.',
      'Patterns are made before dyeing: by tying the cloth with raffia (oniko), painting on a cassava-starch paste (eleko) or stitching (alabere).',
      'A 1971 cloth from Ibadan called "Ibadan Dun" carries 21 motifs.',
    ],
    sources: 'V&A; Saint Louis Art Museum; Pitt Rivers Museum; British Museum Af1971,35.15 (Lagos S1, S8, S16, S17).',
  }),
});

export const CARD_ORDER = Object.freeze(['card-vanderzee', 'card-walker', 'card-lowe', 'card-valdes', 'card-asooke', 'card-adire']);

export const ARCHIVE_NOTE = Object.freeze({
  title: 'Why some things aren\'t in the wardrobe',
  body: [
    'Some clothes belong to a ceremony, a title or a faith, so the House keeps them out of the wardrobe. Royal coral beads, regalia, wedding and debutante gowns are a few.',
    'Everyday head coverings are part of how you build your own look in the avatar maker, not costumes in the wardrobe.',
  ],
});
