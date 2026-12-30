// Five body types, each with its own measurements (half-widths in px at the figure's scale) and its own
// seated set. rig() turns a body and a pose into frozen landmarks. Garments read these landmarks and never
// change them (test T20 checks that the rig is identical before and after every garment is drawn).
import { P, deepFreeze, mirrorX } from './geom.js';

export const CX = 120;
export const FLOOR = 462;
export const VIEW = { x: 0, y: -56, w: 240, h: 536 };

// Standing half-widths: shoulder, bust, waist, hip, thigh, knee, calf, ankle, upper arm, wrist, neck.
// Seated set: hip spread when seated, knee spread (centre offset), knee width seen end-on, lap depth.
export const BODY_MEASURES = deepFreeze({
  1: { label: 'Body 1', height: 1.0, shoulder: 34, bust: 30, waist: 24, hip: 32, thigh: 15, knee: 10, calf: 11, ankle: 6, upperArm: 7, wrist: 4.5, neck: 8,
    seated: { hip: 36, kneeSpread: 16, kneeW: 14, lap: 26 } },
  2: { label: 'Body 2', height: 1.02, shoulder: 42, bust: 37, waist: 32, hip: 36, thigh: 17, knee: 11, calf: 12.5, ankle: 7, upperArm: 9, wrist: 5, neck: 9.5,
    seated: { hip: 40, kneeSpread: 18, kneeW: 16, lap: 27 } },
  3: { label: 'Body 3', height: 0.98, shoulder: 40, bust: 46, waist: 35, hip: 52, thigh: 23, knee: 14, calf: 15, ankle: 8, upperArm: 10.5, wrist: 5.5, neck: 9,
    seated: { hip: 58, kneeSpread: 25, kneeW: 21, lap: 30 } },
  4: { label: 'Body 4', height: 1.0, shoulder: 44, bust: 49, waist: 50, hip: 50, thigh: 23, knee: 14.5, calf: 15.5, ankle: 8.5, upperArm: 11, wrist: 6, neck: 10,
    seated: { hip: 56, kneeSpread: 25, kneeW: 21, lap: 31 } },
  5: { label: 'Body 5', height: 0.95, shoulder: 32, bust: 34, waist: 28, hip: 47, thigh: 21, knee: 12, calf: 13, ankle: 7, upperArm: 8, wrist: 4.5, neck: 8,
    seated: { hip: 52, kneeSpread: 22, kneeW: 18, lap: 28 } },
});

// Standing vertical landmarks for height 1.0.
const Y = { headTop: 19, headCY: 48, chin: 77, neckBase: 92, shoulder: 98, bust: 132, waist: 168, hip: 205, crotch: 226, knee: 330, ankle: 444 };
const SEAT_HIP = 300; // hip line when seated

export const POSES = Object.freeze(['standing', 'walkA', 'walkB', 'seated', 'roll']);

function scaleY(y, f) {
  return FLOOR - (FLOOR - y) * f;
}

function legRight(m, y, opts) {
  // Right-hand leg (image right). Returns landmarks plus an outer and inner edge.
  const hipX = CX + m.hip;
  const thighY = y.crotch + 24;
  const thighC = Math.max(m.thigh + 1.5, m.hip * 0.47);
  const kneeC = Math.max(m.knee + 2.5, m.hip * 0.34) - (opts.kneeIn || 0);
  const ankleC = Math.max(m.ankle + 3, kneeC - 4) - (opts.ankleIn || 0);
  const kneeY = y.knee + (opts.kneeDy || 0);
  const ankleY = y.ankle + (opts.ankleDy || 0);
  const calfY = kneeY + (ankleY - kneeY) * 0.33;
  const outer = [
    P(hipX, y.hip),
    P(CX + thighC + m.thigh, thighY),
    P(CX + kneeC + m.knee, kneeY),
    P(CX + kneeC - 0.5 + m.calf, calfY),
    P(CX + ankleC + m.ankle, ankleY),
  ];
  const inner = [
    P(CX + 1, y.crotch),
    P(Math.max(CX + 1, CX + thighC - m.thigh), thighY),
    P(Math.max(CX + 2, CX + kneeC - m.knee), kneeY),
    P(Math.max(CX + 2, CX + kneeC - 0.5 - m.calf * 0.85), calfY),
    P(CX + ankleC - m.ankle, ankleY),
  ];
  const tiptoe = !!opts.tiptoe;
  const footLen = tiptoe ? 9 : 17 + (opts.footPlus || 0);
  const foot = { cx: CX + ankleC + 2, top: ankleY, bottom: ankleY + footLen, hw: m.ankle + 3.5 + (opts.footPlus || 0) * 0.3, tiptoe };
  return {
    knee: P(CX + kneeC, kneeY), kneeHW: m.knee,
    ankle: P(CX + ankleC, ankleY), ankleHW: m.ankle,
    thigh: P(CX + thighC, thighY), thighHW: m.thigh,
    calfY, outer, inner, foot,
  };
}

