// Accessibility and layout in Chromium: keyboard-only show, touch taps (iPhone 13 emulation), accessible names,
// no horizontal scrolling at phone, tablet and desktop sizes, 16px inputs, reduced motion lineup, text size.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, openPage, newProfile, startBrief, equip, walkAndJudge, OUT } from './helpers.mjs';
import { CONTENT, BRIEFS, STARTER } from '../../site/js/content/index.js';
import { searchLooks } from '../lib/search.mjs';
import { ITEMS_BY_ID } from '../../site/js/content/items.js';

const HB = searchLooks(BRIEFS.HB, CONTENT, STARTER, { starts: 40, seed: 'a11y' }).filter((l) => !l.look.some((e) => ITEMS_BY_ID[e.id].slot === 'head'))[0].look;

async function tabTo(page, id, max = 250) {
  for (let i = 0; i < max; i++) {
    if (await page.evaluate((x) => document.activeElement && document.activeElement.id === x, id)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`could not reach #${id} by keyboard`);
}

async function unnamedControls(page) {
  return page.evaluate(() => [...document.querySelectorAll('button, a[href], input, textarea, [role="button"]')]
    .filter((el) => el.offsetParent !== null)
    .filter((el) => {
      const label = el.getAttribute('aria-label') || el.textContent.trim() || (el.labels && el.labels[0] && el.labels[0].textContent.trim()) || el.getAttribute('title');
      return !label;
    }).map((el) => el.outerHTML.slice(0, 80)));
}

async function overflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

test('a whole show by keyboard only', { timeout: 180000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const { page, problems } = await openPage(browser, `http://127.0.0.1:${srv.port}/`, 'desktop');
    await tabTo(page, 'play'); await page.keyboard.press('Enter');
    await page.waitForSelector('#new-profile');
    await tabTo(page, 'new-profile'); await page.keyboard.press('Enter');
    await page.waitForSelector('#nick');
    await page.focus('#nick');
    await page.keyboard.type('Keys');
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#save-avatar');
    await tabTo(page, 'save-avatar'); await page.keyboard.press('Enter');
    await page.waitForSelector('#brief-HB');
    await tabTo(page, 'brief-HB'); await page.keyboard.press('Enter');
    await tabTo(page, 'start-styling'); await page.keyboard.press('Enter');
    await page.waitForSelector('#items');
    for (const e of HB) {
      const slot = ITEMS_BY_ID[e.id].slot;
      await tabTo(page, `tab-${slot}`); await page.keyboard.press('Enter');
      await tabTo(page, `item-${e.id}`); await page.keyboard.press('Space');
      if (e.cw && e.cw !== ITEMS_BY_ID[e.id].colorways[0].id) { await tabTo(page, `cw-${e.id}-${e.cw}`); await page.keyboard.press('Enter'); }
    }
    assert.match(await page.locator('#validity').textContent(), /Ready/);
    await tabTo(page, 'walk'); await page.keyboard.press('Enter');
    await page.waitForSelector('#to-judges');
    await tabTo(page, 'to-judges'); await page.keyboard.press('Enter');
    await page.waitForSelector('#scoreboard');
    const h2 = await page.locator('main h2').first().textContent();
    assert.match(h2, /total \d+/);
    // dialogs trap focus and close with Escape
    await tabTo(page, 'photo'); await page.keyboard.press('Enter');
    await page.waitForSelector('#png-preview');
    for (let i = 0; i < 8; i++) await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => document.querySelector('.dialog').contains(document.activeElement)), 'focus stays in the dialog');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.overlay').count(), 0);
    assert.deepEqual(await unnamedControls(page), []);
    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
    await srv.close();
  }
});

