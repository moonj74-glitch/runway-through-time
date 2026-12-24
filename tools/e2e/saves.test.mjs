// Saves in the real game: backup download -> fresh storage restore -> reload; refusals that leave saves untouched;
// PIN; restore over a protected profile; quota/write failure with pending result and retry; second tab;
// stale tab; Save Code round trip; damaged main save -> whole backup; storage blocked (memory-only).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium, startServer, openPage, newProfile, startBrief, equip, walkAndJudge, threadBalance, OUT } from './helpers.mjs';
import { CONTENT, BRIEFS, STARTER } from '../../site/js/content/index.js';
import { searchLooks } from '../lib/search.mjs';
import { ITEMS_BY_ID } from '../../site/js/content/items.js';

const HA = searchLooks(BRIEFS.HA, CONTENT, STARTER, { starts: 40, seed: 'saves' }).filter((l) => !l.look.some((e) => ITEMS_BY_ID[e.id].slot === 'head'))[0].look;

async function playHA(page) {
  await startBrief(page, 'HA');
  await equip(page, HA);
  await walkAndJudge(page);
  await page.click('#new-brief');
  await page.waitForSelector('#brief-HA');
}

const storageDump = (page) => page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().filter((k) => !k.includes(':lease:')).map((k) => [k, localStorage.getItem(k)])));

async function restoreFile(page, path, buttonSel = '#restore-file-btn') {
  const chooser = page.waitForEvent('filechooser');
  await page.click(buttonSel);
  await (await chooser).setFiles(path);
}

async function openFirstProfile(page, pin = null) {
  await page.click('.tile');
  if (pin) {
    await page.fill('#pin-input', pin);
    await page.click('.dialog .actions .btn:last-child');
  }
  await page.waitForSelector('#brief-HA');
}

test('backup download, restore into fresh storage, reload; bad files refused without touching saves', { timeout: 180000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const base = `http://127.0.0.1:${srv.port}/`;
    const a = await openPage(browser, base, 'desktop');
    await newProfile(a.page, 'Backer');
    await playHA(a.page);
    const balance = await threadBalance(a.page);
    assert.ok(balance > 0);
    await a.page.click('#nav-settings');
    const dl = a.page.waitForEvent('download');
    await a.page.click('#download-backup');
    const file = `${OUT}/backup.json`;
    await (await dl).saveAs(file);
    const text = readFileSync(file, 'utf8');
    assert.match(text, /runway-through-time-backup/);
    assert.match(text, /Plain text/);

    // fresh storage: a brand-new browser context
    const b = await openPage(browser, base, 'desktop');
    await b.page.click('#play');
    await restoreFile(b.page, file);
    await b.page.waitForSelector('.dialog h2:has-text("Restore this backup?")');
    assert.match(await b.page.locator('.dialog').textContent(), /Backer/);
    await b.page.click('.dialog .actions .btn:last-child');
    await b.page.waitForSelector('.tile');
    await b.page.reload();
    await b.page.click('#play');
    await openFirstProfile(b.page);
    assert.equal(await threadBalance(b.page), balance);
    await b.page.click('#nav-switch');
    await b.page.waitForSelector('#new-profile');

    // refusals: garbage, oversize, future format, tampered, other game; storage must not change
    const before = await storageDump(b.page);
    const bad = {
      garbage: 'this is not a save',
      oversize: 'x'.repeat(1_600_000),
      future: text.replace('"formatVersion": 1', '"formatVersion": 9'),
      tampered: text.replace(/(\\"balance\\":)(\d+)/, (m, k, n) => `${k}${Number(n) + 500}`),
      othergame: text.replace('"gameId": "runway-through-time"', '"gameId": "another-game"'),
      unsafe: '{"__proto__": {"polluted": true}}',
    };
    for (const [name, body] of Object.entries(bad)) {
      const path = `${OUT}/bad-${name}.json`;
      writeFileSync(path, body);
      await restoreFile(b.page, path);
      if (name === 'oversize') {
        await b.page.waitForSelector('.toast');
        assert.match(await b.page.locator('.toast').textContent(), /too large/);
      } else {
        await b.page.waitForSelector('.dialog h2:has-text("wasn\'t restored")');
        const msg = await b.page.locator('.dialog').textContent();
        assert.match(msg, /not touched/);
        if (name === 'future') assert.match(msg, /newer/);
        if (name === 'tampered') assert.match(msg, /checksum/);
        await b.page.keyboard.press('Escape');
      }
      assert.equal(await storageDump(b.page), before, `${name} changed storage`);
    }
    assert.equal(await b.page.evaluate(() => ({}).polluted), undefined);
    assert.deepEqual([...a.problems, ...b.problems], []);
  } finally {
    await browser.close();
    await srv.close();
  }
});

