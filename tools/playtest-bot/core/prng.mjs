/**
 * Deterministic, dependency-free PRNG and hashing for the SWSE Playtest Bot.
 *
 * TEST TOOLING ONLY. Nothing under scripts/ may import this module.
 *
 * - xmur3: string -> 32-bit seed stream (public-domain construction by bryc).
 * - sfc32: Small Fast Counter PRNG, four 32-bit words of state (public domain, Chris Doty-Humphrey).
 * - cyrb53: 53-bit string hash used for candidate-pool fingerprints (public domain, bryc).
 *
 * All three use only 32-bit integer arithmetic (Math.imul, >>> 0), so the same inputs produce the same outputs in
 * every conforming JavaScript engine: Node, Chromium (Foundry client) and Playwright's browser.
 * Math.random, Date and object iteration order are never consulted.
 */

export const PRNG_ID = 'sfc32+xmur3@1';
export const HASH_ID = 'cyrb53@1';

/** xmur3 string hash: returns a function that yields successive 32-bit unsigned seeds. */
export function xmur3(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function next() {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return h >>> 0;
  };
}

/** sfc32 generator over four 32-bit words. Returns floats in [0, 1). */
function sfc32(a, b, c, d) {
  return function next() {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    let t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    t = (t + d) | 0;
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}

/** cyrb53: deterministic 53-bit hash of a string, returned as a 14-char zero-padded hex string. */
export function cyrb53(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const n = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return n.toString(16).padStart(14, '0');
}

/**
 * Canonical JSON: object keys sorted recursively, so equal data always serializes identically regardless of insertion
 * order. Used for fingerprints and replay comparison.
 */
export function canonicalJson(value) {
  return JSON.stringify(sortKeysDeep(value));
}

function sortKeysDeep(value) {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value).sort()) {
      if (value[key] !== undefined) out[key] = sortKeysDeep(value[key]);
    }
    return out;
  }
  return value;
}

/** Stable fingerprint of any JSON-compatible value. */
export function fingerprint(value) {
  return `${HASH_ID}:${cyrb53(canonicalJson(value))}`;
}

/**
 * Derive a reproducible seed string from ordered parts, e.g. deriveSeed(runSeed, 'A-017') or
 * deriveSeed(runSeed, 'A-017', 'L4', 3). The result depends only on the parts, never on what ran before.
 */
export function deriveSeed(...parts) {
  const key = parts.map((part) => String(part)).join(':');
  const next = xmur3(key);
  return [next(), next()].map((n) => n.toString(16).padStart(8, '0')).join('');
}

/**
 * Create a seeded random stream. Every draw is counted so a trace can record exactly how far the stream advanced.
 * @param {string} seed
 */
export function createRng(seed) {
  const next = xmur3(`rng:${seed}`);
  const raw = sfc32(next(), next(), next(), next());
  for (let i = 0; i < 12; i += 1) raw(); // discard warm-up outputs (standard practice for sfc32)
  const rng = {
    seed: String(seed),
    draws: 0,
    /** Float in [0, 1). */
    next() { rng.draws += 1; return raw(); },
    /** Integer in [0, n). */
    int(n) {
      if (!Number.isInteger(n) || n <= 0) throw new RangeError(`rng.int requires a positive integer, got ${n}`);
      return Math.floor(rng.next() * n);
    },
    /** Integer in [min, max], inclusive. */
    between(min, max) { return min + rng.int(max - min + 1); }
  };
  return rng;
}
