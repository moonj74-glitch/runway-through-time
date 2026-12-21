// Full loop in the real game for every brief in the beta (Lagos is held, D33): brief -> style -> runway -> explained judges -> committed
// rewards -> Restyle -> save/reload -> Lookbook -> PNG. Desktop Chromium and iPhone 13 emulation in Chromium.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, startServer, openPage, newProfile, startBrief, equip, walkAndJudge, threadBalance, OUT } from './helpers.mjs';
import { CONTENT, BRIEFS, BRIEF_ORDER, STARTER, themeInBeta } from '../../site/js/content/index.js';
import { score } from '../../site/js/core/scorer.js';
import { entitlement } from '../../site/js/core/game.js';
import { validateProfile } from '../../site/js/save/validate.js';
import { searchLooks } from '../lib/search.mjs';
import { ITEMS_BY_ID } from '../../site/js/content/items.js';

// Held themes (Lagos in the beta) are off the House screen, and their pieces stay out of other themes' wardrobes.
const BETA_ORDER = BRIEF_ORDER.filter((id) => themeInBeta(BRIEFS[id].theme));
const offeredFor = (brief) => STARTER.filter((i) => themeInBeta(ITEMS_BY_ID[i].theme) || ITEMS_BY_ID[i].theme === brief.theme);
const looks = {};
for (const id of BETA_ORDER) {
  const found = searchLooks(BRIEFS[id], CONTENT, offeredFor(BRIEFS[id]), { starts: 50, seed: 'e2e' });
  const noHead = found.filter((l) => !l.look.some((e) => ITEMS_BY_ID[e.id].slot === 'head'));
  looks[id] = { best: noHead[0], weak: found.find((l) => l.result.total < 85) || found.at(-1) };
}

async function readProfile(page) {
  return page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.startsWith('rtt1:profile:'));
    return JSON.parse(localStorage.getItem(k));
  });
}

