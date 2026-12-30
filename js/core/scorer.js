// Runway Through Time scorer. Pitch v2 section 9 with the RTv21/RTv33 corrections.
// score() is a pure function of the equipped wardrobe items, the brief and the content tables.
// It never receives body, skin, hair, Identity items, pronouns, pose, timer, Archive, unlocks,
// attempt count, rarity, the date or rendered pixels. Integers only.

export const SCORER_VERSION = 'scorer-1';

export const KIND_WEIGHT = Object.freeze({
  dress: 3, longcoat: 3,
  jacket: 2, top: 2, bottom: 2, wrapper: 2, wrap: 2,
  vest: 1, shoes: 1, accessory: 1,
  under: 0,
});
export const MAIN_KINDS = Object.freeze(['dress', 'longcoat', 'jacket', 'top', 'bottom', 'wrapper', 'vest']);
export const ACCESSORY_SLOTS = Object.freeze(['head', 'eyes', 'ears', 'neck', 'wrist', 'hands', 'bag', 'pin', 'wrap']);
export const PATTERNS = Object.freeze(['none', 'print', 'stripe', 'check', 'motif']);
export const FOCAL_SCORE = Object.freeze({ 0: 55, 1: 100, 2: 70 }); // 3 or more: 40

const isInt = Number.isSafeInteger;

// Half-up rounding of n/d for n >= 0, d > 0.
export function hu(n, d) {
  if (!isInt(n) || !isInt(d) || n < 0 || d <= 0) throw new RangeError(`hu(${n}, ${d})`);
  return Math.floor((2 * n + d) / (2 * d));
}

// Circular hue distance.
export function hd(a, b) {
  const x = Math.abs(a - b) % 360;
  return Math.min(x, 360 - x);
}

function unavailable(reason, detail) {
  return { ok: false, unavailable: true, reason, detail: detail ?? null };
}

// The cloth a piece is cut from. A recolorable piece in another colorway is a different cloth.
export function clothKey(item, cwId) {
  if (!item.cloth) return null;
  return item.colorways.length > 1 ? `${item.cloth}/${cwId}` : item.cloth;
}

export function colorwayOf(item, cwId) {
  if (cwId == null) return item.colorways[0];
  return item.colorways.find((c) => c.id === cwId) || null;
}

// Resolve and validate a look: [{ id, cw }]. Returns { ok, rows } or an unavailable result.
export function resolveLook(look, content) {
  if (!Array.isArray(look)) return unavailable('bad-look');
  const rows = [];
  const seenItems = new Set();
  const seenSlots = new Set();
  for (const entry of look) {
    const item = entry && content.items[entry.id];
    if (!item) return unavailable('unknown-item', entry && entry.id);
    if (seenItems.has(item.id)) return unavailable('duplicate-item', item.id);
    if (seenSlots.has(item.slot)) return unavailable('slot-conflict', item.slot);
    seenItems.add(item.id);
    seenSlots.add(item.slot);
    const cw = colorwayOf(item, entry.cw);
    if (!cw) return unavailable('unknown-colorway', `${item.id}:${entry.cw}`);
    const bad = checkItemData(item, cw, content);
    if (bad) return unavailable('missing-data', `${item.id}:${bad}`);
    rows.push({ id: item.id, item, cw });
  }
  rows.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { ok: true, rows };
}

