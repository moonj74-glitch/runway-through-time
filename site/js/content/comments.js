// Judge comment bank. Keyed by judge, reason code and band:
// b1 = 90–100, b2 = 75–89, b3 = 55–74, b4 = 0–54. At least two variants per entry.
// Templates may name only items, swatches and brief elements ({item}, {other}, {swatch}, {element},
// {scheme}), plus the player's chosen pronouns ({they}, {them}, {their}). There are no placeholders for
// body, skin, hair, Identity items or pose.

export const BANK = Object.freeze({
  odette: {
    elements: {
      b1: [
        '{element}: that is the moment I asked for, and you delivered it.',
        'You read the brief like a historian. {element}, exactly right for the room.',
        'Every piece belongs here, and {element} sealed it. Bravo.',
      ],
    },
    missing: {
      b2: [
        'Close! I was still waiting for {element}. That\'s where this moment lives.',
        'Lovely work, but the brief also asked for {element}.',
      ],
      b3: [
        'I can see the idea, but {element} never walked in.',
        'Half the signature is here. Bring me {element} next time.',
      ],
      b4: [
        'Darling, this could be any year. Start with {element}.',
        'The brief is the map. {element} is the first stop.',
      ],
    },
    out: {
      b1: [
        'Gorgeous, but the {item} arrived from another decade entirely.',
        'So nearly perfect. The {item} belongs to a different chapter of history.',
      ],
      b2: [
        'The {item} wandered in from another time. Everything else is right here.',
        'I love the story, but the {item} is out of period for this room.',
      ],
      b3: [
        'The {item} pulls the whole look out of these years.',
        'Too many visitors from other decades, starting with the {item}.',
      ],
      b4: [
        'This look is time-traveling. The {item} especially has the wrong ticket.',
        'Let\'s come back to these years. The {item} lives somewhere else.',
      ],
    },
    near: {
      b1: [
        'Beautiful. The {item} is from just next door in history, but only just.',
        'Very nearly spot on. The {item} is close to these years rather than in them.',
      ],
      b2: [
        'The {item} is near the period, not inside it. Everything else sits right.',
        'Good instincts. The {item} is a near neighbor rather than a resident.',
      ],
      b3: [
        'Several pieces, like the {item}, are near this moment rather than in it.',
        'The {item} and friends are close to the period, but not of it.',
      ],
      b4: [
        'Most of this sits near the period, starting with the {item}. Come all the way in.',
        'The {item} is visiting from nearby. So is too much else.',
      ],
    },
    occasion: {
      b1: [
        'Divine, though the {item} was dressed for a different occasion.',
        'The {item} is lovely, just for another kind of evening.',
      ],
      b2: [
        'The {item} is dressed for somewhere else tonight.',
        'Right era, but the {item} was made for a different occasion.',
      ],
      b3: [
        'Several pieces, starting with the {item}, are dressed for another occasion.',
        'The {item} and its friends came to the wrong party.',
      ],
      b4: [
        'This look is for a different occasion altogether. Look again at the {item}.',
        'Right city, wrong event. The {item} tells me so.',
      ],
    },
  },
  jun: {
    neutral: {
      b1: [
        'All neutrals, with real contrast from {swatch} to light. That range does the work.',
        'No hues at all, and it still pops, because the lights and darks are far apart.',
      ],
      b2: [
        'All neutrals, but the tones sit too close together. Push the light and dark further apart.',
        'Quiet neutrals. A darker or lighter piece would give it depth.',
      ],
    },
    mono: {
      b1: [
        'One color family, {swatch}, held all the way through. Monochrome done right.',
        'Monochrome in {swatch}. It reads as one confident idea.',
        'Everything lives near {swatch} on the wheel. That\'s monochrome, and it\'s calm.',
      ],
    },
    palette: {
      b1: [
        'Every hue sits right on the event\'s palette. That\'s how you honor the cloth.',
        'You stayed inside the brief\'s colors, {swatch} included. Beautiful discipline.',
      ],
    },
    analogous: {
      b1: [
        'Neighbors on the color wheel, like {swatch} and its friends. That\'s analogous color, and it glows.',
        'These hues sit side by side on the wheel. Analogous, smooth as a gradient.',
      ],
    },
    complementary: {
      b1: [
        'Those colors sit opposite each other on the wheel. That\'s why they pop.',
        'Complementary! {swatch} across from its opposite, and the whole look hums.',
      ],
    },
    split: {
      b1: [
        'Split complementary: one hue, plus the two neighbors of its opposite. Very advanced.',
        '{swatch} against two colors near its opposite. That\'s a split complementary, and it sings.',
      ],
    },
    triadic: {
      b1: [
        'Three hues evenly spaced around the wheel. Triadic, and fearless.',
        'A triangle on the color wheel. Triadic color is hard, and you nailed it.',
      ],
    },
    near1: {
      b3: [
        'Almost a scheme. Without the {swatch} in the {item}, the rest would line up.',
        'One color is fighting the others: the {swatch} {item}. Swap it and it clicks.',
      ],
    },
    near2: {
      b4: [
        'Two colors are pulling against the rest, starting with the {swatch} {item}.',
        'Take two hues out and there\'s a scheme hiding in here. Start with the {item}.',
      ],
    },
    unmatched: {
      b4: [
        'These hues don\'t form a scheme yet. Pick two opposites or two neighbors and build from there.',
        'Every color is shouting its own song. Let one lead, starting from the {swatch} {item}.',
      ],
    },
    scattered: {
      b4: [
        'Lots of little colors and none of them leads. Give one hue the stage.',
        'Scattered color. Choose one hue and let the rest support it.',
      ],
    },
    'anchor-pulled': {
      b1: [
        'You pulled your colors straight out of the {item}. That\'s how you style around a cloth.',
        'The {item} sets the colors, and everything else echoes it. Perfect.',
      ],
    },
    'anchor-clash': {
      b1: [
        'Two cloths that don\'t share a hue, and the brief celebrates the clash. Bold and right.',
        'A clash, on purpose, where the brief wants one. I respect it.',
      ],
    },
    'anchor-disconnected': {
      b3: [
        'The {item} and the {other} share no color. Choose one cloth to lead.',
        'Two fixed cloths with nothing in common: the {item} and the {other}.',
      ],
    },
    'anchor-unpulled': {
      b3: [
        'The {swatch} {item} doesn\'t come from any color in the {other}.',
        'Pull the color of the {item} from the {other} and this look locks in.',
      ],
    },
    'anchor-many': {
      b4: [
        'Several pieces ignore the colors of the {other}, starting with the {item}.',
        'The {other} is giving you a palette. The {item} isn\'t listening.',
      ],
    },
  },
  nana: {
    kept: {
      b1: [
        'The {item} is worn the way it\'s built to be worn. Good.',
        'You respected how the {item} goes together. I noticed.',
      ],
    },
    broken: {
      b3: [
        '{rule} The {item} is missing its partner.',
        'Half right. {rule}',
      ],
      b4: [
        '{rule} Look again at the {item}.',
        'The {item} isn\'t put together the way it\'s made. {rule}',
      ],
    },
  },
  marcus: {
    focal1: {
      b1: [
        'One detail, and the whole room turned around. The {item} has a pulse.',
        'That {item}? Memorable. Serve it to the back row.',
        'One star, no understudies. The {item} carries the moment.',
      ],
    },
    focal0: {
      b3: [
        'Polished, but nothing grabs me. Give me one detail to remember.',
        'Clean, correct, and quiet. Where\'s the moment?',
      ],
    },
    focal2: {
      b3: [
        'Two details are fighting for the spotlight: the {item} and the {other}. Pick a lead.',
        'The {item} and the {other} are both auditioning. Only one gets the part.',
      ],
    },
    focal3: {
      b4: [
        'Everything is a statement, so nothing is. Edit until one thing sings.',
        'Three-plus showstoppers in one look? The eye doesn\'t know where to land.',
      ],
    },
    clutter: {
      b1: [
        'Strong look, but you could lose an accessory or two and lose nothing.',
        'Gorgeous. Now take one thing off before you leave the house.',
      ],
      b2: [
        'Too many accessories are crowding the {item}. Edit, edit.',
        'I counted the accessories and ran out of fingers. Let the {item} breathe.',
      ],
      b3: [
        'The accessories are drowning the look. Strip back to four, tops.',
        'More jewelry box than runway. Edit hard.',
      ],
      b4: [
        'I can\'t see the look for the accessories. Start again with fewer.',
        'Wearing everything at once isn\'t a detail. It\'s a closet.',
      ],
    },
    pm2: { b1: ['Patterns in conversation. That\'s mixing with a point of view.', 'Two prints, one voice. Lovely.'] },
    pm1: { b3: ['One pattern is good. The brief asked for a mix.', 'Bring a second pattern to the party.'] },
    pm0: { b4: ['The brief asked for prints, and this look is plain.', 'No pattern at all on a pattern night.'] },
  },
});

