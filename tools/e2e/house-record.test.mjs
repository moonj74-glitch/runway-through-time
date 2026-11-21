// New-player guidance, How to play, the House record screen, and messages that never block a tap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, openPage, newProfile, equip } from './helpers.mjs';
import { CONTENT, BRIEFS, STARTER } from '../../site/js/content/index.js';
import { searchLooks } from '../lib/search.mjs';
import { ITEMS_BY_ID } from '../../site/js/content/items.js';

const best = searchLooks(BRIEFS.HA, CONTENT, STARTER, { starts: 30, seed: 'e2e' }).filter((l) => !l.look.some((e) => ITEMS_BY_ID[e.id].slot === 'head'))[0];

test('a new player is welcomed and shown how a show works; the House record counts what they did', { timeout: 180000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const { page, problems } = await openPage(browser, `http://127.0.0.1:${srv.port}/`, 'iphone');
    await newProfile(page, 'Newcomer');
    assert.match(await page.locator('main h2').first().textContent(), /^Welcome to the House, Newcomer$/);
    // the "Avatar saved." message is still showing; a tap goes straight through it
    assert.equal(await page.locator('.toast').count(), 1);
    await page.click('#how-to-play-first', { timeout: 1000 });
    await page.waitForSelector('.dialog h2:has-text("How a show works")');
    assert.equal(await page.locator('.dialog ol.howto li').count(), 6);
    assert.match(await page.locator('.dialog').textContent(), /They judge the look, never you\./);
    await page.keyboard.press('Escape');
    // nothing walked yet
    await page.click('#nav-record');
    await page.waitForSelector('#record-honors');
    assert.match(await page.locator('#record-stats').textContent(), /0shows walked/);
    assert.equal(await page.locator('#record-career h3').textContent(), 'Career: Intern');
    assert.equal(await page.locator('#record-honors .honor.got').count(), 0);
    await page.click('.topbar button');
    // walk a perfect look, then the record and the House change
    await page.click('#brief-HA'); await page.click('#start-styling'); await page.waitForSelector('#items');
    await equip(page, best.look);
    await page.click('#walk'); await page.waitForSelector('#to-judges'); await page.click('#to-judges'); await page.waitForSelector('#rewards');
    await page.click('#new-brief'); await page.waitForSelector('#brief-HA');
    assert.match(await page.locator('main h2').first().textContent(), /^Welcome back, Newcomer$/);
    assert.equal(await page.locator('#new-player').count(), 0, 'the new-player card is gone once a show is walked');
    assert.equal(await page.locator('#career-title').textContent(), 'Assistant Stylist');
    // today's brief opens that brief
    const today = await page.locator('#daily strong').textContent();
    await page.click('#daily-brief');
    await page.waitForSelector('#start-styling');
    assert.match(await page.locator('main').textContent(), new RegExp(today));
    await page.click('.topbar button'); await page.waitForSelector('#nav-record');
    const balance = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('rtt1:profile:')))).balance);
    await page.click('#nav-record');
    await page.waitForSelector('#record-honors');
    assert.match(await page.locator('#record-stats').textContent(), /1shows walked/);
    assert.equal(await page.locator('#record-career h3').textContent(), 'Career: Assistant Stylist');
    assert.match(await page.locator('#record-best').textContent(), new RegExp(`Harlem portrait sitting${best.result.total}`));
    const got = await page.locator('#record-honors .honor.got strong').allTextContents();
    assert.ok(got.includes('First walk'));
    if (best.result.total === 100) assert.ok(got.includes('A perfect 100'));
    // honors never pay
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('rtt1:profile:')))).balance);
    assert.equal(after, balance);
    await page.click('.topbar button');
    await page.click('#nav-how'); await page.waitForSelector('.dialog h2:has-text("How a show works")');
    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
    await srv.close();
  }
});
