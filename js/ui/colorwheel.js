// Jun's color wheel: where the look's colors sit on the wheel, and what relationship they make.
// It shows colors and their relationship, never a score.
import { resolveLook, colorComponents, clusterComponents, directScheme } from '../core/scorer.js';
import { CONTENT, SWATCHES } from '../content/index.js';

const NAMES = {
  mono: 'One color family (monochrome)',
  palette: 'Inside the event cloth\'s palette',
  analogous: 'Neighbors on the wheel (analogous)',
  complementary: 'Opposites on the wheel (complementary)',
  split: 'One hue plus the two beside its opposite (split complementary)',
  triadic: 'Three evenly spaced hues (triadic)',
};

export function wheelInfo(look, palette = null) {
  const res = resolveLook(look, CONTENT);
  if (!res.ok || !res.rows.length) return { clusters: [], neutrals: [], label: 'Put something on to see its colors.' };
  const comps = colorComponents(res.rows, CONTENT);
  const chrom = comps.filter((c) => c.hue !== null).reduce((s, c) => s + c.w, 0);
  const neutrals = [...new Set(comps.filter((c) => c.hue === null).map((c) => c.swatch))];
  if (!chrom) return { clusters: [], neutrals, label: neutrals.length ? 'All neutrals: contrast between light and dark does the work.' : '' };
  const clusters = clusterComponents(comps).map((k) => ({ seed: k.seed, w: k.w, dominant: 100 * k.w >= 10 * chrom, swatches: [...k.swatches] }));
  const dom = clusters.filter((k) => k.dominant).map((k) => k.seed);
  const s = directScheme(dom, palette);
  const label = s ? NAMES[s] : dom.length ? 'These hues don\'t make a scheme yet. Try opposites or neighbors.' : 'Lots of small colors and none leads.';
  return { clusters, neutrals, label, scheme: s };
}

export function colorWheelSvg(info, size = 132) {
  const r0 = 40;
  const r1 = 54;
  let ring = '';
  for (let i = 0; i < 36; i++) {
    const a0 = ((i * 10 - 90) * Math.PI) / 180;
    const a1 = (((i + 1) * 10 - 90) * Math.PI) / 180;
    const p = (r, a) => `${(60 + r * Math.cos(a)).toFixed(2)} ${(60 + r * Math.sin(a)).toFixed(2)}`;
    ring += `<path d="M${p(r0, a0)}L${p(r1, a0)}A${r1} ${r1} 0 0 1 ${p(r1, a1)}L${p(r0, a1)}A${r0} ${r0} 0 0 0 ${p(r0, a0)}Z" fill="hsl(${i * 10 + 5} 70% 55%)"/>`;
  }
  const total = info.clusters.reduce((s, k) => s + k.w, 0) || 1;
  let dots = '';
  const dom = info.clusters.filter((k) => k.dominant);
  if (dom.length > 1) {
    const pts = dom.map((k) => { const a = ((k.seed - 90) * Math.PI) / 180; return `${(60 + 47 * Math.cos(a)).toFixed(1)},${(60 + 47 * Math.sin(a)).toFixed(1)}`; });
    dots += `<polygon points="${pts.join(' ')}" fill="rgba(255,255,255,0.35)" stroke="#23182b" stroke-width="1.4" stroke-dasharray="3 2"/>`;
  }
  for (const k of info.clusters) {
    const a = ((k.seed - 90) * Math.PI) / 180;
    const rr = 4 + 7 * Math.sqrt(k.w / total);
    const sw = SWATCHES[k.swatches[0]];
    dots += `<circle cx="${(60 + 47 * Math.cos(a)).toFixed(1)}" cy="${(60 + 47 * Math.sin(a)).toFixed(1)}" r="${rr.toFixed(1)}" fill="${sw.rgb}" stroke="${k.dominant ? '#23182b' : '#ffffff'}" stroke-width="${k.dominant ? 2 : 1.2}"/>`;
  }
  const neutral = info.neutrals.slice(0, 5).map((id, i) => `<circle cx="${(60 + (i - (Math.min(5, info.neutrals.length) - 1) / 2) * 11).toFixed(1)}" cy="60" r="4.6" fill="${SWATCHES[id].rgb}" stroke="#8a7d90" stroke-width="0.8"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="Color wheel. ${info.label}">${ring}<circle cx="60" cy="60" r="${r0 - 1}" fill="#fbf7f1"/>${neutral}${dots}</svg>`;
}
