// Garments drawn in code from each body's own landmarks (Pitch v2 section 6). Every generator returns:
//   parts:    shapes with a draw group ('back', 'legwear', 'body', 'sleeve', 'over', 'hand', 'head')
//   envelope: the area the garment may occupy for this body and pose
//   attach:   attachment checks (where a seam, band or sole meets the body)
//   cover:    body outline points the garment must hide ("no body showing through")
// Generators read the frozen rig and never change it.
import { P, lerp, smoothPath, polyPath, mirrorX, ellipsePts, grow } from './geom.js';
import { CX, FLOOR } from './bodies.js';
import { headAnchor, handPts } from './person.js';
import { FIT_TABLE, HAIR_VOLUME_SCALE } from '../content/fit.js';

// Half-width of the torso at height y.
export function sideAt(rg, y) {
  const pts = rg.torsoRight;
  if (y <= pts[0].y) return pts[0].x - CX;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (y >= a.y && y <= b.y) return lerp(a.x, b.x, (y - a.y) / (b.y - a.y || 1)) - CX;
  }
  return pts.at(-1).x - CX;
}

function boneAt(arm, s) {
  // s: 0 shoulder, 1 elbow, 2 wrist
  if (s <= 1) return { p: P(lerp(arm.shoulder.x, arm.elbow.x, s), lerp(arm.shoulder.y, arm.elbow.y, s)), q: arm.elbow, o: arm.shoulder, w: lerp(arm.upperHW, arm.upperHW * 0.82, s) };
  const t = s - 1;
  return { p: P(lerp(arm.elbow.x, arm.wrist.x, t), lerp(arm.elbow.y, arm.wrist.y, t)), q: arm.wrist, o: arm.elbow, w: lerp(arm.upperHW * 0.82, arm.foreHW, t) };
}

// Polygon around the arm from s0 to s1 (see boneAt), with ease and an optional flare toward s1.
export function limbPoly(arm, s0, s1, ease, flare = 0, steps = 6) {
  const a = [];
  const b = [];
  for (let i = 0; i <= steps; i++) {
    const s = lerp(s0, s1, i / steps);
    const bn = boneAt(arm, s);
    const dx = bn.q.x - bn.o.x;
    const dy = bn.q.y - bn.o.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const w = bn.w + ease + flare * (i / steps);
    a.push(P(bn.p.x + nx * w, bn.p.y + ny * w));
    b.push(P(bn.p.x - nx * w, bn.p.y - ny * w));
  }
  return [...a, ...b.reverse()];
}

// Arm coverings as two pieces split at the elbow, so a bent arm never folds a polygon over itself.
export function limbParts(arm, s0, s1, ease, flare = 0) {
  if (s0 >= 1 || s1 <= 1) return [limbPoly(arm, s0, s1, ease, flare)];
  const f1 = flare * ((1 - s0) / (s1 - s0));
  const r = arm.upperHW * 0.82 + ease + f1;
  return [limbPoly(arm, s0, 1, ease, f1, 4), ellipsePts(arm.elbow.x, arm.elbow.y, r, r, 14), limbPoly(arm, 1, s1, ease + f1, flare - f1, 5)];
}

const legsOf = (rg) => [rg.legs.L, rg.legs.R];

function hemY(rg, length) {
  const k = rg.y.knee;
  const a = rg.legs.R.ankle.y;
  if (rg.seated) {
    const bottom = rg.chair ? rg.chair.footY - 7 : FLOOR - 8;
    // On the wheelchair footrest, ankle-length and full-length hems ride up to the top of the shoe (as
    // trousers do when seated), so the shoes stay visible; floor-length gowns keep their drape.
    const shoeTop = rg.chair ? Math.min(bottom, rg.legs.R.ankle.y + 1) : bottom;
    return { knee: k + 16, calf: lerp(k + 16, bottom, 0.55), ankle: shoeTop, floor: bottom, full: shoeTop }[length];
  }
  return { knee: k + 6, calf: lerp(k, a, 0.52) + 6, ankle: a - 1, floor: FLOOR - 3, full: a + 6 }[length];
}

function clampRoll(rg, pts, fromY) {
  if (!rg.chair) return pts;
  const lim = rg.chair.innerHW - 1;
  return pts.map((p) => (p.y >= fromY ? P(Math.max(CX - lim, Math.min(CX + lim, p.x)), p.y) : p));
}

// ---------- necklines and bodices (right half, from centre front outward) ----------

function necklineRight(rg, neck, sleeved, e) {
  const nb = rg.neck.base;
  const nh = rg.hw.neck;
  const sh = rg.y.shoulder;
  const bust = rg.y.bust;
  const under = sh + 22;
  const strap = [P(CX + nh + 10, nb - 1), P(CX + sideAt(rg, under) + e, under)];
  const shoulder = [P(CX + rg.hw.shoulder + 1.5, sh), P(CX + sideAt(rg, under) + e, under)];
  const tail = sleeved ? shoulder : strap;
  switch (neck) {
    case 'scoop': return [P(CX, nb + 20), P(CX + nh + 2, nb + 4), ...tail];
    case 'vee': return [P(CX, bust - 6), P(CX + nh + 1, nb + 1), ...tail];
    case 'round': return [P(CX, nb + 7), P(CX + nh + 2.5, nb + 0.5), ...tail];
    case 'collar': return [P(CX, nb + 4), P(CX + nh + 1, nb - 3), ...tail];
    case 'bateau': return [P(CX, nb + 3), P(CX + nh + 13, nb), ...tail];
    case 'strapless': return [P(CX, bust - 13), P(CX + sideAt(rg, bust - 13) + e, bust - 13)];
    case 'sweetheart': return [P(CX, bust - 5), P(CX + rg.hw.bust * 0.45, bust - 17), P(CX + sideAt(rg, bust - 12) + e, bust - 11)];
    default: return [P(CX, nb + 6), ...tail];
  }
}

function sideDown(rg, y0, y1, e) {
  const ys = [rg.y.shoulder + 22, rg.y.bust, rg.y.waist, rg.y.hip].filter((y) => y > y0 + 2 && y < y1 - 2);
  return [...ys, y1].map((y) => P(CX + sideAt(rg, y) + e, y));
}

function mirrorJoin(right) {
  // right: from top centre clockwise to bottom centre; returns closed outline.
  const left = mirrorX(right.slice(1, -1), CX).reverse();
  return [...right, ...left];
}

function shiftHem(pts, fromY, toY, dx) {
  if (!dx) return pts;
  return pts.map((p) => (p.y > fromY ? P(p.x + dx * Math.min(1, (p.y - fromY) / Math.max(1, toY - fromY)), p.y) : p));
}

const FULLNESS = { tube: 1.0, column: 1.04, flow: 1.32, aline: 1.24, full: 1.85, 'wrap-full': 1.8, swag: 1.6, mermaid: 1.5 };

// Skirt side (right half) from a top line down to the hem centre.
function skirtRight(rg, topY, topHW, length, kind, e) {
  const F = FULLNESS[kind] ?? 1.2;
  const hy = hemY(rg, length);
  const hip = rg.hw.hip;
  const pts = [P(CX + topHW, topY)];
  if (!rg.seated) {
    if (topY < rg.y.hip - 3) pts.push(P(CX + hip + e, rg.y.hip));
    const hemHW = hip * F + (F > 1.3 ? 14 : 5);
    if (kind === 'mermaid') {
      pts.push(P(CX + hip * 0.9 + e, rg.y.knee - 10));
      pts.push(P(CX + hip * 0.82 + e, rg.y.knee + 30));
    } else if (F > 1.15) {
      const midY = lerp(Math.max(topY, rg.y.hip), hy, 0.38);
      pts.push(P(CX + lerp(hip + e, hemHW, kind === 'full' || kind === 'wrap-full' ? 0.72 : 0.45), midY));
    } else {
      pts.push(P(CX + lerp(hip + e, hemHW, 0.5), lerp(rg.y.hip, hy, 0.5)));
    }
    pts.push(P(CX + hemHW, hy));
    pts.push(P(CX + hemHW * 0.55, hy + 3));
    pts.push(P(CX, hy + 4));
    return pts;
  }
  // seated: over the lap, then falling from the knees
  const s = rg.legs.R;
  const extra = Math.max(0, (F - 1) * 30);
  const lapOuter = CX + rg.hw.hip + e + 1;
  if (topY < rg.y.hip - 3) pts.push(P(lapOuter, rg.y.hip - 2));
  const kneeOut = s.knee.x + s.kneeHW + e + 2;
  pts.push(P(Math.max(kneeOut, lapOuter - 4) + extra * 0.3, s.knee.y - 6));
  if (length === 'knee') {
    pts.push(P(Math.max(kneeOut, lapOuter - 4) + extra * 0.35, hy));
    pts.push(P(CX, hy + 2));
    return pts;
  }
  pts.push(P(kneeOut + extra * 0.45, s.knee.y + 10));
  pts.push(P(kneeOut + extra, hy));
  pts.push(P(CX + (kneeOut + extra - CX) * 0.55, hy + 2));
  pts.push(P(CX, hy + 3));
  return pts;
}

