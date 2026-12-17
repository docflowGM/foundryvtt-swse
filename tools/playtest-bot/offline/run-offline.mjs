#!/usr/bin/env node
/**
 * Offline (Layer 1) runner for the SWSE Playtest Bot.
 *
 * TEST TOOLING ONLY. Certifies OFFLINE_TESTED at most. Never FOUNDRY_TESTED, never UI_TESTED.
 *
 *   node tools/playtest-bot/offline/run-offline.mjs --seed 20261216 --count 5 [--out <dir>]
 *   node tools/playtest-bot/offline/run-offline.mjs --replay <dir>/run.json --scenario A-003
 *
 * A run executes every chargen slot of the catalog in order, with one shared coverage state. Each scenario's starting
 * coverage snapshot is saved, so --replay re-runs a single scenario from its own recipe without the others. Level-up
 * slots are listed with their fixed denominators as NOT_IMPLEMENTED (Mode B requires the real LevelupShell, Phase B)
 * or BLOCKED_UPSTREAM where the chargen actor did not pass.
 */

import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildCatalog, findScenario, levelupPlaceholders } from '../core/catalog.mjs';
import { createCoverage } from '../core/picker.mjs';
import { HASH_ID, PRNG_ID, fingerprint } from '../core/prng.mjs';
import { CERTIFICATION, EXECUTION_LAYER, RUN_SCHEMA, STATUS, SUITE, certificationFor, statusForReason } from '../core/scenario.mjs';
import { compareTraces } from '../core/trace.mjs';
import { checkChargen } from '../oracle/chargen-oracle.mjs';
import { evidenceFromPlan } from '../oracle/evidence.mjs';
import { writeRun } from '../report/reporter.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

function parseArgs(argv) {
  const args = { seed: '20261216', count: 5, out: null, replay: null, scenario: null, quiet: true, featChoiceRegistry: 'preloaded' };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--seed') args.seed = String(argv[++i]);
    else if (a === '--count') args.count = Number(argv[++i]);
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--replay') args.replay = argv[++i];
    else if (a === '--scenario') args.scenario = argv[++i];
    else if (a === '--verbose') args.quiet = false;
    else if (a === '--cold-registry') args.featChoiceRegistry = 'cold';
    else if (a === '--levelup') args.levelup = true;
    else if (a === '--help') args.help = true;
  }
  return args;
}

