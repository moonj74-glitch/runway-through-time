// Styling and Restyle (Inés hosts Restyle). Tap to equip; the wardrobe never shows scoring tags.
import { h, btn, svgEl, openDialog, toast, announce, dots, dialogOpen, lookBar } from '../dom.js';
import { app, go, working, commit, topbar, music, retryPending, waitForSave } from '../app.js';
import { BRIEFS, ITEMS_BY_ID, SLOT_ORDER, SLOT_LABELS, REGION_NAMES, CONTENT, themeInBeta } from '../../content/index.js';
import { figureSvg, colorsFor } from '../../art/render.js';
import { castPortrait, stageContent } from '../../art/stage.js';
import { headwearFits } from '../../content/fit.js';
import { coverage, resolveLook } from '../../core/scorer.js';
import { findShow, commitAttempt, normalizeLook, ownedItems, bestAttempt, judgeLook, elementsCovered } from '../../core/game.js';
import { suggest } from '../../core/suggest.js';
import { inesLine, inesNext, judgeLines, render, colorwayName } from '../../core/feedback.js';
import { itemThumbSvg } from '../../art/thumb.js';
import { wheelInfo, colorWheelSvg } from '../colorwheel.js';
import { THEMES } from '../../content/index.js';
import { tick as tickSound, swish } from '../../audio/music.js';
import { exportLook } from './lookbook.js';
import { ALTER_LABELS, alterOptions, alterLabel, alterText } from '../../content/alterations.js';

// Painting makes every button again. The one in use keeps the keyboard and the screen reader.
function keepFocus(paint) {
  const on = document.activeElement;
  paint();
  if (on && on.id && !on.isConnected) document.getElementById(on.id)?.focus({ preventScroll: true });
}

const COVER_SLOTS = ['dress', 'top', 'bottom'];

export function itemInfo(item) {
  const uses = item.uses.map((u) => `${REGION_NAMES[u.region] || u.region}, ${u.from === u.to ? u.from : `${u.from}–${u.to}`} (${u.basis === 'sold' ? 'sold there' : u.basis === 'made' ? 'made there' : 'worn'}; ${u.provisional ? 'still being checked' : u.ev.toLowerCase()})`);
  const notes = item.uses.map((u) => u.note).filter(Boolean);
  const colorLine = item.locked ? item.lockReason : item.colorways[0].ev === 'DOCUMENTED' ? `Default colors follow the museum record (${item.colorways[0].src}). Other colors are the game's own interpretation.` : 'Colors are the game\'s own interpretation.';
  openDialog({
    title: item.name,
    body: h('div', {},
      svgEl(itemThumbSvg(item.id, null, { size: 120 }), 'info-thumb'),
      h('p', {}, item.info),
      h('p', {}, h('strong', {}, 'Where and when: '), uses.join('; '), '.'),
      notes.length ? h('p', { class: 'small muted' }, notes.join(' ')) : null,
      h('p', {}, h('strong', {}, 'Cloth and making: '), `${item.textile}; ${item.technique}.`),
      h('p', {}, h('strong', {}, 'Colors: '), colorLine),
      h('p', { class: 'small muted' }, `Credit: ${item.credit}. Origin: ${item.origin}.`)),
    actions: [{ label: 'Close', kind: '' }],
  });
}

export function describeLook(look) {
  if (!look.length) return 'Nothing on yet.';
  return `Wearing: ${look.map((e) => { const it = ITEMS_BY_ID[e.id]; const alt = alterText(it, e.alt); return `${it.name} (${colorwayName(CONTENT, it, e.cw)}${alt ? `; ${alt}` : ''})`; }).join(', ')}.`;
}

export function lookStatus(look) {
  const res = resolveLook(look, CONTENT);
  if (!res.ok) return { ok: false, text: 'Something in this look can\'t be used.' };
  const c = coverage(res.rows);
  if (c.ok) return { ok: true, text: 'Ready to walk.' };
  const msg = {
    'no-coverage': 'Add a dress, or a top and a bottom.',
    'no-top': 'Add a top to go with the bottom.',
    'no-bottom': 'Add a bottom or wrapper to go with the top.',
    'no-footwear': 'Add shoes to walk.',
    'dress-with-separates': 'A dress can\'t be worn with a separate top or bottom.',
  }[c.reason];
  return { ok: false, text: msg || 'This look isn\'t complete yet.' };
}