function seatedLegRight(m, y, opts) {
  const s = m.seated;
  const kneeY = y.hip + s.lap;
  const kneeC = s.kneeSpread;
  const ankleY = FLOOR - (opts.footRest ? 26 : 18);
  const ankleC = kneeC - 2;
  const calfY = kneeY + (ankleY - kneeY) * 0.3;
  const outer = [
    P(CX + s.hip, y.hip - 4),
    P(CX + kneeC + s.kneeW, kneeY - 6),
    P(CX + kneeC + m.knee + 1, kneeY + 10),
    P(CX + kneeC - 0.5 + m.calf, calfY + 6),
    P(CX + ankleC + m.ankle, ankleY),
  ];
  const inner = [
    P(CX + 1, y.hip + 6),
    P(Math.max(CX + 2, CX + kneeC - s.kneeW), kneeY - 6),
    P(Math.max(CX + 2, CX + kneeC - m.knee - 1), kneeY + 10),
    P(Math.max(CX + 2, CX + kneeC - m.calf * 0.85), calfY + 6),
    P(CX + ankleC - m.ankle, ankleY),
  ];
  const foot = { cx: CX + ankleC + 1.5, top: ankleY, bottom: ankleY + 15, hw: m.ankle + 3.5, tiptoe: false };
  return {
    knee: P(CX + kneeC, kneeY), kneeHW: s.kneeW,
    ankle: P(CX + ankleC, ankleY), ankleHW: m.ankle,
    thigh: P(CX + kneeC, kneeY - 10), thighHW: s.kneeW,
    calfY, outer, inner, foot, lapTop: y.hip - 4,
  };
}

function mirrorLeg(leg) {
  const mx = (p) => P(2 * CX - p.x, p.y);
  return {
    ...leg,
    knee: mx(leg.knee), ankle: mx(leg.ankle), thigh: mx(leg.thigh),
    outer: mirrorX(leg.outer, CX), inner: mirrorX(leg.inner, CX),
    foot: { ...leg.foot, cx: 2 * CX - leg.foot.cx },
  };
}

function armRight(m, y, mode) {
  const sh = P(CX + m.shoulder - 6, y.shoulder + 5);
  let elbow;
  let wrist;
  if (mode === 'hang') {
    elbow = P(CX + Math.max(m.waist, m.bust * 0.92) + m.upperArm + 5, y.waist - 2);
    wrist = P(CX + Math.max(m.hip, m.waist) + m.wrist + 8, y.hip + 18);
  } else if (mode === 'swingFwd') {
    elbow = P(CX + Math.max(m.waist, m.bust * 0.92) + m.upperArm + 3, y.waist - 6);
    wrist = P(CX + Math.max(m.hip, m.waist) * 0.82 + m.wrist + 2, y.hip + 2);
  } else if (mode === 'swingBack') {
    elbow = P(CX + Math.max(m.waist, m.bust * 0.92) + m.upperArm + 8, y.waist);
    wrist = P(CX + Math.max(m.hip, m.waist) + m.wrist + 14, y.hip + 12);
  } else if (mode === 'lap') {
    elbow = P(CX + Math.max(m.waist, m.bust * 0.92) + m.upperArm + 5, y.waist + 6);
    wrist = P(CX + m.seated.kneeSpread + 4, y.hip + 14);
  } else { // 'rim': hands on the wheel rims
    elbow = P(CX + Math.max(m.waist, m.bust * 0.92) + m.upperArm + 9, y.waist + 4);
    wrist = P(CX + m.seated.hip + 12, y.hip + 2);
  }
  const hand = { cx: wrist.x + (mode === 'lap' ? -2 : 1), cy: wrist.y + 9, rx: m.wrist + 2.2, ry: 9 };
  return { shoulder: sh, elbow, wrist, hand, upperHW: m.upperArm, foreHW: m.wrist + 1.5 };
}

function mirrorArm(a) {
  const mx = (p) => P(2 * CX - p.x, p.y);
  return { ...a, shoulder: mx(a.shoulder), elbow: mx(a.elbow), wrist: mx(a.wrist), hand: { ...a.hand, cx: 2 * CX - a.hand.cx } };
}

