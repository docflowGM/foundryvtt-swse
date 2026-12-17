/**
 * Offline level-up chains (Mode B, Layer 1 only).
 *
 * TEST TOOLING ONLY — OFFLINE_TESTED at most, never counted toward the Mode B acceptance gate (directive §5A: a level-up
 * PASS requires the real LevelupShell, finalization and persistence in a Foundry world).
 *
 * Each level is a real level-up session (real ProgressionSession, ActiveStepComputer, LevelupShell step plugins, real
 * finalizer dryRun/preflight) on the previous level's actor. The previous level's actor is NOT persisted: it is the
 * production mannequin projection (shell/mannequin/mannequin-builder.js buildMannequin + projectMannequin), i.e. the
 * session's real compiled plan applied in memory by production's own applier, with derived values from the canonical
 * calculators. Foundry's template.json item defaults are installed as game.model, exactly as Foundry provides them.
 */

import { readFileSync } from 'node:fs';
import { createOfflinePort } from './offline-shell.mjs';
import { runLevelupScenario } from '../drivers/levelup-driver.mjs';
import { checkLevelup, levelupEvidence } from '../oracle/levelup-oracle.mjs';
import { EXECUTION_LAYER, STATUS, certificationFor, statusForReason } from '../core/scenario.mjs';

const TEMPLATE_URL = new URL('../../../template.json', import.meta.url);

/** game.model as Foundry resolves it from template.json (type defaults merged with their named templates). */
export function installTemplateModel() {
  const tpl = JSON.parse(readFileSync(TEMPLATE_URL, 'utf8'));
  const resolve = (section) => Object.fromEntries((section?.types ?? []).map((type) => {
    const own = { ...(section[type] ?? {}) };
    const names = own.templates ?? [];
    delete own.templates;
    return [type, Object.assign({}, ...names.map((n) => structuredClone(section.templates?.[n] ?? {})), structuredClone(own))];
  }));
  globalThis.game ??= {};
  globalThis.game.model = { Item: resolve(tpl.Item), Actor: resolve(tpl.Actor) };
}

/** The actor after `sessionState` is applied (production mannequin projection). Throws when production cannot compile it. */
export async function projectAfter(actor, sessionState) {
  const M = await import('../../../scripts/apps/progression-framework/shell/mannequin/mannequin-builder.js');
  const build = await M.buildMannequin(actor, sessionState);
  if (!build.ok) throw new Error(`mannequin build failed: ${build.compileError ?? build.readinessError ?? 'unknown'}`);
  await M.projectMannequin(build, sessionState);
  return build.mannequin;
}

export const sessionStateOf = (port) => ({ mode: port.shell.mode, actor: port.actor, progressionSession: port.session, sessionId: port.session.sessionId });

/** Run one level-up slot offline on `actor`. Returns the result and, on PASS, the projected next-level actor. */
export async function runOneLevelup({ env, scenario, coverage, actor }) {
  env.beginScenario(scenario.seed);
  const port = await createOfflinePort({ env, mode: 'levelup', actor });
  const result = await runLevelupScenario({ scenario, port, env, coverage });
  let next = null;
  if (result.status === STATUS.PASS) {
    try {
      next = await projectAfter(actor, sessionStateOf(port));
      const oracle = checkLevelup({ scenario, before: levelupEvidence(actor), after: levelupEvidence(next) });
      result.oracle = oracle;
      if (oracle.failures.length) {
        result.status = statusForReason('FAIL_MECHANICS');
        result.reason = 'FAIL_MECHANICS';
        result.detail = oracle.failures.map((f) => `${f.id}: expected ${JSON.stringify(f.expected)}, actual ${JSON.stringify(f.actual)}`).join('; ');
      }
    } catch (err) {
      result.status = statusForReason('FAIL_FINALIZATION');
      result.reason = 'FAIL_FINALIZATION';
      result.detail = `offline projection of the finalized level failed: ${err?.message ?? err}`;
      next = null;
    }
  }
  const envSummary = env.endScenario();
  result.environmentEvidence = {
    unseededRandomCalls: envSummary.randomCalls,
    dialogs: envSummary.dialogs,
    notifications: envSummary.notifications,
    consoleErrorCount: envSummary.consoleErrors.length
  };
  result.label = `${scenario.intent.sourceScenarioId} L${scenario.intent.fromLevel}->${scenario.intent.toLevel} ${scenario.intent.track}${scenario.intent.takeNewClassThisLevel ? ' (new class)' : ''}`;
  result.intent = scenario.intent;
  result.seed = scenario.seed;
  result.startingClass = scenario.intent.startingClass;
  result.classAfter = next ? levelupEvidence(next).classLevels : null;
  result.layer = EXECUTION_LAYER.OFFLINE;
  result.certification = certificationFor(EXECUTION_LAYER.OFFLINE, result.status);
  return { result, next };
}

/**
 * Run every level-up slot of a catalog offline, chained per source actor in level order: base (L1->5) then deep
 * (L5->10, L10->15). A failed transition blocks the rest of that actor's chain (BLOCKED_UPSTREAM); nothing is replaced.
 * @param {Map<string, object>} level1Actors  sourceScenarioId -> level-1 actor (projection of a passed chargen)
 */
export async function runLevelupChains({ env, catalog, coverage, level1Actors, suites }) {
  const results = [];
  const current = new Map(level1Actors);
  const blocked = new Map();
  for (const suite of suites) {
    for (const scenario of catalog.suites[suite]) {
      const src = scenario.intent.sourceScenarioId;
      const base = { scenarioId: scenario.scenarioId, suite, seed: scenario.seed, intent: scenario.intent, startingClass: scenario.intent.startingClass, label: `${src} L${scenario.intent.fromLevel}->${scenario.intent.toLevel} ${scenario.intent.track}`, layer: EXECUTION_LAYER.OFFLINE, certification: null };
      if (!level1Actors.has(src)) { results.push({ ...base, status: STATUS.BLOCKED, reason: 'BLOCKED_UPSTREAM', detail: `chargen actor ${src} did not pass` }); continue; }
      if (blocked.has(src)) { results.push({ ...base, status: STATUS.BLOCKED, reason: 'BLOCKED_UPSTREAM', detail: `earlier transition ${blocked.get(src)} did not pass` }); continue; }
      const { result, next } = await runOneLevelup({ env, scenario, coverage, actor: current.get(src) });
      result.suite = suite;
      results.push(result);
      if (result.status === STATUS.PASS && next) current.set(src, next);
      else blocked.set(src, scenario.scenarioId);
    }
  }
  return results;
}