test('PIN: set, required to open, wrong PIN, restore over a protected profile keeps its PIN, forgot PIN starts over', { timeout: 180000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const base = `http://127.0.0.1:${srv.port}/`;
    const { page, problems } = await openPage(browser, base, 'desktop');
    await newProfile(page, 'Locked');
    // an early backup, before the PIN exists
    await page.click('#nav-settings');
    const dl = page.waitForEvent('download');
    await page.click('#download-backup');
    const early = `${OUT}/early.json`;
    await (await dl).saveAs(early);
    // set PIN 1234
    await page.click('#set-pin');
    for (const pin of ['1234', '1234']) {
      await page.fill('#pin-input', pin);
      await page.click('.dialog .actions .btn:last-child');
    }
    await page.waitForSelector('#remove-pin');
    const stored = await page.evaluate(() => localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('rtt1:profile:'))));
    assert.ok(!stored.includes('"1234"'), 'the PIN is never stored as digits');
    assert.match(stored, /PBKDF2-SHA256/);
    await page.click('.topbar button');
    await page.click('#nav-switch');
    // wrong PIN
    await page.click('.tile');
    await page.fill('#pin-input', '0000');
    await page.click('.dialog .actions .btn:last-child');
    await page.waitForSelector('.dialog h2:has-text("didn\'t match")');
    await page.keyboard.press('Escape');
    // right PIN
    await openFirstProfile(page, '1234');
    await page.click('#nav-switch');
    // restoring the older, PIN-less backup over the protected profile asks for the PIN and keeps it
    await restoreFile(page, early);
    // the file is checked first (a panel whose only button is Cancel); click only once the question shows
    await page.waitForSelector('.dialog h2:has-text("Restore this backup?")');
    await page.click('.dialog .actions .btn:last-child'); // Replace and restore
    await page.waitForSelector('#pin-input');
    await page.fill('#pin-input', '1234');
    await page.click('.dialog .actions .btn:last-child');
    await page.waitForSelector('.toast:has-text("restored")');
    await page.click('.tile');
    await page.waitForSelector('#pin-input');
    await page.keyboard.press('Escape');
    // forgot PIN: start over
    await page.click('.tile');
    await page.fill('#pin-input', '9999');
    await page.click('.dialog .actions .btn:last-child');
    await page.click('.dialog .actions button:has-text("Forgot PIN")');
    await page.click('.dialog .actions button:has-text("Delete and start over")');
    await page.waitForSelector('.toast:has-text("deleted")');
    assert.equal(await page.locator('.tile').count(), 0);
    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
    await srv.close();
  }
});

test('a failed write keeps the result pending, pays nothing, and retry saves it', { timeout: 120000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const { page, problems } = await openPage(browser, `http://127.0.0.1:${srv.port}/`, 'desktop');
    await newProfile(page, 'Quota');
    await startBrief(page, 'HA');
    await equip(page, HA);
    await page.evaluate(() => {
      window.__realSet = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (String(k).startsWith('rtt1:profile:') || String(k).startsWith('rtt1:backup:')) throw new DOMException('full', 'QuotaExceededError');
        return window.__realSet.call(this, k, v);
      };
    });
    await page.click('#walk');
    await page.click('#to-judges');
    await page.waitForSelector('.banner[role="alert"]');
    assert.match(await page.locator('.banner[role="alert"]').textContent(), /Not saved yet.*closing this page now could lose this result/);
    assert.match(await page.locator('#rewards').textContent(), /Not saved yet/);
    assert.equal(await threadBalance(page), 0, 'nothing is paid before the save');
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('rtt1:profile:')))));
    assert.equal(stored.shows.at(-1).attempts.length, 0, 'storage still has the last good state');
    await page.evaluate(() => { Storage.prototype.setItem = window.__realSet; });
    await page.click('.banner[role="alert"] button:has-text("Try again")');
    await page.waitForSelector('.toast:has-text("Saved")');
    await page.waitForFunction(() => /[1-9]/.test(document.querySelector('.topbar .thread').textContent));
    assert.ok(await threadBalance(page) > 0);
    assert.match(await page.locator('#rewards').textContent(), /\+\d+ thread/);
    assert.equal(await page.locator('.banner[role="alert"]').count(), 0);
    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
    await srv.close();
  }
});

