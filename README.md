# Runway Through Time, v0.3.2 (beta candidate: Harlem and New York)

A single-player fashion-history styling game for the browser. Pick a brief set in a real place and time, style a look, walk (or roll) the runway with three rivals, hear four judges explain their scores, then restyle with Inés and try again.

## What to open

- **Play it locally:** serve the `site/` folder over HTTP (for example `npm run serve`, then open http://127.0.0.1:8080/). Opening `index.html` straight from disk won't load the modules.
- **Deploy:** `site/` is the whole deployable game, with `index.html` at the root of its own dedicated HTTPS origin/subdomain. The host is GitHub Pages (Jason's rule: never Netlify). GitHub Pages does not apply `site/_headers`, so the page's own security line in `index.html` is what counts there; the header-only rules (no framing by other sites) do not apply. Do not place it beside unrelated applications on a shared origin: path prefixes do not isolate localStorage, Web Locks, or service-worker caches. All scripts on the same origin are equally trusted. Keep the domain stable so browser saves remain accessible; export a backup before any domain change.
- **Read first:** `docs/content-flags.md` (what's still being checked), `docs/decisions.md`, `docs/tests.md`.

## What to try on an iPhone or iPad

1. Tap **Play**, make a profile with a nickname, build an avatar (try the wheelchair, a hijab, the prosthetic leg, different hair volumes).
2. Start **Harlem portrait sitting**. Style a look, tap **Walk the runway**, watch the walk, then read the four judges.
3. Tap **Restyle with Inés**, try her suggestion, walk again. Rewards only pay the increase.
   New players see **How a show works** on the House screen; it is also under **How to play**.
4. Tap **Save my look**, then **Photo**, and try **Share or Save to Files**.
5. Open **House record** to see your career title, totals, best scores and honors.
6. Open **Design Studio**, mix pieces from different eras, switch the stage, change a dress's hem, sleeves and print under **Alterations**, and tap **Take a photo**. Check **Today's brief** on the House screen on two different days.
7. In **Settings and saves**: **Download save backup**, set a PIN, then switch profiles and reopen it.
8. Add the game to the Home Screen and check it opens offline. Storage sharing with Safari varies by platform/version; use a backup file or Save Code if progress does not appear in both.
9. Turn the silent switch on and off to hear whether music plays.

## What isn't done or isn't verified

- **No real iPhone, iPad or Safari testing yet.** The browser tests run in Chromium (desktop, and Chromium emulating iPhone 13 and iPad screens) and, from v0.3.1, in Playwright's WebKit build on Windows (`E2E_BROWSER=webkit`), which is Safari's engine but not Safari on a device. Jason's real-device play is still the acceptance step.
- **Content is a test candidate, not final.** New York and Lagos briefs are playable previews whose rewards are held. Harlem pays a test economy. See `docs/content-flags.md`.
- **The fitting contact sheets** (`docs/contact-sheets/`) still need Jason's sign-off (RTv5 section 17).
- **A person still has to read** the whole judge comment bank in context before release (test T9's human half).
- The external security scan and any publishing are handled by the Games coordinator. This build deployed nothing.

## Layout

- `site/`: the game (static HTML, CSS and JavaScript; no build step; no external requests).
- `tools/test/`: Node unit tests (`npm test`). `tools/e2e/`: Playwright browser tests (`npm run e2e`).
- `tools/`: contact sheets, icons, service-worker asset list, packaging.
- `docs/`: sources, content flags, fit conflicts, decisions, tests, change notes, contact sheets, and the planning documents (unchanged, with SHA256SUMS).
