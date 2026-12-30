// The House of Time cast (Pitch v2 section 5). Original characters.

export const JUDGES = Object.freeze([
  Object.freeze({
    id: 'odette', name: 'Odette Bellamy', category: 'T', categoryName: 'Theme', pronouns: 'she',
    blurb: 'Head of the House of Time. Haitian-American, in her fifties, theatrical and generous, and she knows every hem.',
    art: { skin: 4, hair: 'coils', volume: 1, hairColor: 'silver', outfit: ['magenta', 'gold'], earrings: true },
  }),
  Object.freeze({
    id: 'jun', name: 'Jun Park', category: 'C', categoryName: 'Color', pronouns: 'he',
    blurb: 'Stylist, Korean-American, in his twenties. A trans man who is completely obsessed with color, and he will teach you the color wheel whether you asked or not.',
    art: { skin: 2, hair: 'straight', volume: 0, hairColor: 'black', outfit: ['teal', 'white'], glasses: true },
  }),
  Object.freeze({
    id: 'nana', name: 'Nana Akosua Mensah', category: 'K', categoryName: 'Craft', pronouns: 'she',
    blurb: 'A Ghanaian textile weaver in her seventies with a very dry sense of humor. She judges craft and tells you what cloth means.',
    art: { skin: 7, hair: 'coils', volume: 0, hairColor: 'grey', covering: 'headwrap', coveringColor: 'marigold', outfit: ['marigold', 'indigo'] },
  }),
  Object.freeze({
    id: 'marcus', name: 'Marcus Reed', category: 'P', categoryName: 'Creativity', pronouns: 'he',
    blurb: 'Black, gay, a ballroom veteran turned costume historian. He judges presence and creativity, and he has a line for everything.',
    art: { skin: 6, hair: 'shaved', volume: 0, hairColor: 'black', outfit: ['black', 'gold'], bowtie: true },
  }),
]);

export const HOST = Object.freeze({
  id: 'ines', name: 'Inés Ortega', pronouns: 'she',
  blurb: 'Mexican-American, runs the House workroom, and uses a wheelchair. She hosts Restyle and knows how every piece is built.',
  art: { skin: 3, hair: 'waves', volume: 2, hairColor: 'dark-brown', outfit: ['coral', 'charcoal'], wheelchair: true, tape: true },
});

// Rivals: two per persona; each show seats one of each, chosen from the show seed.
export const PERSONAS = Object.freeze([
  Object.freeze({ id: 'archivist', name: 'the Archivist', favors: 'T' }),
  Object.freeze({ id: 'colorist', name: 'the Colorist', favors: 'C' }),
  Object.freeze({ id: 'risktaker', name: 'the Risk-taker', favors: 'P' }),
]);

export const RIVALS = Object.freeze({
  archivist: Object.freeze([
    Object.freeze({ id: 'rv-mira', name: 'Mira Castellanos', pronouns: 'she', line: 'If it wasn\'t worn then, I don\'t want it.',
      identity: { body: 2, skin: 5, hair: 'waves', volume: 1, hairColor: 'black', covering: 'none', glasses: true, hearingAids: false, prosthetic: 'none', wheelchair: true } }),
    Object.freeze({ id: 'rv-theo', name: 'Theo Wrenfield', pronouns: 'he', line: 'Footnotes are a love language.',
      identity: { body: 1, skin: 1, hair: 'straight', volume: 0, hairColor: 'auburn', covering: 'none', glasses: false, hearingAids: true, prosthetic: 'none', wheelchair: false } }),
  ]),
  colorist: Object.freeze([
    Object.freeze({ id: 'rv-amaal', name: 'Amaal Duale', pronouns: 'she', line: 'Give me one hue and I\'ll find you its opposite.',
      identity: { body: 3, skin: 8, hair: 'waves', volume: 1, hairColor: 'black', covering: 'hijab', coveringColor: 'teal', glasses: false, hearingAids: false, prosthetic: 'none', wheelchair: false } }),
    Object.freeze({ id: 'rv-kiko', name: 'Kiko Arata', pronouns: 'they', line: 'Every look is a color wheel with shoes.',
      identity: { body: 4, skin: 2, hair: 'twists', volume: 1, hairColor: 'black', covering: 'none', glasses: true, hearingAids: false, prosthetic: 'none', wheelchair: false } }),
  ]),
  risktaker: Object.freeze([
    Object.freeze({ id: 'rv-dax', name: 'Dax Okonkwo-Reyes', pronouns: 'he', line: 'Safe is a color I don\'t own.',
      identity: { body: 5, skin: 7, hair: 'locs', volume: 2, hairColor: 'black', covering: 'none', glasses: false, hearingAids: false, prosthetic: 'left', wheelchair: false } }),
    Object.freeze({ id: 'rv-sunny', name: 'Sunny Baptiste', pronouns: 'she', line: 'One big swing per look. That\'s the rule.',
      identity: { body: 4, skin: 9, hair: 'braids', volume: 2, hairColor: 'black', covering: 'turban', coveringColor: 'coral', glasses: false, hearingAids: true, prosthetic: 'none', wheelchair: false } }),
  ]),
});
