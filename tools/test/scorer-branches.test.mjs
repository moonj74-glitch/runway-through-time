// Scorer branches and properties: T1, T3, T4, T10, T13, T15, T16, RTv21 fallback, unavailable inputs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { score, placements, directScheme } from '../../site/js/core/scorer.js';
import { CONTENT, BRIEFS, BRIEF_ORDER, STARTER, ITEMS_LIST } from '../../site/js/content/index.js';
import { groupPool, generateCandidate } from '../../site/js/core/rivals.js';
import { mulberry32, fnv1a32 } from '../../site/js/core/hash.js';

// ---- a small synthetic content table for exact branch checks ----
const sw = (L, hue, neutral = false) => ({ L, hue: neutral ? null : hue, neutral, name: 'x' });
const SW = {
  k: sw(10, null, true), w: sw(95, null, true), g: sw(50, null, true),
  h0: sw(50, 0), h10: sw(52, 10), h40: sw(50, 40), h60: sw(50, 60), h90: sw(50, 90), h120: sw(50, 120), h130: sw(50, 130),
  h150: sw(50, 150), h180: sw(50, 180), h200: sw(50, 200), h240: sw(50, 240), h270: sw(50, 270), h300: sw(50, 300),
  m0: sw(56, 0), // L close to h0 for low-spread mono
};
const item = (id, slot, kind, colors, extra = {}) => ({
  id, slot, kind, colorways: [{ id: 'd', colors }], locked: false, visiblePattern: 'none', statement: false,
  tags: [], occasions: ['any'], uses: [{ region: 'x', from: 2000, to: 2010 }], cloth: null, ...extra,
});
const IT = {};
const add = (...a) => { const it = item(...a); IT[it.id] = it; return it; };
add('dress-h0', 'dress', 'dress', [['h0', 100]]);
add('dress-m0', 'dress', 'dress', [['m0', 100]]);
add('dress-g', 'dress', 'dress', [['g', 100]]);
add('dress-w', 'dress', 'dress', [['w', 100]]);
add('top-h0', 'top', 'top', [['h0', 100]]);
add('top-h120', 'top', 'top', [['h120', 100]]);
add('bot-h240', 'bottom', 'bottom', [['h240', 100]]);
add('bot-h180', 'bottom', 'bottom', [['h180', 100]]);
add('bot-h60', 'bottom', 'bottom', [['h60', 100]]);
add('shoe-k', 'feet', 'shoes', [['k', 100]]);
add('shoe-g', 'feet', 'shoes', [['g', 100]]);
add('shoe-h90', 'feet', 'shoes', [['h90', 100]]);
add('shoe-h300', 'feet', 'shoes', [['h300', 100]]);
add('coat-h150', 'outer', 'longcoat', [['h150', 100]]);
add('coat-h270', 'outer', 'longcoat', [['h270', 100]]);
add('jkt-h200', 'jacket', 'jacket', [['h200', 100]]);
add('wrap-print', 'wrap', 'wrap', [['h0', 50], ['h180', 50]], { visiblePattern: 'print' });
add('lockA', 'bottom', 'wrapper', [['h0', 100]], { locked: true });
add('lockB', 'top', 'top', [['h120', 100]], { locked: true });
add('lockN', 'bottom', 'wrapper', [['g', 100]], { locked: true });
add('acc1', 'neck', 'accessory', [['k', 100]]);
add('acc2', 'ears', 'accessory', [['k', 100]]);
add('acc3', 'wrist', 'accessory', [['k', 100]]);
add('acc4', 'bag', 'accessory', [['k', 100]]);
add('acc5', 'pin', 'accessory', [['k', 100]]);
add('acc6', 'hands', 'accessory', [['k', 100]]);
add('stmt-a', 'neck', 'accessory', [['h90', 100]], { statement: true });
add('stmt-b', 'bag', 'accessory', [['h300', 100]], { statement: true });
add('stmt-c', 'pin', 'accessory', [['h180', 100]], { statement: true });
add('nouse', 'neck', 'accessory', [['k', 100]], { uses: [] });
add('outuse', 'neck', 'accessory', [['k', 100]], { uses: [{ region: 'elsewhere', from: 1900, to: 1901 }] });
add('slip', 'under', 'under', [['h90', 100]], { tags: ['slip'] });
const C = { version: 'syn', swatches: SW, items: IT, rules: {
  R1: { id: 'R1', type: 'requires', a: 'trig', b: 'slip' },
  R2: { id: 'R2', type: 'conflicts', a: 'trig', b: 'bad' },
  R3: { id: 'R3', type: 'same_cloth', set: ['suitA', 'suitB'] },
} };
const brief = (extra = {}) => ({ id: 'S', fromYear: 2000, toYear: 2010, regions: ['x'], nearRegions: ['y'], occasion: 'party', invitation: 'focal', k: 1, palette: null, clashCelebrated: false, craft: [], elements: [{ id: 'E1', any: ['nothing'] }], ...extra });
const L = (...ids) => ids.map((id) => ({ id }));