// Soft fabric folds: curved shadow and highlight strokes from a top line to the hem, inside the outline.
function folds(rg, outline, topY, hy, n = 4) {
  const below = outline.filter((p) => p.y >= hy - 6);
  if (below.length < 2 || hy - topY < 30) return [];
  const xs = below.map((p) => p.x);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const mid = (x0 + x1) / 2;
  const half = (x1 - x0) / 2;
  const topHalf = Math.max(6, sideAt(rg, Math.min(topY + 4, rg.y.hip)) * 0.7);
  const out = [];
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n * 2 - 1; // -1..1
    const xt = CX + f * topHalf * 0.8;
    const xb = mid + f * half * 0.78;
    const cy = lerp(topY, hy, 0.55);
    const d = `M${xt.toFixed(1)} ${(topY + 6).toFixed(1)}Q${lerp(xt, xb, 0.35).toFixed(1)} ${cy.toFixed(1)} ${xb.toFixed(1)} ${(hy - 3).toFixed(1)}`;
    out.push({ group: 'body', d, pts: [], fill: 'none', stroke: 'rgba(0,0,0,0.13)', strokeWidth: 1.6, line: true });
    const d2 = `M${(xt + 2.2).toFixed(1)} ${(topY + 10).toFixed(1)}Q${(lerp(xt, xb, 0.35) + 2.4).toFixed(1)} ${cy.toFixed(1)} ${(xb + 3).toFixed(1)} ${(hy - 5).toFixed(1)}`;
    out.push({ group: 'body', d: d2, pts: [], fill: 'none', stroke: 'rgba(255,255,255,0.14)', strokeWidth: 1.4, line: true });
  }
  return out;
}

function sway(rg) {
  return rg.pose === 'walkA' ? 5 : rg.pose === 'walkB' ? -5 : 0;
}

// ---------- coverage samples ----------

function torsoSamples(rg, y0, y1, inset = 1.5) {
  const out = [];
  for (let y = y0; y <= y1; y += 4) {
    const w = sideAt(rg, y) - inset;
    out.push(P(CX + w, y), P(CX - w, y));
  }
  return out;
}

function legSamples(rg, y0, y1, inset = 1.5, skipProsthetic = false) {
  const out = [];
  for (const leg of legsOf(rg)) {
    if (skipProsthetic && leg.prosthetic) continue;
    for (const edge of [leg.outer, leg.inner]) {
      for (let i = 0; i < edge.length - 1; i++) {
        const a = edge[i];
        const b = edge[i + 1];
        for (let t = 0; t <= 1; t += 0.25) {
          const p = P(lerp(a.x, b.x, t), lerp(a.y, b.y, t));
          if (p.y >= y0 && p.y <= y1) out.push(P(p.x + (p.x > leg.knee.x ? -inset : inset), p.y));
        }
      }
    }
  }
  return out;
}

function armSamples(arm, s0, s1, inset = 1) {
  const out = [];
  for (let s = s0; s <= s1 + 1e-9; s += 0.25) {
    const bn = boneAt(arm, s);
    const dx = bn.q.x - bn.o.x;
    const dy = bn.q.y - bn.o.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const w = bn.w - inset;
    out.push(P(bn.p.x + nx * w, bn.p.y + ny * w), P(bn.p.x - nx * w, bn.p.y - ny * w));
  }
  return out;
}

// ---------- envelopes ----------

function armsReach(rg) {
  return Math.max(...['L', 'R'].flatMap((s) => {
    const a = rg.arms[s];
    return [Math.abs(a.shoulder.x - CX) + a.upperHW + 2, Math.abs(a.elbow.x - CX) + a.upperHW + 2, Math.abs(a.wrist.x - CX) + a.foreHW + 2, Math.abs(a.hand.cx - CX) + a.hand.rx];
  }));
}

function bandEnvelope(rg, y0, y1, wTop, wBottom, lowerFrom = null) {
  const lim = rg.chair ? rg.chair.innerHW : Infinity;
  const ys = [y0, lerp(y0, y1, 0.3), lerp(y0, y1, 0.6), y1];
  const right = ys.map((y, i) => {
    let w = lerp(wTop, wBottom, i / 3);
    if (rg.chair && lowerFrom !== null && y >= lowerFrom) w = Math.min(w, lim);
    return P(CX + w, y);
  });
  if (rg.chair && lowerFrom !== null) right.splice(1, 0, P(CX + wTop, lowerFrom - 1), P(CX + Math.min(wTop, lim), lowerFrom));
  right.sort((a, b) => a.y - b.y);
  return [...right, ...mirrorX(right, CX).reverse()];
}

// ---------- generators ----------

function part(group, pts, fill, opts = {}) {
  return { group, d: opts.straight ? polyPath(pts) : smoothPath(pts, true, opts.tension ?? 0.32), pts, fill, ...opts };
}

