import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/browser-worker.mjs';
import { newProfile, createShow, startShow, closeShow, openShow, commitAttempt, purchase, saveToLookbook, removeFromLookbook, surpriseDraw, surpriseOutcome, clone } from '../../site/js/core/game.js';
import { defaultAvatar, defaultSettings } from '../../site/js/content/identity.js';
import { validateProfile, encodeBackup, decodeImport } from '../../site/js/save/validate.js';
import { hashPin, checkPin, authorizeReplacement } from '../../site/js/save/pin.js';
import { Store, keyMain, keyBackup } from '../../site/js/save/store.js';
import { CARDS } from '../../site/js/content/index.js';

const mk = () => newProfile({ profileId: 'p-security001', nickname: 'Synthetic', avatar: defaultAvatar(), settings: defaultSettings() });
function walked(p = mk(), brief = 'HA', id = 's-security-0001') {
  const r = createShow(p, brief, id);
  assert.ok(r.ok);
  return commitAttempt(startShow(p, r.show), id, r.show.rivals[0].look).profile;
}
function seed(outcome, prefix) {
  for (let n = 0; n < 10000; n++) {
    const id = `s-security-${prefix}-${n}`;
    if (surpriseOutcome(surpriseDraw(id).r) === outcome) return id;
  }
  throw new Error('No seed found');
}
function storage() {
  const data = new Map();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k,v) => data.set(k,v), removeItem: (k) => data.delete(k) };
}
const imports = (p) => decodeImport(encodeBackup(p, '0.1.0'));

test('superseded shows cannot be resumed through an edited backup or runtime attempt', () => {
  let p = walked();
  p = walked(p, 'HB', 's-security-0002');
  assert.equal(imports(p).ok, true, 'only the newest show is open');
  const mutations = [
    q => { q.shows[0].status = 'open'; q.shows[0].closedReason = null; q.shows[1].status = 'closed'; q.shows[1].closedReason = 'left'; },
    q => { q.shows[1].closedReason = 'left'; },
    q => { q.shows[0].closedReason = null; },
    q => { q.shows[1].status = 'closed'; q.shows[1].closedReason = 'new-show'; },
  ];
  for (const mutate of mutations) {
    const q = clone(p); mutate(q);
    assert.equal(imports(q).ok, false, 'impossible lifecycle is rejected before restore');
  }
  const q = clone(p); mutations[0](q);
  assert.equal(openShow(q), null);
  assert.equal(commitAttempt(q, q.shows[0].showId, q.shows[0].rivals[0].look).ok, false);
});

test('new-show, left and version closures preserve valid historical backup sequences', () => {
  let p = walked();
  p = walked(p, 'HB', 's-security-0002');
  p = closeShow(p, 's-security-0002', 'left');
  p = walked(p, 'FA', 's-security-0003');
  p = closeShow(p, 's-security-0003', 'version');
  assert.equal(imports(p).ok, true, 'all shows may be closed');
  p = walked(p, 'FB', 's-security-0004');
  assert.equal(imports(p).ok, true, 'latest open show follows valid closed history');
});

test('canonical PIN records still authenticate and survive export/import', async () => {
  const p = mk(); p.pin = await hashPin('3141');
  assert.equal(imports(p).ok, true);
  assert.equal(await checkPin('3141', p.pin), true);
  assert.equal(await checkPin('2718', p.pin), false);
});

test('memory-only replacement requires the destination PIN and retains it', async () => {
  const destination = mk(); destination.pin = await hashPin('3141');
  const memory = new Map([[destination.profileId, destination]]);
  const incoming = walked(); incoming.pin = null;
  for (const pin of [null, '0000']) {
    const r = await authorizeReplacement(incoming, memory.get(incoming.profileId), pin);
    if (r.ok) memory.set(incoming.profileId, r.profile);
    assert.equal(r.ok, false);
    assert.equal(memory.get(incoming.profileId), destination);
  }
  const r = await authorizeReplacement(incoming, destination, '3141');
  assert.equal(r.ok, true);
  memory.set(incoming.profileId, r.profile);
  assert.deepEqual(memory.get(incoming.profileId).pin, destination.pin);
  assert.equal(memory.get(incoming.profileId).shows.length, 1);
  assert.equal(imports(r.profile).ok, true);
});

