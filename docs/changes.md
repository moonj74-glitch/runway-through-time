# Change notes

## v0.3.6 (December 29, 2026, branch `claude/20261229-save-on-leave`; not merged, not a release)

Claude, Opus 5.6 (claude-opus-5-6). No save-format, scorer or content-version change.

- **Saves.** Every save is checked in a worker, which takes 20 to 30 thousandths of a second. Leaving the page in that moment lost the last change (found on Windows in 0.3.5: 0 of 18 kept). When the page is left, closed or hidden, a save under way is now finished at once in the page itself, with the same checks, the same backup and the same undo if storage refuses. The worker's late answer then changes nothing. Test: `tools/e2e/leaving.test.mjs`.

## v0.3.5 (December 28, 2026, branch `claude/20261228-px16-joined`; not merged, not a release)

- Perplexity's 23 repairs of job 16 are joined: saves (unreadable is not the same as missing, two windows, a full device, restores and imports that arrive late), drafts kept on Back, the timer while saving, and the keyboard and screen-reader paths.
- One museum number corrected: Peggy Hoyt's evening dress of 1928 is Met 2009.300.1315 (read on the museum's own page).

## v0.3.4 (December 26, 2026, branch `claude/20261226-runway-facts`; not merged, not a release)

One wording, from the fact check of December 26 (Claude, Opus 5.6, claude-opus-5-6). The New York brief said that nobody has found the glove rules of 1953 to 1958 written down. They were: Emily Post and Amy Vanderbilt printed them. The brief now says that this game has not checked them, which is why it does not grade gloves. The save format and the grading have not changed.

## v0.3.3 (December 26, 2026, branch `claude/20261226-runway-code-check`; not merged, not a release)

Claude, Opus 5.6 (claude-opus-5-6). Repairs from the December 26 code check. No save-format, scorer or content-version change.

- **Saves.** Switching profile waits for a save that is still being written; if it fails, the profile stays open with the banner. A page the browser brings back from memory takes its profile again and can save. A save that could not be checked (busy, slow, changed meanwhile) is no longer called damaged or offered for deletion. A large save always makes a backup and a Save Code that can come back. Tapping Create twice makes one profile.
- **Restores** bring that save's text size, contrast, motion and volume with them at once.
- **Shows.** A Restyle after the time ran out starts with a full timer. Leaving while a walk or a new show is being saved stays where the player went. Inés names only pieces the wardrobe offers.
- **House record:** every honor can be earned with what the game offers now; held Lagos briefs, pieces and cards are not counted.
- **Photos** name the credit of every piece worn.
- **Keyboard:** the wardrobe, studio and alterations keep the focus on the control in use; Enter in a PIN box starts nothing twice.
- **Harlem music swings**, as described, and the left stocking is no longer drawn crossed over.
- Tests: `tools/test/code-check.test.mjs`, `tools/e2e/code-check.test.mjs`.

## Join of v0.3.1 work with the v0.3.2 beta fixes (Dec 21, 2026, branch `claude-duet/20261221-runway-join-beta`; not merged, not a release)

- The Dec 8 beta fixes (`claude/runway-beta-fixes-dec8`) had never reached the v0.3.1 work line, as the Dec 8 merge note warned. This branch joins them: content-0.1.1 with 0.1.0 kept, New York FA and FB as candidates (D32), Lagos held out of the beta screens (D33), and all the text fixes, on top of the career ladder, Design Studio, Alterations, prints, save format 2 and the Dec 19 Windows test-runner fix.
- Lagos is also held out of the two v0.3.1 screens the beta branch never saw: today's brief never suggests a Lagos brief, and the Design Studio offers no Lagos stage or pieces. Nothing is deleted; emptying `HELD_THEMES` brings it all back.
- The Dec 19 docs-consistency test expected FA and FB to stay preview; it now checks the D32/D33 decisions instead, and also that Lagos stays held.
- Version stays 0.3.2. No save-format change beyond format 2; content moves to content-0.1.1 as on the beta branch.