test('touch taps on iPhone 13 emulation; layouts at phone, tablet and desktop sizes have no sideways scroll', { timeout: 240000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const base = `http://127.0.0.1:${srv.port}/`;
    for (const device of ['iphone', 'ipad', 'desktop']) {
      const { page, problems } = await openPage(browser, base, device);
      const touch = device !== 'desktop';
      const press = (sel) => (touch ? page.locator(sel).first().tap() : page.click(sel));
      const screens = [];
      const shot = async (name) => {
        screens.push([name, await overflow(page)]);
        await page.screenshot({ path: `${OUT}/layout-${device}-${name}.png` });
      };
      await shot('title');
      await press('#play');
      await press('#new-profile');
      await page.fill('#nick', 'Taps');
      const fontSize = await page.locator('#nick').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      assert.ok(fontSize >= 16, `text input is ${fontSize}px`);
      await press('.dialog .actions .btn:last-child');
      await page.waitForSelector('#save-avatar');
      await shot('avatar');
      await press('#save-avatar');
      await page.waitForSelector('#brief-HB');
      await shot('house');
      await press('#brief-HB');
      await shot('brief');
      await press('#start-styling');
      await page.waitForSelector('#items');
      for (const e of HB) {
        await press(`#tab-${ITEMS_BY_ID[e.id].slot}`);
        await press(`#item-${e.id}`);
        if (e.cw && e.cw !== ITEMS_BY_ID[e.id].colorways[0].id) await press(`#cw-${e.id}-${e.cw}`);
      }
      await shot('styling');
      await press('#walk');
      await page.waitForSelector('#to-judges');
      await page.waitForTimeout(1200);
      await shot('runway');
      await press('#to-judges');
      await page.waitForSelector('#scoreboard');
      await shot('results');
      await press('#restyle');
      await page.waitForSelector('#items');
      await shot('restyle');
      await press('.topbar button');
      for (const nav of ['shop', 'studio', 'lookbook', 'record', 'archive', 'settings', 'research']) {
        await press(`#nav-${nav}`);
        await shot(nav);
        await press('.topbar button');
      }
      for (const [name, over] of screens) assert.ok(over <= 1, `${device} ${name} scrolls sideways by ${over}px`);
      assert.deepEqual(await unnamedControls(page), []);
      assert.deepEqual(problems, []);
      await page.context().close();
    }
  } finally {
    await browser.close();
    await srv.close();
  }
});

test('reduced motion shows a still lineup; text size and safe-area padding apply', { timeout: 120000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const { page, problems } = await openPage(browser, `http://127.0.0.1:${srv.port}/`, 'iphone', { reducedMotion: 'reduce' });
    await newProfile(page, 'Still');
    await startBrief(page, 'HB');
    await equip(page, HB);
    await page.click('#walk');
    await page.waitForSelector('.lineup');
    assert.equal(await page.locator('.lineup figure').count(), 4);
    await page.click('#to-judges');
    await page.waitForSelector('#scoreboard');
    await page.click('#new-brief');
    await page.click('#nav-settings');
    await page.click('#set-textSize-larger');
    await page.waitForFunction(() => document.documentElement.dataset.text === 'larger');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.text), 'larger');
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), '20px');
    const pad = await page.evaluate(() => getComputedStyle(document.querySelector('.topbar')).paddingTop);
    assert.ok(parseFloat(pad) >= 8);
    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
    await srv.close();
  }
});

test('the timer pauses while a panel is open and while the game is in the background; audio starts on a tap', { timeout: 60000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const { page, problems } = await openPage(browser, `http://127.0.0.1:${srv.port}/`, 'desktop');
    await newProfile(page, 'Timer');
    await startBrief(page, 'HA');
    await page.waitForTimeout(2200);
    const t0 = await page.locator('#timer').textContent();
    assert.notEqual(t0, '3:00', 'the timer runs while styling');
    await page.click('#tab-outer');
    await page.click('#info-h-coat-fur');
    await page.waitForSelector('.dialog');
    const t1 = await page.locator('#timer').textContent();
    await page.waitForTimeout(2300);
    assert.equal(await page.locator('#timer').textContent(), t1, 'paused while the panel is open');
    await page.keyboard.press('Escape');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    const t2 = await page.locator('#timer').textContent();
    await page.waitForTimeout(2300);
    assert.equal(await page.locator('#timer').textContent(), t2, 'paused in the background');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); });
    // resuming is asynchronous and Settings shows the state when it opens, so reopen it until it reads running
    let audio = '';
    for (let i = 0; i < 10 && audio !== 'Audio: running'; i++) {
      if (i) await page.waitForTimeout(500);
      await page.click('.topbar button');
      await page.click('#nav-settings');
      audio = (await page.locator('main').textContent()).match(/Audio: [a-z]+/)?.[0];
    }
    // Playwright's Windows WebKit build has no Web Audio; the game then says so instead of failing
    const hasAudio = await page.evaluate(() => !!(globalThis.AudioContext || globalThis.webkitAudioContext));
    assert.equal(audio, hasAudio ? 'Audio: running' : 'Audio: none');
    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
    await srv.close();
  }
});

test('the game refuses to be framed by another site', { timeout: 60000 }, async () => {
  const srv = await startServer();
  const { createServer } = await import('node:http');
  const other = createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(`<iframe id="f" src="http://127.0.0.1:${srv.port}/"></iframe>`); });
  await new Promise((r) => other.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(`http://localhost:${other.address().port}/`);
    await page.waitForTimeout(1500);
    const frame = page.frames().find((f) => f !== page.mainFrame());
    const framed = frame ? await frame.evaluate(() => !!document.querySelector('#play')).catch(() => false) : false;
    assert.equal(framed, false);
  } finally {
    await browser.close();
    await srv.close();
    other.close();
  }
});