function checkItemData(item, cw, content) {
  if (!(item.kind in KIND_WEIGHT)) return 'kind';
  if (typeof item.slot !== 'string') return 'slot';
  if (!PATTERNS.includes(item.visiblePattern)) return 'visiblePattern';
  if (typeof item.statement !== 'boolean') return 'statement';
  if (!Array.isArray(item.tags)) return 'tags';
  if (!Array.isArray(item.occasions) || item.occasions.length === 0) return 'occasions';
  if (!Array.isArray(item.uses) || item.uses.length === 0) return 'uses';
  for (const u of item.uses) {
    if (!u || typeof u.region !== 'string' || !isInt(u.from) || !isInt(u.to) || u.from > u.to) return 'uses';
  }
  if (!Array.isArray(cw.colors) || cw.colors.length === 0) return 'colors';
  let sum = 0;
  for (const pair of cw.colors) {
    if (!Array.isArray(pair) || pair.length !== 2) return 'colors';
    const [sid, share] = pair;
    const sw = content.swatches[sid];
    if (!sw) return `swatch:${sid}`;
    if (!isInt(sw.L) || sw.L < 0 || sw.L > 100) return `swatch:${sid}:L`;
    if (typeof sw.neutral !== 'boolean') return `swatch:${sid}:neutral`;
    if (!sw.neutral && (!isInt(sw.hue) || sw.hue < 0 || sw.hue > 359)) return `swatch:${sid}:hue`;
    if (!isInt(share) || share <= 0) return 'shares';
    sum += share;
  }
  if (sum !== 100) return 'shares';
  return null;
}

// A look can walk only with coverage (a dress, or a top plus a bottom or wrapper) and footwear.
export function coverage(rows) {
  const slots = new Set(rows.map((r) => r.item.slot));
  const dress = slots.has('dress');
  const top = slots.has('top');
  const bottom = slots.has('bottom');
  if (dress && (top || bottom)) return { ok: false, reason: 'dress-with-separates' };
  if (!dress && !(top && bottom)) {
    return { ok: false, reason: !top && !bottom ? 'no-coverage' : !top ? 'no-top' : 'no-bottom' };
  }
  if (!slots.has('feet')) return { ok: false, reason: 'no-footwear' };
  return { ok: true, type: dress ? 'dress' : 'separates' };
}

// ---------- Theme ----------

function elementOptions(el, rows) {
  if (Array.isArray(el.any)) {
    return rows.filter((r) => r.item.tags.some((t) => el.any.includes(t))).map((r) => [r.id]);
  }
  if (Array.isArray(el.all)) {
    const per = el.all.map((tag) => rows.filter((r) => r.item.tags.includes(tag)));
    if (per.some((p) => p.length === 0)) return [];
    const out = [];
    const seen = new Set();
    const walk = (i, chosen) => {
      if (i === per.length) {
        const ids = [...new Set(chosen.map((r) => r.id))].sort();
        if (el.sameCloth) {
          const keys = new Set(chosen.map((r) => clothKey(r.item, r.cw.id)));
          if (keys.size !== 1 || keys.has(null)) return;
        }
        const key = ids.join('|');
        if (!seen.has(key)) { seen.add(key); out.push(ids); }
        return;
      }
      for (const r of per[i]) walk(i + 1, [...chosen, r]);
    };
    walk(0, []);
    return out;
  }
  return null;
}

// Largest number of elements satisfiable when each item counts toward at most 2 elements.
function bestAssignment(opts) {
  const n = opts.length;
  let best = { hits: 0, assign: [] };
  const use = new Map();
  const assign = [];
  const dfs = (i, hits) => {
    if (hits + (n - i) <= best.hits) return;
    if (i === n) {
      if (hits > best.hits) best = { hits, assign: assign.slice() };
      return;
    }
    for (const o of opts[i]) {
      if (o.every((id) => (use.get(id) || 0) < 2)) {
        for (const id of o) use.set(id, (use.get(id) || 0) + 1);
        assign.push({ el: i, items: o });
        dfs(i + 1, hits + 1);
        assign.pop();
        for (const id of o) use.set(id, use.get(id) - 1);
      }
    }
    dfs(i + 1, hits);
  };
  dfs(0, 0);
  return best;
}

