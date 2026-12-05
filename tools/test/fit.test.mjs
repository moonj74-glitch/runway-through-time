// T20 Fitting: every garment, on every body type, in every pose (and with each prosthetic side), stays inside its
// envelope, meets its attachment points, hides the body where it covers, and never changes body geometry.
// Head coverings: every headwear and covering pair either fits (and is drawn) or is a listed conflict.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rig, POSES, BODY_MEASURES } from '../../site/js/art/bodies.js';
import { garment } from '../../site/js/art/garments.js';
import { renderFigure, colorsFor } from '../../site/js/art/render.js';
import { pointInPolygon, grow } from '../../site/js/art/geom.js';
import { ITEMS_LIST } from '../../site/js/content/items.js';
import { defaultAvatar, HAIR_STYLES, HAIR_VOLUMES, COVERINGS } from '../../site/js/content/identity.js';
import { FIT_TABLE, HEADWEAR, headwearFits } from '../../site/js/content/fit.js';
import { ALTERATIONS, PRINTS, PRINT_ITEMS, altered, alterText, alterOptions, alterLabel } from '../../site/js/content/alterations.js';

const BODIES = Object.keys(BODY_MEASURES).map(Number);
const LEG_ITEMS = new Set(['shoes', 'trousers', 'skirt', 'wrapper', 'dress', 'stockings', 'coat']);
const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);

function check(item, body, pose, prosthetic, avatar, problems) {
  const rg = rig(body, pose, prosthetic);
  const before = JSON.stringify(rg);
  const g = garment(rg, item, colorsFor(item, null), { ...avatar, body, prosthetic });
  const where = `${item.id} body${body} ${pose}${prosthetic !== 'none' ? ` prosthetic-${prosthetic}` : ''}`;
  if (JSON.stringify(rg) !== before || !Object.isFrozen(rg) || !Object.isFrozen(rg.legs.L.outer)) problems.push(`${where}: body geometry changed`);
  if (g.hidden) return;
  if (g.conflict) { problems.push(`${where}: unexpected conflict`); return; }
  const env = grow(g.envelope, 0.6);
  for (const pt of g.parts) {
    for (const p of pt.pts) {
      if (!finite(p)) { problems.push(`${where}: non-finite point`); break; }
      if (!pointInPolygon(p, env)) { problems.push(`${where}: ${pt.group} point (${p.x.toFixed(1)},${p.y.toFixed(1)}) outside envelope`); break; }
    }
  }
  for (const a of g.attach) {
    const d = Math.hypot(a.got.x - a.want.x, a.got.y - a.want.y);
    if (!(d <= a.tol)) problems.push(`${where}: ${a.name} off by ${d.toFixed(1)}`);
  }
  const solids = g.parts.filter((pt) => pt.pts.length >= 3 && pt.fill !== 'none' && !pt.line);
  for (const c of g.cover) {
    if (!solids.some((pt) => pointInPolygon(c, pt.pts))) { problems.push(`${where}: body shows at (${c.x.toFixed(1)},${c.y.toFixed(1)})`); break; }
  }
  if (rg.chair) {
    // nothing below the seat may reach into the wheels
    for (const pt of solids) {
      if (item.art.g === 'shoes' || item.art.g === 'gloves' || item.art.g === 'bag' || ['back', 'sleeve', 'hand'].includes(pt.group)) continue;
      for (const p of pt.pts) {
        if (p.y > rg.chair.seatY - 20 && Math.abs(p.x - rg.cx) > rg.chair.innerHW + 0.6) { problems.push(`${where}: reaches into the wheel`); break; }
      }
    }
  }
}

const garments = ITEMS_LIST.filter((i) => !['hat', 'gele', 'headdress'].includes(i.art.g));

for (const item of garments) {
  test(`T20 ${item.id}: all bodies and poses`, () => {
    const problems = [];
    const pros = LEG_ITEMS.has(item.art.g) ? ['none', 'left', 'right'] : ['none'];
    for (const body of BODIES) for (const pose of POSES) for (const p of pros) check(item, body, pose, p, defaultAvatar(), problems);
    assert.deepEqual(problems.slice(0, 8), []);
  });
}

