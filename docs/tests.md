# Join of v0.3.1 work with the v0.3.2 beta fixes (Dec 21, 2026, branch claude-duet/20261221-runway-join-beta)

Run on December 21, 2026 in Claude Duet's cloud workspace (Node 22.24, Linux; no network, no browsers).

- Unit tests (`node --test tools/test/*.test.mjs`; Node 22 does not take the directory form that `npm test` now uses): 225 tests, 225 passed, 0 failed, 0 skipped (the two Windows symlink skips run on Linux). New: today's brief never suggests a held theme over 60 days and still reaches every beta brief; docs-consistency now checks D32/D33 instead of the pre-D32 preview state.
- Not run: `npm run e2e` (no browser here), real iPhone, iPad and Safari, Jason's playtest, a Nigerian reader's check of Lagos.

# NYC/Lagos validation pass, v0.3.1 work (local, not a test candidate)

Run on December 19, 2026 on Jason's Windows PC (Node 26.13.1; no network; Playwright browsers not installed).

- Fixed a silent validation failure: `npm test` and `npm run e2e` ran **0 tests and exited 0** on Windows, because cmd.exe passes the single-quoted glob in `package.json` through literally and Node matched no files. Both scripts now use the directory form (`node --test tools/test/`), which works under cmd.exe and sh alike. `npm run e2e` now fails loudly (browser executables missing) instead of silently passing.
- New `tools/test/docs-consistency.test.mjs` (8 tests): the offline half of the open New York and Lagos item-use validation (docs/content-flags.md, open item 3). It checks: FA/FB/LA/LB present, ordered, `preview`, with registered themes and real cards; every brief element tag resolves to at least one wardrobe item; every New York, Lagos and basics item is reachable through the starter, purchase and Archive lists; CL2 stays held and is scored by no brief, CL1 stays provisional, the New York and Lagos Archive manifests stay unvalidated; brief flags stay honest; LB's satisfiers carry provisional uses; all 34 rows of the docs/content-flags.md provisional table match items.js exactly (region, years, basis, evidence label) in both directions; all 86 source citations in the content files resolve to entries in docs/sources.md; brief years and k values match the docs.
- Unit tests (`npm test`): 217 tests, 215 passed, 0 failed, 2 skipped (Windows symlink permission).
- Browser tests: not run. The Playwright package resolves but no browser executables are installed on this PC, and no installs were allowed (`npx playwright install` needs network).
- External source verification (opening the museum and press pages behind the citations): not done, needs network. The New York and Lagos item-use validation therefore stays open per docs/content-flags.md; no status was upgraded.
- Flapper content: none exists in this repo (no file on any branch mentions "flapper"); nothing flapper-related was built, published, un-hidden or reworded. Held states verified intact: CL2, preview rewards on FA/FB/LA/LB, unvalidated New York and Lagos Archive manifests.

# Alterations in shows, save format 2 (approved 2026-12-09, merged locally into `claude/runway-0.3.1`)

Run on December 4 and 8, 2026 on Jason's Windows PC (Playwright 1.65.1).

- Unit tests: 209 tests, 207 passed, 0 failed, 2 skipped. New: an altered walk scores the same as the plain one; only changed, known values are kept; a new sleeve is a new walk that pays nothing more; the same look again is a duplicate; the Lookbook keeps the alterations; Save Codes round-trip; a Lookbook entry that differs from its attempt is refused. Validation refuses unknown prints, empty or unknown alterations, and any alteration in a format 1 save. Format 1 saves and backups still load and move to format 2 on their next write.
- New browser test (`alterations-show.test.mjs`): alter the shirt in a Harlem show, walk, same total, no extra thread, saved as format 2, Lookbook names the change. Passed in Chromium and WebKit.
- Full Chromium browser suite, all files: every test passed (the package test skips until `tools/package.mjs` is run). It was run in parts, because background runs were cut off when the session paused.
- WebKit: the alterations, Studio, saves and phone-styling files passed (16 of 16).

# Studio prints, v0.3.1 work (local, not a test candidate)

Run on December 4, 2026 on Jason's Windows PC (Playwright 1.65.1).

- Fit and alteration unit tests: 68 of 68 passed, including a new prints test (offered pieces exist, keep their own texture first, never reach Lagos cloth or the fur coat; unknown textures ignored; every print draws a pattern).
- All 97 print options drawn on one sheet and looked at (scratch output, not kept).
- Studio browser test (now also applies a stripe print): passed in Chromium and WebKit, desktop and iPhone. Contrast test: passed in Chromium (one earlier run timed out at 184 s on a fully loaded PC and passed when rerun in 10 s).
- Unit tests: 207 tests, 205 passed, 0 failed, 2 skipped.

