# Runway Through Time: beta-readiness review, Dec 8, 2026

Reviewer: Claude (cloud session, review only). Branch: `claude/runway-review-dec8`, cut from `claude/planned-from-gpt-20261205`, which holds the 0.3.0 test candidate (`ea67511`) plus PLANNED-FROM-GPT.md.

**Nothing in the game was changed.** This branch adds only this file and `docs/review-dec8/`. No merge, deploy or publish. The development hold stays until Jason lifts it.

## What was and wasn't checked

| Check | Result |
|---|---|
| Unit and content tests, `node --test 'tools/test/*.test.mjs'` (Node 22) | 190 of 190 pass |
| Headless play through every brief in Node: shows, walks, duplicate walks, Try this, purchases, Lookbook, ledger, House record | Works as designed. No logic defects found. Output in `docs/review-dec8/headless-run.txt` |
| Save: validate, backup file round trip, Save Code round trip | Pass. Tampered balance, forged score, bad checksum, garbage text and an unknown code prefix are all rejected |
| Scoring fairness: best score per brief from the starter set, with and without headwear, and with a turban that blocks some headwear | Every brief reaches 100 from the starter set under every covering (the repo's own search). The scorer takes no identity input (T1) |
| Rival spread, 200 seeds per brief | Medians 79 to 86, top 100, never unavailable |
| Historical clothing, cards and brief text against museum and press sources | 3 research files in `docs/review-dec8/`, with URLs and quotes |
| Browser and Playwright tests | **Not run.** The browser download is blocked here |
| Safari/WebKit, iPhone, iPad, sound, art, screen reader, read-aloud | **Not run** |
| Jason's PC copy (3 unpushed commits on 0.3.1: WebKit update-banner fix, Alterations Room, Studio prints; plus the held 0.4 branch with save format 2) | **Not on GitHub, not reviewed** |

## Inventory

- 3 themes, 6 briefs. Harlem HA (portrait sitting, k=2) and HB (stage night, k=2) are **candidates** and pay thread. New York FA (gala, k=3), FB (cocktail party, k=2), Lagos LA (owambe guest, k=2) and LB (office day, k=1) are **previews**: playable, rewards and surprises held.
- 51 items (38 starter, 10 for sale at 20 thread each in a fixed order per theme, 3 Archive pieces; only the Harlem Archive is validated).
- 6 history cards, 4 judges, 1 host, 6 rivals in 3 personas.
- No career ladder exists. Progression is the thread economy, shop purchases, Archive surprises, cards, a 10-page Lookbook and derived House honors (which never pay).

## Content findings, in priority order

Fixes below are recommendations only. None has been made.

**Must fix before any New York or Lagos content goes public**

1. `b-stole` cites Met 2009.300.784 as a Charles James stole. The Met record is the "Clover Leaf" ball gown. The stole claim is wrong. Find the right accession or reword. This is a basic item, so it shows in every theme.
2. `n-jacket-dinner` (Met 1974.56.1) is dated 1959–60, outside 1953–58, and nothing in the record says "shawl collar". Decision D8 already scores it "out", so the date is handled; the shawl collar isn't sourced.
3. Zelda Wynn gown NMAAHC 2007.3.163 (one-shoulder, birds of paradise, ca. 1955) could not be opened. Someone must check it by hand. (The Levine pumps, 2007.3.164ab, are now confirmed: dark green satin, foliage embroidery, Bonwit Teller, worn by Eartha Kitt.)
4. Lagos office wear (LB): the BusinessDay columns couldn't be fetched, and "adire blazers" and "aso oke ties" are unconfirmed. Friday native wear in Lagos is well supported (Pulse 2025, Guardian). No Lagos State dress-day policy was found.
5. LA element E4 "lace with a gold or metallic finish": lace as aso-ebi is well supported, the gold or metallic part isn't.

**One-word or one-line accuracy fixes (cards, intros, item notes)**

6. Adire card and `l-iro-adire`: "made by Yoruba women" → "traditionally dyed by Yoruba women" (men cut stencils and did machine stitching; V&A, Pitt Rivers).
7. Aso oke card: the SLAM exhibition text matches, but SLAM's own audio guide and the Smithsonian call etu cotton and sanyan tan wild silk. Suggest "sanyan (tan wild silk), alaari (crimson to magenta silk), etu (dark indigo, often cotton)". Women also weave aso oke on vertical looms.
8. LA intro "The celebrant picks one cloth": often two grades or a color code (New Lines 2025, Daily Trust 2026).
9. Ann Lowe card, FA intro and FA observation: hooks and snaps are documented on one gown (NMAAHC 2007.3.25). Say "some of her gowns".
10. Valdes card: drop "West" before 57th Street (unsourced); "most of her clients were performers" → "many".
11. Van Der Zee card: "etched extra jewelry" → "drew (and occasionally etched)" (NGA Facture vol. 7). The item note already says "drew".
12. `b-slip`: the NMAH slip is sewn inside a red georgette dress worn to a White House function. The record doesn't call the dress sheer, and it has no Harlem link.
13. Cloche: the Met credits Herman Patrick Tappé, designer and importer. Bowler: LACMA dates it to the second quarter of the 20th century (Stetson), so call it "of the type worn".
14. "Dancer, Harlem" is a 1974 print of a 1925 negative. The NGA link in `docs/sources.md` is dead; the working one is nga.gov/artworks/223858-dancer-harlem.
15. Glove color: the FIT record says cream, its caption says yellow.

**Representation (judgment calls for Jason)**

16. Harlem pieces are mostly downtown department-store and museum pieces. Frame them as "like those in Van Der Zee's portraits", not "Harlem clothing". Harlem dressmakers, hair culture (the Walker company) and day or church wear are missing.
17. HB stage night: present the dancer as a professional performer and avoid revue exoticism. NGA gives no gender for the dancer.
18. New York: centring Ann Lowe and Zelda Wynn Valdes is defensible, but say plainly that the game spotlights under-credited Black designers. Label the Jon Weston gown as student work.
19. Lagos Craft judge: Nana is a Ghanaian weaver; adire is dyeing, not weaving. A Nigerian co-judge or a narrower brief for Nana is worth considering.
20. Fila exclusion is over-cautious: ordinary fila is everyday men's wear. Only chieftaincy caps need to stay out. Keep regalia, masquerade, Orisa and Ifa items out.
21. Comment bank: T9 banned words pass. One Marcus line, "I counted the accessories and ran out of fingers", deserves a human read, since avatars can have prosthetic limbs. The full human read of the bank (T9) is still Jason's.

## Gameplay observations (no code defects found)

- **HA is very easy.** The starter beaded dress and T-straps score 95 and place first on the first walk. One Try this recolor reaches 100. Repeating HA with the same two pieces earns about 29 thread a show, so 7 shows unlock the whole shop.
- **Only Harlem pays.** New York and Lagos purchases are funded by Harlem walks. Testers will see "held" rewards on 4 of 6 briefs, so the held message needs a browser check.
- **Try this, followed from an ankara dress on LA, stalls at 87 for turban and headwrap avatars and at 98 for others.** Full marks are still reachable for everyone. Low severity, hint quality only.
- A full-profile Save Code is about 45,000 characters. It works for copy and paste only.

## A possible first public beta (only if Jason lifts the hold)

- **Scored and paid:** Harlem HA and HB, after fixes 11 to 14 and 16 to 17.
- **Playable preview, rewards held:** New York FA and FB, after fixes 1, 3, 9, 10 and 18.
- **Hold back for now:** Lagos LA and LB, until a Nigerian reader has looked at it and fixes 4 to 8, 19 and 20 are settled. Or ship them as preview with a clear "in review" label, if Jason prefers.
- Before any public link: browser and Safari tests on the PC build, a real-iPhone and iPad play, the contact-sheet sign-off, and Jason's read of the comment bank.

## Decisions only Jason can make

1. Lift the development hold, or keep it.
2. Which build is the beta base: GitHub 0.3.0, or the PC 0.3.1 with three unpushed commits (it has to be pushed first), or neither yet.
3. The held 0.4 branch (save format 2): merge it or leave it.
4. Which briefs go in the first beta (see above), and whether D3 (a New York retail sale counts as Harlem availability) stands.
5. Whether to add a Nigerian co-judge, and whether to allow ordinary fila.
6. Contact-sheet sign-off, real-device play and the comment-bank read.

RTT REV v1
This goes to GPT.
