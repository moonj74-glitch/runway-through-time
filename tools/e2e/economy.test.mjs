// Economy in the real game: rewards across shows, fixed-order purchases, unlocks in the next show's wardrobe,
// no double payment from double taps, Archive card reading, and the ten-look Lookbook with overwrite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, openPage, newProfile, startBrief, equip, walkAndJudge, threadBalance } from './helpers.mjs';
import { CONTENT, BRIEFS, BRIEF_ORDER, STARTER, PURCHASE_ORDER, CARD_ORDER, themeInBeta } from '../../site/js/content/index.js';
import { searchLooks } from '../lib/search.mjs';
import { ITEMS_BY_ID } from '../../site/js/content/items.js';
import { ledgerProblems } from '../../site/js/core/game.js';

const HA = searchLooks(BRIEFS.HA, CONTENT, STARTER.filter((i) => themeInBeta(ITEMS_BY_ID[i].theme) || ITEMS_BY_ID[i].theme === 'harlem'), { starts: 40, seed: 'econ' }).filter((l) => !l.look.some((e) => ITEMS_BY_ID[e.id].slot === 'head'))[0].look;
const readProfile = (page) => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('rtt1:profile:')))));

test('earn, unlock in fixed order, see the unlock in the next show, read a card, fill and overwrite the Lookbook', { timeout: 240000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const { page, problems } = await openPage(browser, `http://127.0.0.1:${srv.port}/`, 'desktop');
    await newProfile(page, 'Spender');
    // three Harlem shows; a double-tap on Walk creates one attempt only
    for (let i = 0; i < 3; i++) {
      await startBrief(page, 'HA');
      await equip(page, HA);
      await page.dblclick('#walk');
      await page.waitForSelector('#to-judges');
      await page.click('#to-judges');
      await page.waitForSelector('#rewards');
      const p = await readProfile(page);
      assert.equal(p.shows.at(-1).attempts.length, 1, 'double tap made one attempt');
      if (i === 0) {
        // an earlier toast ("Avatar saved.") must not stand in for this save's own message
        await page.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
        // a quick second tap while the look is being written saves it once, and never flashes
        // "Not saved yet" (every toast shown is recorded, not only the last one)
        await page.evaluate(() => {
          window.__toasts = [];
          new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.classList && n.classList.contains('toast')) window.__toasts.push(n.textContent); }))).observe(document.body, { childList: true });
        });
        await page.dblclick('#save-look');
        await page.waitForSelector('.toast:has-text("Saved to your Lookbook.")');
        await page.waitForFunction(() => !document.querySelector('#save-look').disabled);
        assert.equal((await readProfile(page)).lookbook.length, 1, 'double tap saved one look');
        assert.deepEqual(await page.evaluate(() => window.__toasts), ['Saved to your Lookbook.']);
        assert.equal(await page.locator('#banner-slot .banner[role=alert]').count(), 0, 'nothing pending');
        await page.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
        for (let k = 1; k < 10; k++) {
          await page.click('#save-look');
          await page.waitForSelector('.toast:has-text("Saved to your Lookbook.")');
          await page.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
        }
        assert.equal((await readProfile(page)).lookbook.length, 10);
        await page.click('#save-look');
        await page.waitForSelector('.dialog h2:has-text("Lookbook is full")');
        await page.click('.dialog .stack button >> nth=2');
        await page.waitForSelector('.toast:has-text("Replaced")');
        assert.equal((await readProfile(page)).lookbook.length, 10);
      }
      await page.click('#new-brief');
      await page.waitForSelector('#brief-HA');
    }
    const before = await threadBalance(page);
    assert.ok(before >= 40, `earned ${before}`);
    // shop: only the next piece in order can be bought; double-confirm makes one purchase
    await page.click('#nav-shop');
    const first = PURCHASE_ORDER.harlem[0];
    const second = PURCHASE_ORDER.harlem[1];
    assert.equal(await page.locator(`#buy-${second}`).count(), 0, 'the second piece waits for the first');
    await page.click(`#buy-${first}`);
    await page.locator('.dialog .actions .btn:last-child').dblclick();
    await page.waitForSelector('.toast');
    await page.waitForSelector(`#shop-${first} .badge.candidate`);
    const after = await readProfile(page);
    assert.equal(after.purchases.length, 1);
    assert.equal(after.balance, before - 20);
    assert.deepEqual(ledgerProblems(after), []);
    assert.ok(await page.locator(`#buy-${second}`).count(), 'the next piece is now for sale');
    // the unlock is in the next show's wardrobe
    await page.click('.topbar button');
    await startBrief(page, 'HA');
    await page.click('#tab-dress');
    assert.equal(await page.locator(`#item-${first}`).count(), 1);
    await page.click('.topbar button'); // back to the House
    // Archive: the Van Der Zee card was unlocked by the first show; reading it fills the Archive only
    await page.click('#nav-archive');
    // cards of held themes (Lagos in the beta) are not counted until a player has one (D33)
    const briefOf = (c) => BRIEF_ORDER.map((b) => BRIEFS[b]).find((b) => b.card === c);
    const shownCards = CARD_ORDER.filter((c) => !briefOf(c) || themeInBeta(briefOf(c).theme)).length;
    assert.match(await page.locator('main').textContent(), new RegExp(`0 of ${shownCards} cards read`));
    await page.click('#read-card-vanderzee');
    await page.waitForSelector('.dialog h2:has-text("Van Der Zee")');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    await page.click('.topbar button');
    await page.click('#nav-archive');
    // the read is saved in the background; the open Archive updates when it lands, without leaving it
    await page.waitForFunction((n) => document.querySelector('main').textContent.includes(`1 of ${n} cards read`), shownCards, { timeout: 5000 });
    const end = await readProfile(page);
    assert.equal(end.balance, before - 20, 'reading cards never changes thread');
    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
    await srv.close();
  }
});
