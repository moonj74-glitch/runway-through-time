// Runway stages for each theme, and portraits of the cast. Original art drawn in code.
import { renderFigure } from './render.js';
import { JUDGES, HOST } from '../content/cast.js';
import { defaultAvatar } from '../content/identity.js';
import { SWATCHES } from '../content/swatches.js';

const STAGES = {
  harlem: { wall: ['#2a1630', '#140b18'], floor: ['#6b4a2e', '#3b2716'], runway: ['#8a5f3a', '#4a2f1b'], accent: '#d8b24a', accent2: '#a3283a', light: '#ffe7a8', crowd: '#120a14' },
  newyork: { wall: ['#1d2a52', '#0b1028'], floor: ['#1a1f38', '#0c1022'], runway: ['#a3263a', '#5c1020'], accent: '#e8e0c8', accent2: '#c9a23a', light: '#fff4d6', crowd: '#080b18' },
  lagos: { wall: ['#43231a', '#1e0f0c'], floor: ['#3a2a20', '#1d140f'], runway: ['#e9dcc4', '#a8977c'], accent: '#e8664f', accent2: '#eda634', light: '#fff1c4', crowd: '#160d09' },
  disco: { wall: ['#1d0f33', '#08040f'], floor: ['#140a24', '#05020a'], runway: ['#2b1846', '#120822'], accent: '#ff5fb8', accent2: '#4fd6ff', light: '#fff0ff', crowd: '#07030d' },
  house: { wall: ['#2b2340', '#16122a'], floor: ['#3a3050', '#1e1830'], runway: ['#6a5a86', '#2e2640'], accent: '#e8b4c8', accent2: '#7fd0c4', light: '#ffeedd', crowd: '#0e0b18' },
};

const f1 = (n) => n.toFixed(1);

function curtains(s, uid) {
  let out = `<linearGradient id="${uid}-cur" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${s.accent2}"/><stop offset="0.5" stop-color="#5c0f1c"/><stop offset="1" stop-color="${s.accent2}"/></linearGradient>`;
  out = `<defs>${out}</defs>`;
  for (const side of [0, 1]) {
    const x0 = side ? 352 : 0;
    for (let i = 0; i < 4; i++) {
      const x = x0 + i * 12;
      out += `<path d="M${x} 0H${x + 12}V${190 - (side ? 3 - i : i) * 8}Q${x + 6} ${200 - (side ? 3 - i : i) * 8} ${x} ${190 - (side ? 3 - i : i) * 8}Z" fill="url(#${uid}-cur)"/>`;
    }
  }
  let val = '';
  for (let i = 0; i < 10; i++) val += `<path d="M${i * 40} 0H${i * 40 + 40}V14Q${i * 40 + 20} 30 ${i * 40} 14Z" fill="${s.accent2}" stroke="#5c0f1c" stroke-width="1"/>`;
  return out + val + `<path d="M0 14H400" stroke="${s.accent}" stroke-width="2" opacity="0.8"/>`;
}

function spotlights(s, uid) {
  return `<defs><linearGradient id="${uid}-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.light}" stop-opacity="0.32"/><stop offset="1" stop-color="${s.light}" stop-opacity="0"/></linearGradient></defs>
  <path d="M60 0L90 0L215 280L150 280Z" fill="url(#${uid}-beam)" class="beam beam-a"/>
  <path d="M310 0L340 0L250 280L185 280Z" fill="url(#${uid}-beam)" class="beam beam-b"/>`;
}

function runway(s, uid) {
  const edge = [...Array(9)].map((_, i) => {
    const t = i / 8;
    const yl = 158 + t * 142;
    const xl = 172 - t * 118;
    const xr = 228 + t * 118;
    return `<circle cx="${f1(xl)}" cy="${f1(yl)}" r="${f1(1.4 + t * 2)}" fill="${s.light}" opacity="0.85"/><circle cx="${f1(xr)}" cy="${f1(yl)}" r="${f1(1.4 + t * 2)}" fill="${s.light}" opacity="0.85"/>`;
  }).join('');
  return `<defs><linearGradient id="${uid}-rw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.runway[1]}"/><stop offset="1" stop-color="${s.runway[0]}"/></linearGradient>
  <linearGradient id="${uid}-gloss" x1="0" y1="0" x2="1" y2="0"><stop offset="0.35" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.12"/><stop offset="0.65" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
  <path d="M172 158L228 158L346 300L54 300Z" fill="url(#${uid}-rw)"/><path d="M172 158L228 158L346 300L54 300Z" fill="url(#${uid}-gloss)"/>
  <path d="M172 158L54 300M228 158L346 300" stroke="${s.accent}" stroke-width="1.6" opacity="0.7"/>${edge}`;
}