test('replacement preserves an unprotected destination and a new profile keeps its supplied PIN', async () => {
  const incoming = mk(); incoming.pin = await hashPin('3141');
  assert.equal((await authorizeReplacement(incoming, mk())).profile.pin, null);
  assert.deepEqual((await authorizeReplacement(incoming, null)).profile.pin, incoming.pin);
  assert.equal((await authorizeReplacement(incoming, { ...mk(), profileId:'p-another001' })).ok, false);
});

test('malformed PIN padding, lengths, pad bits and iterations fail without throwing', async () => {
  const record = await hashPin('3141');
  const bad = [
    { salt: '='.repeat(24) }, { hash: '='.repeat(44) },
    { salt: btoa('s'.repeat(15)) }, { salt: btoa('s'.repeat(17)) },
    { hash: btoa('h'.repeat(31)) }, { hash: btoa('h'.repeat(33)) },
    { salt: 'AAAAAAAAAAAAAAAAAAAAAB==' }, { hash: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB=' },
    { iter: 0 }, { iter: 1000001 }, { alg: 'other' }, { v: 2 },
  ];
  for (const mutation of bad) {
    const p = mk(); p.pin = { ...record, ...mutation };
    assert.equal(imports(p).ok, false, JSON.stringify(mutation));
    assert.equal(await checkPin('3141', p.pin), false);
  }
});

test('PIN verification contains unavailable Web Crypto failures', async () => {
  const record = await hashPin('3141');
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  try {
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { subtle: { importKey() { throw new Error('unavailable'); } } } });
    assert.equal(await checkPin('3141', record), false);
  } finally { Object.defineProperty(globalThis, 'crypto', descriptor); }
});

test('purchase and Lookbook counters cannot lag their IDs', () => {
  let p = walked();
  p = walked(p, 'HA', 's-security-0002');
  p = purchase(p, 'harlem').profile;
  p = saveToLookbook(p, { showId: p.shows[0].showId, attemptN: 1, avatar: p.avatar }).profile;
  assert.equal(imports(p).ok, true);
  for (const field of ['purchase', 'lookbook']) {
    const q = clone(p); q.counters[field] = 0;
    assert.equal(imports(q).ok, false, field);
  }
  const q = clone(p); q.lookbook[0].id = 'lb-7'; q.counters.lookbook = 6;
  assert.equal(imports(q).ok, false);
  q.counters.lookbook = 7;
  assert.equal(imports(q).ok, true);
  const next = saveToLookbook(q, { showId: q.shows[0].showId, attemptN: 1, avatar: q.avatar });
  assert.equal(imports(next.profile).ok, true);
  const deleted = removeFromLookbook(next.profile, 'lb-8');
  assert.equal(imports(deleted).ok, true, 'deletion leaves legitimate gaps');
});

test('all surprise fields are recomputed even when checksum and ledger agree', () => {
  const p = walked(mk(), 'HA', seed('none', 'none'));
  const mutations = [
    (s) => { s.draws++; }, (s) => { s.outcome = 'golden'; },
    (s,q) => { s.thread = 10; q.balance += 10; },
    (s) => { s.held = true; }, (s) => { s.reason = 'preview-brief'; },
    (s,q) => { s.outcome = 'archive'; s.itemId = 'h-watch-chain'; q.owned[s.itemId] = { source: 'surprise', ref: q.shows[0].showId }; },
  ];
  assert.equal(imports(p).ok, true);
  for (const mutate of mutations) {
    const q = clone(p); mutate(q.shows[0].surprise, q);
    assert.equal(imports(q).ok, false);
  }
});