function dress(rg, a, colors) {
  const e = 2.5;
  const sleeved = a.sleeve && a.sleeve !== 'none';
  const waistLine = a.waist === 'dropped' ? rg.y.hip - 6 : rg.y.waist;
  const hy = hemY(rg, a.length);
  const right = [...necklineRight(rg, a.neck === 'asym' || a.neck === 'one-shoulder' ? 'strapless' : a.neck, sleeved, e)];
  right.push(...sideDown(rg, right.at(-1).y, waistLine, e));
  right.push(...skirtRight(rg, waistLine, sideAt(rg, waistLine) + e, a.length, a.skirt, e).slice(1));
  let outline;
  if (a.neck === 'asym' || a.neck === 'one-shoulder') {
    // left side (image left) carries a strap over the shoulder; right side is strapless
    const leftTop = necklineRight(rg, a.neck === 'asym' ? 'vee' : 'scoop', false, e);
    const leftR = [...leftTop, ...sideDown(rg, leftTop.at(-1).y, waistLine, e), ...skirtRight(rg, waistLine, sideAt(rg, waistLine) + e, a.length, a.skirt, e).slice(1)];
    const left = mirrorX(leftR, CX);
    const topLeft = left.slice(1, -1).reverse();
    const startY = rg.y.bust - 13;
    outline = [P(CX - 6, a.neck === 'asym' ? rg.y.bust - 4 : startY - 2), ...right.slice(1, -1), right.at(-1), ...topLeft];
  } else {
    outline = mirrorJoin(right);
  }
  outline = clampRoll(rg, shiftHem(outline, rg.y.hip, hy, rg.seated ? 0 : sway(rg)), rg.chair ? rg.chair.seatY - 20 : Infinity);
  const parts = [part('body', outline, colors[0], { tex: a.texture })];
  if (!['tube', 'column'].includes(a.skirt) || a.length === 'floor') parts.push(...folds(rg, outline, rg.seated ? rg.legs.R.knee.y - 4 : Math.max(waistLine, rg.y.hip - 10), hy, a.skirt === 'full' || a.skirt === 'wrap-full' ? 5 : 3));
  if (a.bow || a.skirt === 'wrap-full' || a.skirt === 'swag') parts.push(...accentFolds(rg, a, colors, waistLine, hy));
  if (sleeved) parts.push(...sleeves(rg, a.sleeve, colors[0], a.texture));
  if (a.train && !rg.seated) {
    const hw = rg.hw.hip * 1.85 + 14;
    parts.push(part('back', [P(CX - hw * 0.5, hy - 30), P(CX + hw * 0.5, hy - 30), P(CX + hw + 30, FLOOR + 1), P(CX - hw - 30, FLOOR + 1)], colors[0], { tex: a.texture }));
  }
  if (a.slit && !rg.seated) {
    const x = CX + rg.hw.hip * 0.35;
    parts.push(part('body', [P(x - 1, rg.y.knee - 6), P(x + 1, rg.y.knee - 6), P(x + 4, hy), P(x - 4, hy)], 'rgba(0,0,0,0.25)', { straight: true, noSheen: true }));
  }
  const top = Math.min(...outline.map((p) => p.y));
  const coverTop = a.neck === 'strapless' || a.neck === 'sweetheart' || a.neck === 'asym' || a.neck === 'one-shoulder' ? rg.y.bust - 2 : rg.y.shoulder + 26;
  const wBottom = rg.hw.hip * 2.05 + 34;
  return {
    parts,
    envelope: bandEnvelope(rg, Math.min(top, sleeved ? rg.y.shoulder - 12 : top) - 4, (a.train && !rg.seated ? FLOOR + 3 : hy + 10), armsReach(rg) + 14, a.train && !rg.seated ? Math.max(wBottom, rg.hw.hip * 1.85 + 48) : wBottom, rg.chair && !sleeved ? rg.chair.seatY - 20 : null),
    attach: [
      { name: 'waist seam on the waistline', got: P(CX + sideAt(rg, waistLine) + e, waistLine), want: P(CX + sideAt(rg, waistLine), waistLine), tol: e + 0.5 },
      ...(sleeved ? ['L', 'R'].map((sd) => { const pl = limbPoly(rg.arms[sd], -0.06, 0.1, 2.2); return { name: 'sleeve cap at the shoulder joint', got: P((pl[0].x + pl.at(-1).x) / 2, (pl[0].y + pl.at(-1).y) / 2), want: rg.arms[sd].shoulder, tol: 5 }; }) : []),
    ],
    cover: [...torsoSamples(rg, coverTop, Math.min(rg.y.crotch, hy - 4)), ...legSamples(rg, rg.y.crotch, hy - 8, 1.5)],
  };
}

function accentFolds(rg, a, colors, waistLine, hy) {
  const c2 = colors[1] || colors[0];
  const out = [];
  if (a.skirt === 'wrap-full') {
    // the faux-wrap edge opens toward the hem and shows the contrast lining in the fold
    const x0 = CX + sideAt(rg, waistLine) * 0.3;
    const xr = CX + rg.hw.hip * (rg.seated ? 0.75 : 1.05);
    const pts = [P(x0, waistLine + 3), P(x0 + 2, waistLine + 3), P(xr + 16, hy - 3), P(xr - 14, hy - 1)];
    out.push(part('body', clampRoll(rg, pts, rg.chair ? rg.chair.seatY - 20 : Infinity), c2, { straight: true }));
    out.push({ group: 'body', d: `M${(x0 + 2).toFixed(1)} ${(waistLine + 3).toFixed(1)}L${(xr + 16).toFixed(1)} ${(hy - 3).toFixed(1)}`, pts: [], fill: 'none', stroke: 'rgba(0,0,0,0.25)', strokeWidth: 1.2, line: true });
  }
  if (a.skirt === 'swag') {
    for (const k of [0, 1]) {
      const yk = waistLine + 16 + k * 26;
      const w = sideAt(rg, Math.min(yk, rg.y.hip)) + 6 + k * 10;
      out.push(part('body', clampRoll(rg, [P(CX - w, yk), P(CX, yk + 10), P(CX + w, yk), P(CX + w - 2, yk + 4), P(CX, yk + 15), P(CX - w + 2, yk + 4)], rg.chair ? rg.chair.seatY - 20 : Infinity), c2));
    }
    out.push(part('body', [P(CX - sideAt(rg, waistLine) - 3, waistLine - 3), P(CX + sideAt(rg, waistLine) + 3, waistLine - 3), P(CX + sideAt(rg, waistLine) + 3, waistLine + 4), P(CX - sideAt(rg, waistLine) - 3, waistLine + 4)], c2, { straight: true }));
  }
  if (a.bow) {
    const bx = CX + sideAt(rg, waistLine) * 0.45;
    const by = waistLine + 1;
    out.push(part('body', [P(bx, by), P(bx - 13, by - 8), P(bx - 13, by + 8)], c2, { straight: true }));
    out.push(part('body', [P(bx, by), P(bx + 13, by - 8), P(bx + 13, by + 8)], c2, { straight: true }));
    out.push(part('body', [P(bx - 2, by + 2), P(bx - 9, by + 22), P(bx - 4, by + 23)], c2, { straight: true }));
    out.push(part('body', [P(bx + 2, by + 2), P(bx + 8, by + 24), P(bx + 3, by + 24)], c2, { straight: true }));
  }
  return out;
}

function sleeves(rg, kind, color, tex) {
  const s1 = { cap: 0.35, short: 0.65, long: 2.0, wide: 1.75 }[kind];
  if (!s1) return [];
  const flare = kind === 'wide' ? 9 : 0;
  return ['L', 'R'].flatMap((s) => limbParts(rg.arms[s], -0.06, s1, kind === 'wide' ? 4 : 2.2, flare).map((pts) => part('sleeve', pts, color, { tex })));
}

function top(rg, a, colors) {
  const e = a.fit === 'loose' ? 7 : 2.4;
  const sleeved = a.sleeve && a.sleeve !== 'none';
  const bottomY = a.length === 'waist' ? rg.y.waist + 4 : a.length === 'hip' ? rg.y.hip + (a.fit === 'loose' ? 14 : 6) : rg.y.hip + 30;
  const right = [...necklineRight(rg, a.neck, sleeved, e)];
  right.push(...sideDown(rg, right.at(-1).y, Math.min(bottomY, rg.y.hip), e));
  if (bottomY > rg.y.hip) right.push(P(CX + rg.hw.hip + e + (a.fit === 'loose' ? 4 : 1), bottomY));
  right.push(P(CX + (right.at(-1).x - CX) * 0.5, bottomY + 2), P(CX, bottomY + 2));
  let outline = mirrorJoin(right);
  outline = clampRoll(rg, outline, rg.chair ? rg.chair.seatY - 20 : Infinity);
  const parts = [part('body', outline, colors[0], { tex: a.texture })];
  if (sleeved) parts.push(...sleeves(rg, a.sleeve, colors[0], a.texture));
  if (a.neck === 'collar') {
    const nb = rg.neck.base;
    const nh = rg.hw.neck;
    for (const s of [-1, 1]) parts.push(part('body', [P(CX, nb + 4), P(CX + s * (nh + 2), nb - 4), P(CX + s * (nh + 4), nb + 2), P(CX + s * 4, nb + 11)], colors[0], { straight: true, stroke: 'rgba(0,0,0,0.25)' }));
  }
  const coverTop = ['strapless', 'sweetheart'].includes(a.neck) ? rg.y.bust - 2 : rg.y.shoulder + 26;
  return {
    parts,
    envelope: bandEnvelope(rg, rg.neck.top - 2, Math.max(bottomY + 12, ...['L', 'R'].map((s) => rg.arms[s].hand.cy + 6)), armsReach(rg) + 16, Math.max(rg.hw.hip + 22, armsReach(rg) + 10), rg.chair && !sleeved ? rg.chair.seatY - 20 : null),
    attach: [{ name: 'side seam at bust', got: P(CX + sideAt(rg, rg.y.bust) + e, rg.y.bust), want: P(CX + rg.hw.bust, rg.y.bust), tol: e + 0.5 }],
    cover: [...torsoSamples(rg, coverTop, Math.min(bottomY - 4, rg.y.crotch)), ...(a.sleeve === 'long' ? ['L', 'R'].flatMap((s) => armSamples(rg.arms[s], 0.2, 1.9)) : [])],
  };
}