// The stage behind the models, for a 400 x 300 viewBox.
export function stageContent(theme, uid = 'st') {
  const s = STAGES[theme] || STAGES.house;
  const defs = `<defs>
    <linearGradient id="${uid}-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.wall[0]}"/><stop offset="1" stop-color="${s.wall[1]}"/></linearGradient>
    <linearGradient id="${uid}-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.floor[0]}"/><stop offset="1" stop-color="${s.floor[1]}"/></linearGradient>
    <radialGradient id="${uid}-spot" cx="0.5" cy="0.45" r="0.55"><stop offset="0" stop-color="${s.light}" stop-opacity="0.28"/><stop offset="1" stop-color="${s.light}" stop-opacity="0"/></radialGradient>
  </defs>`;
  let back = '';
  if (theme === 'harlem') {
    // art deco sunburst and stepped proscenium, marquee bulbs, red curtains
    for (let i = 0; i < 17; i++) {
      const a = Math.PI + (Math.PI * i) / 16;
      back += `<path d="M200 158L${f1(200 + Math.cos(a) * 260)} ${f1(158 + Math.sin(a) * 260)}" stroke="${s.accent}" stroke-opacity="${i % 2 ? 0.12 : 0.24}" stroke-width="${i % 2 ? 2 : 5}"/>`;
    }
    for (const r of [96, 78, 60]) back += `<path d="M${200 - r} 158a${r} ${r} 0 0 1 ${2 * r} 0" fill="none" stroke="${s.accent}" stroke-width="${r === 96 ? 5 : 2}" stroke-opacity="0.75"/>`;
    for (let i = 0; i <= 16; i++) { const a = Math.PI + (Math.PI * i) / 16; back += `<circle cx="${f1(200 + Math.cos(a) * 104)}" cy="${f1(158 + Math.sin(a) * 104)}" r="2.6" fill="${s.light}" class="bulb"/>`; }
    for (const x of [64, 336]) back += `<path d="M${x - 14} 160V60l14-14 14 14V160Z" fill="none" stroke="${s.accent}" stroke-width="2.4" opacity="0.7"/><path d="M${x - 7} 160V72l7-8 7 8V160" fill="none" stroke="${s.accent}" stroke-width="1.4" opacity="0.6"/>`;
    back += curtains(s, uid);
  } else if (theme === 'newyork') {
    // ballroom: arched windows, columns, chandelier
    for (const x of [82, 152, 248, 318]) back += `<path d="M${x - 22} 150V60a22 22 0 0 1 44 0V150Z" fill="#2c4a86" opacity="0.55"/><path d="M${x} 38V150M${x - 22} 92H${x + 22}" stroke="${s.accent}" stroke-opacity="0.35"/><path d="M${x - 22} 150V60a22 22 0 0 1 44 0V150" fill="none" stroke="${s.accent2}" stroke-width="2"/>`;
    for (const x of [30, 117, 200, 283, 370]) back += `<rect x="${x - 8}" y="24" width="16" height="136" fill="${s.accent}" opacity="0.18"/><path d="M${x - 4} 26V158M${x} 26V158M${x + 4} 26V158" stroke="${s.accent}" stroke-opacity="0.18"/><rect x="${x - 11}" y="18" width="22" height="8" fill="${s.accent2}" opacity="0.6"/>`;
    back += `<path d="M0 18H400" stroke="${s.accent2}" stroke-width="3"/>`;
    let ch = `<path d="M200 0V22" stroke="${s.accent2}" stroke-width="1.5"/>`;
    for (const [ry, n, w] of [[28, 7, 30], [38, 11, 46], [48, 15, 62]]) {
      ch += `<ellipse cx="200" cy="${ry}" rx="${w / 2}" ry="3" fill="none" stroke="${s.accent2}" stroke-width="1.6"/>`;
      for (let i = 0; i < n; i++) { const x = 200 - w / 2 + (w * i) / (n - 1); ch += `<path d="M${f1(x)} ${ry + 1}l-1.6 5h3.2z" fill="${s.light}" opacity="0.9"/><circle cx="${f1(x)}" cy="${ry}" r="1.6" fill="${s.light}" class="bulb"/>`; }
    }
    back += `<g>${ch}</g>`;
  } else if (theme === 'lagos') {
    // event hall: draped canopy, string lights, decorated tables
    for (let layer = 0; layer < 3; layer++) {
      for (let i = 0; i < 8; i++) {
        const x = i * 50 - layer * 25;
        back += `<path d="M${x} ${layer * 8}q25 ${34 - layer * 6} 50 0" fill="${(i + layer) % 2 ? s.accent : s.accent2}" opacity="${0.95 - layer * 0.2}"/>`;
      }
    }
    for (let k = 0; k < 2; k++) back += `<path d="M0 ${52 + k * 22}Q100 ${70 + k * 22} 200 ${52 + k * 22}T400 ${52 + k * 22}" fill="none" stroke="${s.light}" stroke-opacity="0.35"/>` + [...Array(24)].map((_, i) => `<circle cx="${f1(8 + i * 16.7)}" cy="${f1(52 + k * 22 + Math.sin(i * 0.78) * 9)}" r="2.1" fill="${s.light}" class="bulb"/>`).join('');
    back += `<rect x="120" y="96" width="160" height="62" rx="6" fill="${s.accent2}" opacity="0.18"/>`;
    for (let i = 0; i < 8; i++) back += `<path d="M${130 + i * 19} 104l8 10-8 10-8-10z" fill="none" stroke="${s.accent}" stroke-opacity="0.6"/>`;
    for (const x of [44, 356]) back += `<ellipse cx="${x}" cy="168" rx="34" ry="8" fill="#f6efe2" opacity="0.9"/><path d="M${x - 34} 168V184h68V168" fill="#f6efe2" opacity="0.8"/><circle cx="${x}" cy="156" r="9" fill="${s.accent}"/><circle cx="${x - 6}" cy="152" r="5" fill="${s.accent2}"/>`;
  } else if (theme === 'disco') {
    // mirror ball, light beams, a lit floor
    let ball = '<circle cx="200" cy="44" r="22" fill="#cfd3dc"/>';
    for (let i = -3; i <= 3; i++) ball += `<path d="M${178} ${44 + i * 6}H222" stroke="#8d93a3" stroke-width="0.8"/><path d="M${200 + i * 6} 22V66" stroke="#8d93a3" stroke-width="0.8"/>`;
    ball += '<circle cx="193" cy="37" r="6" fill="#fff" opacity="0.7"/><path d="M200 0V22" stroke="#bbb"/>';
    for (let i = 0; i < 10; i++) back += `<path d="M200 44L${f1(200 + Math.cos(i * 0.63) * 320)} ${f1(44 + Math.sin(i * 0.63) * 320)}" stroke="${i % 2 ? s.accent : s.accent2}" stroke-opacity="0.18" stroke-width="7" class="beam"/>`;
    back += ball;
  } else {
    back += `<circle cx="200" cy="90" r="80" fill="${s.accent}" opacity="0.1"/><text x="200" y="64" text-anchor="middle" font-family="Georgia, serif" font-size="22" letter-spacing="6" fill="${s.accent}" opacity="0.85">HOUSE OF TIME</text><path d="M120 74H280" stroke="${s.accent2}" stroke-width="1.5" opacity="0.8"/>`;
  }
  const floor = `<rect x="0" y="158" width="400" height="142" fill="url(#${uid}-floor)"/>`;
  return `${defs}<rect width="400" height="300" fill="url(#${uid}-wall)"/>${back}${floor}${runway(s, uid)}<rect width="400" height="300" fill="url(#${uid}-spot)"/>${spotlights(s, uid)}`;
}

