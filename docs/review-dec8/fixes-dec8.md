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

## Second pass (hold lifted by Jason, Dec 8)

| Where | Change | Scoring? |
|---|---|---|
| Evening stole | Evidence moved to Met 2009.300.2610, Charles James evening stole, American, silk, 1949–50 (made); credit and colorway source updated; S35 link fixed | Yes: content-0.1.1. content-0.1.0 kept in `content/history.js` |
| Content versions | `CONTENT_BY_VERSION` and `contentFor()`; judging, rivals and validation use the show's own content version; brief status checked per version | Save format unchanged |
| New York | FA and FB promoted to candidates (D32); flags rewritten | Brief status only |
| Lagos | Held out of the beta screens (D33): House, shop, research, record, Archive cards and wardrobe. Still preview, still in saves | No |
| Dinner jacket | "shawl-collar" dropped from the note | No |
| Weston gown | Named as Jon Weston's 1955 FIT student piece | No |
| HB observation | New line: the dancer was a working professional; dress it like an artist's | No (text) |
| HA observation | New line: some pieces are museum examples like those in Van Der Zee's portraits, not all documented in Harlem | No (text) |
| LA element E4 label | "Lace with sequins or a metallic shine" (tag unchanged) | No |
| Marcus clutter line | "I counted the accessories and lost count." | No |

Pumps (dark green) and gloves (cream) were already right in the build.

## Still open (research or Jason's call)

1. **Zelda Wynn gown, NMAAHC 2007.3.163.** Still unreachable. It is the archive bird-print gown, already marked INTERPRETATION with its manifest unvalidated, so it stays held. Open it by hand when convenient.
2. **Lagos.** Needs a Nigerian reader before it joins the beta; then empty `HELD_THEMES`. Office wear (LB) and lace (LA E4) still want independent sources.
3. **Jason's calls.** A Nigerian co-judge or a narrower brief for Nana; allowing ordinary fila; Harlem additions (hair culture, Harlem dressmakers, day wear, Bentley's top hat and tails); contact-sheet sign-off; real iPhone and iPad play.
4. **PC merge.** The PC copy's three unpushed 0.3.1 commits (WebKit banner fix, Alterations Room, Studio prints) need pushing and merging with this branch before a beta build. Studio prints touches items.js, so expect a hand merge there. This branch is 0.3.2 so the version numbers don't collide.
5. **Browser tests.** `npm run e2e`, Safari and phones were not run here.
