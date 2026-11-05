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

- **v0.1.10 (branch, not merged):** Restyle compares each walk with the last one; a show interrupted after Walk offers that walk's judges. Built on `claude/vg-rt-judge-feedback`.
- **v0.1.0 first playable test candidate.** All three themes, six briefs, 51 items, six cards, five bodies, the full avatar range, original cast, rivals and music. The full loop: brief → style → runway → explained judges → committed rewards → Restyle → save and reload → Lookbook → PNG.
- Harlem briefs are test candidates with a test economy. New York and Lagos briefs are previews with rewards held.

## Waiting on Jason

- Sign-off on the fitting contact sheets (`docs/contact-sheets/`).
- Real iPhone, iPad and Safari play (nothing has been run on a real device or in WebKit).
- A person's read of the whole judge comment bank in context (T9).

## Waiting on research or review (not engineering)

- LB independent office-use corroboration; LA Craft scope (CL1 provisional, CL2 held); New York and Lagos item-use validation; the corroborated-interpretation and region policies; the T-strap retail-availability decision (D3).

## Latest test results

See `docs/tests.md`. v0.1.0: 139 unit tests and 19 browser tests passed (Chromium only). v0.1.10 (2026-11-05): 180/180 unit; flow, interrupted and economy browser tests pass; the PIN restore step in `saves` fails, also on unmodified main.

## When changing things

- After changing content or scoring fields, bump `CONTENT_VERSION` or `SCORER_VERSION`, keep the old tables registered so old saves still import, and rerun `npm test`.
- After changing art, rerun `node tools/contact-sheets.mjs` and look at the sheets.
- Before packaging, run `node tools/gen-content-flags.mjs` and `node tools/gen-fit-doc.mjs`, then `node tools/package.mjs`, which also regenerates the service-worker asset list.
