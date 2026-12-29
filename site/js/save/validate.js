// Validation of profile snapshots, backups and Save Codes. Strict: unknown keys, unknown or future formats,
// unsafe keys, out-of-range values, unknown permanent IDs, inconsistent scores and broken ledgers are all refused.
// Semantic validation runs in bounded workers for imports, stored data, and gameplay writes.
import { CONTENT, BRIEFS, ITEMS_BY_ID, CARDS, GAME_ID, CONTENT_VERSION, CONTENT_BY_VERSION, PURCHASE_ORDER } from '../content/index.js';
import { SCORER_VERSION } from '../core/scorer.js';
import { BODIES, SKIN_TONES, HAIR_STYLES, HAIR_VOLUMES, HAIR_COLORS, COVERINGS, COVERING_COLORS, PROSTHETICS, PRONOUNS, POSES } from '../content/identity.js';
import { ledgerProblems, judgeLook, lookKey, FORMAT_VERSION, LOOKBOOK_SIZE, rivalCast, rebuildRivals, normalizeLook, ownedItems } from '../core/game.js';
import { STARTER } from '../content/index.js';
import { PERSONAS } from '../content/cast.js';
import { fnv1a32, hex32 } from '../core/hash.js';
import { parsePinRecord } from './pin.js';
import { credits, showLifecycleValid, HISTORY_LIMITS } from '../core/game.js';
import { canonicalAlt } from '../content/alterations.js';

export const MAX_TEXT_BYTES = 1_500_000;
// A backup file wraps a save in more text, and a Save Code wraps that again, so a save that fits
// always makes a backup that can come back. The save inside is still held to the limit above.
export const MAX_IMPORT_BYTES = 3 * MAX_TEXT_BYTES;
export const MAX_DEPTH = 12;
const LIMITS = { ...HISTORY_LIMITS, purchases: 40, lookbook: LOOKBOOK_SIZE, look: 20 };
const UNSAFE = new Set(['__proto__', 'constructor', 'prototype']);
const KNOWN_SCORERS = new Set([SCORER_VERSION]);
const KNOWN_CONTENT = new Set(Object.keys(CONTENT_BY_VERSION));

class Invalid extends Error {}
const fail = (msg) => { throw new Invalid(msg); };