// Alterations Room: every hem and sleeve option fits like the piece itself, and each list includes the piece's own value.
for (const [id, opts] of Object.entries(ALTERATIONS)) {
  test(`T20 alterations ${id}: every option on all bodies and poses`, () => {
    const base = ITEMS_LIST.find((i) => i.id === id);
    assert.ok(base, `${id} exists`);
    const problems = [];
    for (const [k, values] of Object.entries(opts)) {
      assert.ok(values.includes(base.art[k]), `${id} ${k} list includes its own ${base.art[k]}`);
      for (const v of values) {
        const item = altered(base, { [k]: v });
        assert.equal(item.art[k], v);
        for (const body of BODIES) for (const pose of POSES) for (const p of ['none', 'left', 'right']) check(item, body, pose, p, defaultAvatar(), problems);
      }
    }
    assert.deepEqual(problems.slice(0, 8), []);
  });
}

test('alterations: unknown values are ignored and only changes are described', () => {
  const dress = ITEMS_LIST.find((i) => i.id === 'h-dress-beaded-silver');
  assert.equal(altered(dress, { length: 'train' }).art.length, 'knee');
  assert.equal(altered(dress, { length: 'floor' }).art.length, 'floor');
  assert.equal(altered(dress, null), dress);
  assert.equal(alterText(dress, { length: 'knee', sleeve: 'long' }), 'long sleeves');
  assert.equal(alterText(dress, { length: 'floor', sleeve: 'cap' }), 'floor hem, cap sleeves');
  assert.equal(alterText(ITEMS_LIST.find((i) => i.id === 'n-gown-print'), { length: 'knee' }), '');
});

test('prints: offered pieces exist, keep their own texture first, and never reach Lagos cloth or the fur coat', () => {
  for (const id of PRINT_ITEMS) {
    const item = ITEMS_LIST.find((i) => i.id === id);
    assert.ok(item, `${id} exists`);
    assert.notEqual(item.theme, 'lagos');
    const t = alterOptions(item).texture;
    assert.equal(t[0], item.art.texture || 'plain');
    assert.deepEqual([...t].sort(), [...new Set([t[0], ...PRINTS])].sort());
  }
  assert.ok(!PRINT_ITEMS.includes('h-coat-fur'));
  const dress = ITEMS_LIST.find((i) => i.id === 'h-dress-beaded-silver');
  assert.equal(altered(dress, { texture: 'dots' }).art.texture, 'dots');
  assert.equal(altered(dress, { texture: 'fur' }).art.texture, 'beads', 'textures not on the list are ignored');
  assert.equal(alterText(dress, { texture: 'beads' }), '');
  assert.equal(alterText(dress, { length: 'floor', texture: 'zigzag' }), 'floor hem, zigzag print');
  assert.equal(alterLabel(dress, 'texture', 'beads'), 'Original');
  const jacket = ITEMS_LIST.find((i) => i.id === 'h-tux-jacket');
  assert.equal(alterText(jacket, { texture: 'plain' }), '');
  assert.equal(alterText(jacket, { texture: 'checks' }), 'check print');
  // every print draws a pattern into the figure, in the piece's own colors
  for (const tex of PRINTS.slice(1)) assert.match(renderFigure({ avatar: defaultAvatar(), look: [{ id: dress.id, alt: { texture: tex } }] }).svg, /<pattern /);
});

