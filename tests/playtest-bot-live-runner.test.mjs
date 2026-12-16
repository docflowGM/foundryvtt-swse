/**
 * Playtest Bot live (Fast Mode) runner contracts, exercised offline with a fake Foundry host and a fake shell port.
 *
 * These tests prove the runner's SAFETY RULES (refusals, ledger ordering, tag-after-verify, fixed denominators, cleanup
 * ownership, reload verification). They do not prove that the real shell drives correctly: that is FOUNDRY_TESTED
 * evidence from the owner's v13 test world. Feat names are placeholders on purpose (see feat-mechanical-matrix.mjs).
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { buildProfile } from '../tools/playtest-bot/core/guards.mjs';
import { classifyActor, createLedger, isSessionEvidence, LEDGER_EVENT, OWNERSHIP } from '../tools/playtest-bot/core/ledger.mjs';
import { STARTING_CLASSES, STATUS, SUITE } from '../tools/playtest-bot/core/scenario.mjs';
import { createLiveRunner, RUN_MODE } from '../tools/playtest-bot/live/live-runner.mjs';
import { controlSelector, shellBusy } from '../tools/playtest-bot/live/live-shell.mjs';
import { compareSnapshots, previewVsPersisted } from '../tools/playtest-bot/live/live-verify.mjs';

const WORLD = 'swse-playtest';
const RULES = { pointBuyPool: 32, livingPointBuyPool: 25, abilityScoreMethod: '4d6drop' };

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), map: m };
}

const abilities = { str: 10, dex: 12, con: 14, int: 13, wis: 10, cha: 8 };

function planFor(className) {
  const set = { 'system.level': 1, 'system.hp.max': 30, 'system.hp.value': 30, 'system.forcePoints.max': 5 };
  for (const [k, v] of Object.entries(abilities)) set[`system.attributes.${k}.base`] = v;
  return { set, add: { items: [{ type: 'class', name: className }, { type: 'feat', name: 'placeholder-feat-a' }, { type: 'talent', name: 'placeholder-talent' }] } };
}

function actorFrom(plan, { id, stampedSessionId, name }) {
  const attrs = Object.fromEntries(Object.entries(abilities).map(([k, v]) => [k, { base: v, racial: 0 }]));
  const actor = {
    id,
    name,
    type: 'character',
    system: { level: 1, hp: { max: 30, value: 30 }, forcePoints: { max: 5 }, attributes: attrs, skills: {}, credits: null, progression: { completedSessionId: stampedSessionId } },
    items: plan.add.items.map((i) => ({ ...i })),
    flags: {},
    sheet: { rendered: false, async render() { this.rendered = true; }, async close() { this.rendered = false; } }
  };
  return actor;
}

/**
 * Fake host + port. `world` holds created actors; `calls` records the order of side effects so ledger ordering can be
 * asserted against them.
 */
