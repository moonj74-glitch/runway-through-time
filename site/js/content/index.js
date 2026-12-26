// The assembled content tables. CONTENT_VERSION changes whenever any scoring field changes.
import { SWATCHES } from './swatches.js';
import { ITEMS_BY_ID, ITEMS_LIST } from './items.js';
import { RULES, BRIEFS, BRIEF_ORDER, THEMES } from './briefs.js';
import { STARTER, PURCHASE_ORDER, ARCHIVE_ORDER, ECONOMY } from './progression.js';
import { CARDS, CARD_ORDER, ARCHIVE_NOTE } from './cards.js';
import { legacyContent } from './history.js';

export const CONTENT_VERSION = 'content-0.1.1';
export const GAME_ID = 'runway-through-time';
export const GAME_VERSION = '0.3.3';

export const CONTENT = Object.freeze({
  version: CONTENT_VERSION,
  swatches: SWATCHES,
  items: ITEMS_BY_ID,
  rules: RULES,
});

export const SLOT_ORDER = Object.freeze(['dress', 'top', 'bottom', 'vest', 'jacket', 'outer', 'feet', 'head', 'eyes', 'ears', 'neck', 'wrist', 'hands', 'bag', 'pin', 'wrap', 'under', 'legwear']);
export const SLOT_LABELS = Object.freeze({
  dress: 'Dresses and gowns', top: 'Tops', bottom: 'Bottoms and wrappers', vest: 'Waistcoats', jacket: 'Jackets',
  outer: 'Coats, capes and robes', feet: 'Shoes', head: 'Headwear', eyes: 'Eyewear', ears: 'Earrings', neck: 'Neckwear',
  wrist: 'Wrist', hands: 'Gloves', bag: 'Bags', pin: 'Pins and chains', wrap: 'Wraps and stoles', under: 'Underlayers', legwear: 'Stockings',
});
export const REGION_NAMES = Object.freeze({ harlem: 'Harlem', newyork: 'New York City', us: 'the United States', lagos: 'Lagos', nigeria: 'Nigeria', global: 'many places' });

// Earlier content tables stay registered so saves scored under them still import and verify.
export const CONTENT_BY_VERSION = Object.freeze({ ...legacyContent(CONTENT), [CONTENT_VERSION]: Object.freeze({ content: CONTENT, briefStatus: Object.freeze(Object.fromEntries(Object.entries(BRIEFS).map(([id, b]) => [id, b.status]))) }) });
export function contentFor(version) { return CONTENT_BY_VERSION[version]?.content || null; }

// Themes offered in the public beta. Lagos stays out until a Nigerian reader has reviewed it (Dec 8, 2026).
// Held themes stay in the code and in saves; the beta screens just don't offer them.
export const HELD_THEMES = Object.freeze(['lagos']);
export const themeInBeta = (theme) => !HELD_THEMES.includes(theme);
// The Archive cards a player can see: a held theme's card shows only once they already have it.
export const cardsShown = (unlocked = []) => CARD_ORDER.filter((id) => {
  const b = BRIEF_ORDER.map((x) => BRIEFS[x]).find((x) => x.card === id);
  return unlocked.includes(id) || !b || themeInBeta(b.theme);
});
export const BETA_THEMES = Object.freeze(Object.keys(THEMES).filter(themeInBeta));

export { SWATCHES, ITEMS_BY_ID, ITEMS_LIST, RULES, BRIEFS, BRIEF_ORDER, THEMES, STARTER, PURCHASE_ORDER, ARCHIVE_ORDER, ECONOMY, CARDS, CARD_ORDER, ARCHIVE_NOTE };
