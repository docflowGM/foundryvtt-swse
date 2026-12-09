// Phase 5C batch 4b — damage / condition-track feats through the REAL DamageResolutionEngine.resolveDamage, which reads
// MetaResourceFeatResolver.getDamageRules (abilityMeta.resourceRules.damage of the shipped pack records). Printed rules:
// data/canonical/feats.json canonicalRulesShape.
//   Galactic Alliance Military Training (Legacy Era Campaign Guide p.36): the first time in an encounter an attack exceeds your damage
//     threshold, you do not move down the condition track.
//   Ion Shielding (Scavenger's Guide to Droids p.22): ion damage that equals or exceeds your damage threshold moves you only -1 step.
// The ActorEngine flag write is the shim's fake engine; the encounter flag is mirrored onto the actor so the next hit reads it.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import * as P from './helpers/feat-v2-probes.mjs';
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() { return true; } };
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { DamageResolutionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/damage-resolution-engine.js');
ActorEngine.updateActorFlags = async (actor, scope, key, value) => { actor.flags[scope][key] = value; };

const col = (arr) => { const a = [...arr]; a.get = (id) => a.find((x) => x.id === id); return a; };
const mk = (feats) => { const a = { id: 't', name: 'Target', type: 'character', flags: { 'foundryvtt-swse': {} }, effects: [],
  items: col(feats.map((n, i) => ({ id: `f${i}`, type: 'feat', name: n, system: P.packFeat(n).system }))),
  system: { size: 'medium', hp: { value: 100, max: 100 }, conditionTrack: { current: 0 }, derived: { damageThreshold: 20 } } };
  a.getFlag = (s, k) => a.flags[s]?.[k]; a.setFlag = async (s, k, v) => { a.flags[s][k] = v; }; a.unsetFlag = async (s, k) => { delete a.flags[s][k]; }; return a; };
const hit = async (a, damage, damageType = 'energy') => { const r = await DamageResolutionEngine.resolveDamage({ actor: a, damage, damageType, source: null, options: {} }); a.system.hp.value = 100; return r; };
const setCombat = (id) => { globalThis.game = { ...(globalThis.game ?? {}), combat: id ? { id, started: true, round: 1, combatants: [] } : null }; };

// Baseline: exceeding DT moves -1 step.
setCombat('c1');
assert.equal((await hit(mk([]), 25)).conditionAfter, 1, 'baseline: damage over DT => -1 step');
// Galactic Alliance Military Training: first exceedance per encounter prevented; the second moves normally; a new encounter resets.
{
  const a = mk(['Galactic Alliance Military Training']);
  const first = await hit(a, 25);
  assert.equal(first.conditionAfter, 0, 'GAMT: first exceedance this encounter => no condition step');
  assert.equal(first.galacticAllianceMilitaryTraining?.preventedConditionShift, true);
  const second = await hit(a, 25);
  assert.equal(second.conditionAfter, 1, 'GAMT: second exceedance in the same encounter => -1 step');
  setCombat('c2'); a.system.conditionTrack.current = 0;
  assert.equal((await hit(a, 25)).conditionAfter, 0, 'GAMT: a new encounter resets the protection');
  assert.equal((await hit(a, 15)).conditionAfter, 0, 'below DT: nothing to prevent');
}
// Ion Shielding: ion damage at/over DT moves only 1 step (ion normally moves 2).
{
  setCombat('c3');
  const base = await hit(mk([]), 25, 'ion');
  assert.equal(base.conditionAfter, 2, 'baseline: ion over DT => -2 steps');
  const sh = await hit(mk(['Ion Shielding']), 25, 'ion');
  assert.equal(sh.conditionAfter, 1, 'Ion Shielding: ion over DT => only -1 step');
  assert.equal((await hit(mk(['Ion Shielding']), 25, 'energy')).conditionAfter, 1, 'Ion Shielding: non-ion damage unaffected');
}
console.log('feat-b4b-damage-ct-rules OK');
