// Skill Engine B2 preparation — stacking PRESERVATION lock (Stage A sections K.3 / K.8; register AUD-RQ-SKL-004 owner ruling, Core p.241).
// Locks only behavior that is BOTH source-correct (Core p.241 "Stacking Bonuses", owner-verified) AND true today, so the B2 change to
// ModifierTypes / ModifierUtils cannot break it. Each case runs on every target domain through ModifierUtils.calculateModifierTotal.
// Behavior that is true today but not source-correct is deliberately NOT locked (owner correction 2026-12-08): one source's penalties
// resolving to the most severe only, and circumstance stacking decided by sourceId. The B2 target behavior, including those corrections,
// is the failure-first spec tests/skill-engine-s8-b2-stacking-authority.test.mjs (met since the hard cutover). Non-mutating.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
const { ModifierUtils } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierUtils.js');

const TARGETS = ['skill.perception', 'defense.reflex', 'defense.damageThreshold', 'global.attack'];
let seq = 0;
const mod = (target, sourceId, type, value, extra = {}) => ({ id: `m${++seq}`, sourceId, sourceName: sourceId, target, type, value, enabled: true, ...extra });

// [name, modifiers(target) => Modifier[], expected total]
const CASES = [
  ['untyped bonuses stack (distinct rules, one source)', (t) => [mod(t, 'a', 'untyped', 2, { ruleId: 'r.1' }), mod(t, 'b', 'untyped', 3), mod(t, 'a', 'untyped', 1, { ruleId: 'r.2' })], 6],
  ['dodge bonuses stack', (t) => [mod(t, 'a', 'dodge', 1), mod(t, 'b', 'dodge', 1)], 2],
  ['different circumstances from different sources stack', (t) => [mod(t, 'a', 'circumstance', 2, { circumstance: 'higherGround' }), mod(t, 'b', 'circumstance', 2, { circumstance: 'aimedLastRound' })], 4],
  ['independent penalties from different sources stack', (t) => [mod(t, 'a', 'penalty', -2), mod(t, 'b', 'penalty', -4)], -6],
  ['a circumstance bonus and an independent penalty both apply (net -1)', (t) => [mod(t, 'a', 'circumstance', 2, { circumstance: 'higherGround' }), mod(t, 'b', 'penalty', -3)], -1],
  ['competence: best applicable only', (t) => [mod(t, 'a', 'competence', 2), mod(t, 'b', 'competence', 3)], 3],
  ['enhancement, morale and insight: best of each, and different descriptors stack', (t) => [
    mod(t, 'a', 'enhancement', 1), mod(t, 'b', 'enhancement', 2), mod(t, 'c', 'morale', 1), mod(t, 'd', 'morale', 2),
    mod(t, 'e', 'insight', 1), mod(t, 'f', 'insight', 3)], 7],
  ['flanking: only the best applies', (t) => [mod(t, 'a', 'flanking', 2), mod(t, 'b', 'flanking', 2)], 2],
  ['Force bonuses: best applicable only', (t) => [mod(t, 'a', 'force', 2), mod(t, 'b', 'force', 4)], 4],
  ['disabled modifiers are ignored', (t) => [mod(t, 'a', 'untyped', 2), mod(t, 'b', 'untyped', 3, { enabled: false })], 2],
  ['named bonus, untyped, dodge and penalty all combine', (t) => [
    mod(t, 'a', 'competence', 3), mod(t, 'b', 'untyped', 1), mod(t, 'c', 'dodge', 1), mod(t, 'd', 'penalty', -2)], 3],
  ['a negative untyped contribution (e.g. an ability modifier) stays signed', (t) => [mod(t, 'ability', 'untyped', -1), mod(t, 'b', 'competence', 2)], 1]
];

let n = 0;
for (const target of TARGETS) {
  for (const [name, build, expected] of CASES) {
    assert.equal(ModifierUtils.calculateModifierTotal(build(target), target), expected, `${target}: ${name}`);
    n++;
  }
  // per-target isolation: modifiers aimed at another target never contribute or suppress
  const other = TARGETS.find((x) => x !== target);
  assert.equal(ModifierUtils.calculateModifierTotal([mod(target, 'a', 'untyped', 2), mod(other, 'b', 'untyped', 3), mod(other, 'c', 'penalty', -4)], target), 2, `${target}: other targets do not contribute`);
  assert.equal(ModifierUtils.calculateModifierTotal([mod(target, 'a', 'competence', 2), mod(other, 'b', 'competence', 5)], target), 2, `${target}: a better same-descriptor bonus on another target does not suppress this one`);
  n += 2;
}
// restriction selection regression (caps, not additive bonuses): kept separate; S8 holds the cap target behavior.
assert.equal(ModifierUtils.resolveStacking([mod('defense.dexLimit', 'a', 'restriction', 3)]).length, 1, 'a single restriction cap is selected');
n++;
console.log(`skill-engine B2 stacking preservation OK (${n})`);
