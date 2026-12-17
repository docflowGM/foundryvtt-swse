/**
 * Live (Fast Mode) runner — orchestrates Mode A chargen scenarios in an owner-operated Foundry v13 test world.
 *
 * TEST TOOLING ONLY. All Foundry access goes through an injected `host` (live/foundry-host.mjs in the client, a fake in
 * tests/playtest-bot-live-runner.test.mjs), so every safety rule below is tested offline:
 *
 *   1. Refuse before anything is launched unless the world guard passes (GM + typed confirmation of this world's id,
 *      plus the allowlist only when an allowlist file exists) AND the
 *      house-rule profile matches exactly (O-4; an UNCAPTURED profile refuses every run).
 *   2. Ledger before writes (O-2): SESSION_STARTED, then FINALIZE_REQUESTED is persisted BEFORE Confirm is pressed,
 *      FINALIZE_RESULT after. The ledger lives in the GM browser's localStorage, written synchronously.
 *   3. Tag after verification: the provenance flag is written through ActorEngine (host.tagActor) only after the
 *      post-finalize snapshot, so it cannot influence verified values. Actors left by a failed or indeterminate finalize
 *      are tagged too (they are in the ledger).
 *   4. Fixed denominators: every catalog slot appears in the run exactly once. Failures are never retried with other
 *      picks; a stop request lists the remaining slots as OPERATOR_STOPPED, never PASS.
 *   5. Cleanup deletes only OWNED_TAGGED actors (tag + ledger + real session id) under an explicit policy; failures are
 *      retained by default; QUARANTINED / UNPROVEN actors are never deleted.
 *
 * Modes: 'probe' walks every step and runs the read-only preflight but never presses Confirm (no world writes);
 * 'finalize' presses Confirm and verifies the persisted actor. Only 'finalize' can earn FOUNDRY_TESTED.
 */

import { buildCatalog, levelupPlaceholders } from '../core/catalog.mjs';
import { compareProfile, checkWorldGuard, nonDefaultSettings, resolveBaseline } from '../core/guards.mjs';
import { CLEANUP_POLICY, LEDGER_EVENT, canDelete, classifyActor, createLedger, isSessionEvidence, pendingRecoveries } from '../core/ledger.mjs';
import { createCoverage } from '../core/picker.mjs';
import { HASH_ID, PRNG_ID, fingerprint } from '../core/prng.mjs';
import { CERTIFICATION, EXECUTION_LAYER, RUN_SCHEMA, STATUS, SUITE, certificationFor, statusForReason } from '../core/scenario.mjs';
import { runChargenScenario } from '../drivers/chargen-driver.mjs';
import { runLevelupScenario } from '../drivers/levelup-driver.mjs';
import { checkLevelup, levelupEvidence } from '../oracle/levelup-oracle.mjs';
import { checkChargen } from '../oracle/chargen-oracle.mjs';
import { evidenceFromActor, evidenceFromPlan } from '../oracle/evidence.mjs';
import { actorView, compareSnapshots, levelupPreviewVsPersisted, persistedSnapshot, previewVsPersisted } from './live-verify.mjs';

export const STORAGE_PREFIX = 'swse-playtest';
export const RUN_MODE = Object.freeze({ PROBE: 'probe', FINALIZE: 'finalize' });

/** localStorage-backed run store. Ledger lines are appended synchronously, so they survive a crash or reload. */
export function createRunStore(storage) {
  const key = (...parts) => [STORAGE_PREFIX, ...parts].join(':');
  const read = (k, fallback) => { try { const v = storage.getItem(k); return v ? JSON.parse(v) : fallback; } catch { return fallback; } };
  return {
    listRuns() { return read(key('runs'), []); },
    saveRun(run) {
      storage.setItem(key('run', run.runId), JSON.stringify(run));
      const runs = read(key('runs'), []);
      if (!runs.includes(run.runId)) { runs.push(run.runId); storage.setItem(key('runs'), JSON.stringify(runs)); }
    },
    loadRun(runId) { return read(key('run', runId), null); },
    ledgerLines(runId) { return read(key('ledger', runId), []); },
    appendLedger(runId, entry) {
      const lines = read(key('ledger', runId), []);
      lines.push(entry);
      storage.setItem(key('ledger', runId), JSON.stringify(lines));
    },
    saveTrace(runId, scenarioId, trace) {
      try { storage.setItem(key('trace', runId, scenarioId), JSON.stringify(trace)); return true; } catch { return false; }
    },
    loadTrace(runId, scenarioId) { return read(key('trace', runId, scenarioId), null); }
  };
}

/** A ledger whose append() persists the entry before returning. */
export function createPersistentLedger(runId, store) {
  const ledger = createLedger({ runId });
  ledger.load(store.ledgerLines(runId));
  const append = ledger.append.bind(ledger);
  ledger.append = (event, data) => {
    const entry = append(event, { ...data, at: new Date().toISOString() });
    store.appendLedger(runId, entry);
    return entry;
  };
  return ledger;
}