const bySlot = (look) => new Map(look.map((e) => [ITEMS_BY_ID[e.id].slot, e]));

// A draft belongs to an admission, not to the historical attempt it came from.
function reconcileDraft(s, owned, avatar) {
  const allowed = new Set(owned);
  const clean = look => look.filter(e => allowed.has(e.id) && headwearFits(e.id, avatar).ok);
  s.look = clean(s.look);
  s.undo = s.undo.map(clean);
}

function edit(s, fn, paint) {
  const next = fn(s.look.map(e => ({ ...e })));
  if (JSON.stringify(normalizeLook(next)) === JSON.stringify(normalizeLook(s.look))) return;
  s.undo.push(s.look);
  if (s.undo.length > 60) s.undo.shift();
  s.look = next;
  paint();
}

// The wardrobe: section tabs, era filters, colors for the piece that's on, and the pieces themselves.
// Shared by Styling and the Design Studio. `change` records an undo step and repaints; `repaint` only repaints.
function wardrobe(s, owned, avatar, homeTheme, change, repaint) {
  const tabs = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Wardrobe sections' });
  const items = h('div', { class: 'items', id: 'items', role: 'tabpanel' });
  const cwRow = h('div', { class: 'colorways', id: 'colorways', role: 'group', 'aria-label': 'Colors' });
  const filters = h('div', { class: 'tabs filters', role: 'group', 'aria-label': 'Show pieces from' });
  s.tab = s.tab || 'dress';
  s.filter = s.filter || 'all';
  reconcileDraft(s, owned, avatar);
  tabs.addEventListener('keydown', event => {
    const list = [...tabs.children];
    const i = list.indexOf(event.target);
    if (i < 0) return;
    const next = { ArrowLeft: (i + list.length - 1) % list.length,
      ArrowRight: (i + 1) % list.length, Home: 0, End: list.length - 1 }[event.key];
    if (!Number.isInteger(next)) return;
    event.preventDefault();
    const id = list[next].id;
    list[next].click();
    document.getElementById(id)?.focus();
  });
  const toggleItem = (id) => change((look) => {
    const it = ITEMS_BY_ID[id];
    const cur = bySlot(look).get(it.slot);
    let next = look.filter((e) => ITEMS_BY_ID[e.id].slot !== it.slot);
    if (cur && cur.id === id) { announce(`Took off ${it.name}.`); tickSound(false); return next; }
    if (it.slot === 'dress') next = next.filter((e) => !['top', 'bottom'].includes(ITEMS_BY_ID[e.id].slot));
    if (it.slot === 'top' || it.slot === 'bottom') next = next.filter((e) => ITEMS_BY_ID[e.id].slot !== 'dress');
    next.push({ id, cw: it.colorways[0].id });
    announce(`Put on ${it.name}.`);
    tickSound(true);
    return next;
  });
  function paint() {
    const equipped = bySlot(s.look);
    // tabs
    tabs.replaceChildren();
    items.setAttribute('aria-labelledby', `tab-${s.tab}`);
    for (const slot of SLOT_ORDER) {
      if (!owned.some((id) => ITEMS_BY_ID[id].slot === slot)) continue;
      const t = h('button', { type: 'button', class: `chip${equipped.has(slot) ? ' has' : ''}`, role: 'tab', 'aria-selected': String(s.tab === slot), id: `tab-${slot}` }, SLOT_LABELS[slot]);
      t.setAttribute('aria-controls', 'items');
      t.addEventListener('click', () => { s.tab = slot; repaint(); });
      tabs.append(t);
    }
    // items
    items.replaceChildren();
    const inSlot = owned.filter((x) => ITEMS_BY_ID[x].slot === s.tab);
    const themesHere = ['all', ...['harlem', 'newyork', 'lagos', 'disco', 'basics'].filter((t) => themeInBeta(t) || t === homeTheme).filter((t) => inSlot.some((x) => ITEMS_BY_ID[x].theme === t))];
    if (!themesHere.includes(s.filter)) s.filter = 'all';
    filters.replaceChildren(...(themesHere.length > 2 ? themesHere.map((t) => {
      const c = h('button', { type: 'button', class: 'chip small-chip', 'aria-pressed': String(s.filter === t), id: `filter-${t}` }, t === 'all' ? 'All' : t === 'basics' ? 'Basics' : THEMES[t].short);
      c.addEventListener('click', () => { s.filter = t; repaint(); });
      return c;
    }) : []));
    const order = (x) => (ITEMS_BY_ID[x].theme === homeTheme ? 0 : ITEMS_BY_ID[x].theme === 'basics' ? 1 : 2);
    for (const id of inSlot.filter((x) => s.filter === 'all' || ITEMS_BY_ID[x].theme === s.filter).sort((a, b) => order(a) - order(b) || ITEMS_BY_ID[a].name.localeCompare(ITEMS_BY_ID[b].name))) {
      const it = ITEMS_BY_ID[id];
      const on = equipped.has(it.slot) && equipped.get(it.slot).id === id;
      const fit = it.slot === 'head' ? headwearFits(id, avatar) : { ok: true };
      const cw = on ? equipped.get(it.slot).cw : it.colorways[0].id;
      const card = h('div', { class: 'item-wrap' });
      const b = h('button', { type: 'button', class: 'item', 'aria-pressed': String(on), id: `item-${id}`, disabled: !fit.ok, 'aria-describedby': fit.ok ? null : `why-${id}` },
        svgEl(itemThumbSvg(id, cw, { size: 56 }), 'thumb'),
        h('span', { class: 'txt' },
          h('span', { class: 'n' }, it.name),
          dots(colorsFor(it, cw)),
          h('span', { class: 'sub' }, on ? 'On · tap to take off' : fit.ok ? (it.locked ? 'Colors set by its cloth' : 'Tap to put on') : 'Doesn\'t fit over your covering')));
      b.addEventListener('click', () => toggleItem(id));
      const info = h('button', { type: 'button', class: 'info-btn', 'aria-label': `About ${it.name}`, id: `info-${id}` }, 'i');
      info.addEventListener('click', (e) => { e.stopPropagation(); itemInfo(it); });
      card.style.position = 'relative';
      card.append(b, info);
      if (!fit.ok) card.append(h('p', { class: 'small muted', id: `why-${id}` }, fit.reason));
      items.append(card);
    }
    // colorways for the equipped piece in this tab
    cwRow.replaceChildren();
    const cur = equipped.get(s.tab);
    if (cur) {
      const it = ITEMS_BY_ID[cur.id];
      if (it.colorways.length > 1) {
        cwRow.append(h('span', { class: 'small muted' }, 'Colors: '));
        for (const cw of it.colorways) {
          const name = colorwayName(CONTENT, it, cw.id);
          const c = h('button', { type: 'button', class: 'cw', 'aria-pressed': String(cw.id === cur.cw), 'aria-label': name, title: name, id: `cw-${it.id}-${cw.id}` }, dots(colorsFor(it, cw.id)));
          c.addEventListener('click', () => { if (cw.id === cur.cw) return; swish(); change((look) => look.map((e) => (e.id === it.id ? { ...e, cw: cw.id } : e))); });
          cwRow.append(c);
        }
        cwRow.append(h('span', { class: 'small', 'aria-live': 'polite' }, ` ${colorwayName(CONTENT, it, cur.cw)}`));
      } else if (it.locked) {
        cwRow.append(h('span', { class: 'small muted' }, `${it.name}: ${it.lockReason}`));
      }
    }
  }
  return { tabs, filters, cwRow, items, paint };
}

