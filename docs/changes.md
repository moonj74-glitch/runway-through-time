# Change notes

## v0.1.10 (Restyle feedback and interrupted shows; built on the judge-feedback changes below)

- After a Restyle, the judges' screen compares the walk with the one just before it: "Since your last walk (walk N)" gives the total, each judge's score and the placement, with the signed change (`sinceLastWalk` in `site/js/core/feedback.js`). It uses only the two stored results, so it says nothing about the avatar. It isn't shown for a first walk or for a walk that repeats an earlier look.
- A show interrupted after Walk was pressed (the tab closed or reloaded on the runway, before the judges) already has its walk saved. The House's open-show card now says that walk's total and offers "See the judges for walk N", which shows the stored result. Nothing is walked, scored or paid again. "Continue the show" works as before.
- No change to scoring, content, saves or their versions (`SCORER_VERSION` and `CONTENT_VERSION` unchanged). New York and Lagos rewards stay held.
- v0.1.1 to v0.1.9 were the save-safety and release repairs merged as PRs #2 to #11; see the Git history.

## Unreleased (branch `claude/vg-rt-judge-feedback`, 2026-11-05)

- Inés's Try this now says which judges the change helps, with their scores before and after. For example: "It raises Color (60 to 75), but lowers Creativity (80 to 75)." Craft is left out when it is unscored.
- When no single change adds 3 points or more, Inés says so plainly. She no longer says "No single-change suggestion found."
- Two judge lines rewritten:
  - Odette: "So is too much else" was unclear.
  - Marcus: "ran out of fingers" was a body-part idiom.
- "finger" and "fingers" join the banned-word list (test T9).
- No scoring, content IDs or save fields changed, so `CONTENT_VERSION` and `SCORER_VERSION` stay the same.

## v0.1.0 (first playable test candidate)

- First build from Pitch v2 (RTv5 Part 1) with the RTv33/RTv34/RTv36 corrections.
- Integer scorer for all four categories (Theme, Color, Craft, Creativity), totals and placements. It reproduces every Appendix A fixture and matches the reference script on random looks, apart from the documented RTv21 correction.
- Content: 51 wardrobe items across Harlem, New York, Lagos and shared basics; six briefs (k = 2, 2, 3, 2, 2, 1); one Craft rule scored in preview (CL1) and one held (CL2); six cards; four judges, Inés, and six original rivals in three personas.
- Five bodies with standing and seated measurements. Standing, walking, seated and wheelchair poses. Seven hair styles in three volumes, nine hair colors and ten skin tones. Hijab, turban and headwrap; glasses, hearing aids, a prosthetic leg on either side, a wheelchair, and she/he/they pronouns.
- Parametric garments with front and back parts, attachment checks, masks (hairline clip, hijab face opening), envelopes and contact sheets.
- Full show loop with runway walk or roll, explained judging, What worked, Try this, rewards paid once, seeded surprises, fixed-order Archive pieces, fixed-order purchases, Restyle with multi-step undo, a ten-look Lookbook and PNG export with automatic credits.
- Saves: one verified snapshot per profile plus the previous good backup, pending results on failed writes, one writer per profile, stale-tab protection, backup file, Save Codes, a salted and hashed optional PIN, worker-based import validation, memory-only mode.
- Original Web Audio music for each theme and the House, read-aloud, a relaxed timer, text sizes, reduced motion and high contrast.
- Offline cache with deferred updates; strict headers; privacy page; Home Screen manifest and icons.
