// The person: body, face, hair, head coverings, glasses, hearing aids, prosthetic leg and wheelchair.
// Everything is drawn from the rig's landmarks; nothing here changes them.
import { P, smoothPath, polyPath, ellipsePts, mirrorX } from './geom.js';
import { CX, FLOOR, armPolygon, torsoOutline } from './bodies.js';
import { SKIN_TONES, HAIR_COLORS } from '../content/identity.js';
import { SWATCHES } from '../content/swatches.js';

const PROS_SOCKET = '#4a4f5a';
const PROS_PYLON = '#aab1bb';
const PROS_SHELL = '#d9d0c5';

export function skin(id) {
  return SKIN_TONES.find((s) => s.id === id) || SKIN_TONES[4];
}

const el = (tag, attrs) => `<${tag} ${Object.entries(attrs).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`;
export const pathEl = (d, fill, extra = {}) => el('path', { d, fill, ...extra });

// ---------- Hair ----------

// Hair silhouette (closed point list) and its top, for a style and volume.
export function hairShape(rg, style, volume) {
  const h = rg.head;
  const v = volume;
  const cx = h.cx;
  if (style === 'shaved') {
    return { pts: ellipsePts(cx, h.cy - 2, h.rx + 1.5, h.ry + 0.5, 24, Math.PI * 1.02, Math.PI * 1.98), top: h.top - 1, kind: 'cap', hw: h.rx + 1.5 };
  }
  if (style === 'coils' || style === 'twists') {
    const rx = h.rx + [5, 12, 22][v];
    const ry = h.ry + [3, 9, 18][v];
    const cy = h.cy - [5, 7, 10][v] + (style === 'twists' ? 3 : 0);
    const pts = ellipsePts(cx, cy, rx, ry, 30);
    return { pts, top: cy - ry, kind: style, hw: rx, cy, rx, ry };
  }
  // Long styles: a cap over the head plus a fall to a length.
  const len = {
    locs: [rg.head.chin + 6, rg.y.shoulder + 26, rg.y.bust + 24],
    braids: [rg.head.chin + 4, rg.y.shoulder + 24, rg.y.waist + 10],
    waves: [rg.head.chin + 2, rg.y.shoulder + 14, rg.y.bust + 18],
    straight: [rg.head.chin, rg.y.shoulder + 12, rg.y.bust + 20],
  }[style][v];
  const spread = h.rx + [5, 8, 12][v] + (style === 'locs' ? 3 : 0);
  const crown = h.top - [3, 5, 8][v];
  const right = [
    P(cx, crown),
    P(cx + spread * 0.72, crown + 6),
    P(cx + spread, h.cy - 8),
    P(cx + spread + (style === 'waves' ? 3 : 1), h.cy + 16),
    P(cx + spread + (v ? 4 : 0), Math.min(len, h.chin + 30)),
    P(cx + spread - 2 + v * 3, len),
    P(cx + h.rx - 6, len - 2),
    P(cx + h.rx - 5, h.cy + 4),
  ];
  const left = mirrorX(right.slice(1), cx).reverse();
  return { pts: [...right, ...left.slice(0, -1)], top: crown, kind: style, hw: spread, len };
}

function hairTexture(style, color, uid) {
  // pattern overlays for texture
  const dark = 'rgba(0,0,0,0.22)';
  const light = 'rgba(255,255,255,0.12)';
  const id = `${uid}-hair-${style}`;
  if (style === 'coils') return { id, defs: `<pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="2.3" fill="none" stroke="${dark}" stroke-width="1.1"/></pattern>` };
  if (style === 'twists') return { id, defs: `<pattern id="${id}" width="8" height="9" patternUnits="userSpaceOnUse"><path d="M2 1Q6 3 2 5Q6 7 2 9" fill="none" stroke="${dark}" stroke-width="1.2"/></pattern>` };
  if (style === 'locs') return { id, defs: `<pattern id="${id}" width="6" height="10" patternUnits="userSpaceOnUse"><path d="M3 0V10" stroke="${dark}" stroke-width="1.6"/><path d="M1.2 5h3.6" stroke="${light}" stroke-width="0.8"/></pattern>` };
  if (style === 'braids') return { id, defs: `<pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 0L3 3L6 0M0 3L3 6L6 3" fill="none" stroke="${dark}" stroke-width="0.9"/></pattern>` };
  if (style === 'waves') return { id, defs: `<pattern id="${id}" width="10" height="6" patternUnits="userSpaceOnUse"><path d="M0 3Q2.5 0 5 3T10 3" fill="none" stroke="${dark}" stroke-width="0.9"/></pattern>` };
  if (style === 'straight') return { id, defs: `<pattern id="${id}" width="4" height="12" patternUnits="userSpaceOnUse"><path d="M2 0V12" stroke="${light}" stroke-width="0.7"/></pattern>` };
  return { id, defs: `<pattern id="${id}" width="3" height="3" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="0.5" fill="${dark}"/></pattern>` };
  void color;
}

