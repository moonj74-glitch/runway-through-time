// Original music, synthesized live with Web Audio: one beat per theme plus a calm House loop.
// Audio starts or resumes only inside a tap or key press (iPhone rule), and an "interrupted" context is resumed.

let ctx = null;
let master = null;
let musicGain = null;
let sfxGain = null;
let timer = null;
let current = null;
let nextTime = 0;
let step = 0;
let volumes = { music: 6, sfx: 7 };

const A4 = 440;
const hz = (midi) => A4 * 2 ** ((midi - 69) / 12);

export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      sfxGain = ctx.createGain();
      musicGain.connect(master);
      sfxGain.connect(master);
      applyVolumes();
    }
    // always ask: a suspend started by going to the background may still be pending while state reads 'running'
    if (ctx.state !== 'closed') ctx.resume().catch(() => {});
    return true;
  } catch {
    return false;
  }
}

export function setVolumes(v) {
  volumes = { ...volumes, ...v };
  applyVolumes();
}

function applyVolumes() {
  if (!ctx) return;
  const curve = (n) => (n <= 0 ? 0 : (n / 10) ** 1.6);
  musicGain.gain.setTargetAtTime(curve(volumes.music) * 0.55, ctx.currentTime, 0.05);
  sfxGain.gain.setTargetAtTime(curve(volumes.sfx), ctx.currentTime, 0.05);
}

function env(g, t, a, d, peak) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function tone(t, freq, { type = 'sine', a = 0.005, d = 0.25, peak = 0.2, dest = musicGain, filter = null } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  let node = o;
  if (filter) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filter;
    o.connect(f);
    node = f;
  }
  node.connect(g);
  g.connect(dest);
  env(g, t, a, d, peak);
  o.start(t);
  o.stop(t + a + d + 0.05);
}

let noiseBuf = null;
function noise(t, { d = 0.08, peak = 0.12, hp = 4000, lp = 12000, dest = musicGain } = {}) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    let seed = 12345;
    for (let i = 0; i < ch.length; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; ch[i] = (seed / 0x7fffffff) * 2 - 1; }
  }
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f1 = ctx.createBiquadFilter();
  f1.type = 'highpass';
  f1.frequency.value = hp;
  const f2 = ctx.createBiquadFilter();
  f2.type = 'lowpass';
  f2.frequency.value = lp;
  const g = ctx.createGain();
  s.connect(f1); f1.connect(f2); f2.connect(g); g.connect(dest);
  env(g, t, 0.002, d, peak);
  s.start(t);
  s.stop(t + d + 0.05);
}

function kick(t, peak = 0.5) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.setValueAtTime(120, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
  o.connect(g); g.connect(musicGain);
  env(g, t, 0.003, 0.22, peak);
  o.start(t); o.stop(t + 0.3);
}

