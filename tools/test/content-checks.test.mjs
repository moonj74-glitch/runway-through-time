// Content checks: data integrity, T2, T6, T7, T8, T9, T11, T14, plus evidence and exclusion rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT, BRIEFS, BRIEF_ORDER, STARTER, PURCHASE_ORDER, ARCHIVE_ORDER, ITEMS_LIST, RULES, CARDS, CARD_ORDER, SWATCHES } from '../../site/js/content/index.js';
import { BANK, BANNED, INES, INES_NEXT } from '../../site/js/content/comments.js';
import { RIVALS, PERSONAS, JUDGES } from '../../site/js/content/cast.js';
import { score, KIND_WEIGHT, PATTERNS, ACCESSORY_SLOTS } from '../../site/js/core/scorer.js';
import { searchLooks, pickDistinct, noAccessories, noHeadOrEyes } from '../lib/search.mjs';

const ALL_IDS = ITEMS_LIST.map((i) => i.id);
const UNLOCKABLE = [...Object.values(PURCHASE_ORDER).flat(), ...Object.values(ARCHIVE_ORDER).flatMap((a) => a.items)];

test('item records are complete and well-formed', () => {
  assert.ok(ITEMS_LIST.length >= 45 && ITEMS_LIST.length <= 56, `about 50 items (got ${ITEMS_LIST.length})`);
  const ids = new Set();
  for (const it of ITEMS_LIST) {
    assert.match(it.id, /^[a-z]-[a-z0-9-]+$/, it.id);
    assert.ok(!ids.has(it.id), `duplicate ${it.id}`);
    ids.add(it.id);
    assert.ok(it.kind in KIND_WEIGHT, `${it.id} kind`);
    assert.ok(PATTERNS.includes(it.visiblePattern), `${it.id} pattern`);
    assert.equal(typeof it.statement, 'boolean');
    assert.ok(it.occasions.length > 0, `${it.id} occasions`);
    assert.ok(it.uses.length > 0, `${it.id} uses`);
    for (const u of it.uses) {
      assert.ok(['DOCUMENTED', 'RECONSTRUCTION', 'INTERPRETATION'].includes(u.ev), `${it.id} use label`);
      assert.ok(u.src && u.src.length > 3, `${it.id} use source`);
      if (u.ev === 'INTERPRETATION') assert.equal(u.provisional, true, `${it.id}: an INTERPRETATION use must be flagged provisional`);
    }
    assert.ok(it.colorways.length >= 1);
    for (const cw of it.colorways) {
      const sum = cw.colors.reduce((s, [sid, share]) => { assert.ok(SWATCHES[sid], `${it.id} swatch ${sid}`); assert.ok(Number.isInteger(share) && share > 0); return s + share; }, 0);
      assert.equal(sum, 100, `${it.id}/${cw.id} shares`);
    }
    assert.equal(new Set(it.colorways.map((c) => c.id)).size, it.colorways.length, `${it.id} colorway ids`);
    if (it.locked) {
      assert.equal(it.colorways.length, 1, `${it.id} locked items have one colorway`);
      assert.ok(it.lockReason, `${it.id} lock reason`);
    }
    assert.ok(it.credit && it.info && it.provenance, `${it.id} credits`);
    // Items whose colors are not from a model object say so in the info panel or colorway labels.
    if (it.colorways[0].ev !== 'DOCUMENTED') assert.ok(/interpretation|game's own|game design|game's choice/i.test(it.info + it.credit + (it.lockReason || '')), `${it.id} interpretation label`);
  }
});

test('swatches carry reviewed neutral flags and integer L/hue', () => {
  for (const s of Object.values(SWATCHES)) {
    assert.ok(Number.isInteger(s.L) && s.L >= 0 && s.L <= 100, s.id);
    assert.equal(typeof s.neutral, 'boolean');
    assert.ok(s.review && s.review.length > 3, `${s.id} review`);
    if (!s.neutral) assert.ok(Number.isInteger(s.hue) && s.hue >= 0 && s.hue <= 359, s.id);
  }
  assert.equal(SWATCHES.gold.neutral, false, 'metallic gold reviewed as a color');
  assert.equal(SWATCHES.brown.neutral, false, 'brown reviewed on its own');
});

test('progression lists reference real items exactly once', () => {
  const all = [...STARTER, ...UNLOCKABLE];
  assert.equal(new Set(all).size, all.length, 'no item in two lists');
  assert.deepEqual([...all].sort(), [...ALL_IDS].sort(), 'every item is starter, purchasable or Archive');
  for (const [theme, list] of Object.entries(PURCHASE_ORDER)) for (const id of list) assert.equal(CONTENT.items[id].theme, theme);
  for (const [theme, a] of Object.entries(ARCHIVE_ORDER)) for (const id of a.items) assert.equal(CONTENT.items[id].theme, theme);
});

