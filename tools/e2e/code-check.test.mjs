// The code check of December 26, 2026, made to happen on the page. Made-up players only.
// Claude, Opus 5.6 (claude-opus-5-6)
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, openPage, newProfile, startBrief, equip } from './helpers.mjs';
import { CONTENT, BRIEFS, STARTER, ITEMS_BY_ID, ITEMS_LIST } from '../../site/js/content/index.js';
import { searchLooks } from '../lib/search.mjs';

const found = searchLooks(BRIEFS.HA, CONTENT, STARTER, { starts: 50, seed: 'e2e' }).filter((l) => !l.look.some((e) => ITEMS_BY_ID[e.id].slot === 'head'));
const LOOK = found[0].look;
// A walk where a held Lagos piece would be the best single change, if it were offered.
const OTHER = [{ id: 'h-stage-top', cw: 'silver' }, { id: 'h-tux-trousers', cw: 'charcoal' }, { id: 'n-pumps-embroidered', cw: 'dark-green-gold' }];
const app = (page, fn, arg) => page.evaluate(`(async () => { const m = await import('/js/ui/app.js'); return (${fn})(m, ${JSON.stringify(arg) ?? 'undefined'}); })()`);
const profiles = (page) => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('rtt1:profile:')).map((k) => JSON.parse(localStorage.getItem(k))));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const start = async (fn, make = true) => {
  const srv = await startServer(), browser = await chromium.launch();
  try {
    const { page, problems } = await openPage(browser, `http://127.0.0.1:${srv.port}/`, 'desktop'); page.setDefaultTimeout(8000);
    // The save checker can be made slow, or made to fail, as on a busy old phone.
    await page.evaluate(() => { const W = window.Worker; window.Worker = class { constructor(u, o) { this.w = new W(u, o); this.w.onmessage = (e) => setTimeout(() => this.onmessage && this.onmessage(e), window.__slow || 0); } postMessage(m) { if (window.__fail) { setTimeout(() => this.onerror && this.onerror({}), 10); return; } this.w.postMessage(m); } terminate() { this.w.terminate(); } }; });
    if (make) await newProfile(page, 'Checker');
    await fn(page); assert.deepEqual(problems, []);
  } finally { await browser.close(); await srv.close(); }
};
const slow = (page, ms) => page.evaluate((n) => { window.__slow = n; }, ms);
const set = (page, s) => app(page, async (m, x) => { const p = m.app.profile; await m.commit({ ...p, settings: { ...p.settings, ...x } }); m.applySettings(m.app.profile.settings); }, s);

