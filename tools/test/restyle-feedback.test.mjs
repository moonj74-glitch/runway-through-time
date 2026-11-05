import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sinceLastWalk } from '../../site/js/core/feedback.js';

const walk = (n, T, C, K, P, total, placement) => ({ n, look: [], result: { T, C, K, P, total }, placement });

test('Since your last walk: total, every judge and the placement, with signed changes', () => {
  const show = { attempts: [walk(1, 60, 80, null, 70, 70, 3), walk(2, 85, 80, 90, 65, 80, 1)] };
  const r = sinceLastWalk(show, show.attempts[1], false);
  assert.equal(r.prevN, 1);
  assert.equal(r.total, 'Total: 70 → 80 (+10).');
  assert.equal(r.place, 'You moved from 3rd to 1st place.');
  assert.deepEqual(r.judges, ['Theme: 60 → 85 (+25)', 'Color: stayed at 80', 'Craft: 90 (not scored last time)', 'Creativity: 70 → 65 (−5)']);
});

test('Since your last walk compares with the walk just before, and handles Craft not scored and ties', () => {
  const show = { attempts: [walk(1, 50, 50, 50, 50, 50, 4), walk(2, 70, 60, 80, 55, 66, 2), walk(3, 70, 60, null, 55, 62, 2)] };
  const r = sinceLastWalk(show, show.attempts[2], false);
  assert.equal(r.prevN, 2);
  assert.equal(r.total, 'Total: 66 → 62 (−4).');
  assert.equal(r.place, 'You stayed in 2nd place.');
  assert.equal(r.judges[2], 'Craft: not scored this time (was 80)');
  const both = sinceLastWalk({ attempts: [walk(1, 1, 1, null, 1, 1, 11), walk(2, 1, 1, null, 1, 1, 12)] }, walk(2, 1, 1, null, 1, 1, 12), false);
  assert.equal(both.judges[2], 'Craft: not scored either time');
  assert.equal(both.total, 'Total: 1 → 1 (±0).');
  assert.equal(both.place, 'You moved from 11th to 12th place.');
});

test('No comparison for the first walk or for a repeat of an earlier look', () => {
  const show = { attempts: [walk(1, 60, 80, null, 70, 70, 3), walk(2, 85, 80, 90, 65, 80, 1)] };
  assert.equal(sinceLastWalk(show, show.attempts[0], false), null);
  assert.equal(sinceLastWalk(show, show.attempts[1], true), null);
});

test('The comparison uses only the stored results: no avatar or identity input', () => {
  const src = readFileSync(new URL('../../site/js/core/feedback.js', import.meta.url), 'utf8');
  const fn = src.slice(src.indexOf('export function sinceLastWalk'));
  assert.doesNotMatch(fn, /avatar|pronoun|body|skin|hair|covering|aid|wheelchair|prosthetic|pose/i);
});
