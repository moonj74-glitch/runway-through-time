# Runway Through Time: build guide (keep current)

**Operative spec:** Pitch v2, Part 1 of `docs/planning/Runway Through Time RTv5 - Reply to GPT with Pitch v2.md`. It is read with the RTv33, RTv34 and RTv36 corrections (scorer fallback, unavailable inputs, evidence gates, delivery contract). Both planning documents are kept unchanged; check them against `docs/planning/SHA256SUMS`. They must never be copied into `site/`.

## Rules that never bend

- Judges score the look, never body, skin, hair, coverings, aids, mobility, pronouns or pose. `site/js/core/scorer.js` imports nothing and receives only the equipped items and the brief (T1).
- No sacred or ceremonial wardrobe. Excluded items are listed in `docs/sources.md`.
- Documented facts only; never invent quotes. Interpretation stays labeled. Provisional data stays visibly provisional (`docs/content-flags.md`).
- Item, card, rule and swatch IDs are permanent. Saves and Save Codes depend on them.
- Static site, no build step, no external requests, no accounts, ads, analytics or chat. Never deploy, publish or buy anything without Jason's go-ahead.

## Map

- `site/js/core/`: scorer, rivals, Try this, feedback, game state (pure). `site/js/save/`: validation, storage and locks, PIN, import worker.
- `site/js/content/`: swatches, items, briefs, rules, progression, cards, cast, comment bank, fit table, identity options.
- `site/js/art/`: rig (five bodies, poses), person (hair, coverings, aids, prosthetic, wheelchair), garments, renderer, stages.
- `site/js/ui/`: app state and screens. `site/sw.js` plus the generated `site/sw-assets.js`: offline and deferred updates.
- `tools/`: tests (`npm test`, `npm run e2e`), `contact-sheets.mjs`, `gen-fit-doc.mjs`, `gen-content-flags.mjs`, `gen-sw-assets.mjs`, `make-icons.mjs`, `package.mjs`.

## Status

- **v0.1.0 first playable test candidate.** All three themes, six briefs, 51 items, six cards, five bodies, the full avatar range, original cast, rivals and music. The full loop: brief → style → runway → explained judges → committed rewards → Restyle → save and reload → Lookbook → PNG.
- Harlem briefs are test candidates with a test economy. New York and Lagos briefs are previews with rewards held.
- **v0.2.0 test candidate:** adds the art upgrade (faces, gele, stage, wardrobe thumbnails, Jun's color wheel), Restyle feedback, interrupted-show recovery, How to play, the House record with honors (derived, never paying), and a contrast test. These additions change no save format, scorer or content version.
- **v0.3.0 test candidate:** phone look bar while styling and in the avatar maker, a live brief checklist, rivals' looks on the results, one-tap Restyle with Inés's change, runway personality (sway, present, breathing preview), theme stage banners, and fixes: the player's name card, the exported photo, and shoes in the wheelchair. Still no save-format, scorer or content-version change.
- **v0.3.2 beta candidate (Dec 8, 2026):** the Dec 8 content review's text fixes; the evening stole's evidence moved to Met 2009.300.2610 (content-0.1.1, with content-0.1.0 kept in `content/history.js` so older saves import and re-verify); New York briefs promoted to candidates (D32); Lagos held out of the beta screens until a Nigerian reader has reviewed it (D33). Lagos stays in the code and in saves.

- **v0.3.1 in progress** (work branch `claude/runway-0.3.1`): career ladder (derived from shows walked), the Design Studio (free styling and photo, nothing saved) with the Alterations Room (cosmetic hem, sleeve and print changes; `site/js/content/alterations.js`), today's brief (date picks a suggestion only), and three fixes (audio resume race, Archive count lag, Safari's false first-visit update banner); the first WebKit pass (`E2E_BROWSER=webkit`). No scorer or content-version change. Next from the Later list: Archive Night and Inspired By (both research-blocked, see `docs/research-holds.md`).
- **Alterations in shows and the Lookbook, save format 2** (approved by Jason on 2026-12-09 and merged locally into `claude/runway-0.3.1`): `FORMAT_VERSION` 2 in `site/js/core/game.js`. Format 1 saves still load and move up on their next write. Alterations are never scored.

- **Dec 21 join** (branch `claude-duet/20261221-runway-join-beta`, not merged): the v0.3.2 beta fixes (D32 New York candidates, D33 Lagos held, content-0.1.1) joined into the v0.3.1 line; Lagos also held from today's brief and the Design Studio. See `docs/changes.md`.

## Waiting on Jason

- Sign-off on the fitting contact sheets (`docs/contact-sheets/`).
- Real iPhone, iPad and Safari play (nothing has been run on a real device; Playwright WebKit on Windows passes, see `docs/tests.md`).
- A person's read of the whole judge comment bank in context (T9).

## Waiting on research or review (not engineering)

- LB independent office-use corroboration; LA Craft scope (CL1 provisional, CL2 held); New York and Lagos item-use validation; the corroborated-interpretation and region policies; the T-strap retail-availability decision (D3).

## Latest test results

See `docs/tests.md`. Summary (v0.3.0): see the top of `docs/tests.md` (Chromium only).

## When changing things

- After changing content or scoring fields, bump `CONTENT_VERSION` or `SCORER_VERSION`, keep the old tables registered so old saves still import, and rerun `npm test`.
- After changing art, rerun `node tools/contact-sheets.mjs` and look at the sheets.
- Before packaging, run `node tools/gen-content-flags.mjs` and `node tools/gen-fit-doc.mjs`, then `node tools/package.mjs`, which also regenerates the service-worker asset list.
