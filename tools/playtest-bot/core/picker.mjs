/**
 * Seeded, coverage-guided candidate picker.
 *
 * TEST TOOLING ONLY. The picker never decides legality: it only chooses among candidates a production authority has
 * already offered as legal. It cannot add, remove or reorder legality; coverage only changes the relative weights of
 * candidates that are already in the pool.
 *
 * Replay contract (Addendum 01 §5 + owner safeguard 1): a scenario's picks depend on (a) its own seed, (b) the candidate
 * pools it saw and (c) the coverage snapshot it started from. The snapshot is stored in the scenario, so any single
 * scenario can be re-derived without running the scenarios before it.
 */

import { fingerprint } from './prng.mjs';

/**
 * Normalize a candidate list: dedupe by id and sort by id so iteration order never depends on registry, compendium
 * or Map insertion order.
 * @param {Array<{id: string}>} candidates
 */
export function normalizeCandidates(candidates = []) {
  const byId = new Map();
  for (const candidate of candidates) {
    if (!candidate || candidate.id === undefined || candidate.id === null || candidate.id === '') continue;
    const id = String(candidate.id);
    if (!byId.has(id)) byId.set(id, { ...candidate, id });
  }
  return [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Fingerprint of a candidate pool (ids only), recorded with every decision and compared on replay. */
export function poolFingerprint(candidates = []) {
  return fingerprint(normalizeCandidates(candidates).map((c) => c.id));
}

/**
 * Coverage counters: dimension -> id -> count. Plain JSON so it can be snapshotted into a scenario.
 */
export function createCoverage(initial = {}) {
  const counts = JSON.parse(JSON.stringify(initial || {}));
  return {
    counts,
    get(dimension, id) { return counts[dimension]?.[id] ?? 0; },
    record(dimension, id) {
      counts[dimension] ??= {};
      counts[dimension][id] = (counts[dimension][id] ?? 0) + 1;
    },
    snapshot() { return JSON.parse(JSON.stringify(counts)); }
  };
}

/**
 * Pick one candidate.
 *
 * Weight of each candidate = 1 / (1 + timesAlreadyCovered). With an empty coverage state this is a uniform pick. The
 * draw consumes exactly one rng value.
 *
 * @param {object} args
 * @param {ReturnType<import('./prng.mjs').createRng>} args.rng
 * @param {Array<{id: string}>} args.candidates  legal candidates offered by production
 * @param {ReturnType<typeof createCoverage>} [args.coverage]
 * @param {string} [args.dimension]  coverage dimension, e.g. 'species', 'feat', 'talentTree'
 * @returns {{ selected: object|null, reason: string|null, poolSize: number, poolHash: string }}
 */
export function pickCandidate({ rng, candidates, coverage = null, dimension = null }) {
  const pool = normalizeCandidates(candidates);
  const poolHash = poolFingerprint(pool);
  if (pool.length === 0) return { selected: null, reason: 'NO_LEGAL_CANDIDATES', poolSize: 0, poolHash };

  const weights = pool.map((c) => (coverage && dimension ? 1 / (1 + coverage.get(dimension, c.id)) : 1));
  const total = weights.reduce((sum, w) => sum + w, 0);
  let target = rng.next() * total;
  let index = pool.length - 1;
  for (let i = 0; i < pool.length; i += 1) {
    target -= weights[i];
    if (target < 0) { index = i; break; }
  }
  const selected = pool[index];
  if (coverage && dimension) coverage.record(dimension, selected.id);
  return { selected, reason: null, poolSize: pool.length, poolHash };
}

/**
 * Pick `count` distinct candidates by repeated single picks without replacement. Each draw is recorded separately by
 * the caller when it needs a per-commit trace; this helper is for pure planning.
 */
export function pickDistinct({ rng, candidates, count, coverage = null, dimension = null }) {
  const remaining = normalizeCandidates(candidates);
  const picks = [];
  while (picks.length < count && remaining.length) {
    const { selected } = pickCandidate({ rng, candidates: remaining, coverage, dimension });
    picks.push(selected);
    remaining.splice(remaining.findIndex((c) => c.id === selected.id), 1);
  }
  return picks;
}