function makeHost({ allowlist = [WORLD], profileStatus = 'CAPTURED', rules = RULES, finalizeOk = true, stampedSessionId = 'sess-real', worldId = WORLD, sessionContractOk = true } = {}) {
  const storage = memoryStorage();
  const world = new Map();
  const calls = [];
  let pageLoad = 'load-1';
  let n = 0;
  const profile = profileStatus === 'CAPTURED'
    ? buildProfile({ profileId: 'baseline-fresh-world-v13', values: RULES, capturedFrom: { worldId: WORLD } })
    : { schema: 'swse-playtest-house-rule-profile-v1', profileId: 'baseline-fresh-world-v13', status: profileStatus, values: null };

  const host = {
    storage,
    world,
    calls,
    isGM: () => true,
    pageLoadId: () => pageLoad,
    reload() { pageLoad = `load-${Number(pageLoad.split('-')[1]) + 1}`; },
    environment: async () => ({ worldId, foundryVersion: '13.test', foundryBuild: 0, swseVersion: 'test' }),
    loadAllowlist: async () => allowlist,
    loadProfile: async () => profile,
    houseRules: async () => rules,
    loadOracleSource: async () => (await import('../tools/playtest-bot/oracle/chargen-oracle.mjs')).loadCoreSource(),
    featChoiceRegistryState: () => 'loaded',
    sessionIdContract: async () => ({ ok: sessionContractOk, evidence: sessionContractOk ? 'fixed (fake)' : "shell passes dataset.sessionId || 'unknown' (fake)" }),
    createEnvironment: () => {
      const state = { notifications: [], pendingDialogs: new Set() };
      const env = {
        state,
        install() { calls.push('env.install'); return env; },
        uninstall() { calls.push('env.uninstall'); },
        beginScenario() {},
        endScenario: () => ({ diceSeeded: true, diceCalls: 0, dialogs: [], unansweredDialogs: [], notifications: [], consoleErrors: [], pageErrors: [] }),
        setDialogResponder() {}
      };
      return env;
    },
    createPort: () => {
      calls.push('port.create');
      let stepIndex = 0;
      const steps = [{ stepId: 'intro' }];
      const port = {
        session: { sessionId: `sess-${++n}`, draftSelections: {} },
        actor: null,
        async open() { calls.push('port.open'); return 'intro'; },
        async close() { calls.push('port.close'); },
        stepIds: () => steps.map((s) => s.stepId),
        currentStepId: () => steps[stepIndex]?.stepId ?? null,
        currentPlugin: () => null,
        blockingIssues: () => [],
        async next() { return { moved: false, refused: false, atEnd: true, issues: [] }; },
        async preflight() { return { ok: true, dryRunSuccess: true, validation: { isValid: true, errors: [], warnings: [] }, prereq: { ok: true, errors: [], warnings: [] }, plan: planFor(className) }; },
        async finalize({ getWorldActor }) {
          const lastLedger = JSON.parse(storage.map.get([...storage.map.keys()].find((k) => k.includes(':ledger:'))) ?? '[]').at(-1);
          calls.push(`port.finalize(after ${lastLedger?.event})`);
          if (!finalizeOk) {
            const id = `actor-${n}`;
            world.set(id, actorFrom(planFor(className), { id, stampedSessionId: null, name: 'Partial' }));
            return { success: false, actorId: id, worldActorExists: true, error: 'Progression failed: simulated', stampedSessionId: null };
          }
          const id = `actor-${n}`;
          world.set(id, actorFrom(planFor(className), { id, stampedSessionId: stampedSessionId === 'session' ? port.session.sessionId : stampedSessionId, name: `Playtest A-00${n}` }));
          const a = getWorldActor(id);
          return { success: true, actorId: id, worldActorExists: true, sessionId: port.session.sessionId, stampedSessionId: a.system.progression.completedSessionId, completedFlag: { completed: true } };
        },
        routeSummary: () => ({})
      };
      // Catalog assigns classes round-robin in STARTING_CLASSES order; build what the scenario asked for.
      const className = STARTING_CLASSES[(n - 1) % STARTING_CLASSES.length];
      return port;
    },
    getActor: (id) => world.get(id) ?? null,
    listActors: () => [...world.values()],
    async tagActor(actor, value) { calls.push(`tag(${actor.id})`); actor.flags['foundryvtt-swse'] = { playtest: value }; },
    async deleteActor(actor) { calls.push(`delete(${actor.id})`); world.delete(actor.id); },
    async reopenSheet(actor) { calls.push(`reopen(${actor.id})`); await actor.sheet.render(); await actor.sheet.close(); return { ok: true }; },
    download() {}
  };
  return host;
}

test('refuses before launching anything when the world is not allowlisted', async () => {
  const host = makeHost({ allowlist: ['another-world'] });
  const r = await createLiveRunner(host).run({ runSeed: 's', count: 5, confirmedWorldId: WORLD, mode: RUN_MODE.FINALIZE });
  assert.equal(r.refused, true);
  assert.ok(r.problems.some((p) => /allowlist/.test(p)));
  assert.deepEqual(host.calls, [], 'no environment, port or shell was created');
});

