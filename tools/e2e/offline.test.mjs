// Offline play from the service-worker cache, and safe deferred updates: a new version waits and never
// replaces the running game until the player chooses "Update now" (or next opens the game).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, startServer, SITE, newProfile, startBrief, equip, walkAndJudge } from './helpers.mjs';

test('offline play after the first visit; updates wait for the player', { timeout: 180000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rtt-offline-'));
  cpSync(SITE, dir, { recursive: true });
  const srv = await startServer({ root: dir });
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const base = `http://127.0.0.1:${srv.port}/`;
    await page.goto(base);
    await page.waitForSelector('#play');
    await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller !== null, null, { timeout: 15000 }).catch(async () => {
      await page.reload();
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    });
    const cacheBefore = await page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('rtt-')));
    assert.equal(cacheBefore.length, 1);
    // the first install is not an update (WebKit showed "An update is ready" on first visits)
    assert.equal(await page.locator('.banner.info:has-text("An update is ready")').count(), 0);
    // offline: reload and play a show
    await context.setOffline(true);
    await page.reload();
    await page.waitForSelector('#play');
    await newProfile(page, 'Offline');
    await startBrief(page, 'HA');
    await equip(page, [{ id: 'h-dress-beaded-silver' }, { id: 'h-coat-fur' }, { id: 'h-tstrap' }]);
    const total = await walkAndJudge(page);
    assert.ok(total > 0);
    await context.setOffline(false);
    // publish a new version: the cache name changes
    const assets = readFileSync(join(dir, 'sw-assets.js'), 'utf8').replace(/rtt-[0-9a-f]+/, 'rtt-updatetest01');
    writeFileSync(join(dir, 'sw-assets.js'), assets);
    writeFileSync(join(dir, 'sw.js'), `${readFileSync(join(dir, 'sw.js'), 'utf8')}\n// update marker\n`);
    await page.goto(base);
    await page.waitForSelector('#play');
    await page.waitForSelector('.banner.info:has-text("An update is ready")', { timeout: 20000 });
    // the running game still uses the old cache; nothing switched underneath the player
    const controller = await page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('rtt-')).sort());
    assert.deepEqual(controller.sort(), [...cacheBefore, 'rtt-updatetest01'].sort());
    await page.click('.banner.info button:has-text("Update now")');
    await page.waitForLoadState('load');
    await page.waitForSelector('#play');
    await page.waitForFunction(async () => (await caches.keys()).filter((k) => k.startsWith('rtt-')).join() === 'rtt-updatetest01', null, { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    await srv.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