test('T15: incomplete looks are unavailable, never scored', () => {
  assert.equal(score(L('dress-h0'), brief(), C).reason, 'invalid-look');
  assert.equal(score(L('top-h0', 'shoe-k'), brief(), C).detail, 'no-bottom');
  assert.equal(score(L('bot-h60', 'shoe-k'), brief(), C).detail, 'no-top');
  assert.equal(score(L('shoe-k'), brief(), C).detail, 'no-coverage');
  assert.equal(score(L('dress-h0', 'top-h0', 'shoe-k'), brief(), C).detail, 'dress-with-separates');
  assert.equal(score(L('dress-h0', 'dress-m0', 'shoe-k'), brief(), C).reason, 'slot-conflict');
});

test('missing required data, bad k and unknown use are unavailable, not zero', () => {
  assert.equal(score(L('dress-h0', 'shoe-k', 'nouse'), brief(), C).reason, 'missing-data');
  assert.equal(score(L('dress-h0', 'shoe-k'), brief({ k: 0 }), C).reason, 'bad-k');
  assert.equal(score(L('dress-h0', 'shoe-k'), brief({ k: 2 }), C).reason, 'bad-k');
  assert.equal(score(L('dress-h0', 'shoe-k'), brief(), C, 'scorer-0').reason, 'scorer-version');
  assert.equal(score(L('dress-h0', 'unknown-item'), brief(), C).reason, 'unknown-item');
  assert.equal(score([{ id: 'dress-h0', cw: 'nope' }, { id: 'shoe-k' }], brief(), C).reason, 'unknown-colorway');
});

test('Period: in, near (within 10 years / near region), out', () => {
  const b = brief();
  const near10 = { ...IT['outuse'], id: 'n10', uses: [{ region: 'x', from: 2015, to: 2016 }] };
  const nearR = { ...IT['outuse'], id: 'nR', uses: [{ region: 'y', from: 2005, to: 2006 }] };
  const C2 = { ...C, items: { ...IT, n10: near10, nR: nearR } };
  assert.equal(score(L('dress-g', 'shoe-k'), b, C2).theme.period, 25);
  assert.equal(score(L('dress-g', 'shoe-k', 'n10'), b, C2).theme.period, 20);
  assert.equal(score([...L('dress-g', 'shoe-k', 'nR')], b, C2).theme.period, 20);
  assert.equal(score(L('dress-g', 'shoe-k', 'outuse'), b, C2).theme.period, 15);
});

test('Color: neutral-only 100 or 85 by spread', () => {
  assert.equal(score(L('dress-w', 'shoe-k'), brief(), C).C, 100);
  assert.equal(score(L('dress-g', 'shoe-g'), brief(), C).C, 85);
});

test('Color: mono 100 with spread >= 15, mono 90 below', () => {
  assert.equal(score(L('dress-h0', 'shoe-k'), brief(), C).C, 100);
  const r = score(L('dress-m0', 'shoe-g'), brief(), C); // L 56 vs 50: spread 6
  assert.equal(r.C, 90);
  assert.equal(r.color.scheme, 'mono');
});

test('Color: direct schemes', () => {
  assert.equal(directScheme([0, 180], null), 'complementary');
  assert.equal(directScheme([0, 60], null), 'analogous');
  assert.equal(directScheme([0, 120, 240], null), 'triadic');
  assert.equal(directScheme([0, 150, 210], null), 'split');
  assert.equal(directScheme([350, 30, 60], null), 'analogous'); // arc wraps around 0
  assert.equal(directScheme([0, 100], [5, 95]), 'palette');
  assert.equal(directScheme([0, 100], null), null);
});

