/**
 * Playtest Bot core contracts (test tooling only): determinism, fixed denominators, status/certification separation,
 * ledger ownership and cleanup guard, world and house-rule guards, replay drift detection.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { createRng, cyrb53, deriveSeed, fingerprint } from '../tools/playtest-bot/core/prng.mjs';
import { createCoverage, normalizeCandidates, pickCandidate, poolFingerprint } from '../tools/playtest-bot/core/picker.mjs';
import { buildCatalog, chainFor, findScenario } from '../tools/playtest-bot/core/catalog.mjs';
import { CERTIFICATION, EXECUTION_LAYER, STATUS, SUITE, certificationFor, statusForReason, validateScenario } from '../tools/playtest-bot/core/scenario.mjs';
import { CLEANUP_POLICY, LEDGER_EVENT, OWNERSHIP, canDelete, classifyActor, createLedger, pendingRecoveries } from '../tools/playtest-bot/core/ledger.mjs';
import { buildProfile, checkWorldGuard, compareProfile, nonDefaultSettings, resolveBaseline, scanHouseRules } from '../tools/playtest-bot/core/guards.mjs';
import { compareTraces, createTrace } from '../tools/playtest-bot/core/trace.mjs';
import { readFileSync } from 'node:fs';

test('PRNG and hash are pinned (identical across runtimes: 32-bit integer arithmetic only)', () => {
  const r = createRng('golden');
  assert.deepEqual([r.next(), r.next(), r.next()].map((x) => x.toFixed(12)), ['0.706255019642', '0.905221345602', '0.191571810981']);
  assert.equal(r.draws, 3);
  assert.equal(deriveSeed('20261216', 'A-001'), 'bb9808e611e08c8d');
  assert.equal(cyrb53('swse'), '13453a76c182b3');
});

test('derived seeds depend only on their parts, never on run order', () => {
  assert.equal(deriveSeed('s', 'A-017'), deriveSeed('s', 'A-017'));
  assert.notEqual(deriveSeed('s', 'A-017'), deriveSeed('s', 'A-018'));
  assert.notEqual(deriveSeed('s', 'A-017', 'L2'), deriveSeed('s', 'A-017', 'L3'));
});

test('picker normalizes candidate order and duplicates before sampling', () => {
  const a = [{ id: 'c' }, { id: 'a' }, { id: 'b' }, { id: 'a' }];
  const b = [{ id: 'b' }, { id: 'a' }, { id: 'c' }];
  assert.deepEqual(normalizeCandidates(a).map((x) => x.id), ['a', 'b', 'c']);
  assert.equal(poolFingerprint(a), poolFingerprint(b));
  const pa = pickCandidate({ rng: createRng('x'), candidates: a });
  const pb = pickCandidate({ rng: createRng('x'), candidates: b });
  assert.equal(pa.selected.id, pb.selected.id);
});

test('picker never invents a candidate: empty pool is NO_LEGAL_CANDIDATES', () => {
  const r = pickCandidate({ rng: createRng('x'), candidates: [] });
  assert.equal(r.selected, null);
  assert.equal(r.reason, 'NO_LEGAL_CANDIDATES');
});

test('coverage guidance only reweights the offered pool and is reproducible from a snapshot', () => {
  const pool = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const cov = createCoverage({ x: { a: 50, b: 50 } });
  const counts = { a: 0, b: 0, c: 0 };
  const rng = createRng('cov');
  for (let i = 0; i < 200; i += 1) counts[pickCandidate({ rng, candidates: pool, coverage: createCoverage(cov.snapshot()), dimension: 'x' }).selected.id] += 1;
  assert.ok(counts.c > counts.a && counts.c > counts.b, `under-covered option favored: ${JSON.stringify(counts)}`);
  const s1 = pickCandidate({ rng: createRng('r'), candidates: pool, coverage: createCoverage(cov.snapshot()), dimension: 'x' }).selected.id;
  const s2 = pickCandidate({ rng: createRng('r'), candidates: pool, coverage: createCoverage(cov.snapshot()), dimension: 'x' }).selected.id;
  assert.equal(s1, s2);
});

test('catalog fixes the 50 / 200 / 75 denominators, 10 per class and the 30 / 20 track split (O-9)', () => {
  const c = buildCatalog({ runSeed: '20261216', count: 50 });
  assert.deepEqual(c.denominators, { [SUITE.CHARGEN]: 50, [SUITE.LEVELUP_BASE]: 200, [SUITE.LEVELUP_DEEP]: 75 });
  const perClass = {};
  for (const s of c.suites[SUITE.CHARGEN]) perClass[s.intent.startingClass] = (perClass[s.intent.startingClass] ?? 0) + 1;
  assert.deepEqual(perClass, { Jedi: 10, Noble: 10, Scoundrel: 10, Scout: 10, Soldier: 10 });
  const multi = new Set(c.suites[SUITE.LEVELUP_BASE].filter((s) => s.intent.track === 'multiclass').map((s) => s.intent.sourceScenarioId));
  assert.equal(multi.size, 20);
  for (const id of multi) {
    const newClassLevels = c.suites[SUITE.LEVELUP_BASE].filter((s) => s.intent.sourceScenarioId === id && s.intent.takeNewClassThisLevel);
    assert.equal(newClassLevels.length, 1, `${id} attempts exactly one new class in L2..L5`);
  }
  const deepActors = new Set(c.suites[SUITE.LEVELUP_DEEP].map((s) => s.intent.sourceScenarioId));
  assert.equal(deepActors.size, 10);
  const to15 = new Set(c.suites[SUITE.LEVELUP_DEEP].filter((s) => s.intent.toLevel > 10).map((s) => s.intent.sourceScenarioId));
  assert.equal(to15.size, 5);
  for (const s of Object.values(c.suites).flat()) assert.deepEqual(validateScenario(s), [], s.scenarioId);
  assert.ok(c.coverageTargets.some((t) => t.id === 'prestige-progression-positive' && t.state === 'UNREACHED'));
});

test('catalog is a pure function of (runSeed, count) and every supported count works', () => {
  assert.equal(buildCatalog({ runSeed: 'a', count: 50 }).fingerprint, buildCatalog({ runSeed: 'a', count: 50 }).fingerprint);
  assert.notEqual(buildCatalog({ runSeed: 'a', count: 50 }).fingerprint, buildCatalog({ runSeed: 'b', count: 50 }).fingerprint);
  for (const count of [5, 10, 50, 100]) assert.equal(buildCatalog({ runSeed: 'a', count }).denominators[SUITE.CHARGEN], count);
  assert.throws(() => buildCatalog({ runSeed: 'a', count: 7 }));
});

test('a level-up slot replays from its own actor chain, not from other actors', () => {
  const c = buildCatalog({ runSeed: '20261216', count: 50 });
  const target = c.suites[SUITE.LEVELUP_DEEP].at(-1);
  const chain = chainFor(c, target.scenarioId);
  assert.equal(chain[0].scenarioId, target.intent.sourceScenarioId);
  assert.ok(chain.slice(1).every((s) => s.intent.sourceScenarioId === target.intent.sourceScenarioId));
  assert.deepEqual(chain.slice(1).map((s) => s.intent.toLevel), Array.from({ length: target.intent.toLevel - 1 }, (_, i) => i + 2));
  assert.equal(findScenario(c, 'A-999'), null);
});

test('statuses: unknown reasons never upgrade; only PASS certifies, and only in its own layer', () => {
  assert.equal(statusForReason('SOMETHING_NEW'), STATUS.FAIL);
  assert.equal(statusForReason('BLOCKED_UPSTREAM'), STATUS.BLOCKED);
  assert.equal(statusForReason('REPLAY_POOL_DRIFT'), STATUS.BLOCKED);
  assert.equal(certificationFor(EXECUTION_LAYER.OFFLINE, STATUS.PASS), CERTIFICATION.OFFLINE_TESTED);
  assert.equal(certificationFor(EXECUTION_LAYER.FAST, STATUS.PASS), CERTIFICATION.FOUNDRY_TESTED);
  assert.equal(certificationFor(EXECUTION_LAYER.UI, STATUS.PASS), CERTIFICATION.UI_TESTED);
  for (const s of [STATUS.FAIL, STATUS.BLOCKED, STATUS.NOT_IMPLEMENTED, STATUS.DEFERRED_RULES_REVIEW, STATUS.SKIPPED]) {
    assert.equal(certificationFor(EXECUTION_LAYER.OFFLINE, s), null);
  }
});

test('ledger: three-factor ownership; untagged crash-window actors are quarantined, never deletable', () => {
  const ledger = createLedger({ runId: 'run-1' });
  ledger.append(LEDGER_EVENT.SESSION_STARTED, { scenarioId: 'A-001', sessionId: 'S1' });
  ledger.append(LEDGER_EVENT.FINALIZE_REQUESTED, { scenarioId: 'A-001', sessionId: 'S1' });
  ledger.append(LEDGER_EVENT.FINALIZE_RESULT, { scenarioId: 'A-001', sessionId: 'S1', actorId: 'act1', success: true });
  ledger.append(LEDGER_EVENT.TAGGED, { scenarioId: 'A-001', actorId: 'act1' });
  ledger.append(LEDGER_EVENT.FINALIZE_REQUESTED, { scenarioId: 'A-002', sessionId: 'S2' });
  ledger.append(LEDGER_EVENT.FINALIZE_RESULT, { scenarioId: 'A-002', sessionId: 'S2', actorId: 'act2', success: true });

  const owned = classifyActor({ id: 'act1', tag: { runId: 'run-1', scenarioId: 'A-001' }, completedSessionId: 'S1' }, ledger);
  assert.equal(owned.ownership, OWNERSHIP.OWNED_TAGGED);
  const quarantined = classifyActor({ id: 'act2', tag: null, completedSessionId: 'S2' }, ledger);
  assert.equal(quarantined.ownership, OWNERSHIP.QUARANTINED_UNTAGGED);
  const forgedTag = classifyActor({ id: 'act3', tag: { runId: 'run-1', scenarioId: 'A-001' }, completedSessionId: 'S1' }, ledger);
  assert.equal(forgedTag.ownership, OWNERSHIP.UNPROVEN, 'a tag alone is not proof');
  const otherRun = classifyActor({ id: 'act1', tag: { runId: 'run-0', scenarioId: 'A-001' }, completedSessionId: 'S1' }, ledger);
  assert.equal(otherRun.ownership, OWNERSHIP.UNPROVEN);
  const named = classifyActor({ id: 'act9', name: 'Playtest A-001', tag: null, completedSessionId: null }, ledger);
  assert.equal(named.ownership, OWNERSHIP.UNPROVEN, 'a name prefix is never evidence');

  assert.equal(canDelete(owned, { policy: CLEANUP_POLICY.ALL_OWNED, scenarioStatus: 'PASS' }).allowed, true);
  assert.equal(canDelete(owned, { policy: CLEANUP_POLICY.NONE, scenarioStatus: 'PASS' }).allowed, false);
  assert.equal(canDelete(owned, { policy: CLEANUP_POLICY.PASSED_ONLY, scenarioStatus: 'FAIL' }).allowed, false);
  assert.equal(canDelete(owned, { policy: CLEANUP_POLICY.ALL_OWNED, scenarioStatus: 'FAIL' }).allowed, false, 'failures retained by default');
  for (const c of [quarantined, forgedTag, named]) {
    for (const policy of Object.values(CLEANUP_POLICY)) assert.equal(canDelete(c, { policy, scenarioStatus: 'PASS', retainFailures: false }).allowed, false);
  }
  assert.deepEqual(pendingRecoveries(ledger).map((p) => p.scenarioId), ['A-002']);
  assert.equal(ledger.isCommitted('A-002'), true, 'a resumed run must not finalize A-002 again');
});

test('ledger reload after a crash recovers provenance', () => {
  const a = createLedger({ runId: 'r' });
  a.append(LEDGER_EVENT.FINALIZE_REQUESTED, { scenarioId: 'A-003', sessionId: 'S3' });
  const lines = a.entries.map((e) => JSON.stringify(e));
  const b = createLedger({ runId: 'r' });
  b.load(lines);
  assert.deepEqual(pendingRecoveries(b), [{ scenarioId: 'A-003', sessionId: 'S3', actorId: null, finalizeKnown: false, success: null }]);
});

test('world guard refuses non-GM, unlisted or unconfirmed worlds; dry-run never mutates', () => {
  const ok = checkWorldGuard({ worldId: 'swse-playtest', isGM: true, allowlist: ['swse-playtest'], confirmedWorldId: 'swse-playtest' });
  assert.equal(ok.mutationsAllowed, true);
  assert.equal(checkWorldGuard({ worldId: 'campaign', isGM: true, allowlist: ['swse-playtest'], confirmedWorldId: 'campaign' }).allowed, false);
  assert.equal(checkWorldGuard({ worldId: 'swse-playtest', isGM: false, allowlist: ['swse-playtest'], confirmedWorldId: 'swse-playtest' }).allowed, false);
  assert.equal(checkWorldGuard({ worldId: 'swse-playtest', isGM: true, allowlist: ['swse-playtest'], confirmedWorldId: 'x' }).allowed, false);
  assert.equal(checkWorldGuard({ worldId: 'swse-playtest', isGM: true, allowlist: ['swse-playtest'], confirmedWorldId: 'swse-playtest', dryRun: true }).mutationsAllowed, false);
  // Optional allowlist (owner direction 2026-12-17): no file -> any world, but GM + typed confirmation still required.
  const open = checkWorldGuard({ worldId: 'any-world', isGM: true, allowlist: null, confirmedWorldId: 'any-world' });
  assert.equal(open.allowed, true);
  assert.equal(open.allowlistMode, 'open');
  assert.equal(checkWorldGuard({ worldId: 'any-world', isGM: true, confirmedWorldId: '' }).allowed, false, 'confirmation still required');
  assert.equal(checkWorldGuard({ worldId: 'any-world', isGM: false, allowlist: null, confirmedWorldId: 'any-world' }).allowed, false, 'GM still required');
  assert.equal(checkWorldGuard({ worldId: 'any-world', isGM: true, allowlist: [], confirmedWorldId: 'any-world' }).allowed, false, 'an existing empty/malformed allowlist allows none');
});

test('house-rule profile: uncaptured baseline refuses every live run; any difference refuses (O-4)', () => {
  const baseline = JSON.parse(readFileSync(new URL('../tools/playtest-bot/profiles/baseline-fresh-world.profile.json', import.meta.url), 'utf8'));
  assert.equal(baseline.status, 'UNCAPTURED');
  assert.equal(compareProfile(baseline, { a: 1 }).matches, false);
  const p = buildProfile({ profileId: 't', values: { pointBuyPool: 32, nested: { a: 1, b: 2 } }, capturedFrom: {} });
  assert.equal(compareProfile(p, { nested: { b: 2, a: 1 }, pointBuyPool: 32 }).matches, true, 'key order is irrelevant');
  const diff = compareProfile(p, { pointBuyPool: 25, nested: { a: 1, b: 2 }, extra: true });
  assert.equal(diff.matches, false);
  assert.deepEqual(diff.differences.map((d) => d.key), ['extra', 'pointBuyPool']);
  assert.equal(p.fingerprint, fingerprint({ pointBuyPool: 32, nested: { a: 1, b: 2 } }));
});

test('replay comparison flags pool drift instead of re-randomizing', () => {
  const sc = { scenarioId: 'A-001', seed: 's' };
  const t1 = createTrace(sc); t1.decide({ stepId: 'x', slot: 'feat#1', candidates: [{ id: 'a' }, { id: 'b' }], selectedId: 'a' });
  const t2 = createTrace(sc); t2.decide({ stepId: 'x', slot: 'feat#1', candidates: [{ id: 'b' }, { id: 'a' }], selectedId: 'a' });
  const t3 = createTrace(sc); t3.decide({ stepId: 'x', slot: 'feat#1', candidates: [{ id: 'a' }, { id: 'c' }], selectedId: 'a' });
  assert.equal(compareTraces(t1.toJSON(), t2.toJSON()).identical, true);
  const d = compareTraces(t1.toJSON(), t3.toJSON());
  assert.equal(d.drift, true);
  assert.equal(d.slot, 'feat#1');
});

test('house-rule scan: non-default settings, scan profile and baseline precedence', () => {
  const defaults = { a: 1, b: { x: true }, c: 'z' };
  assert.deepEqual(nonDefaultSettings({ a: 1, b: { x: false }, c: 'z' }, defaults), [{ key: 'b', value: { x: false }, default: { x: true } }]);
  const scan = scanHouseRules({ values: { a: 2, b: { x: true }, c: 'z' }, defaults, capturedFrom: { worldId: 'w' } });
  assert.equal(scan.status, 'CAPTURED');
  assert.equal(scan.source, 'session-scan');
  assert.deepEqual(scan.nonDefault.map((d) => d.key), ['a']);
  assert.equal(compareProfile(scan, { a: 2, b: { x: true }, c: 'z' }).matches, true);
  assert.equal(compareProfile(scan, { a: 3, b: { x: true }, c: 'z' }).matches, false);
  const committed = buildProfile({ profileId: 'baseline-fresh-world-v13', values: defaults, capturedFrom: {} });
  assert.equal(resolveBaseline({ committed, sessionBaseline: scan }).source, 'committed');
  assert.equal(resolveBaseline({ committed: { ...committed, status: 'UNCAPTURED' }, sessionBaseline: scan }).source, 'session-scan');
  assert.equal(resolveBaseline({}).profile, null);
});
