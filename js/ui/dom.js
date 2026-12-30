// Small DOM helpers. Text always goes in through textContent; only our own generated SVG uses innerHTML.

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'html') el.innerHTML = v; // trusted, generated markup only (SVG art)
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function btn(label, onClick, attrs = {}) {
  const b = h('button', { type: 'button', class: 'btn', ...attrs }, label);
  b.addEventListener('click', (e) => {
    if (b.disabled || b.getAttribute('aria-disabled') === 'true') return;
    onClick(e);
  });
  return b;
}

let liveEl = null;
export function announce(text) {
  if (!liveEl) liveEl = document.getElementById('live');
  if (!liveEl) return;
  liveEl.textContent = '';
  setTimeout(() => { liveEl.textContent = text; }, 30);
}

let toastTimer = null;
export function toast(text, ms = 2600) {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = h('div', { class: 'toast', role: 'status' }, text);
  document.body.append(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), ms);
}

// ---- dialogs with a focus trap; the click that follows the opening tap is ignored ----

let lastPointerDown = 0;
const openDialogs = [];
// Include the skip link and recovery banner, not just the main screen.
function syncModalFocus() {
  const top = openDialogs.at(-1);
  for (const el of document.querySelectorAll('#app, #banner-slot, body > a')) el.inert = !!top;
  for (const dialog of openDialogs) dialog.el.inert = dialog !== top;
}
document.addEventListener('pointerdown', () => { lastPointerDown = performance.now(); }, true);
document.addEventListener('click', (e) => {
  const top = openDialogs[openDialogs.length - 1];
  if (!top) return;
  // A pointer click whose pointerdown happened before this panel opened is a stray click-through: drop it.
  // Keyboard activation (detail 0) has no pointerdown and is never dropped.
  if (e.detail > 0 && top.openedAt > lastPointerDown && top.el.contains(e.target)) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);

export function dialogOpen() {
  return openDialogs.length > 0;
}

export function openDialog({ title, body, actions = [], onClose, label, wide = false, dismissable = true }) {
  const prevFocus = document.activeElement;
  const titleId = `dlg-${Math.random().toString(36).slice(2, 8)}`;
  const box = h('div', { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, ...(label ? { 'aria-label': label } : {}) });
  if (wide) box.style.maxWidth = '760px';
  const heading = h('h2', { id: titleId, tabindex: '-1' }, title);
  const actionRow = h('div', { class: 'actions' });
  const overlay = h('div', { class: 'overlay' }, box);
  const rec = { el: overlay, openedAt: performance.now(), close };
  function close(result) {
    const i = openDialogs.indexOf(rec);
    if (i < 0) return;
    const wasTop = i === openDialogs.length - 1;
    openDialogs.splice(i, 1);
    overlay.remove();
    syncModalFocus();
    document.removeEventListener('keydown', onKey, true);
    if (wasTop && prevFocus && prevFocus.focus && document.contains(prevFocus)) prevFocus.focus();
    if (onClose) onClose(result);
    document.dispatchEvent(new CustomEvent('rtt-dialog', { detail: { open: openDialogs.length > 0 } }));
  }
  for (const a of actions) {
    const b = btn(a.label, () => { const keep = a.onClick && a.onClick(close); if (keep !== true) close(a.value); }, { class: `btn ${a.kind || 'secondary'}` });
    if (a.disabled) b.disabled = true;
    actionRow.append(b);
  }
  box.append(heading, body instanceof Node ? body : h('div', {}, body), actionRow);
  function onKey(e) {
    if (openDialogs[openDialogs.length - 1] !== rec) return;
    if (e.key === 'Escape' && dismissable) { e.preventDefault(); close(null); return; }
    if (e.key === 'Tab') {
      const f = [...box.querySelectorAll('button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || !f.includes(document.activeElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }
  document.addEventListener('keydown', onKey, true);
  overlay.addEventListener('click', (e) => { if (e.target === overlay && dismissable) close(null); });
  document.body.append(overlay);
  openDialogs.push(rec);
  syncModalFocus();
  document.dispatchEvent(new CustomEvent('rtt-dialog', { detail: { open: true } }));
  heading.focus();
  return { close, box };
}

export function confirmDialog({ title, text, yes = 'Yes', no = 'Cancel', danger = false }) {
  return new Promise((resolve) => {
    openDialog({
      title,
      body: h('div', {}, ...(Array.isArray(text) ? text : [text]).map((t) => (t instanceof Node ? t : h('p', {}, t)))),
      actions: [{ label: no, value: false }, { label: yes, value: true, kind: danger ? 'danger' : '' }],
      onClose: (v) => resolve(v === true),
    });
  });
}

export function svgEl(markup, cls = '') {
  const d = h('div', { class: cls });
  d.innerHTML = markup;
  return d;
}

export function dots(colors) {
  return h('span', { class: 'dots', 'aria-hidden': 'true' }, colors.map((c) => {
    const s = h('span', { class: 'dot' });
    s.style.background = c;
    return s;
  }));
}

// Phones: once a screen's big preview scrolls out of view, a slim bar at the bottom keeps a small live
// figure, an optional status line and one action in reach. Tapping the figure scrolls back to the
// preview. Returns { bar, setFigure(markup), setStatus(text, ok) }. The bar shows only on narrow
// screens (see .look-bar in app.css).
export function lookBar(preview, { id, figureLabel, action, status = false }) {
  const fig = h('button', { type: 'button', class: 'mini-fig', 'aria-label': figureLabel,
    onclick: () => preview.scrollIntoView({ behavior: document.documentElement.classList.contains('reduce-motion') ? 'auto' : 'smooth', block: 'center' }) });
  const line = status ? h('p', { class: 'mini-status small' }) : h('span', { class: 'mini-status' });
  const bar = h('div', { class: 'look-bar', id, hidden: true }, fig, line, action);
  // Native focus scrolling doesn't account for sticky and fixed overlays.
  function reveal() {
    const target = document.activeElement;
    if (!bar.isConnected || !target?.closest('.styling, .avatar-layout') || !target.matches(':focus-visible')) return;
    const rect = target.getBoundingClientRect();
    const top = (document.querySelector('.topbar')?.getBoundingClientRect().bottom || 0) + 6;
    const bottom = (bar.offsetHeight ? bar.getBoundingClientRect().top : window.innerHeight) - 6;
    if (rect.bottom > bottom) window.scrollBy(0, rect.bottom - bottom);
    else if (rect.top < top) window.scrollBy(0, rect.top - top);
  }
  setTimeout(() => {
    if (!bar.isConnected) return;
    bar.closest('main')?.addEventListener('focusin', () => {
      reveal();
      requestAnimationFrame(reveal);
    });
  }, 0);
  if (typeof IntersectionObserver === 'function') {
    const io = new IntersectionObserver(([e]) => {
      if (!document.body.contains(preview)) { io.disconnect(); return; }
      bar.hidden = e.isIntersecting;
      if (!bar.hidden) requestAnimationFrame(reveal);
    }, { threshold: 0.15 });
    setTimeout(() => io.observe(preview), 0);
  }
  return {
    bar,
    setFigure: (markup) => fig.replaceChildren(svgEl(markup, '')),
    setStatus: (text, ok) => { line.textContent = text; line.className = `mini-status small ${ok ? 'ok' : 'no'}`; },
  };
}
