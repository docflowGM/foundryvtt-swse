/**
 * Deterministic scenario catalog: the fixed acceptance slots for a run.
 *
 * TEST TOOLING ONLY. The catalog depends only on (runSeed, count). It fixes the denominators before anything runs, so
 * a failure can never be replaced by regenerating seeds (Directive v2 §4, §5A; owner safeguard 3).
 *
 * For count = 50 it yields exactly:
 *   chargen        50 slots  (10 per heroic starting class)
 *   levelup-base  200 slots  (every chargen actor, L1->2, 2->3, 3->4, 4->5); 30 same-class actors, 20 multiclass (O-9)
 *   levelup-deep   75 slots  (10 actors L5->10 = 50, 5 of those L10->15 = 25)
 *
 * Other supported counts (5, 10, 100) scale the same rules proportionally. Only legality-free intent is planned here:
 * class assignment, track (same-class or multiclass) and the level at which a multiclass is attempted. Which class
 * is taken, and every other pick, comes from production's legal candidate pools at run time.
 */

import { createRng, deriveSeed, fingerprint } from './prng.mjs';
import { SCENARIO_SCHEMA, STARTING_CLASSES, STATUS, SUITE, SUPPORTED_COUNTS } from './scenario.mjs';

export const CATALOG_SCHEMA = 'swse-playtest-catalog-v1';
export const MULTICLASS_SHARE = 0.4; // O-9: 20 of 50
export const BASE_LEVELS = Object.freeze([[1, 2], [2, 3], [3, 4], [4, 5]]);

const pad = (n) => String(n).padStart(3, '0');