test('one writer: a second tab can\'t open the same profile; another writer makes the first tab stale; a new PIN binds other tabs', { timeout: 120000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const base = `http://127.0.0.1:${srv.port}/`;
    const a = await openPage(browser, base, 'desktop');
    await newProfile(a.page, 'Tabs');
    const b = await a.context.newPage();
    await b.goto(base);
    await b.click('#play');
    await b.click('.tile');
    await b.waitForSelector('.dialog h2:has-text("Open in another tab")');
    await b.keyboard.press('Escape');
    // tab A sets a PIN; tab B (still on the profile list) can't open without it
    await a.page.click('#nav-settings');
    await a.page.click('#set-pin');
    for (const pin of ['4321', '4321']) {
      await a.page.fill('#pin-input', pin);
      await a.page.click('.dialog .actions .btn:last-child');
    }
    await a.page.waitForSelector('#remove-pin');
    await b.reload();
    await b.click('#play');
    await b.click('.tile');
    await b.waitForSelector('#pin-input');
    await b.keyboard.press('Escape');
    // another writer changes the save: tab A goes stale and hides the profile
    await b.evaluate(() => {
      const k = Object.keys(localStorage).find((x) => x.startsWith('rtt1:profile:'));
      const p = JSON.parse(localStorage.getItem(k));
      p.saveSeq += 1;
      p.writer = 't-intruder';
      localStorage.setItem(k, JSON.stringify(p));
    });
    await a.page.waitForSelector('h2:has-text("This game changed in another tab")');
    assert.equal(await a.page.locator('#app').textContent(), '');
    assert.deepEqual(a.problems, []);
  } finally {
    await browser.close();
    await srv.close();
  }
});

test('Save Code round trip into a fresh browser', { timeout: 120000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const base = `http://127.0.0.1:${srv.port}/`;
    const a = await openPage(browser, base, 'desktop');
    await newProfile(a.page, 'Coder');
    await playHA(a.page);
    const balance = await threadBalance(a.page);
    await a.page.click('#nav-settings');
    await a.page.click('#copy-code');
    const code = await a.page.locator('#save-code').inputValue();
    assert.match(code, /^RTT1\./);
    const b = await openPage(browser, base, 'iphone');
    await b.page.click('#play');
    await b.page.click('#paste-code-btn');
    await b.page.fill('#paste-code', code);
    await b.page.click('.dialog .actions .btn:last-child');
    await b.page.waitForSelector('.dialog h2:has-text("Restore this backup?")');
    await b.page.click('.dialog .actions .btn:last-child');
    await b.page.waitForSelector('.tile');
    await openFirstProfile(b.page);
    assert.equal(await threadBalance(b.page), balance);
    assert.deepEqual([...a.problems, ...b.problems], []);
  } finally {
    await browser.close();
    await srv.close();
  }
});

test('a damaged main save offers the whole previous-good backup', { timeout: 120000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const { page, problems } = await openPage(browser, `http://127.0.0.1:${srv.port}/`, 'desktop');
    await newProfile(page, 'Damage');
    await playHA(page);
    await page.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith('rtt1:profile:')); localStorage.setItem(k, '{"broken":'); });
    await page.reload();
    await page.click('#play');
    assert.match(await page.locator('.tile').textContent(), /backup is available/);
    await page.click('.tile');
    await page.click('.dialog .actions button:has-text("Use the backup save")');
    await page.waitForSelector('#brief-HA');
    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
    await srv.close();
  }
});

