// Shake It Off (Core Rulebook p.88, certified): spend two swift actions instead of three to move +1 step on the condition track.
// Executed through the real pack record -> MetaResourceFeatResolver.getConditionTrackRules -> ConditionTrackFeatActions.shakeItOff.
// ActorEngine.applyConditionShift (the actor-mutation authority) is stubbed to record the call. There is no active combat in this fixture, so the
// swift-action consumption branch is NOT exercised here (the reported cost is the rule value); live Foundry must confirm two swift actions are spent.
// Scope / limitations (see the register): whether the Recover Action's persistent-condition restriction also applies to Shake It Off is a rules
// question the certified record does not answer (AUD-RQ-FEA-015); the executor currently does not apply it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.game = { ...(globalThis.game ?? {}), combat: null, settings: { get: () => false }, user: { isGM: true } };

const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { ConditionTrackFeatActions } = await import('/systems/foundryvtt-swse/scripts/engine/feats/condition-track-feat-actions.js');
const { MetaResourceFeatResolver } = await import('/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js');

const pack = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const feat = (n) => { const r = pack.find((d) => d.name === n); return { id: `f-${n}`, type: 'feat', name: r.name, system: r.system, flags: {} }; };
const calls = [];
ActorEngine.applyConditionShift = async (actor, delta, source) => { calls.push({ delta, source }); return { applied: delta }; };
const mk = (feats, ct) => ({ id: 'a', type: 'character', items: feats.map(feat), system: { conditionTrack: { current: ct } }, getFlag() { return undefined; } });

const rules = MetaResourceFeatResolver.getConditionTrackRules(mk(['Shake It Off'], 2));
assert.equal(rules.swiftActionConditionRecovery, true);
assert.equal(rules.swiftActionCost, 2, 'two swift actions instead of three');
assert.equal(MetaResourceFeatResolver.getConditionTrackRules(mk([], 2)).swiftActionConditionRecovery, false, 'no feat, no rule');

const can = ConditionTrackFeatActions.canShakeItOff(mk(['Shake It Off'], 2));
assert.deepEqual([can.allowed, can.swiftActionCost], [true, 2]);
assert.equal(ConditionTrackFeatActions.canShakeItOff(mk(['Shake It Off'], 0)).allowed, false, 'nothing to recover at the top of the track');
assert.equal(ConditionTrackFeatActions.canShakeItOff(mk([], 2)).allowed, false, 'needs the feat');

const ok = await ConditionTrackFeatActions.shakeItOff(mk(['Shake It Off'], 2));
assert.equal(ok.success, true);
assert.deepEqual([ok.conditionBefore, ok.conditionAfter, ok.actionCost], [2, 1, 2], 'one step, cost 2 swift');
assert.deepEqual(calls, [{ delta: -1, source: 'Shake It Off' }], 'exactly one +1 step through ActorEngine.applyConditionShift');
calls.length = 0;
assert.equal((await ConditionTrackFeatActions.shakeItOff(mk([], 2))).success, false, 'rejected without the feat');
assert.equal((await ConditionTrackFeatActions.shakeItOff(mk(['Shake It Off'], 0))).success, false, 'rejected at the top of the track');
assert.equal(calls.length, 0, 'rejections change nothing');
console.log('Shake It Off OK');
