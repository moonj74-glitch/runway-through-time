// The assembled content tables. CONTENT_VERSION changes whenever any scoring field changes.
import { SWATCHES } from './swatches.js';
import { ITEMS_BY_ID, ITEMS_LIST } from './items.js';
import { RULES, BRIEFS, BRIEF_ORDER, THEMES } from './briefs.js';
import { STARTER, PURCHASE_ORDER, ARCHIVE_ORDER, ECONOMY } from './progression.js';
import { CARDS, CARD_ORDER, ARCHIVE_NOTE } from './cards.js';

export const CONTENT_VERSION = 'content-0.1.0';
export const GAME_ID = 'runway-through-time';
export const GAME_VERSION = '0.1.11';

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

export { SWATCHES, ITEMS_BY_ID, ITEMS_LIST, RULES, BRIEFS, BRIEF_ORDER, THEMES, STARTER, PURCHASE_ORDER, ARCHIVE_ORDER, ECONOMY, CARDS, CARD_ORDER, ARCHIVE_NOTE };
