// PNG photo of a look: the figure on its stage, the brief, the score and automatic credits built from item data.
// No nickname and no PIN ever appear on an export. Everything drawn is local, so the canvas is never tainted.
import { renderFigure } from '../art/render.js';
import { stageContent } from '../art/stage.js';
import { BRIEFS, THEMES, ITEMS_BY_ID } from '../content/index.js';

const W = 1080;
const H = 1440;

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

export function exportCredits(look) {
  return look.map((e) => `${ITEMS_BY_ID[e.id].name}: ${ITEMS_BY_ID[e.id].credit}`);
}

export async function lookPng({ look, avatar, briefId, result, placement, pose = 'standing' }) {
  const brief = BRIEFS[briefId];
  const theme = brief.theme;
  const stage = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="${W}" height="${Math.round(W * 0.75)}">${stageContent(theme, 'ex')}</svg>`;
  const fig = renderFigure({ avatar, look, pose, uid: 'exf' });
  const figure = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -56 240 536" width="480" height="1072">${fig.svg}</svg>`;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fbf7f1';
  ctx.fillRect(0, 0, W, H);
  const [bg, fg] = await Promise.all([loadSvg(stage), loadSvg(figure)]);
  ctx.drawImage(bg, 0, 0, W, Math.round(W * 0.75));
  ctx.drawImage(fg, (W - 480) / 2, 10, 480, 1072);
  // caption panel
  const top = 900;
  ctx.fillStyle = 'rgba(251,247,241,0.96)';
  ctx.fillRect(0, top, W, H - top);
  ctx.fillStyle = '#3a1f45';
  ctx.font = '600 52px Georgia, serif';
  ctx.fillText('Runway Through Time', 48, top + 70);
  ctx.font = '600 34px system-ui, sans-serif';
  ctx.fillStyle = '#23182b';
  ctx.fillText(`${brief.title}, ${brief.fromYear}–${brief.toYear} · ${THEMES[theme].title}`, 48, top + 122);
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
  ctx.font = '400 22px system-ui, sans-serif';
  ctx.fillStyle = '#3b3140';
  let y = top + 304;
  for (const c of exportCredits(look)) {
    for (const line of wrap(ctx, c, W - 96)) {
      if (y > H - 64) break;
      ctx.fillText(line, 48, y);
      y += 30;
    }
  }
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