function trousers(rg, a, colors) {
  const e = a.fit === 'loose' ? 7 : a.fit === 'relaxed' ? 5 : 3;
  const wy = rg.y.waist + 2;
  const parts = [];
  const hems = [];
  for (const leg of legsOf(rg)) {
    const side = leg.knee.x > CX ? 1 : -1;
    const out = leg.outer.map((p, i) => P(p.x + side * (e + (i >= 3 ? e * 0.5 : 0)), p.y));
    const inn = leg.inner.map((p, i) => P(i === 0 ? CX : p.x - side * (e * 0.6 + (i >= 3 ? e * 0.4 : 0)), p.y));
    // full-length trousers break over the shoe; on the wheelchair footrest they ride up to the shoe top
    const hem = leg.ankle.y + (a.length === 'full' ? (rg.chair ? 1 : 7) : 0);
    const last = out.length - 1;
    out[last] = P(out[last].x + side * 1.5, hem);
    inn[last] = P(inn[last].x - side * 1, hem);
    const poly = [P(CX, wy), P(CX + side * (sideAt(rg, wy) + e * 0.6), wy), ...out, ...inn.reverse()];
    parts.push(part('body', clampRoll(rg, side > 0 ? poly : poly.slice().reverse(), rg.chair ? rg.chair.seatY - 20 : Infinity), colors[0], { tex: a.texture }));
    hems.push({ leg, y: hem });
  }
  parts.push(part('body', [P(CX - sideAt(rg, wy) - e * 0.6, wy - 2), P(CX + sideAt(rg, wy) + e * 0.6, wy - 2), P(CX + sideAt(rg, rg.y.hip) + e, rg.y.hip), P(CX - sideAt(rg, rg.y.hip) - e, rg.y.hip)], colors[0], { tex: a.texture, straight: true }));
  for (const { leg, y } of hems) {
    const pts = [P(leg.thigh.x, rg.y.crotch + 8), P(leg.knee.x, leg.knee.y), P(leg.ankle.x, y - 4)];
    parts.push({ group: 'body', d: smoothPath(pts, false), pts: [], fill: 'none', stroke: 'rgba(0,0,0,0.16)', strokeWidth: 1.1, line: true });
  }
  if (a.stripe) {
    for (const leg of legsOf(rg)) {
      const side = leg.knee.x > CX ? 1 : -1;
      const pts = leg.outer.slice(1).map((p) => P(p.x + side * (e - 1.2), p.y));
      parts.push({ group: 'body', d: smoothPath(pts, false), pts, fill: 'none', stroke: 'rgba(255,255,255,0.28)', strokeWidth: 1.6, line: true });
    }
  }
  const lowest = Math.max(...hems.map((h) => h.y));
  return {
    parts,
    envelope: bandEnvelope(rg, wy - 6, Math.max(lowest + 6, FLOOR + 2), rg.hw.hip + e + 14, (rg.seated ? rg.legs.R.knee.x - CX + rg.legs.R.kneeHW : rg.hw.hip) + e + 18, rg.chair ? rg.chair.seatY - 20 : null),
    attach: [{ name: 'waistband', got: P(CX + sideAt(rg, wy), wy), want: P(CX + sideAt(rg, rg.y.waist), rg.y.waist), tol: 4 }],
    cover: legSamples(rg, rg.y.crotch + 4, lowest - 10, 1.5),
  };
}

function skirt(rg, a, colors) {
  const e = 2.5;
  const wy = rg.y.waist;
  const hy = hemY(rg, a.length);
  const kind = a.g === 'wrapper' ? 'aline' : a.fullness;
  const right = skirtRight(rg, wy, sideAt(rg, wy) + e, a.length, kind, e);
  let outline = [P(CX, wy), ...right.slice(0, -1), right.at(-1)];
  outline = mirrorJoin(outline);
  outline = clampRoll(rg, shiftHem(outline, rg.y.hip, hy, rg.seated ? 0 : sway(rg)), rg.chair ? rg.chair.seatY - 20 : Infinity);
  const parts = [part('body', outline, colors[0], { tex: a.texture })];
  parts.push(...folds(rg, outline, rg.seated ? rg.legs.R.knee.y - 4 : rg.y.hip - 8, hy, 3));
  if (a.g === 'wrapper') {
    // overlapping front edge and the tuck at the waist
    const x0 = CX - sideAt(rg, wy) * 0.35;
    parts.push({ group: 'body', d: `M${x0.toFixed(1)} ${wy}Q${(x0 + 10).toFixed(1)} ${lerp(wy, hy, 0.5).toFixed(1)} ${(x0 + 22).toFixed(1)} ${(hy - 2).toFixed(1)}`, pts: [], fill: 'none', stroke: 'rgba(0,0,0,0.3)', strokeWidth: 1.4, line: true });
    parts.push(part('body', [P(x0 - 6, wy - 3), P(x0 + 7, wy - 3), P(x0 + 4, wy + 8), P(x0 - 3, wy + 8)], colors[1] || colors[0]));
  }
  return {
    parts,
    envelope: bandEnvelope(rg, wy - 6, hy + 10, rg.hw.hip + 18, rg.hw.hip * 2.05 + 34, rg.chair ? rg.chair.seatY - 20 : null),
    attach: [{ name: 'waistband', got: outline[1] || outline[0], want: P(CX + sideAt(rg, wy) + e, wy), tol: 3 }],
    cover: legSamples(rg, rg.y.crotch, hy - 8, 1.5),
  };
}