// ---------- Coverings ----------

// The covering's outline and the headwear anchor it creates. scaleV grows a turban or wrap over fuller hair.
export function coveringShape(rg, covering, volume) {
  const h = rg.head;
  const s = 1 + 0.08 * volume;
  if (covering === 'hijab') {
    const head = ellipsePts(h.cx, h.cy - 1, h.rx + 6, h.ry + 6, 28, Math.PI * 0.85, Math.PI * 2.15);
    const sh = rg.hw.shoulder;
    const drapeR = [
      P(h.cx + h.rx + 4, h.cy + 18),
      P(h.cx + rg.hw.neck + 10, rg.neck.base - 2),
      P(h.cx + sh * 0.92, rg.y.shoulder + 6),
      P(h.cx + sh * 0.86, rg.y.shoulder + 26),
      P(h.cx + Math.min(sh, rg.hw.bust) * 0.55, rg.y.bust - 2),
      P(h.cx, rg.y.bust + 4),
    ];
    const drapeL = mirrorX(drapeR.slice(0, -1), h.cx).reverse();
    const pts = [...head, ...drapeR, ...drapeL];
    return { pts, top: h.top - 6, band: h.cy - 18, bandHW: h.rx + 6, faceOpening: { cx: h.cx, cy: h.cy + 2.5, rx: h.rx - 4, ry: h.ry - 5 } };
  }
  if (covering === 'turban') {
    const top = h.top - 15 * s;
    const right = [P(h.cx, top), P(h.cx + 18 * s, top + 3), P(h.cx + (h.rx + 7) * s, h.cy - 18), P(h.cx + h.rx + 4, h.cy - 6), P(h.cx + h.rx - 2, h.cy - 4), P(h.cx, h.cy - 9)];
    const left = mirrorX(right.slice(1, -1), h.cx).reverse();
    return { pts: [...right, ...left], top, band: h.cy - 14, bandHW: (h.rx + 7) * s, folds: true };
  }
  if (covering === 'headwrap') {
    const top = h.top - 11 * s;
    const right = [P(h.cx, top), P(h.cx + 17 * s, top + 2), P(h.cx + (h.rx + 5) * s, h.cy - 16), P(h.cx + h.rx + 2, h.cy - 5), P(h.cx + h.rx - 3, h.cy - 4), P(h.cx, h.cy - 10)];
    const left = mirrorX(right.slice(1, -1), h.cx).reverse();
    return { pts: [...right, ...left], top: top - 12, band: h.cy - 13, bandHW: (h.rx + 5) * s, knot: { cx: h.cx + 4, cy: top - 1 } };
  }
  return null;
}

// Where headwear sits: top of hair or covering, the band line and the band half-width.
export function headAnchor(rg, avatar) {
  const h = rg.head;
  if (avatar.covering !== 'none') {
    const c = coveringShape(rg, avatar.covering, avatar.volume);
    return { top: c.top, band: c.band, hw: c.bandHW, covering: avatar.covering };
  }
  const hs = hairShape(rg, avatar.hair, avatar.volume);
  if (hs.kind === 'coils' || hs.kind === 'twists') {
    // the hat sits on the hair: band where the silhouette is about 88% of its half-width
    const band = hs.cy - hs.ry * 0.48;
    return { top: hs.top, band, hw: hs.rx * 0.88, covering: 'none' };
  }
  return { top: hs.top, band: h.cy - 16, hw: Math.max(h.rx + 3, hs.hw - 2), covering: 'none' };
}

// ---------- Body ----------

function legParts(rg, leg, tone) {
  const out = [];
  if (!leg.prosthetic) {
    const poly = [...leg.outer, ...leg.inner.slice().reverse()];
    out.push(pathEl(smoothPath(poly, true, 0.35), tone.rgb, { stroke: tone.shade, 'stroke-width': 0.6 }));
    out.push(pathEl(footPath(leg.foot), tone.rgb, { stroke: tone.shade, 'stroke-width': 0.6 }));
    return out;
  }
  // Prosthetic: residual limb to just above the knee, a socket, a pylon and a foot shell.
  const cut = leg.knee.y - 10;
  const keep = (pts) => pts.filter((p) => p.y <= cut);
  const o = keep(leg.outer);
  const i = keep(leg.inner);
  const kx = leg.knee.x;
  const poly = [...o, P(kx + (leg.outer[2].x - kx) * 0.95, cut), P(kx - (kx - leg.inner[2].x) * 0.95, cut), ...i.reverse()];
  out.push(pathEl(smoothPath(poly, true, 0.35), tone.rgb));
  const sw = leg.kneeHW + 2;
  const sockBot = leg.knee.y + 26;
  out.push(pathEl(smoothPath([P(kx - sw, cut - 6), P(kx + sw, cut - 6), P(kx + sw - 2, leg.knee.y + 10), P(kx + 5, sockBot), P(kx - 5, sockBot), P(kx - sw + 2, leg.knee.y + 10)], true, 0.3), PROS_SOCKET));
  const ax = leg.ankle.x;
  out.push(pathEl(polyPath([P(kx - 2.6, sockBot - 2), P(kx + 2.6, sockBot - 2), P(ax + 2.6, leg.ankle.y - 2), P(ax - 2.6, leg.ankle.y - 2)]), PROS_PYLON));
  out.push(el('rect', { x: (ax - 4).toFixed(1), y: (leg.ankle.y - 5).toFixed(1), width: 8, height: 5, rx: 1.5, fill: '#7d848f' }));
  out.push(pathEl(footPath(leg.foot), PROS_SHELL));
  return out;
}