export function periodStatus(item, brief) {
  if (!Array.isArray(item.uses) || item.uses.length === 0) return 'unknown';
  let best = 'out';
  for (const u of item.uses) {
    const overlap = u.from <= brief.toYear && u.to >= brief.fromYear;
    const within10 = u.from <= brief.toYear + 10 && u.to >= brief.fromYear - 10;
    if (brief.regions.includes(u.region) || u.region === 'global') {
      if (overlap) return 'in';
      if (within10) best = 'near';
    } else if ((brief.nearRegions || []).includes(u.region) && overlap) {
      best = 'near';
    }
  }
  return best;
}

function theme(rows, brief) {
  const opts = brief.elements.map((el) => elementOptions(el, rows));
  if (opts.some((o) => o === null)) return unavailable('bad-element');
  const best = bestAssignment(opts);
  const k = brief.k;
  const signature = hu(60 * Math.min(best.hits, k), k);
  const status = {};
  let units = 0;
  for (const r of rows) {
    const st = periodStatus(r.item, brief);
    if (st === 'unknown') return unavailable('unknown-use', r.id);
    status[r.id] = st;
    units += st === 'out' ? 2 : st === 'near' ? 1 : 0;
  }
  const period = Math.max(0, 25 - 5 * units);
  const main = rows.filter((r) => MAIN_KINDS.includes(r.item.kind));
  if (main.length === 0) return unavailable('no-main-garment');
  const matching = main.filter((r) => r.item.occasions.includes(brief.occasion) || r.item.occasions.includes('any'));
  const occasion = hu(15 * matching.length, main.length);
  const credited = best.assign.map((a) => ({ element: brief.elements[a.el].id, items: a.items }));
  const creditedIds = new Set(credited.map((c) => c.element));
  return {
    ok: true,
    score: signature + period + occasion,
    signature, period, occasion,
    hits: best.hits, k,
    credited,
    missing: brief.elements.filter((e) => !creditedIds.has(e.id)).map((e) => e.id),
    status,
    mainCount: main.length,
    occasionMatches: matching.map((r) => r.id),
    occasionMisses: main.filter((r) => !matching.includes(r)).map((r) => r.id),
  };
}

// ---------- Color ----------

export function colorComponents(rows, content) {
  const out = [];
  for (const r of rows) {
    const w = KIND_WEIGHT[r.item.kind];
    if (w === 0) continue;
    r.cw.colors.forEach(([sid, share], ci) => {
      const sw = content.swatches[sid];
      out.push({ item: r.id, ci, swatch: sid, w: w * share, L: sw.L, hue: sw.neutral ? null : sw.hue });
    });
  }
  return out;
}

export function clusterComponents(comps) {
  const chrom = comps.filter((c) => c.hue !== null).slice().sort((a, b) =>
    b.w - a.w || (a.item < b.item ? -1 : a.item > b.item ? 1 : 0) || a.ci - b.ci);
  const clusters = [];
  for (const c of chrom) {
    const k = clusters.find((cl) => hd(c.hue, cl.seed) <= 20);
    if (k) { k.w += c.w; k.items.add(c.item); k.swatches.add(c.swatch); }
    else clusters.push({ seed: c.hue, w: c.w, items: new Set([c.item]), swatches: new Set([c.swatch]) });
  }
  return clusters;
}

function arc(hs) {
  const s = hs.slice().sort((a, b) => a - b);
  if (s.length < 2) return 0;
  let maxGap = 0;
  for (let i = 0; i < s.length; i++) {
    const gap = (((s[(i + 1) % s.length] - s[i]) % 360) + 360) % 360;
    if (gap > maxGap) maxGap = gap;
  }
  return 360 - maxGap;
}

