# Decisions in the v0.1.0 build

Pitch v2 (RTv5 Part 1) is the operative spec, with the RTv33, RTv34 and RTv36 corrections. Where the spec left a choice open, this is what the build does. Each item is open for review.

## Scoring

- **D1. RTv21 fallback and monochrome.** After the direct schemes fail, subsets that drop exactly one (then exactly two) of the original dominant clusters are tested against the direct 100-point schemes only. A one-cluster subset counts as monochrome only when the original spread is 15 or more. In 3,000 random fixture looks, this differs from the Appendix A.3 reference script once (`tools/test/scorer-differential.test.mjs`); every A.1 fixture still matches exactly.
- **D2. Scattered color with anchors.** "No dominant cluster" scores 40 on the normal route, and the anchor route still runs; Color is the higher of the two (RTv33).
- **D3. Retail availability.** A dated sale in the brief's city counts as in-region availability (the T-strap shoes, sold by Saks in New York, 1924–25). Manufacture, museum, donor or culture location alone never does. Listed in `content-flags.md`.
- **D4. Unknown inputs.** An item with no use records, a missing field, a bad swatch, k ≤ 0, k above the element count or no main garment makes the look *unavailable*, never zero. Every shipped item has at least one dated use; interpretation-only uses are marked provisional.
- **D5. Recolors and cloth.** A recolor picks one of an item's listed colorways. A recolorable piece in a different colorway counts as a different cloth, so a tuxedo is "one cloth" only when its three pieces share a colorway.
- **D6. "All" elements.** The best assignment is found exhaustively. One item may cover several tags in one element and counts once toward its two-element cap.
- **D7. T16.** Tested with the focal-unit count held fixed: adding a neutral accessory can change the 20% accent share, which RTv5 C.1 explicitly allows as color balance.
- **D8. The dinner jacket** (American, 1959–60) scores *out* for the 1950s briefs under the operative Period rule, not "near" as RTv5 0.7 item 4 guessed.
- **D9. Stockings and slip.** Stockings are an underlayer (weight 0) drawn sheer; the slip is hidden and not drawn.
- **D10. The cape** is outerwear (weight 2, a main garment) in the coats slot.

## Shows, rivals and rewards

- **D11. Rivals.** Two original rivals per persona; each show seats one per persona from FNV-1a32(showId + ":cast:" + index). A candidate picks coverage, footwear and each optional slot (one-in-three chance) from the frozen unlocked snapshot, then colorways, all from the specified mulberry32 stream. Rivals wear only headwear that fits every covering (the feather headdress), so no rival choice depends on anyone's covering.
- **D12. Attempts.** Walking an identical look again in the same show reuses that attempt (no new attempt, no payment); any change makes a new attempt. Double taps can't create two.
- **D13. Shows close** when a new brief starts ("new-show") or when the game's scorer or content version differs ("version"), keeping their best result and payments.
- **D14. Preview gating.** Test-candidate briefs (HA, HB) pay the test economy. Preview briefs (FA, FB, LA, LB) record attempts and scores but pay 0 and hold their surprise. The ledger check and save validation enforce both.
- **D15. Cards** unlock on the first committed walk of their brief and can also be read from the brief's "Learn more". Reading fills Archive progress only.

## Saves

- **D16. One writer per profile.** Opening a profile holds a Web Lock for the whole session (a localStorage lease with a heartbeat where Web Locks are missing: best-effort, with a small race window). A second tab is refused rather than shown the profile. Each write also checks saveSeq, and the storage event makes any other open tab stale. The stale tab hides the profile and asks for a reload. There is no merging.
- **D17. Restores** replace a whole profile after confirmation, in one setItem, then re-read and validate it. Restoring over an existing PIN-protected profile needs its PIN and keeps that destination's PIN. Setting or changing a PIN also updates the backup snapshot's PIN, so an older internal backup can't remove it.
- **D18. Validation** is strict: unknown fields, unsafe keys, depth over 12, text over 1.5 MB, unknown or future formats, unknown item or card IDs and inconsistent ledgers are refused. Every stored attempt is re-scored, and every rival look is rebuilt from its seed and compared. Future versions must keep old scorer and content tables registered so old saves and Save Codes keep importing.
- **D19. Storage blocked at startup** switches to an announced memory-only mode: play continues, a permanent banner explains, and Download save backup still works. If a write fails later (for example a full quota), the result stays pending with the "Not saved yet" banner and nothing is paid until it saves.
- **D20. Import** runs in a module worker with an 8-second timeout and a Cancel button. If a worker can't start, the import is refused; there is no synchronous fallback.

## Art and fit

- **D21. Fit table.** Bowler, cloche and gele fit over a hijab but not over a turban or headwrap. The feather headdress fits over all four. Hair volume never blocks headwear; pieces are drawn larger over fuller hair. Every pair is drawn and tested (T20).
- **D22. Hearing aids** are drawn over coverings so the player's choice stays visible. Neckwear sits under a hijab's drape.
- **D23. Wheelchair.** Skirts, coats, the agbada and stoles are cut to stay inside the wheels below the seat, hems stop above the footplate, and hands rest on the rims.
- **D24. Base layer.** A plain neutral bandeau and shorts are drawn under every outfit as part of the person. It is not a wardrobe item and is never scored.
- **D25. Contact-sheet sign-off** (RTv5 section 17) is **not recorded**. RTv36 authorized the full first-playable candidate, so the sign-off moves to acceptance.

## Delivery

- **D26.** Static site/ with `_headers` (Netlify and Cloudflare Pages format): strict CSP with no inline script or style, `frame-ancestors 'none'`, X-Frame-Options DENY, nosniff, no-referrer, a restrictive Permissions-Policy and COOP/CORP. It also works from a sub-path such as `games/runway-through-time/`.
- **D27.** Offline cache through a service worker. A new version installs in the background and waits until the player taps "Update now" on the title screen, or until the game is next opened.
- **D28.** The ZIP is named `runway-through-time-site-v0.1.0.zip` and holds site/ plus source, tests and docs, per the RTv36 output contract. That contract supersedes the older "site-only" zip rule in the pitch.
- **D29.** System fonts only; nothing is loaded from any other origin.
- **D30 (v0.1.10).** In the wheelchair the cape drapes over the upper arms, above the wheels (extends D23). The agbada keeps its D23 cut; whether it should widen over the arms above the seat is left for the contact-sheet sign-off.
- **D32 (v0.3.2, Dec 8, 2026).** New York briefs FA and FB are candidates. The Dec 8 review checked the New York item records against the museums (see `docs/review-dec8/newyork-source-check.md`); the evening stole's evidence was wrong and moved to Met 2009.300.2610. The archive bird-print gown (NMAAHC 2007.3.163) could not be opened, so its manifest stays unvalidated and its surprise stays held. Jason lifted the hold on Dec 8.
- **D33 (v0.3.2).** Lagos (LA, LB) stays preview and is held out of the beta screens (`HELD_THEMES` in `content/index.js`) until a Nigerian reader has reviewed it. A player who already has a Lagos show or card still sees it. Re-enable by emptying `HELD_THEMES`.
- **D31 (v0.1.10).** When no single change gains 3 or more points, Try this keeps the Pitch v2 sentence "No single-change suggestion found." and adds one line naming the lowest-scoring category and its judge. After a Restyle, the results compare the walk with the one before. Neither changes any score, so `CONTENT_VERSION` and `SCORER_VERSION` are unchanged and open shows stay open.
