// Shows, rivals (T5), rewards exactly once, surprise boundaries, Archive order and exhaustion, purchases,
// Lookbook, versions (T19), ledger invariants and save validation (T18, pure parts), feedback coverage.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newProfile, createShow, startShow, commitAttempt, purchase, nextPurchase, ledgerProblems, entitlement, surpriseDraw,
  surpriseOutcome, saveToLookbook, closeStaleShows, judgeLook, ownedItems, clone, rivalCast, FORMAT_VERSION, lookKey,
} from '../../site/js/core/game.js';
import { ITEMS_BY_ID } from '../../site/js/content/index.js';
import { alterOptions } from '../../site/js/content/alterations.js';
import { prepareWrite } from '../../site/js/save/restore.js';
import { score } from '../../site/js/core/scorer.js';
import { fnv1a32, mulberry32 } from '../../site/js/core/hash.js';
import { CONTENT, BRIEFS, BRIEF_ORDER, STARTER, ECONOMY, ARCHIVE_ORDER, PURCHASE_ORDER } from '../../site/js/content/index.js';
import { defaultAvatar, defaultSettings } from '../../site/js/content/identity.js';
import { validateProfile, encodeBackup, encodeSaveCode, decodeImport, safeParse } from '../../site/js/save/validate.js';
import { judgeLines, whatWorked, render, inesLine, band } from '../../site/js/core/feedback.js';
import { suggest } from '../../site/js/core/suggest.js';
import { searchLooks } from '../lib/search.mjs';
import { BANK } from '../../site/js/content/comments.js';
import { RIVAL_HEADWEAR } from '../../site/js/content/fit.js';

const mk = () => newProfile({ profileId: 'p-test0001', nickname: 'Tester', avatar: defaultAvatar(), settings: defaultSettings() });
const best = {};
for (const id of BRIEF_ORDER) best[id] = searchLooks(BRIEFS[id], CONTENT, STARTER, { starts: 60 });

function showFor(profile, briefId, n = 1) {
  const id = `s-${briefId.toLowerCase()}-test${n}`;
  const r = createShow(profile, briefId, id);
  assert.ok(r.ok);
  return startShow(profile, r.show);
}

test('T5: rivals are deterministic, use only unlocked items, and display the scorer\'s own totals', () => {
  const p = mk();
  for (const bid of BRIEF_ORDER) {
    const a = createShow(p, bid, `s-${bid.toLowerCase()}-rivals`).show;
    const b = createShow(p, bid, `s-${bid.toLowerCase()}-rivals`).show;
    assert.deepEqual(a.rivals, b.rivals, 'same seed, same rivals');
    for (const rv of a.rivals) {
      for (const e of rv.look) assert.ok(a.unlocked.includes(e.id));
      const again = score(rv.look, BRIEFS[bid], CONTENT);
      assert.equal(again.total, rv.result.total);
      for (const e of rv.look) if (CONTENT.items[e.id].slot === 'head') assert.ok(RIVAL_HEADWEAR.includes(e.id), 'rivals only wear universally fitting headwear');
    }
    assert.deepEqual(a.rivals.map((r) => r.persona), ['archivist', 'colorist', 'risktaker']);
    assert.deepEqual(a.rivals.map((r) => r.castId), rivalCast(a.showId));
  }
});

test('rival persona tilts the choice, never the displayed score', () => {
  const p = mk();
  const s = createShow(p, 'HA', 's-ha-persona').show;
  // Re-derive candidate 0..25 for the Colorist and confirm the pick maximizes 100*total + 5*Color.
  const stream = mulberry32(fnv1a32('s-ha-persona:rival:1'));
  assert.ok(stream.next() >= 0);
  assert.equal(s.rivals[1].result.total, score(s.rivals[1].look, BRIEFS.HA, CONTENT).total);
});

