/**
 * Shared scenario format `swse-playtest-scenario-v1` (Phase 0 report §6), statuses and certifications.
 *
 * TEST TOOLING ONLY. Shared by the chargen and level-up drivers in both Fast Mode and UI Mode. A scenario is the
 * complete replay recipe for one acceptance slot: its identity, seed, intent, coverage snapshot and (once run) the
 * decisions it made. It never contains rules: legality always comes from production at run time.
 */

export const SCENARIO_SCHEMA = 'swse-playtest-scenario-v1';
export const RUN_SCHEMA = 'swse-playtest-run-v1';

/** Addendum 01 §8 headline statuses. */
export const STATUS = Object.freeze({
  PASS: 'PASS',
  FAIL: 'FAIL',
  BLOCKED: 'BLOCKED',
  NOT_IMPLEMENTED: 'NOT_IMPLEMENTED',
  DEFERRED_RULES_REVIEW: 'DEFERRED_RULES_REVIEW',
  SKIPPED: 'SKIPPED'
});

/**
 * Directive v2 §10 detailed reasons, each mapped to exactly one headline status. A reason never upgrades a status: an
 * unknown reason is treated as FAIL.
 */
export const REASON = Object.freeze({
  FAIL_ELIGIBILITY: STATUS.FAIL,
  FAIL_DEAD_END: STATUS.FAIL,
  NO_LEGAL_CANDIDATES: STATUS.FAIL,
  FAIL_FINALIZATION: STATUS.FAIL,
  FAIL_MECHANICS: STATUS.FAIL,
  FAIL_PERSISTENCE: STATUS.FAIL,
  FAIL_UI: STATUS.FAIL,
  FAIL_COMMIT_NO_EFFECT: STATUS.FAIL,
  FAIL_HARNESS: STATUS.FAIL,
  FAIL_UI_CONTROL_MISSING: STATUS.FAIL,      // Fast Mode: a control production should render was not on screen
  FAIL_ROUTING: STATUS.FAIL,                 // launch opened the wrong workflow (e.g. level-up instead of chargen)
  FAIL_RUNTIME_ERROR: STATUS.FAIL,           // uncaught page error / unhandled rejection during the scenario
  BLOCKED_ENVIRONMENT: STATUS.BLOCKED,
  BLOCKED_UPSTREAM: STATUS.BLOCKED,
  REPLAY_POOL_DRIFT: STATUS.BLOCKED,
  HUMAN_DECISION_REQUIRED: STATUS.BLOCKED,
  HOUSE_RULE_PROFILE_MISMATCH: STATUS.BLOCKED,
  SAFETY_STOP: STATUS.BLOCKED,               // live run halted after a finalization whose ownership cannot be proven (e.g. D-10)
  CONTENT_BLOCKED: STATUS.DEFERRED_RULES_REVIEW,
  DEFERRED_RULES_REVIEW: STATUS.DEFERRED_RULES_REVIEW,
  NOT_IMPLEMENTED: STATUS.NOT_IMPLEMENTED,
  SUITE_DISABLED: STATUS.SKIPPED,
  PROBE_NO_FINALIZE: STATUS.SKIPPED,        // live probe mode walked every step but, by design, did not press Confirm
  OPERATOR_STOPPED: STATUS.SKIPPED,         // "Stop after current scenario": remaining slots are listed, never passed
  NOT_SELECTED: STATUS.SKIPPED,             // replay / rerun-failures ran a subset; other slots keep their place
  ALREADY_COMMITTED: STATUS.SKIPPED         // resumed run: the ledger shows this scenario was finalized; never finalize twice
});

export function statusForReason(reason) {
  return REASON[reason] ?? STATUS.FAIL;
}

/** Independent certification dimensions. Each is earned only by its own execution layer. */
export const CERTIFICATION = Object.freeze({
  OFFLINE_TESTED: 'OFFLINE_TESTED',
  FOUNDRY_TESTED: 'FOUNDRY_TESTED',
  UI_TESTED: 'UI_TESTED'
});

/** Which layer may grant which certification. Anything else is refused by `certificationFor`. */
const LAYER_CERTIFICATION = Object.freeze({
  OFFLINE: CERTIFICATION.OFFLINE_TESTED,
  FAST: CERTIFICATION.FOUNDRY_TESTED,
  UI: CERTIFICATION.UI_TESTED
});

export const EXECUTION_LAYER = Object.freeze({ OFFLINE: 'OFFLINE', FAST: 'FAST', UI: 'UI' });