for (const device of ['desktop', 'iphone']) {
  test(`full loop through every beta brief (${device})`, { timeout: 240000 }, async () => {
    const srv = await startServer();
    const browser = await chromium.launch();
    try {
      const { page, problems } = await openPage(browser, `http://127.0.0.1:${srv.port}/`, device);
      await newProfile(page, device === 'iphone' ? 'Phone' : 'Desk');
      let expectedBalance = 0;
      for (const id of BETA_ORDER) {
        const b = BRIEFS[id];
        await startBrief(page, id);
        // first walk: a weaker look
        await page.click('#clear');
        await equip(page, looks[id].weak.look);
        const t1 = await walkAndJudge(page);
        assert.equal(t1, score(looks[id].weak.look, b, CONTENT).total, `${id} first total matches the scorer`);
        // the four judges and their lines are shown, with What worked and Try this
        for (const j of ['odette', 'jun', 'nana', 'marcus']) assert.ok((await page.locator(`#judge-${j} p`).first().textContent()).length > 10);
        assert.ok((await page.locator('#what-worked p').textContent()).length > 10);
        assert.ok((await page.locator('#try-this p').textContent()).length > 5);
        assert.equal(await page.locator('#since-last').count(), 0, 'nothing to compare on the first walk');
        const p1 = await readProfile(page);
        const show1 = p1.shows.at(-1);
        if (b.status === 'candidate') {
          assert.equal(show1.rewardPaid, entitlement(show1.attempts[0].placement, t1));
          expectedBalance += show1.rewardPaid + (show1.surprise && !show1.surprise.held ? show1.surprise.thread : 0);
          assert.match(await page.locator('#rewards').textContent(), /thread/);
        } else {
          assert.equal(show1.rewardPaid, 0);
          assert.match(await page.locator('#rewards').textContent(), /held/);
        }
        assert.equal(await threadBalance(page), expectedBalance);
        // Restyle: Inés keeps the outfit; restyle to the best look and walk again
        await page.click('#restyle');
        await page.waitForSelector('#items');
        assert.ok(await page.locator('#look-preview svg').count());
        await page.click('#clear');
        await page.click('#undo'); // multi-step undo brings the outfit back
        assert.notEqual(await page.locator('#outfit-desc').textContent(), 'Nothing on yet.');
        await page.click('#clear');
        await equip(page, looks[id].best.look);
        const t2 = await walkAndJudge(page);
        assert.equal(t2, looks[id].best.result.total, `${id} restyled total`);
        // the Restyle result says how it compares with the walk before
        const since = await page.locator('#since-last').textContent();
        assert.match(since, t2 === t1 ? /^Same total as your last walk/ : new RegExp(`^${t2 > t1 ? 'Up' : 'Down'} ${Math.abs(t2 - t1)} from your last walk \\(${t1} to ${t2}\\)`), since);
        const p2 = await readProfile(page);
        const show2 = p2.shows.at(-1);
        assert.equal(show2.attempts.length, 2);
        if (b.status === 'candidate') {
          const ent = Math.max(...show2.attempts.map((a) => entitlement(a.placement, a.result.total)));
          assert.equal(show2.rewardPaid, ent, 'rewardPaid equals the best entitlement');
          expectedBalance += show2.rewardPaid - show1.rewardPaid;
        }
        assert.equal(await threadBalance(page), expectedBalance);
        // walking the same look again is the same attempt (no payment, no new attempt)
        await page.click('#restyle');
        await page.waitForSelector('#walk');
        await page.click('#walk');
        await page.waitForSelector('#to-judges');
        await page.click('#to-judges');
        await page.waitForSelector('#rewards');
        assert.match(await page.locator('#rewards').textContent(), /same look/);
        assert.equal((await readProfile(page)).shows.at(-1).attempts.length, 2);
        // Lookbook and PNG
        await page.click('#save-look');
        await page.waitForSelector('.toast');
        await page.click('#photo');
        await page.waitForSelector('#png-preview');
        const size = await page.locator('#png-preview').evaluate((img) => new Promise((r) => (img.complete ? r([img.naturalWidth, img.naturalHeight]) : img.addEventListener('load', () => r([img.naturalWidth, img.naturalHeight])))));
        assert.deepEqual(size, [1080, 1440]);
        // the whole figure stands on the stage: the caption panel just below it is plain background
        const below = await page.locator('#png-preview').evaluate((img) => { const c = document.createElement('canvas'); c.width = 1080; c.height = 1440; const g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(300, 904, 480, 20).data; let off = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 251) + Math.abs(d[i + 1] - 247) + Math.abs(d[i + 2] - 241) > 12) off++; return off; });
        assert.equal(below, 0, `${id}: figure pixels spill into the caption panel`);
        if (id === 'HA') {
          const dl = page.waitForEvent('download');
          await page.click('.dialog .actions button:has-text("Download")');
          const d = await dl;
          const path = `${OUT}/${device}-${id}.png`;
          await d.saveAs(path);
          const buf = readFileSync(path);
          assert.equal(buf.subarray(1, 4).toString(), 'PNG');
        }
        await page.keyboard.press('Escape');
        await page.click('#new-brief');
        await page.waitForSelector('#brief-HA');
      }
      // save / reload / reopen
      const before = await readProfile(page);
      const v = validateProfile(before);
      assert.ok(v.ok, v.error);
      await page.reload();
      await page.click('#play');
      await page.click('.tile');
      await page.waitForSelector('#brief-HA');
      assert.equal(await threadBalance(page), expectedBalance);
      await page.click('#nav-lookbook');
      assert.equal(await page.locator('.lb-entry').count(), BETA_ORDER.length);
      await page.screenshot({ path: `${OUT}/${device}-lookbook.png`, fullPage: true });
      assert.deepEqual(problems, []);
    } finally {
      await browser.close();
      await srv.close();
    }
  });
}
