// Skill Engine Stage A — failure-first spec S1 (typed stacking of skill-check contributions).
// Contract requirement SE-R1: every skill-check contribution carries a ModifierTypes type and is stacked by ModifierTypes.STACKING_RULES
// in ONE ledger (competence: highest only; untyped: stacks). Today SkillFeatResolver.getSkillCheckBonuses reads each bonus's `type` and
// then sums every value, and rollSkill() adds that sum to the derived total, whose own buckets (species, focus, passive state) are summed
// untyped. Met by the Skill Engine hard cutover (one ledger: resolveSkillCheckLedger); runs in the rolling suite. Non-mutating.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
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
// across the static / roll-time boundary: a derived competence bonus and a roll-time competence bonus are stacked in the same ledger
const { resolveSkillCheckLedger } = await import('/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-ledger.js');
const check = resolveSkillCheckLedger({ target: 'skill.perception',
  staticContributions: [{ sourceId: 'training', sourceName: 'Trained', type: 'untyped', value: 5, origin: 'training' },
    { sourceId: 'gear-1', sourceName: 'Static competence', type: 'competence', value: 3, origin: 'modifierEngine' }],
  rollTime: r.bonuses.map((b) => ({ sourceId: b.sourceId, ruleId: b.id, sourceName: b.sourceName, type: b.type, value: b.value, origin: 'featRoll' })) });
assert.equal(check.total, 5 + 3 + 1, 'trained 5 + best competence (+3, one of two sources) + untyped 1: static and roll-time competence do not stack');
console.log('S1 typed stacking OK');
