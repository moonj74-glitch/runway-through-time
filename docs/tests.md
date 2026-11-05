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

## 5. Re-run on 2026-11-05 (branch `claude/vg-rt-judge-feedback`, Linux, Chromium only)

- `npm test`: **176 of 176 pass** (main `4ee2e1c` already had 176 after the v0.1.1 to v0.1.9 fixes). The Try this test now also checks that Inés names the judges her change helps, with their scores before and after.
- `npm run e2e` after `node tools/package.mjs`: **18 of 19 pass**. The economy test ("earn, unlock in fixed order ... fill and overwrite the Lookbook") timed out waiting for "Your Lookbook is full". It failed the same way on unchanged main. Played by script with a short pause between saves, the game saved ten looks and then showed the full-Lookbook question. So the test was clicking again before the previous save was stored. The test now waits for each save to be stored, and the economy test passes.
- Fit check: every dress, on all five bodies, was drawn with a hijab, a leg prosthetic on either side and the wheelchair, with a coat or stockings. This was a scratch contact sheet, not committed. No garment-fit fault was visible at sheet size. Specific combinations reported by the review were not available here, so none was "corrected".
- Not run: real Safari, iPhone and iPad.

## 6. v0.1.10 on 2026-11-05 (branch `claude/runway-restyle-feedback`, on top of section 5's branch; Linux, Chromium only)

- `npm test`: 180 of 180, including `tools/test/restyle-feedback.test.mjs`. That file covers the walk-to-walk comparison: signed changes, Craft not scored, ties, placements, none for a first or repeated walk, and no avatar or identity input in the function.
- Browser, run one file at a time:
  - `flow` 2/2: desktop and iPhone emulation. After the Restyle walk, "Since your last walk (walk 1)" shows with the right totals. It is absent for the repeated look.
  - `interrupted` 1/1 (new): a reload after Walk, before the judges, is offered as "See the judges for walk 1" with the stored total. Opening it adds no attempt and pays nothing. Restyle still works afterwards.
  - `economy` 1/1 (the fix from section 5).
- Earlier, on main plus this change, the whole `npm run e2e` gave 18/20. The two failures were the economy test (failing on unmodified main too, fixed in section 5) and the PIN test below.
- **Still failing, also on unmodified main:** `saves` 8/9. In the PIN test, restoring a PIN-less backup over a protected profile never shows the PIN box (`#pin-input`) within 30 s. Main at 4ee2e1c fails the same step in the same way, so it isn't caused by this change. Not investigated further here.