let tick = null;

// Alterations: hem, sleeve and print chips for each piece on that can be altered (drawing only, never scored;
// each change is an undo step). Shared by shows and the Design Studio.
function alterRows(look, change, note = null) {
  const rows = look.filter((e) => alterOptions(ITEMS_BY_ID[e.id])).map((e) => {
    const it = ITEMS_BY_ID[e.id];
    return h('div', { class: 'alter-row' }, h('p', { class: 'small' }, h('strong', {}, it.name)),
      ...Object.entries(alterOptions(it)).map(([k, values]) => {
        const cur = e.alt?.[k] ?? it.art[k] ?? (k === 'texture' ? 'plain' : undefined);
        const lab = ALTER_LABELS[k];
        return h('div', { class: 'tabs', role: 'group', 'aria-label': `${it.name}: ${lab.title}` }, h('span', { class: 'cat' }, `${lab.title}:`),
          ...values.map((v) => {
            const c = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(cur === v), id: `alt-${e.id}-${k}-${v}` }, alterLabel(it, k, v));
            c.addEventListener('click', () => { if (cur !== v) change((l) => l.map((x) => (x.id === e.id ? { ...x, alt: { ...x.alt, [k]: v } } : x))); });
            return c;
          }));
      }));
  });
  return [h('div', { class: 'cat' }, 'Alterations'), note && rows.length ? h('p', { class: 'small muted', id: 'alter-note' }, note) : null, ...(rows.length ? rows : [h('p', { class: 'small muted' }, 'Put on a dress, top, skirt, trousers, jacket or cape to change its hem, sleeves or print.')])].filter(Boolean);
}