test('a page the browser brings back from memory can still save', { timeout: 60000 }, () => start(async (page) => {
  await page.evaluate(() => { window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); }); await wait(600);
  await set(page, { music: 3 }); assert.equal((await profiles(page))[0].settings.music, 3);
}));
test('a healthy save that could not be checked is not called damaged, and opens on the next tap', { timeout: 60000 }, () => start(async (page) => {
  await page.click('#nav-switch'); await page.waitForSelector('#new-profile'); await page.waitForSelector('.tile'); await page.evaluate(() => { window.__fail = true; }); await app(page, (m) => m.go('profiles')); await page.waitForSelector('.tile'); const tile = await page.textContent('.tile'); assert.doesNotMatch(tile, /Damaged|recovery/i);
  await page.click('.tile'); await wait(300); assert.equal(await page.locator('.dialog', { hasText: 'damaged' }).count(), 0); await page.evaluate(() => { window.__fail = false; }); await page.waitForSelector('.tile'); await page.click('.tile'); await page.waitForSelector('#brief-HA');
}));
test('switching profile while a save is written keeps that save', { timeout: 60000 }, () => start(async (page) => {
  await slow(page, 700); await app(page, (m) => { const p = m.app.profile; m.commit({ ...p, settings: { ...p.settings, sfx: 2 } }); }); await page.click('#nav-switch'); await page.waitForSelector('#new-profile'); await page.waitForSelector('.tile'); assert.equal((await profiles(page))[0].settings.sfx, 2);
}));
test('a Restyle after the time ran out starts with a full timer', { timeout: 90000 }, () => start(async (page) => {
  await set(page, { timer: true, timerSeconds: 180 }); await startBrief(page, 'HA'); await equip(page, LOOK); await app(page, (m) => { m.app.session.timerLeft = 1; });
  await page.waitForSelector('#to-judges'); await page.click('#to-judges'); await page.waitForSelector('#scoreboard'); await page.locator('button', { hasText: 'Restyle' }).first().click(); await page.waitForSelector('#items'); await wait(1600); assert.equal(await page.isVisible('#items'), true); assert.match(await page.textContent('#timer'), /^(3:00|2:5\d)$/);
}));
test('leaving while a walk is being saved never ends on an empty page', { timeout: 60000 }, () => start(async (page) => {
  await startBrief(page, 'HA'); await equip(page, LOOK); await slow(page, 700); await page.click('#walk'); await page.click('.topbar button'); await page.waitForSelector('#nav-switch'); await wait(1600); assert.equal(await page.isVisible('#nav-switch'), true, 'still where the player went'); await slow(page, 0);
  await page.click('#continue-show'); await page.waitForSelector('#items'); assert.equal((await profiles(page))[0].shows[0].attempts.length, 1);
}));
test('leaving while a new show is being saved stays where the player went', { timeout: 60000 }, () => start(async (page) => {
  await page.click('#brief-HA'); await slow(page, 700); await page.click('#start-styling'); await page.click('.topbar button'); await page.waitForSelector('#nav-switch'); await wait(1500); assert.equal(await page.isVisible('#nav-switch'), true);
}));
test('tapping Create twice makes one profile', { timeout: 60000 }, () => start(async (page) => {
  await page.click('#play'); await page.click('#new-profile'); await page.fill('#nick', 'Twice'); await slow(page, 400); await page.dblclick('.dialog .actions .btn:last-child'); await page.waitForSelector('#save-avatar'); await wait(1500); assert.equal((await profiles(page)).length, 1);
}, false));
test('a restored save brings its settings with it at once', { timeout: 60000 }, () => start(async (page) => {
  await set(page, { textSize: 'larger', highContrast: true }); const text = await app(page, (m) => m.backupText(m.app.profile)); await set(page, { textSize: 'normal', highContrast: false });
  await page.evaluate(async (t) => { (await import('/js/ui/screens/profiles.js')).runImport(t); }, text); await page.locator('.dialog button', { hasText: 'Replace and restore' }).click(); await wait(900);
  assert.deepEqual(await page.evaluate(() => [document.documentElement.dataset.text, document.documentElement.classList.contains('high-contrast')]), ['larger', true]);
}));
test('Inés only names pieces the wardrobe offers', { timeout: 60000 }, () => start(async (page) => {
  const held = ITEMS_LIST.filter((i) => i.theme === 'lagos').map((i) => i.id); await startBrief(page, 'HA'); await equip(page, OTHER); await page.click('#walk'); await page.waitForSelector('#to-judges');
  const asked = await app(page, async (m, ids) => { const p = structuredClone(m.app.profile); const show = p.shows.at(-1); show.unlocked = [...show.attempts.at(-1).look.map((e) => e.id), ...ids]; for (const id of ids) p.owned[id] = { via: 'purchase' }; m.app.profile = p; m.go('results'); return document.getElementById('app').textContent; }, held);
  for (const id of held) assert.ok(!asked.toLowerCase().includes(ITEMS_BY_ID[id].name.toLowerCase()), ITEMS_BY_ID[id].name);
}));
test('a photo names the credit of every piece worn', { timeout: 60000 }, () => start(async (page) => {
  const look = []; for (const i of ITEMS_LIST) if (!look.some((e) => ITEMS_BY_ID[e.id].slot === i.slot) && i.slot !== 'dress') look.push({ id: i.id, cw: i.colorways[0].id }); assert.ok(look.length >= 9);
  const drawn = await page.evaluate(async (l) => { const out = []; const real = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, x, y) { out.push([t, x, y, x + this.measureText(t).width, this.canvas.height]); return real.call(this, t, x, y); }; const { lookPng } = await import('/js/ui/export.js'); const { defaultAvatar } = await import('/js/content/identity.js'); await lookPng({ look: l, avatar: defaultAvatar(), theme: 'harlem' }); return out; }, look);
  const words = drawn.map((d) => d[0]).join(' '); for (const e of look) assert.ok(words.includes(`${ITEMS_BY_ID[e.id].name}: ${ITEMS_BY_ID[e.id].credit}`), ITEMS_BY_ID[e.id].name); for (const [t, , y, right, high] of drawn) { assert.ok(right <= 1080, t); assert.ok(y <= high - 30, t); }
}));
test('Enter in a PIN box starts nothing a second time', { timeout: 60000 }, () => start(async (page) => {
  await app(page, (m) => m.go('settings')); const pin = page.locator('button', { hasText: /PIN/ }).first(); await pin.focus(); await page.keyboard.press('Enter'); await page.waitForSelector('#pin-input'); await wait(80); await page.keyboard.type('1234'); await page.keyboard.press('Enter'); await wait(400); assert.ok(await page.locator('.dialog').count() <= 1, 'one box at a time');
  await page.keyboard.type('1234'); await page.keyboard.press('Enter'); await wait(900); await app(page, (m) => m.go('settings')); await page.locator('button', { hasText: 'Change PIN' }).focus(); await page.keyboard.press('Enter'); await wait(120); await page.keyboard.type('1234'); await page.keyboard.press('Enter'); await wait(900); assert.equal(await page.locator('.dialog').count(), 1); assert.match(await page.textContent('.dialog'), /New PIN/i);
}));
test('the wardrobe keeps the keyboard on the piece, tab, color and hem in use', { timeout: 60000 }, () => start(async (page) => {
  await startBrief(page, 'HA'); await equip(page, LOOK); const on = () => page.evaluate(() => document.activeElement.id);
  for (const sel of ['[id^="tab-"]', '[id^="item-"]:not([disabled])', '[id^="alt-"]']) { const id = await page.locator(sel).last().getAttribute('id'); await page.focus('#' + id); await page.keyboard.press('Enter'); assert.equal(await on(), id); }
}));
