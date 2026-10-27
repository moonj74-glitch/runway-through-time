// T17: the game's scorer reproduces every RTv5 Appendix A.1 result exactly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { score, hu, hd } from '../../site/js/core/scorer.js';
import { loadFixtures } from '../lib/fixture-adapter.mjs';

const { content, briefs, looks, changes } = loadFixtures();

// Appendix A.1, transcribed: [look, Theme, Color, Color reason, Craft (null = not scored), Creativity, Total]
const A1 = [
  ['O1', 100, 100, 'mono', null, 100, 100],
  ['O1a', 100, 100, 'mono', null, 100, 100],
  ['O2', 100, 100, 'mono', null, 50, 88],
  ['O3', 70, 100, 'complementary', 100, 100, 90],
  ['O3b', 70, 100, 'complementary', 100, 100, 90],
  ['O3s', 70, 100, 'complementary', 100, 100, 90],
  ['O4', 100, 100, 'anchor', null, 70, 93],
  ['O5', 100, 100, 'anchor', null, 100, 100],
  ['O6', 100, 70, 'near-miss', 70, 100, 87],
  ['O7', 80, 70, 'anchor', null, 70, 74],
  ['O8', 100, 100, 'neutral', 100, 55, 91],
  ['O11', 80, 100, 'mono', null, 35, 75],
  ['O12', 100, 100, 'anchor', null, 100, 100],
  ['O13', 100, 100, 'mono', 100, 100, 100],
];

// Appendix A.1 single changes: [look, op, old, new, Theme, Color, reason, Craft, Creativity, Total]
const A1_CHANGES = [
  ['O3', 'swap', 'sneakers-chunky', 'spectators', 100, 100, 'complementary', 100, 100, 100],
  ['O4', 'swap', 'gele-tangerine', 'gele-print', 100, 100, 'anchor', null, 100, 100],
  ['O4', 'add', null, 'clutch-beaded', 100, 100, 'anchor', null, 100, 100],
  ['O6', 'add', null, 'petticoat', 100, 70, 'near-miss', 100, 100, 93],
  ['O6', 'swap', 'stole-chartreuse', 'stole-blush', 100, 100, 'mono', 70, 100, 94],
  ['O7', 'swap', 'buba-orange', 'buba-print2', 100, 100, 'anchor', null, 100, 100],
  ['O7', 'swap', 'buba-orange', 'buba-lilac', 80, 100, 'anchor', null, 70, 84],
  ['O8', 'swap', 'psquare-white', 'psquare-red', 100, 100, 'mono', 100, 100, 100],
];

function reasonOf(r) {
  if (r.color.route === 'anchor') return 'anchor';
  if (r.color.route === 'neutral') return 'neutral';
  if (r.color.scheme.startsWith('near-')) return 'near-miss';
  return r.color.scheme;
}

test('hu and hd follow the integer definitions', () => {
  assert.equal(hu(0, 1), 0);
  assert.equal(hu(1, 2), 1); // 0.5 rounds up
  assert.equal(hu(60 * 1, 2), 30);
  assert.equal(hu(7685, 80), 96);
  assert.equal(hd(350, 10), 20);
  assert.equal(hd(0, 180), 180);
  assert.equal(hd(10, 370), 0);
  assert.throws(() => hu(-1, 2));
  assert.throws(() => hu(1, 0));
});

test('fixture change list matches the transcribed A.1 single changes', () => {
  assert.equal(changes.length, A1_CHANGES.length);
  changes.forEach(([n, op, old, nw], i) => assert.deepEqual([n, op, old, nw], A1_CHANGES[i].slice(0, 4)));
});

for (const [name, T, C, why, K, P, total] of A1) {
  test(`T17 fixture ${name}`, () => {
    const l = looks[name];
    const r = score(l.look, briefs[l.brief], content);
    assert.ok(r.ok, `${name} unavailable: ${r.reason} ${r.detail}`);
    assert.deepEqual([r.T, r.C, reasonOf(r), r.K, r.P, r.total], [T, C, why, K, P, total]);
  });
}

for (const [name, op, old, nw, T, C, why, K, P, total] of A1_CHANGES) {
  test(`T17 single change ${name} ${op} ${old ?? ''} -> ${nw}`, () => {
    const l = looks[name];
    let look = l.look.map((e) => ({ ...e }));
    if (op === 'swap') look = look.map((e) => (e.id === old ? { id: nw } : e));
    else look.push({ id: nw });
    const r = score(look, briefs[l.brief], content);
    assert.ok(r.ok, `${r.reason} ${r.detail}`);
    assert.deepEqual([r.T, r.C, reasonOf(r), r.K, r.P, r.total], [T, C, why, K, P, total]);
  });
}

test('O3s: the beaded bow tie is one focal unit, not two', () => {
  const r = score(looks.O3s.look, briefs.H1, content);
  assert.equal(r.creativity.units.length, 1);
  assert.deepEqual(r.creativity.units[0].statements, ['bowtie-beaded']);
});

test('O5: the hijab is never an input (identity is not part of the look)', () => {
  const l = looks.O5;
  assert.deepEqual(l.identity, ['hijab']);
  const r1 = score(l.look, briefs.L1, content);
  assert.equal(r1.total, 100);
});

test('O6 near-miss drops one original dominant cluster and keeps the original spread', () => {
  const r = score(looks.O6.look, briefs.F1, content);
  assert.equal(r.color.scheme, 'near-mono');
  assert.equal(r.color.dropped.length, 1);
  assert.equal(r.color.spread, 15);
});