// JSON.parse that refuses unsafe keys and excessive nesting.
export function safeParse(text, max = MAX_TEXT_BYTES) {
  if (typeof text !== 'string') fail('not text');
  if (text.length > max) fail('too large');
  let obj;
  try {
    obj = JSON.parse(text, (k, v) => { if (UNSAFE.has(k)) fail(`unsafe key ${k}`); return v; });
  } catch (e) {
    if (e instanceof Invalid) throw e;
    fail('not valid JSON');
  }
  const stack = [[obj, 0]];
  while (stack.length) {
    const [v, d] = stack.pop();
    if (d > MAX_DEPTH) fail('nested too deeply');
    if (v && typeof v === 'object') for (const x of Object.values(v)) stack.push([x, d + 1]);
  }
  return obj;
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
function keys(o, required, optional = []) {
  if (!isObj(o)) fail('expected an object');
  for (const k of Object.keys(o)) if (!required.includes(k) && !optional.includes(k)) fail(`unknown field ${k}`);
  for (const k of required) if (!(k in o)) fail(`missing field ${k}`);
}
const int = (v, lo, hi, name) => { if (!Number.isSafeInteger(v) || v < lo || v > hi) fail(`bad number ${name}`); return v; };
const str = (v, re, name, max = 80) => { if (typeof v !== 'string' || v.length > max || !re.test(v)) fail(`bad text ${name}`); return v; };
const bool = (v, name) => { if (typeof v !== 'boolean') fail(`bad flag ${name}`); return v; };
const oneOf = (v, list, name) => { if (!list.includes(v)) fail(`bad value ${name}`); return v; };
const arr = (v, max, name) => { if (!Array.isArray(v) || v.length > max) fail(`bad list ${name}`); return v; };

export const NICKNAME_RE = /^[^\u0000-\u001f\u007f<>]{1,24}$/u;

function checkAvatar(a) {
  keys(a, ['body', 'skin', 'hair', 'volume', 'hairColor', 'covering', 'coveringColor', 'glasses', 'hearingAids', 'prosthetic', 'wheelchair', 'pronouns', 'pose']);
  oneOf(a.body, BODIES, 'body');
  oneOf(a.skin, SKIN_TONES.map((s) => s.id), 'skin');
  oneOf(a.hair, HAIR_STYLES, 'hair');
  oneOf(a.volume, HAIR_VOLUMES, 'volume');
  oneOf(a.hairColor, Object.keys(HAIR_COLORS), 'hairColor');
  oneOf(a.covering, COVERINGS, 'covering');
  oneOf(a.coveringColor, COVERING_COLORS, 'coveringColor');
  bool(a.glasses, 'glasses'); bool(a.hearingAids, 'hearingAids'); bool(a.wheelchair, 'wheelchair');
  oneOf(a.prosthetic, PROSTHETICS, 'prosthetic');
  oneOf(a.pronouns, PRONOUNS, 'pronouns');
  oneOf(a.pose, POSES, 'pose');
}

function checkSettings(s) {
  keys(s, ['music', 'sfx', 'textSize', 'reducedMotion', 'readAloud', 'timer', 'timerSeconds', 'highContrast']);
  int(s.music, 0, 10, 'music'); int(s.sfx, 0, 10, 'sfx');
  oneOf(s.textSize, ['normal', 'large', 'larger'], 'textSize');
  oneOf(s.reducedMotion, ['system', 'on', 'off'], 'reducedMotion');
  bool(s.readAloud, 'readAloud'); bool(s.timer, 'timer'); bool(s.highContrast, 'highContrast');
  int(s.timerSeconds, 60, 600, 'timerSeconds');
}

// Alterations (format 2+) must be stored as canonicalAlt keeps them: only changed values, from the piece's lists.
function checkLook(look, name, formatVersion = 1) {
  arr(look, LIMITS.look, name);
  const slots = new Set();
  for (const e of look) {
    keys(e, ['id', 'cw'], formatVersion >= 2 ? ['alt'] : []);
    const it = ITEMS_BY_ID[e.id];
    if (typeof e.id !== 'string' || !Object.hasOwn(ITEMS_BY_ID,e.id)) fail(`unknown item ${String(e.id).slice(0, 40)}`);
    if (!it.colorways.some((c) => c.id === e.cw)) fail(`unknown colorway for ${e.id}`);
    if (Object.hasOwn(e, 'alt')) {
      keys(e.alt, [], ['length', 'sleeve', 'texture']);
      if (JSON.stringify(canonicalAlt(it, e.alt)) !== JSON.stringify(e.alt)) fail(`bad alterations for ${e.id}`);
    }
    if (slots.has(it.slot)) fail(`two items in one slot in ${name}`);
    slots.add(it.slot);
  }
}

const RESULT_KEYS = ['T', 'C', 'K', 'P', 'total', 'coverage', 'path', 'colorRoute', 'colorScheme', 'hits', 'period', 'occasion', 'signature'];
function checkResult(r, name) {
  keys(r, RESULT_KEYS);
  for (const k of ['T', 'C', 'P', 'total']) int(r[k], 0, 100, `${name}.${k}`);
  if (r.K !== null) int(r.K, 0, 100, `${name}.K`);
  oneOf(r.coverage, ['dress', 'separates'], `${name}.coverage`);
  arr(r.path, 8, `${name}.path`).forEach((p) => str(p, /^[\w:+./-]{1,60}$/, `${name}.path`));
  str(r.colorRoute, /^[a-z-]{1,20}$/, 'colorRoute');
  str(r.colorScheme, /^[a-z-]{1,40}$/, 'colorScheme');
  int(r.hits, 0, 7, 'hits'); int(r.period, 0, 25, 'period'); int(r.occasion, 0, 15, 'occasion'); int(r.signature, 0, 60, 'signature');
}

function sameResult(a, b) {
  return RESULT_KEYS.every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));
}

function checkPin(pin) {
  if (pin === null) return;
  keys(pin, ['v', 'alg', 'iter', 'salt', 'hash']);
  if (!parsePinRecord(pin)) fail('invalid PIN record');
}

