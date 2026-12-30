// Swatches. Neutral is a reviewed decision for each swatch, never inferred from its name.
// `src` names the documented record where a museum record gives the color; everything else is
// the game's own interpretation.

const S = (id, name, L, hue, neutral, review, rgb, src = null) => ({ id, name, L, hue, neutral, review, rgb, src });

export const SWATCHES = Object.freeze(Object.fromEntries([
  // Reviewed neutrals
  S('black', 'Black', 12, null, true, 'achromatic', '#1d1b1f'),
  S('charcoal', 'Charcoal', 28, null, true, 'achromatic dark grey', '#3d3b40'),
  S('white', 'White', 97, null, true, 'achromatic', '#f7f6f2'),
  S('ivory', 'Ivory', 93, 48, true, 'near-achromatic off-white; reviewed neutral', '#f1ead7'),
  S('cream', 'Cream', 88, 45, true, 'near-achromatic; museum records call it cream; reviewed neutral', '#eadfc4', 'NMAAHC 2007.3.25; NMAAHC 2007.3.163'),
  S('silver', 'Silver', 76, null, true, 'achromatic metallic', '#c4c7cc', 'MCNY 72.206AB'),
  S('sanyan', 'Sanyan (undyed silk)', 80, 40, true, 'undyed raw silk; records say only "undyed", so the shade drawn is the game\'s; reviewed neutral', '#d9ccb0', 'Saint Louis Art Museum, 2023'),
  // Reviewed chromatic
  S('gold', 'Gold', 64, 45, false, 'metallic gold reviewed as a color, not a neutral', '#c9a23a'),
  S('midnight', 'Midnight navy', 24, 228, false, 'reviewed chromatic (dark blue)', '#22305a'),
  S('azure', 'Azure', 55, 205, false, 'chromatic', '#3f8fcb'),
  S('orange', 'Orange', 58, 26, false, 'chromatic', '#e0782f'),
  S('magenta', 'Magenta', 42, 322, false, 'chromatic', '#b02a7c', 'Monmouth County Historical Association 2007.3'),
  S('rose', 'Rose', 72, 345, false, 'chromatic', '#e48aa6'),
  S('red', 'Red', 42, 356, false, 'chromatic', '#bf2733'),
  S('emerald', 'Emerald', 38, 152, false, 'chromatic', '#1f8a5b', 'NMAAHC 2007.3.163'),
  S('dark-purple', 'Dark purple', 24, 282, false, 'chromatic', '#4a2263', 'FIT 77.60.1'),
  S('dark-red', 'Dark red', 30, 352, false, 'chromatic', '#7a1b2a', 'NMAAHC 2007.3.25'),
  S('pale-pink', 'Pale pink', 88, 348, false, 'chromatic; light but clearly pink', '#f6d3dc', 'Monmouth County Historical Association 2007.3'),
  S('blue', 'Blue', 48, 218, false, 'chromatic', '#3a64b8', 'FIT 2016.78.7'),
  S('lavender', 'Light purple', 74, 268, false, 'chromatic', '#b8a0dc', 'FIT 2016.78.7'),
  S('yellow', 'Yellow', 76, 50, false, 'chromatic', '#f0cc45', 'FIT 2016.78.1'),
  S('dark-green', 'Dark green', 24, 148, false, 'chromatic', '#1e4f37', 'NMAAHC 2007.3.164ab'),
  S('etu', 'Etu indigo', 22, 232, false, 'chromatic; the etu aso oke type is named for indigo', '#1c2550', 'Saint Louis Art Museum, 2023'),
  S('indigo', 'Indigo', 30, 228, false, 'chromatic', '#2b3a78', 'V&A CIRC.591-1965 (object, pre-period)'),
  S('coral', 'Coral', 60, 8, false, 'chromatic', '#e8664f'),
  S('marigold', 'Marigold', 66, 40, false, 'chromatic', '#eda634'),
  S('teal', 'Teal', 42, 178, false, 'chromatic', '#1d8c86'),
  S('leaf', 'Leaf green', 50, 100, false, 'chromatic', '#6aa63a'),
  S('royal', 'Royal blue', 42, 225, false, 'chromatic', '#2f4fb0'),
  S('fuchsia', 'Fuchsia', 52, 315, false, 'chromatic', '#d23d9b'),
  S('sky', 'Sky blue', 74, 200, false, 'chromatic', '#8cc4e6'),
  S('plum', 'Plum', 32, 300, false, 'chromatic', '#6b2a66'),
  S('brown', 'Brown', 30, 25, false, 'reviewed chromatic: a dark warm orange, not treated as neutral', '#6b4026'),
  S('camel', 'Camel', 60, 32, false, 'reviewed chromatic: warm tan', '#c08d55'),
].map((s) => [s.id, Object.freeze(s)])));