test('excluded and sacred items never ship (RTv5 B.4, RTv33)', () => {
  const text = ITEMS_LIST.map((i) => `${i.id} ${i.name}`).join(' ').toLowerCase();
  for (const word of ['fila', 'coral bead', 'regalia', 'wedding', 'debutante', 'festival', 'war bonnet', 'turban', 'faille ball gown', 'uniform']) {
    assert.ok(!text.includes(word), `excluded item present: ${word}`);
  }
  assert.ok(!CONTENT.items['n-gown-faille'], 'embroidered faille gown stays out');
});

test('briefs match RTv5 B.1: years, regions, k values 2/2/3/2/2/1, focal invitation', () => {
  const ks = BRIEF_ORDER.map((id) => BRIEFS[id].k);
  assert.deepEqual(ks, [2, 2, 3, 2, 2, 1]);
  for (const id of BRIEF_ORDER) {
    const b = BRIEFS[id];
    assert.equal(b.invitation, 'focal');
    assert.ok(b.elements.length <= 7 && b.k <= b.elements.length);
    assert.ok(b.observations.length >= 2, `${id} needs two unscored construction observations`);
    for (const r of b.craft) assert.notEqual(RULES[r].status, 'held', `${id} must not score a held rule`);
  }
  assert.deepEqual([BRIEFS.HA.fromYear, BRIEFS.HA.toYear, BRIEFS.LB.fromYear], [1924, 1929, 2022]);
  assert.deepEqual(BRIEFS.HA.regions, ['harlem', 'newyork']);
  assert.deepEqual(BRIEFS.LA.craft, ['CL1']);
  assert.equal(RULES.CL2.status, 'held');
  // D32 (Dec 8, 2026): New York items were checked against the museums, so FA and FB became candidates. Lagos waits for a Nigerian reader.
  for (const id of ['FA', 'FB']) assert.equal(BRIEFS[id].status, 'candidate', `${id} is a candidate`);
  for (const id of ['LA', 'LB']) assert.equal(BRIEFS[id].status, 'preview', `${id} stays preview`);
});

for (const id of BRIEF_ORDER) {
  const b = BRIEFS[id];
  test(`T7/T8/T14/T2 brief ${id}`, () => {
    const looks = searchLooks(b, CONTENT, STARTER, { starts: 140 });
    // T8: the best with all unlocks and Archive pieces equals the best with the starter set (both reach 100).
    assert.equal(looks[0].result.total, 100, `${id} starter ceiling`);
    const everything = searchLooks(b, CONTENT, ALL_IDS, { starts: 60, seed: 'all' });
    assert.ok(everything[0].result.total <= 100);
    // T7: three distinct starter looks at 90 or more.
    const three = pickDistinct(looks, 3);
    assert.ok(three, `${id}: three distinct starter looks scoring 90+`);
    // T14: an accessory-free look scoring 100.
    const free = searchLooks(b, CONTENT, STARTER, { starts: 140, filter: noAccessories, seed: 'free' });
    assert.equal(free[0].result.total, 100, `${id} accessory-free 100`);
    // T2: k elements, top invitation score and Color 100 without headwear or eyewear.
    const bare = searchLooks(b, CONTENT, STARTER, { starts: 100, filter: noHeadOrEyes, seed: 'bare' });
    const full = bare.find((l) => l.result.theme.hits >= b.k && l.result.P === 100 && l.result.C === 100);
    assert.ok(full, `${id} reaches k, focal 100 and Color 100 without headwear`);
  });
}

test('T2: the accessory cap (4) is below the open accessory slots without head or eyes (7)', () => {
  assert.equal(ACCESSORY_SLOTS.filter((s) => s !== 'head' && s !== 'eyes').length, 7);
});