// The direct schemes, in the reference order.
export function directScheme(hs, palette) {
  const n = hs.length;
  if (n === 0) return null;
  if (n === 1) return 'mono';
  if (palette && palette.length && hs.every((h) => palette.some((p) => hd(h, p) <= 20))) return 'palette';
  if (n >= 2 && n <= 3 && arc(hs) <= 90) return 'analogous';
  if (n === 2) {
    const d = hd(hs[0], hs[1]);
    if (d >= 150 && d <= 180) return 'complementary';
  }
  if (n === 3) {
    for (let b = 0; b < 3; b++) {
      const o = hs.filter((_, i) => i !== b);
      if (o.every((x) => { const d = hd(hs[b], x); return d >= 130 && d <= 170; }) && hd(o[0], o[1]) <= 80) return 'split';
    }
    const pairs = [[0, 1], [0, 2], [1, 2]];
    if (pairs.every(([i, j]) => { const d = hd(hs[i], hs[j]); return d >= 95 && d <= 145; })) return 'triadic';
  }
  return null;
}

function combinations(n, r) {
  const out = [];
  const pick = (start, acc) => {
    if (acc.length === r) { out.push(acc.slice()); return; }
    for (let i = start; i < n; i++) { acc.push(i); pick(i + 1, acc); acc.pop(); }
  };
  pick(0, []);
  return out;
}

function chromaticHues(r, content) {
  return r.cw.colors.map(([sid]) => content.swatches[sid]).filter((s) => !s.neutral).map((s) => s.hue);
}

export function isAnchor(r, content) {
  const hs = chromaticHues(r, content);
  if (r.item.locked && hs.length > 0) return true;
  if (r.item.visiblePattern !== 'none') {
    for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) if (hd(hs[i], hs[j]) > 20) return true;
  }
  return false;
}

function color(rows, brief, content) {
  const comps = colorComponents(rows, content);
  if (comps.length === 0) return unavailable('no-color-components');
  const colorTotal = comps.reduce((s, c) => s + c.w, 0);
  const chromTotal = comps.filter((c) => c.hue !== null).reduce((s, c) => s + c.w, 0);
  const Ls = comps.map((c) => c.L);
  const spread = Math.max(...Ls) - Math.min(...Ls);
  const base = { colorTotal, chromTotal, spread };
  if (chromTotal === 0) {
    return { ok: true, ...base, score: spread >= 30 ? 100 : 85, route: 'neutral', scheme: 'neutral', clusters: [], anchors: [] };
  }
  const clusters = clusterComponents(comps);
  const dominant = clusters.filter((k) => 100 * k.w >= 10 * chromTotal);
  let normal;
  if (dominant.length === 0) {
    normal = { score: 40, scheme: 'scattered', dropped: [] };
  } else {
    const hs = dominant.map((k) => k.seed);
    const s = directScheme(hs, brief.palette);
    if (s === 'mono') normal = { score: spread >= 15 ? 100 : 90, scheme: 'mono', dropped: [] };
    else if (s) normal = { score: 100, scheme: s, dropped: [] };
    else {
      // RTv21 fallback: remove exactly 1, then exactly 2 of the ORIGINAL dominant clusters and test
      // only the direct 100-point schemes, with the original spread. Not recursive.
      normal = { score: 40, scheme: 'unmatched', dropped: [] };
      outer: for (const r of [1, 2]) {
        if (hs.length - r < 1) break;
        for (const keep of combinations(hs.length, hs.length - r)) {
          const sub = keep.map((i) => hs[i]);
          let s2 = directScheme(sub, brief.palette);
          if (s2 === 'mono' && spread < 15) s2 = null;
          if (s2) {
            const dropped = dominant.filter((_, i) => !keep.includes(i));
            normal = { score: r === 1 ? 70 : 50, scheme: `near-${s2}`, dropped };
            break outer;
          }
        }
      }
    }
  }
  const anchorRows = rows.filter((r) => KIND_WEIGHT[r.item.kind] > 0 && isAnchor(r, content));
  const result = { ok: true, ...base, clusters, dominant, normal, anchors: anchorRows.map((r) => r.id) };
  if (anchorRows.length === 0) {
    return { ...result, score: normal.score, route: 'normal', scheme: normal.scheme, dropped: normal.dropped };
  }
  const AH = new Map(anchorRows.map((r) => [r.id, chromaticHues(r, content)]));
  const allAnchorHues = [...AH.values()].flat();
  const nonAnchor = comps.filter((c) => !AH.has(c.item));
  const unpulled = clusterComponents(nonAnchor)
    .filter((k) => 100 * k.w >= 10 * chromTotal && allAnchorHues.every((a) => hd(k.seed, a) > 20));
  const ids = [...AH.keys()].sort();
  const seen = new Set([ids[0]]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const i of ids) {
      if (seen.has(i)) continue;
      const linked = [...seen].some((j) => AH.get(i).some((x) => AH.get(j).some((y) => hd(x, y) <= 20)));
      if (linked) { seen.add(i); grew = true; }
    }
  }
  const connected = seen.size === ids.length;
  const clash = brief.clashCelebrated === true;
  let a;
  let anchorCase;
  if (unpulled.length === 0) {
    a = connected ? 100 : clash ? 90 : 60;
    anchorCase = connected ? 'pulled' : clash ? 'clash-celebrated' : 'disconnected';
  } else if (unpulled.length === 1) {
    a = connected || clash ? 70 : 60;
    anchorCase = 'one-unpulled';
  } else {
    a = 50;
    anchorCase = 'many-unpulled';
  }
  const anchorRoute = { score: a, case: anchorCase, unpulled, connected };
  if (a >= normal.score) {
    return { ...result, score: a, route: 'anchor', scheme: `anchor-${anchorCase}`, anchorRoute, dropped: [] };
  }
  return { ...result, score: normal.score, route: 'normal', scheme: normal.scheme, anchorRoute, dropped: normal.dropped };
}

