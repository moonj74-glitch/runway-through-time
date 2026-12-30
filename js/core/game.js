// Pure game-state transitions: shows, immutable attempts, rewards, surprises, purchases, Lookbook.
// Nothing here touches storage; callers build the new profile in memory, write it, and adopt it
// only after the write succeeds (Pitch v2 section 13).
import { score, placements, SCORER_VERSION, resolveLook, clothKey } from './scorer.js';
import { fnv1a32, mulberry32 } from './hash.js';
import { buildRival } from './rivals.js';
import { CONTENT, CONTENT_VERSION, contentFor, BRIEFS, BRIEF_ORDER, STARTER, PURCHASE_ORDER, ARCHIVE_ORDER, ECONOMY, ITEMS_BY_ID, themeInBeta } from '../content/index.js';
import { PERSONAS, RIVALS } from '../content/cast.js';
import { RIVAL_HEADWEAR } from '../content/fit.js';
import { canonicalAlt } from '../content/alterations.js';

const RIVAL_HEADWEAR_SET = new Set(RIVAL_HEADWEAR);

// 2: look entries may carry `alt` (cosmetic alterations; never scored). Version 1 saves still load.
export const FORMAT_VERSION = 2;
export const LOOKBOOK_SIZE = 10;
// Keep gameplay and the portable save schema on the same history limits.
export const HISTORY_LIMITS = Object.freeze({ shows: 400, attempts: 100 });
const STARTER_SET = new Set(STARTER);

export function clone(x) {
  return JSON.parse(JSON.stringify(x));
}

// Alterations are part of a look's identity (a new hem is a new walk) but never of its score; an entry without
// them keys exactly as before, so version 1 saves and rivals are unchanged.
export function lookKey(look) {
  const alt = (a) => (a ? `~${Object.entries(a).map(([k, v]) => `${k}=${v}`).join(',')}` : '');
  return look.map((e) => `${e.id}:${e.cw ?? ITEMS_BY_ID[e.id].colorways[0].id}${alt(e.alt)}`).sort().join('|');
}

