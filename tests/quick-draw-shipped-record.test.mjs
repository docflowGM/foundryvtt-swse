// Quick Draw (Core Rulebook p.87, certified): draw or holster a weapon as a swift action instead of a move action.
// The shipped pack record carries only an inert `actionRules` declaration (no code reads DRAW_OR_HOLSTER_AS_SWIFT). The live rule is added when the
// feat is created on an actor by the registered createItem hook (attack-options-feat-normalization-hooks.js). This test runs the shipped record
// through that real hook (ActorEngine write captured), then through the real action-cost resolver the equipment coordinator uses.
// Existing tests (weapon-readiness-production-path, equipment-e4c1-wp4/wp5) cover the coordinator pricing from a hand-built rule; this ties it to the record.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals();
const handlers = {};
globalThis.Hooks = { on: (n, f) => { handlers[n] = f; }, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), user: { id: 'u1', isGM: true }, settings: { get: () => false } };

const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const writes = [];
ActorEngine.updateEmbeddedDocuments = async (actor, type, updates) => { writes.push(...updates); return updates; };
const { registerAttackOptionsFeatNormalizationHooks } = await import('/systems/foundryvtt-swse/scripts/engine/feats/attack-options-feat-normalization-hooks.js');
const { resolveActionCost } = await import('/systems/foundryvtt-swse/scripts/engine/feats/action-speed-runtime-patches.js');
registerAttackOptionsFeatNormalizationHooks();

const pack = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const rec = pack.find((d) => d.name === 'Quick Draw');
const actor = { id: 'a', type: 'character', items: [], system: {}, flags: {}, getFlag() { return undefined; } };
const item = { id: 'qd1', type: 'feat', name: rec.name, system: JSON.parse(JSON.stringify(rec.system)), actor };
actor.items = [item];

// Baseline: without the normalized rule, draw/holster is the base Move action (no mutation resolves).
const before = resolveActionCost(actor, 'drawOrHolsterWeapon', { workflowValidated: true });
assert.equal(before, null, 'the inert pack actionRules declaration changes no cost by itself');

await handlers.createItem(item, {}, 'u1');
assert.equal(writes.length, 1, 'the createItem hook writes the rule once');
const rules = writes[0]['system.abilityMeta.attackOptionRules'];
assert.equal(rules.length, 1);
item.system.abilityMeta.attackOptionRules = rules; // what the actor update stores
const after = resolveActionCost(actor, 'drawOrHolsterWeapon', { workflowValidated: true });
assert.equal(after.baseActionCost, 'move');
assert.equal(after.mutatedActionCost, 'swift', 'Quick Draw: swift instead of move');
for (const alias of ['draw', 'holsterWeapon']) assert.equal(resolveActionCost(actor, alias, { workflowValidated: true })?.mutatedActionCost, 'swift', alias);

// Idempotent: a second createItem/updateItem does not add the rule again.
writes.length = 0;
await handlers.updateItem(item, {}, {}, 'u1');
assert.equal(writes.length, 0, 'no duplicate rule on a later update');
console.log('Quick Draw shipped record OK');
