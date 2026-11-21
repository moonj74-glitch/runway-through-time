import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, openPage, newProfile, equip } from './helpers.mjs';
import { CONTENT, BRIEFS, STARTER } from '../../site/js/content/index.js';
import { searchLooks } from '../lib/search.mjs';
import { ITEMS_BY_ID } from '../../site/js/content/items.js';
// WCAG AA text contrast on every screen of a played show: 4.5:1 for normal text, 3:1 for large text.
// Text on a gradient is measured against the stop closest to its own color (the worst case).
const best = searchLooks(BRIEFS.HA, CONTENT, STARTER, { starts: 30, seed: 'e2e' }).filter((l) => !l.look.some((e) => ITEMS_BY_ID[e.id].slot === 'head'))[0];
test('text contrast meets WCAG AA on every screen', { timeout: 180000 }, async () => {
  const srv = await startServer(); const browser = await chromium.launch();
  const { page } = await openPage(browser, `http://127.0.0.1:${srv.port}/`, 'desktop');
  const audit = (screen) => page.evaluate((screen) => {
    const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
    const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const blend = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
    const bgOf = (el) => { const layers = []; for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.backgroundImage !== 'none' && !cs.backgroundImage.startsWith('url')) { const stops = [...cs.backgroundImage.matchAll(/rgba?\([^)]+\)/g)].map((m) => parse(m[0])).filter((c) => c.a > 0.5); if (stops.length) return { stops }; return { grad: true }; } const c = parse(cs.backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; } } let base = { r: 255, g: 255, b: 255, a: 1 }; for (const l of layers.reverse()) base = blend(l, base); return base; };
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement; if (!el || seen.has(el) || !n.textContent.trim()) continue; seen.add(el);
      if (el.closest('svg, .visually-hidden, [hidden]')) continue;
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      const fg = parse(cs.color); const bgs = bgOf(el); const bg = bgs.stops ? bgs.stops.reduce((w, c) => (Math.abs(lum(c) - lum(fg)) < Math.abs(lum(w) - lum(fg)) ? c : w)) : bgs; if (bgs.grad) { continue; } window.__checked = (window.__checked || 0) + 1;
      let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity;
      const f = blend({ ...fg, a: fg.a * op }, bg);
      const L1 = lum(f), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700;
      const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
      const disabled = el.closest('[disabled]');
      if (ratio < need && !disabled) out.push(`${screen}: ${ratio.toFixed(2)} < ${need} "${n.textContent.trim().slice(0, 40)}" (${el.tagName.toLowerCase()}.${el.className}) fg ${cs.color} bg rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`);
    }
    return out;
  }, screen);
  const all = [];
  const home = async () => { for (let i = 0; i < 3 && !(await page.locator('#brief-HA').count()); i++) { const b = page.locator('.topbar button').first(); if (await b.count()) await b.click(); await page.waitForTimeout(150); } };
  all.push(...await audit('title'));
  await page.click('#play'); all.push(...await audit('profiles'));
  await page.click('#new-profile'); await page.fill('#nick', 'C'); await page.click('.dialog .actions .btn:last-child'); await page.waitForSelector('#save-avatar'); all.push(...await audit('avatar'));
  await page.click('#save-avatar'); await page.waitForSelector('#brief-HA'); await page.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove())); all.push(...await audit('house'));
  await page.click('#brief-HA'); await page.waitForSelector('#start-styling'); all.push(...await audit('brief'));
  await page.click('#start-styling'); await page.waitForSelector('#items'); await equip(page, best.look); all.push(...await audit('styling'));
  await page.click('#walk'); await page.waitForSelector('#to-judges'); all.push(...await audit('runway'));
  await page.click('#to-judges'); await page.waitForSelector('#rewards'); all.push(...await audit('results'));
  await page.click('#new-brief'); await page.waitForSelector('#brief-HA');
  for (const id of ['shop', 'studio', 'lookbook', 'archive', 'settings', 'research', 'record']) { await page.click(`#nav-${id}`); await page.waitForTimeout(250); all.push(...await audit(id)); await home(); }
  assert.ok(await page.evaluate(() => window.__checked) > 300, 'enough text was measured');
  assert.deepEqual(all, []);
  await browser.close(); await srv.close();
});