export function normalizeLook(look) {
  return look
    .map((e) => {
      const n = { id: e.id, cw: e.cw ?? ITEMS_BY_ID[e.id].colorways[0].id };
      const alt = canonicalAlt(ITEMS_BY_ID[e.id], e.alt);
      return alt ? { ...n, alt } : n;
    })
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export function ownedItems(profile) {
  return [...STARTER, ...Object.keys(profile.owned)].sort();
}

export function newProfile({ profileId, nickname, avatar, settings }) {
  return {
    format: 'rtt-profile',
    formatVersion: FORMAT_VERSION,
    gameId: 'runway-through-time',
    profileId,
    nickname,
    saveSeq: 0,
    writer: '',
    contentVersion: CONTENT_VERSION,
    scorerVersion: SCORER_VERSION,
    pin: null,
    avatar,
    settings,
    owned: {},
    purchases: [],
    shows: [],
    counters: { show: 0, purchase: 0, lookbook: 0 },
    lookbook: [],
    cardsUnlocked: [],
    cardsRead: [],
    balance: 0,
  };
}

// ---------- Rewards ----------

export function entitlement(placement, total) {
  return ECONOMY.base + (ECONOMY.placementBonus[placement] ?? 0) + (total >= ECONOMY.highScore ? ECONOMY.highScoreBonus : 0);
}

export function bestAttempt(show) {
  let best = null;
  for (const a of show.attempts) if (!best || a.result.total > best.result.total) best = a;
  return best;
}

export function showEntitlement(show) {
  if (show.briefStatus !== 'candidate') return 0;
  const best = bestAttempt(show);
  return best ? entitlement(best.placement, best.result.total) : 0;
}

// The surprise draw: raw uint32 before any division; values >= 4294960000 are rejected and the same stream advances.
export function surpriseDraw(showId) {
  const stream = mulberry32(fnv1a32(`${showId}:surprise`));
  let u;
  let draws = 0;
  do { u = stream.next(); draws++; } while (u >= ECONOMY.surpriseRejectAt);
  return { u, r: u % 10000, draws };
}

export function surpriseOutcome(r) {
  if (r < ECONOMY.goldenBelow) return 'golden';
  if (r < ECONOMY.archiveBelow) return 'archive';
  return 'none';
}

function nextArchivePiece(profile, theme) {
  const manifest = ARCHIVE_ORDER[theme];
  if (!manifest) return { missing: true };
  const next = manifest.items.find((id) => !profile.owned[id] && !STARTER_SET.has(id));
  return { validated: manifest.validated === true, next: next || null };
}

// The same complete rule constructs live rewards and verifies imported rewards.
export function surpriseRecord(profile, show) {
  const d = surpriseDraw(show.showId);
  const outcome = surpriseOutcome(d.r);
  const s = { ...d, outcome, itemId: null, thread: 0, held: false, reason: null };
  if (outcome === 'golden') {
    s.thread = ECONOMY.goldenThread;
  } else if (outcome === 'archive') {
    const a = nextArchivePiece(profile, BRIEFS[show.briefId].theme);
    if (a.missing || !a.validated) {
      s.held = true;
      s.reason = 'archive-manifest-unvalidated';
      s.itemId = a.next || null;
    } else if (a.next) {
      s.itemId = a.next;
    } else {
      s.outcome = 'archive-exhausted';
      s.thread = ECONOMY.goldenThread;
    }
  }
  if (show.briefStatus !== 'candidate') { s.held = true; s.reason = s.reason || 'preview-brief'; }
  return s;
}

// ---------- Shows ----------

export function canStartShow(profile) {
  return !profile.readOnly && profile.shows.length < HISTORY_LIMITS.shows;
}

export function rivalCast(showId) {
  return PERSONAS.map((p, i) => RIVALS[p.id][fnv1a32(`${showId}:cast:${i}`) % RIVALS[p.id].length].id);
}

// Creates a show: freezes the brief, versions, unlocked snapshot, seeds and rival looks.
export function createShow(profile, briefId, showId, headwearForRivals = RIVAL_HEADWEAR_SET) {
  if (!canStartShow(profile)) return { ok: false, reason: 'capacity' };
  const brief = BRIEFS[briefId];
  if (!brief) throw new Error(`unknown brief ${briefId}`);
  const unlocked = ownedItems(profile);
  const cast = rivalCast(showId);
  const rivals = PERSONAS.map((persona, index) => {
    const r = buildRival(showId, index, persona, brief, CONTENT, unlocked, headwearForRivals);
    if (!r.ok) return { index, persona: persona.id, castId: cast[index], unavailable: true };
    return {
      index, persona: persona.id, castId: cast[index], candidate: r.candidate,
      look: normalizeLook(r.look),
      result: summarize(r.result),
    };
  });
  if (rivals.some((r) => r.unavailable)) return { ok: false, reason: 'rival-unavailable' };
  return {
    ok: true,
    show: {
      showId, briefId, status: 'open', closedReason: null,
      scorerVersion: SCORER_VERSION, contentVersion: CONTENT_VERSION,
      briefStatus: brief.status,
      unlocked,
      rivals,
      attempts: [],
      rewardPaid: 0,
      surprise: null,
    },
  };
}

// Rebuilds a show's rival looks from its seed and frozen snapshot (used to verify imported saves).
export function rebuildRivals(show) {
  const brief = BRIEFS[show.briefId];
  return PERSONAS.map((persona, index) => buildRival(show.showId, index, persona, brief, contentFor(show.contentVersion) || CONTENT, show.unlocked, RIVAL_HEADWEAR_SET));
}

export function summarize(r) {
  return {
    T: r.T, C: r.C, K: r.K, P: r.P, total: r.total, coverage: r.coverage, path: r.path,
    colorRoute: r.color.route, colorScheme: r.color.scheme,
    hits: r.theme.hits, period: r.theme.period, occasion: r.theme.occasion, signature: r.theme.signature,
  };
}

export function findShow(profile, showId) {
  return profile.shows.find((s) => s.showId === showId) || null;
}

// Starting a later show permanently supersedes an earlier one. Import admission
// and runtime continuation share this chronological invariant.
export function showLifecycleValid(shows) {
  return shows.every((s, i) => s.status === 'open'
    ? i === shows.length - 1 && s.closedReason === null
    : s.status === 'closed' && ['new-show', 'version', 'left'].includes(s.closedReason)
      && (s.closedReason !== 'new-show' || i < shows.length - 1));
}

export function openShow(profile) {
  if (!showLifecycleValid(profile.shows)) return null;
  const last = profile.shows.at(-1);
  return last?.status === 'open' ? last : null;
}

export function closeShow(profile, showId, reason) {
  const p = clone(profile);
  const s = findShow(p, showId);
  if (s && s.status === 'open') { s.status = 'closed'; s.closedReason = reason; }
  return p;
}

// Adds a new show, closing any open one first (a new brief closes the previous show).
export function startShow(profile, show) {
  if (!canStartShow(profile)) throw new RangeError('capacity');
  const p = clone(profile);
  for (const s of p.shows) if (s.status === 'open') { s.status = 'closed'; s.closedReason = 'new-show'; }
  p.shows.push(show);
  p.counters.show += 1;
  return p;
}

// Shows opened under other rules close with their best result and payments as they stand.
export function closeStaleShows(profile) {
  let changed = false;
  const p = clone(profile);
  for (const s of p.shows) {
    if (s.status === 'open' && (s.scorerVersion !== SCORER_VERSION || s.contentVersion !== CONTENT_VERSION)) {
      s.status = 'closed';
      s.closedReason = 'version';
      changed = true;
    }
  }
  return { profile: p, changed };
}

// Scores a look for an open show (does not change state).
export function judgeLook(show, look) {
  const brief = BRIEFS[show.briefId];
  const r = score(normalizeLook(look), brief, contentFor(show.contentVersion) || CONTENT, show.scorerVersion);
  if (!r.ok) return r;
  const totals = [r.total, ...show.rivals.map((x) => x.result.total)];
  const place = placements(totals);
  return { ...r, placement: place[0], placements: place };
}

// Commits an attempt. Duplicate walks of the same look reuse the existing attempt (no new attempt, no payment).
export function commitAttempt(profile, showId, look) {
  const show0 = findShow(profile, showId);
  if (!show0) return { ok: false, reason: 'no-show' };
  if (openShow(profile)?.showId !== showId) return { ok: false, reason: 'show-closed' };
  const norm = normalizeLook(look);
  const key = lookKey(norm);
  const dup = show0.attempts.find((a) => lookKey(a.look) === key);
  if (dup) return { ok: true, duplicate: true, profile, attempt: dup, events: { paid: 0, surprise: null, card: null } };
  if (show0.attempts.length >= HISTORY_LIMITS.attempts) return { ok: false, reason: 'capacity' };
  for (const e of norm) {
    if (!show0.unlocked.includes(e.id)) return { ok: false, reason: 'item-not-unlocked', detail: e.id };
  }
  const judged = judgeLook(show0, norm);
  if (!judged.ok) return { ok: false, reason: 'unavailable', detail: judged.reason };
  const p = clone(profile);
  const show = findShow(p, showId);
  const attempt = {
    n: show.attempts.length + 1,
    look: norm,
    result: summarize(judged),
    placement: judged.placement,
  };
  show.attempts.push(attempt);
  const events = { paid: 0, surprise: null, card: null, newBest: false, firstAttempt: attempt.n === 1 };
  const best = bestAttempt(show);
  events.newBest = best === attempt;
  // Ordinary payment: pay the increase in entitlement only.
  const ent = showEntitlement(show);
  const delta = Math.max(0, ent - show.rewardPaid);
  if (delta > 0) { show.rewardPaid += delta; p.balance += delta; events.paid = delta; }
  // Surprise: decided once, at the first committed attempt.
  if (attempt.n === 1 && !show.surprise) {
    const s = surpriseRecord(p, show);
    if (!s.held) {
      if (s.itemId) p.owned[s.itemId] = { source: 'surprise', ref: show.showId };
      p.balance += s.thread;
    }
    show.surprise = s;
    events.surprise = s;
  }
  const cardId = BRIEFS[show.briefId].card;
  if (cardId && !p.cardsUnlocked.includes(cardId)) { p.cardsUnlocked.push(cardId); events.card = cardId; }
  return { ok: true, duplicate: false, profile: p, attempt, judged, events };
}

// ---------- Purchases ----------

export function nextPurchase(profile, theme) {
  const order = PURCHASE_ORDER[theme] || [];
  return order.find((id) => !profile.owned[id]) || null;
}

export function purchase(profile, theme, expectedItemId) {
  const itemId = nextPurchase(profile, theme);
  if (!itemId) return { ok: false, reason: 'sold-out' };
  if (expectedItemId && expectedItemId !== itemId) return { ok: false, reason: 'stale' };
  if (profile.balance < ECONOMY.unlockPrice) return { ok: false, reason: 'balance' };
  const p = clone(profile);
  p.counters.purchase += 1;
  const id = `pu-${p.counters.purchase}`;
  p.purchases.push({ id, itemId, theme, cost: ECONOMY.unlockPrice });
  p.owned[itemId] = { source: 'purchase', ref: id };
  p.balance -= ECONOMY.unlockPrice;
  return { ok: true, profile: p, itemId };
}

// ---------- Lookbook ----------

export function credits(look) {
  return look.map((e) => `${ITEMS_BY_ID[e.id].name}: ${ITEMS_BY_ID[e.id].credit}`);
}

export function saveToLookbook(profile, { showId, attemptN, avatar }, replaceId = null) {
  const show = findShow(profile, showId);
  const attempt = show && show.attempts.find((a) => a.n === attemptN);
  if (!attempt) return { ok: false, reason: 'no-attempt' };
  if (!replaceId && profile.lookbook.length >= LOOKBOOK_SIZE) return { ok: false, reason: 'full' };
  if (replaceId && !profile.lookbook.some((e) => e.id === replaceId)) return { ok: false, reason: 'stale' };
  const p = clone(profile);
  p.counters.lookbook += 1;
  const entry = {
    id: `lb-${p.counters.lookbook}`,
    showId, briefId: show.briefId, attemptN,
    look: clone(attempt.look),
    avatar: clone(avatar),
    result: clone(attempt.result),
    placement: attempt.placement,
    scorerVersion: show.scorerVersion,
    contentVersion: show.contentVersion,
    credits: credits(attempt.look),
  };
  if (replaceId) p.lookbook = p.lookbook.map((e) => (e.id === replaceId ? entry : e));
  else p.lookbook.push(entry);
  return { ok: true, profile: p, entry };
}

export function removeFromLookbook(profile, id) {
  const p = clone(profile);
  p.lookbook = p.lookbook.filter((e) => e.id !== id);
  return p;
}

// ---------- Cards ----------

export function markCardRead(profile, cardId) {
  if (profile.cardsRead.includes(cardId)) return profile;
  const p = clone(profile);
  p.cardsRead.push(cardId);
  return p;
}

// ---------- Ledger ----------

export function ledgerProblems(profile) {
  const problems = [];
  // Format 1 freezes the COMPLETE inventory at each show's creation. This determines
  // acquisition intervals without inventing timestamps for older saves. Purchases are
  // replayed in their recorded order before the first show that contains each item.
  const inventory = new Set(STARTER);
  let purchaseIndex = 0, runningBalance = 0;
  const applyPurchase = () => {
    const pu = profile.purchases[purchaseIndex++];
    if (runningBalance < pu.cost) problems.push(`purchase ${pu.id} precedes its funding`);
    runningBalance -= pu.cost;
    inventory.add(pu.itemId);
  };
  for (const show of profile.shows) {
    let needed = purchaseIndex - 1;
    profile.purchases.forEach((pu, i) => { if (show.unlocked.includes(pu.itemId)) needed = Math.max(needed, i); });
    while (purchaseIndex <= needed) applyPurchase();
    if (show.unlocked.length !== inventory.size || !show.unlocked.every(id => inventory.has(id))) problems.push(`show ${show.showId} inventory precedes acquisition or omits owned items`);
    runningBalance += show.rewardPaid;
    if (show.surprise && !show.surprise.held) {
      runningBalance += show.surprise.thread;
      if (show.surprise.itemId) inventory.add(show.surprise.itemId);
    }
  }
  while (purchaseIndex < profile.purchases.length) applyPurchase();
  if (runningBalance !== profile.balance) problems.push('chronological balance mismatch');
  let sum = 0;
  const sources = new Map();
  // Archive pieces are never sold. Replay only earlier earned Archive pieces,
  // not the final owned map (which includes rewards from later shows).
  const archiveState = { owned: {} };
  const addSource = (itemId, src) => {
    if (sources.has(itemId)) problems.push(`item ${itemId} has two sources`);
    sources.set(itemId, src);
  };
  for (const s of profile.shows) {
    sum += s.rewardPaid;
    if (s.attempts.length > 0 && s.rewardPaid !== showEntitlement(s)) problems.push(`show ${s.showId} rewardPaid ${s.rewardPaid} != entitlement ${showEntitlement(s)}`);
    if (s.attempts.length === 0 && (s.rewardPaid !== 0 || s.surprise)) problems.push(`show ${s.showId} paid without an attempt`);
    if (s.surprise) {
      const expected = surpriseRecord(archiveState, s);
      if (Object.keys(expected).some((k) => s.surprise[k] !== expected[k])) problems.push(`show ${s.showId} surprise does not match the rules`);
      if (!expected.held) {
        sum += expected.thread;
        if (expected.itemId) {
          addSource(expected.itemId, `surprise:${s.showId}`);
          archiveState.owned[expected.itemId] = { source: 'surprise', ref: s.showId };
        }
      }
    } else if (s.attempts.length > 0) {
      problems.push(`show ${s.showId} has attempts but no surprise record`);
    }
  }
  const perTheme = {};
  for (const pu of profile.purchases) {
    sum -= pu.cost;
    if (pu.cost !== ECONOMY.unlockPrice) problems.push(`purchase ${pu.id} cost`);
    addSource(pu.itemId, `purchase:${pu.id}`);
    (perTheme[pu.theme] ||= []).push(pu.itemId);
  }
  for (const [theme, ids] of Object.entries(perTheme)) {
    const order = PURCHASE_ORDER[theme] || [];
    if (ids.some((id, i) => order[i] !== id)) problems.push(`purchases for ${theme} are out of order`);
  }
  if (sum !== profile.balance) problems.push(`balance ${profile.balance} != ledger ${sum}`);
  const ownedIds = Object.keys(profile.owned).sort();
  const sourced = [...sources.keys()].sort();
  if (JSON.stringify(ownedIds) !== JSON.stringify(sourced)) problems.push('owned items do not match their sources');
  for (const id of ownedIds) {
    if (STARTER_SET.has(id)) problems.push(`starter item ${id} listed as owned`);
    const src = profile.owned[id];
    const expected = sources.get(id);
    if (expected && `${src.source}:${src.ref}` !== expected) problems.push(`item ${id} source mismatch`);
  }
  if (profile.balance < 0) problems.push('negative balance');
  return problems;
}

// ---------- House record (derived; never stored, never pays) ----------

// Totals and honors worked out from the saved profile. Honors are for fun: they never pay thread,
// unlock anything or change a score, so they need no save field and no rules version.
export function houseRecord(profile, cardOrder = []) {
  const walked = profile.shows.filter((s) => s.attempts.length);
  const attempts = walked.flatMap((s) => s.attempts);
  const best = {};
  for (const s of walked) for (const a of s.attempts) if (!best[s.briefId] || a.result.total > best[s.briefId]) best[s.briefId] = a.result.total;
  // Only what the game offers now is asked for: a held theme (Lagos in the beta) can't be walked or bought.
  const offered = (byTheme) => Object.entries(byTheme).filter(([theme]) => themeInBeta(theme)).map(([, v]) => v);
  const briefIds = Object.keys(BRIEFS).filter((id) => themeInBeta(BRIEFS[id].theme));
  const purchasable = offered(PURCHASE_ORDER).flat();
  const archive = offered(ARCHIVE_ORDER).flatMap((t) => t.items);
  const improved = walked.some((s) => s.attempts.length > 1 && Math.max(...s.attempts.slice(1).map((a) => a.result.total)) > s.attempts[0].result.total);
  const stats = {
    shows: walked.length,
    walks: attempts.length,
    firsts: attempts.filter((a) => a.placement === 1).length,
    best,
    lookbook: profile.lookbook.length,
    unlocked: purchasable.filter((id) => profile.owned[id]).length,
    unlockable: purchasable.length,
    archiveFound: archive.filter((id) => profile.owned[id]).length,
    archiveTotal: archive.length,
    cardsRead: cardOrder.length ? profile.cardsRead.filter((id) => cardOrder.includes(id)).length : profile.cardsRead.length,
    cardsTotal: cardOrder.length,
  };
  const honors = [
    { id: 'first-walk', name: 'First walk', how: 'Walk the runway once.', got: stats.walks > 0 },
    { id: 'restyled', name: 'Second look', how: 'Restyle with Inés and beat your first walk in the same show.', got: improved },
    { id: 'first-place', name: 'Top of the room', how: 'Place first in a show.', got: stats.firsts > 0 },
    { id: 'perfect', name: 'A perfect 100', how: 'Score 100 on any brief.', got: attempts.some((a) => a.result.total === 100) },
    { id: 'every-brief', name: 'Through time', how: 'Walk every brief at least once.', got: briefIds.every((id) => id in best) },
    { id: 'lookbook', name: 'Full Lookbook', how: 'Fill all ten Lookbook pages.', got: stats.lookbook >= 10 },
    { id: 'reader', name: 'Archive reader', how: 'Read every Archive card.', got: cardOrder.length > 0 && cardOrder.every((c) => profile.cardsRead.includes(c)) },
    { id: 'collector', name: 'Full wardrobe', how: 'Unlock every piece in the shop.', got: stats.unlocked === stats.unlockable },
  ];
  return { stats, honors, career: careerRank(stats.shows) };
}

// Today's brief: the player's local calendar day picks one brief in turn. The date only chooses which
// brief is suggested; it never changes a score, a reward or anything saved.
export function dailyBriefId(date = new Date(), order = BRIEF_ORDER) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  return order[day % order.length];
}