/**
 * The certification a PASS earns in a layer. Returns null for anything other than PASS, so FAIL/BLOCKED can never
 * certify, and the offline layer can never return FOUNDRY_TESTED or UI_TESTED.
 */
export function certificationFor(layer, status) {
  if (status !== STATUS.PASS) return null;
  const cert = LAYER_CERTIFICATION[layer];
  if (!cert) throw new Error(`Unknown execution layer: ${layer}`);
  return cert;
}

export const SUITE = Object.freeze({
  CHARGEN: 'chargen',
  LEVELUP_BASE: 'levelup-base',
  LEVELUP_DEEP: 'levelup-deep'
});

export const STARTING_CLASSES = Object.freeze(['Jedi', 'Noble', 'Scoundrel', 'Scout', 'Soldier']);
export const SUPPORTED_COUNTS = Object.freeze([5, 10, 50, 100]);

/** Oracle evidence strength (Directive v2 §5). */
export const ORACLE_COVERAGE = Object.freeze({
  INDEPENDENT_SOURCE_BACKED: 'INDEPENDENT_SOURCE_BACKED',
  CROSS_CHECK_ONLY: 'CROSS_CHECK_ONLY',
  NOT_VERIFIED: 'NOT_VERIFIED'
});

/** Options excluded from random selection (owner decision O-5). Tracked as untested coverage, never as passing. */
export const EXCLUDED_OPTIONS = Object.freeze([
  { dimension: 'species', match: 'near-human', reason: 'O-5: Near-Human builder workflow not covered in initial suites' },
  { dimension: 'any', match: 'custom', reason: 'O-5: custom-entry options not covered in initial suites' }
]);

/** Attribute methods allowed by owner decision O-3. Rolled methods use Math.random in production and are excluded. */
export const ALLOWED_ATTRIBUTE_METHODS = Object.freeze(['pointBuy', 'standardArray']);

const SCENARIO_ID = /^(A|B|D)-\d{3}$/;

/**
 * Validate a scenario object. Returns a list of problems (empty when valid). Used by tests and by replay so a hand-
 * edited recipe cannot silently change the slot it fills.
 */
export function validateScenario(scenario) {
  const problems = [];
  if (!scenario || typeof scenario !== 'object') return ['scenario is not an object'];
  if (scenario.schema !== SCENARIO_SCHEMA) problems.push(`schema must be ${SCENARIO_SCHEMA}`);
  if (!SCENARIO_ID.test(scenario.scenarioId ?? '')) problems.push(`bad scenarioId ${scenario.scenarioId}`);
  if (!Object.values(SUITE).includes(scenario.suite)) problems.push(`bad suite ${scenario.suite}`);
  if (typeof scenario.runSeed !== 'string' || !scenario.runSeed) problems.push('runSeed missing');
  if (typeof scenario.seed !== 'string' || !scenario.seed) problems.push('seed missing');
  if (!scenario.intent || typeof scenario.intent !== 'object') problems.push('intent missing');
  if (scenario.suite === SUITE.CHARGEN) {
    if (!STARTING_CLASSES.includes(scenario.intent?.startingClass)) problems.push('chargen intent.startingClass invalid');
  } else if (scenario.suite) {
    const i = scenario.intent ?? {};
    if (!SCENARIO_ID.test(i.sourceScenarioId ?? '')) problems.push('levelup intent.sourceScenarioId invalid');
    if (!Number.isInteger(i.fromLevel) || !Number.isInteger(i.toLevel) || i.toLevel <= i.fromLevel) {
      problems.push('levelup intent.fromLevel/toLevel invalid');
    }
    if (!['same-class', 'multiclass'].includes(i.track)) problems.push('levelup intent.track invalid');
  }
  if (scenario.coverageSnapshot !== undefined && (typeof scenario.coverageSnapshot !== 'object' || Array.isArray(scenario.coverageSnapshot))) {
    problems.push('coverageSnapshot must be an object');
  }
  return problems;
}

/** Strip volatile fields (document ids, timestamps, durations) before comparing two runs for determinism. */
export function normalizeForComparison(value) {
  const VOLATILE = new Set(['actorId', 'sessionId', 'startedAt', 'finishedAt', 'durationMs', 'createdAt', 'timestamp', 'runId', 'outDir']);
  if (Array.isArray(value)) return value.map(normalizeForComparison);
  if (value && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value).sort()) {
      if (VOLATILE.has(key)) continue;
      out[key] = normalizeForComparison(value[key]);
    }
    return out;
  }
  return value;
}
