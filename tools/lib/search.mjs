// Content-check search: many seeded random starts, each climbed with single changes.
// It proves existence of looks (T2, T6, T7, T14); it is not an exhaustive outfit enumeration.
import { mulberry32, fnv1a32 } from '../../site/js/core/hash.js';
import { groupPool, generateCandidate } from '../../site/js/core/rivals.js';
import { climb } from '../../site/js/core/suggest.js';
import { score, ACCESSORY_SLOTS } from '../../site/js/core/scorer.js';

export function lookKey(look) {
  return look.map((e) => `${e.id}:${e.cw}`).sort().join('|');
}

export function searchLooks(brief, content, pool, { starts = 160, seed = 'search', filter = () => true, fits = () => true } = {}) {
  const ids = pool.filter((id) => filter(content.items[id]));
  const bySlot = groupPool(ids, content);
  const stream = mulberry32(fnv1a32(`${seed}:${brief.id}`));
  const found = new Map();
  for (let s = 0; s < starts; s++) {
    const start = generateCandidate(stream, bySlot);
    if (!start) break;
    const r = score(start, brief, content);
    if (!r.ok) continue;
    const res = climb(start, brief, content, ids, fits);
    if (!res) continue;
    const key = lookKey(res.look);
    if (!found.has(key)) found.set(key, res);
  }
  return [...found.values()].sort((a, b) => b.result.total - a.result.total);
}

export const noAccessories = (it) => !ACCESSORY_SLOTS.includes(it.slot);
export const noHeadOrEyes = (it) => it.slot !== 'head' && it.slot !== 'eyes';

export function colorRoute(r) {
  return `${r.color.route}:${r.color.scheme}`;
}

// T7 distinctness: share no more than half their pieces, and differ in coverage type or color route.
export function distinct(a, b) {
  const A = new Set(a.look.map((e) => e.id));
  const B = new Set(b.look.map((e) => e.id));
  const shared = [...A].filter((x) => B.has(x)).length;
  const half = Math.min(A.size, B.size) / 2;
  return shared <= half && (a.result.coverage !== b.result.coverage || colorRoute(a.result) !== colorRoute(b.result));
}

export function pickDistinct(looks, n, min = 90) {
  const good = looks.filter((l) => l.result.total >= min);
  const chosen = [];
  const walk = (i) => {
    if (chosen.length === n) return true;
    for (let j = i; j < good.length; j++) {
      if (chosen.every((c) => distinct(c, good[j]))) {
        chosen.push(good[j]);
        if (walk(j + 1)) return true;
        chosen.pop();
      }
    }
    return false;
  };
  return walk(0) ? chosen.slice() : null;
}
