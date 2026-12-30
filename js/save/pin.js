// Optional 4-digit PIN per profile. Stored only as a salted PBKDF2-SHA256 hash, never as plain digits.
// This is a casual gate on a shared device, not encryption: the save itself stays readable plain text,
// and a 4-digit PIN can be guessed by anyone who has the save file.
export const PIN_ITERATIONS = 120000;

const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

// Shared admission boundary for imported and stored PIN metadata. Decoding is total.
export function parsePinRecord(record) {
  try {
    if (!record || typeof record !== 'object' || Array.isArray(record)) return null;
    if (record.v !== 1 || record.alg !== 'PBKDF2-SHA256' || !Number.isSafeInteger(record.iter) || record.iter < 10000 || record.iter > 1000000) return null;
    if (typeof record.salt !== 'string' || record.salt.length !== 24 || typeof record.hash !== 'string' || record.hash.length !== 44) return null;
    const salt = unb64(record.salt), hash = unb64(record.hash);
    if (salt.length !== 16 || hash.length !== 32 || b64(salt) !== record.salt || b64(hash) !== record.hash) return null;
    return { salt, hash, iter: record.iter };
  } catch { return null; }
}

export function isPinFormat(pin) {
  return typeof pin === 'string' && /^\d{4}$/.test(pin);
}

async function derive(pin, salt, iter) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256);
}

export async function hashPin(pin) {
  if (!isPinFormat(pin)) throw new Error('PIN must be four digits');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = await derive(pin, salt, PIN_ITERATIONS);
  return { v: 1, alg: 'PBKDF2-SHA256', iter: PIN_ITERATIONS, salt: b64(salt), hash: b64(bits) };
}

export async function checkPin(pin, record) {
  if (record === null) return true;
  if (!isPinFormat(pin)) return false;
  const parsed = parsePinRecord(record);
  if (!parsed) return false;
  try {
    const bits = new Uint8Array(await derive(pin, parsed.salt, parsed.iter));
    if (bits.length !== parsed.hash.length) return false;
    let diff = 0;
    for (let i = 0; i < bits.length; i++) diff |= bits[i] ^ parsed.hash[i];
    return diff === 0;
  } catch { return false; }
}

// Backend-independent replacement policy: authenticate and retain the destination's PIN.
export async function authorizeReplacement(snapshot, destination, pin = null) {
  if (destination && destination.profileId !== snapshot.profileId) return { ok: false };
  if (destination && destination.pin !== null && !(await checkPin(pin, destination.pin))) return { ok: false };
  return { ok: true, profile: { ...snapshot, pin: destination ? destination.pin : snapshot.pin } };
}