// ---------- Craft ----------

function craft(rows, brief, content) {
  const tagged = (tag) => rows.filter((r) => r.item.tags.includes(tag));
  let applicable = 0;
  let satisfied = 0;
  const kept = [];
  const broken = [];
  for (const ruleRef of brief.craft || []) {
    const rule = typeof ruleRef === 'string' ? content.rules[ruleRef] : ruleRef;
    if (!rule) return unavailable('unknown-rule', ruleRef);
    let applies = false;
    let ok = false;
    if (rule.type === 'requires') {
      applies = tagged(rule.a).length > 0;
      ok = applies && tagged(rule.b).length > 0;
    } else if (rule.type === 'conflicts') {
      applies = tagged(rule.a).length > 0;
      ok = applies && tagged(rule.b).length === 0;
    } else if (rule.type === 'same_cloth') {
      const ps = rows.filter((r) => r.item.tags.some((t) => rule.set.includes(t)));
      applies = ps.length >= 2;
      const keys = new Set(ps.map((r) => clothKey(r.item, r.cw.id)));
      ok = applies && keys.size === 1 && !keys.has(null);
    } else {
      return unavailable('bad-rule', rule.id);
    }
    if (applies) {
      applicable += 1;
      if (ok) { satisfied += 1; kept.push(rule.id); } else broken.push(rule.id);
    }
  }
  if (applicable === 0) return { ok: true, score: null, applicable: 0, satisfied: 0, kept, broken };
  return { ok: true, score: 40 + hu(60 * satisfied, applicable), applicable, satisfied, kept, broken };
}

// ---------- Creativity ----------

