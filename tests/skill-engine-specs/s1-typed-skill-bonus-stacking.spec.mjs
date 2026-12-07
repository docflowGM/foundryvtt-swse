// Skill Engine Stage A — failure-first spec S1 (typed stacking of skill-check contributions).
// Contract requirement SE-R1: every skill-check contribution carries a ModifierTypes type and is stacked by ModifierTypes.STACKING_RULES
// in ONE ledger (competence: highest only; untyped: stacks). Today SkillFeatResolver.getSkillCheckBonuses reads each bonus's `type` and
// then sums every value, and rollSkill() adds that sum to the derived total, whose own buckets (species, focus, passive state) are summed
// untyped. NOT in the rolling suite: guarded by tests/skill-engine-stage-a-specs-are-failure-first.test.mjs. Non-mutating.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from '../helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
const { SkillFeatResolver } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');
const { STACKING_RULES } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierTypes.js');
assert.equal(STACKING_RULES.competence, 'highestOnly', 'precondition: ModifierTypes says competence bonuses do not stack');

const feat = (id, name, value, type) => ({ id, name, type: 'feat', system: { abilityMeta: { skillCheckBonuses: [{ skill: 'perception', value, type }] } } });
const actor = { id: 'a', system: { skills: {}, derived: { skills: {} } }, items: [feat('f1', 'Competence Source A', 2, 'competence'), feat('f2', 'Competence Source B', 3, 'competence'), feat('f3', 'Untyped Source', 1, 'untyped')] };
const r = SkillFeatResolver.getSkillCheckBonuses(actor, 'perception', {});
assert.equal(r.bonuses.length, 3, 'precondition: all three declarations matched');
assert.equal(r.total, 4, 'competence +2 and +3 do not stack (highest +3) and untyped +1 stacks: total +4 (SE-R1)');
console.log('S1 typed stacking OK');