function jacketLike(rg, a, colors, kind) {
  const e = kind === 'vest' ? 2.5 : 5;
  const nb = rg.neck.base;
  const nh = rg.hw.neck;
  const sh = rg.y.shoulder;
  let hemYv;
  if (kind === 'vest') hemYv = rg.y.waist + 12;
  else if (kind === 'coat') hemYv = rg.seated ? hemY(rg, a.length === 'knee' ? 'knee' : 'calf') : hemY(rg, a.length);
  else hemYv = a.length === 'cropped' ? rg.y.waist + 2 : rg.seated ? rg.y.hip + 6 : rg.y.hip + 12;
  const closureY = kind === 'vest' ? rg.y.bust + 6 : a.length === 'cropped' ? rg.y.bust + 2 : rg.y.waist - 8;
  const hipHW = rg.hw.hip;
  const cocoon = !!a.cocoon;
  const panel = [];
  // right-hand panel, from the neck point clockwise to the centre-front edge
  if (kind === 'vest') {
    panel.push(P(CX + nh + 1, nb + 2), P(CX + nh + 9, nb), P(CX + sideAt(rg, sh + 26) + 1, sh + 26));
  } else if (a.sleeve === 'none') {
    panel.push(P(CX + nh + 2, nb - 1), P(CX + rg.hw.shoulder + (cocoon ? 10 : 3), sh + (cocoon ? 4 : 0)), P(CX + sideAt(rg, sh + 22) + e + (cocoon ? 14 : 0), sh + 26));
  } else {
    panel.push(P(CX + nh + 2, nb - 1), P(CX + rg.hw.shoulder + 3, sh - 0.5), P(CX + sideAt(rg, sh + 22) + e, sh + 22));
  }
  const sideYs = [rg.y.bust, rg.y.waist, rg.y.hip].filter((y) => y < hemYv - 3 && y > panel.at(-1).y);
  for (const y of sideYs) panel.push(P(CX + sideAt(rg, y) + e + (cocoon ? 16 : 0), y));
  if (kind === 'coat' && !rg.seated) {
    const flare = cocoon ? 10 : a.length === 'calf' ? 18 : 12;
    panel.push(P(CX + hipHW + e + flare * 0.6, lerp(rg.y.hip, hemYv, 0.5)));
    panel.push(P(CX + hipHW + e + (cocoon ? 4 : flare), hemYv));
  } else if (kind === 'coat' && rg.seated) {
    const s = rg.legs.R;
    panel.push(P(CX + rg.hw.hip + e + 2, rg.y.hip));
    panel.push(P(s.knee.x + s.kneeHW + e + 4, s.knee.y + 4));
    panel.push(P(s.knee.x + s.kneeHW + e + 6, hemYv));
  } else if (kind !== 'vest') {
    panel.push(P(CX + sideAt(rg, Math.min(hemYv, rg.y.hip)) + e + 1, hemYv));
  } else {
    panel.push(P(CX + sideAt(rg, rg.y.waist) + e, rg.y.waist + 2));
  }
  // hem back toward the front edge
  if (kind === 'vest') panel.push(P(CX + 3, hemYv + 2));
  else panel.push(P(CX + (kind === 'coat' ? 1.5 : 4), hemYv + 1));
  panel.push(P(CX + 1, closureY));
  // the V opening up to the neck
  panel.push(P(CX + nh * 0.7, lerp(closureY, nb, 0.6)));
  const right = clampRoll(rg, panel, rg.chair ? rg.chair.seatY - 20 : Infinity);
  const left = mirrorX(right, CX);
  const parts = [part('body', right, colors[0], { tex: a.texture }), part('body', left, colors[0], { tex: a.texture })];
  // lapels
  if (a.lapel === 'shawl' || a.lapel === 'notch') {
    const lapCol = a.satin ? shade(colors[0], 18) : shade(colors[0], -16);
    for (const s of [1, -1]) {
      const pts = [P(CX + s * (nh + 2), nb - 1), P(CX + s * (nh + 9), nb + 4), P(CX + s * 9, closureY - 6), P(CX + s * 1.5, closureY), P(CX + s * nh * 0.7, lerp(closureY, nb, 0.6))];
      parts.push(part('body', pts, lapCol));
      if (a.lapel === 'notch') parts.push(part('body', [P(CX + s * (nh + 9), nb + 4), P(CX + s * (nh + 16), nb + 12), P(CX + s * (nh + 7), nb + 14)], lapCol, { straight: true }));
    }
  }
  if (a.collar === 'fur') {
    const fur = colors[1] || colors[0];
    for (const s of [1, -1]) {
      const band = [P(CX + s * (nh - 1), nb - 6), P(CX + s * (nh + 14), nb + 2), P(CX + s * 10, closureY - 2), P(CX + s * 2, closureY + 2), P(CX + s * 3, rg.y.bust - 4), P(CX + s * (nh + 2), nb + 6)];
      parts.push(part('over', band, fur, { noSheen: true, tex: 'fur' }));
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const q = t < 0.4 ? P(lerp(band[0].x, band[1].x, t / 0.4), lerp(band[0].y, band[1].y, t / 0.4)) : P(lerp(band[1].x, band[2].x, (t - 0.4) / 0.6), lerp(band[1].y, band[2].y, (t - 0.4) / 0.6));
        parts.push(part('over', ellipsePts(q.x + s * 1.5, q.y, 2.6, 2.4, 8), fur, { noSheen: true }));
      }
    }
  }
  if (a.collar === 'bertha') {
    const c = [P(CX, nb + 10), P(CX + nh + 4, nb - 3), P(CX + rg.hw.shoulder + 16, sh + 6), P(CX + rg.hw.shoulder + 14, sh + 26), P(CX + rg.hw.bust * 0.6, rg.y.bust + 2), P(CX, rg.y.bust - 4)];
    parts.push(part('over', mirrorJoin(c), colors[0], { stroke: 'rgba(0,0,0,0.25)', strokeWidth: 1.2 }));
    parts.push(part('over', [P(CX - 6, rg.y.bust - 2), P(CX + 6, rg.y.bust - 2), P(CX + 3, rg.y.bust + 10), P(CX - 3, rg.y.bust + 10)], shade(colors[0], -20)));
  }
  if (kind === 'vest' || a.closure) {
    const n = kind === 'vest' ? 4 : a.closure === 'double' ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const by = kind === 'vest' ? lerp(closureY + 3, hemYv - 6, i / 3) : closureY + 2 + i * 9;
      for (const s of a.closure === 'double' ? [-1, 1] : [0]) parts.push(part('body', ellipsePts(CX + s * 6 + (kind === 'vest' ? 2.5 : 0), by, 1.7, 1.7, 8), shade(colors[0], -30), { noSheen: true }));
    }
  }
  if (kind !== 'vest' && a.sleeve !== 'none') {
    parts.push(...['L', 'R'].flatMap((s) => limbParts(rg.arms[s], -0.04, 1.96, 3.2, 1).map((pts) => part('sleeve', pts, colors[0], { tex: a.texture }))));
    if (a.cuffs === 'fur') {
      const fur = colors[1] || colors[0];
      for (const s of ['L', 'R']) parts.push(part('sleeve', limbPoly(rg.arms[s], 1.74, 1.98, 5.5), fur, { noSheen: true, tex: 'fur' }));
    }
  }
  const top = Math.min(...right.map((p) => p.y), nb - 6);
  return {
    parts,
    envelope: bandEnvelope(rg, top - 8, Math.max(hemYv + 10, ...['L', 'R'].map((s) => rg.arms[s].hand.cy + 6)), armsReach(rg) + 12, Math.max((kind === 'coat' ? hipHW + e + 26 : hipHW + 22) + (cocoon ? 10 : 0), a.sleeve !== 'none' && kind !== 'vest' ? armsReach(rg) + 10 : 0), rg.chair && (a.sleeve === 'none' || kind === 'vest') ? rg.chair.seatY - 20 : null),
    attach: kind === 'vest' ? [{ name: 'vest point', got: right.at(-3), want: P(CX + 3, rg.y.waist + 14), tol: 4 }]
      : [{ name: 'shoulder seam', got: right[1], want: P(CX + rg.hw.shoulder, rg.y.shoulder), tol: cocoon ? 18 : 5 }],
    cover: kind !== 'vest' && a.sleeve !== 'none' ? ['L', 'R'].flatMap((s) => armSamples(rg.arms[s], 0.2, 1.85)) : [],
  };
}

function cape(rg, a, colors) {
  const sh = rg.y.shoulder;
  const nb = rg.neck.base;
  const nh = rg.hw.neck;
  const hip = rg.hw.hip;
  const bottom = rg.seated ? (rg.chair ? rg.chair.seatY + 4 : rg.y.hip + 40) : rg.y.knee + 52;
  const wMax = rg.chair ? rg.chair.postX + 2 : hip * 1.5 + 34;
  const back = [P(CX - rg.hw.shoulder - 2, sh - 2), P(CX + rg.hw.shoulder + 2, sh - 2), P(CX + Math.min(wMax, hip + 26), rg.y.hip), P(CX + wMax, bottom), P(CX, bottom + 6), P(CX - wMax, bottom), P(CX - Math.min(wMax, hip + 26), rg.y.hip)];
  const parts = [part('back', back, colors[0], { tex: a.texture }), part('back', back, 'rgba(0,0,0,0.14)', { noSheen: true })];
  let drapeReach = 0;
  for (const s of [1, -1]) {
    if (rg.chair) {
      // In the wheelchair the arms reach out to the rims and hide the drape behind them, so the cape
      // falls over the shoulders and upper arms instead, ending above the wheels and clear of them.
      const arm = Object.values(rg.arms).find((x) => (x.elbow.x - CX) * s > 0) || rg.arms[s > 0 ? 'R' : 'L'];
      const el = arm.elbow, uw = arm.upperHW;
      const tipY = Math.min(el.y + 18, rg.chair.seatY - 24);
      const drape = [
        P(CX + s * (nh + 1), nb - 2), P(CX + s * (rg.hw.shoulder + 8), sh + 2), P(el.x + s * (uw + 6), el.y - 2),
        P(el.x + s * (uw + 3), tipY), P(el.x - s * (uw * 0.4), tipY - 4), P(CX + s * (rg.hw.shoulder - 6), sh + 34), P(CX + s * (nh + 6), nb + 12),
      ];
      drapeReach = Math.max(drapeReach, ...drape.map((q) => Math.abs(q.x - CX)));
      parts.push(part('over', drape, colors[0], { tex: a.texture }));
      continue;
    }
    parts.push(part('over', [P(CX + s * (nh + 1), nb - 2), P(CX + s * (rg.hw.shoulder + 7), sh + 3), P(CX + s * (rg.hw.shoulder + 9), sh + 30), P(CX + s * (rg.hw.shoulder - 4), sh + 24), P(CX + s * (nh + 6), nb + 12)], colors[0], { tex: a.texture }));
  }
  parts.push(part('over', ellipsePts(CX, nb + 4, 3.2, 3.2, 10), shade(colors[0], -30), { noSheen: true }));
  return {
    parts,
    envelope: bandEnvelope(rg, nb - 8, bottom + 12, Math.max(armsReach(rg), wMax, drapeReach) + 10, Math.max(wMax, drapeReach) + 10, null),
    attach: [{ name: 'cape at shoulder', got: back[1], want: P(CX + rg.hw.shoulder, sh), tol: 4 }],
    cover: [],
  };
}

