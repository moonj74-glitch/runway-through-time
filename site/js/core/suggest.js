// "Try this" (Pitch v2 section 10, voiced by Inés). Searches every single change: a recolor to any
// allowed colorway, a swap within a slot, an add to an empty optional slot, or removing one accessory.
// Only unlocked items, only headwear that fits the equipped covering, never Identity items, and the
// result must be a valid look. The largest gain of 3 or more wins; ties go recolor, swap, add, remove,
// then fixed slot order, then item ID.
import { score, ACCESSORY_SLOTS } from './scorer.js';

export const SUGGEST_SLOT_ORDER = Object.freeze(['dress', 'top', 'bottom', 'vest', 'jacket', 'outer', 'feet', 'head', 'eyes', 'ears', 'neck', 'wrist', 'hands', 'bag', 'pin', 'wrap', 'under', 'legwear']);
const TYPE_RANK = { recolor: 0, swap: 1, add: 2, remove: 3 };
const COVER_SLOTS = new Set(['dress', 'top', 'bottom']);

export function singleChanges(look, content, unlocked, fits = () => true) {
  const out = [];
  const bySlot = new Map(look.map((e) => [content.items[e.id].slot, e]));
  const replace = (slot, entry) => look.map((e) => (content.items[e.id].slot === slot ? entry : e)).filter(Boolean);
  for (const e of look) {
    const it = content.items[e.id];
    if (it.locked || it.colorways.length < 2) continue;
    for (const cw of it.colorways) {
      if (cw.id === (e.cw ?? it.colorways[0].id)) continue;
      out.push({ type: 'recolor', slot: it.slot, item: it.id, cw: cw.id, from: e, look: replace(it.slot, { id: it.id, cw: cw.id }) });
    }
  }
  const unlockedSorted = [...unlocked].sort();
  for (const id of unlockedSorted) {
    const it = content.items[id];
    if (!it) continue;
    if (it.slot === 'head' && !fits(id)) continue;
    const cur = bySlot.get(it.slot);
    if (cur && cur.id === id) continue;
    for (const cw of it.colorways) {
      const entry = { id, cw: cw.id };
      if (cur) out.push({ type: 'swap', slot: it.slot, item: id, cw: cw.id, from: cur, look: replace(it.slot, entry) });
      else if (!COVER_SLOTS.has(it.slot) && it.slot !== 'feet') out.push({ type: 'add', slot: it.slot, item: id, cw: cw.id, from: null, look: [...look, entry] });
    }
  }
  for (const e of look) {
    const it = content.items[e.id];
    if (ACCESSORY_SLOTS.includes(it.slot)) out.push({ type: 'remove', slot: it.slot, item: it.id, cw: null, from: e, look: look.filter((x) => x !== e) });
  }
  return out;
}

function changeOrder(a, b) {
  return TYPE_RANK[a.type] - TYPE_RANK[b.type]
    || SUGGEST_SLOT_ORDER.indexOf(a.slot) - SUGGEST_SLOT_ORDER.indexOf(b.slot)
    || (a.item < b.item ? -1 : a.item > b.item ? 1 : 0);
}

export function suggest(look, brief, content, unlocked, fits, minGain = 3) {
  const base = score(look, brief, content);
  if (!base.ok) return { ok: false, reason: 'base-unavailable' };
  let best = null;
  const changes = singleChanges(look, content, unlocked, fits).sort(changeOrder);
  for (const ch of changes) {
    const r = score(ch.look, brief, content);
    if (!r.ok) continue;
    const gain = r.total - base.total;
    if (gain >= minGain && (!best || gain > best.gain)) best = { ...ch, gain, result: r };
  }
  return { ok: true, base, best };
}

// Greedy climb used by the content checks: apply the best single change until none improves.
export function climb(look, brief, content, unlocked, fits, maxSteps = 30) {
  let cur = look;
  let curScore = score(cur, brief, content);
  if (!curScore.ok) return null;
  for (let i = 0; i < maxSteps; i++) {
    const s = suggest(cur, brief, content, unlocked, fits, 1);
    if (!s.ok || !s.best) break;
    cur = s.best.look;
    curScore = s.best.result;
  }
  return { look: cur, result: curScore };
}