export function armPolygon(a, side) {
  // A tapered arm from shoulder to wrist, built along the bone direction.
  const seg = (p, q, w1, w2) => {
    const dx = q.x - p.x; const dy = q.y - p.y; const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len; const ny = dx / len;
    return { a: [P(p.x + nx * w1, p.y + ny * w1), P(q.x + nx * w2, q.y + ny * w2)], b: [P(p.x - nx * w1, p.y - ny * w1), P(q.x - nx * w2, q.y - ny * w2)] };
  };
  const u = seg(a.shoulder, a.elbow, a.upperHW, a.upperHW * 0.82);
  const f = seg(a.elbow, a.wrist, a.upperHW * 0.82, a.foreHW);
  const sideA = [u.a[0], u.a[1], f.a[1]];
  const sideB = [u.b[0], u.b[1], f.b[1]];
  void side;
  return [...sideA, ...sideB.reverse()];
}

export function rig(bodyId, pose = 'standing', prosthetic = 'none') {
  const m = BODY_MEASURES[bodyId];
  if (!m) throw new Error(`unknown body ${bodyId}`);
  const seated = pose === 'seated' || pose === 'roll';
  const f = m.height;
  const y = {};
  for (const [k, v] of Object.entries(Y)) y[k] = scaleY(v, f);
  if (seated) {
    const dy = SEAT_HIP - y.hip;
    for (const k of ['headTop', 'headCY', 'chin', 'neckBase', 'shoulder', 'bust', 'waist', 'hip', 'crotch']) y[k] += dy;
  }
  const hipHW = seated ? m.seated.hip : m.hip;
  let legR;
  let legL;
  if (seated) {
    legR = seatedLegRight(m, y, { footRest: pose === 'roll' });
    legL = mirrorLeg(legR);
  } else {
    const fwd = { ankleDy: 8, kneeDy: 4, kneeIn: 3, ankleIn: 5, footPlus: 1 };
    const back = { ankleDy: -12, kneeDy: -2, kneeIn: 1, tiptoe: true };
    const optsR = pose === 'walkA' ? back : pose === 'walkB' ? fwd : {};
    const optsL = pose === 'walkA' ? fwd : pose === 'walkB' ? back : {};
    legR = legRight(m, y, optsR);
    legL = mirrorLeg(legRight(m, y, optsL));
  }
  // prosthetic: 'left' is the figure's own left leg, which is on the image right.
  legR.prosthetic = prosthetic === 'left';
  legL.prosthetic = prosthetic === 'right';
  const armMode = { standing: ['hang', 'hang'], walkA: ['swingBack', 'swingFwd'], walkB: ['swingFwd', 'swingBack'], seated: ['lap', 'lap'], roll: ['rim', 'rim'] }[pose];
  const armR = armRight(m, y, armMode[1]);
  const armL = mirrorArm(armRight(m, y, armMode[0]));
  const torsoRight = [
    P(CX + m.neck, y.neckBase),
    P(CX + m.shoulder, y.shoulder),
    P(CX + m.bust * 0.96, y.shoulder + 20),
    P(CX + m.bust, y.bust),
    P(CX + m.waist, y.waist),
    P(CX + hipHW, y.hip),
    P(CX + hipHW * 0.92, y.crotch),
  ];
  const r = {
    body: bodyId, pose, seated, wheelchair: pose === 'roll', prosthetic,
    cx: CX, floor: FLOOR,
    head: { cx: CX, cy: y.headCY, rx: 23, ry: 29, top: y.headTop, chin: y.chin },
    neck: { top: y.chin - 6, base: y.neckBase, hw: m.neck },
    y: { shoulder: y.shoulder, bust: y.bust, waist: y.waist, hip: y.hip, crotch: y.crotch, knee: seated ? legR.knee.y : y.knee, ankle: legR.ankle.y },
    hw: { shoulder: m.shoulder, bust: m.bust, waist: m.waist, hip: hipHW, neck: m.neck },
    torsoRight,
    legs: { L: legL, R: legR },
    arms: { L: armL, R: armR },
  };
  if (seated) r.lap = { top: y.hip - 4, knee: legR.knee.y, hw: m.seated.hip };
  if (pose === 'roll') {
    const wx = m.seated.hip + 22;
    r.chair = {
      wheelR: { cx: CX + wx, cy: FLOOR - 92, rx: 10, ry: 92 },
      wheelL: { cx: CX - wx, cy: FLOOR - 92, rx: 10, ry: 92 },
      seatY: y.hip + 10,
      innerHW: wx - 13, // garments must stay inside the wheels
      footY: FLOOR - 12,
      postTop: y.shoulder + 22,
      postX: m.seated.hip + 12,
    };
  }
  return deepFreeze(r);
}

// The torso outline (closed) from the rig.
export function torsoOutline(rg) {
  const right = rg.torsoRight;
  const left = mirrorX(right, CX).reverse();
  return [...right, ...left];
}
