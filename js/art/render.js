// Composes a figure as SVG markup: wheelchair, hair, body, garments, head, coverings and headwear,
// in a fixed layer order. Pure string output, so it runs in the browser and in tests alike.
import { rig, VIEW } from './bodies.js';
import { garment, shade } from './garments.js';
import { bodyParts, armSkin, handSkin, headParts, hairBack, hairFront, coveringFront, glassesParts, hearingAidParts, chairBack, chairWheels, stoolParts, pathEl } from './person.js';
import { ITEMS_BY_ID } from '../content/items.js';
import { altered } from '../content/alterations.js';
import { SWATCHES } from '../content/swatches.js';
import { fnv1a32 } from '../core/hash.js';
import { SKIN_TONES } from '../content/identity.js';

export const GROUP_ORDER = ['back', 'legwear', 'body', 'sleeve', 'over', 'hand', 'head'];

export function colorsFor(item, cwId) {
  const cw = item.colorways.find((c) => c.id === cwId) || item.colorways[0];
  return cw.colors.map(([sid]) => SWATCHES[sid].rgb);
}

export function poseFor(avatar, pose) {
  if (avatar.wheelchair) return 'roll';
  if (pose === 'walking') return 'walkA';
  return pose || 'standing';
}

// ---------- textures ----------

function texDefs(uid, tex, colors) {
  const c1 = colors[0];
  const c2 = colors[1] || shade(c1, 35);
  const c3 = colors[2] || shade(c1, -30);
  const id = `${uid}-t${fnv1a32(`${tex}|${colors.join(',')}`).toString(36)}`;
  let body;
  switch (tex) {
    case 'beads': body = `<pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" fill="${shade(c1, 45)}"/><circle cx="4.5" cy="4.5" r="1" fill="${shade(c1, -25)}"/></pattern>`; break;
    case 'beads-geo': body = `<pattern id="${id}" width="12" height="10" patternUnits="userSpaceOnUse"><path d="M0 8L6 2L12 8" fill="none" stroke="${c2}" stroke-width="1.6"/><circle cx="6" cy="6" r="1.1" fill="${c2}"/></pattern>`; break;
    case 'sequins': body = `<pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1.9" fill="${shade(c1, 30)}" opacity="0.6"/><circle cx="1.8" cy="1.8" r="0.6" fill="#ffffff" opacity="0.7"/></pattern>`; break;
    case 'velvet': body = `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 4h8" stroke="${shade(c1, 12)}" stroke-width="0.6" opacity="0.6"/></pattern>`; break;
    case 'print-floral': body = `<pattern id="${id}" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="3.2" fill="${c2}"/><circle cx="6" cy="6" r="1.2" fill="${c3}"/><circle cx="16" cy="15" r="2.6" fill="${c3}"/><path d="M12 4q3 2 1 6" fill="none" stroke="${c2}" stroke-width="1"/></pattern>`; break;
    case 'print-birds': body = `<pattern id="${id}" width="26" height="22" patternUnits="userSpaceOnUse"><path d="M4 10q4-6 8 0q4-6 8 0" fill="none" stroke="${c3}" stroke-width="1.5"/><ellipse cx="12" cy="12" rx="2.4" ry="1.4" fill="${c2}"/><path d="M14 17q3 3 8 1" fill="none" stroke="${colors[3] || c2}" stroke-width="1.3"/><circle cx="3" cy="18" r="0.9" fill="${c2}"/></pattern>`; break;
    case 'print-wax': body = `<pattern id="${id}" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r="5.5" fill="${c2}"/><circle cx="8" cy="8" r="3" fill="${c3}"/><circle cx="8" cy="8" r="1.2" fill="${c1}"/><circle cx="0" cy="0" r="2" fill="${c3}"/><circle cx="16" cy="16" r="2" fill="${c3}"/></pattern>`; break;
    case 'lace': body = `<pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 5q2.5-4 5 0t5 0" fill="none" stroke="${c2}" stroke-width="0.9"/><circle cx="5" cy="8" r="1" fill="${c2}"/></pattern>`; break;
    case 'chains': body = `<pattern id="${id}" width="5" height="6" patternUnits="userSpaceOnUse"><ellipse cx="2.5" cy="3" rx="1.1" ry="2" fill="none" stroke="${c2}" stroke-width="0.9"/></pattern>`; break;
    case 'strips': body = `<pattern id="${id}" width="12" height="12" patternUnits="userSpaceOnUse"><rect x="0" y="0" width="4" height="12" fill="${c2}"/><path d="M8 0v12" stroke="${shade(c1, -25)}" stroke-width="0.8"/><path d="M0 6h12" stroke="${shade(c1, 18)}" stroke-width="0.5" opacity="0.6"/></pattern>`; break;
    case 'adire': body = `<pattern id="${id}" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="3" fill="none" stroke="${c2}" stroke-width="1.3"/><circle cx="7" cy="7" r="0.9" fill="${c2}"/><circle cx="0" cy="0" r="1.2" fill="${c2}"/><circle cx="14" cy="14" r="1.2" fill="${c2}"/></pattern>`; break;
    case 'fur': body = `<pattern id="${id}" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 4L2 0M2 4L4 0" stroke="${shade(c2, 25)}" stroke-width="0.8" opacity="0.7"/></pattern>`; break;
    case 'embroidery': body = `<pattern id="${id}" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M3 9q3-6 6 0q-3-2-6 0" fill="${c2 === c1 ? shade(c1, 40) : c2}"/><circle cx="9" cy="3" r="0.9" fill="#d8b44a"/></pattern>`; break;
    // Studio prints: drawn in the colorway's second color, or a lighter or darker shade of a one-color piece
    case 'dots': case 'stripes': case 'checks': case 'zigzag': {
      const light = [1, 3, 5].reduce((s, i) => s + parseInt(c1.slice(i, i + 2), 16), 0) > 420;
      const a = colors[1] || shade(c1, light ? -45 : 45);
      body = {
        dots: `<pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1.7" fill="${a}"/><circle cx="7.5" cy="7.5" r="1.7" fill="${a}"/></pattern>`,
        stripes: `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse"><rect x="0" y="0" width="3" height="8" fill="${a}"/></pattern>`,
        checks: `<pattern id="${id}" width="12" height="12" patternUnits="userSpaceOnUse"><rect x="0" y="0" width="6" height="6" fill="${a}" opacity="0.8"/><rect x="6" y="6" width="6" height="6" fill="${a}" opacity="0.8"/></pattern>`,
        zigzag: `<pattern id="${id}" width="12" height="8" patternUnits="userSpaceOnUse"><path d="M0 6L3 2L6 6L9 2L12 6" fill="none" stroke="${a}" stroke-width="1.6"/></pattern>`,
      }[tex];
      break;
    }
    default: return null;
  }
  return { id, body };
}