export function footPath(f) {
  const top = f.top - 2;
  const pts = [P(f.cx - f.hw * 0.62, top), P(f.cx + f.hw * 0.62, top), P(f.cx + f.hw, f.bottom - 4), P(f.cx + f.hw * 0.7, f.bottom), P(f.cx - f.hw * 0.7, f.bottom), P(f.cx - f.hw, f.bottom - 4)];
  return smoothPath(pts, true, 0.4);
}

function skinShade(rgb) {
  const t = SKIN_TONES.find((x) => x.rgb === rgb);
  return t ? t.shade : rgb;
}

export function armSkin(rg, tone) {
  return ['L', 'R'].map((s) => pathEl(smoothPath(armPolygon(rg.arms[s], s), true, 0.35), tone.rgb, { stroke: skinShade(tone.rgb), 'stroke-width': 0.6 }));
}

export function handPts(arm) {
  const h = arm.hand;
  const dx = arm.wrist.x - arm.elbow.x;
  const dy = arm.wrist.y - arm.elbow.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len; const uy = dy / len; // along the forearm
  const nx = -uy; const ny = ux;
  const at = (a, b) => P(arm.wrist.x + ux * a + nx * b, arm.wrist.y + uy * a + ny * b);
  const inner = Math.sign((CX - arm.wrist.x) * nx + 0.0001) || 1; // the thumb faces the body
  const w = h.rx;
  const L = h.ry * 1.9;
  const side = (sg) => (sg === inner
    ? [at(3, sg * (w + 0.4)), at(7, sg * (w + 2.4)), at(10.5, sg * (w + 1.2)), at(L * 0.75, sg * w * 0.8)]
    : [at(4, sg * (w + 0.2)), at(L * 0.72, sg * w * 0.85)]);
  return [at(-1.5, w * 0.82), ...side(1), at(L, w * 0.15), at(L, -w * 0.15), ...side(-1).reverse(), at(-1.5, -w * 0.82)];
}

export function handSkin(rg, tone) {
  return ['L', 'R'].map((s) => pathEl(smoothPath(handPts(rg.arms[s]), true, 0.42), tone.rgb, { stroke: tone.shade, 'stroke-width': 0.6 }));
}

export function bodyParts(rg, avatar) {
  const tone = skin(avatar.skin);
  const out = [];
  out.push(...legParts(rg, rg.legs.L, tone));
  out.push(...legParts(rg, rg.legs.R, tone));
  const n = rg.neck;
  out.push(pathEl(polyPath([P(CX - n.hw, n.top), P(CX + n.hw, n.top), P(CX + n.hw + 1, n.base + 4), P(CX - n.hw - 1, n.base + 4)]), tone.shade));
  out.push(pathEl(smoothPath(torsoOutline(rg), true, 0.3), tone.rgb));
  out.push(...baseLayer(rg));
  return out;
}

// A plain neutral base layer (bandeau and shorts), drawn under every outfit. It is part of the person, not a
// wardrobe item, and it is never scored. It keeps an unstyled figure from reading as unclothed.
const BASE = '#cfc6bd';
function baseLayer(rg) {
  const w = (y) => {
    const pts = rg.torsoRight;
    if (y <= pts[0].y) return pts[0].x - CX;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]; const b = pts[i + 1];
      if (y >= a.y && y <= b.y) return a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y || 1) - CX;
    }
    return pts.at(-1).x - CX;
  };
  const b0 = rg.y.bust - 6;
  const b1 = rg.y.bust + 11;
  const band = [P(CX - w(b0) - 0.6, b0), P(CX + w(b0) + 0.6, b0), P(CX + w(b1) + 0.6, b1), P(CX - w(b1) - 0.6, b1)];
  const out = [pathEl(smoothPath(band, true, 0.2), BASE)];
  const top = rg.y.hip - 14;
  const legs = [rg.legs.L, rg.legs.R];
  const shortsDepth = rg.seated ? 12 : 22;
  for (const leg of legs) {
    const side = leg.knee.x > CX ? 1 : -1;
    const y1 = rg.y.crotch + shortsDepth;
    const outerAt = (y) => {
      const e = leg.outer;
      for (let i = 0; i < e.length - 1; i++) if (y >= e[i].y && y <= e[i + 1].y) return e[i].x + ((e[i + 1].x - e[i].x) * (y - e[i].y)) / (e[i + 1].y - e[i].y || 1);
      return e.at(-1).x;
    };
    const innerAt = (y) => {
      const e = leg.inner;
      for (let i = 0; i < e.length - 1; i++) if (y >= e[i].y && y <= e[i + 1].y) return e[i].x + ((e[i + 1].x - e[i].x) * (y - e[i].y)) / (e[i + 1].y - e[i].y || 1);
      return e.at(-1).x;
    };
    out.push(pathEl(polyPath([P(CX, top), P(CX + side * (w(top) + 0.6), top), P(CX + side * (rg.hw.hip + 0.6), rg.y.hip), P(outerAt(y1) + side * 0.6, y1), P(innerAt(y1) - side * 0.4, y1), P(CX, rg.y.crotch)]), BASE));
  }
  return out;
}