const slimResult = (r) => {
  const { trace, plan, session, preflight, ...rest } = r;
  return { ...rest, preflight: preflight ? { ok: preflight.ok, planValid: preflight.planValid, prereqOk: preflight.prereqOk, planErrors: preflight.planErrors, prereqErrors: preflight.prereqErrors } : null };
};

export function createLiveRunner(host) {
  const store = createRunStore(host.storage);

  async function checks({ confirmedWorldId, mode, sessionBaseline = null }) {
    const environment = await host.environment();
    const allowlist = await host.loadAllowlist();
    const guard = checkWorldGuard({ worldId: environment.worldId, isGM: host.isGM(), allowlist, confirmedWorldId, dryRun: mode === RUN_MODE.PROBE });
    const committed = await host.loadProfile();
    const { profile, source: profileSource } = resolveBaseline({ committed, sessionBaseline });
    const houseRules = await host.houseRules();
    const profileCheck = profile
      ? compareProfile(profile, houseRules)
      : { matches: false, reason: 'house rules have not been scanned (the QA Console scans them when it opens) and no baseline profile is committed', differences: [] };
    const defaults = host.houseRuleDefaults ? await host.houseRuleDefaults() : null;
    const nonDefault = defaults ? nonDefaultSettings(houseRules, defaults) : null;
    const problems = [...guard.problems];
    if (!profileCheck.matches) problems.push(`house rules: ${profileCheck.reason}${profileSource === 'session-scan' ? ' since the console scanned them (press "Rescan house rules" if the change was intended)' : ''}`);
    // Owner direction (D-10): no live finalization while the shell hands the finalizer a placeholder session id.
    // Fails closed when the contract cannot be determined. Probe mode (no Confirm) is unaffected.
    let sessionContract = null;
    if (mode === RUN_MODE.FINALIZE) {
      sessionContract = host.sessionIdContract ? await host.sessionIdContract() : { ok: false, evidence: 'host cannot determine the session-id contract' };
      if (!sessionContract.ok) problems.push(`finalization session-id contract (D-10): ${sessionContract.evidence}`);
    }
    return { ok: problems.length === 0, problems, guard, profileCheck, sessionContract, profile, profileSource, profileId: profile?.profileId ?? null, profileFingerprint: profile?.fingerprint ?? null, houseRulesFingerprint: fingerprint(houseRules), nonDefault, environment };
  }

  async function verifyFinalized({ scenario, result, fin, oracleSource, ledger }) {
    const actor = host.getActor(fin.actorId);
    const view = actorView(actor);
    const persisted = evidenceFromActor(view);
    const preview = evidenceFromPlan({ plan: result.plan, trace: result.trace });
    persisted.credits = preview.credits; // the roll itself is only observable in the trace
    const persistence = previewVsPersisted(preview, persisted);
    const oracle = checkChargen({ scenario, evidence: persisted, source: oracleSource });
    const sheet = await host.reopenSheet(actor);
    const snapshot = persistedSnapshot(view, persisted);
    ledger.append(LEDGER_EVENT.VERIFIED, { scenarioId: scenario.scenarioId, actorId: fin.actorId });
    return { persistence, oracle, sheet, snapshot };
  }

  async function tag(actor, { runId, scenario, sessionId, ledger }) {
    const value = { runId, scenarioId: scenario.scenarioId, fixtureId: scenario.scenarioId, mode: EXECUTION_LAYER.FAST, sessionId };
    await host.tagActor(actor, value);
    ledger.append(LEDGER_EVENT.TAGGED, { scenarioId: scenario.scenarioId, actorId: actor.id });
  }

  async function runOne({ runId, mode, scenario, coverage, env, ledger, oracleSource }) {
    const featChoiceRegistry = host.featChoiceRegistryState();
    env.beginScenario(scenario.seed);
    const port = host.createPort(env);
    ledger.append(LEDGER_EVENT.SESSION_STARTED, { scenarioId: scenario.scenarioId, sessionId: null });
    const result = await runChargenScenario({ scenario, port, env, coverage });
    result.findings = [];
    result.mode = mode;
    const sessionId = port.session?.sessionId ?? null;

    if (result.status === STATUS.PASS && mode === RUN_MODE.PROBE) {
      result.status = statusForReason('PROBE_NO_FINALIZE');
      result.reason = 'PROBE_NO_FINALIZE';
      result.detail = 'probe mode: every step completed and the preflight passed; Confirm was not pressed';
      await port.close();
    } else if (result.status === STATUS.PASS) {
      ledger.append(LEDGER_EVENT.FINALIZE_REQUESTED, { scenarioId: scenario.scenarioId, sessionId });
      let fin;
      try {
        fin = await port.finalize({ getWorldActor: (id) => host.getActor(id) });
      } catch (err) {
        fin = { success: false, actorId: port.actor?.id ?? null, error: `${err?.name ?? 'Error'}: ${err?.message ?? err}`, threw: true };
      }
      ledger.append(LEDGER_EVENT.FINALIZE_RESULT, { scenarioId: scenario.scenarioId, sessionId, actorId: fin.actorId ?? null, success: fin.success === true, stampedSessionId: fin.stampedSessionId ?? null });
      result.finalize = fin;
      result.actorId = fin.actorId ?? null;
      const placeholderStamp = fin.success === true && !isSessionEvidence(fin.stampedSessionId);
      if (placeholderStamp) {
        result.findings.push({ id: 'D-10', detail: `system.progression.completedSessionId stamped ${JSON.stringify(fin.stampedSessionId)} (canonical session ${sessionId}); the duplicate-finalization guard and acquisition provenance cannot identify this session` });
        result.safetyStop = true;
      }
      const worldActor = fin.actorId ? host.getActor(fin.actorId) : null;
      if (placeholderStamp) {
        // Owner direction: a finalization without a real completed session id is never classified as successful, and
        // its actor can never be proven owned. Tag it (it is in the ledger) and stop the run.
        result.status = statusForReason('FAIL_FINALIZATION');
        result.reason = 'FAIL_FINALIZATION';
        result.detail = `finalized without a valid completed session id (${JSON.stringify(fin.stampedSessionId)}); defect D-10`;
        if (worldActor) await tag(worldActor, { runId, scenario, sessionId, ledger });
      } else if (!fin.success) {
        result.status = statusForReason('FAIL_FINALIZATION');
        result.reason = 'FAIL_FINALIZATION';
        result.detail = fin.error ?? `finalization did not complete (worldActorExists=${!!fin.worldActorExists}, completedFlag=${JSON.stringify(fin.completedFlag ?? null)})`;
        if (worldActor) await tag(worldActor, { runId, scenario, sessionId, ledger });
      } else {
        const v = await verifyFinalized({ scenario, result, fin, oracleSource, ledger });
        result.persistence = v.persistence;
        result.oracle = v.oracle;
        result.sheet = v.sheet;
        result.snapshot = v.snapshot;
        await tag(worldActor, { runId, scenario, sessionId, ledger });
        const persistFail = v.persistence.filter((c) => c.passed === false);
        if (persistFail.length) {
          result.status = statusForReason('FAIL_PERSISTENCE');
          result.reason = 'FAIL_PERSISTENCE';
          result.detail = persistFail.map((c) => `${c.id}: preview ${JSON.stringify(c.expected)}, persisted ${JSON.stringify(c.actual)}`).join('; ');
        } else if (v.oracle.failures.length) {
          result.status = statusForReason('FAIL_MECHANICS');
          result.reason = 'FAIL_MECHANICS';
          result.detail = v.oracle.failures.map((f) => `${f.id}: expected ${JSON.stringify(f.expected)}, actual ${JSON.stringify(f.actual)}`).join('; ');
        } else if (!v.sheet.ok) {
          result.status = statusForReason('FAIL_PERSISTENCE');
          result.reason = 'FAIL_PERSISTENCE';
          result.detail = `sheet reopen failed: ${v.sheet.error}`;
        }
      }
    } else {
      await port.close(); // abandoned transient draft: no world document exists before Confirm
    }

    const envSummary = env.endScenario();
    result.environmentEvidence = {
      diceSeeded: envSummary.diceSeeded,
      diceCalls: envSummary.diceCalls,
      dialogs: envSummary.dialogs,
      unansweredDialogs: envSummary.unansweredDialogs,
      notifications: envSummary.notifications,
      consoleErrorCount: envSummary.consoleErrors.length,
      consoleErrorKinds: [...new Set(envSummary.consoleErrors.map((e) => e.slice(0, 120)))].slice(0, 20),
      pageErrors: envSummary.pageErrors,
      featChoiceRegistry,
      routes: port.routeSummary?.() ?? null
    };
    if (result.status === STATUS.PASS && envSummary.pageErrors.length) {
      result.status = statusForReason('FAIL_RUNTIME_ERROR');
      result.reason = 'FAIL_RUNTIME_ERROR';
      result.detail = envSummary.pageErrors.map((e) => `${e.type}: ${e.message}`).join('; ');
    }
    result.startingClass = scenario.intent.startingClass;
    result.label = scenario.intent.startingClass;
    result.seed = scenario.seed;
    result.species = result.session?.species?.speciesName ?? result.session?.species?.name ?? null;
    result.layer = EXECUTION_LAYER.FAST;
    result.certification = mode === RUN_MODE.FINALIZE ? certificationFor(EXECUTION_LAYER.FAST, result.status) : null;
    return result;
  }

  async function runOneLevelup({ runId, scenario, coverage, env, ledger, actor }) {
    const before = actorView(actor);
    env.beginScenario(scenario.seed);
    const port = host.createPort(env, { kind: 'levelup', actor, intent: scenario.intent });
    ledger.append(LEDGER_EVENT.SESSION_STARTED, { scenarioId: scenario.scenarioId, sessionId: null, actorId: actor.id });
    const result = await runLevelupScenario({ scenario, port, env, coverage });
    result.findings = [];
    result.mode = RUN_MODE.FINALIZE;
    result.actorId = actor.id;
    const sessionId = port.session?.sessionId ?? null;
    if (result.status === STATUS.PASS) {
      ledger.append(LEDGER_EVENT.FINALIZE_REQUESTED, { scenarioId: scenario.scenarioId, sessionId, actorId: actor.id });
      let fin;
      try {
        fin = await port.finalize({ getWorldActor: (id) => host.getActor(id) });
      } catch (err) {
        fin = { success: false, actorId: actor.id, error: `${err?.name ?? 'Error'}: ${err?.message ?? err}`, threw: true };
      }
      ledger.append(LEDGER_EVENT.FINALIZE_RESULT, { scenarioId: scenario.scenarioId, sessionId, actorId: actor.id, success: fin.success === true, stampedSessionId: fin.stampedSessionId ?? null });
      result.finalize = fin;
      const worldActor = host.getActor(actor.id);
      const retag = async () => {
        const prior = worldActor?.flags?.['foundryvtt-swse']?.playtest ?? {};
        await host.tagActor(worldActor, { ...prior, lastScenarioId: scenario.scenarioId, lastSessionId: sessionId });
        ledger.append(LEDGER_EVENT.TAGGED, { scenarioId: scenario.scenarioId, actorId: actor.id });
      };
      if (fin.success === true && !isSessionEvidence(fin.stampedSessionId)) {
        result.findings.push({ id: 'D-10', detail: `completedSessionId stamped ${JSON.stringify(fin.stampedSessionId)} (session ${sessionId})` });
        result.safetyStop = true;
        result.status = statusForReason('FAIL_FINALIZATION');
        result.reason = 'FAIL_FINALIZATION';
        result.detail = 'level-up finalized without a valid completed session id (D-10)';
        if (worldActor) await retag();
      } else if (!fin.success) {
        result.status = statusForReason('FAIL_FINALIZATION');
        result.reason = 'FAIL_FINALIZATION';
        result.detail = fin.error ?? `level-up finalization did not complete (completedFlag=${JSON.stringify(fin.completedFlag ?? null)}, markerIsThisSession=${fin.markerIsThisSession})`;
        if (worldActor) await retag();
      } else {
        const after = actorView(worldActor);
        result.persistence = levelupPreviewVsPersisted(result.plan, before, after);
        result.oracle = checkLevelup({ scenario, before: levelupEvidence(before), after: levelupEvidence(after) });
        result.sheet = await host.reopenSheet(worldActor);
        result.snapshot = persistedSnapshot(after, evidenceFromActor(after));
        ledger.append(LEDGER_EVENT.VERIFIED, { scenarioId: scenario.scenarioId, actorId: actor.id });
        await retag();
        const persistFail = result.persistence.filter((c) => c.passed === false);
        if (persistFail.length) {
          result.status = statusForReason('FAIL_PERSISTENCE');
          result.reason = 'FAIL_PERSISTENCE';
          result.detail = persistFail.map((c) => `${c.id}: preview ${JSON.stringify(c.expected)}, persisted ${JSON.stringify(c.actual)}`).join('; ');
        } else if (result.oracle.failures.length) {
          result.status = statusForReason('FAIL_MECHANICS');
          result.reason = 'FAIL_MECHANICS';
          result.detail = result.oracle.failures.map((f) => `${f.id}: expected ${JSON.stringify(f.expected)}, actual ${JSON.stringify(f.actual)}`).join('; ');
        } else if (!result.sheet.ok) {
          result.status = statusForReason('FAIL_PERSISTENCE');
          result.reason = 'FAIL_PERSISTENCE';
          result.detail = `sheet reopen failed: ${result.sheet.error}`;
        }
      }
    } else {
      await port.close(); // nothing was confirmed: the actor is unchanged
    }
    const envSummary = env.endScenario();
    result.environmentEvidence = {
      diceSeeded: envSummary.diceSeeded,
      diceCalls: envSummary.diceCalls,
      dialogs: envSummary.dialogs,
      unansweredDialogs: envSummary.unansweredDialogs,
      notifications: envSummary.notifications,
      consoleErrorCount: envSummary.consoleErrors.length,
      pageErrors: envSummary.pageErrors,
      routes: port.routeSummary?.() ?? null
    };
    if (result.status === STATUS.PASS && envSummary.pageErrors.length) {
      result.status = statusForReason('FAIL_RUNTIME_ERROR');
      result.reason = 'FAIL_RUNTIME_ERROR';
      result.detail = envSummary.pageErrors.map((e) => `${e.type}: ${e.message}`).join('; ');
    }
    result.label = `${scenario.intent.sourceScenarioId} L${scenario.intent.fromLevel}->${scenario.intent.toLevel} ${scenario.intent.track}${scenario.intent.takeNewClassThisLevel ? ' (new class)' : ''}`;
    result.intent = scenario.intent;
    result.seed = scenario.seed;
    result.startingClass = scenario.intent.startingClass;
    result.layer = EXECUTION_LAYER.FAST;
    result.certification = certificationFor(EXECUTION_LAYER.FAST, result.status);
    return result;
  }

  const runner = {
    store,
    checks,

    /**
     * Run the chargen slots of a catalog. `scenarioIds` limits execution (replay / rerun-failures); every other slot is
     * still listed as SKIPPED so the denominator stays fixed.
     */
    async run({ runSeed, count, confirmedWorldId, mode = RUN_MODE.PROBE, scenarioIds = null, shouldStop = () => false, onProgress = () => {}, runId = null, sessionBaseline = null }) {
      if (!Object.values(RUN_MODE).includes(mode)) throw new Error(`unknown mode ${mode}`);
      const pre = await checks({ confirmedWorldId, mode, sessionBaseline });
      if (!pre.ok) return { refused: true, problems: pre.problems, checks: pre };

      await host.prime?.();
      const catalog = buildCatalog({ runSeed, count });
      const started = Date.now();
      const id = runId ?? `fast-${mode}-${runSeed}-${count}-${new Date(started).toISOString().replace(/[:.]/g, '-')}`;
      const ledger = createPersistentLedger(id, store);
      const coverage = createCoverage();
      const env = host.createEnvironment().install();
      const oracleSource = await host.loadOracleSource();
      const recovery = runner.recoveryScan();
      const results = [];
      const pageLoad = host.pageLoadId();
      const base = {
        schema: RUN_SCHEMA,
        runId: id,
        mode,
        layer: EXECUTION_LAYER.FAST,
        certificationGranted: mode === RUN_MODE.FINALIZE ? CERTIFICATION.FOUNDRY_TESTED : null,
        environment: { ...pre.environment, prng: PRNG_ID, hash: HASH_ID, houseRuleProfile: { source: pre.profileSource, profileId: pre.profileId, fingerprint: pre.profileFingerprint, worldFingerprint: pre.houseRulesFingerprint, nonDefault: pre.nonDefault }, attributeMethods: 'point-buy (O-3); species-fixed when the species requires it' },
        catalog: { runSeed: catalog.runSeed, count: catalog.count, denominators: catalog.denominators, fingerprint: catalog.fingerprint, coverageTargets: catalog.coverageTargets },
        houseRuleBaseline: pre.profile,
        recoveryAtStart: recovery,
        startedAt: new Date(started).toISOString(),
        pageLoadId: pageLoad
      };
      try {
        let stopped = false;
        let safetyStop = null;
        let houseRuleDrift = null;
        for (const scenario of catalog.suites[SUITE.CHARGEN]) {
          if (scenarioIds && !scenarioIds.includes(scenario.scenarioId)) {
            results.push({ scenarioId: scenario.scenarioId, suite: SUITE.CHARGEN, seed: scenario.seed, label: scenario.intent.startingClass, startingClass: scenario.intent.startingClass, status: STATUS.SKIPPED, reason: 'NOT_SELECTED', detail: 'not selected for this run', layer: EXECUTION_LAYER.FAST, certification: null });
            continue;
          }
          if (safetyStop) {
            results.push({ scenarioId: scenario.scenarioId, suite: SUITE.CHARGEN, seed: scenario.seed, label: scenario.intent.startingClass, startingClass: scenario.intent.startingClass, status: statusForReason('SAFETY_STOP'), reason: 'SAFETY_STOP', detail: `run halted after ${safetyStop}: no further actors are created while ownership cannot be proven`, layer: EXECUTION_LAYER.FAST, certification: null });
            continue;
          }
          if (stopped || shouldStop()) {
            stopped = true;
            results.push({ scenarioId: scenario.scenarioId, suite: SUITE.CHARGEN, seed: scenario.seed, label: scenario.intent.startingClass, startingClass: scenario.intent.startingClass, status: statusForReason('OPERATOR_STOPPED'), reason: 'OPERATOR_STOPPED', detail: 'stopped by the operator before this scenario', layer: EXECUTION_LAYER.FAST, certification: null });
            continue;
          }
          if (!houseRuleDrift && fingerprint(await host.houseRules()) !== pre.profileFingerprint) houseRuleDrift = scenario.scenarioId;
          if (houseRuleDrift) {
            results.push({ scenarioId: scenario.scenarioId, suite: SUITE.CHARGEN, seed: scenario.seed, label: scenario.intent.startingClass, startingClass: scenario.intent.startingClass, status: statusForReason('HOUSE_RULE_PROFILE_MISMATCH'), reason: 'HOUSE_RULE_PROFILE_MISMATCH', detail: `house rules changed during the run (detected before ${houseRuleDrift}); no further scenarios run against a different configuration`, layer: EXECUTION_LAYER.FAST, certification: null });
            continue;
          }
          if (ledger.isCommitted(scenario.scenarioId)) {
            results.push({ scenarioId: scenario.scenarioId, suite: SUITE.CHARGEN, seed: scenario.seed, label: scenario.intent.startingClass, startingClass: scenario.intent.startingClass, status: STATUS.SKIPPED, reason: 'ALREADY_COMMITTED', detail: 'this run already finalized the scenario; it is never finalized twice', layer: EXECUTION_LAYER.FAST, certification: null });
            continue;
          }
          onProgress({ scenarioId: scenario.scenarioId, index: results.length, total: catalog.suites[SUITE.CHARGEN].length });
          const r = await runOne({ runId: id, mode, scenario, coverage, env, ledger, oracleSource });
          r.traceStored = store.saveTrace(id, r.scenarioId, r.trace);
          if (r.safetyStop) safetyStop = `${r.scenarioId} (D-10)`;
          results.push(r);
          store.saveRun({ ...base, results: results.map(slimResult), partial: true });
          onProgress({ scenarioId: scenario.scenarioId, index: results.length, total: catalog.suites[SUITE.CHARGEN].length, status: r.status, reason: r.reason });
        }
      } finally {
        env.uninstall();
      }
      const run = {
        ...base,
        finalCoverage: coverage.snapshot(),
        results: [...results, ...levelupPlaceholders(catalog, results, { layer: EXECUTION_LAYER.FAST, detail: 'level-up driver not run in this pass (Mode B pilot follows the chargen pilot)' })],
        reloadVerification: mode === RUN_MODE.FINALIZE ? { status: 'PENDING', detail: 'reload the world, reopen the QA Console and run "Verify after reload"' } : { status: 'NOT_APPLICABLE' },
        durationMs: Date.now() - started
      };
      store.saveRun({ ...run, results: run.results.map(slimResult) });
      return { refused: false, run };
    },

    /**
     * Mode B: advance the actors a stored chargen run created, one real LevelupShell session per catalog slot, in level
     * order per actor. Continues the same run (same ledger, same fixed level-up slots). Finalize mode only: there is no
     * level-up "probe" because each later level needs the previous one persisted.
     * @param {{ runId: string, suites?: string[], confirmedWorldId: string, scenarioIds?: string[]|null, shouldStop?: Function, onProgress?: Function }} args
     */
    async runLevelup({ runId, suites = [SUITE.LEVELUP_BASE], confirmedWorldId, scenarioIds = null, shouldStop = () => false, onProgress = () => {}, sessionBaseline = null }) {
      const run = store.loadRun(runId);
      if (!run) return { refused: true, problems: [`no stored run ${runId}`] };
      // The actors were created under the chargen run's house rules: level-ups must run under the same configuration.
      const pre = await checks({ confirmedWorldId, mode: RUN_MODE.FINALIZE, sessionBaseline: run.houseRuleBaseline ?? sessionBaseline });
      if (!pre.ok) return { refused: true, problems: pre.problems, checks: pre };
      if (run.mode !== RUN_MODE.FINALIZE) return { refused: true, problems: ['level-up needs a finalize-mode chargen run (probe runs created no actors)'] };
      await host.prime?.();
      const catalog = buildCatalog({ runSeed: run.catalog.runSeed, count: run.catalog.count });
      if (catalog.fingerprint !== run.catalog.fingerprint) return { refused: true, problems: ['catalog fingerprint differs from the stored run (catalog code changed)'] };
      const ledger = createPersistentLedger(runId, store);
      const coverage = createCoverage(run.finalCoverage ?? {});
      const env = host.createEnvironment().install();
      const started = Date.now();
      const byId = new Map(run.results.map((r) => [r.scenarioId, r]));
      const blocked = new Map();
      let safetyStop = null;
      let stopped = false;
      let houseRuleDrift = null;
      const out = [];
      const slot = (scenario, suite, status, reason, detail) => ({ scenarioId: scenario.scenarioId, suite, seed: scenario.seed, intent: scenario.intent, startingClass: scenario.intent.startingClass, label: `${scenario.intent.sourceScenarioId} L${scenario.intent.fromLevel}->${scenario.intent.toLevel} ${scenario.intent.track}${scenario.intent.takeNewClassThisLevel ? ' (new class)' : ''}`, status, reason, detail, layer: EXECUTION_LAYER.FAST, certification: null });
      try {
        for (const suite of suites) {
          for (const scenario of catalog.suites[suite]) {
            const src = scenario.intent.sourceScenarioId;
            const source = byId.get(src);
            const label = `${src} L${scenario.intent.fromLevel}->${scenario.intent.toLevel}`;
            if (scenarioIds && !scenarioIds.includes(scenario.scenarioId)) continue;
            if (ledger.isCommitted(scenario.scenarioId)) {
              // Already finalized by an earlier pass of this run: never finalized twice, and its stored result stands.
              if (byId.get(scenario.scenarioId)?.status !== STATUS.PASS) blocked.set(src, scenario.scenarioId);
              continue;
            }
            if (safetyStop) { out.push(slot(scenario, suite, statusForReason('SAFETY_STOP'), 'SAFETY_STOP', `run halted after ${safetyStop}`)); continue; }
            if (stopped || shouldStop()) { stopped = true; out.push(slot(scenario, suite, statusForReason('OPERATOR_STOPPED'), 'OPERATOR_STOPPED', 'stopped by the operator before this transition')); continue; }
            if (!houseRuleDrift && fingerprint(await host.houseRules()) !== pre.profileFingerprint) houseRuleDrift = scenario.scenarioId;
            if (houseRuleDrift) { out.push(slot(scenario, suite, statusForReason('HOUSE_RULE_PROFILE_MISMATCH'), 'HOUSE_RULE_PROFILE_MISMATCH', `house rules changed during the run (detected before ${houseRuleDrift})`)); continue; }
            if (source?.status !== STATUS.PASS || !source?.actorId) { out.push(slot(scenario, suite, statusForReason('BLOCKED_UPSTREAM'), 'BLOCKED_UPSTREAM', `chargen ${src} did not pass`)); continue; }
            if (blocked.has(src)) { out.push(slot(scenario, suite, statusForReason('BLOCKED_UPSTREAM'), 'BLOCKED_UPSTREAM', `earlier transition ${blocked.get(src)} did not pass`)); continue; }
            const actor = host.getActor(source.actorId);
            if (!actor) { blocked.set(src, scenario.scenarioId); out.push(slot(scenario, suite, statusForReason('FAIL_PERSISTENCE'), 'FAIL_PERSISTENCE', `actor ${source.actorId} of ${src} no longer exists`)); continue; }
            const level = Number(actor.system?.level ?? 0);
            if (level !== scenario.intent.fromLevel) {
              blocked.set(src, scenario.scenarioId);
              out.push(slot(scenario, suite, statusForReason('BLOCKED_ENVIRONMENT'), 'BLOCKED_ENVIRONMENT', `actor is level ${level}, slot starts at level ${scenario.intent.fromLevel} (edited outside the run?)`));
              continue;
            }
            onProgress({ scenarioId: scenario.scenarioId, label });
            const r = await runOneLevelup({ runId, scenario, coverage, env, ledger, actor });
            r.suite = suite;
            r.traceStored = store.saveTrace(runId, r.scenarioId, r.trace);
            if (r.safetyStop) safetyStop = `${r.scenarioId} (D-10)`;
            if (r.status !== STATUS.PASS) blocked.set(src, scenario.scenarioId);
            out.push(r);
            onProgress({ scenarioId: scenario.scenarioId, label, status: r.status, reason: r.reason });
          }
        }
      } finally {
        env.uninstall();
      }
      // Merge into the stored run: every catalog slot keeps exactly one result.
      const updated = new Map(out.map((r) => [r.scenarioId, slimResult(r)]));
      run.results = run.results.map((r) => updated.get(r.scenarioId) ?? r);
      run.levelupRuns = [...(run.levelupRuns ?? []), { suites, startedAt: new Date(started).toISOString(), durationMs: Date.now() - started, ran: out.length, pageLoadId: host.pageLoadId() }];
      run.pageLoadId = host.pageLoadId();
      run.reloadVerification = { status: 'PENDING', detail: 'reload the world, reopen the QA Console and run "Verify after reload"' };
      store.saveRun(run);
      return { refused: false, run, ran: out };
    },

    /**
     * Re-read every verified actor after a world reload and compare with its post-finalize snapshot. Refuses when the
     * page was not actually reloaded since the run.
     */
    async verifyAfterReload(runId) {
      const run = store.loadRun(runId);
      if (!run) return { refused: true, problems: [`no stored run ${runId}`] };
      if (run.pageLoadId === host.pageLoadId()) return { refused: true, problems: ['the world has not been reloaded since this run; reload first so persistence is read from the server'] };
      const checked = [];
      // An actor that was levelled up has one snapshot per transition; only its latest describes the current state.
      const latest = new Map();
      for (const r of run.results) if (r.snapshot && r.actorId) latest.set(r.actorId, r);
      for (const r of latest.values()) {
        const actor = host.getActor(r.actorId);
        if (!actor) {
          checked.push({ scenarioId: r.scenarioId, actorId: r.actorId, identical: false, differences: [{ key: 'actor', before: 'present', after: 'missing' }] });
        } else {
          const view = actorView(actor);
          const cmp = compareSnapshots(r.snapshot, persistedSnapshot(view, evidenceFromActor(view)));
          checked.push({ scenarioId: r.scenarioId, actorId: r.actorId, ...cmp });
        }
        const c = checked.at(-1);
        if (!c.identical && r.status === STATUS.PASS) {
          r.status = statusForReason('FAIL_PERSISTENCE');
          r.reason = 'FAIL_PERSISTENCE';
          r.detail = `after reload: ${c.differences.map((d) => d.key).join(', ')} changed`;
          r.certification = null;
        }
      }
      run.reloadVerification = { status: checked.every((c) => c.identical) ? 'PASS' : 'FAIL', checkedAt: new Date().toISOString(), pageLoadId: host.pageLoadId(), checked };
      store.saveRun(run);
      return { refused: false, run, checked };
    },

    /** Classify world actors against every stored run ledger. Never mutates anything. */
    recoveryScan() {
      const actors = host.listActors();
      const out = { pending: [], claimed: [], suspects: [] };
      const claimedIds = new Set();
      for (const runId of store.listRuns()) {
        const ledger = createLedger({ runId });
        ledger.load(store.ledgerLines(runId));
        for (const p of pendingRecoveries(ledger)) out.pending.push({ runId, ...p });
        for (const a of actors) {
          const c = classifyActor({ id: a.id, tag: a.flags?.['foundryvtt-swse']?.playtest ?? null, completedSessionId: a.system?.progression?.completedSessionId ?? null }, ledger);
          const inLedger = ledger.entries.some((e) => e.actorId === a.id);
          if (c.ownership !== 'UNPROVEN' || inLedger) { out.claimed.push({ runId, actorId: a.id, name: a.name, ...c }); claimedIds.add(a.id); }
        }
      }
      // Name is never evidence; listed only so the operator can look at them. Never deletable.
      for (const a of actors) if (!claimedIds.has(a.id) && /^Playtest [A-D]-\d{3}$/.test(a.name ?? '')) out.suspects.push({ actorId: a.id, name: a.name, ownership: 'UNPROVEN', reason: 'name matches the harness pattern but no ledger claims it' });
      return out;
    },

    /** Delete only OWNED_TAGGED actors of one run, under an explicit policy. Returns what was and was not deleted. */
    async cleanup(runId, { policy = CLEANUP_POLICY.NONE, retainFailures = true, confirmedWorldId } = {}) {
      const pre = await checks({ confirmedWorldId, mode: RUN_MODE.FINALIZE });
      if (!pre.guard.allowed) return { refused: true, problems: pre.guard.problems };
      const run = store.loadRun(runId);
      const ledger = createPersistentLedger(runId, store);
      const statusOf = new Map((run?.results ?? []).map((r) => [r.scenarioId, r.status]));
      const deleted = [];
      const kept = [];
      for (const a of host.listActors()) {
        const tagValue = a.flags?.['foundryvtt-swse']?.playtest ?? null;
        const inLedger = ledger.entries.some((e) => e.actorId === a.id);
        if (tagValue?.runId !== runId && !inLedger) continue;
        const c = classifyActor({ id: a.id, tag: tagValue, completedSessionId: a.system?.progression?.completedSessionId ?? null }, ledger);
        const decision = canDelete(c, { policy, scenarioStatus: statusOf.get(c.scenarioId) ?? null, retainFailures });
        if (!decision.allowed) { kept.push({ actorId: a.id, name: a.name, ownership: c.ownership, reason: decision.reason }); continue; }
        await host.deleteActor(a);
        ledger.append(LEDGER_EVENT.DELETED, { scenarioId: c.scenarioId, actorId: a.id });
        deleted.push({ actorId: a.id, name: a.name, scenarioId: c.scenarioId });
      }
      return { refused: false, deleted, kept };
    },

    /** Full run (results + traces + ledger) for download and Node-side report rendering (O-10). */
    exportRun(runId) {
      const run = store.loadRun(runId);
      if (!run) return null;
      const traces = {};
      for (const r of run.results) { const t = store.loadTrace(runId, r.scenarioId); if (t) traces[r.scenarioId] = t; }
      return { ...run, traces, ledger: store.ledgerLines(runId), exportedAt: new Date().toISOString() };
    }
  };
  return runner;
}