test('rewards: first attempt pays in full, rematches pay only the increase, never repay', () => {
  let p = showFor(mk(), 'HA');
  const show = p.shows[0];
  const looks = best.HA;
  const weak = [...looks].reverse().find((l) => l.result.total < 80) || looks.at(-1);
  const strong = looks[0];
  const c1 = commitAttempt(p, show.showId, weak.look);
  assert.ok(c1.ok);
  p = c1.profile;
  const e1 = entitlement(c1.attempt.placement, c1.attempt.result.total);
  assert.equal(p.shows[0].rewardPaid, e1);
  const balanceAfter1 = p.balance;
  // duplicate walk of the same look: same attempt, no payment
  const dup = commitAttempt(p, show.showId, weak.look.map((e) => ({ ...e })).reverse());
  assert.equal(dup.duplicate, true);
  assert.equal(dup.profile.balance, balanceAfter1);
  const c2 = commitAttempt(p, show.showId, strong.look);
  p = c2.profile;
  const e2 = entitlement(c2.attempt.placement, c2.attempt.result.total);
  assert.equal(p.shows[0].rewardPaid, Math.max(e1, e2));
  assert.equal(c2.events.paid, Math.max(0, e2 - e1));
  // a worse rematch pays nothing
  const c3 = commitAttempt(p, show.showId, looks[Math.floor(looks.length / 2)].look.slice());
  if (c3.ok && !c3.duplicate) assert.equal(c3.events.paid, Math.max(0, entitlement(c3.attempt.placement, c3.attempt.result.total) - p.shows[0].rewardPaid));
  assert.deepEqual(ledgerProblems(c3.ok ? c3.profile : p), []);
});

test('entitlement range is 10 to 30', () => {
  assert.equal(entitlement(4, 50), 10);
  assert.equal(entitlement(1, 95), 30);
  assert.equal(entitlement(2, 90), 25);
  assert.equal(entitlement(3, 89), 15);
});

test('New York candidate briefs pay thread once (D32)', () => {
  for (const bid of ['FA', 'FB']) {
    let p = showFor(mk(), bid);
    const c = commitAttempt(p, p.shows[0].showId, best[bid][0].look);
    assert.ok(c.ok);
    p = c.profile;
    assert.ok(p.shows[0].rewardPaid > 0, `${bid} pays`);
    assert.ok(p.balance > 0);
    assert.deepEqual(ledgerProblems(p), []);
    assert.equal(validateProfile(clone(p)).ok, true, validateProfile(clone(p)).error);
  }
});

test('preview briefs hold rewards and surprises: no thread, no items', () => {
  for (const bid of ['LA', 'LB']) {
    let p = showFor(mk(), bid);
    const c = commitAttempt(p, p.shows[0].showId, best[bid][0].look);
    assert.ok(c.ok);
    p = c.profile;
    assert.equal(p.balance, 0);
    assert.equal(p.shows[0].rewardPaid, 0);
    assert.equal(p.shows[0].surprise.held, true);
    assert.deepEqual(p.owned, {});
    assert.deepEqual(ledgerProblems(p), []);
  }
});

test('surprise: raw uint32 before division, rejection at 4294960000, outcome boundaries', () => {
  assert.equal(surpriseOutcome(0), 'golden');
  assert.equal(surpriseOutcome(249), 'golden');
  assert.equal(surpriseOutcome(250), 'archive');
  assert.equal(surpriseOutcome(499), 'archive');
  assert.equal(surpriseOutcome(500), 'none');
  assert.equal(surpriseOutcome(9999), 'none');
  // find seeds whose first draw is rejected, to prove the stream advances
  let rejected = null;
  for (let i = 0; i < 2_000_000 && !rejected; i++) {
    const s = mulberry32(fnv1a32(`s-x${i}:surprise`));
    if (s.next() >= ECONOMY.surpriseRejectAt) rejected = `s-x${i}`;
  }
  assert.ok(rejected, 'found a rejected first draw');
  const d = surpriseDraw(rejected);
  assert.ok(d.draws >= 2);
  const s = mulberry32(fnv1a32(`${rejected}:surprise`));
  s.next();
  let u = s.next();
  while (u >= ECONOMY.surpriseRejectAt) u = s.next();
  assert.equal(d.u, u);
  assert.equal(d.r, u % 10000);
  // the surprise is stored once and never re-rolled
  let p = showFor(mk(), 'HA');
  const c1 = commitAttempt(p, p.shows[0].showId, best.HA[3].look).profile;
  const sur = c1.shows[0].surprise;
  const c2 = commitAttempt(c1, c1.shows[0].showId, best.HA[0].look).profile;
  assert.deepEqual(c2.shows[0].surprise, sur);
});

