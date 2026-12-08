// Content versions (CLAUDE.md: earlier tables stay registered). 0.1.0 -> 0.1.1 on Dec 8, 2026:
// the stole's museum source changed (a scoring field) and New York became a candidate theme.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newProfile, createShow, startShow, commitAttempt, closeStaleShows, judgeLook, clone, ledgerProblems, rebuildRivals, normalizeLook, summarize } from '../../site/js/core/game.js';
import { CONTENT, CONTENT_VERSION, CONTENT_BY_VERSION, contentFor, BRIEFS, ITEMS_BY_ID, THEMES, BETA_THEMES, HELD_THEMES, themeInBeta } from '../../site/js/content/index.js';
import { score } from '../../site/js/core/scorer.js';
import { defaultAvatar, defaultSettings } from '../../site/js/content/identity.js';
import { validateProfile } from '../../site/js/save/validate.js';
import { searchLooks } from '../lib/search.mjs';
import { STARTER } from '../../site/js/content/index.js';

const mk = () => newProfile({ profileId: 'p-test0002', nickname: 'Tester', avatar: defaultAvatar(), settings: defaultSettings() });

test('current and earlier content versions are both registered', () => {
  assert.equal(CONTENT_VERSION, 'content-0.1.1');
  assert.ok(CONTENT_BY_VERSION['content-0.1.0']);
  assert.equal(contentFor(CONTENT_VERSION), CONTENT);
  assert.equal(contentFor('content-9.9.9'), null);
});

test('the stole points at its new museum record now, and at the old one under 0.1.0', () => {
  const now = ITEMS_BY_ID['b-stole'];
  assert.match(now.uses[0].src, /2009\.300\.2610/);
  assert.deepEqual([now.uses[0].from, now.uses[0].to, now.uses[0].basis], [1949, 1950, 'made']);
  const old = contentFor('content-0.1.0').items['b-stole'];
  assert.match(old.uses[0].src, /2009\.300\.784/);
  assert.deepEqual([old.uses[0].from, old.uses[0].to, old.uses[0].basis], [1953, 1953, 'worn']);
  // nothing else differs between the two tables
  const a = contentFor('content-0.1.0'), b = CONTENT;
  for (const id of Object.keys(b.items)) if (id !== 'b-stole') assert.equal(a.items[id], b.items[id]);
  assert.equal(a.rules, b.rules);
  assert.equal(a.swatches, b.swatches);
});

test('brief statuses per version: 0.1.0 kept New York as preview, 0.1.1 makes it a candidate', () => {
  assert.equal(CONTENT_BY_VERSION['content-0.1.0'].briefStatus.FA, 'preview');
  assert.equal(CONTENT_BY_VERSION['content-0.1.1'].briefStatus.FA, 'candidate');
  for (const id of Object.keys(BRIEFS)) assert.equal(CONTENT_BY_VERSION[CONTENT_VERSION].briefStatus[id], BRIEFS[id].status);
});

function oldFaProfile() {
  // a New York show opened under 0.1.0: preview status, old stole record, rewards held
  let p = mk();
  const r = createShow(p, 'FA', 's-fa-legacy1');
  assert.ok(r.ok);
  const show = { ...r.show, contentVersion: 'content-0.1.0', briefStatus: 'preview' };
  // rivals as 0.1.0 built them
  show.rivals = rebuildRivals(show).map((x, i) => ({ ...show.rivals[i], candidate: x.candidate, look: normalizeLook(x.look), result: summarize(x.result) }));
  p = startShow(p, show);
  p.contentVersion = 'content-0.1.0';
  const found = searchLooks(BRIEFS.FA, CONTENT, STARTER, { starts: 30 })[0].look.filter((e) => ITEMS_BY_ID[e.id].slot !== 'wrap');
  const look = [...found, { id: 'b-stole', colorway: ITEMS_BY_ID['b-stole'].colorways[0].id }];
  const c = commitAttempt(p, show.showId, look);
  assert.ok(c.ok, c.reason);
  return { p: c.profile, look };
}

test('a 0.1.0 save still validates and its scores re-verify against the old tables', () => {
  const { p, look } = oldFaProfile();
  const s = p.shows[0];
  assert.equal(s.rewardPaid, 0, 'preview under 0.1.0 paid nothing');
  const old = score(look.map((e) => ({ ...e })), BRIEFS.FA, contentFor('content-0.1.0'), s.scorerVersion);
  assert.equal(judgeLook(s, look).total, old.total);
  assert.deepEqual(ledgerProblems(p), []);
  const v = validateProfile(clone(p));
  assert.equal(v.ok, true, v.error);
  // claiming candidate status under 0.1.0 is refused
  const forged = clone(p); forged.shows[0].briefStatus = 'candidate';
  assert.equal(validateProfile(forged).ok, false);
});

test('an open 0.1.0 show closes on load with its rewards as they stood', () => {
  const { p } = oldFaProfile();
  const { profile, changed } = closeStaleShows(p);
  assert.equal(changed, true);
  assert.equal(profile.shows[0].closedReason, 'version');
  assert.equal(profile.shows[0].rewardPaid, 0);
});

test('beta themes: Lagos is held back from the beta screens, Harlem and New York are offered', () => {
  assert.deepEqual([...HELD_THEMES], ['lagos']);
  assert.deepEqual([...BETA_THEMES], Object.keys(THEMES).filter((t) => t !== 'lagos'));
  assert.equal(themeInBeta('lagos'), false);
  assert.equal(themeInBeta('basics'), true);
  assert.equal(themeInBeta('harlem'), true);
  assert.equal(BRIEFS.LA.status, 'preview');
});
