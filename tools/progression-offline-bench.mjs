#!/usr/bin/env node
/**
 * Offline progression timing baseline (OFFLINE_MEASURED only; never FOUNDRY_TESTED).
 *
 *   node tools/progression-offline-bench.mjs [--samples 30]
 *
 * Times the canonical authorities that progression steps call, in Node, against the real packs. It does NOT measure
 * Foundry/DOM work (shell renders, step re-entry, Next/Back navigation, Attribute Step paint, compendium index loads):
 * those require a live Foundry client and are reported as NOT_MEASURED. Read-only: writes nothing, adds no telemetry.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SAMPLES = Number(process.argv[process.argv.indexOf('--samples') + 1]) || 30;
const { registerFoundryPathLoader } = await import(pathToFileURL(path.join(ROOT, 'tests/helpers/foundry-shim/register.mjs')).href);
const { installFoundryShimGlobals } = await import(pathToFileURL(path.join(ROOT, 'tests/helpers/foundry-shim/globals.mjs')).href);
registerFoundryPathLoader();
const SETTINGS = { forceTrainingAttribute: 'wisdom', forceSensitivityGrantsForcePower: false };
installFoundryShimGlobals({ game: { user: { isGM: true, id: 'gm' }, settings: { get: (_m, k) => SETTINGS[k], set: () => {} } } });
globalThis.window = globalThis;
globalThis.document ??= { addEventListener() {}, createElement: () => ({ style: {}, classList: { add() {} } }) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
class AppV2 { static DEFAULT_OPTIONS = {}; static PARTS = {}; }
globalThis.foundry.applications = { api: { ApplicationV2: AppV2, HandlebarsApplicationMixin: (B) => class extends B {}, DialogV2: class {}, DocumentSheetV2: class {} }, sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} }, ux: {}, handlebars: {} };
const out = console.log.bind(console);
for (const l of ['log', 'info', 'debug', 'warn', 'error']) console[l] = () => {};

const { character, item } = await import(pathToFileURL(path.join(ROOT, 'tests/helpers/recon-fixture.mjs')).href);
const { ClassesDB } = await import('/systems/foundryvtt-swse/scripts/data/classes-db.js');
const { ProgressionSession } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/progression-session.js');
const ForceSuite = await import('/systems/foundryvtt-swse/scripts/engine/progression/utils/force-suite-resolution.js');
const { AbilityEngine } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/AbilityEngine.js');
(await import('/systems/foundryvtt-swse/scripts/engine/feats/force-training-entitlement-runtime-patches.js')).registerForceTrainingEntitlementRuntimePatches();

const pack = (name) => fs.readFileSync(path.join(ROOT, 'packs', name), 'utf8').split(/\r?\n/).filter(Boolean).map(JSON.parse);
const stats = (xs) => { const s = [...xs].sort((a, b) => a - b); const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))]; return { n: s.length, medianMs: +q(0.5).toFixed(3), p95Ms: +q(0.95).toFixed(3), maxMs: +s.at(-1).toFixed(3) }; };
const time = async (fn) => { const t = performance.now(); await fn(); return performance.now() - t; };
const soldierClass = (() => { const c = [...ClassesDB.classes.values()].find((x) => x.name === 'Soldier'); return { id: c.id, name: c.name, system: c.system ?? {} }; })();

function forceTrainedLevelUp() {
  const a = character({ classes: [['Soldier', 2]], items: [item('feat', 'Force Sensitivity')] });
  a.system.attributes = { wis: { base: 14 } }; a.system.derived = { attributes: { wis: { mod: 2 } } }; a.system.skills = { useTheForce: { trained: true } };
  a.system.progression = { ...(a.system.progression || {}), chargenComplete: true };
  const s = new ProgressionSession({ actor: a, mode: 'levelup', subtype: 'actor' });
  s.draftSelections = { ...s.draftSelections, class: soldierClass, feats: [{ name: 'Force Training', id: 'ft' }], forcePowers: [{ id: 'surge', name: 'Surge', count: 3 }] };
  return { actor: a, session: s };
}
const rows = [];
const record = (path, input, samplesMs, coldMs = null) => rows.push({ path, input, cold: coldMs === null ? null : +coldMs.toFixed(3), ...stats(samplesMs), status: 'OFFLINE_MEASURED' });

// 1. Force Power entitlement resolution (Force Power step entry, ActiveStepComputer, finalizer gate).
{
  const fx = forceTrainedLevelUp();
  const cold = await time(() => ForceSuite.resolveForcePowerEntitlements(fx.session, fx.actor));
  const warm = []; for (let i = 0; i < SAMPLES; i += 1) warm.push(await time(() => ForceSuite.resolveForcePowerEntitlements(fx.session, fx.actor)));
  record('resolveForcePowerEntitlements (level-up, Force Training)', '1 pending Force Training, Soldier 2->3', warm, cold);
  const gate = []; for (let i = 0; i < SAMPLES; i += 1) gate.push(await time(() => ForceSuite.assessForcePowerSelectionBudget(fx.session, fx.actor)));
  record('assessForcePowerSelectionBudget (finalizer gate)', '3 selected uses', gate);
}

// 2-4. Legality passes over full catalogs through the acquisition authority (what step hydration evaluates per candidate).
for (const [label, file, pending] of [
  ['Force Power legality pass (Force Power step)', 'forcepowers.db', {}],
  ['Feat legality pass (feat steps)', 'feats.db', {}],
  ['Talent legality pass (talent step)', 'talents.db', {}],
]) {
  const docs = pack(file);
  const actorFor = (i) => { const a = forceTrainedLevelUp().actor; a.id = `bench-${label.length}-${i}`; return a; };
  const coldActor = actorFor('cold');
  const cold = await time(() => { for (const d of docs) AbilityEngine.evaluateAcquisition(coldActor, d, pending); });
  const warm = []; for (let i = 0; i < Math.min(SAMPLES, 10); i += 1) warm.push(await time(() => { for (const d of docs) AbilityEngine.evaluateAcquisition(coldActor, d, pending); }));
  const freshActors = []; for (let i = 0; i < Math.min(SAMPLES, 5); i += 1) { const a = actorFor(i); freshActors.push(await time(() => { for (const d of docs) AbilityEngine.evaluateAcquisition(a, d, pending); })); }
  record(`${label} — first pass`, `${docs.length} records`, freshActors, cold);
  record(`${label} — repeat pass (acquisition cache)`, `${docs.length} records`, warm);
}

out(JSON.stringify({ node: process.version, samples: SAMPLES, rows, notMeasured: [
  'shell full/partial render (needs Foundry DOM + Handlebars)', 'progression step re-entry', 'repeated Next/Back navigation',
  'Attribute Step initial render', 'feat/talent catalog hydration incl. compendium index load (needs live world)', 'suggestion/grouping in a live session',
] }, null, 2));
