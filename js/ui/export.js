// PNG photo of a look: the figure on its stage, the brief, the score and automatic credits built from item data.
// No nickname and no PIN ever appear on an export. Everything drawn is local, so the canvas is never tainted.
import { renderFigure } from '../art/render.js';
import { stageContent } from '../art/stage.js';
import { BRIEFS, THEMES, ITEMS_BY_ID } from '../content/index.js';

const W = 1080;
const PHOTO_H = 1440;

function loadSvg(markup) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  });
}

function wrap(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

// Every credit is drawn, whatever the look holds: one column, then smaller type, then two columns, and a
// taller photo if even that is not enough.
const CREDIT_ROOM = 172; // from the first credit line to the last
export function creditLayout(ctx, credits) {
  let best;
  for (const [cols, size, step] of [[1, 22, 30], [1, 19, 25], [2, 19, 25], [2, 17, 22]]) {
    ctx.font = `400 ${size}px system-ui, sans-serif`;
    const width = (W - 96 - (cols - 1) * 32) / cols;
    const blocks = credits.map((c) => wrap(ctx, c, width));
    const total = blocks.reduce((n, b) => n + b.length, 0);
    const columns = [[]];
    for (const b of blocks) { // a credit is never split between the columns
      if (columns.length < cols && columns[0].length && columns[0].length + b.length > Math.ceil(total / cols)) columns.push([]);
      columns.at(-1).push(...b);
    }
    const rows = Math.max(...columns.map((c) => c.length));
    best = { size, step, width, columns, extra: Math.max(0, (rows - 1) * step - CREDIT_ROOM) };
    if (!best.extra) break;
  }
  return best;
}

export function exportCredits(look) {
  return look.map((e) => `${ITEMS_BY_ID[e.id].name}: ${ITEMS_BY_ID[e.id].credit}`);
}

// A Design Studio photo has no brief: pass `theme` for its stage instead of `briefId`.
export async function lookPng({ look, avatar, briefId, theme: stageTheme, result, placement, pose = 'standing' }) {
  const brief = briefId ? BRIEFS[briefId] : null;
  const theme = brief ? brief.theme : stageTheme;
  // The stage fills the top 900px (cropped a little at the sides) and the whole figure stands on it,
  // so nothing of the look is hidden behind the caption panel.
  const STAGE_H = 900, STAGE_W = Math.round(STAGE_H * 4 / 3);
  const FIG_H = 860, FIG_W = Math.round(FIG_H * 240 / 536);
  const stage = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="${STAGE_W}" height="${STAGE_H}">${stageContent(theme, 'ex')}</svg>`;
  const fig = renderFigure({ avatar, look, pose, uid: 'exf' });
  const figure = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -56 240 536" width="${FIG_W}" height="${FIG_H}">${fig.svg}</svg>`;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  const ctx = canvas.getContext('2d');
  const layout = creditLayout(ctx, exportCredits(look));
  const H = PHOTO_H + layout.extra;
  canvas.height = H;
  ctx.fillStyle = '#fbf7f1';
  ctx.fillRect(0, 0, W, H);
  const [bg, fg] = await Promise.all([loadSvg(stage), loadSvg(figure)]);
  ctx.drawImage(bg, Math.round((W - STAGE_W) / 2), 0, STAGE_W, STAGE_H);
  ctx.drawImage(fg, Math.round((W - FIG_W) / 2), STAGE_H - FIG_H - 14, FIG_W, FIG_H);
  // caption panel
  const top = STAGE_H;
  ctx.fillStyle = '#fbf7f1';
  ctx.fillRect(0, top, W, H - top);
  ctx.fillStyle = '#3a1f45';
  ctx.font = '600 52px Georgia, serif';
  ctx.fillText('Runway Through Time', 48, top + 70);
  ctx.font = '600 34px system-ui, sans-serif';
  ctx.fillStyle = '#23182b';
  ctx.fillText(brief ? `${brief.title}, ${brief.fromYear}–${brief.toYear} · ${THEMES[theme].title}` : `Design Studio · ${THEMES[theme].title} stage`, 48, top + 122);
  if (result) {
    ctx.font = '700 40px system-ui, sans-serif';
    ctx.fillStyle = '#c2417a';
    const place = placement ? ` · place ${placement} of 4` : '';
    ctx.fillText(`Total ${result.total}${place}`, 48, top + 176);
    ctx.font = '500 28px system-ui, sans-serif';
    ctx.fillStyle = '#5b4d63';
    ctx.fillText(`Theme ${result.T} · Color ${result.C} · Craft ${result.K === null ? 'not scored' : result.K} · Creativity ${result.P}`, 48, top + 218);
  }
  ctx.font = '600 26px system-ui, sans-serif';
  ctx.fillStyle = '#23182b';
  ctx.fillText('Credits', 48, top + 270);
  ctx.font = `400 ${layout.size}px system-ui, sans-serif`;
  ctx.fillStyle = '#3b3140';
  layout.columns.forEach((lines, c) => lines.forEach((line, i) => ctx.fillText(line, 48 + c * (layout.width + 32), top + 304 + i * layout.step)));
  ctx.font = '400 20px system-ui, sans-serif';
  ctx.fillStyle = '#7a6e80';
  ctx.fillText('Test build. Historical research checks are still open; scores are for playtesting.', 48, H - 30);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('png');
  return blob;
}

export function canShareFile(file) {
  try {
    return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [file] }));
  } catch {
    return false;
  }
}
