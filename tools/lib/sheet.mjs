// Renders grids of figures to PNG with the pre-installed Chromium (contact sheets and previews).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import { figureSvg, escapeXml } from '../../site/js/art/render.js';

export function sheetHtml(title, rows, { cell = 120 } = {}) {
  // rows: [{ label, cells: [{ caption, opts | note }] }]
  const h = Math.round(cell * (536 / 240));
  let uid = 0;
  const body = rows.map((r) => `<tr><th>${escapeXml(r.label)}</th>${r.cells.map((c) => {
    if (c.note) return `<td><div class="note">${escapeXml(c.note)}</div><div class="cap">${escapeXml(c.caption || '')}</div></td>`;
    const svg = figureSvg({ ...c.opts, uid: `u${uid++}` }, { width: cell, height: h, title: c.caption });
    return `<td>${svg}<div class="cap">${escapeXml(c.caption || '')}</div></td>`;
  }).join('')}</tr>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  body{font:11px system-ui,sans-serif;margin:8px;background:#f4f1ec;color:#222}
  h1{font-size:14px;margin:4px 0 8px} table{border-collapse:collapse}
  th{font-weight:600;text-align:right;padding:4px 6px;max-width:110px;font-size:10px}
  td{background:#fff;border:1px solid #ddd;padding:2px;text-align:center;vertical-align:top}
  .cap{font-size:9px;color:#555;max-width:${cell}px} .note{width:${cell}px;height:${h}px;display:flex;align-items:center;justify-content:center;color:#777;font-size:10px;padding:6px;box-sizing:border-box}
  svg{display:block;background:linear-gradient(#fbfaf8,#ece6dc)}
  </style></head><body><h1>${escapeXml(title)}</h1><table>${body}</table></body></html>`;
}

export async function renderSheets(sheets, outDir) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 });
  const files = [];
  for (const s of sheets) {
    await page.setContent(sheetHtml(s.title, s.rows, s.options || {}), { waitUntil: 'load' });
    const file = `${outDir}/${s.file}`;
    await page.screenshot({ path: file, fullPage: true, type: s.file.endsWith('.jpg') ? 'jpeg' : 'png', quality: s.file.endsWith('.jpg') ? 80 : undefined });
    files.push(file);
  }
  await browser.close();
  return files;
}