// ---------- figure ----------

export function baseDefs(uid) {
  return [
    `<linearGradient id="${uid}-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.06"/><stop offset="0.55" stop-color="#000000" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity="0.16"/></linearGradient>`,
    `<linearGradient id="${uid}-sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset="0.32" stop-color="#ffffff" stop-opacity="0.16"/><stop offset="0.6" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity="0.16"/></linearGradient>`,
  ];
}

// Turns a garment's parts into SVG markup, grouped by draw layer.
export function pushParts(parts, colors, uid, groups, addDef) {
  for (const pt of parts) {
    const extra = {};
    if (pt.stroke) { extra.stroke = pt.stroke; extra['stroke-width'] = pt.strokeWidth || 1; }
    if (pt.dash) extra['stroke-dasharray'] = pt.dash;
    if (pt.line) { extra['stroke-linecap'] = 'round'; groups[pt.group].push(pathEl(pt.d, 'none', extra)); continue; }
    if (pt.opacity) extra.opacity = pt.opacity;
    if (!pt.stroke && pt.fill && pt.fill[0] === '#') { extra.stroke = shade(pt.fill, -38); extra['stroke-width'] = 0.7; }
    groups[pt.group].push(pathEl(pt.d, pt.fill, extra));
    if (pt.tex) {
      const td = texDefs(uid, pt.tex, colors);
      if (td) { addDef(td); groups[pt.group].push(pathEl(pt.d, `url(#${td.id})`, pt.opacity ? { opacity: pt.opacity } : {})); }
    }
    if (!pt.noSheen && pt.fill && pt.fill[0] === '#') {
      groups[pt.group].push(pathEl(pt.d, `url(#${uid}-sheen)`));
      if (pt.group !== 'head' && pt.group !== 'hand') groups[pt.group].push(pathEl(pt.d, `url(#${uid}-shade)`));
    }
  }
}

