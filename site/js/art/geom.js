// Geometry helpers for the paper doll. Shapes are point lists; paths are drawn from them.

export const r1 = (n) => Math.round(n * 10) / 10;
export const P = (x, y) => ({ x, y });
export const lerp = (a, b, t) => a + (b - a) * t;
export const lerpP = (a, b, t) => P(lerp(a.x, b.x, t), lerp(a.y, b.y, t));

// Mirror a list of right-side points (x > cx) to the left, returning a closed outline:
// right points top to bottom, then left points bottom to top.
export function mirrorOutline(rightPts, cx) {
  const left = rightPts.slice().reverse().map((p) => P(2 * cx - p.x, p.y));
  return [...rightPts, ...left];
}

export function mirrorX(pts, cx) {
  return pts.map((p) => P(2 * cx - p.x, p.y));
}

export function polyPath(pts, close = true) {
  if (!pts.length) return '';
  return `M${pts.map((p) => `${r1(p.x)} ${r1(p.y)}`).join('L')}${close ? 'Z' : ''}`;
}

// Smooth closed (or open) curve through points (Catmull-Rom converted to cubic Béziers).
export function smoothPath(pts, close = true, tension = 0.5) {
  const n = pts.length;
  if (n < 3) return polyPath(pts, close);
  const get = (i) => (close ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${r1(pts[0].x)} ${r1(pts[0].y)}`;
  const last = close ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    const t = tension / 3;
    const c1 = P(p1.x + (p2.x - p0.x) * t, p1.y + (p2.y - p0.y) * t);
    const c2 = P(p2.x - (p3.x - p1.x) * t, p2.y - (p3.y - p1.y) * t);
    d += `C${r1(c1.x)} ${r1(c1.y)} ${r1(c2.x)} ${r1(c2.y)} ${r1(p2.x)} ${r1(p2.y)}`;
  }
  return close ? `${d}Z` : d;
}

export function ellipsePts(cx, cy, rx, ry, n = 24, from = 0, to = Math.PI * 2) {
  const out = [];
  const full = Math.abs(to - from - Math.PI * 2) < 1e-9;
  const steps = full ? n : n - 1;
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * i) / steps;
    out.push(P(cx + rx * Math.cos(a), cy + ry * Math.sin(a)));
  }
  return out;
}

export function pointInPolygon(pt, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if ((a.y > pt.y) !== (b.y > pt.y) && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export function bbox(pts) {
  let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  return { x0, y0, x1, y1 };
}

// Offsets a closed outline outward by d along vertex normals (approximate, fine for gentle shapes).
export function grow(poly, d) {
  const n = poly.length;
  const c = poly.reduce((s, p) => P(s.x + p.x / n, s.y + p.y / n), P(0, 0));
  return poly.map((p, i) => {
    const a = poly[(i - 1 + n) % n];
    const b = poly[(i + 1) % n];
    let nx = b.y - a.y;
    let ny = -(b.x - a.x);
    const len = Math.hypot(nx, ny) || 1;
    nx /= len; ny /= len;
    // point the normal away from the centroid
    if ((p.x - c.x) * nx + (p.y - c.y) * ny < 0) { nx = -nx; ny = -ny; }
    return P(p.x + nx * d, p.y + ny * d);
  });
}

// Densify a polygon so tests can sample along edges.
export function densify(poly, step = 6) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const k = Math.max(1, Math.ceil(len / step));
    for (let j = 0; j < k; j++) out.push(lerpP(a, b, j / k));
  }
  return out;
}

export function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}
