// ECG-006 FAILURE-FIRST SPEC (outside the rolling runner) — ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED.
// Extra Second Wind (Saga Edition Core Rulebook p.85, canonicalRulesShape): +1 Second Wind per day per selection, once-per-encounter limit kept;
// "A nonheroic character taking this feat for the first time gains one second wind per day."
// SecondWindRules.calculateMaxUses (protected) receives no heroic/nonheroic input, so a nonheroic actor's first selection is counted as
// base 1 + 1 extra = 2. The expected VALUES below are the contract; the call shape may be adapted to whichever authority the general
// workstream chooses (all three callers — damage-condition-orchestration apply/reset and the progression mannequin — must agree).
import assert from 'node:assert/strict';
const P = await import('../helpers/feat-v2-probes.mjs');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
const { MetaResourceFeatResolver: M } = await import('/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js');
const { SecondWindRules } = await import('/systems/foundryvtt-swse/scripts/engine/combat/SecondWindRules.js');

const make = (copies, nonheroic) => {
  const a = P.makeActor({ feats: Array.from({ length: copies }, () => P.packFeat('Extra Second Wind')) });
  if (nonheroic) { a.type = 'npc'; a.system.heroicLevel = 0; a.system.level = 3; } else { a.system.level = 3; }
  return a;
};
const uses = (a) => SecondWindRules.calculateMaxUses(0, 0, M.getSecondWindRules(a), false);

// Preserved heroic behavior.
assert.equal(uses(make(0, false)), 1, 'heroic, no feat => 1');
assert.equal(uses(make(1, false)), 2, 'heroic, 1 Extra Second Wind => 2');
assert.equal(uses(make(2, false)), 3, 'heroic, 2 Extra Second Wind => 3');
// Nonheroic: the first selection grants eligibility with one use per day; each further selection adds one.
assert.equal(uses(make(1, true)), 1, 'nonheroic, first Extra Second Wind => 1');
assert.equal(uses(make(2, true)), 2, 'nonheroic, 2 Extra Second Wind => 2');
console.log('ECG-006 spec OK');