// The audience in front of the stage edges (drawn over the models' feet only at the sides).
export function audienceContent(theme, uid = 'au') {
  const s = STAGES[theme] || STAGES.house;
  let out = '';
  const person = (x, y, sc, k) => {
    const hair = k % 3 === 0 ? `<ellipse cx="${f1(x)}" cy="${f1(y - 13 * sc)}" rx="${f1(9 * sc)}" ry="${f1(8 * sc)}" fill="${s.crowd}"/>` : '';
    return `${hair}<circle cx="${f1(x)}" cy="${f1(y - 10 * sc)}" r="${f1(7 * sc)}" fill="${s.crowd}"/><path d="M${f1(x - 16 * sc)} ${f1(y + 14 * sc)}Q${f1(x - 15 * sc)} ${f1(y - 1 * sc)} ${f1(x)} ${f1(y - 2 * sc)}Q${f1(x + 15 * sc)} ${f1(y - 1 * sc)} ${f1(x + 16 * sc)} ${f1(y + 14 * sc)}Z" fill="${s.crowd}"/>`;
  };
  let k = 0;
  for (const [x0, x1, y, sc] of [[-10, 120, 272, 1.15], [282, 410, 272, 1.15], [-4, 92, 292, 1.35], [312, 410, 292, 1.35]]) {
    for (let x = x0; x <= x1; x += 28 * sc) out += person(x + ((k * 7) % 9), y + ((k * 5) % 4), sc, k++);
  }
  const flashes = [[40, 240], [356, 236], [92, 258], [300, 262], [16, 268]].map(([x, y], i) => `<path d="M${x} ${y - 7}L${x + 1.6} ${y - 1.6}L${x + 7} ${y}L${x + 1.6} ${y + 1.6}L${x} ${y + 7}L${x - 1.6} ${y + 1.6}L${x - 7} ${y}L${x - 1.6} ${y - 1.6}Z" fill="#fff" class="flash f${i}"/>`).join('');
  return `<g opacity="0.96">${out}</g>${flashes}`;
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
