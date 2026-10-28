// Runway stages for each theme, and portraits of the cast. Original art drawn in code.
import { renderFigure } from './render.js';
import { JUDGES, HOST } from '../content/cast.js';
import { defaultAvatar } from '../content/identity.js';
import { SWATCHES } from '../content/swatches.js';

const STAGES = {
  harlem: { wall: ['#2a1630', '#140b18'], floor: ['#6b4a2e', '#3b2716'], accent: '#d8b24a', accent2: '#b0303f', light: '#ffe7a8' },
  newyork: { wall: ['#1a2448', '#0d1229'], floor: ['#7d1d2c', '#4a0f19'], accent: '#e8e0c8', accent2: '#c9a23a', light: '#fff4d6' },
  lagos: { wall: ['#3a1d16', '#1e0f0c'], floor: ['#c9b79a', '#8a7a62'], accent: '#e8664f', accent2: '#eda634', light: '#fff1c4' },
  house: { wall: ['#2b2340', '#16122a'], floor: ['#5a4a6e', '#2e2640'], accent: '#e8b4c8', accent2: '#7fd0c4', light: '#ffeedd' },
};

// A runway stage as SVG content for a 400 x 300 viewBox.
export function stageContent(theme, uid = 'st') {
  const s = STAGES[theme] || STAGES.house;
  const defs = `<defs>
    <linearGradient id="${uid}-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.wall[0]}"/><stop offset="1" stop-color="${s.wall[1]}"/></linearGradient>
    <linearGradient id="${uid}-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.floor[1]}"/><stop offset="1" stop-color="${s.floor[0]}"/></linearGradient>
    <radialGradient id="${uid}-spot" cx="0.5" cy="0.2" r="0.6"><stop offset="0" stop-color="${s.light}" stop-opacity="0.45"/><stop offset="1" stop-color="${s.light}" stop-opacity="0"/></radialGradient>
  </defs>`;
  let deco = '';
  if (theme === 'harlem') {
    for (let i = 0; i < 13; i++) {
      const a = Math.PI + (Math.PI * i) / 12;
      deco += `<path d="M200 150L${(200 + Math.cos(a) * 240).toFixed(1)} ${(150 + Math.sin(a) * 240).toFixed(1)}" stroke="${s.accent}" stroke-opacity="0.22" stroke-width="3"/>`;
    }
    deco += `<path d="M120 150a80 80 0 0 1 160 0" fill="none" stroke="${s.accent}" stroke-width="4" stroke-opacity="0.7"/><path d="M140 150a60 60 0 0 1 120 0" fill="none" stroke="${s.accent}" stroke-width="2" stroke-opacity="0.6"/>`;
    deco += `<rect x="0" y="0" width="34" height="168" fill="${s.accent2}" opacity="0.85"/><rect x="366" y="0" width="34" height="168" fill="${s.accent2}" opacity="0.85"/>`;
  } else if (theme === 'newyork') {
    for (const x of [60, 340]) deco += `<rect x="${x - 10}" y="20" width="20" height="150" fill="${s.accent}" opacity="0.25"/><rect x="${x - 14}" y="16" width="28" height="8" fill="${s.accent}" opacity="0.35"/>`;
    deco += `<g opacity="0.9"><circle cx="200" cy="34" r="16" fill="${s.accent2}" opacity="0.5"/>${[...Array(9)].map((_, i) => `<circle cx="${170 + i * 7.5}" cy="${48 + Math.sin(i) * 3}" r="2.4" fill="${s.light}"/>`).join('')}</g>`;
    deco += [...Array(16)].map((_, i) => `<circle cx="${(i * 53) % 400}" cy="${30 + ((i * 37) % 90)}" r="1.4" fill="${s.light}" opacity="0.5"/>`).join('');
  } else if (theme === 'lagos') {
    for (let i = 0; i < 8; i++) deco += `<path d="M${i * 50} 0q25 34 50 0" fill="${i % 2 ? s.accent : s.accent2}" opacity="0.9"/>`;
    deco += [...Array(24)].map((_, i) => `<circle cx="${10 + i * 16.5}" cy="${40 + Math.sin(i * 0.8) * 8}" r="2.2" fill="${s.light}" opacity="0.85"/>`).join('');
    deco += `<path d="M0 40Q100 56 200 40T400 40" fill="none" stroke="${s.light}" stroke-opacity="0.4"/>`;
  } else {
    deco += `<circle cx="200" cy="80" r="70" fill="${s.accent}" opacity="0.12"/>`;
  }
  const floor = `<path d="M150 168L250 168L400 300L0 300Z" fill="url(#${uid}-floor)"/><path d="M150 168L250 168L400 300L0 300Z" fill="none" stroke="${s.accent}" stroke-opacity="0.35"/>`;
  const lights = [...Array(9)].map((_, i) => `<circle cx="${30 + i * 42.5}" cy="296" r="3.4" fill="${s.light}" opacity="0.8"/>`).join('');
  return `${defs}<rect width="400" height="300" fill="url(#${uid}-wall)"/>${deco}<rect x="0" y="168" width="400" height="132" fill="${s.floor[1]}" opacity="0.6"/>${floor}<rect width="400" height="300" fill="url(#${uid}-spot)"/>${lights}`;
}