// ---------- Head and face ----------

export function headParts(rg, avatar, uid) {
  const tone = skin(avatar.skin);
  const h = rg.head;
  const out = [];
  if (avatar.covering === 'hijab') {
    const c = coveringShape(rg, 'hijab', avatar.volume);
    const col = SWATCHES[avatar.coveringColor].rgb;
    out.push(pathEl(smoothPath(c.pts, true, 0.4), col));
    out.push(pathEl(smoothPath(c.pts, true, 0.4), `url(#${uid}-sheen)`));
    const f = c.faceOpening;
    out.push(el('ellipse', { cx: f.cx, cy: f.cy.toFixed(1), rx: f.rx + 1, ry: f.ry + 1, fill: 'rgba(0,0,0,0.18)' }));
    out.push(el('ellipse', { cx: f.cx, cy: f.cy.toFixed(1), rx: f.rx, ry: f.ry, fill: tone.rgb }));
  } else {
    for (const s of [-1, 1]) out.push(el('ellipse', { cx: (h.cx + s * (h.rx - 0.5)).toFixed(1), cy: (h.cy + 2).toFixed(1), rx: 3.6, ry: 6, fill: tone.shade }));
    out.push(el('ellipse', { cx: h.cx, cy: h.cy.toFixed(1), rx: h.rx, ry: h.ry, fill: tone.rgb }));
  }
  out.push(...faceParts(rg, tone, avatar));
  return out;
}

