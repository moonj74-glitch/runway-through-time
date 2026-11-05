// Judge lines (Pitch v2 section 10). Reason codes come from the calculation; the variant is
// FNV-1a32(showId + ":" + attempt + ":" + judge) mod n. Templates name only items, swatches and elements.
import { fnv1a32 } from './hash.js';
import { BANK, INES, SCHEME_NAMES } from '../content/comments.js';
import { PRONOUN_WORDS } from '../content/identity.js';
import { JUDGES } from '../content/cast.js';

export function band(score) {
  if (score >= 90) return 'b1';
  if (score >= 75) return 'b2';
  if (score >= 55) return 'b3';
  return 'b4';
}

const sortIds = (ids) => [...ids].sort();

function inlineName(name) {
  if (!name) return '';
  // "A sequined stage top" -> "a sequined stage top"; "T-strap evening shoes" stays as it is.
  return name.length > 1 && /[a-z ]/.test(name[1]) ? name[0].toLowerCase() + name.slice(1) : name;
}

export function fill(template, vars, pronouns) {
  const words = PRONOUN_WORDS[pronouns] || PRONOUN_WORDS.they;
  return template.replace(/\{(\w+)\}/g, (m, key, offset) => {
    if (key in words) return words[key];
    const v = vars[key];
    if (v == null) return m;
    const atStart = offset === 0 || /[.!?:]\s*$/.test(template.slice(0, offset));
    return atStart ? v[0].toUpperCase() + v.slice(1) : inlineName(v);
  });
}

function pick(list, showId, attempt, judge) {
  return list[fnv1a32(`${showId}:${attempt}:${judge}`) % list.length];
}

function lineFor(judge, code, b, showId, attempt) {
  const entry = BANK[judge][code];
  if (!entry) return null;
  const variants = entry[b];
  if (!variants) return null;
  return { judge, code, band: b, template: pick(variants, showId, attempt, judge) };
}