export function stylingScreen() {
  const s = app.session;
  const p = working();
  const show = s && findShow(p, s.showId);
  if (!show || show.status !== 'open') { setTimeout(() => go('house'), 0); return h('div'); }
  const brief = BRIEFS[show.briefId];
  music(brief.theme);
  const avatar = p.avatar;
  // held themes (Lagos in the beta) stay out of the wardrobe unless this show is one of theirs
  const offered = (id) => themeInBeta(ITEMS_BY_ID[id].theme) || ITEMS_BY_ID[id].theme === brief.theme;
  const owned = show.unlocked.filter(offered);
  const fits = (id) => ITEMS_BY_ID[id].slot !== 'head' || headwearFits(id, avatar).ok;

  const preview = h('div', { class: 'preview', id: 'look-preview' });
  const desc = h('p', { class: 'outfit-desc', id: 'outfit-desc', 'aria-live': 'polite' });
  const validity = h('p', { class: 'validity', id: 'validity' });
  const checklist = h('div', { class: 'checklist', id: 'brief-checklist', 'aria-live': 'polite' });
  const walkBtn = btn(avatar.wheelchair ? 'Roll the runway' : 'Walk the runway', () => walk(), { class: 'btn big', id: 'walk' });
  // Phones: once the big preview scrolls out of view, a slim bar keeps the look, its status and the
  // Walk button in reach. Tapping the little figure scrolls back to the full preview.
  const miniWalk = btn(avatar.wheelchair ? 'Roll' : 'Walk', () => walk(), { class: 'btn', id: 'walk-mini' });
  const mini = lookBar(preview, { id: 'look-bar', figureLabel: 'Back to the full view of your look', action: miniWalk, status: true });
  const wheel = h('div', { class: 'wheel-panel', id: 'color-wheel' });
  const timerEl = h('span', { class: 'timer', id: 'timer', role: 'timer', 'aria-live': 'off' });
  const alts = h('div', { id: 'alterations' });

  const change = fn => edit(s, fn, paint);
  const w = wardrobe(s, owned, avatar, brief.theme, change, () => paint());

  const paint = () => keepFocus(draw);
  function draw() {
    const look = s.look;
    preview.replaceChildren(svgEl(figureSvg({ avatar, look, pose: avatar.wheelchair ? 'standing' : avatar.pose, uid: 'sty' }, { title: describeLook(look) }), 'pop'));
    // the brief's signature elements this look covers (the same tags the Theme judge reads; no scores)
    const cov = elementsCovered(look, brief);
    const got = cov.filter((c) => c.covered).length;
    checklist.replaceChildren(
      h('div', { class: 'cat' }, `The brief asks for any ${brief.k} · your look covers ${got}`),
      h('ul', {}, cov.map((c) => h('li', { class: c.covered ? 'got' : '' },
        h('span', { class: 'tick', 'aria-hidden': 'true' }, c.covered ? '✓' : '○'),
        h('span', {}, c.label, c.headwear ? h('span', { class: 'small muted' }, ' (headwear, optional)') : null),
        h('span', { class: 'visually-hidden' }, c.covered ? ' (covered)' : ' (not yet)')))));
    const wi = wheelInfo(look, brief.palette);
    wheel.replaceChildren(svgEl(colorWheelSvg(wi), 'wheel-svg'), h('div', {}, h('div', { class: 'cat' }, 'Jun\'s color wheel'), h('p', { class: 'small', id: 'wheel-label' }, wi.label)));
    desc.textContent = describeLook(look);
    const st = lookStatus(look);
    validity.textContent = st.text;
    validity.className = `validity ${st.ok ? 'ok' : 'no'}`;
    walkBtn.disabled = !st.ok || app.busy;
    miniWalk.disabled = walkBtn.disabled;
    mini.setStatus(st.text, st.ok);
    mini.setFigure(figureSvg({ avatar, look, pose: avatar.wheelchair ? 'standing' : avatar.pose, uid: 'stm' }));
    walkBtn.setAttribute('aria-describedby', 'validity');
    alts.replaceChildren(...alterRows(look, change, 'A new hem, sleeve or print is yours to choose. The judges score the pieces and colors, not alterations.'));
    w.paint();
    undoBtn.disabled = s.undo.length === 0;
  }

  const undoBtn = btn('Undo', () => { if (!s.undo.length) return; s.look = s.undo.pop(); announce('Undone.'); paint(); }, { class: 'btn secondary small', id: 'undo' });
  const clearBtn = btn('Clear', () => change(() => []), { class: 'btn secondary small', id: 'clear' });

  let waiting = false;
  async function walk() {
    if (waiting || app.busy) return;
    if (app.saving) {
      waiting = true;
      const admission = app.admission;
      const draft = s.look;
      await waitForSave();
      waiting = false;
      if (app.admission !== admission || app.screen !== 'styling' || app.session !== s ||
          !walkBtn.isConnected || s.look !== draft || app.stale || dialogOpen()) return;
    }
    if (app.busy) return;
    const st = lookStatus(s.look);
    if (!st.ok) { toast(st.text); return; }
    const admission = app.admission;
    app.busy = true;
    walkBtn.disabled = true;
    stopTimer();
    const r = commitAttempt(working(), s.showId, s.look);
    if (!r.ok) {
      app.busy = false;
      paint();
      toast(r.reason === 'unavailable' ? 'This look can\'t be scored: some of its research data is missing.' : 'This look can\'t walk right now.');
      return;
    }
    let saved = { ok: true };
    if (!r.duplicate) saved = await commit(r.profile, 'this result');
    if (app.admission !== admission) return;
    app.busy = false;
    if (app.session !== s) return;
    const stored = findShow(working(), s.showId)?.attempts.find(a => a.n === r.attempt.n);
    if (!stored) {
      if (app.screen === 'styling') paint();
      return;
    }
    s.lastAttemptN = r.attempt.n;
    s.lastEvents = r.duplicate ? null : r.events;
    s.saved = saved.ok;
    s.duplicate = r.duplicate;
    s.timerLeft = null; // a Restyle starts with a full timer
    // The player may have left, or switched profile, while the walk was being saved.
    if (app.session !== s || app.screen !== 'styling') return;
    go('runway');
  }

  // Restyle panel: previous score and Inés's suggestion
  let restylePanel = null;
  const prev = bestAttempt(show) && show.attempts.at(-1);
  if (s.restyle && prev) {
    const sg = suggest(prev.look, brief, CONTENT, ownedItems(working()).filter((id) => show.unlocked.includes(id) && offered(id)), fits);
    const line = sg.ok ? inesLine(sg.best, CONTENT, show.showId, prev.n) : { text: 'No single-change suggestion found.', gain: 0 };
    if (sg.ok && !sg.best) {
      // no single change helps: name the weakest category and repeat that judge's note from the last walk
      const lines = judgeLines(judgeLook(show, prev.look), prev.look, brief, CONTENT, show.showId, prev.n);
      const next = inesNext(lines);
      if (next) line.text += ` ${next.text}${next.line ? ` ${next.judge.name.split(' ')[0]} said: “${render(next.line, p.avatar.pronouns)}”` : ''}`;
    }
    restylePanel = h('div', { class: 'card judge' },
      svgEl(castPortrait('ines', { size: 72 }), 'portrait'),
      h('div', {},
        h('strong', {}, 'Inés Ortega · Restyle'),
        h('p', { class: 'small' }, `Last walk: ${prev.result.total} (Theme ${prev.result.T}, Color ${prev.result.C}, Craft ${prev.result.K === null ? 'not scored' : prev.result.K}, Creativity ${prev.result.P}). Your rivals and the brief stay the same.`),
        h('p', {}, line.text, line.gain ? ` (+${line.gain})` : ''),
        sg.ok && sg.best ? btn('Try it', () => change(() => normalizeLook(sg.best.look)), { class: 'btn small secondary', id: 'apply-tip' }) : null));
  }

  // Relaxed timer: pauses in the background and while a panel is open; never submits an incomplete look.
  function stopTimer() { if (tick) clearInterval(tick); tick = null; }
  function startTimer() {
    stopTimer();
    if (!p.settings.timer) { timerEl.remove(); return; }
    if (s.timerLeft == null) s.timerLeft = p.settings.timerSeconds;
    const show = () => {
      const m = Math.floor(s.timerLeft / 60);
      const sec = String(s.timerLeft % 60).padStart(2, '0');
      timerEl.textContent = `${m}:${sec}`;
      timerEl.setAttribute('aria-label', `${m} minutes ${sec} seconds left`);
      timerEl.classList.toggle('low', s.timerLeft <= 20);
    };
    show();
    tick = setInterval(() => {
      if (!document.body.contains(timerEl)) { stopTimer(); return; }
      if (document.hidden || dialogOpen()) return;
      s.timerLeft = Math.max(0, s.timerLeft - 1);
      show();
      if (s.timerLeft === 0) {
        stopTimer();
        if (lookStatus(s.look).ok) { announce('Time! Walking now.'); toast('Time! Walking now.'); walk(); }
        else { announce('Time is up. Finish the look when you\'re ready; nothing walks until it\'s complete.'); toast('Time is up. Finish the look when you\'re ready.'); timerEl.textContent = 'Time'; }
      }
    }, 1000);
  }

  paint();
  setTimeout(startTimer, 0);
  const top = topbar(brief.title, { back: () => { stopTimer(); s.resumeDraft = !app.busy; go('house'); } });
  top.append(timerEl);
  return h('div', {},
    top,
    h('main', { class: 'screen' },
      restylePanel,
      h('div', { class: 'styling' },
        h('div', {}, preview, validity, desc, h('div', { class: 'row' }, undoBtn, clearBtn, walkBtn), checklist, alts, wheel),
        h('div', {}, h('h2', { class: 'visually-hidden' }, 'Wardrobe'), w.tabs, w.filters, w.cwRow, w.items,
          h('p', { class: 'small muted' }, 'Unlock more pieces in the Wardrobe shop. Tap ⓘ to see where and when a piece comes from.'))),
      mini.bar));
}