## Alterations in shows (save format 2; approved by Jason on 2026-12-09, merged locally into the v0.3.1 work branch)

- **Alterations in shows:** the hem, sleeve and print chips from the Studio now sit on the styling screen too. A note says the judges score the pieces and colors, not alterations, and they do: the same pieces score the same with any hem, sleeve or print.
- A changed hem, sleeve or print is a new walk (not "the same look"), but it pays only if the best result improves, which an alteration alone never does. Restyle, Inés's one-tap change and a recolor keep the alterations on the pieces that stay.
- The runway, results, rivals' comparison, Lookbook and photo draw the altered pieces; each Lookbook entry lists its alterations ("White dress shirt: short sleeves, stripe print"). Credits are unchanged.
- **Save format 2:** look entries in attempts and the Lookbook may carry `alt`, holding only the changed values from that piece's own lists. Validation refuses unknown alterations, unchanged values, empty sets and any `alt` in a format 1 save. Format 1 saves, backups and Save Codes still load and move to format 2 on their next save. An older copy of the game refuses a format 2 save as "from a newer version" rather than misreading it.
- Alteration chips now wrap instead of scrolling sideways.
- No scorer or content-version change.

## v0.3.1 (in progress on the `claude/runway-0.3.1` work branch; not a test candidate yet)

- **Career ladder:** a title earned by shows walked: Intern, Assistant Stylist (1 show), Stylist (3), Senior Stylist (6), Head Stylist (10), Creative Director (15). It shows under the House welcome and on the House record with the shows still to go. A Restyle in the same show counts once. Worked out from the existing save; it never pays thread, unlocks anything or changes a score.
- **Design Studio** (House screen): free styling with every piece you own from any era, on the Harlem, New York or Lagos stage. No judges, no score, no thread, no timer. **Take a photo** makes the same PNG as the Lookbook, captioned "Design Studio" with automatic credits and no score. Studio looks stay while the game is open but are not written to the save, so a photo is how one is kept.
- **Today's brief** (House screen): each local calendar day suggests one brief, cycling through all six, with a button to open it. The date only chooses the suggestion; the show plays and pays like any other.
- **Alterations Room** (in the Design Studio): change the hem (knee, calf, ankle, floor) and sleeves (none, cap, short, long) of 12 dresses, skirts and tops. It changes only how the piece is drawn: never its tags, a score or the save, and Undo steps back. Left out until research says otherwise: the gown with a train, sleeves on strapless and one-shoulder gowns, and the Lagos wrappers and bubas. Altered looks stay in the Studio; carrying them into shows or the Lookbook would need a save-format change.
- **Prints** (Alterations, the first step of the design mode): 18 Harlem, New York and basic pieces can be redrawn plain or in dots, stripes, checks or zigzag, in the piece's own colorway; Original brings back the beading, sequins, velvet or print it came with. Lagos cloth and prints and the fur coat are left out. Cosmetic only, like the rest of the Studio.
- The Styling screen and the Studio now share one wardrobe picker; Styling behaves as before.
- **Fix: music could stay silent after returning to the game.** Going to the background pauses the audio, and that pause takes a moment to finish. A tap during that moment skipped the restart. A tap now always asks the audio to restart.
- **Fix: the Archive count could lag.** Closing a card saves it as read in the background. If the Archive or House record was opened before that save finished, it showed the old count until reopened. It now updates when the save lands.
- **Fix (Safari): a false "An update is ready" on a first visit.** Safari hands the page its first offline copy in a different order than Chrome, so the game took its own first install for an update. The banner could also push Play down as it was tapped. An update is now recognized only when an older version was already installed.
- Browser tests can now run in WebKit, Safari's engine (`E2E_BROWSER=webkit`).
- No save-format, scorer or content-version change.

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
