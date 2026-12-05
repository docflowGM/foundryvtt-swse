// ECG-006 FAILURE-FIRST SPEC (outside the rolling runner) — APPROVED 2026-12-05 for the general architectural workstream (protected
// scripts/engine/combat/SecondWindRules.js and its integration contracts). Owner ruling, Saga Edition Core Rulebook pp.85 and 146:
//   heroic: 0 / 1 / 2 / 3 Extra Second Wind selections => 1 / 2 / 3 / 4 Second Winds per day
//   nonheroic: 0 / 1 / 2 / 3 selections => 0 / 1 / 2 / 3 per day (the first selection grants access to one use)
//   the once-per-encounter limit is kept unless a separate rule changes it.
// Requirements covered: heroic status comes from actual heroic levels, not actor type alone (mixed heroic/nonheroic progression is heroic;
// a 'character' with no heroic levels is nonheroic); calculateMaxUses and canUseSecondWind agree; the optional web-enhancement base
// mode must not change the printed per-selection benefit (+1 per selection).
// The expected VALUES are the contract. The call shape and fixture fields (system.heroicLevel / system.nonheroicLevel) may be adapted to the
// chosen fix site and the canonical heroic-level source; apply, reset and the progression mannequin must give the same answers.
import assert from 'node:assert/strict';
const P = await import('../helpers/feat-v2-probes.mjs');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const { MetaResourceFeatResolver: M } = await import('/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js');
const { SecondWindRules } = await import('/systems/foundryvtt-swse/scripts/engine/combat/SecondWindRules.js');
const { HouseRuleService } = await import('/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js');

const make = (copies, { type = 'character', heroic = 3, nonheroic = 0 } = {}) => {
  const a = P.makeActor({ feats: Array.from({ length: copies }, () => P.packFeat('Extra Second Wind')) });
  a.type = type; a.name = 'probe';
  Object.assign(a.system, { heroicLevel: heroic, nonheroicLevel: nonheroic, level: heroic + nonheroic, hp: { value: 5, max: 40 } });
  return a;
};
const uses = (a, con = 0, fort = 0) => SecondWindRules.calculateMaxUses(con, fort, M.getSecondWindRules(a), false);
const allowed = (a) => SecondWindRules.canUseSecondWind(a, { validateCombat: false }, M.getSecondWindRules(a)).allowed;

const cases = [
  // [label, profile, copies, expected daily uses]
  ['heroic', {}, 0, 1], ['heroic', {}, 1, 2], ['heroic', {}, 2, 3], ['heroic', {}, 3, 4],
  ['mixed heroic 2 + nonheroic 3 (npc)', { type: 'npc', heroic: 2, nonheroic: 3 }, 0, 1],
  ['mixed heroic 2 + nonheroic 3 (npc)', { type: 'npc', heroic: 2, nonheroic: 3 }, 1, 2],
  ['nonheroic', { type: 'npc', heroic: 0, nonheroic: 3 }, 0, 0],
  ['nonheroic', { type: 'npc', heroic: 0, nonheroic: 3 }, 1, 1],
  ['nonheroic', { type: 'npc', heroic: 0, nonheroic: 3 }, 2, 2],
  ['nonheroic', { type: 'npc', heroic: 0, nonheroic: 3 }, 3, 3],
  ['nonheroic-only character actor', { type: 'character', heroic: 0, nonheroic: 3 }, 0, 0],
  ['nonheroic-only character actor', { type: 'character', heroic: 0, nonheroic: 3 }, 1, 1]
];
for (const [label, profile, copies, expected] of cases) {
  const a = make(copies, profile);
  assert.equal(uses(a), expected, `${label}, ${copies} Extra Second Wind => ${expected}`);
  assert.equal(allowed(a), expected > 0, `${label}, ${copies} Extra Second Wind: canUseSecondWind agrees with the daily maximum (${expected > 0})`);
  assert.equal(M.getSecondWindRules(a).ignoreEncounterCap, false, `${label}: once-per-encounter limit kept`);
}

// Optional web-enhancement base mode (heroic): base = 1 + Fortitude class bonus + Con modifier; each selection still adds exactly one.
const original = HouseRuleService.isEnabled;
HouseRuleService.isEnabled = (key) => key === 'secondWindWebEnhancement' ? true : original.call(HouseRuleService, key);
try {
  assert.equal(uses(make(0), 1, 2), 4, 'web-enhancement heroic, no feat => 1 + 2 + 1 = 4');
  assert.equal(uses(make(1), 1, 2), 5, 'web-enhancement heroic, 1 Extra Second Wind => base + 1 (not base x 2)');
  assert.equal(uses(make(2), 1, 2), 6, 'web-enhancement heroic, 2 Extra Second Wind => base + 2');
} finally { HouseRuleService.isEnabled = original; }
console.log('ECG-006 spec OK');