test('refuses when the operator confirmation names another world, or the user is not a GM', async () => {
  const host = makeHost();
  const r = await createLiveRunner(host).run({ runSeed: 's', count: 5, confirmedWorldId: 'typo', mode: RUN_MODE.PROBE });
  assert.equal(r.refused, true);
  host.isGM = () => false;
  const r2 = await createLiveRunner(host).run({ runSeed: 's', count: 5, confirmedWorldId: WORLD, mode: RUN_MODE.PROBE });
  assert.ok(r2.problems.some((p) => /GM/.test(p)));
  assert.deepEqual(host.calls, []);
});

test('refuses every run while the baseline profile is UNCAPTURED, and on any house-rule difference', async () => {
  const uncaptured = await createLiveRunner(makeHost({ profileStatus: 'UNCAPTURED' })).run({ runSeed: 's', count: 5, confirmedWorldId: WORLD, mode: RUN_MODE.PROBE });
  assert.equal(uncaptured.refused, true);
  assert.ok(uncaptured.problems.some((p) => /UNCAPTURED/.test(p)));
  const differs = await createLiveRunner(makeHost({ rules: { ...RULES, pointBuyPool: 28 } })).run({ runSeed: 's', count: 5, confirmedWorldId: WORLD, mode: RUN_MODE.PROBE });
  assert.equal(differs.refused, true);
  assert.equal(differs.checks.profileCheck.differences[0].key, 'pointBuyPool');
});

test('finalize mode: ledger FINALIZE_REQUESTED is persisted before Confirm; tag is written after verification', async () => {
  const host = makeHost({ stampedSessionId: 'session' });
  const { run } = await createLiveRunner(host).run({ runSeed: 's', count: 5, confirmedWorldId: WORLD, mode: RUN_MODE.FINALIZE });
  const chargen = run.results.filter((r) => r.suite === SUITE.CHARGEN);
  assert.equal(chargen.length, 5);
  for (const r of chargen) {
    assert.equal(r.status, STATUS.PASS, `${r.scenarioId} ${r.reason} ${r.detail}`);
    assert.equal(r.certification, 'FOUNDRY_TESTED');
    assert.ok(r.persistence.every((c) => c.passed !== false));
  }
  assert.ok(host.calls.filter((c) => c.startsWith('port.finalize')).every((c) => c === 'port.finalize(after FINALIZE_REQUESTED)'));
  const i = host.calls.indexOf('reopen(actor-1)');
  const j = host.calls.indexOf('tag(actor-1)');
  assert.ok(i >= 0 && j > i, 'tag after verification (sheet reopen)');
  const ledger = JSON.parse(host.storage.getItem(`swse-playtest:ledger:${run.runId}`));
  assert.deepEqual(ledger.filter((e) => e.scenarioId === 'A-001').map((e) => e.event), ['SESSION_STARTED', 'FINALIZE_REQUESTED', 'FINALIZE_RESULT', 'VERIFIED', 'TAGGED']);
  assert.equal(host.calls.at(-1), 'env.uninstall', 'instrumentation is always removed');
});

test('fixed denominators: every catalog slot appears once (chargen + level-up placeholders)', async () => {
  const { run } = await createLiveRunner(makeHost({ stampedSessionId: 'session' })).run({ runSeed: 's', count: 5, confirmedWorldId: WORLD, mode: RUN_MODE.FINALIZE });
  for (const suite of Object.values(SUITE)) {
    assert.equal(run.results.filter((r) => r.suite === suite).length, run.catalog.denominators[suite], suite);
  }
  assert.ok(run.results.filter((r) => r.suite !== SUITE.CHARGEN).every((r) => r.status !== STATUS.PASS));
});