# Alterations Room, v0.3.1 work (local, not a test candidate)

Run on November 22, 2026 on Jason's Windows PC (Playwright 1.65.1; Chromium and WebKit 27.2).

- Unit tests: 206 tests, 204 passed, 0 failed, 2 skipped (Windows symlink permission). New: every hem and sleeve option of the 12 alterable pieces passes the T20 fit checks on all five bodies, every pose and both prosthetic sides; each option list includes the piece's own value; unknown values are ignored.
- All 58 options drawn on one sheet and looked at (scratch output, not kept).
- Browser tests in WebKit: 28 tests, 27 passed, 0 failed, 1 skipped (release zip). The Studio test now alters a dress's hem and sleeves, checks the description and redrawn figure, and that Undo steps back.
- Browser tests in Chromium: 28 tests, 26 passed, 1 failed, 1 skipped. The failure was the keyboard-only show timing out while creating a profile on a busy PC (before the Studio); it passed when rerun alone (12 s).
- Not run: Safari on a real device; Jason's playtest.

# First WebKit pass, v0.3.1 work (local, not a test candidate)

Run on November 22, 2026 on Jason's Windows PC with Playwright 1.65.1 and its WebKit 27.2 build (`E2E_BROWSER=webkit`). This is Safari's engine on Windows, not Safari on an iPhone, iPad or Mac.