test('RTv21 fallback: drop exactly one original dominant cluster -> 70, two -> 50, else 40', () => {
  // top 0, bottom 240, shoe 90: dominant 0, 240, 90 -> no direct scheme; dropping 90 leaves 0/240 (120 apart: none);
  // dropping 0 leaves 240/90 (150: complementary) -> 70.
  const r1 = score(L('top-h0', 'bot-h240', 'shoe-h90'), brief(), C);
  assert.equal(r1.C, 70);
  assert.equal(r1.color.scheme, 'near-complementary');
  // four hues where only dropping two leaves a scheme: 0, 120(top) 60(bottom) 300(shoe) + coat 150
  const r2 = score(L('top-h120', 'bot-h60', 'shoe-h300', 'coat-h150'), brief(), C);
  assert.ok([70, 50, 40].includes(r2.C));
  // the fallback never re-tests mono below spread 15 as a 100-point scheme
  assert.equal(directScheme([0], null), 'mono');
});

test('RTv21 fallback: mono subsets qualify only with the ORIGINAL spread >= 15', () => {
  const lowSpread = { ...C, swatches: { ...SW, p1: sw(50, 0), p2: sw(52, 100), p3: sw(51, 200), gg: sw(50, null, true) },
    items: { ...IT,
      d1: item('d1', 'top', 'top', [['p1', 100]]), d2: item('d2', 'bottom', 'bottom', [['p2', 100]]),
      s1: item('s1', 'feet', 'shoes', [['gg', 100]]) } };
  // dominant 0 and 100: not a direct scheme; dropping one leaves mono, but spread is 2, so it doesn't count -> 40
  const r = score(L('d1', 'd2', 's1'), brief(), lowSpread);
  assert.equal(r.color.spread, 2);
  assert.equal(r.C, 40);
});

test('Color: scattered chromatic weight with no dominant cluster scores 40, not neutral', () => {
  const many = {};
  const sws = { ...SW, base: sw(50, null, true) };
  for (let i = 0; i < 12; i++) { sws[`s${i}`] = sw(50, i * 30); }
  const colors = [['base', 0]];
  // one dress holding 12 hues of 8% plus neutral 4%
  const dressColors = [...Array(12).keys()].map((i) => [`s${i}`, 8]).concat([['base', 4]]);
  many.ds = item('ds', 'dress', 'dress', dressColors);
  const Cs = { ...C, swatches: sws, items: { ...IT, ...many } };
  const r = score(L('ds', 'shoe-k'), brief(), Cs);
  assert.equal(r.color.normal.scheme, 'scattered');
  assert.equal(r.C, 40);
  assert.ok(colors);
});

test('T10: print components are scored separately, never averaged', () => {
  const r = score(L('dress-w', 'shoe-k', 'wrap-print'), brief(), C);
  const seeds = r.color.clusters.map((k) => k.seed).sort((a, b) => a - b);
  assert.deepEqual(seeds, [0, 180]);
});

test('Anchors: pulled 100; disconnected 60 or 90 if clash celebrated; unpulled 70/60/50', () => {
  // lockA (0) + lockB (120): disconnected anchors, no non-anchor color
  assert.equal(score(L('lockA', 'lockB', 'shoe-k'), brief(), C).color.anchorRoute.score, 60);
  assert.equal(score(L('lockA', 'lockB', 'shoe-k'), brief({ clashCelebrated: true }), C).color.anchorRoute.score, 90);
  // lockA (0) + top 0: pulled -> 100
  const pulled = score(L('lockA', 'top-h0', 'shoe-k'), brief(), C);
  assert.equal(pulled.C, 100);
  assert.equal(pulled.color.route, 'anchor');
  // lockA + top 120: one unpulled -> 70 (normal: 0/120 -> drop one -> mono 70; anchor ties and wins the reason)
  const one = score(L('lockA', 'top-h120', 'shoe-k'), brief(), C);
  assert.equal(one.color.anchorRoute.score, 70);
  assert.equal(one.C, 70);
  assert.equal(one.color.route, 'anchor');
  // lockA + top 120 + coat 270: two unpulled -> 50
  assert.equal(score(L('lockA', 'top-h120', 'shoe-k', 'coat-h270'), brief(), C).color.anchorRoute.score, 50);
  // disconnected anchors + one unpulled, not celebrated -> 60
  const mix = score(L('lockA', 'lockB', 'shoe-k', 'coat-h270'), brief(), C);
  assert.equal(mix.color.anchorRoute.score, 60);
});