// Career ladder: a title earned by shows walked. Like honors, it never pays, unlocks or changes a score.
export const CAREER_RANKS = [
  { at: 0, title: 'Intern' },
  { at: 1, title: 'Assistant Stylist' },
  { at: 3, title: 'Stylist' },
  { at: 6, title: 'Senior Stylist' },
  { at: 10, title: 'Head Stylist' },
  { at: 15, title: 'Creative Director' },
];
export function careerRank(shows) {
  const i = CAREER_RANKS.findLastIndex((r) => shows >= r.at);
  const next = CAREER_RANKS[i + 1] || null;
  return { title: CAREER_RANKS[i].title, next: next && { title: next.title, showsToGo: next.at - shows } };
}

// ---------- Brief checklist (for the styling screen) ----------

// Which of the brief's signature elements the look covers, element by element, using the same item
// tags (and same-cloth rule) the Theme judge reads. It says nothing about scores: the judge still
// credits at most k elements and counts each piece toward at most two of them.
export function elementsCovered(look, brief, content = CONTENT) {
  const res = resolveLook(look, content);
  const rows = res.ok ? res.rows : [];
  return brief.elements.map((el) => {
    let covered = false;
    if (Array.isArray(el.any)) covered = rows.some((r) => r.item.tags.some((t) => el.any.includes(t)));
    else if (Array.isArray(el.all)) {
      const per = el.all.map((tag) => rows.filter((r) => r.item.tags.includes(tag)));
      if (per.every((p) => p.length)) {
        if (!el.sameCloth) covered = true;
        else {
          const keysPer = per.map((p) => new Set(p.map((r) => clothKey(r.item, r.cw.id)).filter((k) => k !== null)));
          covered = [...keysPer[0]].some((k) => keysPer.every((s) => s.has(k)));
        }
      }
    }
    return { id: el.id, label: el.label, headwear: !!el.headwear, covered };
  });
}
