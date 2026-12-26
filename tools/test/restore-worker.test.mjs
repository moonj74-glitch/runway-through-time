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
  const storage = { get length() { return data.size; }, key: i => [...data.keys()][i] ?? null, getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v), removeItem: k => data.delete(k) };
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

test('restore rolls both records back after quota and verification failures', async () => {
  for (const mode of ['quota', 'verify', 'partial']) {
    const { data, store } = fixture(), p = mk(), id = p.profileId;
    data.set(keyMain(id), JSON.stringify(p));
    data.set(keyBackup(id), JSON.stringify({ ...p, nickname: 'Previous' }));
    const before = new Map(data), originalSet = store.storage.setItem;
    let mainWrites = 0;
    store.storage.setItem = (key, value) => {
      if (key === keyMain(id) && ++mainWrites === 1) {
        if (mode === 'verify') return originalSet(key, 'corrupted-by-provider');
        throw Object.assign(new Error('full'), { name: 'QuotaExceededError' });
      }
      if (mode === 'partial' && key === keyBackup(id) && value === before.get(key)) throw new Error('rollback blocked');
      return originalSet(key, value);
    };
    const result = await store.restore({ ...p, nickname: 'Incoming' });
    assert.equal(result.ok, false);
    assert.equal(result.reason, mode);
    if (mode !== 'partial') assert.deepEqual(data, before);
    else assert.notEqual(data.get(keyBackup(id)), before.get(keyBackup(id)));
  }
});

test('failed ordinary save preserves both snapshots and blocked reads cannot write', async () => {
  const { data, store } = fixture(), p = mk(), id = p.profileId;
  data.set(keyMain(id), JSON.stringify(p));
  data.set(keyBackup(id), JSON.stringify({ ...p, nickname: 'Previous' }));
  store.openId = id; store.lastSeq = 0;
  const before = new Map(data), originalSet = store.storage.setItem;
  store.storage.setItem = (k,v) => { if (k === keyMain(id)) throw Object.assign(new Error('full'), { name:'QuotaExceededError' }); return originalSet(k,v); };
  assert.equal((await store.write({ ...p, nickname: 'New' })).reason, 'quota');
  assert.deepEqual(data, before);
  store.storage.getItem = () => { throw new Error('blocked'); };
  let writes = 0; store.storage.setItem = () => { writes++; };
  assert.equal(store._replace(id, 'new', 'backup').reason, 'blocked');
  assert.equal(writes, 0);
});

test('profile admission authenticates the snapshot obtained after the lock and releases failed admission', async () => {
  const { data, store } = fixture(), p = mk(), id = p.profileId;
  const oldPin = await hashPin('3141'), newPin = await hashPin('2718');
  data.set(keyMain(id), JSON.stringify({ ...p, pin: oldPin }));
  let releases = 0;
  store.locks = { request: async (_name, _opts, callback) => {
    data.set(keyMain(id), JSON.stringify({ ...p, pin: newPin, nickname:'Current' }));
    await callback({}); releases++;
  } };
  assert.equal((await store.admit(id, '3141')).reason, 'pin');
  assert.equal(store.openId, null);
  await new Promise(r => setImmediate(r)); assert.equal(releases, 1);
  const admitted = await store.admit(id, '2718');
  assert.equal(admitted.ok, true); assert.equal(admitted.profile.nickname, 'Current');
  await store.close();
});

test('snapshot change during PIN verification refuses admission and protected backup recovery', async () => {
  const { data, store } = fixture(), p = mk(), id = p.profileId;
  p.pin = await hashPin('3141');
  const raw = JSON.stringify(p); data.set(keyMain(id), raw);
  store.open = async () => { store.openId = id; return {ok:true}; };
  const get = store._get.bind(store); let reads = 0;
  store._get = key => { if (key === keyMain(id) && ++reads === 2) data.set(key, JSON.stringify({...p,nickname:'Changed'})); return get(key); };
  assert.equal((await store.admit(id,'3141')).reason, 'stale');
  store._get = get; store.openId = id; store.stale = false;
  data.set(keyMain(id), '{damaged'); data.set(keyBackup(id), raw);
  const before = new Map(data);
  assert.equal((await store.useBackup(id, '0000')).reason, 'pin'); assert.deepEqual(data,before);
  assert.equal((await store.useBackup(id, '3141')).ok, true);
  assert.deepEqual(JSON.parse(data.get(keyMain(id))).pin, p.pin);
  assert.equal(data.get(keyBackup(id)), raw);
});

test('portable sequence extremes normalize locally and legacy ceiling records remain repairable', async () => {
  const {data,store}=fixture(), p=mk(), id=p.profileId;
  for(const saveSeq of [Number.MAX_SAFE_INTEGER-1,Number.MAX_SAFE_INTEGER]) {
    const restored=await store.restore({...p,saveSeq}); assert.equal(restored.ok,true); assert.ok(restored.profile.saveSeq<10);
    store.openId=id; store.lastSeq=restored.profile.saveSeq;
    assert.equal((await store.write({...restored.profile,nickname:'Still writable'})).ok,true);
  }
  const legacy={...p,saveSeq:Number.MAX_SAFE_INTEGER}; data.set(keyMain(id),JSON.stringify(legacy));
  store.openId=id;store.lastSeq=legacy.saveSeq;
  const repaired=await store.write(legacy); assert.equal(repaired.ok,true); assert.equal(repaired.profile.saveSeq,1);
  data.set(keyMain(id),JSON.stringify(legacy));
  assert.equal((await store.restore(p)).profile.saveSeq,1);
});