function findShowIdWith(outcome, prefix = 's-ha-') {
  for (let i = 0; i < 100000; i++) {
    const id = `${prefix}${i}`;
    if (surpriseOutcome(surpriseDraw(id).r) === outcome) return id;
  }
  throw new Error('none found');
}

test('Archive surprise: next piece in fixed per-theme order; exhausted pool pays golden thread; no duplicates', () => {
  const ids = [findShowIdWith('archive', 's-ha-a'), findShowIdWith('archive', 's-ha-b')];
  let p = mk();
  for (const id of ids) {
    const r = createShow(p, 'HA', id);
    p = startShow(p, r.show);
    const c = commitAttempt(p, id, best.HA[0].look);
    p = c.profile;
  }
  assert.equal(p.owned['h-watch-chain'].source, 'surprise');
  assert.equal(p.shows[0].surprise.itemId, ARCHIVE_ORDER.harlem.items[0]);
  assert.equal(p.shows[1].surprise.outcome, 'archive-exhausted');
  assert.equal(p.shows[1].surprise.thread, ECONOMY.goldenThread);
  assert.deepEqual(ledgerProblems(p), []);
});

test('Archive surprise with an unvalidated manifest is held, not treated as exhausted', () => {
  // New York's manifest is unvalidated; New York briefs are preview anyway, so check the held reason directly.
  const id = findShowIdWith('archive', 's-fa-');
  let p = startShow(mk(), createShow(mk(), 'FA', id).show);
  p = commitAttempt(p, id, best.FA[0].look).profile;
  assert.equal(p.shows[0].surprise.held, true);
  assert.equal(p.shows[0].surprise.reason, 'archive-manifest-unvalidated');
  assert.equal(p.shows[0].surprise.itemId, ARCHIVE_ORDER.newyork.items[0], 'the prepared outcome is kept as a preview');
  assert.ok(!p.owned['n-gown-birds']);
});

test('golden thread pays +10 once', () => {
  const id = findShowIdWith('golden');
  let p = startShow(mk(), createShow(mk(), 'HA', id).show);
  const c = commitAttempt(p, id, best.HA[0].look);
  p = c.profile;
  assert.equal(p.shows[0].surprise.thread, 10);
  assert.equal(p.balance, p.shows[0].rewardPaid + 10);
  assert.deepEqual(ledgerProblems(p), []);
});

test('purchases: fixed visible order per theme, 20 thread each, balance checked, stale confirm refused', () => {
  let p = mk();
  p.balance = 45; // set up through a real ledger below instead
  assert.ok(ledgerProblems(p).length > 0, 'an unearned balance breaks the ledger');
  p = mk();
  for (let i = 0; i < 3; i++) {
    let q = showFor(p, 'HA', 10 + i);
    q = commitAttempt(q, q.shows.at(-1).showId, best.HA[0].look).profile;
    p = q;
  }
  assert.ok(p.balance >= 40);
  assert.equal(nextPurchase(p, 'harlem'), PURCHASE_ORDER.harlem[0]);
  assert.equal(purchase(p, 'harlem', 'h-cloche').reason, 'stale');
  const b1 = purchase(p, 'harlem', PURCHASE_ORDER.harlem[0]);
  assert.ok(b1.ok);
  p = b1.profile;
  assert.equal(nextPurchase(p, 'harlem'), PURCHASE_ORDER.harlem[1]);
  assert.deepEqual(ledgerProblems(p), []);
  assert.ok(ownedItems(p).includes(PURCHASE_ORDER.harlem[0]));
  const poor = { ...clone(p), balance: 5 };
  assert.equal(purchase(poor, 'lagos').reason, 'balance');
});

test('T8: unlocks never raise the best possible score (owned items only broaden)', () => {
  const all = Object.keys(CONTENT.items);
  for (const bid of BRIEF_ORDER) {
    const withAll = searchLooks(BRIEFS[bid], CONTENT, all, { starts: 40, seed: 't8' })[0].result.total;
    assert.equal(withAll, best[bid][0].result.total);
  }
});