test('probe mode never presses Confirm and never certifies', async () => {
  const host = makeHost();
  const { run } = await createLiveRunner(host).run({ runSeed: 's', count: 5, confirmedWorldId: WORLD, mode: RUN_MODE.PROBE });
  assert.ok(!host.calls.some((c) => c.startsWith('port.finalize')));
  assert.equal(host.world.size, 0);
  for (const r of run.results.filter((x) => x.suite === SUITE.CHARGEN)) {
    assert.equal(r.status, STATUS.SKIPPED);
    assert.equal(r.reason, 'PROBE_NO_FINALIZE');
    assert.equal(r.certification, null);
  }
  assert.equal(run.certificationGranted, null);
});

test('a failed finalization is FAIL_FINALIZATION, its leftover actor is tagged and cleanup retains it', async () => {
  const host = makeHost({ finalizeOk: false });
  const runner = createLiveRunner(host);
  const { run } = await runner.run({ runSeed: 's', count: 5, confirmedWorldId: WORLD, mode: RUN_MODE.FINALIZE });
  const first = run.results[0];
  assert.equal(first.status, STATUS.FAIL);
  assert.equal(first.reason, 'FAIL_FINALIZATION');
  assert.ok(host.calls.includes('tag(actor-1)'));
  const c = await runner.cleanup(run.runId, { policy: 'all-owned', confirmedWorldId: WORLD });
  assert.equal(c.deleted.length, 0);
  assert.equal(host.world.size, 5);
});

test('D-10 gate: finalize mode is refused while the shell still passes a placeholder session id; probe mode is allowed', async () => {
  const host = makeHost({ sessionContractOk: false });
  const runner = createLiveRunner(host);
  const fin = await runner.run({ runSeed: 's', count: 5, confirmedWorldId: WORLD, mode: RUN_MODE.FINALIZE });
  assert.equal(fin.refused, true);
  assert.ok(fin.problems.some((p) => /D-10/.test(p)));
  assert.equal(host.world.size, 0);
  const probe = await runner.run({ runSeed: 's', count: 5, confirmedWorldId: WORLD, mode: RUN_MODE.PROBE });
  assert.equal(probe.refused, false);
  const noContract = makeHost();
  delete noContract.sessionIdContract;
  assert.equal((await createLiveRunner(noContract).run({ runSeed: 's', count: 5, confirmedWorldId: WORLD, mode: RUN_MODE.FINALIZE })).refused, true, 'fails closed when the contract cannot be determined');
});

test('D-10 runtime: a placeholder completedSessionId fails the finalization, halts the run and is never ownership evidence', async () => {
  const host = makeHost({ stampedSessionId: 'unknown' });
  const runner = createLiveRunner(host);
  const { run } = await runner.run({ runSeed: 's', count: 5, confirmedWorldId: WORLD, mode: RUN_MODE.FINALIZE });
  const chargen = run.results.filter((r) => r.suite === SUITE.CHARGEN);
  assert.equal(chargen[0].status, STATUS.FAIL);
  assert.equal(chargen[0].reason, 'FAIL_FINALIZATION');
  assert.equal(chargen[0].certification, null);
  assert.ok(chargen[0].findings.some((f) => f.id === 'D-10'));
  assert.deepEqual(chargen.slice(1).map((r) => r.reason), ['SAFETY_STOP', 'SAFETY_STOP', 'SAFETY_STOP', 'SAFETY_STOP']);
  assert.equal(host.world.size, 1, 'only one actor of unprovable ownership was created');
  const c = await runner.cleanup(run.runId, { policy: 'all-owned', retainFailures: false, confirmedWorldId: WORLD });
  assert.equal(c.deleted.length, 0, 'tag + ledger alone are not enough without a real session id');
  assert.ok(c.kept.every((k) => k.ownership === OWNERSHIP.UNPROVEN));
});