function faceParts(rg, tone, avatar) {
  const h = rg.head;
  const y = h.cy + 1;
  const out = [];
  const brow = avatar && avatar.covering === 'none' ? shadeHex(HAIR_COLORS[avatar.hairColor] || '#2b1d16', -10) : '#2b1d16';
  const lid = shadeHex(tone.rgb, -45);
  for (const s of [-1, 1]) {
    const ex = h.cx + s * 8.2;
    // eye: white, iris, pupil, highlight, upper lid
    out.push(pathEl(`M${(ex - 3.9).toFixed(1)} ${y.toFixed(1)}Q${ex.toFixed(1)} ${(y - 3.8).toFixed(1)} ${(ex + 3.9).toFixed(1)} ${y.toFixed(1)}Q${ex.toFixed(1)} ${(y + 3).toFixed(1)} ${(ex - 3.9).toFixed(1)} ${y.toFixed(1)}Z`, '#fbf8f4'));
    out.push(el('circle', { cx: (ex + s * 0.2).toFixed(1), cy: (y - 0.2).toFixed(1), r: 2.3, fill: '#4a2c1a' }));
    out.push(el('circle', { cx: (ex + s * 0.2).toFixed(1), cy: (y - 0.2).toFixed(1), r: 1.2, fill: '#120b08' }));
    out.push(el('circle', { cx: (ex + s * 0.2 + 0.9).toFixed(1), cy: (y - 1.2).toFixed(1), r: 0.75, fill: '#ffffff' }));
    out.push(pathEl(`M${(ex - 4.2).toFixed(1)} ${(y + 0.2).toFixed(1)}Q${ex.toFixed(1)} ${(y - 4.4).toFixed(1)} ${(ex + 4.2).toFixed(1)} ${(y + 0.1).toFixed(1)}`, 'none', { stroke: lid, 'stroke-width': 1.3, 'stroke-linecap': 'round' }));
    out.push(pathEl(`M${(ex + s * 3.8).toFixed(1)} ${(y - 0.6).toFixed(1)}l${(s * 1.4).toFixed(1)} -1.2`, 'none', { stroke: lid, 'stroke-width': 1, 'stroke-linecap': 'round' }));
    // brow
    out.push(pathEl(`M${(ex - 4.4).toFixed(1)} ${(y - 6.6).toFixed(1)}Q${(ex + s * 0.6).toFixed(1)} ${(y - 9.6).toFixed(1)} ${(ex + 4.6 * 1).toFixed(1)} ${(y - 7).toFixed(1)}`, 'none', { stroke: brow, 'stroke-width': 1.8, 'stroke-linecap': 'round' }));
    // cheek
    out.push(el('ellipse', { cx: (h.cx + s * 12).toFixed(1), cy: (y + 9.5).toFixed(1), rx: 3.6, ry: 2.3, fill: 'rgba(214,92,104,0.16)' }));
  }
  // nose
  out.push(pathEl(`M${(h.cx - 0.6).toFixed(1)} ${(y + 3).toFixed(1)}Q${(h.cx + 2.6).toFixed(1)} ${(y + 9).toFixed(1)} ${(h.cx + 0.2).toFixed(1)} ${(y + 10).toFixed(1)}`, 'none', { stroke: shadeHex(tone.rgb, -22), 'stroke-width': 1.3, 'stroke-linecap': 'round' }));
  out.push(el('ellipse', { cx: (h.cx - 2.2).toFixed(1), cy: (y + 10.4).toFixed(1), rx: 1.1, ry: 0.7, fill: shadeHex(tone.rgb, -35) }));
  out.push(el('ellipse', { cx: (h.cx + 2.2).toFixed(1), cy: (y + 10.4).toFixed(1), rx: 1.1, ry: 0.7, fill: shadeHex(tone.rgb, -35) }));
  // lips: a gentle smile
  const lip = mixHex(shadeHex(tone.rgb, -28), '#b5445a', 0.35);
  const my = y + 15.2;
  out.push(pathEl(`M${(h.cx - 6).toFixed(1)} ${my.toFixed(1)}Q${(h.cx - 3).toFixed(1)} ${(my - 1.8).toFixed(1)} ${h.cx.toFixed(1)} ${(my - 0.8).toFixed(1)}Q${(h.cx + 3).toFixed(1)} ${(my - 1.8).toFixed(1)} ${(h.cx + 6).toFixed(1)} ${my.toFixed(1)}Q${h.cx.toFixed(1)} ${(my + 5).toFixed(1)} ${(h.cx - 6).toFixed(1)} ${my.toFixed(1)}Z`, lip));
  out.push(pathEl(`M${(h.cx - 5.6).toFixed(1)} ${(my + 0.2).toFixed(1)}Q${h.cx.toFixed(1)} ${(my + 1.9).toFixed(1)} ${(h.cx + 5.6).toFixed(1)} ${(my + 0.2).toFixed(1)}`, 'none', { stroke: shadeHex(lip, -35), 'stroke-width': 0.8 }));
  out.push(el('ellipse', { cx: (h.cx + 1).toFixed(1), cy: (my + 2.4).toFixed(1), rx: 1.8, ry: 0.6, fill: 'rgba(255,255,255,0.22)' }));
  return out;
}

export function shadeHex(hex, amt) {
  if (!hex || hex[0] !== '#') return hex;
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + (amt / 100) * (amt > 0 ? 255 - c : c))));
  return `#${((f((n >> 16) & 255) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0')}`;
}

export function mixHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16); const pb = parseInt(b.slice(1), 16);
  const ch = (x, sh) => (x >> sh) & 255;
  const m = (sh) => Math.round(ch(pa, sh) + (ch(pb, sh) - ch(pa, sh)) * t);
  return `#${((m(16) << 16) | (m(8) << 8) | m(0)).toString(16).padStart(6, '0')}`;
}

function strandPath(x, y0, y1, w) {
  return `M${(x - w / 2).toFixed(1)} ${y0.toFixed(1)}L${(x - w / 2).toFixed(1)} ${(y1 - w / 2).toFixed(1)}Q${x.toFixed(1)} ${(y1 + w * 0.6).toFixed(1)} ${(x + w / 2).toFixed(1)} ${(y1 - w / 2).toFixed(1)}L${(x + w / 2).toFixed(1)} ${y0.toFixed(1)}Z`;
}

function wavyPts(hs, rg) {
  // add a gentle wave to the long outline
  return hs.pts.map((p, i) => (p.y > rg.head.cy - 4 ? P(p.x + Math.sin(i * 1.7) * 2.2, p.y) : p));
}