export const SCHEME_NAMES = Object.freeze({
  mono: 'monochrome', palette: 'the brief\'s palette', analogous: 'analogous', complementary: 'complementary',
  split: 'split complementary', triadic: 'triadic', neutral: 'neutrals only',
});

// What Inés says before naming how the suggested piece is built.
export const INES = Object.freeze({
  recolor: ['Try the {item} in {swatch}.', 'Same {item}, new color: {swatch}.'],
  swap: ['Swap the {other} for the {item}.', 'Trade the {other} for the {item}.'],
  add: ['Add the {item}.', 'Bring in the {item}.'],
  remove: ['Take off the {item}.', 'Let the {item} go this time.'],
  none: ['No single-change suggestion found.'],
});

// What Inés adds after "No single-change suggestion found." so the player still knows where to look.
// {category} is a judging category (theme, color, craft, creativity), {score} its score, {judge} the
// judge's first name. Nothing here names the player's body, identity or aids.
export const INES_NEXT = Object.freeze({
  strong: ['Every judge who scored this gave it 90 or more, so it is already close to its best for this brief.'],
  gap: ['Start with {category}, the lowest score ({score}): {judge}\'s note says what is missing. Changing two pieces together may help more than one.'],
});

// Words a comment line must never contain (test T9). Supplements, never replaces, a person's read.
export const BANNED = Object.freeze([
  'slim', 'slimming', 'flatter', 'flattering', 'figure', 'weight', 'fat', 'thin', 'skinny', 'curvy', 'curves',
  'diet', 'dieting', 'body', 'bodies', 'skin', 'complexion', 'hair', 'face', 'size', 'petite', 'plus-size',
  'tummy', 'belly', 'hips', 'thighs', 'bust', 'legs', 'arms', 'shape', 'wheelchair', 'hijab', 'turban',
  'headwrap', 'prosthetic', 'hearing', 'glasses', 'pose', 'beautiful body', 'pretty face',
]);
