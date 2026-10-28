// Writes docs/fit-conflicts.md from the fit table (the table is the source; the contact sheets show each pair drawn).
import { writeFileSync } from 'node:fs';
import { FIT_TABLE, HEADWEAR, RIVAL_HEADWEAR, HAIR_VOLUME_SCALE } from '../site/js/content/fit.js';
import { ITEMS_BY_ID } from '../site/js/content/items.js';

const lines = [
  '# Fit conflicts and fit data',
  '',
  'A head covering is the base layer. Wardrobe headwear sits over it only where the pair is listed as compatible below, with its fit data.',
  'Pairs that don\'t fit show in the wardrobe as unavailable, with the reason. The game never asks a player to remove a covering, and full marks never need headwear (test T2).',
  'Each pair was drawn on all five bodies, standing, seated and in the wheelchair (docs/contact-sheets/headwear-*.png), and checked by test T20.',
  '',
  '## Conflicts',
  '',
  '| Headwear | Covering | Why it doesn\'t fit |',
  '|---|---|---|',
];
for (const id of HEADWEAR) for (const [cov, f] of Object.entries(FIT_TABLE[id])) if (!f.ok) lines.push(`| ${ITEMS_BY_ID[id].name} | ${cov} | ${f.reason} |`);
lines.push('', '## Compatible pairs and fit data', '', '| Headwear | Covering | Scale | Lift (px) |', '|---|---|---|---|');
for (const id of HEADWEAR) for (const [cov, f] of Object.entries(FIT_TABLE[id])) if (f.ok) lines.push(`| ${ITEMS_BY_ID[id].name} | ${cov} | ${f.scale}% | ${f.lift} |`);
lines.push('', '## Hair volume', '', 'Hair volume never blocks headwear. Over uncovered hair, pieces are drawn larger:', '');
for (const [v, s] of Object.entries(HAIR_VOLUME_SCALE)) lines.push(`- volume ${v}: ${s}%`);
lines.push('', '## Other fit decisions', '',
  '- Rivals wear only headwear that fits every covering: ' + RIVAL_HEADWEAR.map((id) => ITEMS_BY_ID[id].name).join(', ') + '. So no rival choice depends on anyone\'s covering.',
  '- Hearing aids are drawn at the ear and stay visible over a hijab.',
  '- Glasses are drawn over every covering.',
  '- Neckwear (bow tie, tie) and collars sit under a hijab\'s drape.',
  '- Stockings on the prosthetic side stop above the socket; the trouser leg keeps its normal width over the pylon.',
  '- In the wheelchair, skirts, coats and the agbada are cut to stay inside the wheels, and long hems stop above the footplate.',
  '- The silk slip is a hidden underlayer and is not drawn.',
  '');
writeFileSync(new URL('../docs/fit-conflicts.md', import.meta.url), lines.join('\n'));
console.log('wrote docs/fit-conflicts.md');
