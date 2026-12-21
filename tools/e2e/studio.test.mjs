// Design Studio: free styling with no judges. Nothing is scored, paid or saved; a photo keeps a look.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium, startServer, openPage, newProfile, equip, OUT } from './helpers.mjs';
import { CONTENT, BRIEFS, STARTER, ITEMS_BY_ID, BETA_THEMES, themeInBeta } from '../../site/js/content/index.js';
import { searchLooks } from '../lib/search.mjs';

const look = searchLooks(BRIEFS.HA, CONTENT, STARTER.filter((i) => themeInBeta(ITEMS_BY_ID[i].theme)), { starts: 30, seed: 'e2e' })[0].look;
const profileText = (page) => page.evaluate(() => localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('rtt1:profile:'))));

for (const device of ['desktop', 'iphone']) {
  test(`the Design Studio styles, changes stage and takes a photo without touching the save (${device})`, { timeout: 180000 }, async () => {
    const srv = await startServer();
    const browser = await chromium.launch();
    try {
      const { page, problems } = await openPage(browser, `http://127.0.0.1:${srv.port}/`, device);
      await newProfile(page, 'Studio');
      const before = await profileText(page);
      await page.click('#nav-studio');
      await page.waitForSelector('#studio-note');
      assert.ok(await page.locator('#studio-photo').isDisabled(), 'nothing on yet, so no photo');
      await equip(page, look);
      assert.match(await page.locator('#outfit-desc').textContent(), /^Wearing: /);
      // one stage per theme in the beta; held themes (Lagos, D33) offer none
      assert.equal(await page.locator('#studio-stages button').count(), BETA_THEMES.length);
      assert.equal(await page.locator('#stage-lagos').count(), themeInBeta('lagos') ? 1 : 0);
      await page.click('#stage-newyork');
      assert.equal(await page.getAttribute('#stage-newyork', 'aria-pressed'), 'true');
      assert.equal(await page.locator('#look-preview .stage-bg svg').count(), 1);
      await page.click('#undo');
      assert.equal(await page.getAttribute('#stage-newyork', 'aria-pressed'), 'true', 'a stage change is not an undo step');
      await equip(page, look);
      // no judges, no checklist, no walk
      assert.equal(await page.locator('#walk, #brief-checklist, #timer').count(), 0);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'no sideways scroll');
      // Alterations Room: change the dress's hem and sleeves; Undo steps back; the photo uses the altered look
      await page.click('#clear');
      await equip(page, [{ id: 'h-dress-beaded-silver' }]);
      const dress = '#alt-h-dress-beaded-silver';
      assert.equal(await page.getAttribute(`${dress}-length-knee`, 'aria-pressed'), 'true', 'its own hem is selected');
      const plain = await page.locator('#look-preview .pop svg').innerHTML();
      await page.click(`${dress}-length-floor`);
      await page.click(`${dress}-sleeve-long`);
      assert.equal(await page.getAttribute(`${dress}-length-floor`, 'aria-pressed'), 'true');
      assert.match(await page.locator('#outfit-desc').textContent(), /floor hem, long sleeves/);
      assert.notEqual(await page.locator('#look-preview .pop svg').innerHTML(), plain, 'the figure is redrawn');
      await page.click('#undo');
      assert.equal(await page.getAttribute(`${dress}-sleeve-none`, 'aria-pressed'), 'true', 'undo takes back the sleeves');
      assert.equal(await page.getAttribute(`${dress}-length-floor`, 'aria-pressed'), 'true');
      // prints: the dress's own beading shows as Original; a print is described and drawn
      assert.equal(await page.locator(`${dress}-texture-beads`).textContent(), 'Original');
      await page.click(`${dress}-texture-stripes`);
      assert.match(await page.locator('#outfit-desc').textContent(), /floor hem, stripe print/);
      await page.screenshot({ path: join(OUT, `studio-${device}.png`), fullPage: false });
      await page.click('#studio-photo');
      await page.waitForSelector('#png-preview');
      await page.waitForFunction(() => document.querySelector('#png-preview').naturalWidth === 1080);
      const dl = page.waitForEvent('download');
      await page.click('.dialog button:has-text("Download")');
      assert.equal((await dl).suggestedFilename(), 'runway-through-time-studio-look.png');
      await page.keyboard.press('Escape');
      // the look survives leaving and coming back in this visit, and the save never changed
      await page.click('.topbar button');
      await page.click('#nav-studio');
      await page.waitForSelector('#studio-note');
      assert.match(await page.locator('#outfit-desc').textContent(), /^Wearing: /);
      assert.equal(await profileText(page), before);
      assert.deepEqual(problems, []);
    } finally {
      await browser.close();
      await srv.close();
    }
  });
}
