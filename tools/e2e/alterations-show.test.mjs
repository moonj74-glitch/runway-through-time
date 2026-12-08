// Alterations in a show: a new sleeve or print is a new walk with the same score and no extra thread, and the
// Lookbook keeps it. Saves move to format 2 and still validate.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, openPage, newProfile, startBrief, equip, walkAndJudge, threadBalance, OUT } from './helpers.mjs';
import { CONTENT, BRIEFS, STARTER } from '../../site/js/content/index.js';
import { validateProfile } from '../../site/js/save/validate.js';
import { searchLooks } from '../lib/search.mjs';

const look = searchLooks(BRIEFS.HA, CONTENT, STARTER, { starts: 30, seed: 'e2e' })[0].look;
const readProfile = (page) => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('rtt1:profile:')))));

test('alterations walk in a show, score the same, pay nothing more and reach the Lookbook', { timeout: 180000 }, async () => {
  assert.ok(look.some((e) => e.id === 'b-shirt-white'), 'the test look wears the white shirt');
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const { page, problems } = await openPage(browser, `http://127.0.0.1:${srv.port}/`, 'desktop');
    await newProfile(page, 'Hems');
    await startBrief(page, 'HA');
    await equip(page, look);
    const shirt = '#alt-b-shirt-white';
    assert.equal(await page.getAttribute(`${shirt}-sleeve-long`, 'aria-pressed'), 'true', 'its own sleeves are selected');
    assert.match(await page.locator('#alter-note').textContent(), /not alterations/);
    const first = await walkAndJudge(page);
    const paid = await threadBalance(page);
    // Restyle: shorter sleeves and a stripe print, then walk again
    await page.click('#restyle');
    await page.waitForSelector('#walk');
    await page.click(`${shirt}-sleeve-short`);
    await page.click(`${shirt}-texture-stripes`);
    assert.match(await page.locator('#outfit-desc').textContent(), /short sleeves, stripe print/);
    await page.screenshot({ path: `${OUT}/alterations-show.png`, fullPage: false });
    assert.equal(await walkAndJudge(page), first, 'alterations never change the score');
    assert.doesNotMatch(await page.locator('#rewards').textContent(), /same look/, 'a new sleeve is a new walk');
    assert.equal(await threadBalance(page), paid, 'and pays nothing more');
    const p = await readProfile(page);
    assert.equal(p.formatVersion, 2);
    assert.deepEqual(p.shows[0].attempts[1].look.find((e) => e.id === 'b-shirt-white').alt, { sleeve: 'short', texture: 'stripes' });
    // the Lookbook keeps the altered look and names the change
    await page.click('#save-look');
    await page.waitForSelector('.toast');
    await page.click('#new-brief');
    await page.waitForSelector('#brief-HA');
    await page.click('#nav-lookbook');
    assert.match(await page.locator('.lb-alts').textContent(), /White dress shirt: short sleeves, stripe print/);
    const v = validateProfile(await readProfile(page));
    assert.ok(v.ok, v.error);
    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
    await srv.close();
  }
});
