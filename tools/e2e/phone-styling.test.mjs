// Phone styling: the look bar keeps the outfit and Walk in reach while scrolling the wardrobe, and the
// player's runway name card never shows a missing line as text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, openPage, newProfile, equip } from './helpers.mjs';
import { CONTENT, BRIEFS, STARTER as ALL_STARTER, ITEMS_BY_ID, themeInBeta } from '../../site/js/content/index.js';

// These shows are Harlem ones: held themes (Lagos in the beta, D33) keep their pieces out of the wardrobe.
const STARTER = ALL_STARTER.filter((i) => themeInBeta(ITEMS_BY_ID[i].theme) || ITEMS_BY_ID[i].theme === 'harlem');
import { searchLooks } from '../lib/search.mjs';

const best = searchLooks(BRIEFS.HB, CONTENT, STARTER, { starts: 30, seed: 'e2e' })[0];

test('phone look bar and the player name card', { timeout: 180000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const { page, problems } = await openPage(browser, `http://127.0.0.1:${srv.port}/`, 'iphone');
    await newProfile(page, 'Barry');
    await page.click('#brief-HB'); await page.click('#start-styling'); await page.waitForSelector('#items');
    assert.ok(await page.locator('#look-bar').isHidden(), 'hidden while the big preview shows');
    await page.locator('#items').scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 400));
    await page.waitForFunction(() => !document.querySelector('#look-bar').hidden);
    assert.ok(await page.locator('#look-bar').isVisible());
    assert.ok(await page.locator('#walk-mini').isDisabled(), 'nothing on yet');
    assert.match(await page.locator('#brief-checklist').innerText(), /YOUR LOOK COVERS 0|your look covers 0/i);
    await equip(page, best.look);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForFunction(() => !document.querySelector('#look-bar').hidden);
    assert.match(await page.locator('.look-bar .mini-status').textContent(), /Ready to walk/);
    const ticked = await page.locator('#brief-checklist li.got').count();
    assert.ok(ticked >= BRIEFS.HB.k, `the best look covers at least ${BRIEFS.HB.k} elements (${ticked})`);
    assert.equal(await page.locator('.look-bar .mini-fig svg').count(), 1);
    // the bar never covers the wardrobe's last card: the page leaves room for it
    const covered = await page.evaluate(() => { const b = document.querySelector('#look-bar').getBoundingClientRect(); const items = [...document.querySelectorAll('#items .item')]; const last = items.at(-1).getBoundingClientRect(); return last.bottom > b.top + 1; });
    assert.equal(covered, false);
    // tapping the little figure brings the full preview back, and the bar steps aside
    await page.click('.look-bar .mini-fig');
    await page.waitForFunction(() => document.querySelector('#look-bar').hidden, null, { timeout: 5000 });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForFunction(() => !document.querySelector('#look-bar').hidden);
    await page.click('#walk-mini');
    await page.waitForSelector('#runway');
    await page.waitForFunction(() => /And now: Barry!/.test(document.querySelector('.name-card')?.textContent || ''), null, { timeout: 20000 });
    assert.doesNotMatch(await page.locator('.name-card').textContent(), /null|undefined/);
    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
    await srv.close();
  }
});

test('results show the rivals\' looks with their scores and where they beat the player', { timeout: 180000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const { page, problems } = await openPage(browser, `http://127.0.0.1:${srv.port}/`, 'iphone');
    await newProfile(page, 'Compare');
    await page.click('#brief-HB'); await page.click('#start-styling'); await page.waitForSelector('#items');
    await equip(page, best.look);
    await page.click('#walk'); await page.waitForSelector('#to-judges'); await page.click('#to-judges'); await page.waitForSelector('#rewards');
    const show = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('rtt1:profile:')))).shows.at(-1));
    await page.click('#rival-looks summary');
    assert.equal(await page.locator('#rival-looks .rival-look svg').count(), 3);
    const mine = show.attempts[0].result;
    for (let i = 0; i < 3; i++) {
      const text = await page.locator(`#rival-look-${i}`).innerText();
      const rv = show.rivals[i].result;
      assert.match(text, new RegExp(`Total ${rv.total}`));
      const beat = ['T', 'C', 'K', 'P'].filter((k) => mine[k] !== null && rv[k] !== null && rv[k] > mine[k]);
      if (beat.length) assert.match(text, /Beat you on/); else assert.match(text, /Did not beat you in any category/);
    }
    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
    await srv.close();
  }
});

test('avatar maker on a phone keeps the avatar in view and Save in reach', { timeout: 120000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const { page, problems } = await openPage(browser, `http://127.0.0.1:${srv.port}/`, 'iphone');
    await page.click('#play'); await page.click('#new-profile'); await page.fill('#nick', 'Avi'); await page.click('.dialog .actions .btn:last-child');
    await page.waitForSelector('#save-avatar');
    assert.ok(await page.locator('#avatar-bar').isHidden());
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForFunction(() => !document.querySelector('#avatar-bar').hidden);
    const before = await page.locator('#avatar-bar .mini-fig').innerHTML();
    await page.getByRole('button', { name: 'Wheelchair (rolls the runway)' }).or(page.locator('.switch:has-text("Wheelchair") button')).first().click();
    await page.waitForFunction((b) => document.querySelector('#avatar-bar .mini-fig').innerHTML !== b, before);
    await page.click('#save-avatar-mini');
    await page.waitForSelector('#brief-HA');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('rtt1:profile:')))).avatar.wheelchair);
    assert.equal(saved, true);
    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
    await srv.close();
  }
});

test('Try this: one tap opens Restyle with Inés\'s change made, and Undo returns to the walked look', { timeout: 180000 }, async () => {
  // a look Inés can improve with one change from the starter wardrobe
  const { suggest } = await import('../../site/js/core/suggest.js');
  const { groupPool, generateCandidate } = await import('../../site/js/core/rivals.js');
  const { mulberry32, fnv1a32 } = await import('../../site/js/core/hash.js');
  const { score } = await import('../../site/js/core/scorer.js');
  const stream = mulberry32(fnv1a32('try-it-now')), bySlot = groupPool([...STARTER], CONTENT);
  let weak = null;
  while (!weak) { const look = generateCandidate(stream, bySlot); if (look && score(look, BRIEFS.HA, CONTENT).ok && suggest(look, BRIEFS.HA, CONTENT, [...STARTER], () => true).best) weak = { look }; }
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const { page, problems } = await openPage(browser, `http://127.0.0.1:${srv.port}/`, 'iphone');
    await newProfile(page, 'Quick');
    await page.click('#brief-HA'); await page.click('#start-styling'); await page.waitForSelector('#items');
    await equip(page, weak.look);
    const walked = await page.locator('#outfit-desc').textContent();
    await page.click('#walk'); await page.waitForSelector('#to-judges'); await page.click('#to-judges'); await page.waitForSelector('#rewards');
    assert.equal(await page.locator('#try-it-now').count(), 1, 'a weak look has a suggestion to try');
    await page.click('#try-it-now');
    await page.waitForSelector('#items');
    const changed = await page.locator('#outfit-desc').textContent();
    assert.notEqual(changed, walked, 'the change is already made');
    assert.match(await page.locator('main').textContent(), /Last walk:/, 'it is a Restyle');
    await page.click('#undo');
    const pieces = (t) => t.replace(/^Wearing: /, '').replace(/\.$/, '').split(', ').sort();
    assert.deepEqual(pieces(await page.locator('#outfit-desc').textContent()), pieces(walked), 'Undo goes back to the walked look');
    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
    await srv.close();
  }
});