function creativity(rows, brief, content) {
  const accessories = rows.filter((r) => ACCESSORY_SLOTS.includes(r.item.slot));
  const clutter = 10 * Math.max(0, accessories.length - 4);
  let base;
  let detail;
  if (brief.invitation === 'focal') {
    const comps = colorComponents(rows, content);
    const total = comps.reduce((s, c) => s + c.w, 0);
    const cl = clusterComponents(comps);
    const statements = rows.filter((r) => r.item.statement).map((r) => r.id);
    const accents = [];
    if (cl.length) {
      let big = cl[0];
      for (const k of cl) if (k.w > big.w) big = k;
      for (const k of cl) {
        if (100 * k.w > 20 * total) continue;
        if (cl.length === 1 || (k !== big && hd(k.seed, big.seed) >= 60)) accents.push(k);
      }
    }
    const nodes = [...statements.map((id) => `s:${id}`), ...accents.map((_, i) => `a:${i}`)];
    const parent = new Map(nodes.map((n) => [n, n]));
    const find = (x) => { while (parent.get(x) !== x) x = parent.get(x); return x; };
    accents.forEach((k, i) => {
      for (const id of k.items) if (statements.includes(id)) parent.set(find(`a:${i}`), find(`s:${id}`));
    });
    const groups = new Map();
    for (const n of nodes) {
      const root = find(n);
      if (!groups.has(root)) groups.set(root, { statements: [], accents: [] });
      const g = groups.get(root);
      if (n.startsWith('s:')) g.statements.push(n.slice(2));
      else g.accents.push(accents[Number(n.slice(2))]);
    }
    const units = [...groups.values()].map((g) => ({
      statements: g.statements,
      accentSwatches: g.accents.flatMap((k) => [...k.swatches]),
      accentItems: [...new Set(g.accents.flatMap((k) => [...k.items]))].sort(),
    }));
    base = units.length in FOCAL_SCORE ? FOCAL_SCORE[units.length] : 40;
    detail = { units };
  } else if (brief.invitation === 'print_mix') {
    const patterned = rows.filter((r) => r.item.visiblePattern !== 'none').map((r) => r.id);
    base = patterned.length >= 2 ? 100 : patterned.length === 1 ? 70 : 35;
    detail = { patterned };
  } else {
    return unavailable('bad-invitation', brief.invitation);
  }
  return { ok: true, score: Math.max(0, base - clutter), base, accessories: accessories.map((r) => r.id), clutter, ...detail };
}

// ---------- Total ----------

export function score(look, brief, content, scorerVersion = SCORER_VERSION) {
  if (scorerVersion !== SCORER_VERSION) return unavailable('scorer-version', scorerVersion);
  if (!brief || !Array.isArray(brief.elements) || brief.elements.length > 7) return unavailable('bad-brief');
  if (!isInt(brief.k) || brief.k <= 0 || brief.k > brief.elements.length) return unavailable('bad-k');
  const res = resolveLook(look, content);
  if (!res.ok) return res;
  const rows = res.rows;
  const cov = coverage(rows);
  if (!cov.ok) return unavailable('invalid-look', cov.reason);
  const T = theme(rows, brief);
  if (!T.ok) return T;
  const C = color(rows, brief, content);
  if (!C.ok) return C;
  const K = craft(rows, brief, content);
  if (!K.ok) return K;
  const P = creativity(rows, brief, content);
  if (!P.ok) return P;
  const total = K.score === null
    ? hu(35 * T.score + 25 * C.score + 20 * P.score, 80)
    : hu(35 * T.score + 25 * C.score + 20 * K.score + 20 * P.score, 100);
  return {
    ok: true,
    scorerVersion: SCORER_VERSION,
    contentVersion: content.version,
    coverage: cov.type,
    T: T.score, C: C.score, K: K.score, P: P.score, total,
    theme: T, color: C, craft: K, creativity: P,
    path: [
      `T:${T.signature}+${T.period}+${T.occasion}`,
      `C:${C.route}:${C.scheme}`,
      K.score === null ? 'K:none' : `K:${K.satisfied}/${K.applicable}`,
      `P:${brief.invitation}:${P.base}-${P.clutter}`,
      K.score === null ? 'total:/80' : 'total:/100',
    ],
  };
}

// Placement: 1 + the number of strictly higher totals. Equal totals share a place.
export function placements(totals) {
  return totals.map((t) => 1 + totals.filter((u) => u > t).length);
}