test('PIN changes atomically protect both records and roll both back on failure', async () => {
  const oldPin=await hashPin('3141'),newPin=await hashPin('2718');
  for(const failKey of [null,keyMain,keyBackup]) {
    const {data,store}=fixture(),p={...mk(),pin:oldPin},id=p.profileId;
    data.set(keyMain(id),JSON.stringify(p)); data.set(keyBackup(id),JSON.stringify({...p,nickname:'Old progress'}));
    store.openId=id;store.lastSeq=0;
    const before=new Map(data),set=store.storage.setItem;let failed=false;
    store.storage.setItem=(k,v)=>{if(failKey&&k===failKey(id)&&!failed){failed=true;throw new Error('write refused');}return set(k,v);};
    const changed=await store.write({...p,pin:newPin});
    if(failKey) {assert.equal(changed.ok,false);assert.deepEqual(data,before);continue;}
    assert.equal(changed.ok,true);
    assert.deepEqual(JSON.parse(data.get(keyBackup(id))).pin,newPin);
    data.set(keyMain(id),'{damaged');
    assert.equal((await store.useBackup(id,'3141')).reason,'pin');
    assert.equal((await store.useBackup(id,'2718')).ok,true);
  }
});

test('near-limit stored history listing and admission stay off the caller thread', async () => {
  let p=mk();
  for(let n=0;n<400;n++) {const r=createShow(p,'HA',`s-list-${n}`);p=commitAttempt(startShow(p,r.show),r.show.showId,r.show.rivals[0].look).profile;}
  const {data,store}=fixture();data.set(keyMain(p.profileId),JSON.stringify(p));
  store.open=async id=>{store.openId=id;return{ok:true};};
  for(const operation of [()=>store.listProfiles(),()=>store.admit(p.profileId)]) {
    let ticks=0;const timer=setInterval(()=>ticks++,5);
    const result=await operation();clearInterval(timer);
    assert.ok(ticks>2);assert.ok(Array.isArray(result)?result[0]?.status==='ok':result.ok);
  }
  assert.equal((await store.admit(p.profileId,null,{timeoutMs:0})).reason,'timeout');assert.equal(store.openId,null);
  const c=new AbortController();const pending=store.admit(p.profileId,null,{signal:c.signal});c.abort();
  assert.equal((await pending).reason,'cancelled');assert.equal(store.openId,null);
});

test('listing never adopts a worker summary after raw storage changes', async () => {
  const {data,store}=fixture(),p=mk();data.set(keyMain(p.profileId),JSON.stringify(p));
  const pending=store.listProfiles();data.set(keyMain(p.profileId),'{changed');
  const rows=await pending;assert.equal(rows[0].status,'unchecked','a save that changed meanwhile is not called damaged');assert.equal(rows[0].nickname,null);
});

test('closing a profile while its worker checks a write prevents persistence', async()=>{
  const {data,store}=fixture(),p=mk();data.set(keyMain(p.profileId),JSON.stringify(p));
  store.openId=p.profileId;store.lastSeq=0;
  const before=new Map(data),pending=store.write({...p,nickname:'Pending'});
  await store.close();assert.equal((await pending).reason,'not-open');assert.deepEqual(data,before);
});

test('another profile cannot replace active or pending writer ownership', async()=>{
  for (const webLocks of [false,true]) {
    const {data,store}=fixture(),p=mk(),id=p.profileId,held=new Set();
    if(webLocks)store.locks={async request(name,options,callback){
      if(typeof options==='function')callback=options;
      if(held.has(name))return callback(null);
      held.add(name);try{return await callback({name});}finally{held.delete(name);}
    }};
    data.set(keyMain(id),JSON.stringify(p));
    try {
      const opening=store.admit(id);
      assert.equal((await store.open('p-other001')).ok,false);
      const admitted=await opening;assert.equal(admitted.ok,true);
      const sequence=store.lastSeq;
      assert.equal((await store.open('p-other001')).ok,false);
      assert.equal(store.openId,id);assert.equal(store.lastSeq,sequence);
      const other=new Store({storage:store.storage,locks:store.locks,sessionId:'other-test'});
      try {assert.equal((await other.open(id)).reason,'other-tab');}finally{await other.close();}
      const saved=await store.write({...admitted.profile,nickname:'Still saving'});
      assert.equal(saved.ok,true);
      assert.equal(JSON.parse(data.get(keyMain(id))).nickname,'Still saving');
      await store.close();assert.equal((await store.open('p-other001')).ok,true);
    }finally{await store.close();}
  }
});
