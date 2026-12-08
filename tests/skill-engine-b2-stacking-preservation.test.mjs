// Skill Engine B2 preparation — stacking PRESERVATION lock (Stage A section K.3: "Preserve untyped, dodge, circumstance and penalty
// behavior. Stack within one target and scope only. Test consequences for skills, combat, defenses and equipment.").
// Passes today and must keep passing after the B2 change to ModifierTypes / ModifierUtils. Each case runs on every target domain through
// ModifierUtils.calculateModifierTotal, so a change that only works for skills fails here. Same-sign cases only: mixed-sign values of one
// type are the open signed-semantics question (AUD-RQ-SKL-004) and are deliberately not locked. The B2 target behavior is the failure-first
// spec tests/skill-engine-specs/s8-b2-stacking-authority.spec.mjs. Non-mutating.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
const { ModifierUtils } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierUtils.js');

const TARGETS = ['skill.perception', 'defense.reflex', 'defense.damageThreshold', 'global.attack'];
const mod = (target, sourceId, type, value, extra = {}) => ({ id: `${sourceId}:${type}:${value}`, sourceId, sourceName: sourceId, target, type, value, enabled: true, ...extra });

// [name, modifiers(target) => Modifier[], expected total]
const CASES = [
  ['untyped bonuses all stack, even from one source', (t) => [mod(t, 'a', 'untyped', 2), mod(t, 'b', 'untyped', 3), mod(t, 'a', 'untyped', 1)], 6],
  ['dodge bonuses all stack', (t) => [mod(t, 'a', 'dodge', 1), mod(t, 'b', 'dodge', 1)], 2],
  ['circumstance bonuses from different sources stack', (t) => [mod(t, 'a', 'circumstance', 2), mod(t, 'b', 'circumstance', 2)], 4],
  ['circumstance bonuses from one source: only the larger applies', (t) => [mod(t, 'a', 'circumstance', 2), mod(t, 'a', 'circumstance', 4)], 4],
  ['penalties from different sources stack', (t) => [mod(t, 'a', 'penalty', -2), mod(t, 'b', 'penalty', -4)], -6],
  ['penalties from one source: only the most severe applies', (t) => [mod(t, 'a', 'penalty', -2), mod(t, 'a', 'penalty', -4)], -4],
  ['competence bonuses: only the highest applies', (t) => [mod(t, 'a', 'competence', 2), mod(t, 'b', 'competence', 5)], 5],
  ['enhancement, morale and insight: only the highest of each applies, and different types stack', (t) => [
    mod(t, 'a', 'enhancement', 1), mod(t, 'b', 'enhancement', 2), mod(t, 'c', 'morale', 1), mod(t, 'd', 'morale', 2),
    mod(t, 'e', 'insight', 1), mod(t, 'f', 'insight', 3)], 7],
  ['flanking: only the best applies', (t) => [mod(t, 'a', 'flanking', 2), mod(t, 'b', 'flanking', 2)], 2],
  ['Force bonuses: only the highest applies', (t) => [mod(t, 'a', 'force', 2), mod(t, 'b', 'force', 4)], 4],
  ['disabled modifiers are ignored', (t) => [mod(t, 'a', 'untyped', 2), mod(t, 'b', 'untyped', 3, { enabled: false })], 2],
  ['typed bonuses stack with untyped, dodge and penalty', (t) => [
    mod(t, 'a', 'competence', 3), mod(t, 'b', 'untyped', 1), mod(t, 'c', 'dodge', 1), mod(t, 'd', 'penalty', -2)], 3]
];

let n = 0;
for (const target of TARGETS) {
  for (const [name, build, expected] of CASES) {
    assert.equal(ModifierUtils.calculateModifierTotal(build(target), target), expected, `${target}: ${name}`);
    n++;
  }
  // stack within one target only: modifiers aimed at another target never contribute
  const other = TARGETS.find((x) => x !== target);
  assert.equal(ModifierUtils.calculateModifierTotal([mod(target, 'a', 'untyped', 2), mod(other, 'b', 'untyped', 3), mod(other, 'c', 'competence', 4)], target), 2, `${target}: other targets do not contribute`);
  assert.equal(ModifierUtils.calculateModifierTotal([mod(target, 'a', 'competence', 2), mod(other, 'b', 'competence', 5)], target), 2, `${target}: a higher same-type bonus on another target does not suppress this one`);
  n += 2;
}
console.log(`skill-engine B2 stacking preservation OK (${n})`);