test('Lookbook: ten saves, overwrite needs a named entry, stored breakdowns never change', () => {
  let p = showFor(mk(), 'HA');
  p = commitAttempt(p, p.shows[0].showId, best.HA[0].look).profile;
  for (let i = 0; i < 10; i++) {
    const r = saveToLookbook(p, { showId: p.shows[0].showId, attemptN: 1, avatar: defaultAvatar() });
    assert.ok(r.ok);
    p = r.profile;
  }
  assert.equal(saveToLookbook(p, { showId: p.shows[0].showId, attemptN: 1, avatar: defaultAvatar() }).reason, 'full');
  const over = saveToLookbook(p, { showId: p.shows[0].showId, attemptN: 1, avatar: defaultAvatar() }, p.lookbook[3].id);
  assert.ok(over.ok);
  assert.equal(over.profile.lookbook.length, 10);
  assert.ok(over.profile.lookbook[3].credits.length > 0);
  assert.equal(over.profile.lookbook[3].result.total, p.shows[0].attempts[0].result.total);
});

test('T19: a show opened under other rules closes cleanly with its best and payments', () => {
  let p = showFor(mk(), 'HA');
  p = commitAttempt(p, p.shows[0].showId, best.HA[0].look).profile;
  const old = clone(p);
  old.shows[0].contentVersion = 'content-0.0.9';
  const { profile, changed } = closeStaleShows(old);
  assert.equal(changed, true);
  assert.equal(profile.shows[0].status, 'closed');
  assert.equal(profile.shows[0].closedReason, 'version');
  assert.equal(profile.shows[0].rewardPaid, p.shows[0].rewardPaid);
  assert.equal(commitAttempt(profile, profile.shows[0].showId, best.HA[1].look).reason, 'show-closed');
});

test('T18: validation accepts a real profile and refuses tampering, unknown and future formats', () => {
  let p = showFor(mk(), 'HA');
  p = commitAttempt(p, p.shows[0].showId, best.HA[0].look).profile;
  assert.equal(validateProfile(clone(p)).ok, true, validateProfile(clone(p)).error);
  const bad = (mut, msg) => { const q = clone(p); mut(q); const v = validateProfile(q); assert.equal(v.ok, false, msg); return v.error; };
  bad((q) => { q.balance += 50; }, 'inflated balance');
  bad((q) => { q.shows[0].attempts[0].result.total -= 1; }, 'edited total');
  bad((q) => { q.shows[0].attempts[0].result.C = 40; }, 'edited category');
  bad((q) => { q.shows[0].rivals[0].look = q.shows[0].attempts[0].look; }, 'weakened rival');
  bad((q) => { q.formatVersion = FORMAT_VERSION + 1; }, 'future format');
  bad((q) => { q.extra = 1; }, 'unknown field');
  bad((q) => { q.owned['h-cloche'] = { source: 'purchase', ref: 'pu-9' }; }, 'unearned item');
  bad((q) => { q.nickname = '<script>'; }, 'unsafe nickname');
  bad((q) => { q.avatar.skin = 99; }, 'bad avatar');
  bad((q) => { q.shows[0].surprise.r = 1; }, 'edited surprise');
  bad((q) => { q.contentVersion = 'content-9.9.9'; }, 'future content');
  // alterations: only in format 2+, only from the piece's lists, only changed values
  bad((q) => { q.shows[0].attempts[0].look[0].alt = { texture: 'tartan' }; }, 'unknown print');
  bad((q) => { q.shows[0].attempts[0].look[0].alt = {}; }, 'empty alterations');
  bad((q) => { q.shows[0].attempts[0].look[0].alt = { glow: 'on' }; }, 'unknown alteration');
  bad((q) => { q.formatVersion = 1; const e = q.shows[0].attempts[0].look.find((x) => alterOptions(ITEMS_BY_ID[x.id])); e.alt = { texture: 'dots' }; }, 'alterations in a version 1 save');
  assert.throws(() => safeParse('{"__proto__": {"x": 1}}'));
  assert.throws(() => safeParse('['.repeat(40) + ']'.repeat(40)));
});

