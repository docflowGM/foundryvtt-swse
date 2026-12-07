import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
// minimal AppV2 surface so the real module graph can load under Node
const api = { ApplicationV2: class {}, DialogV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.foundry = { ...(globalThis.foundry ?? {}), applications: { ...(globalThis.foundry?.applications ?? {}), api, sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} }, apps: {} } };
const { CombatExecutor } = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-executor.js');
// The canonical initiative workflow (shared by the character sheet and /swse initiative): pre-roll dialog first, execute once on confirm.
const actor = { id: 'a'.repeat(16), name: 'Luke' };
const calls = []; const real = CombatExecutor.executeInitiative; CombatExecutor.executeInitiative = async (a, o) => { calls.push([a.id, o]); return { total: 15 }; };
assert.equal(typeof CombatExecutor.executeInitiativeWithDialog, 'function');

// cancel: nothing executes
let r = await CombatExecutor.executeInitiativeWithDialog(actor, {}, { dialog: async () => null });
assert.equal(r, null); assert.equal(calls.length, 0, 'cancel must not roll, spend or post anything');

// confirm: executes exactly once with the dialog's choices (force point maps to useForce)
let seen; r = await CombatExecutor.executeInitiativeWithDialog(actor, { sheetOnly: 1 }, { dialog: async (o) => { seen = o; return { useForcePoint: true, customModifier: 2 }; } });
assert.equal(calls.length, 1); assert.deepEqual(r, { total: 15 });
assert.equal(seen.rollType, 'initiative'); assert.equal(seen.actor, actor); assert.equal(seen.showForcePoint, true);
assert.equal(calls[0][1].mode, 'roll'); assert.equal(calls[0][1].useForce, true); assert.equal(calls[0][1].customModifier, 2); assert.equal(calls[0][1].sheetOnly, 1);

// explicit opt-out of the dialog keeps the existing contract (showDialog:false)
calls.length = 0; await CombatExecutor.executeInitiativeWithDialog(actor, { showDialog: false }, { dialog: async () => { throw new Error('dialog must not open'); } });
assert.equal(calls.length, 1);
CombatExecutor.executeInitiative = real;
console.log('initiative-with-dialog OK');
