// Deterministic hashing and random numbers. Integers only.

const enc = new TextEncoder();

// FNV-1a 32-bit over the UTF-8 bytes of a string. Returns an unsigned 32-bit integer.
export function fnv1a32(str) {
  let h = 0x811c9dc5;
  const bytes = enc.encode(String(str));
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// mulberry32 stream. next() returns the raw unsigned 32-bit value, before any division by 2^32.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return (t ^ (t >>> 14)) >>> 0;
    },
  };
}

// Unbiased integer in [0, n) from a mulberry32 stream, by rejection.
export function randInt(stream, n) {
  if (!Number.isInteger(n) || n <= 0) throw new Error('randInt needs a positive integer');
  const limit = Math.floor(4294967296 / n) * n;
  for (;;) {
    const u = stream.next();
    if (u < limit) return u % n;
  }
}

export function hex32(n) {
  return (n >>> 0).toString(16).padStart(8, '0');
}
