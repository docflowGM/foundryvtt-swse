import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
// F-ACT-001: RageEngine, skill-state and MissingPrereqsTracker resolve ActorEngine late (dynamic import) to break the derived-calculator/ModifierEngine/ActorEngine
// static cycle. Their writes must still reach the governed ActorEngine mutation gate.
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const calls = [];
const original = ActorEngine.updateActor;
ActorEngine.updateActor = async (actor, data, opts) => { calls.push({ data, opts }); return { ok: true }; };
try {
  const { RageEngine } = await import('/systems/foundryvtt-swse/scripts/engine/species/rage-engine.js');
  const actor = { id: 'A', name: 'Rager', type: 'character', system: {}, flags: { 'foundryvtt-swse': { rageActive: true, rageRoundsRemaining: 3 } }, getFlag: () => undefined, items: [] };
  await RageEngine.tickRageRound(actor);
  assert.ok(calls.some(c => c.opts?.source === 'RageEngine.tickRageRound'), 'tickRageRound reaches ActorEngine.updateActor');
} finally { ActorEngine.updateActor = original; }
// the three modules no longer import the engine statically
import { readFileSync } from 'node:fs';
for (const f of ['scripts/engine/species/rage-engine.js', 'scripts/engine/progression/skills/skill-state.js', 'scripts/governance/integrity/missing-prereqs-tracker.js']) {
  assert.doesNotMatch(readFileSync(f, 'utf8'), /^import \{ ActorEngine \}/m, `${f} has no static ActorEngine import`);
}
console.log('late-bound-actor-engine-writers OK');
