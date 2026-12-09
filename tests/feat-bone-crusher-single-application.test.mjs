// Bone Crusher (Galaxy of Intrigue p.25): "When you deal damage to a Grappled opponent, the opponent also moves -1 step along the
// Condition Track." One authority applies it: the damage-packet path (grapple-expanded-runtime-patches.js wraps
// DamageSystem.applyPacketToActor and shifts a grappled/pinned target once per damage application). The older
// FeatActionListeners swse.grappleManeuver listener applied a second shift for the same Throw/Crush damage and was retired.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {}, DialogV2: class {} };
const listeners = {};
globalThis.Hooks = { on: (n, f) => { (listeners[n] ??= []).push(f); }, once() {}, call() { return true; }, callAll: async (n, ...a) => { for (const f of listeners[n] ?? []) await f(...a); } };
globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };
globalThis.ChatMessage = globalThis.ChatMessage ?? { getSpeaker: () => ({}) };

const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { DamageSystem } = await import('/systems/foundryvtt-swse/scripts/combat/damage-system.js');
const { GrappleStateEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/grapple-state-engine.js');
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
SWSEChat.postHTML = async () => ({});
const shifts = [];
ActorEngine.applyConditionShift = async (actor, steps, source) => { shifts.push({ actor: actor.id, steps, source }); actor.system.conditionTrack.current += steps; return { applied: true, steps }; };
DamageSystem.applyPacketToActor = async (_actor, packet) => ({ applied: packet.amount });
GrappleStateEngine.hasState = (actor, state) => actor.grappleState === state;

const { registerGrappleExpandedRuntimePatches } = await import('/systems/foundryvtt-swse/scripts/engine/feats/grapple-expanded-runtime-patches.js');
const { FeatActionListeners } = await import('/systems/foundryvtt-swse/scripts/engine/feats/feat-action-listeners.js');
registerGrappleExpandedRuntimePatches();
FeatActionListeners.initialize();

let n = 0; const check = (m) => console.log(`PASS ${++n}: ${m}`);
const mk = (id, items = [], grappleState = null) => ({ id, name: id, type: 'character', items, grappleState, system: { conditionTrack: { current: 0 } } });
const boneCrusher = { type: 'feat', name: 'Bone Crusher', system: {} };

// The grappling system's Crush/Throw: grapple damage goes through the packet path, then the maneuver hook fires with that damage.
async function crush(attacker, defender) {
  const packet = { amount: 6, options: { sourceActor: attacker } };
  const applied = await DamageSystem.applyPacketToActor(defender, packet);
  await Hooks.callAll('swse.grappleManeuver', { attacker, defender, maneuver: 'crush', result: { maneuver: 'crush', damage: { total: 6, applied } } });
}

// 1. One Crush by a Bone Crusher holder against a pinned opponent: exactly one -1 step.
const a = mk('a', [boneCrusher]); const d = mk('d', [], 'pinned');
await crush(a, d);
assert.deepEqual(shifts, [{ actor: 'd', steps: 1, source: 'Bone Crusher' }], `one shift, got ${JSON.stringify(shifts)}`);
assert.equal(d.system.conditionTrack.current, 1);
check('Crush damage to a pinned opponent moves it exactly -1 step (no second shift from the maneuver hook)');

// 2. Any damage to a grappled opponent qualifies (printed trigger), not only Throw/Crush.
shifts.length = 0;
const g = mk('g', [], 'grappled');
await DamageSystem.applyPacketToActor(g, { amount: 4, options: { sourceActor: a } });
assert.equal(shifts.length, 1);
check('ordinary damage to a grappled opponent also triggers it once');

// 3. Not grappled, or no feat: nothing.
shifts.length = 0;
await DamageSystem.applyPacketToActor(mk('free'), { amount: 4, options: { sourceActor: a } });
await crush(mk('plain'), mk('p2', [], 'pinned'));
assert.deepEqual(shifts, []);
check('no shift without the feat or without a grappled target');

console.log(`ALL ${n} PASSED`);