test('when storage is blocked the game says so, still plays, and can still download a backup', { timeout: 120000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ acceptDownloads: true });
    await context.addInitScript(() => { Storage.prototype.setItem = function () { throw new DOMException('blocked', 'SecurityError'); }; });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.port}/`);
    await page.waitForSelector('#play');
    assert.match(await page.locator('.banner').textContent(), /isn't letting the game save/);
    await newProfile(page, 'Memory');
    await playHA(page);
    await page.click('#nav-settings');
    const dl = page.waitForEvent('download');
    await page.click('#download-backup');
    const d = await dl;
    assert.match(d.suggestedFilename(), /runway-through-time-backup/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    await srv.close();
  }
});

test('untrusted import runs in a worker: cancel works, and without a worker the import is refused (no fallback)', { timeout: 60000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const { page, problems } = await openPage(browser, `http://127.0.0.1:${srv.port}/`, 'desktop');
    const cancelled = await page.evaluate(async () => {
      const { importInWorker } = await import('./js/save/importer.js');
      const job = importInWorker('{"format":"runway-through-time-backup"}');
      job.cancel();
      return job.promise;
    });
    assert.equal(cancelled.cancelled, true);
    const timedOut = await page.evaluate(async () => {
      const { importInWorker } = await import('./js/save/importer.js');
      return importInWorker('x'.repeat(1000), { timeoutMs: 0 }).promise;
    });
    assert.equal(timedOut.ok, false);
    const noWorker = await page.evaluate(async () => {
      const { importInWorker } = await import('./js/save/importer.js');
      const real = window.Worker;
      window.Worker = function () { throw new Error('no workers here'); };
      const r = await importInWorker('{}').promise;
      window.Worker = real;
      return r;
    });
    assert.equal(noWorker.ok, false);
    assert.match(noWorker.error, /can't check a backup safely/);
    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
    await srv.close();
  }
});

test('without Web Locks, a lease keeps a second tab out', { timeout: 60000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext();
    await context.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'locks', { get: () => undefined }); });
    const base = `http://127.0.0.1:${srv.port}/`;
    const a = await context.newPage();
    await a.goto(base);
    await a.waitForSelector('#play');
    await newProfile(a, 'Lease');
    const b = await context.newPage();
    await b.goto(base);
    await b.click('#play');
    await b.click('.tile');
    await b.waitForSelector('.dialog h2:has-text("Open in another tab")');
  } finally {
    await browser.close();
    await srv.close();
  }
});

// Codex's Round 6 finding (2026-12-23): a tab that slept past its lease must not take the profile back when it wakes.
test('without Web Locks, a tab that wakes after its lease ran out leaves the new tab\'s lease alone', { timeout: 90000 }, async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext();
    await context.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'locks', { get: () => undefined });
      const every = window.setInterval.bind(window);
      window.setInterval = (f, ms, ...a) => every((...x) => { if (!window.__asleep || ms !== 2000) f(...x); }, ms, ...a); // the lease is renewed every 2 seconds
    });
    const base = `http://127.0.0.1:${srv.port}/`;
    const a = await context.newPage();
    await a.goto(base);
    await a.waitForSelector('#play');
    await newProfile(a, 'Sleeper');
    await a.evaluate(() => { window.__asleep = true; });
    await a.waitForTimeout(6500);
    const b = await context.newPage();
    await b.goto(base);
    await b.click('#play');
    await b.click('.tile');
    await b.waitForSelector('#nav-shop');
    const lease = () => b.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.includes('lease')); return k ? JSON.parse(localStorage.getItem(k)).sessionId : null; });
    const owner = await lease();
    assert.ok(owner);
    await a.evaluate(() => { window.__asleep = false; });
    await a.waitForSelector('.dialog, .toast', { timeout: 6000 });
    assert.equal(await lease(), owner, 'the new tab still holds the profile');
    await a.goto('about:blank');
    await b.waitForTimeout(2500);
    assert.equal(await lease(), owner, 'closing the old tab changes nothing');
  } finally {
    await browser.close();
    await srv.close();
  }
});