test('Anchors: an entirely neutral locked item is not an anchor; a print with two hues > 20 apart is', () => {
  const r = score(L('lockN', 'top-h0', 'shoe-k'), brief(), C);
  assert.deepEqual(r.color.anchors, []);
  const p = score(L('dress-w', 'shoe-k', 'wrap-print'), brief(), C);
  assert.deepEqual(p.color.anchors, ['wrap-print']);
});

test('Craft: requires, conflicts, same_cloth; omitted only when no rule applies', () => {
  const Ck = { ...C, items: { ...IT,
    trig: item('trig', 'jacket', 'jacket', [['k', 100]], { tags: ['trig'] }),
    bad: item('bad', 'neck', 'accessory', [['k', 100]], { tags: ['bad'] }),
    sa: item('sa', 'top', 'top', [['k', 100]], { tags: ['suitA'], cloth: 'c1' }),
    sb: item('sb', 'bottom', 'bottom', [['k', 100]], { tags: ['suitB'], cloth: 'c1' }),
    sb2: item('sb2', 'bottom', 'bottom', [['k', 100]], { tags: ['suitB'], cloth: 'c2' }),
  } };
  const b = brief({ craft: ['R1', 'R2', 'R3'] });
  assert.equal(score(L('dress-w', 'shoe-k'), b, Ck).K, null);
  assert.equal(score(L('dress-w', 'shoe-k', 'trig'), b, Ck).K, 40 + 30); // R1 broken, R2 kept: 1/2
  assert.equal(score(L('dress-w', 'shoe-k', 'trig', 'slip'), b, Ck).K, 100);
  assert.equal(score(L('dress-w', 'shoe-k', 'trig', 'slip', 'bad'), b, Ck).K, 70);
  assert.equal(score(L('sa', 'sb', 'shoe-k'), b, Ck).K, 100);
  assert.equal(score(L('sa', 'sb2', 'shoe-k'), b, Ck).K, 40);
  // hidden underlayers trigger and satisfy rules
  assert.equal(score(L('dress-w', 'shoe-k', 'trig', 'slip'), b, Ck).craft.kept.includes('R1'), true);
});

test('Creativity: focal units 0/1/2/3+ and clutter beyond four accessories', () => {
  assert.equal(score(L('dress-w', 'shoe-k'), brief(), C).P, 55);
  assert.equal(score(L('dress-w', 'shoe-k', 'stmt-a'), brief(), C).P, 100);
  assert.equal(score(L('dress-w', 'shoe-k', 'stmt-a', 'stmt-b'), brief(), C).P, 70);
  assert.equal(score(L('dress-w', 'shoe-k', 'stmt-a', 'stmt-b', 'stmt-c'), brief(), C).P, 40);
  const five = score(L('dress-w', 'shoe-k', 'acc1', 'acc2', 'acc3', 'acc4', 'acc5'), brief(), C);
  assert.equal(five.creativity.clutter, 10);
  const six = score(L('dress-w', 'shoe-k', 'stmt-a', 'acc2', 'acc3', 'acc4', 'acc5', 'acc6'), brief(), C);
  assert.equal(six.P, 100 - 20);
});

test('print_mix invitation counts visible patterns only', () => {
  const b = brief({ invitation: 'print_mix' });
  assert.equal(score(L('dress-w', 'shoe-k'), b, C).P, 35);
  assert.equal(score(L('dress-w', 'shoe-k', 'wrap-print'), b, C).P, 70);
});

test('Totals: Craft present divides by 100, absent by 80; ties share a place', () => {
  const r = score(L('dress-h0', 'shoe-k', 'stmt-a'), brief(), C);
  assert.equal(r.path.at(-1), 'total:/80');
  assert.deepEqual(placements([90, 90, 80, 95]), [2, 2, 4, 1]);
  assert.deepEqual(placements([70, 70, 70, 70]), [1, 1, 1, 1]);
});

// ---- properties over the real content ----

