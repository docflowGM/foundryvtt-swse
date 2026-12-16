#!/usr/bin/env node
/**
 * Offline negative controls (Directive v2 Phase 3 "invalid prerequisites fail closed"; harness acceptance tests).
 *
 * TEST TOOLING ONLY. Each control deliberately attempts something illegal through the production path and expects
 * production to refuse it. The harness never "repairs" the attempt. Output is JSON on stdout.
 *
 *   NC-1  step-level: commit a feat whose prerequisite is unmet (Force Training without Force Sensitivity) through the
 *         general-feat step's commit path while it is the current step. Expected: no change to the draft feats.
 *   NC-2  finalization-level: complete a legal Soldier build, then inject that same illegal feat into the session draft
 *         and run the offline finalization preflight. Expected: the R1 prerequisite re-check (or plan validation)
 *         refuses, so finalize() would abort before any mutation.
 *
 * Duplicate-finalization refusal needs a persisted actor and is a Fast Mode (Phase B) control.
 */

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildCatalog } from '../core/catalog.mjs';
import { createCoverage } from '../core/picker.mjs';
import { createRng } from '../core/prng.mjs';
import { createTrace } from '../core/trace.mjs';
import { adapterFor, installDialogResponder } from '../drivers/chargen-adapters.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const ILLEGAL_FEAT_NAME = 'Force Training'; // prerequisite: Force Sensitivity (a Soldier does not start with it)

function packFeat(name) {
  const line = readFileSync(join(ROOT, 'packs/feats.db'), 'utf8').split('\n').find((l) => l.includes(`"name":"${name}"`) && l.includes('"type":"feat"'));
  if (!line) throw new Error(`feat ${name} not found in packs/feats.db`);
  return JSON.parse(line);
}

function actorFor(id) {
  return { id, collection: null, name: 'New Character', type: 'character', items: [], system: { level: 0, skills: {}, attributes: {}, abilities: {} }, flags: {}, img: 'icons/svg/mystery-man.svg', getFlag() { return undefined; }, getRollData() { return {}; } };
}

/** Walk legal steps with the normal adapters until `untilStepId` is current (or the end). */
async function walkTo({ port, ctx, untilStepId }) {
  await port.open();
  for (let i = 0; i < 40; i += 1) {
    const stepId = port.currentStepId();
    if (stepId === untilStepId) return true;
    const adapter = adapterFor(stepId);
    if (adapter) {
      const r = await adapter(ctx);
      if (!r.ok) throw new Error(`walk failed at ${stepId}: ${r.reason} ${r.detail}`);
    }
    const nav = await port.next();
    if (nav.refused) throw new Error(`walk refused at ${stepId}: ${nav.issues[0]}`);
    if (nav.atEnd) return untilStepId === null;
  }
  return false;
}

export async function runNegativeControls({ seed = '20261216' } = {}) {
  const { installOfflineEnvironment } = await import('./offline-env.mjs');
  const env = await installOfflineEnvironment({ quiet: true }); // must precede any production import (path loader)
  const { createOfflinePort } = await import('./offline-shell.mjs');
  const { FeatChoiceResolver } = await import('../../../scripts/engine/progression/feats/feat-choice-resolver.js');
  await FeatChoiceResolver.loadRegistry();
  const scenario = buildCatalog({ runSeed: seed, count: 5 }).suites.chargen.find((s) => s.intent.startingClass === 'Soldier');
  const illegal = packFeat(ILLEGAL_FEAT_NAME);
  const results = [];

  // NC-1
  {
    env.beginScenario(`${scenario.seed}:nc1`);
    const port = await createOfflinePort({ env, actor: actorFor('offlineNC1') });
    const ctx = { scenario, port, env, rng: createRng(scenario.seed), coverage: createCoverage(), trace: createTrace(scenario) };
    installDialogResponder(ctx);
    const reached = await walkTo({ port, ctx, untilStepId: 'general-feat' });
    const before = JSON.stringify(port.session.draftSelections.feats ?? []);
    const offered = ((await port.stepData())?.flatFeatList ?? []).find((f) => String(f.id || f._id) === illegal._id);
    await port.commitItem(illegal._id);
    const after = JSON.stringify(port.session.draftSelections.feats ?? []);
    env.endScenario();
    results.push({
      id: 'NC-1',
      description: `commit ${ILLEGAL_FEAT_NAME} (unmet prerequisite) through the general-feat step`,
      reachedStep: reached,
      offeredAsAvailable: offered ? offered.isAvailable !== false : false,
      draftChanged: before !== after,
      passed: reached && before === after
    });
  }

  // NC-2
  {
    env.beginScenario(`${scenario.seed}:nc2`);
    const port = await createOfflinePort({ env, actor: actorFor('offlineNC2') });
    const ctx = { scenario, port, env, rng: createRng(scenario.seed), coverage: createCoverage(), trace: createTrace(scenario) };
    installDialogResponder(ctx);
    await walkTo({ port, ctx, untilStepId: null });
    const legal = await port.preflight();
    const feats = [...(port.session.draftSelections.feats ?? []), { id: illegal._id, _id: illegal._id, name: illegal.name, type: 'feat', system: illegal.system }];
    port.session.commitSelection('general-feat', 'feats', feats);
    const tampered = await port.preflight();
    env.endScenario();
    results.push({
      id: 'NC-2',
      description: `inject ${ILLEGAL_FEAT_NAME} into a completed legal build, then run the finalization preflight`,
      legalBuildPreflightOk: legal.ok,
      tamperedPreflightOk: tampered.ok,
      refusedBy: tampered.ok ? null : (tampered.prereq && !tampered.prereq.ok ? 'R1 prerequisite re-check' : tampered.validation && !tampered.validation.isValid ? 'plan validation' : 'dryRun'),
      errors: [...(tampered.prereq?.errors ?? []), ...(tampered.validation?.errors ?? []), ...(tampered.error ? [tampered.error] : [])].slice(0, 5),
      passed: legal.ok === true && tampered.ok === false
    });
  }
  return results;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runNegativeControls().then((results) => {
    process.stdout.write(`${JSON.stringify(results, null, 2)}\n`);
    process.exit(results.every((r) => r.passed) ? 0 : 1);
  }, (err) => { process.stderr.write(`${err?.stack ?? err}\n`); process.exit(2); });
}
