// The styling screen's brief checklist: covered elements agree with what the Theme judge credits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { elementsCovered } from '../../site/js/core/game.js';
import { CONTENT, BRIEFS, BRIEF_ORDER, STARTER, ITEMS_LIST } from '../../site/js/content/index.js';
import { score } from '../../site/js/core/scorer.js';
import { searchLooks } from '../lib/search.mjs';

test('every element the Theme judge credits shows as covered, in every brief', () => {
  let credited = 0;
  for (const id of BRIEF_ORDER) {
    for (const l of searchLooks(BRIEFS[id], CONTENT, STARTER, { starts: 40, seed: 'chk' })) {
      const cov = elementsCovered(l.look, BRIEFS[id]);
      assert.equal(cov.length, BRIEFS[id].elements.length);
      for (const c of score(l.look, BRIEFS[id], CONTENT).theme.credited) { credited++; assert.ok(cov.find((x) => x.id === c.element).covered, `${id} ${c.element}`); }
    }
  }
  assert.ok(credited > 200);
});

test('an empty look covers nothing; headwear elements are marked', () => {
  for (const id of BRIEF_ORDER) {
    const cov = elementsCovered([], BRIEFS[id]);
    assert.ok(cov.every((c) => !c.covered));
    assert.deepEqual(cov.filter((c) => c.headwear).map((c) => c.id), BRIEFS[id].elements.filter((e) => e.headwear).map((e) => e.id));
  }
});

test('an all-of element with one cloth needs every piece, in that one cloth', () => {
  const brief = BRIEFS.HA;
  const el = brief.elements.find((e) => e.sameCloth);
  assert.ok(el, 'HA has a same-cloth element (the three-piece tuxedo)');
  const pieces = el.all.map((tag) => ITEMS_LIST.find((i) => i.tags.includes(tag)));
  const cw = (it, k) => it.colorways[k] ? it.colorways[k].id : it.colorways[0].id;
  const same = pieces.map((it) => ({ id: it.id, cw: cw(it, 0) }));
  assert.ok(elementsCovered(same, brief).find((c) => c.id === el.id).covered);
  assert.ok(!elementsCovered(same.slice(1), brief).find((c) => c.id === el.id).covered, 'a missing piece');
  const mixed = same.map((e, i) => (i === 0 ? { id: e.id, cw: cw(pieces[0], 1) } : e));
  if (mixed[0].cw !== same[0].cw) {
    const judge = score([...mixed], brief, CONTENT);
    const shown = elementsCovered(mixed, brief).find((c) => c.id === el.id).covered;
    if (judge.ok) assert.equal(shown, judge.theme.credited.some((c) => c.element === el.id));
  }
});