function agbada(rg, a, colors) {
  const sh = rg.y.shoulder;
  const nb = rg.neck.base;
  const nh = rg.hw.neck;
  const reach = Math.max(rg.hw.shoulder * 1.75, rg.hw.hip + 36, ...['L', 'R'].map((s) => Math.abs(rg.arms[s].wrist.x - CX) + 8));
  const w = rg.chair ? Math.min(reach, rg.chair.innerHW - 1) : reach;
  const bottom = rg.seated ? Math.min(rg.legs.R.knee.y + 44, (rg.chair ? rg.chair.footY : FLOOR) - 30) : rg.y.knee + 56;
  const right = [P(CX, nb + 8), P(CX + nh + 3, nb), P(CX + rg.hw.shoulder + 2, sh - 1), P(CX + w, sh + 8), P(CX + w + 2, rg.y.hip + 10), P(CX + w, bottom - 8), P(CX + w - 6, bottom), P(CX, bottom + 2)];
  const outline = clampRoll(rg, mirrorJoin(right), rg.chair ? rg.chair.seatY - 20 : Infinity);
  const parts = [part('over', outline, colors[0], { tex: a.texture })];
  for (const s of [1, -1]) parts.push({ group: 'over', d: `M${(CX + s * (w - 4)).toFixed(1)} ${(sh + 14).toFixed(1)}Q${(CX + s * (w * 0.6)).toFixed(1)} ${(rg.y.hip).toFixed(1)} ${(CX + s * (w - 8)).toFixed(1)} ${(bottom - 10).toFixed(1)}`, pts: [], fill: 'none', stroke: 'rgba(0,0,0,0.18)', strokeWidth: 1.4, line: true });
  const emb = [P(CX, nb + 8), P(CX + 14, nb + 6), P(CX + 18, rg.y.bust + 10), P(CX + 8, rg.y.waist), P(CX, rg.y.waist + 4)];
  parts.push(part('over', mirrorJoin(emb), shade(colors[0], -14), { tex: 'embroidery' }));
  return {
    parts,
    envelope: bandEnvelope(rg, nb - 8, bottom + 10, w + 10, w + 12, rg.chair ? rg.chair.seatY - 20 : null),
    attach: [{ name: 'shoulder', got: right[2], want: P(CX + rg.hw.shoulder, sh), tol: 4 }],
    cover: torsoSamples(rg, rg.y.shoulder + 20, Math.min(rg.y.hip, bottom - 4)),
  };
}

function stole(rg, a, colors) {
  const sh = rg.y.shoulder;
  const wd = a.drape === 'wide' ? 20 : 13;
  const parts = [];
  const backBand = [P(CX - rg.hw.shoulder - 3, sh - 5), P(CX + rg.hw.shoulder + 3, sh - 5), P(CX + rg.hw.shoulder + 3, sh + 12), P(CX - rg.hw.shoulder - 3, sh + 12)];
  parts.push(part('back', backBand, colors[0], { straight: true }));
  for (const s of ['L', 'R']) {
    const arm = rg.arms[s];
    const sg = arm.elbow.x > CX ? 1 : -1;
    const top = P(arm.shoulder.x + sg * 2, sh - 3);
    const el = P(arm.elbow.x + sg * (arm.upperHW + 3), arm.elbow.y);
    const end = P(lerp(arm.elbow.x, arm.wrist.x, 0.6) + sg * (arm.foreHW + 3), Math.min(lerp(arm.elbow.y, arm.wrist.y, 0.6) + 26, rg.seated ? rg.y.hip + 18 : rg.y.hip + 40));
    const pts = clampRoll(rg, [P(top.x - sg * wd * 0.6, top.y), P(top.x + sg * 6, top.y + 2), P(el.x + sg * 2, el.y), P(end.x + sg * 2, end.y), P(end.x - sg * wd, end.y + 3), P(el.x - sg * wd, el.y + 2), P(top.x - sg * wd, top.y + 10)], rg.chair ? rg.chair.seatY - 20 : Infinity);
    parts.push(part('over', pts, colors[0], { tex: a.texture }));
    if (colors[1]) parts.push({ group: 'over', d: smoothPath([pts[0], pts[6], pts[5], pts[4]], false), pts: [], fill: 'none', stroke: colors[1], strokeWidth: 2.4, line: true });
  }
  return {
    parts,
    envelope: bandEnvelope(rg, sh - 12, rg.y.hip + 50, armsReach(rg) + 18, armsReach(rg) + 18, rg.chair ? rg.chair.seatY - 20 : null),
    attach: [{ name: 'on the shoulders', got: backBand[1], want: P(CX + rg.hw.shoulder, sh), tol: 6 }],
    cover: [],
  };
}

function gloves(rg, a, colors) {
  const parts = [];
  for (const s of ['L', 'R']) {
    parts.push(...limbParts(rg.arms[s], 0.85, 2.0, 1.6).map((pts) => part('hand', pts, colors[0])));
    parts.push(part('hand', grow(handPts(rg.arms[s]), 1.2), colors[0], { tension: 0.42 }));
    const tb = limbPoly(rg.arms[s], 0.85, 0.92, 2.2);
    parts.push(part('hand', tb, colors[1] || colors[0], { noSheen: true }));
  }
  return {
    parts,
    envelope: bandEnvelope(rg, rg.y.shoulder, rg.y.hip + 70, armsReach(rg) + 10, armsReach(rg) + 10, null),
    attach: ['L', 'R'].map((s) => ({ name: 'over the hand', got: P(rg.arms[s].hand.cx, rg.arms[s].hand.cy), want: P(rg.arms[s].hand.cx, rg.arms[s].hand.cy), tol: 0.01 })),
    cover: ['L', 'R'].flatMap((s) => armSamples(rg.arms[s], 1.0, 1.95)),
  };
}

function bag(rg, a, colors) {
  const h = rg.arms.R.hand;
  const atLap = rg.seated;
  const cx = atLap ? CX + rg.legs.R.knee.x - CX - 4 : h.cx;
  const cy = atLap ? rg.lap.top + 18 : h.cy + 8;
  const body = [P(cx - 11, cy), P(cx + 11, cy), P(cx + 12, cy + 17), P(cx - 12, cy + 17)];
  const parts = [part('hand', body, colors[0], { tension: 0.15 })];
  parts.push({ group: 'hand', d: `M${(cx - 7).toFixed(1)} ${cy.toFixed(1)}Q${cx.toFixed(1)} ${(cy - 14).toFixed(1)} ${(cx + 7).toFixed(1)} ${cy.toFixed(1)}`, pts: [], fill: 'none', stroke: shade(colors[0], -25), strokeWidth: 2, line: true });
  return {
    parts,
    envelope: bandEnvelope(rg, cy - 20, cy + 26, Math.abs(cx - CX) + 20, Math.abs(cx - CX) + 20, null),
    attach: [{ name: atLap ? 'rests on the lap' : 'held in the hand', got: P(cx, cy), want: atLap ? P(cx, cy) : P(h.cx, h.cy + 8), tol: 2 }],
    cover: [],
  };
}

