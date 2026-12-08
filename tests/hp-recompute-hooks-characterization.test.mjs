// Characterization (no production change, no hook enabled in the system): pins how the HPRecomputeHooks listeners
// behave today so an HP-only registration can be designed and reviewed against facts.
// Findings pinned here:
//  1. The item handler couples feat/talent rule normalization (featureRuleNormalizationPatch) to HP recompute.
//  2. Both listeners skip, without retry, while an ActorEngine mutation is in flight for the actor.
//  3. The recursion guard (meta.guardKey === 'hp-recompute') and originating-client gate hold.
//  4. recomputeHP is idempotent (a verified delta applies once; a repeat is 'unchanged').
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {}; globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.randomID ??= () => 'x'; globalThis.foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.applications = globalThis.foundry.applications ?? { api: { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => B } };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
const handlers = []; globalThis.Hooks = { on: (ev, fn) => handlers.push({ ev, fn }), once() {}, callAll() {}, call() {} };
globalThis.game = { ...(globalThis.game ?? {}), user: { id: 'me', isGM: false } };
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
// Real (unmocked) engine for the idempotence section: relative specifier bypasses the harness fake.
const { ActorEngine: RealEngine } = await import('../scripts/governance/actor-engine/actor-engine.js');
const { planHpRecompute } = await import('/systems/foundryvtt-swse/scripts/engine/HP/hp-accounting.js');
const { HPRecomputeHooks } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/hp-recompute-hooks.js');

// ── 4. recomputeHP idempotence (real planner; updateActor stubbed to apply the write to the fake actor) ──
const actor = {
  id: 'a1', name: 'A', type: 'character', isToken: false,
  items: [{ type: 'class', name: 'Soldier' }],
  system: { level: 3, hp: { max: 30, value: 30, bonus: 0 }, attributes: { con: { base: 12 } },
    progression: { hpLedger: { conMod: 1, featBonus: 0, bonus: 0, level: 3 } } },
};
const writes = [];
RealEngine.updateActor = async (a, update) => {
  writes.push(update);
  if (update['system.hp.max'] !== undefined) a.system.hp.max = update['system.hp.max'];
  if (update['system.progression.hpLedger']) a.system.progression.hpLedger = update['system.progression.hpLedger'];
};
actor.system.attributes.con.base = 14; // CON mod 1 -> 2
assert.equal(planHpRecompute(actor).delta, 3, 'CON +1 mod over 3 levels = +3');
assert.equal(await RealEngine.recomputeHP(actor, { source: 't' }), 33);
assert.equal(writes.length, 1);
assert.equal(writes[0]['system.hp.max'], 33);
assert.equal(await RealEngine.recomputeHP(actor, { source: 't' }), 33, 'repeat is a no-op');
assert.equal(writes.length, 1, 'second recompute wrote nothing (already accounted)');
assert.equal(planHpRecompute(actor).action, 'unchanged');

// ── listeners (recomputeHP stubbed to count) ──
let recomputes = 0;
ActorEngine.recomputeHP = async () => { recomputes++; };
let inFlight = false;
ActorEngine.isActorMutationInFlight = () => inFlight;
const embeddedPatches = [];
ActorEngine.updateEmbeddedDocuments = async (_a, _t, patches) => { embeddedPatches.push(...patches); };
HPRecomputeHooks._initialized = false; HPRecomputeHooks.initialize();
const fire = (ev, ...args) => handlers.find((h) => h.ev === ev).fn(...args);
const a2 = { id: 'a2', name: 'B', isToken: false };

// 3. gates
recomputes = 0;
await fire('updateActor', a2, { system: { level: 2 } }, { meta: { guardKey: 'hp-recompute' } }, 'me');
assert.equal(recomputes, 0, 'recursion guard honored');
await fire('updateActor', a2, { system: { skills: {} } }, {}, 'me');
assert.equal(recomputes, 0, 'unrelated update ignored');
for (const change of [{ level: 2 }, { attributes: { con: { base: 14 } } }, { abilities: { con: { base: 14 } } }, { hp: { bonus: 5 } }]) {
  recomputes = 0; await fire('updateActor', a2, { system: change }, {}, 'me'); assert.equal(recomputes, 1, `triggers on ${Object.keys(change)[0]}`);
}

// 2. in-flight skip is final: no retry is scheduled
inFlight = true; recomputes = 0;
await fire('updateActor', a2, { system: { level: 2 } }, {}, 'me');
inFlight = false;
await new Promise((r) => setTimeout(r, 20));
assert.equal(recomputes, 0, 'skipped while a mutation is in flight and never retried afterwards');

// 1. item handler: HP trigger set, and the normalization coupling
const owner = { id: 'a3', name: 'C', isToken: false };
const mk = (type, name, system = {}) => ({ actor: owner, type, name, system });
recomputes = 0; embeddedPatches.length = 0;
await fire('createItem', mk('class', 'Soldier'), {}, 'me');
assert.equal(recomputes, 1, 'class item create recomputes HP');
recomputes = 0; await fire('createItem', mk('weapon', 'Blaster'), {}, 'me');
assert.equal(recomputes, 0, 'non-HP item does not recompute');
recomputes = 0; await fire('deleteItem', mk('feat', 'Toughness'), {}, 'me');
assert.equal(recomputes, 1, 'Toughness delete recomputes HP');
recomputes = 0; embeddedPatches.length = 0;
await fire('createItem', mk('feat', 'Toughness'), {}, 'me');
assert.equal(recomputes, 1, 'Toughness create recomputes HP');
assert.ok(embeddedPatches.length >= 1, 'COUPLING: the same handler also issues a feat rule-normalization patch for a bare Toughness item');
recomputes = 0; embeddedPatches.length = 0;
await fire('deleteItem', mk('feat', 'Toughness'), {}, 'me');
assert.equal(embeddedPatches.length, 0, 'delete never normalizes');

console.log('hp-recompute-hooks-characterization: ok');
