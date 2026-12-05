import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
const handlers = {};
globalThis.Hooks = { callAll: () => {}, on: (name, fn) => { (handlers[name] ??= []).push(fn); }, once: () => {} };
globalThis.CONST = globalThis.CONST ?? {}; globalThis.CONST.CHAT_MESSAGE_STYLES = globalThis.CONST.CHAT_MESSAGE_STYLES ?? { OTHER: 0 };
globalThis.game = { user: { id: 'gm', isGM: true }, users: { activeGM: { id: 'gm' } }, combat: null };
globalThis.ChatMessage = { create: async (d) => d, getSpeaker: () => ({}) };
// F-TAL-003: the Master Advisor pending Force Point is delivered to the combatant whose turn just ended, found through combat.previous on updateCombat.
// The former combatTurn listener read prior.combatant / prior.actor from the hook's { round, turn } argument and never found an actor.
const { previousCombatantActor, turnAdvanced } = await import('../scripts/utils/combat-turn-actors.js');
const target = { id: 'T1', name: 'Ally' };
const combat = { previous: { combatantId: 'c1', round: 2 }, combatants: new Map([['c1', { actor: target }]]) };
assert.equal(previousCombatantActor(combat), target);
assert.equal(previousCombatantActor({ previous: {}, combatants: new Map() }), null);
assert.equal(previousCombatantActor(null), null);
assert.equal(turnAdvanced({ turn: 0 }), true); assert.equal(turnAdvanced({ round: 3 }), true); assert.equal(turnAdvanced({ name: 'x' }), false);
// the registered listener now subscribes to updateCombat (not combatTurn) and ignores diffs that did not advance the turn
const { JediPrestigeTalentActions } = await import('../scripts/engine/talent/jedi-prestige-talent-actions.js');
JediPrestigeTalentActions.registerHooks();
assert.ok(handlers.updateCombat?.length >= 1, 'registered on updateCombat');
assert.equal((handlers.combatTurn ?? []).length, 0, 'no combatTurn listener remains for Master Advisor');
let touched = false;
const probe = { id: 'P', name: 'Probe', getFlag: () => { touched = true; return null; } };
await handlers.updateCombat[0]({ previous: { combatantId: 'p' }, combatants: new Map([['p', { actor: probe }]]) }, { name: 'renamed' });
assert.equal(touched, false, 'a non-turn update does nothing');
await handlers.updateCombat[0]({ previous: { combatantId: 'p' }, combatants: new Map([['p', { actor: probe }]]) }, { turn: 1 });
assert.equal(touched, true, 'a turn advance inspects the actor whose turn just ended');
console.log('master-advisor-turn-end-delivery OK');