/** Seeded Fisher-Yates shuffle of a copy. */
function shuffled(items, rng) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = rng.int(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Choose `quota` ids spread across classes as evenly as possible: shuffle within each class, then take round-robin
 * across classes starting at a seeded offset.
 */
function stratifiedPick(chargen, quota, rng) {
  const byClass = STARTING_CLASSES.map((cls) => shuffled(chargen.filter((s) => s.intent.startingClass === cls).map((s) => s.scenarioId), rng));
  const start = rng.int(STARTING_CLASSES.length);
  const picked = [];
  for (let round = 0; picked.length < quota; round += 1) {
    let progressed = false;
    for (let k = 0; k < STARTING_CLASSES.length && picked.length < quota; k += 1) {
      const list = byClass[(start + k) % STARTING_CLASSES.length];
      if (round < list.length) { picked.push(list[round]); progressed = true; }
    }
    if (!progressed) break;
  }
  return picked.sort();
}

function chargenSlots(runSeed, count) {
  const slots = [];
  for (let i = 0; i < count; i += 1) {
    const scenarioId = `A-${pad(i + 1)}`;
    slots.push({
      schema: SCENARIO_SCHEMA,
      scenarioId,
      suite: SUITE.CHARGEN,
      runSeed,
      seed: deriveSeed(runSeed, scenarioId),
      intent: { startingClass: STARTING_CLASSES[i % STARTING_CLASSES.length], level: 1, subtype: 'actor' }
    });
  }
  return slots;
}

/**
 * Build the catalog.
 * @param {{ runSeed: string|number, count: number }} config
 */
export function buildCatalog({ runSeed, count }) {
  if (!SUPPORTED_COUNTS.includes(count)) throw new RangeError(`count must be one of ${SUPPORTED_COUNTS.join(', ')}, got ${count}`);
  const seed = String(runSeed);
  const rng = createRng(deriveSeed(seed, 'catalog'));

  const chargen = chargenSlots(seed, count);

  // Mode B track assignment (O-9).
  const multiclassQuota = Math.round(count * MULTICLASS_SHARE);
  const multiclassIds = new Set(stratifiedPick(chargen, multiclassQuota, rng));
  const tracks = new Map(chargen.map((s) => {
    const multiclass = multiclassIds.has(s.scenarioId);
    return [s.scenarioId, {
      track: multiclass ? 'multiclass' : 'same-class',
      // The level whose class step takes a different class. Planned now so replay does not depend on run order.
      multiclassAtLevel: multiclass ? 2 + rng.int(4) : null
    }];
  }));

  const base = [];
  let b = 0;
  for (const actor of chargen) {
    const t = tracks.get(actor.scenarioId);
    for (const [fromLevel, toLevel] of BASE_LEVELS) {
      b += 1;
      const scenarioId = `B-${pad(b)}`;
      base.push({
        schema: SCENARIO_SCHEMA,
        scenarioId,
        suite: SUITE.LEVELUP_BASE,
        runSeed: seed,
        seed: deriveSeed(seed, actor.scenarioId, `L${toLevel}`),
        intent: {
          sourceScenarioId: actor.scenarioId,
          startingClass: actor.intent.startingClass,
          fromLevel,
          toLevel,
          track: t.track,
          takeNewClassThisLevel: t.track === 'multiclass' && t.multiclassAtLevel === toLevel
        }
      });
    }
  }

  // Deep gate: count/5 actors to L10, count/10 of those to L15 (10 and 5 for count = 50).
  const deepTo10 = stratifiedPick(chargen, Math.max(1, Math.round(count / 5)), rng);
  const deepTo15 = stratifiedPick(chargen.filter((s) => deepTo10.includes(s.scenarioId)), Math.max(1, Math.round(count / 10)), rng);
  const deep = [];
  let d = 0;
  for (const sourceScenarioId of deepTo10) {
    const actor = chargen.find((s) => s.scenarioId === sourceScenarioId);
    const t = tracks.get(sourceScenarioId);
    const top = deepTo15.includes(sourceScenarioId) ? 15 : 10;
    for (let fromLevel = 5; fromLevel < top; fromLevel += 1) {
      d += 1;
      const scenarioId = `D-${pad(d)}`;
      deep.push({
        schema: SCENARIO_SCHEMA,
        scenarioId,
        suite: SUITE.LEVELUP_DEEP,
        runSeed: seed,
        seed: deriveSeed(seed, sourceScenarioId, `L${fromLevel + 1}`),
        intent: {
          sourceScenarioId,
          startingClass: actor.intent.startingClass,
          fromLevel,
          toLevel: fromLevel + 1,
          track: t.track,
          takeNewClassThisLevel: false
        }
      });
    }
  }

  // Deliberate coverage targets that random selection must not be relied on to reach (O-9). They start UNREACHED and
  // stay visible in every report until a positive scenario actually reaches them.
  const coverageTargets = [
    { id: 'prestige-eligibility-positive', description: 'At least one actor becomes eligible for a prestige class through legal advancement', state: 'UNREACHED' },
    { id: 'prestige-progression-positive', description: 'At least one actor takes and finalizes a prestige class level', state: 'UNREACHED' },
    { id: 'near-human-builder', description: 'Near-Human builder workflow (excluded by O-5)', state: 'EXCLUDED_UNTESTED' },
    { id: 'custom-entry', description: 'Custom-entry options (excluded by O-5)', state: 'EXCLUDED_UNTESTED' },
    { id: 'rolled-attributes', description: 'Rolled attribute methods (excluded by O-3; production uses Math.random)', state: 'EXCLUDED_UNTESTED' }
  ];

  const catalog = {
    schema: CATALOG_SCHEMA,
    runSeed: seed,
    count,
    denominators: { [SUITE.CHARGEN]: chargen.length, [SUITE.LEVELUP_BASE]: base.length, [SUITE.LEVELUP_DEEP]: deep.length },
    suites: { [SUITE.CHARGEN]: chargen, [SUITE.LEVELUP_BASE]: base, [SUITE.LEVELUP_DEEP]: deep },
    coverageTargets
  };
  catalog.fingerprint = fingerprint({ ...catalog, fingerprint: undefined });
  return catalog;
}

/** Find a scenario slot by id in any suite. */
export function findScenario(catalog, scenarioId) {
  for (const list of Object.values(catalog.suites)) {
    const hit = list.find((s) => s.scenarioId === scenarioId);
    if (hit) return hit;
  }
  return null;
}

/**
 * The ordered level-up chain for one actor, up to and including `scenarioId`. Replaying B-0xx needs only the
 * chargen fixture and these earlier transitions of the same actor, never the other actors (Directive v2 §5A item 4).
 */
export function chainFor(catalog, scenarioId) {
  const target = findScenario(catalog, scenarioId);
  if (!target) return null;
  if (target.suite === SUITE.CHARGEN) return [target];
  const src = target.intent.sourceScenarioId;
  const chain = [findScenario(catalog, src)];
  const levels = [...catalog.suites[SUITE.LEVELUP_BASE], ...catalog.suites[SUITE.LEVELUP_DEEP]]
    .filter((s) => s.intent.sourceScenarioId === src && s.intent.toLevel <= target.intent.toLevel)
    .sort((a, b) => a.intent.toLevel - b.intent.toLevel);
  return [...chain, ...levels];
}

/**
 * Level-up slots for a run that did not execute Mode B: every slot keeps its fixed place in the denominator, as
 * NOT_IMPLEMENTED (driver not run in this layer) or BLOCKED_UPSTREAM where its chargen actor did not pass. Shared by the
 * offline and live runners.
 */
export function levelupPlaceholders(catalog, chargenResults, { layer, detail }) {
  const passed = new Set(chargenResults.filter((r) => r.status === STATUS.PASS).map((r) => r.scenarioId));
  const out = [];
  for (const suite of [SUITE.LEVELUP_BASE, SUITE.LEVELUP_DEEP]) {
    for (const s of catalog.suites[suite]) {
      const upstreamOk = passed.has(s.intent.sourceScenarioId);
      out.push({
        scenarioId: s.scenarioId,
        suite,
        seed: s.seed,
        label: `${s.intent.sourceScenarioId} L${s.intent.fromLevel}->${s.intent.toLevel} ${s.intent.track}${s.intent.takeNewClassThisLevel ? ' (new class)' : ''}`,
        intent: s.intent,
        status: upstreamOk ? STATUS.NOT_IMPLEMENTED : STATUS.BLOCKED,
        reason: upstreamOk ? 'NOT_IMPLEMENTED' : 'BLOCKED_UPSTREAM',
        detail: upstreamOk ? detail : `chargen actor ${s.intent.sourceScenarioId} did not pass`,
        layer,
        certification: null
      });
    }
  }
  return out;
}