function shoes(rg, a, colors) {
  const parts = [];
  const attach = [];
  const cover = [];
  let x0 = Infinity;
  let x1 = -Infinity;
  for (const leg of legsOf(rg)) {
    const f = leg.foot;
    const hw = f.hw + 0.8;
    const top = f.top;
    const bot = f.bottom + 1.2;
    x0 = Math.min(x0, f.cx - hw - 6);
    x1 = Math.max(x1, f.cx + hw + 6);
    const col = colors[0];
    if (a.style === 'sandal') {
      parts.push(part('body', [P(f.cx - hw, bot - 2), P(f.cx + hw, bot - 2), P(f.cx + hw - 1, bot + 0.8), P(f.cx - hw + 1, bot + 0.8)], shade(col, -20), { straight: true }));
      parts.push(part('body', [P(f.cx - hw + 1, top + 3), P(f.cx + hw - 1, top + 3), P(f.cx + hw, top + 7), P(f.cx - hw, top + 7)], col, { straight: true }));
      parts.push(part('body', [P(f.cx - hw + 1, bot - 9), P(f.cx + hw - 1, bot - 9), P(f.cx + hw, bot - 5.5), P(f.cx - hw, bot - 5.5)], col, { straight: true }));
    } else {
      const vamp = a.style === 'oxford' ? top - 2 : a.style === 'loafer' ? top + 1 : top + 4;
      const toe = a.style === 'pump' ? 2.5 : 0.5;
      const pts = [P(f.cx - hw * 0.66, vamp), P(f.cx, vamp + (a.style === 'pump' ? 3 : 1)), P(f.cx + hw * 0.66, vamp), P(f.cx + hw + 0.6, bot - 4), P(f.cx + hw * 0.5, bot), P(f.cx, bot + toe), P(f.cx - hw * 0.5, bot), P(f.cx - hw - 0.6, bot - 4)];
      parts.push(part('body', pts, col, { tex: a.texture, tension: 0.35 }));
      if (a.style === 'tstrap') {
        parts.push(part('body', [P(f.cx - leg.ankleHW - 1.5, top - 4), P(f.cx + leg.ankleHW + 1.5, top - 4), P(f.cx + leg.ankleHW + 1.5, top - 1.5), P(f.cx - leg.ankleHW - 1.5, top - 1.5)], col, { straight: true }));
        parts.push(part('body', [P(f.cx - 1.4, top - 2), P(f.cx + 1.4, top - 2), P(f.cx + 1.4, vamp + 3), P(f.cx - 1.4, vamp + 3)], col, { straight: true }));
        parts.push(part('body', ellipsePts(f.cx, vamp + 6, 1.6, 1.6, 8), 'rgba(0,0,0,0.35)', { noSheen: true }));
      }
      if (a.style === 'oxford') for (let i = 0; i < 3; i++) parts.push({ group: 'body', d: `M${(f.cx - 3).toFixed(1)} ${(vamp + 3 + i * 2.6).toFixed(1)}H${(f.cx + 3).toFixed(1)}`, pts: [], fill: 'none', stroke: shade(col, 40), strokeWidth: 0.9, line: true });
      if (a.style === 'loafer') parts.push({ group: 'body', d: `M${(f.cx - hw * 0.6).toFixed(1)} ${(vamp + 4).toFixed(1)}H${(f.cx + hw * 0.6).toFixed(1)}`, pts: [], fill: 'none', stroke: shade(col, -30), strokeWidth: 1.2, line: true });
      cover.push(P(f.cx, (vamp + bot) / 2), P(f.cx - f.hw * 0.6, bot - 3), P(f.cx + f.hw * 0.6, bot - 3));
    }
    attach.push({ name: `sole under the ${leg.prosthetic ? 'prosthetic foot shell' : 'foot'}`, got: P(f.cx, bot), want: P(f.cx, f.bottom), tol: 3.5 });
  }
  const yTop = Math.min(...legsOf(rg).map((l) => l.foot.top)) - 10;
  const yBot = Math.max(...legsOf(rg).map((l) => l.foot.bottom)) + 6;
  const env = [P(x0, yTop), P(x1, yTop), P(x1, yBot), P(x0, yBot)];
  return { parts, envelope: env, attach, cover };
}

function stockings(rg, a, colors) {
  const parts = [];
  for (const leg of legsOf(rg)) {
    const y0 = rg.y.crotch + 14;
    const cut = leg.prosthetic ? leg.knee.y - 12 : Infinity;
    const out = leg.outer.filter((p) => p.y >= y0 - 20 && p.y <= cut);
    const inn = leg.inner.filter((p) => p.y >= y0 - 20 && p.y <= cut);
    if (out.length < 2 || inn.length < 2) continue;
    const side = leg.knee.x > CX ? 1 : -1;
    const poly = [...out.map((p) => P(p.x + side * 0.4, Math.max(p.y, y0))), ...inn.reverse().map((p) => P(p.x - side * 0.4, Math.max(p.y, y0)))];
    if (!leg.prosthetic) poly.splice(out.length, 0, P(leg.foot.cx + side * leg.foot.hw, leg.foot.bottom - 3), P(leg.foot.cx - side * leg.foot.hw, leg.foot.bottom - 3));
    parts.push(part('legwear', poly, colors[0], { opacity: 0.45, noSheen: true }));
  }
  return {
    parts,
    envelope: bandEnvelope(rg, rg.y.crotch - 10, Math.max(FLOOR, ...legsOf(rg).map((l) => l.foot.bottom)) + 4, rg.hw.hip + 16, (rg.seated ? rg.legs.R.knee.x - CX + rg.legs.R.kneeHW : rg.hw.hip) + 16, null),
    attach: [],
    cover: [],
  };
}

function neckwear(rg, a, colors) {
  const nb = rg.neck.base;
  const parts = [];
  if (a.g === 'bowtie') {
    const y = nb + 4;
    parts.push(part('body', [P(CX, y), P(CX - 9, y - 5), P(CX - 9, y + 5)], colors[0], { straight: true }));
    parts.push(part('body', [P(CX, y), P(CX + 9, y - 5), P(CX + 9, y + 5)], colors[0], { straight: true }));
    parts.push(part('body', ellipsePts(CX, y, 2.4, 2.8, 10), shade(colors[0], -20), { noSheen: true }));
  } else if (a.g === 'tie') {
    const end = rg.y.waist - 2;
    parts.push(part('body', [P(CX - 3.4, nb + 1), P(CX + 3.4, nb + 1), P(CX + 2.4, nb + 7), P(CX - 2.4, nb + 7)], colors[0], { straight: true, tex: a.texture }));
    parts.push(part('body', [P(CX - 2.4, nb + 7), P(CX + 2.4, nb + 7), P(CX + 5, end - 6), P(CX, end), P(CX - 5, end - 6)], colors[0], { straight: true, tex: a.texture }));
  } else if (a.g === 'watchchain') {
    const y = rg.y.waist - 12;
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      pts.push(P(CX + 2 + t * 15, y - 3 + Math.sin(t * Math.PI) * 6));
    }
    parts.push({ group: 'body', d: smoothPath(pts, false), pts, fill: 'none', stroke: colors[0], strokeWidth: 1.6, line: true, dash: '1.5 1.2' });
  }
  return {
    parts,
    envelope: bandEnvelope(rg, nb - 8, rg.y.waist + 14, 30, 30, null),
    attach: [{ name: a.g === 'watchchain' ? 'across the waistcoat' : 'at the collar', got: P(CX, a.g === 'watchchain' ? rg.y.waist - 12 : nb + 3), want: P(CX, a.g === 'watchchain' ? rg.y.waist - 12 : nb + 3), tol: 0.01 }],
    cover: [],
  };
}

// ---------- headwear ----------