// Validates a whole profile snapshot. Returns { ok, profile, summary } or { ok: false, error }.
export function validateProfile(p, { allowSeq = true } = {}) {
  try {
    keys(p, ['format', 'formatVersion', 'gameId', 'profileId', 'nickname', 'saveSeq', 'writer', 'contentVersion', 'scorerVersion', 'pin', 'avatar', 'settings', 'owned', 'purchases', 'shows', 'counters', 'lookbook', 'cardsUnlocked', 'cardsRead', 'balance']);
    if (p.format !== 'rtt-profile') fail('not a Runway Through Time profile');
    if (p.gameId !== GAME_ID) fail('a save from a different game');
    if (!Number.isSafeInteger(p.formatVersion)) fail('bad format version');
    if (p.formatVersion > FORMAT_VERSION) fail('this save comes from a newer version of the game');
    if (p.formatVersion < 1) fail('unknown format version');
    str(p.profileId, /^p-[a-z0-9]{8,24}$/, 'profileId');
    str(p.nickname, NICKNAME_RE, 'nickname', 24);
    if (allowSeq) int(p.saveSeq, 0, Number.MAX_SAFE_INTEGER, 'saveSeq');
    str(p.writer, /^[a-z0-9-]{0,40}$/, 'writer', 40);
    if (!KNOWN_CONTENT.has(p.contentVersion)) fail('this save uses content this version does not know');
    if (!KNOWN_SCORERS.has(p.scorerVersion)) fail('this save uses scoring rules this version does not know');
    checkPin(p.pin);
    checkAvatar(p.avatar);
    checkSettings(p.settings);
    keys(p.counters, ['show', 'purchase', 'lookbook']);
    for (const k of ['show', 'purchase', 'lookbook']) int(p.counters[k], 0, 100000, `counters.${k}`);
    int(p.balance, 0, 1_000_000, 'balance');
    if (!isObj(p.owned)) fail('bad owned');
    if (Object.keys(p.owned).length > 60) fail('too many owned items');
    for (const [id, src] of Object.entries(p.owned)) {
      if (!Object.hasOwn(ITEMS_BY_ID,id)) fail(`unknown owned item ${id.slice(0, 40)}`);
      keys(src, ['source', 'ref']);
      oneOf(src.source, ['purchase', 'surprise'], 'owned.source');
      str(src.ref, /^(pu-\d{1,6}|s-[a-z0-9-]{4,40})$/, 'owned.ref');
    }
    arr(p.purchases, LIMITS.purchases, 'purchases');
    const puIds = new Set();
    for (const pu of p.purchases) {
      keys(pu, ['id', 'itemId', 'theme', 'cost']);
      str(pu.id, /^pu-\d{1,6}$/, 'purchase.id');
      if (Number(pu.id.slice(3)) > p.counters.purchase) fail('purchase counter precedes an existing ID');
      if (puIds.has(pu.id)) fail('duplicate purchase id');
      puIds.add(pu.id);
      oneOf(pu.theme, Object.keys(PURCHASE_ORDER), 'purchase.theme');
      if (!PURCHASE_ORDER[pu.theme].includes(pu.itemId)) fail('purchase of an item that is not for sale');
      int(pu.cost, 0, 1000, 'purchase.cost');
    }
    arr(p.shows, LIMITS.shows, 'shows');
    const showIds = new Set();
    let open = 0;
    for (const s of p.shows) {
      keys(s, ['showId', 'briefId', 'status', 'closedReason', 'scorerVersion', 'contentVersion', 'briefStatus', 'unlocked', 'rivals', 'attempts', 'rewardPaid', 'surprise']);
      str(s.showId, /^s-[a-z0-9-]{4,40}$/, 'showId');
      if (showIds.has(s.showId)) fail('duplicate show');
      showIds.add(s.showId);
      if (typeof s.briefId !== 'string' || !Object.hasOwn(BRIEFS,s.briefId)) fail('unknown brief');
      oneOf(s.status, ['open', 'closed'], 'show.status');
      if (s.status === 'open') open++;
      if (s.closedReason !== null) oneOf(s.closedReason, ['new-show', 'version', 'left'], 'closedReason');
      if (!KNOWN_SCORERS.has(s.scorerVersion) || !KNOWN_CONTENT.has(s.contentVersion)) fail('show scored under unknown rules');
      if (s.briefStatus !== CONTENT_BY_VERSION[s.contentVersion].briefStatus[s.briefId]) fail('show brief status does not match its content version');
      arr(s.unlocked, 80, 'unlocked').forEach((id) => { if (typeof id !== 'string' || !Object.hasOwn(ITEMS_BY_ID,id)) fail('unknown unlocked item'); });
      arr(s.rivals, 3, 'rivals');
      if (s.rivals.length !== 3) fail('a show needs three rivals');
      const cast = rivalCast(s.showId);
      s.rivals.forEach((rv, i) => {
        keys(rv, ['index', 'persona', 'castId', 'candidate', 'look', 'result']);
        if (rv.index !== i || rv.persona !== PERSONAS[i].id || rv.castId !== cast[i]) fail('rival seating does not match the show seed');
        int(rv.candidate, 0, 25, 'rival.candidate');
        checkLook(rv.look, 'rival look');
        checkResult(rv.result, 'rival');
        rv.look.forEach((e) => { if (!s.unlocked.includes(e.id)) fail('rival used a locked item'); });
      });
      arr(s.attempts, LIMITS.attempts, 'attempts');
      const seen = new Set();
      s.attempts.forEach((a, i) => {
        keys(a, ['n', 'look', 'result', 'placement']);
        int(a.n, i + 1, i + 1, 'attempt.n');
        checkLook(a.look, 'attempt look', p.formatVersion);
        checkResult(a.result, 'attempt');
        int(a.placement, 1, 4, 'placement');
        const k = lookKey(a.look);
        if (seen.has(k)) fail('duplicate attempt');
        seen.add(k);
        a.look.forEach((e) => { if (!s.unlocked.includes(e.id)) fail('attempt used a locked item'); });
        // Recompute under the same rules: stored scores must match the scorer exactly.
        const again = judgeLook(s, a.look);
        if (!again.ok || again.placement !== a.placement || !sameResult(a.result, summarizeForCheck(again))) fail('an attempt score does not match the rules');
      });
      int(s.rewardPaid, 0, 1000, 'rewardPaid');
      if (s.surprise !== null) {
        keys(s.surprise, ['u', 'r', 'draws', 'outcome', 'itemId', 'thread', 'held', 'reason']);
        int(s.surprise.u, 0, 4294967295, 'surprise.u');
        int(s.surprise.r, 0, 9999, 'surprise.r');
        int(s.surprise.draws, 1, 1000, 'surprise.draws');
        oneOf(s.surprise.outcome, ['none', 'golden', 'archive', 'archive-exhausted'], 'surprise.outcome');
        if (s.surprise.itemId !== null && (typeof s.surprise.itemId !== 'string' || !Object.hasOwn(ITEMS_BY_ID,s.surprise.itemId))) fail('unknown surprise item');
        int(s.surprise.thread, 0, 10, 'surprise.thread');
        bool(s.surprise.held, 'surprise.held');
        if (s.surprise.reason !== null) oneOf(s.surprise.reason, ['preview-brief', 'archive-manifest-unvalidated'], 'surprise.reason');
      }
    }
    if (open > 1) fail('more than one open show');
    if (!showLifecycleValid(p.shows)) fail('invalid show lifecycle');
    for (const s of p.shows) {
      if (!STARTER.every((id) => s.unlocked.includes(id))) fail('a show snapshot is missing starter items');
      const ownedNow = new Set(ownedItems(p));
      if (!s.unlocked.every((id) => ownedNow.has(id))) fail('a show snapshot lists an item this profile does not own');
      const rebuilt = rebuildRivals(s);
      s.rivals.forEach((rv, i) => {
        const r = rebuilt[i];
        if (!r.ok || r.candidate !== rv.candidate || lookKey(normalizeLook(r.look)) !== lookKey(rv.look)) fail('a rival look does not match the show seed');
        if (!sameResult(rv.result, summarizeForCheck(r.result))) fail('a rival score does not match the rules');
      });
    }
    arr(p.lookbook, LIMITS.lookbook, 'lookbook');
    const lbIds = new Set();
    for (const e of p.lookbook) {
      keys(e, ['id', 'showId', 'briefId', 'attemptN', 'look', 'avatar', 'result', 'placement', 'scorerVersion', 'contentVersion', 'credits']);
      str(e.id, /^lb-\d{1,6}$/, 'lookbook.id');
      if (Number(e.id.slice(3)) > p.counters.lookbook) fail('Lookbook counter precedes an existing ID');
      if (lbIds.has(e.id)) fail('duplicate Lookbook entry');
      lbIds.add(e.id);
      str(e.showId, /^s-[a-z0-9-]{4,40}$/, 'lookbook.showId');
      if (typeof e.briefId !== 'string' || !Object.hasOwn(BRIEFS,e.briefId)) fail('unknown Lookbook brief');
      int(e.attemptN, 1, LIMITS.attempts, 'lookbook.attemptN');
      checkLook(e.look, 'Lookbook look', p.formatVersion);
      checkAvatar(e.avatar);
      checkResult(e.result, 'Lookbook');
      int(e.placement, 1, 4, 'lookbook.placement');
      str(e.scorerVersion, /^[\w.-]{1,30}$/, 'lookbook.scorerVersion');
      str(e.contentVersion, /^[\w.-]{1,30}$/, 'lookbook.contentVersion');
      arr(e.credits, LIMITS.look, 'credits').forEach((c) => str(c, /^[^\u0000-\u001f<>]{1,200}$/u, 'credit', 200));
      const show = p.shows.find(s => s.showId === e.showId);
      const attempt = show?.attempts.find(a => a.n === e.attemptN);
      if (!attempt || e.briefId !== show.briefId || e.scorerVersion !== show.scorerVersion || e.contentVersion !== show.contentVersion || e.placement !== attempt.placement || lookKey(e.look) !== lookKey(attempt.look) || !sameResult(e.result, attempt.result) || JSON.stringify(e.credits) !== JSON.stringify(credits(attempt.look))) fail('Lookbook entry does not match its saved attempt');
    }
    for (const list of ['cardsUnlocked', 'cardsRead']) {
      arr(p[list], 20, list).forEach((id) => { if (typeof id !== 'string' || !Object.hasOwn(CARDS,id)) fail('unknown card'); });
      if (new Set(p[list]).size !== p[list].length) fail(`duplicate card in ${list}`);
    }
    const problems = ledgerProblems(p);
    if (problems.length) fail(`ledger check failed: ${problems[0]}`);
    return { ok: true, profile: p, summary: summarizeProfile(p) };
  } catch (e) {
    if (e instanceof Invalid) return { ok: false, error: e.message };
    return { ok: false, error: 'unreadable save' };
  }
}

