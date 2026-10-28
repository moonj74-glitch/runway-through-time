import test from 'node:test';
import assert from 'node:assert/strict';
import { Worker as NodeWorker } from 'node:worker_threads';
import { newProfile, createShow, startShow, commitAttempt } from '../../site/js/core/game.js';
import { defaultAvatar, defaultSettings } from '../../site/js/content/identity.js';
import { hashPin } from '../../site/js/save/pin.js';
import { Store, keyMain, keyBackup } from '../../site/js/save/store.js';
import { prepareRestoreInWorker } from '../../site/js/save/importer.js';

// Browser Worker transport adapter; executes the actual production worker/module in a Node thread.
class BrowserWorker {
  constructor(url) {
    this.worker = new NodeWorker(`const { parentPort, workerData } = require('node:worker_threads');
      globalThis.self = { postMessage: value => parentPort.postMessage(value) };
      import(workerData.url).then(() => parentPort.on('message', data => self.onmessage({data})));`,
    { eval: true, workerData: { url: url.href } });
    this.worker.on('message', data => this.onmessage?.({ data }));
    this.worker.on('error', error => this.onerror?.(error));
  }
  postMessage(value) { this.worker.postMessage(value); }
  terminate() { return this.worker.terminate(); }
}
globalThis.Worker = BrowserWorker;
const mk = () => newProfile({ profileId: 'p-restore001', nickname: 'Synthetic', avatar: defaultAvatar(), settings: defaultSettings() });
function fixture() {
  const data = new Map();
  const storage = { getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v), removeItem: k => data.delete(k) };
  const store = new Store({ storage, locks: null, sessionId: 'restore-test' });
  return { data, store };
}

test('damaged or missing main cannot bypass the valid backup PIN', async () => {
  const protectedProfile = mk(); protectedProfile.pin = await hashPin('3141');
  const backup = JSON.stringify(protectedProfile);
  for (const damaged of ['{broken', null]) {
    const { data, store } = fixture();
    if (damaged !== null) data.set(keyMain(protectedProfile.profileId), damaged);
    data.set(keyBackup(protectedProfile.profileId), backup);
    const before = new Map(data);
    for (const pin of [null, '0000']) {
      assert.equal((await store.restore(mk(), { pin })).reason, 'pin');
      assert.deepEqual(data, before);
    }
    const result = await store.restore(mk(), { pin: '3141' });
    assert.equal(result.ok, true);
    assert.deepEqual(result.profile.pin, protectedProfile.pin);
    assert.equal(data.get(keyBackup(protectedProfile.profileId)), backup);
    assert.deepEqual(JSON.parse(data.get(keyMain(protectedProfile.profileId))), result.profile);
  }
});

test('valid main is the PIN authority and arbitrary invalid imports do not write', async () => {
  const { data, store } = fixture();
  const main = mk(); main.pin = await hashPin('3141');
  const old = mk(); old.pin = await hashPin('2718');
  data.set(keyMain(main.profileId), JSON.stringify(main));
  data.set(keyBackup(main.profileId), JSON.stringify(old));
  const before = new Map(data);
  assert.equal((await store.restore(mk(), { pin: '2718' })).reason, 'pin');
  const invalid = mk(); invalid.balance = 500;
  assert.equal((await store.restore(invalid, { pin: '3141' })).reason, 'invalid');
  assert.deepEqual(data, before);
  assert.equal((await store.restore(mk(), { pin: '3141' })).ok, true);
  assert.equal(data.get(keyBackup(main.profileId)), before.get(keyMain(main.profileId)));
});

test('main or backup changes during worker authorization are refused without overwrite', async () => {
  for (const key of [keyMain, keyBackup]) {
    const { data, store } = fixture();
    const initial = JSON.stringify(mk());
    data.set(keyMain(mk().profileId), initial);
    data.set(keyBackup(mk().profileId), initial);
    const pending = store.restore(mk());
    data.set(key(mk().profileId), 'changed-during-check');
    const before = new Map(data);
    assert.equal((await pending).reason, 'stale');
    assert.deepEqual(data, before);
  }
});

test('cancel and worker timeout remain effective before writing', async () => {
  const { data, store } = fixture();
  const controller = new AbortController();
  const pending = store.restore(mk(), { signal: controller.signal });
  controller.abort();
  assert.equal((await pending).reason, 'cancelled');
  assert.equal(data.size, 0);
  const timeout = await prepareRestoreInWorker({ snapshot: mk(), mainRaw: null, backupRaw: null, writer: 'restore-test' }, { timeoutMs: 0 });
  assert.equal(timeout.ok, false);
  assert.equal(timeout.timeout, true);
});

test('real worker validates a substantial history while caller event loop remains responsive', async () => {
  let profile = mk();
  for (let n = 0; n < 30; n++) {
    const result = createShow(profile, 'HA', `s-worker-${n}`);
    assert.equal(result.ok, true);
    profile = commitAttempt(startShow(profile, result.show), result.show.showId, result.show.rivals[0].look).profile;
  }
  const { data, store } = fixture();
  // Restore may not call the UI-thread parser, including for final readback.
  store.read = () => { throw new Error('Synchronous restore validation'); };
  let ticks = 0;
  const interval = setInterval(() => { ticks++; }, 5);
  let result;
  try { result = await store.restore(profile); } finally { clearInterval(interval); }
  assert.equal(result.ok, true);
  assert.ok(ticks > 1);
  assert.equal(JSON.parse(data.get(keyMain(profile.profileId))).shows.length, 30);
});