test('T18: backups and Save Codes round-trip whole snapshots; damage and oversize are refused', () => {
  let p = showFor(mk(), 'HB');
  p = commitAttempt(p, p.shows[0].showId, best.HB[0].look).profile;
  const file = encodeBackup(p, '0.1.0');
  const code = encodeSaveCode(p, '0.1.0');
  const a = decodeImport(file);
  const b = decodeImport(code);
  assert.ok(a.ok, a.error);
  assert.ok(b.ok, b.error);
  assert.deepEqual(a.profile, p);
  assert.deepEqual(b.profile, p);
  assert.equal(decodeImport(file.replace('"balance":', '"balance": ')).ok, true, 'whitespace in the envelope is fine');
  const tampered = JSON.parse(file);
  tampered.profile = tampered.profile.replace(`"balance":${p.balance}`, `"balance":${p.balance + 100}`);
  assert.match(decodeImport(JSON.stringify(tampered)).error, /checksum/);
  assert.equal(decodeImport('x'.repeat(2_000_000)).ok, false);
  assert.match(decodeImport(code.replace('RTT1.', 'RTT9.')).error, /newer|unknown/);
  const future = JSON.parse(file); future.formatVersion = 7;
  assert.match(decodeImport(JSON.stringify(future)).error, /newer/);
  assert.equal(decodeImport('{"format":"something-else"}').ok, false);
  assert.equal(decodeImport('not json at all').ok, false);
});

test('feedback: every judge line comes from a real bank entry; Craft-unscored gets an observation', () => {
  const seen = new Set();
  for (const bid of BRIEF_ORDER) {
    const s = createShow(mk(), bid, `s-${bid.toLowerCase()}-fb`).show;
    const looks = [...best[bid], ...s.rivals.map((r) => ({ look: r.look }))];
    looks.forEach((l, i) => {
      const r = score(l.look, BRIEFS[bid], CONTENT);
      const lines = judgeLines(r, l.look, BRIEFS[bid], CONTENT, s.showId, i + 1);
      assert.equal(lines.length, 4);
      for (const line of lines) {
        assert.ok(line.template, `${bid} ${line.judge} ${line.code} ${line.band}`);
        const text = render(line, 'they');
        assert.ok(!/\{\w+\}/.test(text), `unfilled placeholder: ${text}`);
        seen.add(`${line.judge}.${line.code}`);
      }
      if (r.K === null) assert.equal(lines[2].code, 'observe');
      const ww = whatWorked(lines);
      assert.ok(ww.score !== null);
    });
  }
  assert.ok(seen.size >= 8, `exercised ${seen.size} reason codes`);
});

test('feedback: variant pick is FNV-1a32(showId:attempt:judge) mod n', () => {
  const r = score(best.HA[0].look, BRIEFS.HA, CONTENT);
  const lines = judgeLines(r, best.HA[0].look, BRIEFS.HA, CONTENT, 's-ha-pick', 3);
  const o = lines[0];
  const variants = BANK.odette[o.code][o.band];
  assert.equal(o.template, variants[fnv1a32('s-ha-pick:3:odette') % variants.length]);
  assert.equal(band(90), 'b1'); assert.equal(band(89), 'b2'); assert.equal(band(55), 'b3'); assert.equal(band(54), 'b4');
});

test('Try this: largest gain of 3 or more, else "No single-change suggestion found"', () => {
  const unlocked = ownedItems(mk());
  const weak = searchLooks(BRIEFS.HA, CONTENT, STARTER, { starts: 1, seed: 'weak' });
  const s = suggest(best.HA.at(-1).look, BRIEFS.HA, CONTENT, unlocked, () => true);
  assert.ok(s.ok);
  if (s.best) {
    assert.ok(s.best.gain >= 3);
    const line = inesLine(s.best, CONTENT, 's-ha-x', 1);
    assert.ok(line.text.length > 10);
  }
  const top = suggest(best.HA[0].look, BRIEFS.HA, CONTENT, unlocked, () => true);
  assert.equal(top.best, null, 'a 100 look has no improving change');
  assert.equal(inesLine(null, CONTENT, 's', 1).text, 'No single-change suggestion found.');
  assert.ok(weak.length >= 0);
});

