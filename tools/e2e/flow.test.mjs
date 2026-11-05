// Full loop in the real game for all six briefs: brief -> style -> runway -> explained judges -> committed
// rewards -> Restyle -> save/reload -> Lookbook -> PNG. Desktop Chromium and iPhone 13 emulation in Chromium.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, startServer, openPage, newProfile, startBrief, equip, walkAndJudge, threadBalance, OUT } from './helpers.mjs';
import { CONTENT, BRIEFS, BRIEF_ORDER, STARTER } from '../../site/js/content/index.js';
import { score } from '../../site/js/core/scorer.js';
import { entitlement } from '../../site/js/core/game.js';
import { validateProfile } from '../../site/js/save/validate.js';
import { searchLooks } from '../lib/search.mjs';
import { ITEMS_BY_ID } from '../../site/js/content/items.js';

const looks = {};
for (const id of BRIEF_ORDER) {
  const found = searchLooks(BRIEFS[id], CONTENT, STARTER, { starts: 50, seed: 'e2e' });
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
  test(`full loop through all six briefs (${device})`, { timeout: 240000 }, async () => {
    const srv = await startServer();
    const browser = await chromium.launch();
    try {
      const { page, problems } = await openPage(browser, `http://127.0.0.1:${srv.port}/`, device);
      await newProfile(page, device === 'iphone' ? 'Phone' : 'Desk');
      let expectedBalance = 0;
      for (const id of BRIEF_ORDER) {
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
        const p2 = await readProfile(page);
        const show2 = p2.shows.at(-1);
        assert.equal(show2.attempts.length, 2);
        // The results compare this walk with the one before it (scores and place only)
        const since = await page.locator('#since-last').textContent();
        assert.match(since, /Since your last walk \(walk 1\)/);
        assert.ok(since.includes(`Total: ${show2.attempts[0].result.total} \u2192 ${show2.attempts[1].result.total}`), since);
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
        assert.equal(await page.locator('#since-last').count(), 0, 'no comparison for a repeat of an earlier look');
        assert.equal((await readProfile(page)).shows.at(-1).attempts.length, 2);
        // Lookbook and PNG
        await page.click('#save-look');
        await page.waitForSelector('.toast');
        await page.click('#photo');
        await page.waitForSelector('#png-preview');
        const size = await page.locator('#png-preview').evaluate((img) => new Promise((r) => (img.complete ? r([img.naturalWidth, img.naturalHeight]) : img.addEventListener('load', () => r([img.naturalWidth, img.naturalHeight])))));
        assert.deepEqual(size, [1080, 1440]);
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
      assert.equal(await page.locator('.lb-entry').count(), 6);
      await page.screenshot({ path: `${OUT}/${device}-lookbook.png`, fullPage: true });
      assert.deepEqual(problems, []);
    } finally {
      await browser.close();
      await srv.close();
    }
  });
}
