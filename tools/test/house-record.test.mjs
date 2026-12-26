// House record and honors: worked out from the profile, never stored, never paying.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newProfile, createShow, startShow, commitAttempt, houseRecord, careerRank, dailyBriefId, saveToLookbook, ownedItems } from '../../site/js/core/game.js';
import { CONTENT, BRIEFS, BRIEF_ORDER, STARTER, CARD_ORDER, PURCHASE_ORDER, BETA_THEMES } from '../../site/js/content/index.js';
import { defaultAvatar, defaultSettings } from '../../site/js/content/identity.js';
import { searchLooks } from '../lib/search.mjs';

const fresh = () => newProfile({ profileId: 'p-record01', nickname: 'Rec', avatar: defaultAvatar(), settings: defaultSettings() });
function walk(p, briefId, look, n) {
  const showId = `s-rec-${briefId.toLowerCase()}-${n}`;
  const c = createShow(p, briefId, showId);
  assert.ok(c.ok);
  let q = startShow(p, c.show);
  const r = commitAttempt(q, showId, look);
  assert.ok(r.ok, r.reason);
  return { p: r.profile, showId, attempt: r.attempt };
}
const looks = Object.fromEntries(BRIEF_ORDER.map((id) => [id, searchLooks(BRIEFS[id], CONTENT, STARTER, { starts: 30, seed: 'rec' })]));

test('a new profile has an empty record and no honors', () => {
  const { stats, honors } = houseRecord(fresh(), CARD_ORDER);
  assert.deepEqual({ shows: stats.shows, walks: stats.walks, firsts: stats.firsts, lookbook: stats.lookbook, unlocked: stats.unlocked }, { shows: 0, walks: 0, firsts: 0, lookbook: 0, unlocked: 0 });
  assert.equal(stats.unlockable, BETA_THEMES.flatMap((t) => PURCHASE_ORDER[t]).length, 'held themes are not asked for');
  assert.equal(stats.cardsTotal, CARD_ORDER.length);
  assert.equal(honors.length, 8);
  assert.ok(honors.every((h) => !h.got));
});

test('walks, a better Restyle, a perfect score and every brief earn the matching honors', () => {
  let p = fresh();
  const top = looks.HA[0], weak = looks.HA.at(-1);
  assert.equal(top.result.total, 100, 'the search finds a perfect HA look');
  let w = walk(p, 'HA', weak.look, 1); p = w.p;
  let r = houseRecord(p, CARD_ORDER);
  assert.equal(r.stats.walks, 1);
  assert.ok(r.honors.find((h) => h.id === 'first-walk').got);
  assert.ok(!r.honors.find((h) => h.id === 'restyled').got);
  const again = commitAttempt(p, w.showId, top.look); assert.ok(again.ok); p = again.profile;
  r = houseRecord(p, CARD_ORDER);
  assert.equal(r.stats.walks, 2);
  assert.equal(r.stats.best.HA, 100);
  assert.ok(r.honors.find((h) => h.id === 'restyled').got, 'beat the first walk in the same show');
  assert.ok(r.honors.find((h) => h.id === 'perfect').got);
  assert.ok(!r.honors.find((h) => h.id === 'every-brief').got);
  BRIEF_ORDER.slice(1).forEach((id, i) => { p = walk(p, id, looks[id][0].look, i + 2).p; });
  r = houseRecord(p, CARD_ORDER);
  assert.equal(r.stats.shows, 6);
  assert.deepEqual(Object.keys(r.stats.best).sort(), [...BRIEF_ORDER].sort());
  assert.ok(r.honors.find((h) => h.id === 'every-brief').got);
  assert.equal(r.stats.firsts, [...p.shows.flatMap((s) => s.attempts)].filter((a) => a.placement === 1).length);
});

test('Lookbook, Archive cards and a full wardrobe are counted from the profile', () => {
  let p = fresh();
  const w = walk(p, 'HA', looks.HA[0].look, 1); p = w.p;
  for (let i = 0; i < 10; i++) { const s = saveToLookbook(p, { showId: w.showId, attemptN: w.attempt.n, avatar: p.avatar }); p = s.profile; }
  p = { ...p, cardsRead: [...CARD_ORDER], owned: Object.fromEntries(Object.values(PURCHASE_ORDER).flat().map((id) => [id, { via: 'purchase' }])) };
  const r = houseRecord(p, CARD_ORDER);
  assert.equal(r.stats.lookbook, 10);
  for (const id of ['lookbook', 'reader', 'collector']) assert.ok(r.honors.find((h) => h.id === id).got, id);
  assert.ok(ownedItems(p).length >= STARTER.length);
});

test('the career ladder climbs from Intern to Creative Director by shows walked', () => {
  const at = (n) => careerRank(n);
  assert.deepEqual(at(0), { title: 'Intern', next: { title: 'Assistant Stylist', showsToGo: 1 } });
  assert.deepEqual(at(4), { title: 'Stylist', next: { title: 'Senior Stylist', showsToGo: 2 } });
  assert.deepEqual(at(15), { title: 'Creative Director', next: null });
  assert.equal(at(99).title, 'Creative Director');
  let p = fresh();
  assert.equal(houseRecord(p, CARD_ORDER).career.title, 'Intern');
  const w = walk(p, 'HA', looks.HA.at(-1).look, 1); p = w.p;
  const again = commitAttempt(p, w.showId, looks.HA[0].look); assert.ok(again.ok);
  assert.equal(houseRecord(again.profile, CARD_ORDER).career.title, 'Assistant Stylist', 'a Restyle in the same show is still one show');
});

test("today's brief follows the local calendar day and cycles through every brief", () => {
  const seen = new Set();
  for (let d = 1; d <= BRIEF_ORDER.length; d++) seen.add(dailyBriefId(new Date(2026, 10, d)));
  assert.equal(seen.size, BRIEF_ORDER.length, 'consecutive days walk through all briefs');
  assert.equal(dailyBriefId(new Date(2026, 10, 21, 0, 1)), dailyBriefId(new Date(2026, 10, 21, 23, 59)), 'stable through a day');
  assert.notEqual(dailyBriefId(new Date(2026, 10, 21)), dailyBriefId(new Date(2026, 10, 22)));
  assert.equal(dailyBriefId(new Date(2026, 2, 8, 12)), dailyBriefId(new Date(2026, 2, 8, 1)), 'a clock change day is still one day');
});

test('the record never changes the profile it reads', () => {
  const p = walk(fresh(), 'HA', looks.HA[0].look, 1).p;
  const before = JSON.stringify(p);
  houseRecord(p, CARD_ORDER);
  assert.equal(JSON.stringify(p), before);
});