test('Archive order, exhaustion, golden rewards and preview holds survive validation', () => {
  let p = mk();
  for (const [brief, outcome, suffix] of [['HA','archive','one'],['HA','archive','two'],['HA','golden','gold'],['FA','archive','held'],['LB','golden','preview']]) {
    p = walked(p, brief, seed(outcome, suffix));
    assert.equal(imports(p).ok, true, imports(p).error);
  }
  assert.equal(p.shows[0].surprise.itemId, 'h-watch-chain');
  assert.equal(p.shows[1].surprise.outcome, 'archive-exhausted');
  for (const index of [3,4]) {
    const q = clone(p); const s = q.shows[index]; s.surprise.held = false;
    q.balance += s.surprise.thread;
    if (s.surprise.itemId) q.owned[s.surprise.itemId] = { source: 'surprise', ref: s.showId };
    assert.equal(imports(q).ok, false);
  }
});

test('invalid writes and restores preserve main and previous-good backup bytes', async () => {
  const mem = storage(); const store = new Store({ storage: mem, locks: null, sessionId: 'security-test' });
  const first = await store.write(mk(), { create: true }); assert.ok(first.ok);
  store.openId = first.profile.profileId;
  const good = await store.write(walked(first.profile)); assert.ok(good.ok);
  const before = new Map(mem.data);
  const invalid = clone(good.profile); invalid.balance += 10;
  assert.equal((await store.write(invalid)).ok, false);
  assert.deepEqual(mem.data, before);
  assert.equal((await store.restore(invalid)).ok, false);
  assert.deepEqual(mem.data, before);
  const newBad = mk(); newBad.profileId = 'p-invalid001'; newBad.pin = { v:1, alg:'PBKDF2-SHA256', iter:120000, salt:'='.repeat(24), hash:'='.repeat(44) };
  assert.equal((await store.write(newBad, { create: true })).ok, false);
  assert.deepEqual(mem.data, before);
  assert.ok(mem.getItem(keyMain(good.profile.profileId)));
  assert.ok(mem.getItem(keyBackup(good.profile.profileId)));
});

test('Lookbook is bound to a real attempt including its score, look, versions and credits', () => {
  let p = walked();
  p = saveToLookbook(p, {showId:p.shows[0].showId,attemptN:1,avatar:p.avatar}).profile;
  assert.equal(imports(p).ok, true);
  const mutations = [e=>e.showId='s-missing-show',e=>e.attemptN=2,e=>e.briefId='HB',
    e=>e.placement=e.placement===1?2:1,e=>e.result.total=0,e=>e.scorerVersion='old',e=>e.contentVersion='old',
    e=>e.credits=['fabricated credit'],e=>e.look.pop()];
  for (const mutate of mutations) { const q=clone(p); mutate(q.lookbook[0]); assert.equal(imports(q).ok,false); }
});

test('history accepts earned purchases across shows but rejects self-funded and future inventories', () => {
  let p=walked(); p=walked(p,'HA','s-security-earns');
  const bought=purchase(p,'harlem'); assert.equal(bought.ok,true);
  p=walked(bought.profile,'HA','s-security-after-purchase');
  assert.equal(imports(p).ok,true,imports(p).error);
  // Rebuild the entire first show using its illicit future item, including deterministic rivals.
  const phantom=mk(); phantom.owned=clone(bought.profile.owned);
  const forged=createShow(phantom,'HA',p.shows[0].showId).show;
  const q=clone(p); q.shows[0]={...q.shows[0],unlocked:forged.unlocked,rivals:forged.rivals};
  assert.equal(imports(q).ok,false);
  const omitted=clone(p); omitted.shows.at(-1).unlocked=omitted.shows.at(-1).unlocked.filter(id=>id!==bought.itemId);
  assert.equal(imports(omitted).ok,false);
  const a=walked(mk(),'HA',seed('archive','future-piece'));
  const future=clone(a); future.shows[0].unlocked.push(a.shows[0].surprise.itemId);
  assert.equal(imports(future).ok,false);
});

test('card catalogs accept only real own string IDs',()=>{
  for(const field of ['cardsRead','cardsUnlocked']) {
    for(const id of ['toString','valueOf','constructor','__proto__','hasOwnProperty',null,{},[]]) {
      const p=mk();p[field]=[id];assert.equal(imports(p).ok,false);
    }
    for(const id of Object.keys(CARDS)) {const p=mk();p[field]=[id];assert.equal(imports(p).ok,true);}
  }
});
