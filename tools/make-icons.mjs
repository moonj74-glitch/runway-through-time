// Renders the Home Screen icons (original art) to PNG with the pre-installed Chromium.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const icon = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#57306a"/><stop offset="1" stop-color="#2a1630"/></linearGradient></defs>
<rect width="512" height="512" fill="url(#g)"/>
<g transform="translate(256 256) scale(${pad}) translate(-256 -256)">
<circle cx="256" cy="236" r="168" fill="none" stroke="#d8b24a" stroke-width="14" stroke-dasharray="20 14"/>
<path d="M256 88v32M256 352v32M108 236h32M372 236h32" stroke="#d8b24a" stroke-width="12" stroke-linecap="round"/>
<circle cx="256" cy="150" r="26" fill="#f1d3c0"/>
<path d="M226 186h60l18 70-22 8 36 140H194l36-140-22-8z" fill="#e8664f"/>
<path d="M224 240h64l-6 20h-52z" fill="#d8b24a"/>
<path d="M120 430h272" stroke="#fbf7f1" stroke-width="12" stroke-linecap="round"/>
</g></svg>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
for (const [name, size, pad] of [['icon-512', 512, 1], ['icon-192', 192, 1], ['apple-touch-icon', 180, 1], ['icon-maskable-512', 512, 0.78]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0">${icon(pad).replace('width="512" height="512"', `width="${size}" height="${size}"`)}</body></html>`);
  await page.screenshot({ path: `site/icons/${name}.png`, clip: { x: 0, y: 0, width: size, height: size } });
}
await browser.close();
console.log('icons written');
