# Fixes made Dec 8, 2026 (after Jason lifted the hold)

Branch `claude/runway-beta-fixes-dec8`, cut from `claude/runway-0.3.1` (ea67511, the 0.3.0 test candidate on GitHub). The review itself is on `claude/runway-review-dec8` (REVIEW-FOR-GPT.md). Nothing is merged or deployed.

**Text only.** No scoring field changed, so CONTENT_VERSION stays `content-0.1.0` and existing saves are unaffected. Tests: 190 of 190 pass.

**Merge note.** Jason's PC copy has three unpushed commits on 0.3.1 (WebKit update-banner fix, Alterations Room, Studio prints). The Studio prints commit touches 18 items, so `site/js/content/items.js` may need a hand merge. The PC copy should be pushed and merged with this branch before any beta build.

## Changed

| Where | Before | After | Source |
|---|---|---|---|
| Van Der Zee card | sometimes etched extra jewelry | sometimes drew (and once in a while etched) | NGA Facture vol. 7 |
| Ann Lowe card | Her ball gowns hide… hooks and snaps | Some of her ball gowns… | NMAAHC 2007.3.25 is the only documented case |
| FA intro and observation | Ann Lowe's gowns…; In Lowe's documented ball gowns… | Some of Ann Lowe's gowns…; In one documented Lowe ball gown… | same |
| Valdes card | West 57th Street; Most of her clients | 57th Street in midtown Manhattan; Many of her clients | Amsterdam News 2019; BlackPast |
| Aso oke card | sanyan (undyed raw silk), alaari (magenta-dyed silk), etu (indigo) | sanyan (tan wild silk), alaari (crimson-to-magenta dyed silk), etu (dark indigo, often cotton); adds who weaves on which loom | SLAM audio guide; Smithsonian NMAfA 2000-18-1; Centenary Project |
| Adire card and adire iro | made by Yoruba women | traditionally dyed by Yoruba women; men cut stencils and did machine stitching | V&A; Pitt Rivers |
| LA intro | The celebrant picks one cloth and its colors | The celebrant sets the cloth or its colors | New Lines 2025; Daily Trust 2026 |
| Cloche | American; made by a New York milliner | by New York designer Herman Patrick Tappé | Met 2009.300.1575 |
| Bowler | A felt bowler | A felt bowler of the type worn in the 1920s (the museum's is a later Stetson) | LACMA M.87.28.1 |
| Silk slip | worn under a sheer evening dress | after one sewn inside an early-1920s evening dress | NMAH record |
| Evening stole | after The Met 2009.300.784; made for a Washington ball | credit "source under review"; plain description | Met 2009.300.784 is the Clover Leaf ball gown, not a stole |
| docs/sources.md Harlem S5 | dead NGA link | working link, with "printed 1974" | NGA |

## Still open (research or Jason's call)

1. **Evening stole evidence.** The item still records Met 2009.300.784 as DOCUMENTED evidence (`uses`). It needs a real 1950s American stole, or its evidence re-rated. That is a scoring change and bumps CONTENT_VERSION. FA's "evening wrap or coat" element can still be met with the satin wrap or the cocoon coat.
2. **Zelda Wynn gown, NMAAHC 2007.3.163.** Still unreachable; open it by hand before New York goes public.
3. **Levine pumps default color.** The NMAAHC record says dark green satin. Changing the default colorway is a scoring change.
4. **Dinner jacket.** The shawl collar isn't in the Met record (1974.56.1). D8 already scores it out of period.
5. **Suede gloves.** Cream in the FIT record, yellow in its caption.
6. **Lagos office wear (LB) and gold lace (LA E4).** Independent sources still needed.
7. **Jason's calls.** A Nigerian co-judge or a narrower brief for Nana; allowing ordinary fila; Harlem additions (hair culture, Harlem dressmakers, day wear, Bentley's top hat and tails); the Marcus "ran out of fingers" line in the comment-bank read; contact-sheet sign-off; real iPhone and iPad play.