export { retryPending };

// ---------- Design Studio: free styling with no judges ----------

// Everything the profile owns, from any era, on a stage of the player's choice. Nothing is scored, no
// thread is paid and nothing is written to the save; a photo is how a Studio look is kept.
export function studioScreen() {
  const p = working();
  if (!app.studio || app.studio.profileId !== p.profileId) app.studio = { profileId: p.profileId, look: [], undo: [], theme: Object.keys(THEMES)[0] };
  const s = app.studio;
  music(s.theme);
  const avatar = p.avatar;
  const pose = avatar.wheelchair ? 'standing' : avatar.pose;
  // the Design Studio follows the beta too: held themes (Lagos) offer no stage and no pieces
  if (!themeInBeta(s.theme)) s.theme = Object.keys(THEMES).find(themeInBeta);
  const owned = ownedItems(p).filter((id) => themeInBeta(ITEMS_BY_ID[id].theme));
  const preview = h('div', { class: 'preview studio-stage', id: 'look-preview' });
  const desc = h('p', { class: 'outfit-desc', id: 'outfit-desc', 'aria-live': 'polite' });
  const wheel = h('div', { class: 'wheel-panel', id: 'color-wheel' });
  const stages = h('div', { class: 'tabs', role: 'group', 'aria-label': 'Stage', id: 'studio-stages' });
  const alts = h('div', { id: 'alterations' });
  const photo = () => { if (s.look.length) exportLook({ look: s.look, avatar, theme: s.theme, pose }); };
  const photoBtn = btn('Take a photo', photo, { class: 'btn big', id: 'studio-photo' });
  const miniPhoto = btn('Photo', photo, { class: 'btn', id: 'studio-photo-mini' });
  const mini = lookBar(preview, { id: 'look-bar', figureLabel: 'Back to the full view of your look', action: miniPhoto, status: true });
  const change = fn => edit(s, fn, paint);
  const w = wardrobe(s, owned, avatar, s.theme, change, () => paint());
  const undoBtn = btn('Undo', () => { if (!s.undo.length) return; s.look = s.undo.pop(); announce('Undone.'); paint(); }, { class: 'btn secondary small', id: 'undo' });
  const clearBtn = btn('Clear', () => change(() => []), { class: 'btn secondary small', id: 'clear' });

  const paint = () => keepFocus(draw);
  function draw() {
    preview.replaceChildren(
      svgEl(`<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${stageContent(s.theme, 'studio')}</svg>`, 'stage-bg'),
      svgEl(figureSvg({ avatar, look: s.look, pose, uid: 'stu' }, { title: describeLook(s.look) }), 'pop'));
    desc.textContent = describeLook(s.look);
    const wi = wheelInfo(s.look);
    wheel.replaceChildren(svgEl(colorWheelSvg(wi), 'wheel-svg'), h('div', {}, h('div', { class: 'cat' }, 'Jun\'s color wheel'), h('p', { class: 'small', id: 'wheel-label' }, wi.label)));
    stages.replaceChildren(...Object.values(THEMES).filter((t) => themeInBeta(t.id)).map((t) => {
      const c = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(s.theme === t.id), id: `stage-${t.id}` }, t.short);
      c.addEventListener('click', () => { s.theme = t.id; music(t.id); paint(); });
      return c;
    }));
    const ready = s.look.length > 0;
    photoBtn.disabled = miniPhoto.disabled = !ready;
    mini.setStatus(ready ? 'Ready for a photo.' : 'Put something on.', ready);
    mini.setFigure(figureSvg({ avatar, look: s.look, pose, uid: 'stum' }));
    alts.replaceChildren(...alterRows(s.look, change));
    w.paint();
    undoBtn.disabled = s.undo.length === 0;
  }

  paint();
  return h('div', {},
    topbar('Design Studio', { back: () => go('house') }),
    h('main', { class: 'screen' },
      h('h2', {}, 'Design Studio'),
      h('p', { class: 'small muted', id: 'studio-note' }, 'No judges here. Mix any pieces you own, from any era, on any stage. Nothing is scored and no thread is paid. Alterations change only how a piece is drawn here. Studio looks aren\'t kept in your saves, so take a photo to keep one.'),
      h('div', { class: 'styling' },
        h('div', {}, preview, h('div', { class: 'cat' }, 'Stage'), stages, desc, h('div', { class: 'row' }, undoBtn, clearBtn, photoBtn), alts, wheel),
        h('div', {}, h('h2', { class: 'visually-hidden' }, 'Wardrobe'), w.tabs, w.filters, w.cwRow, w.items,
          h('p', { class: 'small muted' }, 'Unlock more pieces in the Wardrobe shop. Tap ⓘ to see where and when a piece comes from.'))),
      mini.bar));
}
