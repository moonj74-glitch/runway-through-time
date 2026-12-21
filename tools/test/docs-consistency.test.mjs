// Docs↔content consistency checks (offline half of the open New York and Lagos
// item-use validation, docs/content-flags.md open item 3). These verify presence,
// reachability, honest status markers, held states and source cross-references
// between site/js/content and docs/. The external half — opening the museum and
// press sources themselves — needs network access and stays open.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BRIEFS, BRIEF_ORDER, THEMES, RULES, CARDS,
  STARTER, PURCHASE_ORDER, ARCHIVE_ORDER, ITEMS_LIST, ITEMS_BY_ID, themeInBeta,
} from '../../site/js/content/index.js';

const readDoc = (name) => readFileSync(new URL(`../../docs/${name}`, import.meta.url), 'utf8');
const NYC_LAGOS = ['FA', 'FB', 'LA', 'LB'];

const tagIndex = new Map();
for (const it of ITEMS_LIST) for (const t of it.tags) {
  if (!tagIndex.has(t)) tagIndex.set(t, []);
  tagIndex.get(t).push(it.id);
}

// D32 (Dec 8): New York FA/FB are test candidates; D33: Lagos LA/LB stay preview and held from the beta.
const EXPECTED_STATUS = { FA: 'candidate', FB: 'candidate', LA: 'preview', LB: 'preview' };

test('NYC and Lagos briefs are present, ordered, at their decided status, with real themes and cards', () => {
  for (const id of NYC_LAGOS) {
    const b = BRIEFS[id];
    assert.ok(b, `brief ${id} exists`);
    assert.ok(BRIEF_ORDER.includes(id), `${id} in BRIEF_ORDER`);
    assert.equal(b.status, EXPECTED_STATUS[id], `${id} is ${EXPECTED_STATUS[id]} (decisions D32/D33)`);
    assert.ok(THEMES[b.theme], `${id} theme ${b.theme} registered`);
    assert.ok(CARDS[b.card], `${id} card ${b.card} exists`);
  }
});

test('every brief element tag resolves to at least one wardrobe item', () => {
  for (const id of BRIEF_ORDER) {
    for (const el of BRIEFS[id].elements) {
      for (const t of [...(el.any || []), ...(el.all || [])]) {
        assert.ok((tagIndex.get(t) || []).length > 0, `${id}.${el.id} tag '${t}' has no item`);
      }
    }
  }
});

test('every New York, Lagos and basics item is reachable; every reach reference is real', () => {
  const reachable = new Set(STARTER);
  for (const list of Object.values(PURCHASE_ORDER)) for (const i of list) reachable.add(i);
  for (const a of Object.values(ARCHIVE_ORDER)) for (const i of a.items) reachable.add(i);
  for (const rid of reachable) assert.ok(ITEMS_BY_ID[rid], `reach reference ${rid} is a real item`);
  for (const it of ITEMS_LIST) {
    if (['newyork', 'lagos', 'basics'].includes(it.theme)) {
      assert.ok(reachable.has(it.id), `${it.id} (${it.theme}) is unreachable`);
    }
  }
});

test('held and provisional status markers stay honest', () => {
  assert.equal(RULES.CL2.status, 'held', 'CL2 (agbada with sokoto) stays held');
  assert.equal(RULES.CL1.status, 'provisional', 'CL1 stays provisional');
  for (const id of BRIEF_ORDER) {
    assert.ok(!(BRIEFS[id].craft || []).includes('CL2'), `${id} must not score held rule CL2`);
  }
  assert.equal(ARCHIVE_ORDER.harlem.validated, true, 'Harlem manifest validated');
  assert.equal(ARCHIVE_ORDER.newyork.validated, false, 'New York manifest stays unvalidated (surprises held)');
  assert.equal(ARCHIVE_ORDER.lagos.validated, false, 'Lagos manifest stays unvalidated (surprises held)');
  for (const id of ['FA', 'FB']) {
    assert.ok(BRIEFS[id].flags.some((f) => /candidate/i.test(f) && /D32/.test(f)), `${id} flags name the D32 candidate status`);
  }
  assert.ok(!themeInBeta('lagos'), 'Lagos stays held out of the beta screens (D33)');
  for (const id of ['LA', 'LB']) {
    assert.ok(BRIEFS[id].flags.every((f) => /^Preview:/.test(f)), `${id} flags stay marked Preview`);
  }
  assert.ok(BRIEFS.LA.flags.some((f) => /CL2/.test(f) && /held/i.test(f)), 'LA flags name CL2 held');
  assert.ok(BRIEFS.LB.flags.some((f) => /corroboration/i.test(f)), 'LB flags name open corroboration');
});

