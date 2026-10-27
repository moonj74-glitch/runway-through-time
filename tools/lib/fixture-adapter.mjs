// Converts the RTv5 Appendix A fixture data (hypothetical test data, not research) into the
// game's content format so the game's own scorer can be checked against A.1 (test T17).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const KIND = { dress: 'dress', outer: 'longcoat', jacket: 'jacket', top: 'top', bottom: 'bottom', wrapper: 'wrapper', wrap: 'wrap', vest: 'vest', feet: 'shoes', acc: 'accessory', under: 'under' };
const SLOT = { body: 'dress', outer1: 'jacket', feet: 'feet' };

export function loadFixtures() {
  const path = fileURLToPath(new URL('../fixtures/rtv5-appendix-a-fixtures.json', import.meta.url));
  const F = JSON.parse(readFileSync(path, 'utf8'));
  const items = {};
  for (const [id, it] of Object.entries(F.items)) {
    items[id] = {
      id,
      name: id,
      kind: KIND[it.kind],
      slot: SLOT[it.slot] || it.slot,
      colorways: [{ id: 'default', colors: it.colors }],
      locked: !!it.locked,
      visiblePattern: it.pattern,
      technique: it.technique || null,
      statement: !!it.statement,
      tags: it.tags,
      occasions: it.occ,
      uses: it.uses.map(([region, from, to]) => ({ region, from, to })),
      cloth: it.cloth || null,
    };
  }
  const swatches = {};
  for (const [id, s] of Object.entries(F.swatches)) swatches[id] = { name: s.name, L: s.L, hue: s.hue, neutral: s.neutral };
  const briefs = {};
  for (const [id, b] of Object.entries(F.briefs)) {
    briefs[id] = {
      id,
      title: b.title,
      fromYear: b.from,
      toYear: b.to,
      occasion: b.occ,
      invitation: b.inv,
      k: b.k,
      palette: b.palette,
      clashCelebrated: b.clash,
      elements: b.elements.map((e) => ({ id: e.id, ...(e.any ? { any: e.any } : { all: e.all, sameCloth: !!e.sameCloth }) })),
      craft: b.craft.map((r) => ({ ...r })),
      regions: b.regions,
      nearRegions: b.nearRegions,
    };
  }
  const content = { version: 'rtv5-appendix-a', swatches, items, rules: {} };
  const looks = {};
  for (const [id, l] of Object.entries(F.looks)) looks[id] = { brief: l.brief, look: l.items.map((i) => ({ id: i })), identity: l.identity || [] };
  return { content, briefs, looks, changes: F.changes };
}
