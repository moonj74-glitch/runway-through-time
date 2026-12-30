// Runway Through Time: entry point.
import { boot, setSwWaiting } from './ui/app.js';
import { titleScreen } from './ui/screens/title.js';
import { profilesScreen } from './ui/screens/profiles.js';
import { avatarScreen } from './ui/screens/avatar.js';
import { houseScreen } from './ui/screens/house.js';
import { briefScreen } from './ui/screens/brief.js';
import { stylingScreen, studioScreen } from './ui/screens/styling.js';
import { runwayScreen } from './ui/screens/runway.js';
import { resultsScreen } from './ui/screens/results.js';
import { lookbookScreen } from './ui/screens/lookbook.js';
import { shopScreen } from './ui/screens/shop.js';
import { archiveScreen } from './ui/screens/archive.js';
import { settingsScreen } from './ui/screens/settings.js';
import { researchScreen } from './ui/screens/research.js';
import { recordScreen } from './ui/screens/record.js';

boot({
  title: titleScreen, profiles: profilesScreen, avatar: avatarScreen, house: houseScreen, brief: briefScreen,
  styling: stylingScreen, runway: runwayScreen, results: resultsScreen, lookbook: lookbookScreen, shop: shopScreen,
  archive: archiveScreen, settings: settingsScreen, research: researchScreen, record: recordScreen, studio: studioScreen,
});

// Offline support with safe, deferred updates: a new version waits until the player chooses to apply it
// from the title screen, or until the game is next opened.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js', { scope: './' }).then((reg) => {
    if (reg.waiting && navigator.serviceWorker.controller) setSwWaiting(reg);
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      // an update only if an older worker was already active; WebKit sets the controller before the first
      // install reports 'installed', so checking the controller alone took a first visit for an update
      if (!nw || !reg.active) return;
      nw.addEventListener('statechange', () => {
        if (nw.state === 'installed') setSwWaiting(reg);
      });
    });
  }).catch(() => { /* offline support unavailable; the game still runs */ });
}