// look: [{ id, cw, alt? }] (alt: Studio-only hem and sleeve changes). Returns { svg, layers, garments } where garments holds each item's generator output.
export function renderFigure({ avatar, look = [], pose = 'standing', uid = 'f', spin = false, costume = [] }) {
  const p = poseFor(avatar, pose);
  const rg = rig(avatar.body, p, avatar.prosthetic);
  const defs = [];
  const seenDefs = new Set();
  const addDef = (d) => { if (d && !seenDefs.has(d.id)) { seenDefs.add(d.id); defs.push(d.body); } };
  defs.push(...baseDefs(uid));
  const groups = Object.fromEntries(GROUP_ORDER.map((g) => [g, []]));
  const garments = [];
  const costumeItems = costume.map((c, i) => ({ e: { id: `costume-${i}` }, item: { id: `costume-${i}`, slot: c.slot || 'top', layer: c.layer ?? 5, art: c.art, colorways: [{ id: 'c', colors: [] }] }, colors: c.colors }));
  const sorted = [...look].map((e) => ({ e, item: ITEMS_BY_ID[e.id] })).filter((x) => x.item).concat(costumeItems).sort((a, b) => a.item.layer - b.item.layer || (a.item.id < b.item.id ? -1 : 1));
  for (const { e, item, colors: given } of sorted) {
    const colors = given || colorsFor(item, e.cw);
    const g = garment(rg, altered(item, e.alt), colors, avatar);
    garments.push({ id: item.id, slot: item.slot, ...g });
    if (g.conflict) continue;
    pushParts(g.parts, colors, uid, groups, addDef);
  }
  const hb = hairBack(rg, avatar, uid);
  const hf = hairFront(rg, avatar, uid);
  defs.push(hb.defs, hf.defs);
  const out = [];
  out.push(groundShadow(rg));
  out.push(...chairBack(rg));
  out.push(...stoolParts(rg));
  out.push(...hb.parts);
  out.push(...groups.back);
  out.push(...bodyParts(rg, avatar));
  out.push(...groups.legwear);
  out.push(...groups.body);
  out.push(...chairWheels(rg, spin));
  out.push(...armSkin(rg, { rgb: skinRgb(avatar) }));
  out.push(...groups.sleeve);
  out.push(...groups.over);
  out.push(...handSkin(rg, { rgb: skinRgb(avatar) }));
  out.push(...groups.hand);
  out.push(...headParts(rg, avatar, uid));
  out.push(...hf.parts);
  out.push(...coveringFront(rg, avatar, uid));
  if (avatar.glasses) out.push(...glassesParts(rg));
  if (avatar.hearingAids) out.push(...hearingAidParts(rg, avatar));
  out.push(...groups.head);
  const svg = `<defs>${defs.join('')}</defs>${out.join('')}`;
  return { svg, rig: rg, garments, pose: p };
}

function groundShadow(rg) {
  const w = rg.chair ? rg.chair.innerHW + 26 : rg.seated ? rg.hw.hip + 14 : rg.hw.hip + 26;
  return `<ellipse cx="${rg.cx}" cy="${rg.floor + 1}" rx="${w.toFixed(1)}" ry="7" fill="rgba(35,20,40,0.18)"/>`;
}

function skinRgb(avatar) {
  return (SKIN_TONES.find((s) => s.id === avatar.skin) || SKIN_TONES[4]).rgb;
}

export function figureSvg(opts, { width = VIEW.w, height = VIEW.h, title = '', viewBox = `${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}` } = {}) {
  const f = renderFigure(opts);
  const t = title ? `<title>${escapeXml(title)}</title>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${width}" height="${height}" role="img"${title ? ` aria-label="${escapeXml(title)}"` : ''}>${t}${f.svg}</svg>`;
}

export function escapeXml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