export function headwear(rg, a, colors, avatar, itemId) {
  const fitRow = FIT_TABLE[itemId];
  const fit = fitRow ? fitRow[avatar.covering] : { ok: true, scale: 100, lift: 0 };
  if (!fit || !fit.ok) return { conflict: true, reason: fit ? fit.reason : 'no fit data', parts: [], envelope: [], attach: [], cover: [] };
  const anc = headAnchor(rg, avatar);
  const vol = avatar.covering === 'none' ? HAIR_VOLUME_SCALE[avatar.volume] : 100;
  const s = (fit.scale / 100) * (vol / 100);
  const band = anc.band - fit.lift;
  const hw = Math.max(anc.hw, rg.head.rx + 2) * (fit.scale / 100);
  const parts = [];
  let topY = band;
  const c1 = colors[0];
  const c2 = colors[1] || shade(c1, -25);
  if (a.g === 'hat' && a.style === 'bowler') {
    const ry = 22 * s;
    parts.push(part('head', ellipsePts(CX, band, hw * 1.3, 4.6, 24), shade(c1, -12)));
    parts.push(part('head', [...ellipsePts(CX, band, hw * 0.92, ry, 20, Math.PI, Math.PI * 2)], c1));
    parts.push(part('head', [P(CX - hw * 0.92, band - 6), P(CX + hw * 0.92, band - 6), P(CX + hw * 0.92, band - 1.5), P(CX - hw * 0.92, band - 1.5)], c2, { straight: true, noSheen: true }));
    topY = band - ry;
  } else if (a.g === 'hat' && a.style === 'cloche') {
    const ry = 24 * s;
    const pts = [...ellipsePts(CX, band + 2, hw * 1.04, ry, 22, Math.PI, Math.PI * 2), P(CX + hw * 1.16, band + 9), P(CX + hw * 0.7, band + 6), P(CX - hw * 0.7, band + 6), P(CX - hw * 1.16, band + 9)];
    parts.push(part('head', pts, c1, { tex: a.texture }));
    for (let i = 0; i < 3; i++) parts.push(part('head', ellipsePts(CX + hw * 0.5 + i * 4, band - 6 - i * 3, 5, 2.6, 10), c2, { noSheen: true }));
    topY = band + 2 - ry;
  } else if (a.g === 'gele') {
    // A sculpted head tie: a wrapped band, a pleated fan rising behind, and a side wing.
    const H = 50 * s;
    const ox = CX + hw * 0.15;
    const oy = band + 4;
    const pleats = 7;
    const fanParts = [];
    for (let i = 0; i < pleats; i++) {
      const a0 = Math.PI * (1.08 + (0.84 * i) / pleats);
      const a1 = Math.PI * (1.08 + (0.84 * (i + 1)) / pleats);
      const r0 = hw * 0.55;
      const r1 = H * (0.82 + 0.18 * Math.sin((i / (pleats - 1)) * Math.PI)) + hw * 0.35;
      const am = (a0 + a1) / 2;
      const pts = [
        P(ox + Math.cos(a0) * r0, oy + Math.sin(a0) * r0 * 0.8),
        P(ox + Math.cos(a0) * r1, oy + Math.sin(a0) * r1 * 0.95),
        P(ox + Math.cos(am) * (r1 + 5), oy + Math.sin(am) * (r1 + 5) * 0.95),
        P(ox + Math.cos(a1) * r1, oy + Math.sin(a1) * r1 * 0.95),
        P(ox + Math.cos(a1) * r0, oy + Math.sin(a1) * r0 * 0.8),
      ];
      fanParts.push(part('head', pts, i % 2 ? shade(c1, 14) : c1, { tex: a.texture, tension: 0.3, stroke: shade(c1, -30), strokeWidth: 0.8 }));
    }
    const wing = [P(CX + hw * 0.8, band - 4), P(CX + hw * 2.0, band - H * 0.42), P(CX + hw * 2.15, band - H * 0.18), P(CX + hw * 1.15, band + 6)];
    parts.push(part('head', wing, shade(c1, -8), { tex: a.texture, tension: 0.35, stroke: shade(c1, -30), strokeWidth: 0.8 }));
    parts.push(...fanParts);
    const bandPts = [P(CX - hw * 1.08, band + 8), P(CX - hw * 1.12, band - 6), P(CX, band - 12), P(CX + hw * 1.12, band - 6), P(CX + hw * 1.08, band + 8), P(CX, band + 11)];
    parts.push(part('head', bandPts, c1, { tex: a.texture, tension: 0.35, stroke: shade(c1, -30), strokeWidth: 0.8 }));
    for (const k of [0, 1]) parts.push({ group: 'head', d: `M${(CX - hw * 1.05).toFixed(1)} ${(band + 1 + k * 5).toFixed(1)}Q${CX.toFixed(1)} ${(band - 8 + k * 5).toFixed(1)} ${(CX + hw * 1.05).toFixed(1)} ${(band + 1 + k * 5).toFixed(1)}`, pts: [], fill: 'none', stroke: 'rgba(0,0,0,0.22)', strokeWidth: 1.1, line: true });
    parts.push(part('head', ellipsePts(CX + hw * 0.95, band + 2, 4.5, 6, 12), shade(c1, -12), { noSheen: true }));
    topY = Math.min(...fanParts.flatMap((f) => f.pts.map((q) => q.y)));
  } else if (a.g === 'headdress') {
    const H = 58 * s;
    for (let i = 0; i < 7; i++) {
      const t = (i - 3) / 3;
      const bx = CX + t * hw * 0.8;
      const tipX = bx + t * 18;
      const tipY = band - H * (0.75 + 0.25 * (1 - Math.abs(t)));
      parts.push(part('head', [P(bx - 3, band - 2), P(lerp(bx, tipX, 0.5) - 7, lerp(band, tipY, 0.55)), P(tipX, tipY), P(lerp(bx, tipX, 0.5) + 7, lerp(band, tipY, 0.55)), P(bx + 3, band - 2)], i % 2 ? c1 : shade(c1, 14), { tension: 0.45 }));
    }
    parts.push(part('head', [P(CX - hw * 1.02, band - 4), P(CX + hw * 1.02, band - 4), P(CX + hw * 1.02, band + 2), P(CX - hw * 1.02, band + 2)], c2, { straight: true }));
    parts.push(part('head', ellipsePts(CX, band - 1, 3.4, 3.4, 10), c2, { noSheen: true }));
    for (const sg of [-1, 1]) parts.push({ group: 'head', d: `M${(CX + sg * hw).toFixed(1)} ${(band + 1).toFixed(1)}L${(CX + sg * (hw + 3)).toFixed(1)} ${(rg.head.chin + 18).toFixed(1)}`, pts: [], fill: 'none', stroke: c2, strokeWidth: 2, line: true, dash: '1.2 2' });
    topY = band - H;
  }
  return {
    parts,
    envelope: [P(CX - 90, anc.top - 80), P(CX + 90, anc.top - 80), P(CX + 90, rg.head.chin + 24), P(CX - 90, rg.head.chin + 24)],
    attach: [{ name: avatar.covering === 'none' ? 'band on the head or hair' : `band over the ${avatar.covering}`, got: P(CX, band + fit.lift), want: P(CX, anc.band), tol: 0.5 }],
    cover: [],
    fit: { scale: fit.scale, lift: fit.lift, top: topY },
  };
}

// ---------- dispatch ----------

export function garment(rg, item, colors, avatar) {
  const a = item.art;
  switch (a.g) {
    case 'dress': return dress(rg, a, colors);
    case 'top': return top(rg, a, colors);
    case 'trousers': return trousers(rg, a, colors);
    case 'skirt': case 'wrapper': return skirt(rg, a, colors);
    case 'jacket': return jacketLike(rg, a, colors, 'jacket');
    case 'vest': return jacketLike(rg, a, colors, 'vest');
    case 'coat': return jacketLike(rg, a, colors, 'coat');
    case 'cape': return cape(rg, a, colors);
    case 'agbada': return agbada(rg, a, colors);
    case 'stole': return stole(rg, a, colors);
    case 'gloves': return gloves(rg, a, colors);
    case 'bag': return bag(rg, a, colors);
    case 'shoes': return shoes(rg, a, colors);
    case 'stockings': return stockings(rg, a, colors);
    case 'bowtie': case 'tie': case 'watchchain': return neckwear(rg, a, colors);
    case 'hat': case 'gele': case 'headdress': return headwear(rg, a, colors, avatar, item.id);
    case 'slip': return { parts: [], envelope: [], attach: [], cover: [], hidden: true };
    default: throw new Error(`no generator for ${a.g}`);
  }
}

// ---------- colour helpers ----------

export function shade(hex, amt) {
  if (!hex || hex[0] !== '#') return hex;
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + (amt / 100) * (amt > 0 ? 255 - c : c))));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

export { grow };