test('LB office-day satisfiers exist and carry provisional uses', () => {
  const lbTags = new Set();
  for (const el of BRIEFS.LB.elements) for (const t of [...(el.any || []), ...(el.all || [])]) lbTags.add(t);
  const satisfiers = ITEMS_LIST.filter((it) => it.tags.some((t) => lbTags.has(t)));
  assert.ok(satisfiers.length > 0, 'LB has at least one satisfier');
  for (const it of satisfiers) {
    assert.ok(it.uses.some((u) => u.provisional), `${it.id} satisfier of LB carries a provisional use`);
  }
});

test('docs/content-flags.md provisional table matches items.js in both directions', () => {
  const md = readDoc('content-flags.md');
  const rows = [...md.matchAll(/^\| [^|]+ \(`([^`]+)`\) \| ([^|]+) \|/gm)];
  assert.ok(rows.length > 0, 'provisional table parsed');
  const docKeys = new Set();
  for (const m of rows) {
    const [, itemId, useRecord] = m;
    const rm = useRecord.trim().match(/^(\w+) (\d{4})–(\d{4}), (\w+), (DOCUMENTED|RECONSTRUCTION|INTERPRETATION|UNKNOWN)/);
    assert.ok(rm, `row parses: ${itemId} :: ${useRecord.trim().slice(0, 60)}`);
    const [, region, from, to, basis, ev] = rm;
    docKeys.add(`${itemId}|${region}`);
    const it = ITEMS_BY_ID[itemId];
    assert.ok(it, `docs item ${itemId} exists`);
    const u = it.uses.find((x) => x.region === region && x.provisional === true);
    assert.ok(u, `${itemId}|${region} marked provisional in items.js`);
    assert.equal(u.from, +from, `${itemId}|${region} from-year matches docs`);
    assert.equal(u.to, +to, `${itemId}|${region} to-year matches docs`);
    assert.equal(u.basis, basis, `${itemId}|${region} basis matches docs`);
    assert.equal(u.ev, ev, `${itemId}|${region} evidence label matches docs`);
  }
  for (const it of ITEMS_LIST) {
    for (const u of it.uses) {
      if (u.provisional) {
        assert.ok(docKeys.has(`${it.id}|${u.region}`),
          `provisional use ${it.id}|${u.region} (${u.from}-${u.to} ${u.basis} ${u.ev}) is listed in docs/content-flags.md`);
      }
    }
  }
});

test('source citations in content resolve in docs/sources.md', () => {
  const md = readDoc('sources.md');
  const sections = {};
  let current = null;
  for (const line of md.split(/\r?\n/)) {
    const h = line.match(/^## (.+)/);
    if (h) { current = h[1]; sections[current] = new Set(); continue; }
    if (current) {
      const m = line.match(/^- S(\d+):/);
      if (m) sections[current].add(m[1]);
    }
  }
  const sectionFor = { Harlem: 'Harlem, 1924–1929', 'New York': 'New York, 1953–1958', Lagos: 'Lagos, 2020–2026' };
  const files = ['items.js', 'briefs.js', 'cards.js', 'comments.js', 'cast.js'];
  let citations = 0;
  for (const f of files) {
    const text = readFileSync(new URL(`../../site/js/content/${f}`, import.meta.url), 'utf8');
    for (const m of text.matchAll(/(Harlem|New York|Lagos) S(\d+)/g)) {
      citations++;
      const [, region, num] = m;
      const sec = sectionFor[region];
      assert.ok(sections[sec] && sections[sec].has(num), `${f}: ${region} S${num} exists in docs/sources.md`);
    }
  }
  assert.ok(citations > 0, 'citations found');
});

test('brief years and k values match the docs', () => {
  const expectYears = { HA: [1924, 1929], HB: [1925, 1929], FA: [1953, 1958], FB: [1955, 1958], LA: [2020, 2026], LB: [2022, 2026] };
  const expectK = { HA: 2, HB: 2, FA: 3, FB: 2, LA: 2, LB: 1 };
  for (const id of BRIEF_ORDER) {
    assert.equal(BRIEFS[id].fromYear, expectYears[id][0], `${id} fromYear`);
    assert.equal(BRIEFS[id].toYear, expectYears[id][1], `${id} toYear`);
    assert.equal(BRIEFS[id].k, expectK[id], `${id} k`);
  }
});

test("today's brief never suggests a theme held out of the beta", async () => {
  const { dailyBriefId } = await import('../../site/js/core/game.js');
  const betaOrder = BRIEF_ORDER.filter((id) => themeInBeta(BRIEFS[id].theme));
  assert.ok(betaOrder.length > 0);
  const seen = new Set();
  for (let d = 0; d < 60; d++) {
    const id = dailyBriefId(new Date(2026, 11, 1 + d), betaOrder);
    assert.ok(themeInBeta(BRIEFS[id].theme), `day ${d}: ${id} is held`);
    seen.add(id);
  }
  assert.equal(seen.size, betaOrder.length, 'every beta brief still comes round');
});