function summarizeForCheck(r) {
  return {
    T: r.T, C: r.C, K: r.K, P: r.P, total: r.total, coverage: r.coverage, path: r.path,
    colorRoute: r.color.route, colorScheme: r.color.scheme,
    hits: r.theme.hits, period: r.theme.period, occasion: r.theme.occasion, signature: r.theme.signature,
  };
}

export function summarizeProfile(p) {
  return {
    nickname: p.nickname,
    profileId: p.profileId,
    shows: p.shows.length,
    attempts: p.shows.reduce((s, x) => s + x.attempts.length, 0),
    balance: p.balance,
    lookbook: p.lookbook.length,
    owned: Object.keys(p.owned).length,
    cards: p.cardsUnlocked.length,
    hasPin: p.pin !== null,
  };
}

// ---------- Backup files and Save Codes ----------

export const BACKUP_FORMAT = 'runway-through-time-backup';
export const BACKUP_VERSION = 1;
export const CODE_PREFIX = 'RTT1.';

export function checksum(text) {
  return hex32(fnv1a32(text));
}

export function encodeBackup(profile, gameVersion) {
  const body = JSON.stringify(profile);
  return JSON.stringify({
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_VERSION,
    gameId: GAME_ID,
    gameVersion,
    note: 'Plain text. Anyone holding this file can read it, change it, or remove a PIN from it.',
    checksum: checksum(body),
    profile: body,
  }, null, 1);
}