function gitSha() {
  try { return execSync('git rev-parse HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'unknown'; }
}

async function offlineProfile() {
  const { SETTINGS_DEFAULTS } = await import('../../../scripts/utils/settings-defaults.js');
  return { profileId: 'offline-code-defaults', source: 'scripts/utils/settings-defaults.js (no world)', fingerprint: fingerprint(SETTINGS_DEFAULTS) };
}

function makeActor(scenario) {
  // A transient-shaped draft actor (collection: null, as launchNewProgression builds), with a synthetic id because
  // dryRun's credit grant id requires one. Nothing is ever persisted offline.
  return {
    id: `offline${scenario.scenarioId.replace('-', '')}`,
    collection: null,
    name: 'New Character',
    type: 'character',
    items: [],
    system: { level: 0, skills: {}, attributes: {}, abilities: {} },
    flags: {},
    img: 'icons/svg/mystery-man.svg',
    getFlag() { return undefined; },
    getRollData() { return {}; }
  };
}

/**
 * Defined starting state for the feat-choice registry (playtest defect D-9). Production loads
 * FeatChoiceResolver._registry lazily (first choice dialog / resolveOptions) while prerequisite checks read it
 * synchronously, so feat legality depends on whether an earlier dialog ran. Every scenario therefore starts from an
 * explicit state: 'preloaded' (default; via the public FeatChoiceResolver.loadRegistry()) or 'cold' (registry
 * cleared, reproduces D-9). The mode is recorded in run.json.
 */
async function setFeatChoiceRegistry(mode) {
  const { FeatChoiceResolver } = await import('../../../scripts/engine/progression/feats/feat-choice-resolver.js');
  if (mode === 'cold') FeatChoiceResolver._registry = null; // test-only reset of a lazily filled static cache
  else await FeatChoiceResolver.loadRegistry();
}

/** Run one chargen scenario offline and attach the oracle verdict. */
export async function runOneChargen({ env, scenario, coverage, featChoiceRegistry = 'preloaded' }) {
  const { createOfflinePort } = await import('./offline-shell.mjs');
  const { runChargenScenario } = await import('../drivers/chargen-driver.mjs');
  await setFeatChoiceRegistry(featChoiceRegistry);
  env.beginScenario(scenario.seed);
  const port = await createOfflinePort({ env, actor: makeActor(scenario) });
  const result = await runChargenScenario({ scenario, port, env, coverage });
  // Kept off the serialized result: the level-up chain projects level 1 from this exact session.
  Object.defineProperty(result, 'fixtureSource', { value: { actor: port.actor, session: port.session }, enumerable: false });
  const envSummary = env.endScenario();
  result.startingClass = scenario.intent.startingClass;
  result.seed = scenario.seed;
  result.label = scenario.intent.startingClass;
  result.species = result.session?.species?.speciesName ?? result.session?.species?.name ?? null;
  result.environmentEvidence = {
    unseededRandomCalls: envSummary.randomCalls,
    dialogs: envSummary.dialogs,
    notifications: envSummary.notifications,
    consoleErrorCount: envSummary.consoleErrors.length,
    consoleErrorKinds: [...new Set(envSummary.consoleErrors.map((e) => e.slice(0, 120)))].slice(0, 20)
  };
  if (result.status === STATUS.PASS && result.plan) {
    const oracle = checkChargen({ scenario, evidence: evidenceFromPlan({ plan: result.plan, trace: result.trace }) });
    result.oracle = oracle;
    if (oracle.failures.length) {
      result.status = statusForReason('FAIL_MECHANICS');
      result.reason = 'FAIL_MECHANICS';
      result.detail = oracle.failures.map((f) => `${f.id}: expected ${JSON.stringify(f.expected)}, actual ${JSON.stringify(f.actual)}`).join('; ');
    }
  }
  result.layer = EXECUTION_LAYER.OFFLINE;
  result.certification = certificationFor(EXECUTION_LAYER.OFFLINE, result.status);
  return result;
}

/**
 * Level-1 actors for the offline level-up chains: the production mannequin projection of each passed chargen session.
 * A chargen PASS whose projection fails is reported on that actor's level-up slots, never silently dropped.
 */
async function level1Actors(chargenResults) {
  const { installTemplateModel, projectAfter } = await import('./levelup-chain.mjs');
  installTemplateModel();
  const out = new Map();
  const failures = [];
  for (const r of chargenResults) {
    if (r.status !== STATUS.PASS || !r.fixtureSource) continue;
    const { actor, session } = r.fixtureSource;
    try {
      out.set(r.scenarioId, await projectAfter(actor, { mode: 'chargen', actor, progressionSession: session, sessionId: session.sessionId }));
    } catch (err) {
      failures.push({ scenarioId: r.scenarioId, error: String(err?.message ?? err) });
    }
  }
  return { actors: out, failures };
}

export async function runOffline({ seed, count, quiet = true, featChoiceRegistry = 'preloaded', levelup = false }) {
  const { installOfflineEnvironment } = await import('./offline-env.mjs');
  const env = await installOfflineEnvironment({ quiet });
  const catalog = buildCatalog({ runSeed: seed, count });
  const coverage = createCoverage();
  const started = Date.now();
  const results = [];
  for (const scenario of catalog.suites[SUITE.CHARGEN]) {
    results.push(await runOneChargen({ env, scenario, coverage, featChoiceRegistry }));
  }
  let levelupResults;
  let levelupInfo = { ran: false };
  if (levelup) {
    const { runLevelupChains } = await import('./levelup-chain.mjs');
    const fixtures = await level1Actors(results);
    levelupResults = await runLevelupChains({ env, catalog, coverage, level1Actors: fixtures.actors, suites: [SUITE.LEVELUP_BASE, SUITE.LEVELUP_DEEP] });
    levelupInfo = { ran: true, projectionFailures: fixtures.failures, note: 'offline level-up chains on production mannequin projections: OFFLINE_TESTED only, never the Mode B gate' };
  } else {
    levelupResults = levelupPlaceholders(catalog, results, { layer: EXECUTION_LAYER.OFFLINE, detail: 'level-up not run in this offline pass (use --levelup; the Mode B gate needs the real LevelupShell in Foundry)' });
  }
  const run = {
    schema: RUN_SCHEMA,
    runId: `offline-${seed}-${count}-${new Date(started).toISOString().replace(/[:.]/g, '-')}`,
    layer: EXECUTION_LAYER.OFFLINE,
    certificationGranted: CERTIFICATION.OFFLINE_TESTED,
    environment: {
      gitSha: gitSha(),
      swseVersion: JSON.parse(readFileSync(join(ROOT, 'system.json'), 'utf8')).version,
      foundry: 'none (offline, Node shims)',
      node: process.version,
      prng: PRNG_ID,
      hash: HASH_ID,
      houseRuleProfile: await offlineProfile(),
      attributeMethods: 'point-buy (O-3); species-fixed when the species requires it',
      featChoiceRegistry
    },
    catalog: { runSeed: catalog.runSeed, count: catalog.count, denominators: catalog.denominators, fingerprint: catalog.fingerprint, coverageTargets: catalog.coverageTargets },
    finalCoverage: coverage.snapshot(),
    levelupOffline: levelupInfo,
    results: [...results, ...levelupResults],
    startedAt: new Date(started).toISOString(),
    durationMs: Date.now() - started
  };
  return run;
}

/** Replay one scenario from a recorded run: same seed, same starting coverage snapshot; compare pools and picks. */
export async function replayScenario({ runFile, scenarioId, quiet = true }) {
  const recorded = JSON.parse(readFileSync(runFile, 'utf8'));
  const slot = recorded.results.find((r) => r.scenarioId === scenarioId);
  if (!slot) throw new Error(`scenario ${scenarioId} not in ${runFile}`);
  const catalog = buildCatalog({ runSeed: recorded.catalog.runSeed, count: recorded.catalog.count });
  if (catalog.fingerprint !== recorded.catalog.fingerprint) throw new Error('catalog fingerprint differs from the recorded run (catalog code changed)');
  const scenario = findScenario(catalog, scenarioId);
  if (!slot.traceFile) throw new Error(`${scenarioId} has no recorded trace (status ${slot.status}${slot.reason ? `/${slot.reason}` : ''}); nothing to replay`);
  const recordedTrace = JSON.parse(readFileSync(join(dirname(runFile), slot.traceFile), 'utf8'));
  const { installOfflineEnvironment } = await import('./offline-env.mjs');
  const env = await installOfflineEnvironment({ quiet });
  const registry = recorded.environment?.featChoiceRegistry ?? 'preloaded';
  const byId = new Map(recorded.results.map((r) => [r.scenarioId, r]));
  let result;
  if (slot.suite === SUITE.CHARGEN) {
    result = await runOneChargen({ env, scenario, coverage: createCoverage(slot.coverageSnapshot ?? {}), featChoiceRegistry: registry });
  } else {
    // Level-up replay: only this actor's chain is re-run (its chargen, then each earlier transition, then this one), each
    // from its own recorded seed and starting coverage snapshot. No other actor is involved.
    const src = scenario.intent.sourceScenarioId;
    const chain = [...catalog.suites[SUITE.LEVELUP_BASE], ...catalog.suites[SUITE.LEVELUP_DEEP]]
      .filter((x) => x.intent.sourceScenarioId === src && x.intent.toLevel <= scenario.intent.toLevel);
    const srcSlot = byId.get(src);
    const chargen = await runOneChargen({ env, scenario: findScenario(catalog, src), coverage: createCoverage(srcSlot?.coverageSnapshot ?? {}), featChoiceRegistry: registry });
    if (chargen.status !== STATUS.PASS) throw new Error(`chain source ${src} did not pass on replay (${chargen.status} ${chargen.reason})`);
    const { installTemplateModel, projectAfter, runOneLevelup } = await import('./levelup-chain.mjs');
    installTemplateModel();
    const { actor: a0, session: s0 } = chargen.fixtureSource;
    let actor = await projectAfter(a0, { mode: 'chargen', actor: a0, progressionSession: s0, sessionId: s0.sessionId });
    for (const step of chain) {
      const recordedStep = byId.get(step.scenarioId);
      const { result: r, next } = await runOneLevelup({ env, scenario: step, coverage: createCoverage(recordedStep?.coverageSnapshot ?? {}), actor });
      r.suite = recordedStep?.suite ?? null;
      if (step.scenarioId === scenarioId) { result = r; break; }
      if (r.status !== STATUS.PASS || !next) throw new Error(`chain step ${step.scenarioId} did not pass on replay (${r.status} ${r.reason}): cannot reach ${scenarioId}`);
      actor = next;
    }
  }
  const comparison = compareTraces(recordedTrace, result.trace);
  if (comparison.drift) {
    result.status = statusForReason('REPLAY_POOL_DRIFT');
    result.reason = 'REPLAY_POOL_DRIFT';
    result.detail = `candidate pool changed at decision ${comparison.index} (${comparison.slot}); production data differs from the recorded run, so the replay is not re-randomized`;
    result.certification = null;
  }
  return { result, comparison, recordedStatus: slot.status };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write('usage: run-offline.mjs --seed <s> --count <5|10|50|100> [--out dir] | --replay <run.json> --scenario <id>\n');
    return 0;
  }
  if (args.replay) {
    const { result, comparison, recordedStatus } = await replayScenario({ runFile: args.replay, scenarioId: args.scenario, quiet: args.quiet });
    process.stdout.write(`${JSON.stringify({ scenarioId: result.scenarioId, recordedStatus, replayStatus: result.status, reason: result.reason, detail: result.detail, comparison }, null, 2)}\n`);
    return comparison.identical ? 0 : 1;
  }
  const run = await runOffline({ seed: args.seed, count: args.count, quiet: args.quiet, featChoiceRegistry: args.featChoiceRegistry, levelup: !!args.levelup });
  const outDir = resolve(args.out ?? join(ROOT, 'tools/playtest-bot/.runs', run.runId));
  run.outRel = relative(ROOT, outDir);
  writeRun(run, outDir);
  const chargen = run.results.filter((r) => r.suite === SUITE.CHARGEN);
  const pass = chargen.filter((r) => r.status === STATUS.PASS).length;
  process.stdout.write(`offline chargen: ${pass}/${run.catalog.denominators[SUITE.CHARGEN]} PASS (OFFLINE_TESTED only)\n`);
  for (const r of chargen) process.stdout.write(`  ${r.scenarioId} ${r.startingClass.padEnd(9)} ${r.status}${r.reason ? ` ${r.reason}` : ''}${r.detail ? `: ${r.detail}` : ''}\n`);
  for (const suite of [SUITE.LEVELUP_BASE, SUITE.LEVELUP_DEEP]) {
    const rs = run.results.filter((r) => r.suite === suite);
    const by = (st) => rs.filter((r) => r.status === st).length;
    process.stdout.write(`${suite}: ${by(STATUS.PASS)}/${run.catalog.denominators[suite]} PASS offline${run.levelupOffline?.ran ? '' : ' (not run; --levelup)'}; FAIL ${by(STATUS.FAIL)}, BLOCKED ${by(STATUS.BLOCKED)}, NOT_IMPLEMENTED ${by(STATUS.NOT_IMPLEMENTED)}\n`);
    if (run.levelupOffline?.ran) for (const r of rs.filter((x) => x.status !== STATUS.PASS && x.reason !== 'BLOCKED_UPSTREAM')) process.stdout.write(`  ${r.scenarioId} ${r.label} ${r.status} ${r.reason}: ${r.detail}\n`);
  }
  process.stdout.write(`report: ${join(run.outRel, 'report.md')}\n`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => process.exit(code), (err) => { process.stderr.write(`${err?.stack ?? err}\n`); process.exit(2); });
}
