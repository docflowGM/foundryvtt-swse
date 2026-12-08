// Skill Engine — failure-first spec S8: the B2 stacking change (Stage A section K.3; owner Stage B1 review, S4 guidance).
// Target behavior, each point with its authority:
//   - equipment bonuses: only the highest applies. Register D-017 resolution (KotOR Campaign Guide pp. 75-76, owner-verified): "equipment
//     bonuses do not stack with each other ... the normal non-stacking rule for bonuses of one type".
//   - armor bonuses: only the highest applies. The same general same-type rule (ModifierTypes cites Core p.241 "Stacking Bonuses").
//   - restriction values are caps, not additive bonuses (owner, Stage B1 review): the lowest (most restrictive) cap is the one selected.
//   - signed semantics, not Math.abs (owner, Stage B1 review): a negative value never displaces a POSITIVE bonus of the same named type,
//     because "only the highest applies" is a numeric comparison. What happens to such a negative value (dropped, or applied as a penalty)
//     is NOT asserted here: it is AUD-RQ-SKL-004 in docs/audits/swse-rules-decisions-pending.md.
// Every point runs on every target domain (no skill-only workaround). All unmet points are collected and reported together, so this spec
// is also the list of what the B2 change to ModifierTypes / ModifierUtils must deliver. Behavior that must NOT change is locked by
// tests/skill-engine-b2-stacking-preservation.test.mjs. NOT in the rolling suite: guarded by
// tests/skill-engine-stage-a-specs-are-failure-first.test.mjs. Non-mutating.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from '../helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
const { ModifierUtils } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierUtils.js');

const TARGETS = ['skill.perception', 'defense.reflex', 'defense.damageThreshold', 'global.attack'];
const mod = (target, sourceId, type, value) => ({ id: `${sourceId}:${type}:${value}`, sourceId, sourceName: sourceId, target, type, value, enabled: true });
const appliedIds = (mods) => ModifierUtils.resolveStacking(mods).map((m) => m.id).sort();

const unmet = [];
const expect = (ok, what) => { if (!ok) unmet.push(what); };
for (const t of TARGETS) {
  expect(ModifierUtils.calculateModifierTotal([mod(t, 'a', 'equipment', 2), mod(t, 'b', 'equipment', 5)], t) === 5,
    `${t}: equipment +2 and +5 -> +5`);
  expect(ModifierUtils.calculateModifierTotal([mod(t, 'a', 'armor', 4), mod(t, 'b', 'armor', 6)], t) === 6,
    `${t}: armor +4 and +6 -> +6`);
  expect(JSON.stringify(appliedIds([mod(t, 'a', 'restriction', 3), mod(t, 'b', 'restriction', 1)])) === JSON.stringify(['b:restriction:1']),
    `${t}: restriction caps 3 and 1 -> only the cap of 1 is selected`);
  expect(appliedIds([mod(t, 'a', 'competence', 2), mod(t, 'b', 'competence', -5)]).includes('a:competence:2'),
    `${t}: competence +2 is not displaced by a competence -5 (signed, not Math.abs)`);
  expect(appliedIds([mod(t, 'a', 'equipment', 3), mod(t, 'b', 'equipment', -4)]).includes('a:equipment:3'),
    `${t}: equipment +3 is not displaced by an equipment -4 (signed, not Math.abs)`);
}
assert.deepEqual(unmet, [], `B2 stacking expectations unmet (${unmet.length}):\n  ${unmet.join('\n  ')}`);
console.log('S8 B2 stacking authority OK');