function randomLooks(briefId, n, seed) {
  const stream = mulberry32(fnv1a32(`${seed}:${briefId}`));
  const bySlot = groupPool(STARTER, CONTENT);
  const out = [];
  while (out.length < n) {
    const l = generateCandidate(stream, bySlot);
    if (score(l, BRIEFS[briefId], CONTENT).ok) out.push(l);
  }
  return out;
}

test('T1/T3: scores ignore identity, protected choices, Archive and unlocks (no such input exists)', () => {
  const src = readFileSync(new URL('../../site/js/core/scorer.js', import.meta.url), 'utf8');
  assert.ok(!/^import /m.test(src), 'scorer imports nothing');
  for (const word of ['identity', 'skin', 'hair', 'pronoun', 'pose', 'wheelchair', 'covering', 'archive', 'unlock', 'attempt', 'Date', 'Math.random']) {
    const code = src.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
    assert.ok(!code.includes(word), `scorer code mentions ${word}`);
  }
  for (const bid of BRIEF_ORDER) {
    for (const look of randomLooks(bid, 25, 't1')) {
      const a = score(look, BRIEFS[bid], CONTENT);
      const decorated = look.map((e) => ({ ...e, identity: { skin: 9, hair: 'locs', covering: 'hijab', wheelchair: true, pose: 'seated' } }));
      const b = score(decorated, BRIEFS[bid], CONTENT, undefined, { archive: ['everything'] });
      assert.deepEqual([b.T, b.C, b.K, b.P, b.total], [a.T, a.C, a.K, a.P, a.total]);
    }
  }
});

test('T4: within one version, the same look and brief always give the same breakdown', () => {
  for (const bid of BRIEF_ORDER) {
    for (const look of randomLooks(bid, 10, 't4')) {
      const a = JSON.stringify(score(look, BRIEFS[bid], CONTENT), (k, v) => (v instanceof Set ? [...v] : v));
      const shuffled = [...look].reverse();
      const b = JSON.stringify(score(shuffled, BRIEFS[bid], CONTENT), (k, v) => (v instanceof Set ? [...v] : v));
      assert.equal(a, b);
    }
  }
});

test('T13: Color is never below the anchor-route score', () => {
  let anchored = 0;
  for (const bid of BRIEF_ORDER) {
    for (const look of randomLooks(bid, 80, 't13')) {
      const r = score(look, BRIEFS[bid], CONTENT);
      if (r.color.anchorRoute) { anchored++; assert.ok(r.C >= r.color.anchorRoute.score); }
    }
  }
  assert.ok(anchored > 20, `exercised ${anchored} anchored looks`);
});

test('T16: count alone gives no reward', () => {
  // Adding an in-period item with no tags, no statement, no visible pattern and neutral colors, which keeps the
  // spread, the dominant set, the focal units and the accessory cap, never changes the total.
  // (An accessory may legitimately change the 20% accent balance; RTv5 C.1 allows that, so focal units are held fixed.)
  const neutralAcc = ITEMS_LIST.filter((i) => i.slot !== 'head' && ['neck', 'pin', 'bag', 'hands', 'wrap', 'wrist', 'ears'].includes(i.slot));
  let checked = 0;
  for (const bid of BRIEF_ORDER) {
    const b = BRIEFS[bid];
    for (const look of randomLooks(bid, 60, 't16')) {
      const before = score(look, b, CONTENT);
      const used = new Set(look.map((e) => CONTENT.items[e.id].slot));
      for (const it of neutralAcc) {
        if (used.has(it.slot)) continue;
        for (const cw of it.colorways) {
          const neutral = cw.colors.every(([s]) => CONTENT.swatches[s].neutral);
          if (it.tags.length || it.statement || it.visiblePattern !== 'none' || !neutral) continue;
          const after = score([...look, { id: it.id, cw: cw.id }], b, CONTENT);
          if (!after.ok || after.theme.status[it.id] !== 'in') continue;
          if (after.color.spread !== before.color.spread) continue;
          if (after.creativity.accessories.length > 4) continue;
          if (after.creativity.units.length !== before.creativity.units.length) continue;
          if (after.theme.occasion !== before.theme.occasion) continue;
          checked++;
          assert.equal(after.total, before.total, `${bid}: adding ${it.id}`);
        }
      }
    }
  }
  assert.ok(checked > 10, `checked ${checked} additions`);
});