export function stageColors(theme) {
  return STAGES[theme] || STAGES.house;
}

const JUDGE_COSTUME = {
  odette: [{ art: { g: 'top', neck: 'vee', sleeve: 'long', length: 'hip', fit: 'fitted' }, colors: [SWATCHES.magenta.rgb, SWATCHES.gold.rgb] }],
  jun: [{ art: { g: 'top', neck: 'round', sleeve: 'long', length: 'hip', fit: 'fitted' }, colors: [SWATCHES.teal.rgb] }, { art: { g: 'jacket', length: 'hip', lapel: 'notch', closure: 'one', sleeve: 'long' }, colors: [SWATCHES.white.rgb], layer: 9, slot: 'jacket' }],
  nana: [{ art: { g: 'top', neck: 'round', sleeve: 'wide', length: 'hip', fit: 'loose', texture: 'strips' }, colors: [SWATCHES.marigold.rgb, SWATCHES.indigo.rgb] }],
  marcus: [{ art: { g: 'top', neck: 'collar', sleeve: 'long', length: 'hip', fit: 'fitted' }, colors: [SWATCHES.white.rgb] }, { art: { g: 'jacket', length: 'hip', lapel: 'shawl', closure: 'one', sleeve: 'long', satin: true }, colors: [SWATCHES.black.rgb], layer: 9, slot: 'jacket' }, { art: { g: 'bowtie' }, colors: [SWATCHES.gold.rgb], layer: 7, slot: 'neck' }],
  ines: [{ art: { g: 'top', neck: 'round', sleeve: 'short', length: 'hip', fit: 'fitted' }, colors: [SWATCHES.coral.rgb] }, { art: { g: 'trousers', fit: 'straight', length: 'full' }, colors: [SWATCHES.charcoal.rgb], layer: 4, slot: 'bottom' }, { art: { g: 'shoes', style: 'loafer' }, colors: [SWATCHES.brown.rgb], layer: 3, slot: 'feet' }],
};

const JUDGE_AVATARS = {
  odette: { body: 4, skin: 6, hair: 'coils', volume: 1, hairColor: 'silver' },
  jun: { body: 1, skin: 2, hair: 'straight', volume: 0, hairColor: 'black', glasses: true },
  nana: { body: 3, skin: 9, hair: 'coils', volume: 0, hairColor: 'grey', covering: 'headwrap', coveringColor: 'marigold' },
  marcus: { body: 2, skin: 8, hair: 'shaved', volume: 0, hairColor: 'black' },
  ines: { body: 5, skin: 4, hair: 'waves', volume: 2, hairColor: 'dark-brown', wheelchair: true },
};

export function castPortrait(id, { uid = `cp-${id}`, full = false, size = 96 } = {}) {
  const avatar = { ...defaultAvatar(), ...JUDGE_AVATARS[id] };
  const f = renderFigure({ avatar, costume: JUDGE_COSTUME[id], uid, pose: full ? 'standing' : 'standing' });
  const name = [...JUDGES, HOST].find((j) => j.id === id).name;
  const top = f.rig.head.cy - 54;
  const vb = full ? '0 -40 240 520' : `40 ${top.toFixed(1)} 160 150`;
  const h = full ? Math.round(size * (520 / 240)) : Math.round(size * (150 / 160));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${size}" height="${h}" role="img" aria-label="${name}"><title>${name}</title>${f.svg}</svg>`;
}
