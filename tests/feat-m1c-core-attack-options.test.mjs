// Phase 5C-M1C — core attack options executed through the REAL CombatOptionResolver + combat-roll-math WITH the production feat
// middleware that wraps them (core-attack-option-runtime-patches, combat-feat-damage-runtime-patches). Printed rules: certified shapes
// in data/canonical/feats.json (Core Rulebook). The live core-attack-option normalization hook is a no-op for the shipped records
// (it matches the pack rule by `option`), asserted below.
//   CERTIFIED: Careful Shot (p.82): after aiming, +1 ranged attack. Powerful Charge (p.87): charging, +2 melee attack, +1/2 level damage.
//   PINNED, NOT CERTIFIED: Deadeye, Rapid Shot, Rapid Strike, Burst Fire individually match print, but their printed non-stacking clauses
//   are AUD-RQ-FEA-005 / ECG-004 (combined use currently stacks; pinned here so a fix is visible). Improved Disarm +5 matches print; its
//   "no free counterattack on failure" clause has no consumer.
import assert from 'node:assert/strict';
import * as P from './helpers/feat-v2-probes.mjs';
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
(await import('/systems/foundryvtt-swse/scripts/engine/feats/core-attack-option-runtime-patches.js')).registerCoreAttackOptionRuntimePatches();
(await import('/systems/foundryvtt-swse/scripts/engine/feats/combat-feat-damage-runtime-patches.js')).registerCombatFeatDamageRuntimePatches();

const actorWith = (names) => { const a = P.makeActor({ feats: names.map((n) => P.packFeat(n)) }); a.system.level = 6; a.system.heroicLevel = 6; return a; };
const roll = (names, weapon, opts = [], extra = {}) => {
  const a = actorWith(names); const ctx = { combatOptions: Object.fromEntries(opts.map((o) => [o, true])), attackOptions: Object.fromEntries(opts.map((o) => [o, true])), ...extra };
  const atk = P.math.resolveAttackBonus(a, weapon, null, ctx);
  return { atk: Number(atk?.total ?? atk), dmg: P.math.buildDamageFormula(P.math.resolveDamageComposition(a, weapon, ctx)) };
};
const R = P.ranged(); const M = P.melee();
const bR = roll([], R); const bM = roll([], M);
assert.deepEqual(bR, { atk: 7, dmg: '3d6 + 3' }); assert.deepEqual(bM, { atk: 7, dmg: '2d6 + 5' });

// Careful Shot — certified.
assert.deepEqual(roll(['Careful Shot'], R, ['carefulShot'], { aim: true }), { atk: bR.atk + 1, dmg: bR.dmg }, 'Careful Shot: +1 attack after aiming');
assert.deepEqual(roll(['Careful Shot'], R, ['carefulShot']), bR, 'Careful Shot: nothing without aim');
assert.deepEqual(roll(['Careful Shot'], R, [], { aim: true }), bR, 'Careful Shot: nothing unless selected');
assert.deepEqual(roll(['Careful Shot'], M, ['carefulShot'], { aim: true }), bM, 'Careful Shot: ranged only');
// Powerful Charge — certified (level 6 => +3 damage).
assert.deepEqual(roll(['Powerful Charge'], M, ['powerfulCharge'], { charge: true }), { atk: bM.atk + 2, dmg: '2d6 + 8' }, 'Powerful Charge: +2 attack, +1/2 level damage');
assert.deepEqual(roll(['Powerful Charge'], M, ['powerfulCharge']), bM, 'Powerful Charge: requires a charge');
assert.deepEqual(roll(['Powerful Charge'], R, ['powerfulCharge'], { charge: true }), bR, 'Powerful Charge: melee only');

// Pinned, not certified.
assert.deepEqual(roll(['Deadeye'], R, ['deadeye'], { aim: true }), { atk: bR.atk, dmg: '3d6 + 1d6 + 3' }, 'Deadeye alone: +1 weapon die after aiming (once)');
assert.deepEqual(roll(['Deadeye'], R, ['deadeye']), bR, 'Deadeye: requires aim');
assert.deepEqual(roll(['Rapid Strike'], M, ['rapidStrike']), { atk: bM.atk - 2, dmg: '2d6 + 1d6 + 5' }, 'Rapid Strike alone: -2, +1 die');
assert.deepEqual(roll(['Improved Disarm'], M, ['improvedDisarm'], { maneuver: 'disarm' }).atk, bM.atk + 5, 'Improved Disarm: +5 to disarm');
assert.deepEqual(roll(['Improved Disarm'], M, ['improvedDisarm']).atk, bM.atk, 'Improved Disarm: only when disarming');
assert.equal(roll(['Rapid Shot', 'Deadeye'], R, ['rapidShot', 'deadeye'], { aim: true }).dmg, '3d6 + 2d6 + 3', 'DEFECT ECG-004 (ruling AUD-RQ-FEA-005: greatest extra dice only => +1d6): Rapid Shot + Deadeye currently stack');

// The live normalization hook leaves the shipped records untouched (no second ATTACK_OPTION; execution model unchanged).
const writes = [];
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
ActorEngine.updateEmbeddedDocuments = async (...args) => { writes.push(args); };
const cbs = []; globalThis.Hooks = { on: (e, f) => cbs.push({ e, f }), once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), user: { id: 'me', isGM: true } };
(await import('/systems/foundryvtt-swse/scripts/engine/feats/core-attack-option-normalization-hooks.js')).registerCoreAttackOptionNormalizationHooks();
for (const n of ['Careful Shot', 'Powerful Charge', 'Deadeye', 'Rapid Shot', 'Rapid Strike', 'Improved Disarm']) {
  const f = P.packFeat(n); const item = { id: 'i', name: n, type: 'feat', actor: { id: 'A' }, system: f.system };
  for (const c of cbs.filter((x) => x.e === 'createItem')) await c.f(item, {}, 'me');
}
assert.equal(writes.length, 0, 'core attack-option hook writes nothing for shipped records');
console.log('M1C core attack options OK');
