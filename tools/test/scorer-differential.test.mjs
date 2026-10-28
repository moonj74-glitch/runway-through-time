// Differential check: the game's scorer against the RTv5 Appendix A.3 reference script (Python, run unchanged)
// on thousands of random valid looks built from the Appendix A fixture items. Differences are allowed only where
// RTv33 corrected the reference: the RTv21 fallback counts a one-cluster subset as a 100-point scheme only when
// the ORIGINAL spread is 15 or more.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { score, coverage, resolveLook } from '../../site/js/core/scorer.js';
import { loadFixtures } from '../lib/fixture-adapter.mjs';
import { mulberry32, randInt } from '../../site/js/core/hash.js';

const { content, briefs } = loadFixtures();
const pythonCommand = process.env.PYTHON || 'python3';
const python = spawnSync(pythonCommand, ['--version']);

test('game scorer matches the reference script on random fixture looks', { skip: python.status !== 0 && 'python3 not available' }, () => {
  const bySlot = {};
  for (const it of Object.values(content.items)) (bySlot[it.slot] ||= []).push(it.id);
  const slots = Object.keys(bySlot).sort();
  const rng = mulberry32(20261027);
  const looks = [];
  const briefIds = Object.keys(briefs);
  while (looks.length < 3000) {
    const items = [];
    for (const s of slots) {
      const list = bySlot[s].sort();
      if (randInt(rng, 2) === 0) items.push(list[randInt(rng, list.length)]);
    }
    const res = resolveLook(items.map((id) => ({ id })), content);
    if (!res.ok || !coverage(res.rows).ok) continue;
    looks.push({ brief: briefIds[randInt(rng, briefIds.length)], items });
  }
  const harness = fileURLToPath(new URL('../fixtures/reference-harness.py', import.meta.url));
  const fixtures = fileURLToPath(new URL('../fixtures/rtv5-appendix-a-fixtures.json', import.meta.url));
  const run = spawnSync(pythonCommand, ['-I', harness, fixtures], { input: JSON.stringify(looks), maxBuffer: 64 << 20 });
  assert.equal(run.status, 0, run.stderr.toString());
  const ref = JSON.parse(run.stdout.toString());
  let same = 0;
  let corrected = 0;
  looks.forEach((l, i) => {
    const g = score(l.items.map((id) => ({ id })), briefs[l.brief], content);
    const r = ref[i];
    const gk = [g.T, g.C, g.K, g.P, g.total];
    const rk = [r.T, r.C, r.K, r.P, r.total];
    if (JSON.stringify(gk) === JSON.stringify(rk)) { same++; return; }
    // Only the RTv33 mono-subset correction may differ: reference counts a mono subset with spread < 15.
    assert.ok(g.color.spread < 15 && r.Cwhy === 'near-miss' && g.C < r.C, `look ${i} ${JSON.stringify(l)}: game ${gk} vs reference ${rk}`);
    corrected++;
  });
  assert.ok(same > 2900, `${same} identical`);
  console.log(`differential: ${same} identical, ${corrected} differ only by the RTv33 mono-spread correction`);
});
