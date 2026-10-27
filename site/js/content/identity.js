// Avatar options (Pitch v2 section 6). These represent the player. They are never scoring inputs.

export const BODIES = Object.freeze([1, 2, 3, 4, 5]);
export const SKIN_TONES = Object.freeze([
  { id: 1, rgb: '#f6d9c4', shade: '#e2bba2' }, { id: 2, rgb: '#efc9a6', shade: '#d9aa84' },
  { id: 3, rgb: '#e0b089', shade: '#c79067' }, { id: 4, rgb: '#c98f62', shade: '#ad7246' },
  { id: 5, rgb: '#b57a4c', shade: '#975f35' }, { id: 6, rgb: '#9a6238', shade: '#7d4b27' },
  { id: 7, rgb: '#7e4c2b', shade: '#64391e' }, { id: 8, rgb: '#663b21', shade: '#4f2c17' },
  { id: 9, rgb: '#4f2d1a', shade: '#3b2112' }, { id: 10, rgb: '#3a2114', shade: '#2a170d' },
]);
export const HAIR_STYLES = Object.freeze(['coils', 'locs', 'braids', 'twists', 'waves', 'straight', 'shaved']);
export const HAIR_VOLUMES = Object.freeze([0, 1, 2]);
export const HAIR_VOLUME_NAMES = Object.freeze(['short', 'medium', 'large']);
export const HAIR_COLORS = Object.freeze({
  black: '#1c1714', 'dark-brown': '#3b2619', brown: '#6a4329', auburn: '#8a3b22', blonde: '#d8b26a', grey: '#9a9894', silver: '#cfd1d4', violet: '#6d3f9c', teal: '#1f7f7c',
});
export const COVERINGS = Object.freeze(['none', 'hijab', 'turban', 'headwrap']);
export const COVERING_COLORS = Object.freeze(['black', 'charcoal', 'ivory', 'teal', 'coral', 'marigold', 'royal', 'plum', 'emerald', 'rose', 'camel', 'midnight']);
export const PROSTHETICS = Object.freeze(['none', 'left', 'right']);
export const PRONOUNS = Object.freeze(['she', 'he', 'they']);
export const POSES = Object.freeze(['standing', 'walking', 'seated']);

export const PRONOUN_WORDS = Object.freeze({
  she: { they: 'she', them: 'her', their: 'her', They: 'She', Their: 'Her' },
  he: { they: 'he', them: 'him', their: 'his', They: 'He', Their: 'His' },
  they: { they: 'they', them: 'them', their: 'their', They: 'They', Their: 'Their' },
});

export function defaultAvatar() {
  return {
    body: 1, skin: 5, hair: 'coils', volume: 1, hairColor: 'black',
    covering: 'none', coveringColor: 'teal', glasses: false, hearingAids: false,
    prosthetic: 'none', wheelchair: false, pronouns: 'they', pose: 'standing',
  };
}

export function defaultSettings() {
  return {
    music: 6, sfx: 7, textSize: 'normal', reducedMotion: 'system', readAloud: false,
    timer: true, timerSeconds: 180, highContrast: false,
  };
}