export function colorwayName(content, item, cwId) {
  const cw = item.colorways.find((c) => c.id === cwId) || item.colorways[0];
  const names = cw.colors.map(([sid]) => content.swatches[sid].name.toLowerCase());
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

function itemName(content, id) {
  return content.items[id] ? content.items[id].name : id;
}

function clusterItem(k) {
  return k ? sortIds(k.items)[0] : null;
}

function clusterSwatch(k) {
  return k ? [...k.swatches][0] : null;
}

// ---- reason codes ----

export function odetteReason(r, brief, content) {
  const T = r.theme;
  const ded = { missing: 60 - T.signature, period: 25 - T.period, occasion: 15 - T.occasion };
  const out = sortIds(Object.keys(T.status).filter((id) => T.status[id] === 'out'));
  const near = sortIds(Object.keys(T.status).filter((id) => T.status[id] === 'near'));
  const max = Math.max(ded.missing, ded.period, ded.occasion);
  const label = (eid) => brief.elements.find((e) => e.id === eid).label;
  if (max === 0) {
    const first = brief.elements.find((e) => T.credited.some((c) => c.element === e.id));
    return { code: 'elements', vars: { element: first ? first.label : brief.title } };
  }
  if (ded.missing === max) return { code: 'missing', vars: { element: label(T.missing[0]) } };
  if (ded.period === max) {
    if (out.length) return { code: 'out', vars: { item: itemName(content, out[0]) } };
    return { code: 'near', vars: { item: itemName(content, near[0]) } };
  }
  return { code: 'occasion', vars: { item: itemName(content, sortIds(T.occasionMisses)[0]) } };
}

export function junReason(r, content) {
  const c = r.color;
  const sw = (id) => (id ? content.swatches[id].name : '');
  if (c.route === 'neutral') {
    let dark = null;
    for (const e of r.look) {
      const it = content.items[e.id];
      if (it.kind === 'under') continue;
      const cw = it.colorways.find((x) => x.id === e.cw) || it.colorways[0];
      for (const [sid] of cw.colors) if (!dark || content.swatches[sid].L < content.swatches[dark].L) dark = sid;
    }
    return { code: 'neutral', vars: { swatch: sw(dark) } };
  }
  if (c.route === 'anchor') {
    const ar = c.anchorRoute;
    const anchors = sortIds(c.anchors);
    const first = itemName(content, anchors[0]);
    const caseCode = { pulled: 'anchor-pulled', 'clash-celebrated': 'anchor-clash', disconnected: 'anchor-disconnected', 'one-unpulled': 'anchor-unpulled', 'many-unpulled': 'anchor-many' }[ar.case];
    const up = ar.unpulled[0];
    if (caseCode === 'anchor-disconnected') return { code: caseCode, vars: { item: first, other: itemName(content, anchors[1] || anchors[0]) } };
    if (caseCode === 'anchor-unpulled' || caseCode === 'anchor-many') {
      return { code: caseCode, vars: { item: itemName(content, clusterItem(up)), swatch: sw(clusterSwatch(up)), other: first } };
    }
    return { code: caseCode, vars: { item: first } };
  }
  const scheme = c.scheme;
  const heaviest = c.dominant && c.dominant.length ? c.dominant.reduce((a, b) => (b.w > a.w ? b : a)) : null;
  if (scheme === 'scattered') return { code: 'scattered', vars: {} };
  if (scheme === 'unmatched') {
    const light = c.dominant.reduce((a, b) => (b.w < a.w ? b : a));
    return { code: 'unmatched', vars: { item: itemName(content, clusterItem(light)), swatch: sw(clusterSwatch(light)) } };
  }
  if (scheme.startsWith('near-')) {
    const d = c.dropped[0];
    return { code: c.dropped.length === 1 ? 'near1' : 'near2', vars: { item: itemName(content, clusterItem(d)), swatch: sw(clusterSwatch(d)) } };
  }
  return { code: scheme, vars: { swatch: sw(clusterSwatch(heaviest)), scheme: SCHEME_NAMES[scheme] || scheme } };
}

export function nanaReason(r, brief, content) {
  const K = r.craft;
  if (K.score === null) return { code: 'observe', vars: {} };
  const firstWith = (tag) => sortIds(r.look.filter((e) => content.items[e.id].tags.includes(tag)).map((e) => e.id))[0];
  if (K.broken.length) {
    const rule = content.rules[K.broken[0]];
    return { code: 'broken', vars: { item: itemName(content, firstWith(rule.a)), rule: rule.text } };
  }
  const rule = content.rules[K.kept[0]];
  return { code: 'kept', vars: { item: itemName(content, firstWith(rule.a)) } };
}

export function marcusReason(r, content) {
  const P = r.creativity;
  if (P.patterned) {
    const n = P.patterned.length;
    return { code: n >= 2 ? 'pm2' : n === 1 ? 'pm1' : 'pm0', vars: {} };
  }
  const unitItem = (u) => (u.statements.length ? u.statements[0] : u.accentItems[0]);
  const units = P.units;
  const lead = units[0] ? itemName(content, unitItem(units[0])) : itemName(content, r.mainItem);
  if (P.clutter > 0) return { code: 'clutter', vars: { item: lead } };
  if (units.length === 0) return { code: 'focal0', vars: {} };
  if (units.length === 1) return { code: 'focal1', vars: { item: lead } };
  if (units.length === 2) return { code: 'focal2', vars: { item: lead, other: itemName(content, unitItem(units[1])) } };
  return { code: 'focal3', vars: {} };
}

// ---- assembly ----

export function judgeLines(r, look, brief, content, showId, attempt) {
  const withLook = { ...r, look, mainItem: look.map((e) => e.id).find((id) => ['dress', 'top'].includes(content.items[id].slot)) };
  const out = [];
  const o = odetteReason(withLook, brief, content);
  out.push({ ...lineFor('odette', o.code, band(r.T), showId, attempt), vars: o.vars, score: r.T, category: 'T' });
  const j = junReason(withLook, content);
  out.push({ ...lineFor('jun', j.code, band(r.C), showId, attempt), vars: j.vars, score: r.C, category: 'C' });
  const n = nanaReason(withLook, brief, content);
  if (n.code === 'observe') {
    out.push({ judge: 'nana', code: 'observe', band: null, template: pick(brief.observations, showId, attempt, 'nana'), vars: {}, score: null, category: 'K' });
  } else {
    out.push({ ...lineFor('nana', n.code, band(r.K), showId, attempt), vars: n.vars, score: r.K, category: 'K' });
  }
  const m = marcusReason(withLook, content);
  out.push({ ...lineFor('marcus', m.code, band(r.P), showId, attempt), vars: m.vars, score: r.P, category: 'P' });
  return out;
}

export function whatWorked(lines) {
  let best = null;
  for (const l of lines) {
    if (l.score === null) continue;
    if (!best || l.score > best.score) best = l;
  }
  return best;
}

export function render(line, pronouns) {
  return fill(line.template, line.vars, pronouns);
}

// Which judges' scores a suggested change raises or lowers, so the tip says why it helps.
// Craft is left out when it is unscored before or after the change.
export function changeEffect(base, after) {
  const up = [], down = [];
  for (const j of JUDGES) {
    const a = base[j.category], b = after[j.category];
    if (typeof a !== 'number' || typeof b !== 'number' || a === b) continue;
    (b > a ? up : down).push(`${j.categoryName} (${a} to ${b})`);
  }
  const list = (xs) => (xs.length < 3 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
  if (!up.length) return '';
  return ` It raises ${list(up)}${down.length ? `, but lowers ${list(down)}` : ''}.`;
}

export function inesLine(best, content, showId, attempt, base = null) {
  if (!best) return { text: INES.none[0], gain: 0 };
  const it = content.items[best.item];
  const vars = {
    item: it.name,
    swatch: best.cw ? colorwayName(content, it, best.cw) : '',
    other: best.from ? content.items[best.from.id].name : '',
  };
  const t = pick(INES[best.type], showId, attempt, 'ines');
  const build = best.type === 'remove' ? '' : ` It's ${it.textile}${it.technique ? `, ${it.technique}` : ''}.`;
  const why = base && best.result ? changeEffect(base, best.result) : '';
  return { text: fill(t, vars, 'they') + build + why, gain: best.gain };
}

// After a Restyle, how this walk compares with the walk just before it: the total, each judge and the
// placement. Built only from the two stored results (scores and placements), so it says nothing about the
// avatar. Not shown for the first walk, or when the look repeats an earlier walk.
const ORD = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th'}`;
const signed = (v) => (v > 0 ? `+${v}` : v < 0 ? `\u2212${-v}` : '\u00b10');
export function sinceLastWalk(show, attempt, duplicate) {
  if (duplicate || !attempt || attempt.n < 2) return null;
  const prev = show.attempts.find((a) => a.n === attempt.n - 1);
  if (!prev) return null;
  const now = attempt.result, was = prev.result;
  const judges = [['Theme', 'T'], ['Color', 'C'], ['Craft', 'K'], ['Creativity', 'P']].map(([name, k]) => {
    if (now[k] === null && was[k] === null) return `${name}: not scored either time`;
    if (now[k] === null) return `${name}: not scored this time (was ${was[k]})`;
    if (was[k] === null) return `${name}: ${now[k]} (not scored last time)`;
    return now[k] === was[k] ? `${name}: stayed at ${now[k]}` : `${name}: ${was[k]} \u2192 ${now[k]} (${signed(now[k] - was[k])})`;
  });
  const total = `Total: ${was.total} \u2192 ${now.total} (${signed(now.total - was.total)}).`;
  const place = attempt.placement === prev.placement ? `You stayed in ${ORD(attempt.placement)} place.`
    : `You moved from ${ORD(prev.placement)} to ${ORD(attempt.placement)} place.`;
  return { prevN: prev.n, total, place, judges };
}
