// Shared helpers for the browser tests (Playwright library + node:test, Chromium only in this environment).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serve } from '../lib/serve.mjs';
import { ITEMS_BY_ID } from '../../site/js/content/items.js';

const require = createRequire(import.meta.url);
export const { chromium, devices } = require('playwright');

export const SITE = fileURLToPath(new URL('../../site/', import.meta.url));
export const OUT = fileURLToPath(new URL('./.out/', import.meta.url));
mkdirSync(OUT, { recursive: true });

export const PROFILES = {
  desktop: { viewport: { width: 1280, height: 860 } },
  iphone: { ...devices['iPhone 13'] },
  ipad: { ...devices['iPad (gen 7)'] },
};

export async function startServer(opts = {}) {
  return serve(opts.root || SITE, { port: 0, ...opts });
}

// Opens a page that records console errors, page errors and any request that leaves the site's origin.
export async function openPage(browser, base, profile = 'desktop', extra = {}) {
  const context = await browser.newContext({ ...PROFILES[profile], acceptDownloads: true, ...extra });
  const page = await context.newPage();
  const problems = [];
  const origin = new URL(base).origin;
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('request', (r) => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:')) problems.push(`external request: ${u}`); });
  await page.goto(base);
  await page.waitForSelector('#play');
  return { context, page, problems };
}

export async function tap(page, sel) {
  const el = page.locator(sel).first();
  await el.waitFor({ state: 'visible' });
  if (page.context()._options && page.context()._options.hasTouch) await el.tap();
  else await el.click();
}

export async function newProfile(page, name = 'Tester') {
  await page.click('#play');
  await page.click('#new-profile');
  await page.fill('#nick', name);
  await page.click('.dialog .actions .btn:last-child');
  await page.waitForSelector('#save-avatar');
  await page.click('#save-avatar');
  await page.waitForSelector('#brief-HA');
}

export async function startBrief(page, briefId) {
  await page.click(`#brief-${briefId}`);
  await page.click('#start-styling');
  await page.waitForSelector('#items');
}

export async function equip(page, look) {
  for (const e of look) {
    const it = ITEMS_BY_ID[e.id];
    await page.click(`#tab-${it.slot}`);
    const btn = page.locator(`#item-${e.id}`);
    if ((await btn.getAttribute('aria-pressed')) !== 'true') await btn.click();
    if (e.cw && e.cw !== it.colorways[0].id) await page.click(`#cw-${e.id}-${e.cw}`);
  }
}

export async function walkAndJudge(page) {
  await page.click('#walk');
  await page.waitForSelector('#skip-runway, #to-judges');
  await page.click('#to-judges');
  await page.waitForSelector('#scoreboard');
  const h2 = await page.locator('main h2').first().textContent();
  return Number(h2.match(/total (\d+)/)[1]);
}

export async function threadBalance(page) {
  const t = await page.locator('.topbar .thread').first().textContent();
  return Number(t.replace(/\D+/g, ''));
}

export async function dismissDialogs(page) {
  while (await page.locator('.overlay').count()) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(50);
  }
}
