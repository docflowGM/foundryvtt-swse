/**
 * Per-scenario decision trace.
 *
 * TEST TOOLING ONLY. Every decision records the step, slot, the full legal candidate id list production offered, its
 * fingerprint, the chosen id, and the observed effect of the commit. A trace plus its scenario recipe is enough to
 * replay that one scenario (Directive v2 §4 seed contract).
 */

import { canonicalJson, fingerprint } from './prng.mjs';
import { normalizeCandidates } from './picker.mjs';

export const TRACE_SCHEMA = 'swse-playtest-trace-v1';

export function createTrace(scenario) {
  const decisions = [];
  const events = [];
  return {
    schema: TRACE_SCHEMA,
    scenarioId: scenario.scenarioId,
    seed: scenario.seed,
    decisions,
    events,
    /**
     * @param {object} d
     * @param {string} d.stepId
     * @param {string} d.slot           e.g. 'species', 'feat#2', 'skill#3', 'talent-tree#1'
     * @param {Array<{id: string, name?: string}>} d.candidates  legal pool as offered by production
     * @param {string|null} d.selectedId
     * @param {string} [d.dimension]
     * @param {string|null} [d.reason]
     */
    decide({ stepId, slot, candidates, selectedId, dimension = null, reason = null, extra = undefined }) {
      const pool = normalizeCandidates(candidates);
      const decision = {
        index: decisions.length,
        stepId,
        slot,
        dimension,
        candidateIds: pool.map((c) => c.id),
        poolHash: fingerprint(pool.map((c) => c.id)),
        selectedId,
        selectedName: pool.find((c) => c.id === selectedId)?.name ?? null,
        reason,
        effect: null,
        ...(extra ? { extra } : {})
      };
      decisions.push(decision);
      return decision;
    },
    /** Record whether the commit actually changed canonical state (observed-effect principle). */
    effect(decision, { changed, detail = null }) {
      decision.effect = { changed: !!changed, detail };
      return decision;
    },
    note(kind, data = {}) {
      events.push({ index: events.length, kind, ...data });
    },
    toJSON() {
      return { schema: TRACE_SCHEMA, scenarioId: scenario.scenarioId, seed: scenario.seed, decisions, events };
    }
  };
}

/**
 * Compare a replay's decisions with the recorded ones. The first decision whose candidate pool differs is reported as
 * drift: production data changed between commits, so the replay is BLOCKED rather than silently re-randomized.
 */
export function compareTraces(recorded, replayed) {
  const a = recorded?.decisions ?? [];
  const b = replayed?.decisions ?? [];
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    const x = a[i];
    const y = b[i];
    if (!x || !y) return { identical: false, drift: false, index: i, detail: 'decision count differs' };
    if (x.poolHash !== y.poolHash) return { identical: false, drift: true, index: i, slot: x.slot, detail: 'candidate pool changed' };
    if (x.selectedId !== y.selectedId) return { identical: false, drift: false, index: i, slot: x.slot, detail: 'selection differs with identical pool' };
  }
  return { identical: true, drift: false };
}

export function traceDigest(trace) {
  return fingerprint(JSON.parse(canonicalJson(trace.decisions ?? trace.toJSON().decisions)));
}
