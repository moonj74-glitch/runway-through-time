// The code check of December 26, 2026: saves, the House record, the music and the drawing.
// The page itself is checked in tools/e2e/code-check.test.mjs.   Claude, Opus 5.6 (claude-opus-5-6)
import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/browser-worker.mjs';
import { newProfile, houseRecord, createShow, startShow, commitAttempt } from '../../site/js/core/game.js';
import * as content from '../../site/js/content/index.js';
import { defaultAvatar, defaultSettings } from '../../site/js/content/identity.js';
import { encodeBackup, encodeSaveCode, decodeImport, MAX_TEXT_BYTES } from '../../site/js/save/validate.js';
import { Store, keyMain } from '../../site/js/save/store.js';
import { renderFigure } from '../../site/js/art/render.js';

const { BRIEFS, BRIEF_ORDER, PURCHASE_ORDER, HELD_THEMES } = content;
const mk = (id = 'p-codecheck1') => newProfile({ profileId: id, nickname: 'Synthetic', avatar: defaultAvatar(), settings: defaultSettings() });
const store = (data) => { const s = new Store({ storage: { get length() { return data.size; }, key: (i) => [...data.keys()][i], getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) } }); s.locks = null; return s; };

test('every honor can be earned with what the game offers now', () => {
  let p = mk();
  BRIEF_ORDER.filter((id) => !HELD_THEMES.includes(BRIEFS[id].theme)).forEach((id, i) => { const c = createShow(p, id, `s-codecheck-${i}`); p = commitAttempt(startShow(p, c.show), c.show.showId, c.show.rivals[0].look).profile; });
  p = { ...p, owned: Object.fromEntries(Object.entries(PURCHASE_ORDER).filter(([t]) => !HELD_THEMES.includes(t)).flatMap(([, x]) => x).map((id) => [id, { via: 'purchase' }])) };
  const shown = content.cardsShown ? content.cardsShown(p.cardsUnlocked) : content.CARD_ORDER;
  const { honors, stats } = houseRecord({ ...p, cardsRead: shown }, shown);
  for (const id of ['every-brief', 'collector', 'reader']) assert.ok(honors.find((h) => h.id === id).got, id);
  assert.equal(stats.unlocked, stats.unlockable); assert.equal(stats.cardsRead, stats.cardsTotal);
});
test('a big save always makes a backup and a Save Code that can come back', () => {
  let p = mk();
  for (let i = 0; i < 400 && JSON.stringify(p).length < MAX_TEXT_BYTES * 0.8; i += 1) { const c = createShow(p, BRIEF_ORDER[i % 4], `s-codecheck-${i}`); p = startShow(p, c.show); for (const r of c.show.rivals) p = commitAttempt(p, c.show.showId, r.look).profile; }
  assert.ok(JSON.stringify(p).length > 1_000_000, 'the made-up save is big'); assert.ok(JSON.stringify(p).length < MAX_TEXT_BYTES);
  for (const text of [encodeBackup(p, '0.3.3'), encodeSaveCode(p, '0.3.3')]) { const r = decodeImport(text); assert.equal(r.ok, true, `${text.length}: ${r.error}`); }
});
test('a page brought back by the browser takes its profile again, but never a save another tab changed', async () => {
  const data = new Map(), p = mk(), s = store(data); data.set(keyMain(p.profileId), JSON.stringify(p));
  const a = await s.admit(p.profileId); await s.close(); assert.equal((await s.write(a.profile)).reason, 'not-open');
  assert.deepEqual(await s.resume(a.profile), { ok: true }); const w = await s.write({ ...a.profile, nickname: 'After' }); assert.equal(w.ok, true); await s.close();
  assert.equal((await s.resume(a.profile)).reason, 'stale'); assert.equal(s.openId, null); assert.equal((await s.resume(w.profile)).ok, true); await s.close();
});
test('Harlem music swings: some notes fall between the straight steps', async () => {
  const at = []; const param = { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} };
  const node = () => new Proxy({ connect: (x) => x, disconnect() {}, start: (t) => at.push(t), stop() {} }, { get: (o, k) => (k in o ? o[k] : param), set: (o, k, v) => { o[k] = v; return true; } });
  globalThis.window = globalThis.window || globalThis; globalThis.document = globalThis.document || { hidden: false, addEventListener() {} }; const real = globalThis.setInterval; let run;
  globalThis.AudioContext = class { currentTime = 1; state = 'running'; sampleRate = 8000; destination = node(); resume() { return Promise.resolve(); } createGain() { return node(); } createOscillator() { return node(); } createBiquadFilter() { return node(); } createBufferSource() { return node(); } createDynamicsCompressor() { return node(); } createStereoPanner() { return node(); } createBuffer(c, n) { return { getChannelData: () => new Float32Array(n) }; } };
  window.AudioContext = globalThis.AudioContext; globalThis.setInterval = (f) => { run = f; return 1; };
  try {
    const m = await import('../../site/js/audio/music.js'); const made = []; const C = window.AudioContext; window.AudioContext = class extends C { constructor() { super(); made.push(this); } }; globalThis.AudioContext = window.AudioContext;
    m.unlockAudio(); m.playTheme('harlem'); assert.ok(run, 'the music started'); at.length = 0;
    for (let i = 0; i < 40; i += 1) { made[0].currentTime += 0.1; run(); }
  } finally { globalThis.setInterval = real; }
  const src = (await import('node:fs')).readFileSync(new URL('../../site/js/audio/music.js', import.meta.url), 'utf8'); const bpm = Number(src.match(/harlem:[\s\S]*?bpm:\s*(\d+)/)[1]), step = 60 / bpm / 4, first = Math.min(...at);
  const off = at.map((t) => { const x = (t - 1.08) / step; return Math.abs(x - Math.round(x)); }); assert.ok(at.length > 10); assert.ok(first > 1); assert.ok(off.some((x) => x > 0.15), 'every note is on the straight grid');
});
test('stockings are drawn as whole feet, not crossed over', () => {
  const svg = renderFigure({ avatar: defaultAvatar(), look: [{ id: 'b-stockings', cw: content.ITEMS_BY_ID['b-stockings'].colorways[0].id }], pose: 'standing', uid: 't' }).svg;
  const legs = [...svg.matchAll(/<path[^>]*\bd="([^"]+)"[^>]*opacity="0\.45"|<path[^>]*opacity="0\.45"[^>]*\bd="([^"]+)"/g)].map((m) => m[1] || m[2]); assert.equal(legs.length, 2, 'two stockings');
  for (const d of legs) {
    const pts = [...d.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]).filter((_, i) => i % 3 === 0); // the points on the line, without the curve handles
    const low = Math.max(...pts.map((p) => p[1]));
    const toes = pts.map((p, i) => [p, i]).filter(([p]) => p[1] > low - 1); const i = toes[0][1], j = toes.at(-1)[1], before = pts[i - 1], after = pts[j + 1]; assert.ok(before && after, d.slice(0, 80));
    assert.equal(Math.sign(pts[i][0] - pts[j][0]), Math.sign(before[0] - after[0]), 'the outline crosses itself');
  }
});