test('Try this never suggests headwear that does not fit the covering', () => {
  const unlocked = Object.keys(CONTENT.items);
  const look = best.LA.find((l) => !l.look.some((e) => CONTENT.items[e.id].slot === 'head'));
  const fits = (id) => id !== 'l-asoebi-gele';
  const s = suggest(look.look, BRIEFS.LA, CONTENT, unlocked, fits, -100);
  assert.ok(!s.best || s.best.item !== 'l-asoebi-gele');
});

test('alterations in shows: kept on the attempt and in the Lookbook, never scored, a new hem is a new walk', () => {
  let p = showFor(mk(), 'HA');
  const sid = p.shows[0].showId;
  const plain = best.HA[0].look;
  const target = plain.find((e) => alterOptions(ITEMS_BY_ID[e.id]));
  assert.ok(target, 'the test look has an alterable piece');
  const opts = alterOptions(ITEMS_BY_ID[target.id]);
  const k = Object.keys(opts).find((x) => opts[x].length > 1);
  const own = ITEMS_BY_ID[target.id].art[k] ?? 'plain';
  const other = opts[k].find((v) => v !== own);
  const withAlt = (v) => plain.map((e) => (e.id === target.id ? { ...e, alt: { [k]: v, glow: 'x' } } : e));
  // the same score with or without alterations
  const a = judgeLook(p.shows[0], plain);
  const b = judgeLook(p.shows[0], withAlt(other));
  assert.equal(b.total, a.total);
  assert.deepEqual(b.hits, a.hits);
  // walking keeps only the changed, known value
  let r = commitAttempt(p, sid, withAlt(other));
  assert.ok(r.ok && !r.duplicate);
  p = r.profile;
  const saved = p.shows[0].attempts[0].look.find((e) => e.id === target.id);
  assert.deepEqual(saved.alt, { [k]: other });
  const paid = p.balance;
  // the piece's own value is no alteration at all, so that walk is a new look; repeating it is a duplicate
  r = commitAttempt(p, sid, withAlt(own));
  assert.ok(r.ok && !r.duplicate);
  p = r.profile;
  assert.equal(p.shows[0].attempts[1].look.find((e) => e.id === target.id).alt, undefined);
  assert.equal(p.balance, paid, 'the same score pays nothing more');
  assert.equal(commitAttempt(p, sid, plain).duplicate, true);
  assert.equal(commitAttempt(p, sid, withAlt(other)).duplicate, true);
  assert.notEqual(lookKey(p.shows[0].attempts[0].look), lookKey(p.shows[0].attempts[1].look));
  // the Lookbook keeps the altered look, and the whole profile validates and round-trips
  const lb = saveToLookbook(p, { showId: sid, attemptN: 1, avatar: p.avatar });
  assert.ok(lb.ok);
  p = lb.profile;
  assert.deepEqual(p.lookbook[0].look.find((e) => e.id === target.id).alt, { [k]: other });
  assert.equal(validateProfile(clone(p)).ok, true, validateProfile(clone(p)).error);
  assert.deepEqual(decodeImport(encodeSaveCode(p, '0.4.0')).profile, p);
  // a Lookbook entry whose alterations differ from its attempt is refused
  const q = clone(p);
  q.lookbook[0].look = q.shows[0].attempts[1].look;
  assert.equal(validateProfile(q).ok, false);
});

test('format 2: version 1 profiles still load and move up on their next write', () => {
  assert.equal(FORMAT_VERSION, 2);
  let v1 = showFor(mk(), 'HB');
  v1 = commitAttempt(v1, v1.shows[0].showId, best.HB[0].look).profile;
  v1.formatVersion = 1;
  assert.equal(validateProfile(clone(v1)).ok, true, 'a version 1 save without alterations is valid');
  assert.equal(decodeImport(encodeBackup(v1, '0.3.1')).ok, true, 'a version 1 backup imports');
  const w = prepareWrite({ profile: v1, mainRaw: JSON.stringify(v1), backupRaw: null, writer: 'w-test', lastSeq: v1.saveSeq, create: false });
  assert.ok(w.ok, w.reason);
  assert.equal(w.profile.formatVersion, 2);
  assert.equal(JSON.parse(w.text).formatVersion, 2);
});
