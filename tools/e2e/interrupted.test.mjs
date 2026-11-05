// A show interrupted after Walk (tab closed or reloaded on the runway, before the judges): the walk is already
// saved, so the House offers its judges. Viewing them walks, scores and pays nothing again. Desktop Chromium.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, openPage, newProfile, startBrief, equip, threadBalance } from './helpers.mjs';
import { CONTENT, BRIEFS, STARTER } from '../../site/js/content/index.js';
import { searchLooks } from '../lib/search.mjs';
import { ITEMS_BY_ID } from '../../site/js/content/items.js';

const look = searchLooks(BRIEFS.HA, CONTENT, STARTER, { starts: 50, seed: 'e2e' }).find((l) => !l.look.some((e) => ITEMS_BY_ID[e.id].slot === 'head'));

async function readProfile(page) {
  return page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.startsWith('rtt1:profile:'));
    return JSON.parse(localStorage.getItem(k));
  });
}

test('a show interrupted on the runway offers its saved judges, and viewing them changes nothing', { timeout: 120000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const { page, problems } = await openPage(browser, `http://127.0.0.1:${srv.port}/`, 'desktop');
    await newProfile(page, 'Interrupt');
    await startBrief(page, 'HA');
    await page.click('#clear');
    await equip(page, look.look);
    await page.click('#walk');
    await page.waitForSelector('#skip-runway, #to-judges');
    // interrupted: the page reloads before the judges are opened
    const saved = await readProfile(page);
    const show = saved.shows.at(-1);
    assert.equal(show.attempts.length, 1, 'the walk was saved when Walk was pressed');
    const balance = saved.balance;
    await page.reload();
    await page.click('#play');
    await page.click('.tile');
    await page.waitForSelector('#continue-show');
    assert.match(await page.locator('main .card').first().textContent(), new RegExp(`Your last walk \\(walk 1\\) scored ${show.attempts[0].result.total}\\.`));
    await page.click('#see-last-judges');
    await page.waitForSelector('#scoreboard');
    assert.equal(Number((await page.locator('main h2').first().textContent()).match(/total (\d+)/)[1]), show.attempts[0].result.total);
    assert.equal(await page.locator('.judges .judge').count(), 4);
    assert.equal(await page.locator('#since-last').count(), 0, 'first walk: nothing to compare');
    const after = await readProfile(page);
    assert.equal(after.shows.at(-1).attempts.length, 1, 'no new attempt');
    assert.equal(after.balance, balance, 'nothing paid again');
    assert.equal(await threadBalance(page), balance);
    // Restyle from there works as before
    await page.click('#restyle');
    await page.waitForSelector('#items');
    assert.match(await page.locator('main').textContent(), /Last walk: /);
    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
    await srv.close();
  }
});
