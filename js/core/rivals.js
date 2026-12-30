// Rival looks (Pitch v2 section 11). Each rival generates N = 26 candidate looks (skill 0.5) from the
// show's frozen unlocked snapshot, using mulberry32 seeded with FNV-1a32(showId + ":rival:" + index).
// Candidates are scored by the same scorer; the rival keeps the one with the highest
// 100 * total + 5 * personaCategoryScore. Earlier candidates win ties. Persona tilts the choice, never the score.
import { fnv1a32, mulberry32, randInt } from './hash.js';
import { score } from './scorer.js';

export const RIVAL_CANDIDATES = 26;
export const OPTIONAL_SLOTS = Object.freeze(['vest', 'jacket', 'outer', 'wrap', 'head', 'neck', 'pin', 'hands', 'bag']);

// Pool grouped by slot, in item-ID order, so generation order is stable.
export function groupPool(itemIds, content, headwearAllowed) {
  const bySlot = {};
  for (const id of [...itemIds].sort()) {
    const it = content.items[id];
    if (!it) continue;
    if (it.slot === 'head' && headwearAllowed && !headwearAllowed.has(id)) continue;
    (bySlot[it.slot] ||= []).push(it);
  }
  return bySlot;
}

export function generateCandidate(stream, bySlot) {
  const pick = (list) => list[randInt(stream, list.length)];
  const look = [];
  const add = (it) => look.push({ id: it.id, cw: it.colorways[randInt(stream, it.colorways.length)].id });
  const dresses = bySlot.dress || [];
  const tops = bySlot.top || [];
  const bottoms = bySlot.bottom || [];
  const shoes = bySlot.feet || [];
  const canDress = dresses.length > 0;
  const canSep = tops.length > 0 && bottoms.length > 0;
  if ((!canDress && !canSep) || shoes.length === 0) return null;
  const useDress = canDress && canSep ? randInt(stream, 2) === 0 : canDress;
  if (useDress) add(pick(dresses));
  else { add(pick(tops)); add(pick(bottoms)); }
  add(pick(shoes));
  for (const slot of OPTIONAL_SLOTS) {
    const list = bySlot[slot];
    if (list && list.length && randInt(stream, 3) === 0) add(pick(list));
  }
  return look;
}

export function buildRival(showId, index, persona, brief, content, unlockedIds, headwearAllowed) {
  const stream = mulberry32(fnv1a32(`${showId}:rival:${index}`));
  const bySlot = groupPool(unlockedIds, content, headwearAllowed);
  let best = null;
  for (let c = 0; c < RIVAL_CANDIDATES; c++) {
    const look = generateCandidate(stream, bySlot);
    if (!look) continue;
    const r = score(look, brief, content);
    if (!r.ok) continue;
    const cat = r[persona.favors];
    const key = 100 * r.total + 5 * cat;
    if (!best || key > best.key) best = { key, look, result: r, candidate: c };
  }
  if (!best) return { ok: false, unavailable: true, index, persona: persona.id };
  return { ok: true, index, persona: persona.id, look: best.look, candidate: best.candidate, total: best.result.total, result: best.result };
}