function b64urlEncode(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(s) {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) fail('the Save Code has characters that don\'t belong');
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function encodeSaveCode(profile, gameVersion) {
  return CODE_PREFIX + b64urlEncode(encodeBackup(profile, gameVersion));
}

// Accepts a backup file's text or a Save Code. Returns { ok, profile, summary } or { ok: false, error }.
export function decodeImport(text) {
  try {
    if (typeof text !== 'string') fail('not text');
    if (text.length > MAX_IMPORT_BYTES) fail('this file is too large to be a save');
    let trimmed = text.trim();
    if (trimmed.startsWith('RTT')) {
      if (!trimmed.startsWith(CODE_PREFIX)) fail('this Save Code comes from a newer or unknown version');
      trimmed = b64urlDecode(trimmed.slice(CODE_PREFIX.length).replace(/\s+/g, ''));
    }
    const env = safeParse(trimmed, MAX_IMPORT_BYTES);
    keys(env, ['format', 'formatVersion', 'gameId', 'gameVersion', 'note', 'checksum', 'profile']);
    if (env.format !== BACKUP_FORMAT) fail('not a Runway Through Time backup');
    if (env.gameId !== GAME_ID) fail('a backup from a different game');
    if (!Number.isSafeInteger(env.formatVersion) || env.formatVersion < 1) fail('unknown backup format');
    if (env.formatVersion > BACKUP_VERSION) fail('this backup comes from a newer version of the game');
    str(env.gameVersion, /^\d{1,3}\.\d{1,3}\.\d{1,3}$/, 'gameVersion', 12);
    if (typeof env.note !== 'string' || env.note.length > 300) fail('bad note');
    if (typeof env.profile !== 'string') fail('bad backup body');
    if (checksum(env.profile) !== env.checksum) fail('the checksum doesn\'t match, so this backup was changed or damaged');
    const profile = safeParse(env.profile);
    return validateProfile(profile);
  } catch (e) {
    if (e instanceof Invalid) return { ok: false, error: e.message };
    return { ok: false, error: 'unreadable backup' };
  }
}