test('T6: every locked item has two starter partners per coverage slot that bring Color to 100', () => {
  const starter = STARTER.map((id) => CONTENT.items[id]);
  const shoes = starter.filter((i) => i.slot === 'feet');
  const bySlot = (slot) => starter.filter((i) => i.slot === slot);
  const brief = BRIEFS.LA; // palette and anchors as in play
  for (const locked of ITEMS_LIST.filter((i) => i.locked)) {
    const slots = locked.slot === 'top' ? ['bottom'] : locked.slot === 'bottom' ? ['top'] : ['dress', 'top', 'bottom'];
    for (const slot of slots) {
      let partners = 0;
      for (const p of bySlot(slot)) {
        if (p.id === locked.id) continue;
        let ok = false;
        for (const pcw of p.colorways) {
          const base = [{ id: locked.id }, { id: p.id, cw: pcw.id }];
          const fillers = slot === 'dress' || locked.slot === 'top' || locked.slot === 'bottom'
            ? [[]]
            : (slot === 'top' ? bySlot('bottom') : bySlot('top')).flatMap((f) => f.colorways.map((c) => [{ id: f.id, cw: c.id }]));
          for (const fill of fillers) {
            for (const s of shoes) for (const scw of s.colorways) {
              const r = score([...base, ...fill, { id: s.id, cw: scw.id }], brief, CONTENT);
              if (r.ok && r.C === 100) { ok = true; break; }
            }
            if (ok) break;
          }
          if (ok) break;
        }
        if (ok) partners++;
      }
      assert.ok(partners >= 2, `${locked.id}: ${partners} starter partner(s) in ${slot}`);
    }
  }
});

test('T11: every Craft rule satisfier is in the starter wardrobe and is not headwear', () => {
  for (const id of BRIEF_ORDER) {
    for (const rid of BRIEFS[id].craft) {
      const rule = RULES[rid];
      const tags = rule.type === 'same_cloth' ? rule.set : [rule.b];
      if (rule.type === 'conflicts') continue;
      const sat = STARTER.map((s) => CONTENT.items[s]).filter((i) => i.tags.some((t) => tags.includes(t)));
      assert.ok(sat.length > 0, `${rid} satisfier in starter`);
      assert.ok(sat.some((i) => i.slot !== 'head' && i.slot !== 'eyes'), `${rid} satisfier wearable with every covering`);
    }
  }
});

test('T9: comment bank has no banned words, only allowed placeholders, and two variants per entry', () => {
  const allowed = new Set(['item', 'other', 'swatch', 'element', 'scheme', 'rule', 'they', 'them', 'their', 'They', 'Their', 'category', 'score', 'judge']);
  const banned = new RegExp(`\\b(${BANNED.map((w) => w.replace(/[-]/g, '\\-')).join('|')})\\b`, 'i');
  const lines = [];
  for (const [judge, codes] of Object.entries(BANK)) {
    for (const [code, bands] of Object.entries(codes)) {
      for (const [band, variants] of Object.entries(bands)) {
        assert.ok(variants.length >= 2, `${judge}.${code}.${band} needs two variants`);
        lines.push(...variants);
      }
    }
  }
  for (const v of Object.values(INES)) lines.push(...v);
  for (const v of Object.values(INES_NEXT)) lines.push(...v);
  for (const id of BRIEF_ORDER) lines.push(...BRIEFS[id].intro, ...BRIEFS[id].observations);
  for (const line of lines) {
    assert.ok(!banned.test(line), `banned word in: ${line}`);
    for (const m of line.matchAll(/\{(\w+)\}/g)) assert.ok(allowed.has(m[1]), `placeholder ${m[1]} in: ${line}`);
  }
});

test('cast: four judges, Inés, three personas with two original rivals each', () => {
  assert.deepEqual(JUDGES.map((j) => j.category), ['T', 'C', 'K', 'P']);
  assert.deepEqual(PERSONAS.map((p) => p.favors), ['T', 'C', 'P']);
  for (const p of PERSONAS) assert.equal(RIVALS[p.id].length, 2);
  const ids = Object.values(RIVALS).flat();
  assert.ok(ids.some((r) => r.identity.wheelchair), 'a rival who uses a wheelchair');
  assert.ok(ids.some((r) => r.identity.covering !== 'none'), 'a rival with a head covering');
});

test('six cards with sources; qualifications applied', () => {
  assert.equal(CARD_ORDER.length, 6);
  for (const id of CARD_ORDER) {
    const c = CARDS[id];
    assert.ok(c.body.length >= 2 && c.body.length <= 4, `${id} has 2–4 paragraphs`);
    assert.ok(c.sources.length > 10);
  }
  const all = CARD_ORDER.map((id) => CARDS[id].body.join(' ')).join(' ');
  assert.ok(!/24 hours/.test(all), 'unverified aso oke 24-hour weaving claim stays off');
  assert.ok(!/office/.test(CARDS['card-adire'].body.join(' ')), 'adire office claim stays off until corroborated');
  assert.ok(/By 1948/.test(CARDS['card-valdes'].body[0]), 'Valdes: on Broadway by 1948, no exact opening date');
});
