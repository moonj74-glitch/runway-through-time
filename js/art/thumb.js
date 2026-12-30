// Wardrobe thumbnails: each piece drawn on a soft dress-form silhouette and cropped to the piece.
import { rig, CX } from './bodies.js';
import { garment } from './garments.js';
import { pushParts, baseDefs, GROUP_ORDER, colorsFor } from './render.js';
import { bbox, smoothPath } from './geom.js';
import { torsoOutline } from './bodies.js';
import { defaultAvatar } from '../content/identity.js';
import { ITEMS_BY_ID } from '../content/items.js';

const cache = new Map();
const FORM = '#d9d2ca';

function formMarkup(rg, withHead) {
  const legs = [rg.legs.L, rg.legs.R].map((l) => `<path d="${smoothPath([...l.outer, ...l.inner.slice().reverse()], true, 0.35)}" fill="${FORM}"/>`).join('');
  const torso = `<path d="${smoothPath(torsoOutline(rg), true, 0.3)}" fill="${FORM}"/>`;
  const head = withHead ? `<ellipse cx="${CX}" cy="${rg.head.cy}" rx="${rg.head.rx}" ry="${rg.head.ry}" fill="${FORM}"/>` : '';
  const neck = `<rect x="${CX - rg.hw.neck}" y="${rg.neck.top}" width="${rg.hw.neck * 2}" height="${rg.neck.base - rg.neck.top + 4}" fill="${FORM}"/>`;
  return `<g opacity="0.75">${legs}${torso}${neck}${head}</g>`;
}

const SLIP_ART = { g: 'dress', neck: 'scoop', sleeve: 'none', waist: 'none', skirt: 'tube', length: 'knee' };

export function itemThumbSvg(itemId, cwId = null, { size = 64, label = '' } = {}) {
  const key = `${itemId}|${cwId}|${size}`;
  if (cache.has(key)) return cache.get(key);
  const item = ITEMS_BY_ID[itemId];
  const avatar = { ...defaultAvatar(), hair: 'shaved' };
  const rg = rig(2, 'standing', 'none');
  const colors = colorsFor(item, cwId);
  let g = garment(rg, item, colors, avatar);
  if (g.hidden) g = garment(rg, { ...item, art: SLIP_ART }, colors, avatar);
  const uid = `th-${itemId}-${cwId || 'd'}`.replace(/[^a-z0-9-]/gi, '');
  const defs = [...baseDefs(uid)];
  const seen = new Set();
  const addDef = (d) => { if (d && !seen.has(d.id)) { seen.add(d.id); defs.push(d.body); } };
  const groups = Object.fromEntries(GROUP_ORDER.map((x) => [x, []]));
  pushParts(g.parts, colors, uid, groups, addDef);
  const solid = g.parts.filter((p) => !p.line && p.pts.length).flatMap((p) => p.pts);
  const pts = solid.length ? solid : g.parts.filter((p) => p.pts.length).flatMap((p) => p.pts);
  const b = bbox(pts.length ? pts : [{ x: CX - 20, y: 100 }, { x: CX + 20, y: 140 }]);
  const pad = Math.max(6, (pts.length && !solid.length) ? 10 : 6);
  let w = b.x1 - b.x0 + pad * 2;
  let hgt = b.y1 - b.y0 + pad * 2;
  let x = b.x0 - pad;
  let y = b.y0 - pad;
  if (w > hgt) { y -= (w - hgt) / 2; hgt = w; } else { x -= (hgt - w) / 2; w = hgt; }
  const withHead = item.slot === 'head';
  const body = GROUP_ORDER.map((k) => groups[k].join('')).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${hgt.toFixed(1)}" width="${size}" height="${size}" aria-hidden="true"${label ? ` aria-label="${label}"` : ''}><defs>${defs.join('')}</defs>${formMarkup(rg, withHead)}${body}</svg>`;
  cache.set(key, svg);
  return svg;
}
