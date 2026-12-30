// Judge lines (Pitch v2 section 10). Reason codes come from the calculation; the variant is
// FNV-1a32(showId + ":" + attempt + ":" + judge) mod n. Templates name only items, swatches and elements.
import { fnv1a32 } from './hash.js';
import { BANK, INES, INES_NEXT, SCHEME_NAMES } from '../content/comments.js';
import { JUDGES } from '../content/cast.js';
import { PRONOUN_WORDS } from '../content/identity.js';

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

// Judge lines are written for one thing ("The {item} is…", "That {item}?"), so items named in the
// plural are named as a pair: "That pair of tuxedo trousers?", "The pair of loafers is…".
const PLURAL_NAME = /(trousers|shoes|pumps|gloves|sandals|loafers|oxfords|stockings)$/i;
export function judgeItemName(name) {
  return PLURAL_NAME.test(name) ? `pair of ${inlineName(name)}` : name;
}

function itemName(content, id) {
  return content.items[id] ? judgeItemName(content.items[id].name) : id;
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

// When no single change gains 3 or more points: the lowest-scoring judge (Craft counts only when
// scored; ties go in judging order), so the player knows which note to act on next.
export function inesNext(lines) {
  const scored = lines.filter((l) => l.score !== null && l.score !== undefined);
  if (!scored.length) return null;
  const low = scored.reduce((a, b) => (b.score < a.score ? b : a));
  if (low.score >= 90) return { text: INES_NEXT.strong[0], line: null };
  const j = JUDGES.find((x) => x.id === low.judge);
  const text = INES_NEXT.gap[0]
    .replace('{category}', j.categoryName.toLowerCase())
    .replace('{score}', String(low.score))
    .replace('{judge}', j.name.split(' ')[0]);
  return { text, line: low, judge: j };
}

const CATEGORY_NAMES = Object.freeze({ T: 'Theme', C: 'Color', K: 'Craft', P: 'Creativity' });

// The categories where a rival scored higher than the player (a category not scored for either is skipped).
export function rivalEdges(mine, theirs) {
  return ['T', 'C', 'K', 'P'].filter((k) => mine[k] !== null && theirs[k] !== null && theirs[k] > mine[k])
    .map((k) => ({ category: k, name: CATEGORY_NAMES[k], theirs: theirs[k], mine: mine[k] }));
}

export function scoreLine(result) {
  return ['T', 'C', 'K', 'P'].map((k) => `${CATEGORY_NAMES[k]} ${result[k] === null ? 'not scored' : result[k]}`).join(' · ');
}

// After a Restyle: how this walk compares with the one before it, category by category.
export function walkDelta(prev, cur) {
  const d = cur.total - prev.total;
  const head = d === 0
    ? `Same total as your last walk (${prev.total}).`
    : `${d > 0 ? 'Up' : 'Down'} ${Math.abs(d)} from your last walk (${prev.total} to ${cur.total}).`;
  const moves = [];
  for (const k of ['T', 'C', 'K', 'P']) {
    const a = prev[k], b = cur[k];
    if (a === b) continue;
    if (a === null) moves.push(`${CATEGORY_NAMES[k]} now scored (${b})`);
    else if (b === null) moves.push(`${CATEGORY_NAMES[k]} no longer scored`);
    else moves.push(`${CATEGORY_NAMES[k]} ${a} to ${b} (${b > a ? '+' : '−'}${Math.abs(b - a)})`);
  }
  return moves.length ? `${head} ${moves.join(', ')}.` : `${head} No category changed.`;
}

export function inesLine(best, content, showId, attempt) {
  if (!best) return { text: INES.none[0], gain: 0 };
  const it = content.items[best.item];
  const vars = {
    item: it.name,
    swatch: best.cw ? colorwayName(content, it, best.cw) : '',
    other: best.from ? content.items[best.from.id].name : '',
  };
  const t = pick(INES[best.type], showId, attempt, 'ines');
  const build = best.type === 'remove' ? '' : ` It's ${it.textile}${it.technique ? `, ${it.technique}` : ''}.`;
  return { text: fill(t, vars, 'they') + build, gain: best.gain };
}