test('cleanup deletes only OWNED_TAGGED actors of passed scenarios under an explicit policy; default policy deletes nothing', async () => {
  const host = makeHost({ stampedSessionId: 'session' });
  const runner = createLiveRunner(host);
  const { run } = await runner.run({ runSeed: 's', count: 5, confirmedWorldId: WORLD, mode: RUN_MODE.FINALIZE });
  host.world.set('foreign', { id: 'foreign', name: 'Playtest A-099', flags: {}, system: { progression: { completedSessionId: 'x' } } });
  const none = await runner.cleanup(run.runId, { confirmedWorldId: WORLD });
  assert.equal(none.deleted.length, 0);
  const passed = await runner.cleanup(run.runId, { policy: 'passed-only', confirmedWorldId: WORLD });
  assert.equal(passed.deleted.length, 5);
  assert.ok(host.world.has('foreign'), 'an unclaimed actor is never touched, whatever its name');
  const scan = runner.recoveryScan();
  assert.ok(scan.suspects.some((s) => s.actorId === 'foreign' && s.ownership === 'UNPROVEN'));
});

test('crash window: an untagged actor the ledger finalized is QUARANTINED, never deletable', () => {
  const ledger = createLedger({ runId: 'r1' });
  ledger.append(LEDGER_EVENT.FINALIZE_REQUESTED, { scenarioId: 'A-001', sessionId: 'sess-9' });
  ledger.append(LEDGER_EVENT.FINALIZE_RESULT, { scenarioId: 'A-001', sessionId: 'sess-9', actorId: 'a1', success: true });
  assert.equal(classifyActor({ id: 'a1', tag: null, completedSessionId: 'sess-9' }, ledger).ownership, OWNERSHIP.QUARANTINED_UNTAGGED);
  assert.equal(classifyActor({ id: 'a1', tag: null, completedSessionId: 'unknown' }, ledger).ownership, OWNERSHIP.UNPROVEN);
  assert.equal(isSessionEvidence('unknown'), false);
  assert.equal(isSessionEvidence('sess-9'), true);
});

test('stop after current scenario: remaining slots are OPERATOR_STOPPED, never PASS', async () => {
  let done = 0;
  const { run } = await createLiveRunner(makeHost({ stampedSessionId: 'session' })).run({
    runSeed: 's', count: 5, confirmedWorldId: WORLD, mode: RUN_MODE.FINALIZE,
    shouldStop: () => done >= 2, onProgress: (p) => { if (p.status) done += 1; }
  });
  const chargen = run.results.filter((r) => r.suite === SUITE.CHARGEN);
  assert.deepEqual(chargen.map((r) => r.status), [STATUS.PASS, STATUS.PASS, STATUS.SKIPPED, STATUS.SKIPPED, STATUS.SKIPPED]);
  assert.deepEqual(chargen.slice(2).map((r) => r.reason), ['OPERATOR_STOPPED', 'OPERATOR_STOPPED', 'OPERATOR_STOPPED']);
});

test('verify after reload refuses without a reload, then detects a persisted change', async () => {
  const host = makeHost({ stampedSessionId: 'session' });
  const runner = createLiveRunner(host);
  const { run } = await runner.run({ runSeed: 's', count: 5, confirmedWorldId: WORLD, mode: RUN_MODE.FINALIZE });
  const same = await runner.verifyAfterReload(run.runId);
  assert.equal(same.refused, true);
  host.reload();
  host.world.get('actor-2').system.hp.max = 31; // simulate a value that did not survive the round trip
  const v = await runner.verifyAfterReload(run.runId);
  assert.equal(v.refused, false);
  assert.equal(v.run.reloadVerification.status, 'FAIL');
  const r2 = v.run.results.find((r) => r.actorId === 'actor-2');
  assert.equal(r2.reason, 'FAIL_PERSISTENCE');
  assert.equal(v.run.results.find((r) => r.actorId === 'actor-1').status, STATUS.PASS);
});

test('export bundles results, traces and the ledger', async () => {
  const runner = createLiveRunner(makeHost({ stampedSessionId: 'session' }));
  const { run } = await runner.run({ runSeed: 's', count: 5, confirmedWorldId: WORLD, mode: RUN_MODE.FINALIZE });
  const bundle = runner.exportRun(run.runId);
  assert.equal(Object.keys(bundle.traces).length, 5);
  assert.ok(bundle.ledger.length >= 25);
});

