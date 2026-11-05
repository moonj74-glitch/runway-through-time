# Change notes

## Art upgrade (branch claude/art-upgrade-on-v0.1.9, built on v0.1.9; not released)

- Faces, hair, gele, garment folds, shading, ground shadows and stage art.
- Wardrobe item thumbnails on every card, and Jun's color wheel showing where the look's colors sit and the relationship they make (it never shows a score).
- Phones: wardrobe cards put the thumbnail on top so names and status use the card's full width.
- Runway walk timing and name card; music and applause tweaks.
- The two new public files (js/art/thumb.js, js/ui/colorwheel.js) were reviewed (no requests, storage or HTML from player input) and added to the release manifest.
- Tests on this branch: 176 unit tests pass; 18 of 19 browser tests pass. The economy browser test fails at the same step as on v0.1.9 itself (a test bug fixed on claude/runway-p13-feedback-and-fit). Contact sheets regenerated and looked at; Jason's sign-off is still open.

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