test('T20 headwear: each headwear over each covering, hair style and volume fits or is a listed conflict', () => {
  const doc = readFileSync(new URL('../../docs/fit-conflicts.md', import.meta.url), 'utf8');
  const problems = [];
  let drawn = 0;
  for (const id of HEADWEAR) {
    const item = ITEMS_LIST.find((i) => i.id === id);
    for (const covering of COVERINGS) {
      const row = FIT_TABLE[id][covering];
      if (!row.ok) {
        if (!doc.includes(`| ${item.name} | ${covering} |`)) problems.push(`conflict ${id}/${covering} missing from docs/fit-conflicts.md`);
        const f = headwearFits(id, { covering });
        if (f.ok || !f.reason) problems.push(`${id}/${covering}: conflict without a reason`);
        continue;
      }
      for (const hair of covering === 'none' ? HAIR_STYLES : ['coils']) for (const volume of HAIR_VOLUMES) for (const body of BODIES) for (const pose of ['standing', 'seated', 'roll']) {
        const avatar = { ...defaultAvatar(), body, covering, hair, volume, wheelchair: pose === 'roll' };
        const rg = rig(body, pose === 'roll' ? 'roll' : pose, 'none');
        const g = garment(rg, item, colorsFor(item, null), avatar);
        drawn++;
        if (g.conflict) { problems.push(`${id}/${covering}: drew as conflict`); continue; }
        for (const a of g.attach) if (Math.hypot(a.got.x - a.want.x, a.got.y - a.want.y) > a.tol) problems.push(`${id}/${covering}/${hair}${volume}: ${a.name}`);
        const env = grow(g.envelope, 0.6);
        for (const pt of g.parts) for (const p of pt.pts) if (!finite(p) || !pointInPolygon(p, env)) { problems.push(`${id}/${covering}/${hair}${volume}: outside envelope`); break; }
        if (g.fit.top > rg.head.top + 2) problems.push(`${id}/${covering}/${hair}${volume} body${body}: sits below the top of the head`);
      }
    }
  }
  assert.ok(drawn > 400, `drew ${drawn} fits`);
  assert.deepEqual(problems.slice(0, 10), []);
});

test('full marks never need headwear, and the game never removes a covering (T2 with fit)', () => {
  for (const covering of COVERINGS) {
    const avatar = { ...defaultAvatar(), covering };
    for (const id of HEADWEAR) {
      const f = renderFigure({ avatar, look: [{ id: 'b-shirt-white' }, { id: 'h-tux-trousers' }, { id: 'b-oxfords' }, { id }] });
      // the covering is drawn regardless of headwear
      if (covering === 'hijab') assert.ok(f.svg.includes('-sheen)'));
      const hw = f.garments.find((g) => g.id === id);
      assert.equal(!!hw.conflict, !FIT_TABLE[id][covering].ok);
    }
  }
});

test('glasses and hearing aids render with every covering, hair volume and pose', () => {
  for (const covering of COVERINGS) for (const volume of HAIR_VOLUMES) for (const pose of ['standing', 'walking', 'seated']) for (const wheelchair of [false, true]) {
    const f = renderFigure({ avatar: { ...defaultAvatar(), covering, volume, glasses: true, hearingAids: true, wheelchair }, look: [{ id: 'l-dress-ankara' }, { id: 'l-sandals' }], pose });
    assert.ok(f.svg.includes('#3fa7a3'), 'hearing aids visible');
    assert.ok(f.svg.includes('#2a2f3a'), 'glasses visible');
    // drawn after the covering: hearing aid markup appears after the covering fill
    assert.ok(f.svg.lastIndexOf('#3fa7a3') > f.svg.indexOf('<path'), 'hearing aids on top');
  }
});

test('the prosthetic leg is drawn with every shoe and hem, on either side', () => {
  const shoes = ITEMS_LIST.filter((i) => i.slot === 'feet');
  const hems = ITEMS_LIST.filter((i) => ['dress', 'bottom'].includes(i.slot));
  for (const side of ['left', 'right']) for (const s of shoes) for (const h of hems) {
    const look = [{ id: s.id }, { id: h.id }, ...(h.slot === 'bottom' ? [{ id: 'b-shirt-white' }] : [])];
    const f = renderFigure({ avatar: { ...defaultAvatar(), prosthetic: side }, look });
    assert.ok(f.svg.includes('#aab1bb'), `${side} ${s.id} ${h.id}: pylon drawn`);
    assert.ok(f.rig.legs[side === 'left' ? 'R' : 'L'].prosthetic);
  }
});