test('live helpers: control selectors, busy detection, preview-vs-persisted and snapshot comparison', () => {
  assert.equal(controlSelector('commit-item', { itemId: 'abc' }), '[data-action="commit-item"][data-item-id="abc"]');
  assert.equal(controlSelector(null, { ability: 'str', delta: '1' }), '[data-ability="str"][data-delta="1"]');
  assert.deepEqual(shellBusy({ isProcessing: false, renderScheduler: {} }, null), { busy: false, why: [] });
  assert.deepEqual(shellBusy({ isProcessing: true, _autoAdvanceTimer: 1, renderScheduler: { _pending: {} } }, { hasPendingDialog: () => true }).why, ['isProcessing', 'autoAdvanceScheduled', 'renderPending', 'dialogOpen']);
  const claims = previewVsPersisted({ level: 1, featNames: ['a', 'b'] }, { level: 1, featNames: ['b'] });
  assert.equal(claims.find((c) => c.id === 'persist.feats').passed, false);
  assert.equal(claims.find((c) => c.id === 'persist.level').passed, true);
  assert.equal(claims.find((c) => c.id === 'persist.hp-max').passed, null);
  assert.deepEqual(compareSnapshots({ a: 1, b: [1] }, { a: 1, b: [1] }), { identical: true, differences: [] });
  assert.equal(compareSnapshots({ a: 1 }, { a: 2 }).differences[0].key, 'a');
});

test('exported run imports and renders; tampered bundles are rejected, never repaired', async () => {
  const { mkdtempSync, readFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { validateBundle, bundleToRun } = await import('../tools/playtest-bot/report/import-run.mjs');
  const { writeRun } = await import('../tools/playtest-bot/report/reporter.mjs');
  const runner = createLiveRunner(makeHost({ stampedSessionId: 'session' }));
  const { run } = await runner.run({ runSeed: 's', count: 5, confirmedWorldId: WORLD, mode: RUN_MODE.FINALIZE });
  const bundle = JSON.parse(JSON.stringify(runner.exportRun(run.runId)));
  assert.deepEqual(validateBundle(bundle), []);
  const dir = mkdtempSync(join(tmpdir(), 'playtest-import-'));
  try {
    writeRun(bundleToRun(bundle), dir);
    const md = readFileSync(join(dir, 'report.md'), 'utf8');
    assert.match(md, /Layer \*\*FAST\*\*/);
    assert.match(md, /Reload verification: \*\*PENDING\*\*/);
    assert.equal(JSON.parse(readFileSync(join(dir, 'run.json'), 'utf8')).results.length, run.results.length);
  } finally { rmSync(dir, { recursive: true, force: true }); }

  const missing = { ...bundle, results: bundle.results.slice(1) };
  assert.ok(validateBundle(missing).some((p) => /missing A-001/.test(p)));
  const wrongLayer = { ...bundle, results: bundle.results.map((r, i) => (i === 0 ? { ...r, certification: 'UI_TESTED' } : r)) };
  assert.ok(validateBundle(wrongLayer).some((p) => /cannot be granted by layer FAST/.test(p)));
  const probeCert = { ...bundle, mode: 'probe' };
  assert.ok(validateBundle(probeCert).some((p) => /probe runs never certify/.test(p)));
});

test('in-client modules import nothing Node-only (they must load in the Foundry browser client)', async () => {
  const { readFileSync } = await import('node:fs');
  const { dirname, resolve } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const start = fileURLToPath(new URL('../tools/playtest-bot/live/qa-console.mjs', import.meta.url));
  const seen = new Set();
  const queue = [start];
  while (queue.length) {
    const file = queue.shift();
    if (seen.has(file)) continue;
    seen.add(file);
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)) {
      const spec = m[1];
      assert.ok(!spec.startsWith('node:'), `${file} statically imports ${spec}`);
      if (spec.startsWith('.')) queue.push(resolve(dirname(file), spec));
    }
  }
  assert.ok(seen.size >= 10, `walked ${seen.size} modules`);
});
