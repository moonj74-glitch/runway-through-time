# Change notes

## v0.3.2 (beta candidate, Dec 8, 2026: everything in v0.3.0, plus)

- **Content review fixes** (see `docs/review-dec8/fixes-dec8.md`): wording on the Van Der Zee, Ann Lowe, Zelda Wynn Valdes, aso oke and adire cards; the FA and LA brief text; item notes for the cloche, bowler, silk slip, dinner jacket and Weston gown; two new Harlem observations (the stage dancer as a working professional, and museum pieces versus Harlem-documented ones); LA's lace element label; a softer Marcus line.
- **Evening stole** now rests on Met 2009.300.2610 (Charles James evening stole, 1949–50). This is a scoring change, so content moves to `content-0.1.1`; the `content-0.1.0` tables stay registered and saves made under them import and re-verify. Open shows from 0.1.0 close on load with their rewards as they stood (D13).
- **New York is a paid test theme** (D32). FA and FB are candidates. The archive bird-print gown stays held because its museum record is still unread.
- **Lagos is held out of the beta** (D33): its briefs, shop shelf, research entries, Archive cards and wardrobe pieces are hidden unless a player already has a Lagos show or card. Nothing is deleted.

## v0.3.0 (test candidate: everything in v0.2.0, plus)

- **Phones: the look stays in view.** While styling, once the big preview scrolls away, a slim bar keeps a live figure, the ready status and Walk (or Roll). The avatar maker has the same bar with Save. Tapping the little figure scrolls back.
- **Live brief checklist** on the styling screen: the brief's signature elements, ticked as the look covers them (the Theme judge's own tags; no scores).
- **See the rivals' looks** on the results: each rival's outfit, scores, and where they beat you.
- **Restyle with this change:** one tap from Inés's Try this card; Undo returns to the walked look.
- **Runway personality:** walkers sway slightly in step, models present at the front, the styling preview breathes. Reduced motion turns it off.
- **Stage banners** open each theme on the House screen and each brief screen.
- **Fixes:** the player's runway name card printed "null"; the exported photo hid the figure's legs behind the caption; in the wheelchair, trousers and ankle-length wrappers covered the shoes.
- No save-format, scorer or content-version change; open shows stay open across the update.


## v0.2.0 (test candidate: everything in v0.1.11, plus)

- **How a show works:** new players are welcomed ("Welcome to the House") with a short six-step guide; it stays under **How to play** on the House screen.
- **House record:** shows, walks, first places, best total for each brief, Lookbook pages, unlocks, Archive pieces and cards, and eight honors. Everything is worked out from the existing save (no new save field, no format change). Honors never pay thread, unlock anything or change a score.
- **Wardrobe shop** cards show the piece's thumbnail. Sliders use the House colors.
- **Messages no longer block taps.** A message such as "Avatar saved." sat over buttons for 2.6 seconds and swallowed taps there; starting the first show after making a profile could wait about 3 seconds. Taps now pass through, and the first show opens in about 0.2 seconds even on a 4x slower CPU.
- **Accessibility:** a new browser test measures text contrast on every screen of a played show against WCAG AA (442 pieces of text, none below the threshold), and the layout test now covers the House record screen.


## v0.1.11 (release candidate: v0.1.10 plus the art upgrade)

- Faces, hair, gele, garment folds, shading, ground shadows and stage art.
- Wardrobe item thumbnails on every card, and Jun's color wheel showing where the look's colors sit and the relationship they make (it never shows a score).
- Phones: wardrobe cards put the thumbnail on top so names and status use the card's full width.
- Runway walk timing and name card; music and applause tweaks.
- The two new public files (js/art/thumb.js, js/ui/colorwheel.js) were reviewed (no requests, storage or HTML from player input) and added to the release manifest.
- Everything in v0.1.10 below.

## v0.1.10 (built on v0.1.9)

- A quick second tap on "Save my look" no longer flashes "Not saved yet. Try again from the banner." (a save refused because another was still being written keeps nothing and shows no banner). The button rests while it saves; the shop, settings and PIN screens use the same wording rule; Walk waits while another save is written, so a result can never be refused and kept nowhere.
- Try this: when no single change gains 3 or more points, Inés adds where to start (the lowest-scoring category and its judge's note). In the Restyle panel she also repeats that judge's line from the last walk.
- After a Restyle, the results say how the walk compares with the one before, category by category.
- After an interrupted walk (a reload or a closed tab during the runway), the House offers "See the judges for your last walk".
- The draped stage cape stays visible in the wheelchair: it falls over the shoulders and upper arms, above the wheels.
- Judge comment bank review: lines written for one item read wrongly with items named in the plural ("That tuxedo trousers?", "The loafers is…"). Judges now name those items as a pair ("That pair of tuxedo trousers?"). Two Jun lines that used a possessive after an item name ("the gloves's color") now say "the color of the …". No line was removed and no score changed. A person's read of the bank in context (T9, human half) is still open.
- Tests: an economy browser test that failed on v0.1.9 every time (it counted a leftover toast) and a PIN test that sometimes pressed the restore check's Cancel are fixed. New: a double-tap Lookbook check that records every toast, an interrupted and repeated shows browser test, Restyle feedback unit tests, and a cape-in-wheelchair fit test.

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