// Each theme: bpm, steps per bar (16ths) and a function that schedules one step.
const THEMES = {
  // Harlem: a swung walking bass, brushes and comping chords. I - vi - ii - V in C.
  harlem: {
    bpm: 132, steps: 16, swing: 0.18,
    play(t, s, bar) {
      const prog = [[48, [64, 67, 69, 72]], [45, [61, 64, 67, 69]], [50, [65, 69, 72, 74]], [43, [65, 67, 71, 74]]];
      const [root, chord] = prog[bar % 4];
      if (s % 4 === 0) {
        const walk = [0, 4, 7, 9][s / 4];
        tone(t, hz(root + walk - 12), { type: 'triangle', d: 0.32, peak: 0.28, filter: 900 });
      }
      if (s % 4 === 0) noise(t, { d: 0.12, peak: 0.05, hp: 2500, lp: 9000 });
      if (s % 8 === 6) noise(t, { d: 0.05, peak: 0.07, hp: 5000 });
      if (s === 4 || s === 12) chord.forEach((n) => tone(t, hz(n), { type: 'triangle', d: 0.2, peak: 0.045, filter: 2400 }));
      if (bar % 2 === 1 && (s === 2 || s === 10)) tone(t, hz(chord[3] + 12), { type: 'sine', d: 0.18, peak: 0.05 });
    },
  },
  // New York: a cool cocktail groove with claves and muted chords. ii - V - I - vi in F.
  newyork: {
    bpm: 112, steps: 16, swing: 0,
    play(t, s, bar) {
      const prog = [[43, [58, 62, 65, 69]], [48, [58, 64, 67, 70]], [41, [57, 60, 64, 65]], [50, [57, 62, 65, 69]]];
      const [root, chord] = prog[bar % 4];
      if (s === 0 || s === 6 || s === 8 || s === 14) tone(t, hz(root - 12 + (s === 14 ? 7 : 0)), { type: 'sine', d: 0.28, peak: 0.3, filter: 700 });
      if ([0, 3, 6, 10, 12].includes(s)) tone(t, 2200, { type: 'square', d: 0.03, peak: 0.03, filter: 3500 });
      if (s % 2 === 1) noise(t, { d: 0.03, peak: 0.025, hp: 7000 });
      if (s === 4 || s === 11) chord.forEach((n) => tone(t, hz(n), { type: 'sine', d: 0.22, peak: 0.04 }));
    },
  },
  // Lagos: a bright highlife-afro groove: bell timeline, shaker, kick, syncopated bass, plucked guitar arpeggios.
  lagos: {
    bpm: 108, steps: 16, swing: 0,
    play(t, s, bar) {
      const prog = [[45, [69, 72, 76]], [41, [69, 72, 77]], [48, [67, 72, 76]], [43, [67, 71, 74]]];
      const [root, chord] = prog[bar % 4];
      if (s === 0 || s === 8 || s === 11) kick(t, s === 11 ? 0.32 : 0.5);
      noise(t, { d: 0.025, peak: s % 4 === 2 ? 0.05 : 0.025, hp: 6500 });
      if ([0, 2, 4, 7, 9, 11, 14].includes(s)) tone(t, 1567, { type: 'triangle', d: 0.06, peak: 0.035 });
      if ([0, 3, 6, 10, 13].includes(s)) tone(t, hz(root - 12 + (s === 6 ? 7 : s === 13 ? 5 : 0)), { type: 'triangle', d: 0.18, peak: 0.3, filter: 800 });
      if (s % 2 === 0) tone(t, hz(chord[(s / 2) % chord.length] + (s >= 8 ? 12 : 0)), { type: 'square', d: 0.12, peak: 0.028, filter: 2600 });
    },
  },
  // The House: a slow, warm pad.
  house: {
    bpm: 76, steps: 16, swing: 0,
    play(t, s, bar) {
      const chords = [[57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67], [52, 55, 59, 64]];
      if (s === 0) chords[bar % 4].forEach((n) => tone(t, hz(n), { type: 'sine', a: 0.4, d: 2.6, peak: 0.035 }));
      if (s % 4 === 2) tone(t, hz(chords[bar % 4][(s / 2) % 4] + 12), { type: 'triangle', d: 0.5, peak: 0.02 });
    },
  },
};

export function playTheme(name) {
  if (!ctx || !THEMES[name]) return;
  if (current === name && timer) return;
  stopMusic();
  current = name;
  step = 0;
  nextTime = ctx.currentTime + 0.08;
  const th = THEMES[name];
  timer = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    const stepDur = 60 / th.bpm / 4;
    while (nextTime < ctx.currentTime + 0.12) {
      const s = step % th.steps;
      const bar = Math.floor(step / th.steps);
      // the off-beat eighths are the ones a swung theme plays late
      const swingOffset = th.swing && s % 4 === 2 ? stepDur * 2 * th.swing : 0;
      th.play(nextTime + swingOffset, s, bar);
      nextTime += stepDur;
      step++;
    }
  }, 30);
}

export function stopMusic() {
  if (timer) clearInterval(timer);
  timer = null;
  current = null;
}

export function applause(seconds = 2.2) {
  if (!ctx) return;
  const t0 = ctx.currentTime + 0.02;
  for (let i = 0; i < seconds * 38; i++) {
    const t = t0 + Math.random() * seconds;
    noise(t, { d: 0.03 + Math.random() * 0.03, peak: 0.05 + Math.random() * 0.05, hp: 900 + Math.random() * 1500, lp: 7000, dest: sfxGain });
  }
}

export function chime() {
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  [76, 81, 88].forEach((n, i) => tone(t + i * 0.09, hz(n), { type: 'sine', d: 0.5, peak: 0.08, dest: sfxGain }));
}

// Small interface sounds.
export function tick(on = true) {
  if (!ctx) return;
  const t = ctx.currentTime + 0.005;
  tone(t, on ? 880 : 660, { type: 'triangle', d: 0.06, peak: 0.05, dest: sfxGain });
  if (on) tone(t + 0.04, 1320, { type: 'sine', d: 0.05, peak: 0.025, dest: sfxGain });
}

export function swish() {
  if (!ctx) return;
  noise(ctx.currentTime + 0.005, { d: 0.14, peak: 0.05, hp: 1800, lp: 6000, dest: sfxGain });
}

export function fanfare() {
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  [72, 76, 79, 84].forEach((n, i) => tone(t + i * 0.11, hz(n), { type: 'triangle', d: 0.35, peak: 0.07, dest: sfxGain }));
}

export function audioState() {
  return ctx ? ctx.state : 'none';
}

document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend().catch(() => {});
});
