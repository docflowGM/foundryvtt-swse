// Burst of Speed (Scum and Villainy p.21, certified CANONICAL_TEXT_MATCHES_RULE): "As a Move Action, you can Move up to twice your speed.
// At the end of your movement, you move -1 step along the Condition Track." Before this change nothing read the declaration
// (movementRules, grep 2026-12-09). Executed through the real pack record -> ConditionTrackFeatActions.burstOfSpeed, the real ActionEngine
// action economy, and ActorEngine.applyConditionShift (the actor-mutation authority, stubbed to record the call).
// The distance moved is table-resolved (Hybrid Tabletop Adjudication Policy); the engine owns the Move Action cost and the Condition Track step.
// NOT covered offline: the live persistence of the spent Move Action and the button in the Condition Track panel (FOUNDRY_TEST_REQUIRED).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.game = { ...(globalThis.game ?? {}), combat: null, settings: { get: () => false }, user: { isGM: true } };

const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { ActionEconomyPersistence } = await import('/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-persistence.js');
const { ConditionTrackFeatActions } = await import('/systems/foundryvtt-swse/scripts/engine/feats/condition-track-feat-actions.js');

const pack = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const feat = (n) => { const r = pack.find((d) => d.name === n); return { id: `f-${n}`, type: 'feat', name: r.name, system: structuredClone(r.system), flags: {} }; };
const calls = [];
ActorEngine.applyConditionShift = async (actor, delta, source) => { calls.push({ delta, source }); return { applied: delta }; };
const mk = (feats, ct = 0) => ({ id: 'a', type: 'character', items: feats.map(feat), system: { conditionTrack: { current: ct } }, getFlag() { return undefined; } });

// declaration -> consumer
assert.equal(ConditionTrackFeatActions.canBurstOfSpeed(mk(['Burst of Speed'])).allowed, true);
assert.equal(ConditionTrackFeatActions.canBurstOfSpeed(mk(['Burst of Speed'])).conditionTrackCost, 1);
assert.equal(ConditionTrackFeatActions.canBurstOfSpeed(mk([])).allowed, false, 'no feat, no action');
assert.deepEqual((await ConditionTrackFeatActions.burstOfSpeed(mk([]))).success, false);
assert.equal(calls.length, 0, 'without the feat nothing is applied');

// out of combat: one Condition Track step (worsening direction), no action economy
const ok = await ConditionTrackFeatActions.burstOfSpeed(mk(['Burst of Speed'], 1));
assert.equal(ok.success, true);
assert.equal(ok.movementMultiplier, 2);
assert.deepEqual(calls, [{ delta: 1, source: 'Burst of Speed' }], 'exactly one worsening step through ActorEngine, once per use');
calls.length = 0;

// in combat: spends one Move Action through the real ActionEngine; a second use with no Move/Standard left is refused and applies nothing
let stored = null;
globalThis.game.combat = { started: true, id: 'c1', round: 1 };
ActionEconomyPersistence.getTurnState = (actor, combatId) => ActionEconomyPersistence.normalizeTurnState(stored ?? ActionEconomyPersistence.startTurn(), actor);
ActionEconomyPersistence.commitConsumption = async (actor, combatId, result) => { stored = result.turnState; };
const actor = mk(['Burst of Speed']);
const first = await ConditionTrackFeatActions.burstOfSpeed(actor);
assert.equal(first.success, true);
assert.equal(first.actionResult.consumed.move, 1, 'one Move Action spent');
assert.equal(calls.length, 1);
const second = await ConditionTrackFeatActions.burstOfSpeed(actor);   // Standard stands in for Move (RAW direction)
assert.equal(second.success, true);
assert.equal(second.actionResult.consumed.standard, 1, 'a Standard Action is sacrificed for the second Move Action');
assert.equal(calls.length, 2);
const third = await ConditionTrackFeatActions.burstOfSpeed(actor);
assert.equal(third.success, false, 'no Move or Standard Action left');
assert.equal(third.reason, 'Insufficient move actions');
assert.equal(calls.length, 2, 'a refused use applies no Condition Track step');
console.log('burst-of-speed-action OK');
