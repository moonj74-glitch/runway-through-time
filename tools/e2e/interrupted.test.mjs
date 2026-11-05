// Interrupted and repeated shows in the real game: a reload during the runway walk, a reload on the
// results, a tab closed mid-walk, walking the same look again, and a new brief started while a show
// is open. Each keeps one attempt per distinct look, pays once, and continues where the player left off.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, openPage, newProfile, startBrief, equip } from './helpers.mjs';
import { CONTENT, BRIEFS, STARTER } from '../../site/js/content/index.js';
import { ledgerProblems, showLifecycleValid, entitlement } from '../../site/js/core/game.js';
import { searchLooks } from '../lib/search.mjs';
import { ITEMS_BY_ID } from '../../site/js/content/items.js';

const found = searchLooks(BRIEFS.HA, CONTENT, STARTER, { starts: 50, seed: 'e2e' }).filter((l) => !l.look.some((e) => ITEMS_BY_ID[e.id].slot === 'head'));
const weak = found.find((l) => l.result.total < 85) || found.at(-1);
const best = found[0];
const readProfile = (page) => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('rtt1:profile:')))));
const balance = async (page) => (await readProfile(page)).balance;

async function reopen(page) {
  await page.waitForSelector('#play');
  await page.click('#play');
  await page.click('.tile');
  await page.waitForSelector('#brief-HA');
}

test('interrupted and repeated shows keep one attempt per look, pay once, and continue', { timeout: 240000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const base = `http://127.0.0.1:${srv.port}/`;
    const { context, page, problems } = await openPage(browser, base, 'desktop');
    await newProfile(page, 'Paused');
    await startBrief(page, 'HA');
    await equip(page, weak.look);

    // 1. reload while the models are still walking: the result was saved when Walk was pressed
    await page.click('#walk');
    await page.waitForSelector('#runway');
    const p1 = await readProfile(page);
    const show = p1.shows.at(-1);
    assert.equal(show.attempts.length, 1);
    assert.equal(show.rewardPaid, entitlement(show.attempts[0].placement, show.attempts[0].result.total));
    await page.reload();
    await reopen(page);
    assert.deepEqual((await readProfile(page)).shows, p1.shows, 'nothing changed by the reload');
    assert.equal(await balance(page), p1.balance, 'paid once');
    // the House offers the judges of the interrupted walk, then the open show
    await page.click('#see-last-judging');
    await page.waitForSelector('#scoreboard');
    assert.match(await page.locator('main h2').first().textContent(), new RegExp(`total ${weak.result.total}`));
    for (const j of ['odette', 'jun', 'nana', 'marcus']) assert.ok((await page.locator(`#judge-${j} p`).first().textContent()).length > 10);
    assert.doesNotMatch(await page.locator('#rewards').textContent(), /\+\d+ thread for this show/, 'no payment is announced again');
    assert.equal(await balance(page), p1.balance);
    await page.click('#new-brief'); // back to the House; the show stays open
    await page.waitForSelector('#continue-show');
    // continuing restyles from the last walk
    await page.click('#continue-show');
    await page.waitForSelector('#items');
    assert.match(await page.locator('main').textContent(), new RegExp(`Last walk: ${weak.result.total}`));

    // 2. walking the same look again is the same attempt: no new attempt, no payment
    await page.click('#walk');
    await page.waitForSelector('#to-judges');
    await page.click('#to-judges');
    await page.waitForSelector('#rewards');
    assert.match(await page.locator('#rewards').textContent(), /same look/);
    assert.equal((await readProfile(page)).shows.at(-1).attempts.length, 1);
    assert.equal(await balance(page), p1.balance);

    // 3. reload on the results screen
    await page.reload();
    await reopen(page);
    assert.equal((await readProfile(page)).shows.at(-1).attempts.length, 1);
    assert.equal(await balance(page), p1.balance);

    // 4. close the tab during the walk of a restyled look, then come back in a new tab
    await page.click('#continue-show');
    await page.waitForSelector('#items');
    await page.click('#clear');
    await equip(page, best.look);
    await page.click('#walk');
    await page.waitForSelector('#runway');
    await page.close();
    const page2 = await context.newPage();
    page2.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
    page2.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`); });
    await page2.goto(base);
    await reopen(page2);
    const p2 = await readProfile(page2);
    const s2 = p2.shows.at(-1);
    assert.equal(s2.attempts.length, 2, 'the restyled walk was kept');
    assert.equal(s2.attempts[1].result.total, best.result.total);
    const ent = Math.max(...s2.attempts.map((a) => entitlement(a.placement, a.result.total)));
    assert.equal(s2.rewardPaid, ent, 'the show pays its best result, once');
    const surpriseThread = (sh) => (sh.surprise && !sh.surprise.held ? sh.surprise.thread || 0 : 0);
    assert.equal(p2.balance, p1.balance + (ent - show.rewardPaid) + (surpriseThread(s2) - surpriseThread(show)), 'only the improvement is paid');
    assert.deepEqual(ledgerProblems(p2), []);

    // 5. starting another brief while a show is open closes it and keeps its best result
    await startBrief(page2, 'HB');
    const p3 = await readProfile(page2);
    assert.equal(p3.shows.at(-2).status, 'closed');
    assert.equal(p3.shows.at(-2).closedReason, 'new-show');
    assert.equal(p3.shows.at(-1).status, 'open');
    assert.ok(showLifecycleValid(p3.shows));
    await page2.click('.topbar button');
    await page2.waitForSelector('#brief-HA');
    assert.match(await page2.locator('#brief-HA').textContent(), new RegExp(`Best: ${best.result.total}`));
    // the closed show's attempts and rewards are untouched
    assert.deepEqual(p3.shows.at(-2).attempts, s2.attempts);
    assert.equal(p3.balance, p2.balance);

    // 6. the same brief again is a fresh show: new rivals' seat, its own attempt and rewards
    await startBrief(page2, 'HA');
    await equip(page2, best.look);
    await page2.click('#walk');
    await page2.waitForSelector('#to-judges');
    const p4 = await readProfile(page2);
    const fresh = p4.shows.at(-1);
    assert.notEqual(fresh.showId, s2.showId);
    assert.equal(fresh.attempts.length, 1);
    assert.equal(p4.shows.filter((s) => s.status === 'open').length, 1);
    assert.deepEqual(ledgerProblems(p4), []);
    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
    await srv.close();
  }
});
