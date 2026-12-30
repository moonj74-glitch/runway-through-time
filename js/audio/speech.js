// Read-aloud with the device's own voices. Long text is spoken in chunks of about 160 characters,
// because some device voices stop long sentences partway.

export function chunks(text, max = 160) {
  const out = [];
  const sentences = String(text).replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]*\s*/g) || [];
  let cur = '';
  for (const s of sentences) {
    if ((cur + s).length <= max) { cur += s; continue; }
    if (cur) out.push(cur.trim());
    if (s.length <= max) { cur = s; continue; }
    const words = s.split(' ');
    cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length > max) { out.push(cur.trim()); cur = w; } else cur = `${cur} ${w}`;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

export function speechAvailable() {
  return typeof globalThis.speechSynthesis !== 'undefined' && typeof globalThis.SpeechSynthesisUtterance !== 'undefined';
}

export function speak(text) {
  if (!speechAvailable()) return false;
  try {
    speechSynthesis.cancel();
    for (const c of chunks(text)) speechSynthesis.speak(new SpeechSynthesisUtterance(c));
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking() {
  if (speechAvailable()) speechSynthesis.cancel();
}