export function hairBack(rg, avatar, uid) {
  if (avatar.covering !== 'none') return { parts: [], defs: '' };
  const hs = hairShape(rg, avatar.hair, avatar.volume);
  const col = HAIR_COLORS[avatar.hairColor];
  const tex = hairTexture(avatar.hair, col, uid);
  if (hs.kind === 'cap') return { parts: [], defs: tex.defs };
  const h = rg.head;
  const dark = 'rgba(0,0,0,0.28)';
  const parts = [];
  if (hs.kind === 'locs' || hs.kind === 'braids') {
    const w = hs.kind === 'locs' ? 5.4 : 3.6;
    const step = hs.kind === 'locs' ? 4.6 : 3.4;
    const cap = ellipsePts(h.cx, h.cy - 2, h.rx + 3 + avatar.volume, h.ry + 4, 24, Math.PI, Math.PI * 2);
    parts.push(pathEl(smoothPath([...cap, P(h.cx + h.rx + 3, h.cy + 8), P(h.cx - h.rx - 3, h.cy + 8)], true, 0.4), col));
    let i = 0;
    for (let x = h.cx - hs.hw + w / 2; x <= h.cx + hs.hw - w / 2 + 0.1; x += step, i++) {
      const jitter = ((i * 37) % 7) - 3;
      const d = strandPath(x, h.cy - 12, hs.len + jitter, w);
      parts.push(pathEl(d, col, { stroke: dark, 'stroke-width': 0.6 }));
      parts.push(pathEl(d, `url(#${tex.id})`));
      if (hs.kind === 'braids') parts.push(el('circle', { cx: x.toFixed(1), cy: (hs.len + jitter - 1).toFixed(1), r: 1.6, fill: '#d6b25c' }));
    }
    return { parts, defs: tex.defs };
  }
  const pts = hs.kind === 'waves' ? wavyPts(hs, rg) : hs.pts;
  const d = smoothPath(pts, true, 0.45);
  parts.push(pathEl(d, col, { stroke: dark, 'stroke-width': 0.7 }), pathEl(d, `url(#${tex.id})`));
  if (hs.kind === 'twists') {
    // clusters of two-strand twists over the silhouette
    for (let yy = hs.cy - hs.ry + 5; yy < hs.cy + hs.ry - 3; yy += 7) {
      const span = Math.sqrt(Math.max(0, 1 - ((yy - hs.cy) / hs.ry) ** 2)) * hs.rx - 3;
      for (let xx = h.cx - span; xx <= h.cx + span; xx += 6) parts.push(el('ellipse', { cx: xx.toFixed(1), cy: yy.toFixed(1), rx: 2.1, ry: 3.3, fill: 'none', stroke: dark, 'stroke-width': 0.9 }));
    }
  }
  return { parts, defs: tex.defs };
}

export function stoolParts(rg) {
  if (rg.pose !== 'seated') return [];
  const w = rg.hw.hip + 6;
  const top = rg.y.hip + 8;
  const out = [pathEl(polyPath([P(CX - w, top), P(CX + w, top), P(CX + w - 2, top + 9), P(CX - w + 2, top + 9)]), '#8b6b4b')];
  for (const s of [-1, 1]) out.push(pathEl(polyPath([P(CX + s * (w - 6), top + 8), P(CX + s * (w - 2), top + 8), P(CX + s * (w + 2), FLOOR), P(CX + s * (w - 2), FLOOR)]), '#6f5238'));
  out.push(pathEl(polyPath([P(CX - w + 4, FLOOR - 40), P(CX + w - 4, FLOOR - 40), P(CX + w - 4, FLOOR - 37), P(CX - w + 4, FLOOR - 37)]), '#6f5238'));
  return out;
}