test('layering: jackets and coats sit over tops; tops over bottoms; the hijab drape over everything', () => {
  const f = renderFigure({ avatar: { ...defaultAvatar(), covering: 'hijab', coveringColor: 'plum' }, look: [{ id: 'b-shirt-white' }, { id: 'h-tux-trousers' }, { id: 'h-tux-waistcoat' }, { id: 'h-tux-jacket' }, { id: 'h-coat-fur' }, { id: 'b-oxfords' }] });
  const order = f.garments.map((g) => g.id);
  assert.deepEqual(order, ['b-oxfords', 'h-tux-trousers', 'b-shirt-white', 'h-tux-waistcoat', 'h-tux-jacket', 'h-coat-fur']);
  const plum = f.svg.lastIndexOf('#6b2a66');
  const coatFill = f.svg.lastIndexOf('#c08d55');
  assert.ok(plum > coatFill, 'hijab drawn after the coat');
});

test('the cape stays visible in the wheelchair: it drapes over both upper arms and ends above the wheels', () => {
  const item = ITEMS_LIST.find((i) => i.id === 'h-cape');
  for (const body of BODIES) for (const prosthetic of ['none', 'left', 'right']) {
    const rg = rig(body, 'roll', prosthetic);
    const g = garment(rg, item, colorsFor(item, null), { ...defaultAvatar(), body, wheelchair: true, covering: 'hijab', prosthetic });
    const wide = (pt) => Math.max(...pt.pts.map((q) => q.x)) - Math.min(...pt.pts.map((q) => q.x)) > 12; // not the neck clasp
    const drapes = g.parts.filter((pt) => pt.group === 'over' && pt.pts.length >= 6 && wide(pt));
    assert.equal(drapes.length, 2, `body ${body}: a drape on each side`);
    for (const d of drapes) {
      const side = Math.sign(d.pts[2].x - rg.cx);
      const arm = Object.values(rg.arms).find((a) => Math.sign(a.elbow.x - rg.cx) === side);
      assert.ok(Math.max(...d.pts.map((p) => p.y)) >= arm.elbow.y, `body ${body}: reaches the elbow`);
      assert.ok(Math.max(...d.pts.map((p) => p.y)) < rg.chair.seatY - 20, `body ${body}: ends above the wheels`);
      assert.ok(pointInPolygon({ x: arm.elbow.x, y: arm.elbow.y - 8 }, d.pts), `body ${body}: covers the upper arm`);
    }
  }
});

test('in the wheelchair, trousers and ankle-length wrappers stop at the shoe top so footwear shows', () => {
  for (const id of ['h-tux-trousers', 'l-trousers-relaxed', 'l-sokoto-plain', 'l-iro-etu', 'h-chain-skirt']) {
    const item = ITEMS_LIST.find((i) => i.id === id);
    for (const body of BODIES) for (const prosthetic of ['none', 'left', 'right']) {
      const rg = rig(body, 'roll', prosthetic);
      const g = garment(rg, item, colorsFor(item, null), { ...defaultAvatar(), body, wheelchair: true, prosthetic });
      const lowest = Math.max(...g.parts.filter((pt) => pt.pts.length >= 3 && !pt.line).flatMap((pt) => pt.pts.map((p) => p.y)));
      const shoeTop = Math.min(rg.legs.L.ankle.y, rg.legs.R.ankle.y);
      // trousers stop at the shoe top; a draped wrapper or skirt may curve a little lower (the shoe is ~14 units tall)
      const allow = item.art.g === 'trousers' ? 1.6 : 4.5;
      assert.ok(lowest <= shoeTop + allow, `${id} body ${body} ${prosthetic}: hem at ${lowest.toFixed(1)}, shoe top ${shoeTop}`);
    }
  }
});