- Found and fixed a real Safari bug: on a first visit WebKit showed "An update is ready" (18 of 20 fresh visits), because it gives the page its first offline worker before that worker reports "installed". The banner slid in above Play and could make an early tap miss. An update now counts only when an older worker was already active: 0 of 20 after the fix. `offline.test.mjs` now checks that a first visit shows no update banner (fails on the old code in WebKit, passes on the fix in both browsers).
- Test-only adjustments, none in the game: Playwright's screenshot stylesheet and WebKit's cross-origin-isolation note are ignored (the game's CSP rightly refuses the first; the game never uses SharedArrayBuffer); the audio check accepts "Audio: none" when the browser has no Web Audio, as in Playwright's Windows WebKit. Real Safari has Web Audio, so music has not been heard in WebKit.
- Browser tests in WebKit: 28 tests, 26 passed, 0 failed, 1 skipped (release zip), 1 timed out at 240 s on a fully loaded PC (phone/tablet/desktop layouts; usually about 40 s). That test passed when rerun alone (156 s, still under load).
- Unit tests: 193 tests, 191 passed, 0 failed, 2 skipped.
- Browser tests in Chromium on the same code: 28 tests, 27 passed, 0 failed, 1 skipped (release zip).
- Not run: Safari on a real iPhone, iPad or Mac; Jason's playtest.

# Test results, v0.3.1 work (local, not a test candidate)

Run on November 21, 2026 on Jason's Windows PC, Chromium only (no WebKit, Safari, Firefox or real device).

- Unit tests (`node --test tools/test/*.test.mjs`): 193 tests, 191 passed, 0 failed, 2 skipped (Windows symlink permission). Adds the career ladder, today's brief and a syntax check of every site script.
- Browser tests (`npm run e2e` equivalent, one at a time): 28 tests, 27 passed, 0 failed, 1 skipped (the release-zip test, because no zip was built; `tools/package.mjs` needs a `zip` tool this PC lacks). New: Design Studio on desktop and iPhone; the Studio added to the layout and contrast checks; today's brief opens its brief; the career title on the House and House record.
- Commit d65ad09 did not load (a quote typo in the House screen); fixed in the next commit. The new syntax test fails on d65ad09 and passes on the fix.
- Not run: WebKit; real iPhone, iPad and Safari; Jason's playtest.

# Test report, v0.3.2 beta candidate

Run on December 8, 2026 in a cloud session, headless Node only.

- `npm test` (`node --test 'tools/test/*.test.mjs'`): 197 of 197 passed. New: content versions (old and new tables, a 0.1.0 save that still validates and re-scores, forged status refused, stale shows close), New York candidates pay once, Lagos held from the beta.
- Starter-set search: every brief still reaches 100, with and without head or eye pieces and with a turban.
- Not run: `npm run e2e` (the browser download is blocked in this cloud session), real iPhone, iPad and Safari, Jason's playtest, a Nigerian reader's check of Lagos.

# Test report, v0.3.0 test candidate

Run on November 15, 2026 in a cloud session, Chromium only (no WebKit, Safari, Firefox or real device).

- `npm test`: 190 of 190 passed (adds the brief-checklist, rival-comparison and wheelchair-footwear tests).
- `npm run e2e` (after `node tools/package.mjs`): 26 of 26 passed, including the phone look bar, avatar bar, rivals' looks, one-tap Restyle, photo pixel check, interrupted shows, contrast and layout tests.
- Contact sheets regenerated after the footwear change and looked at.
- The earlier RTv40 end-to-end recovery run (19 of 19) and RTv48 visual-fit check were on commit 001f61c (v0.2.0 label); they are not a test of this build.
- Not run: real iPhone, iPad and Safari; Jason's playtest and creative approval; Jason's contact-sheet sign-off; a person's read of the comment bank (T9).

# Test report, v0.2.0 test candidate

Run on November 6, 2026 in a cloud session, Chromium only (no WebKit, Safari, Firefox or real device).

- `npm test`: 185 of 185 passed (adds the House record and honors tests).
- `npm run e2e` (after `node tools/package.mjs`): 22 of 22 passed. New: a WCAG AA text-contrast test over every screen of a played show (442 pieces of text measured, none below 4.5:1, or 3:1 for large text; title-bar text checked against its gradient's closest stop), and a new-player / House record test. The layout and accessible-name test now includes the House record screen.
- Slow-phone check (Chromium with the CPU slowed 4x): opening a brief about 0.1 s, the wardrobe on the first show about 0.2 s (it was about 3 s while a message blocked the tap), switching tabs under 0.1 s, putting on a piece about 0.15 s, the judges about 0.15 s.
- All 14 screens photographed at phone width and looked at.
- Not run: real iPhone, iPad and Safari; Jason's contact-sheet sign-off; a person's read of the comment bank (T9).

# Test report, v0.1.11 release candidate

Run on November 6, 2026 in a cloud session, Chromium only: `npm test` 181 of 181 passed; `npm run e2e` (after `node tools/package.mjs`) 20 of 20 passed. The cape-in-wheelchair sheet was redrawn with the new art and looked at. Not run: real iPhone, iPad and Safari; Jason's contact-sheet sign-off; a person's read of the comment bank (T9).

# Test report, v0.1.10

Run on November 5, 2026 in a cloud session with Node 22.22 and Playwright 1.63, **Chromium only** (no WebKit, Safari, Firefox or real device).

- `npm test`: **181 Node unit tests, all passing** (176 on v0.1.9 before these changes, plus Restyle feedback, number agreement, and the cape-in-wheelchair fit test).
- `npm run e2e` (after `node tools/package.mjs`): **20 browser tests, all passing**, including the new interrupted and repeated shows test. On v0.1.9 as published, the economy test failed every time (3 of 3 runs) because it counted a leftover toast; the PIN restore test also failed intermittently (1 of 3) when it pressed the restore check's Cancel. Both tests are fixed.
- Restyle chains measured over 900 generated shows: judge lines repeated word for word between consecutive walks 6.2% of the time (Marcus 15.5%, Odette 0.1%); 885 chains reached a look with no single change worth 3 or more points, which now gets a pointer instead of a bare sentence.
- Not run: real iPhone, iPad and Safari; a person's read of the comment bank in context (T9); Jason's contact-sheet sign-off.

The v0.1.0 report follows.

# Test report, v0.1.0

Run on October 27, 2026 in the cloud build session, with Node 22.22 and the pre-installed Playwright 1.63 using **Chromium only**. WebKit and Firefox are not installed in this environment, so nothing here ran in Safari's engine.

Commands: `npm test` (Node unit tests) and `npm run e2e` (browser tests; `package.test.mjs` needs `node tools/package.mjs` first).

## 1. Passed in automated tests

**139 Node unit tests, all passing** (`tools/test/`):

- **T17 fixtures:** every Appendix A.1 look (14) and single change (8) reproduced exactly, plus hu/hd checks.
- **Differential check** against the unchanged Appendix A.3 reference script, on 3,000 random fixture looks: 2,999 identical. The one difference is the RTv33 monochrome-spread correction (decision D1).
- **Scorer branches:** T15 incomplete looks, unavailable inputs, Period in/near/out, neutral 100/85, monochrome 100/90, direct schemes, RTv21 fallback 70/50/40, scattered, T10 prints, all anchor cases, Craft requires/conflicts/same_cloth, focal 0/1/2/3+, clutter, print_mix, totals and shared places.
- **Properties on real content:** T1/T3 (no identity, Archive or unlock input; scorer imports nothing), T4, T13, T16.
- **Content:** item records, swatch reviews, progression lists, exclusions, brief values (k = 2/2/3/2/2/1), and T2, T6, T7, T8, T9 (automated half), T11 and T14 for every brief. Also cast and the card qualifications.
- **Game state:** T5 rivals, persona tilt, rewards paid once, preview holds, surprise rejection sampling and boundaries 249/250/499/500, fixed-order Archive, exhaustion, unvalidated manifest held, golden thread, purchases, T8, Lookbook ten with overwrite, T19, T18 validation and tampering, backup/Save Code round trips, feedback coverage and variant pick, and Try this.
- **T20 fitting:** all 51 items on five bodies in five poses (both prosthetic sides for leg items): envelopes, attachments, coverage and unchanged body geometry. Also every headwear/covering/hair pair (fit or listed conflict), glasses and hearing aids with every covering, the prosthetic with every shoe and hem, and layering order.
- **Misc:** read-aloud chunking, header policy, and no external URLs in the site.

**19 browser tests, all passing** (`tools/e2e/`), each failing on any console error, page error or request leaving the site's origin:

- Full loop through all six briefs on desktop Chromium: style, walk, four judges, What worked, Try this, rewards (paid for Harlem, held for previews), Restyle with undo, same-look reuse, Lookbook, a 1080×1440 PNG and its download, then reload and reopen.
- Backup download, restore into fresh storage, reload. Refusal of garbage, oversize, future-format, tampered, other-game and `__proto__` files, with storage byte-identical afterwards.
- PIN set, hashed (never stored as digits) and required; wrong PIN; restoring an older backup over a protected profile needs the PIN and keeps it; forgot-PIN start-over.
- Quota failure: the result stays pending, the banner shows, nothing is paid, and retry saves it.
- Second tab refused; another writer makes the open tab stale and hides it; a newly set PIN binds other tabs. The Web Locks fallback (lease) also refuses a second tab.
- Save Code round trip into a fresh browser; a damaged main save falls back to the whole backup; memory-only mode still plays and downloads a backup.
- Import worker cancel, timeout, and refusal when no worker can start.
- Economy: double taps on Walk and on the purchase confirm make one attempt and one purchase; fixed purchase order; unlocks appear in the next show; Archive reading changes no thread; the Lookbook fills to ten with overwrite.
- A whole show by keyboard only, with the focus trap and Escape; accessible names on every control.
- The timer pauses for open panels and in the background; audio is running after a tap.
- Anti-framing: another origin can't frame the game.
- Offline play from the cache; a new version waits and applies only after "Update now".
- The packaged ZIP: contents, nothing private in site/, and play both standalone and nested at `/games/runway-through-time/`.

## 2. Checked only in emulated mobile (Chromium emulating iPhone 13 and iPad gen 7)

- The full six-brief loop on iPhone 13 emulation.
- Touch taps through a whole show; phone (390 px), tablet and desktop layouts on 14 screens with no sideways scrolling; 16 px text inputs.
- Reduced motion (still lineup instead of the walk), text size and safe-area padding.
- Save Code restore on the iPhone-emulated page.

Emulation here is Chromium with an iPhone or iPad screen size, user agent and touch. It is **not** Safari or WebKit.

## 3. Tested on a real device by Jason

- Nothing yet.

## 4. Not tested

- Real Safari, iOS and iPadOS WebKit, Firefox, Edge and Android Chrome.
- Home Screen app mode, its separate storage, and its offline launch.
- The real share sheet (Web Share with files). Headless Chromium has no share sheet, so only the Download fallback was tested.
- Sound you can hear: the iPhone silent switch, real speakers, and device read-aloud voices (only the chunking is tested).
- Screen readers (VoiceOver, TalkBack) and a color-contrast audit.
- Netlify deployment and the headers as Netlify actually serves them. The local test server applies `site/_headers` the same way, but it isn't Netlify.
- Performance on older phones.
- A person's read of the whole comment bank in context (the human half of T9). Dialogue and fit review by Jason, including the contact-sheet sign-off.
- Historical verification of the content: see `docs/content-flags.md`.
