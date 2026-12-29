// A setting is changed and the page is left in the same moment: another address, the tab closed, or only hidden and
// never woken again. The checking worker cannot answer in time, so the store finishes the write itself (finishNow).
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, openPage, newProfile } from './helpers.mjs';

const stored = (page) => page.evaluate(() => { const k = Object.keys(localStorage).find((x) => /^rtt1:profile:/.test(x)); const p = JSON.parse(localStorage.getItem(k)); return { music: p.settings.music, seq: p.saveSeq }; });

test('a change followed by leaving at once is kept', { timeout: 180000 }, async () => {
  const server = await startServer(), url = `http://127.0.0.1:${server.port}/`;
  const browser = await chromium.launch();
  try {
    for (const how of ['another address', 'closed', 'hidden for good', 'hidden, then used again']) {
      let kept = 0;
      for (let i = 0; i < 4; i++) {
        const { context, page, problems } = await openPage(browser, url);
        await newProfile(page);
        await page.click('#nav-settings');
        await page.waitForSelector('#set-music');
        const before = await stored(page);
        const want = before.music === 3 ? 4 : 3;
        await page.evaluate(async ([v, how]) => {
          const e = document.querySelector('#set-music'); e.value = String(v);
          if (how === 'hidden for good') { const real = window.Worker; window.Worker = function (...a) { const w = new real(...a); w.postMessage = () => {}; return w; }; }
          e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true }));
          for (let k = 0; k < 20; k++) await null;
          if (how === 'another address') location.replace('about:blank');
          if (how.startsWith('hidden')) { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; }
        }, [want, how]).catch(() => {});
        if (how === 'another address') await page.waitForTimeout(150);
        if (how === 'hidden, then used again') { // the answer that comes late changes nothing, and the next change is saved as usual
          await page.waitForTimeout(600);
          assert.deepEqual(await stored(page), { music: want, seq: before.seq + 1 });
          await page.evaluate((v) => { const e = document.querySelector('#set-music'); e.value = String(v); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, before.music);
          await page.waitForTimeout(600);
          assert.deepEqual(await stored(page), { music: before.music, seq: before.seq + 2 });
          assert.equal(await page.locator('.overlay').count(), 0, 'no "open somewhere else" message');
          assert.deepEqual(problems, []); kept++; await context.close(); continue;
        }
        await page.close();
        const again = await context.newPage(); await again.goto(url); await again.waitForSelector('#play');
        if ((await stored(again)).music === want) kept++;
        await context.close();
      }
      assert.equal(kept, 4, `${how}: kept ${kept} of 4`);
    }
  } finally { await browser.close(); await server.close(); }
});

test('leaving never writes over newer progress or stores something broken', { timeout: 120000 }, async () => {
  const server = await startServer(), url = `http://127.0.0.1:${server.port}/`;
  const browser = await chromium.launch();
  try {
    for (const how of ['newer', 'damaged', 'gone', 'invalid']) {
      const { context, page } = await openPage(browser, url);
      await newProfile(page);
      await page.click('#nav-settings');
      await page.waitForSelector('#set-music');
      const r = await page.evaluate(async (how) => {
        const key = Object.keys(localStorage).find((x) => /^rtt1:profile:/.test(x));
        const real = window.Worker; window.Worker = function (...a) { const w = new real(...a); w.postMessage = () => {}; return w; }; // no answer from the helper
        const e = document.querySelector('#set-music');
        if (how === 'invalid') { e.max = '9999'; }
        e.value = how === 'invalid' ? '9999' : '3';
        e.dispatchEvent(new Event('change', { bubbles: true }));
        for (let k = 0; k < 20; k++) await null;
        const p = JSON.parse(localStorage.getItem(key));
        if (how === 'newer') { p.saveSeq += 5; p.nickname = 'Newer'; p.writer = 't-otherwindow'; localStorage.setItem(key, JSON.stringify(p)); }
        if (how === 'damaged') localStorage.setItem(key, '{"half":');
        if (how === 'gone') localStorage.removeItem(key);
        const before = JSON.stringify(Object.entries(localStorage).sort());
        window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false }));
        return { before, after: JSON.stringify(Object.entries(localStorage).sort()) };
      }, how);
      assert.equal(r.after, r.before, how);
      await context.close();
    }
  } finally { await browser.close(); await server.close(); }
});