// Hair over the head: the silhouette clipped to the region above the hairline (a mask, so the face stays clear).
export function hairFront(rg, avatar, uid) {
  if (avatar.covering !== 'none') return { parts: [], defs: '' };
  const h = rg.head;
  const hs = hairShape(rg, avatar.hair, avatar.volume);
  const col = HAIR_COLORS[avatar.hairColor];
  const clipId = `${uid}-hairline`;
  const line = h.cy - (hs.kind === 'cap' ? 12 : 9);
  const clip = `<clipPath id="${clipId}"><path d="M0 0H240V${line.toFixed(1)}Q${h.cx} ${(line - 9).toFixed(1)} 0 ${line.toFixed(1)}Z"/></clipPath>`;
  const capPts = hs.kind === 'cap' || hs.kind === 'coils' || hs.kind === 'twists' ? hs.pts : ellipsePts(h.cx, h.cy - 1, h.rx + 2.5 + avatar.volume, h.ry + 3 + avatar.volume * 1.5, 28);
  const d = smoothPath(capPts, true, 0.45);
  const tex = `${uid}-hair-${avatar.hair}`;
  const topY = hs.kind === 'coils' || hs.kind === 'twists' ? hs.top : h.top - 3 - avatar.volume * 1.5;
  const sw = (hs.kind === 'coils' || hs.kind === 'twists' ? hs.rx : h.rx) * 0.55;
  const shine = hs.kind === 'cap' ? '' : pathEl(`M${(h.cx - sw).toFixed(1)} ${(topY + 8).toFixed(1)}Q${h.cx.toFixed(1)} ${(topY + 3).toFixed(1)} ${(h.cx + sw * 0.9).toFixed(1)} ${(topY + 7).toFixed(1)}`, 'none', { stroke: 'rgba(255,255,255,0.2)', 'stroke-width': 2.4, 'stroke-linecap': 'round' });
  const parts = [`<g clip-path="url(#${clipId})">${pathEl(d, col)}${pathEl(d, `url(#${tex})`)}${shine}</g>`];
  if (['locs', 'braids', 'waves', 'straight'].includes(hs.kind)) {
    // hair falling in front of the shoulders, framing the face
    const len = Math.max(h.chin - 2, hs.len - 6);
    for (const sg of [-1, 1]) {
      if (hs.kind === 'locs' || hs.kind === 'braids') {
        const w = hs.kind === 'locs' ? 5.4 : 3.6;
        const n = avatar.volume === 0 ? 2 : 3;
        for (let k = 0; k < n; k++) {
          const x = h.cx + sg * (h.rx - 3 + k * (w - 0.6));
          const d = strandPath(x, h.cy - 14, len - k * 3, w);
          parts.push(pathEl(d, col, { stroke: 'rgba(0,0,0,0.28)', 'stroke-width': 0.6 }), pathEl(d, `url(#${tex})`));
          if (hs.kind === 'braids') parts.push(el('circle', { cx: x.toFixed(1), cy: (len - k * 3 - 1).toFixed(1), r: 1.6, fill: '#d6b25c' }));
        }
      } else {
        const xin = h.cx + sg * (h.rx - 5);
        const xout = h.cx + sg * (hs.hw + 0.5);
        const pts = [P(xin, h.cy - 16), P(xout, h.cy - 4), P(xout + sg * 1.5, (h.cy + len) / 2), P(xout + sg * 1, len), P(xin + sg * 5, len - 3), P(xin + sg * 1, h.cy + 14)];
        const wp = hs.kind === 'waves' ? pts.map((q, i) => (i > 1 && i < 4 ? P(q.x + sg * Math.sin(i * 2.1) * 2.5, q.y) : q)) : pts;
        parts.push(pathEl(smoothPath(wp, true, 0.4), col, { stroke: 'rgba(0,0,0,0.25)', 'stroke-width': 0.6 }), pathEl(smoothPath(wp, true, 0.4), `url(#${tex})`));
      }
    }
  }
  return { parts, defs: clip };
}

export function coveringFront(rg, avatar, uid) {
  if (avatar.covering !== 'turban' && avatar.covering !== 'headwrap') return [];
  const c = coveringShape(rg, avatar.covering, avatar.volume);
  const col = SWATCHES[avatar.coveringColor].rgb;
  const out = [pathEl(smoothPath(c.pts, true, 0.45), col), pathEl(smoothPath(c.pts, true, 0.45), `url(#${uid}-sheen)`)];
  const h = rg.head;
  if (c.folds) {
    for (let i = 0; i < 3; i++) {
      const y0 = h.cy - 8 - i * 7;
      out.push(pathEl(`M${(h.cx - 22).toFixed(1)} ${(y0 - 2).toFixed(1)}Q${h.cx} ${(y0 - 14 - i * 2).toFixed(1)} ${(h.cx + 24).toFixed(1)} ${(y0 - 6).toFixed(1)}`, 'none', { stroke: 'rgba(0,0,0,0.2)', 'stroke-width': 1.3 }));
    }
  }
  if (c.knot) {
    const k = c.knot;
    out.push(pathEl(smoothPath([P(k.cx, k.cy + 4), P(k.cx - 14, k.cy - 10), P(k.cx - 4, k.cy - 14), P(k.cx, k.cy - 2)], true, 0.5), col, { stroke: 'rgba(0,0,0,0.18)', 'stroke-width': 1 }));
    out.push(pathEl(smoothPath([P(k.cx, k.cy + 4), P(k.cx + 15, k.cy - 9), P(k.cx + 6, k.cy - 15), P(k.cx, k.cy - 2)], true, 0.5), col, { stroke: 'rgba(0,0,0,0.18)', 'stroke-width': 1 }));
    out.push(pathEl(`M${(h.cx - 20).toFixed(1)} ${(h.cy - 12).toFixed(1)}Q${h.cx} ${(h.cy - 24).toFixed(1)} ${(h.cx + 22).toFixed(1)} ${(h.cy - 13).toFixed(1)}`, 'none', { stroke: 'rgba(0,0,0,0.18)', 'stroke-width': 1.2 }));
  }
  return out;
}

export function glassesParts(rg) {
  const h = rg.head;
  const y = h.cy + 1;
  const out = [];
  for (const s of [-1, 1]) {
    out.push(el('rect', { x: (h.cx + s * 8 - 5.6).toFixed(1), y: (y - 4.2).toFixed(1), width: 11.2, height: 8.4, rx: 3, fill: 'rgba(200,225,240,0.18)', stroke: '#2a2f3a', 'stroke-width': 1.6 }));
    out.push(pathEl(`M${(h.cx + s * 13.6).toFixed(1)} ${(y - 2).toFixed(1)}L${(h.cx + s * 20.5).toFixed(1)} ${(y - 3).toFixed(1)}`, 'none', { stroke: '#2a2f3a', 'stroke-width': 1.4 }));
  }
  out.push(pathEl(`M${h.cx - 2.4} ${(y - 1.5).toFixed(1)}Q${h.cx} ${(y - 3.5).toFixed(1)} ${h.cx + 2.4} ${(y - 1.5).toFixed(1)}`, 'none', { stroke: '#2a2f3a', 'stroke-width': 1.4 }));
  return out;
}

// Hearing aids stay visible with every covering: drawn at the ear, over a hijab where one is worn.
export function hearingAidParts(rg, avatar) {
  const h = rg.head;
  const off = avatar.covering === 'hijab' ? h.rx + 4.5 : h.rx + 1.5;
  const out = [];
  for (const s of [-1, 1]) {
    const x = h.cx + s * off;
    out.push(pathEl(smoothPath([P(x, h.cy - 6), P(x + s * 3.4, h.cy - 3), P(x + s * 3, h.cy + 5), P(x, h.cy + 3)], true, 0.5), '#3fa7a3', { stroke: '#1f5f5d', 'stroke-width': 0.8 }));
    out.push(pathEl(`M${x.toFixed(1)} ${(h.cy - 5).toFixed(1)}Q${(x - s * 3).toFixed(1)} ${(h.cy - 2).toFixed(1)} ${(x - s * 2).toFixed(1)} ${(h.cy + 2).toFixed(1)}`, 'none', { stroke: '#1f5f5d', 'stroke-width': 1 }));
  }
  return out;
}

// ---------- Wheelchair ----------

export function chairBack(rg) {
  if (!rg.chair) return [];
  const c = rg.chair;
  const out = [];
  for (const s of [-1, 1]) {
    const x = CX + s * c.postX;
    out.push(pathEl(polyPath([P(x - 2.5, c.postTop), P(x + 2.5, c.postTop), P(x + 2.5, c.seatY + 8), P(x - 2.5, c.seatY + 8)]), '#5b6270'));
    out.push(pathEl(polyPath([P(x - s * 1, c.postTop), P(x + s * 9, c.postTop - 6), P(x + s * 10, c.postTop - 2), P(x + s * 1, c.postTop + 4)]), '#2f343d'));
  }
  out.push(pathEl(polyPath([P(CX - c.postX, c.postTop + 8), P(CX + c.postX, c.postTop + 8), P(CX + c.postX, c.seatY - 6), P(CX - c.postX, c.seatY - 6)]), '#3a404b'));
  out.push(pathEl(polyPath([P(CX - c.innerHW + 2, c.seatY - 4), P(CX + c.innerHW - 2, c.seatY - 4), P(CX + c.innerHW - 4, c.seatY + 6), P(CX - c.innerHW + 4, c.seatY + 6)]), '#2f343d'));
  // footplate under the feet and the frame down to it
  for (const s of [-1, 1]) out.push(pathEl(polyPath([P(CX + s * (c.innerHW - 6), c.seatY + 4), P(CX + s * (c.innerHW - 3), c.seatY + 4), P(CX + s * (c.innerHW - 10), c.footY), P(CX + s * (c.innerHW - 13), c.footY)]), '#7a8291'));
  out.push(pathEl(polyPath([P(CX - c.innerHW + 6, c.footY - 2), P(CX + c.innerHW - 6, c.footY - 2), P(CX + c.innerHW - 8, c.footY + 4), P(CX - c.innerHW + 8, c.footY + 4)]), '#5b6270'));
  for (const s of [-1, 1]) out.push(el('ellipse', { cx: (CX + s * (c.innerHW - 4)).toFixed(1), cy: FLOOR - 7, rx: 5, ry: 7, fill: '#23262d' }));
  return out;
}

export function chairWheels(rg, spin = false) {
  if (!rg.chair) return [];
  const out = [];
  for (const k of ['wheelL', 'wheelR']) {
    const w = rg.chair[k];
    out.push(el('ellipse', { cx: w.cx.toFixed(1), cy: w.cy.toFixed(1), rx: w.rx, ry: w.ry, fill: '#2a2d34' }));
    out.push(el('ellipse', { cx: w.cx.toFixed(1), cy: w.cy.toFixed(1), rx: w.rx - 4, ry: w.ry - 6, fill: 'none', stroke: '#9aa3b2', 'stroke-width': 1.5, class: spin ? 'wheel-spoke' : undefined }));
    out.push(el('ellipse', { cx: (w.cx + (k === 'wheelL' ? 3 : -3)).toFixed(1), cy: w.cy.toFixed(1), rx: 1.5, ry: w.ry - 3, fill: 'none', stroke: '#c9d0da', 'stroke-width': 1.2 }));
  }
  return out;
}
