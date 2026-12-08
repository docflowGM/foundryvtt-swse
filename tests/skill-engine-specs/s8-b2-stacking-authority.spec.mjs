// Skill Engine — failure-first spec S8: the B2 stacking change (Stage A sections K.3 and K.8; register AUD-RQ-SKL-004 owner ruling).
// Authority: Core Rulebook p.241 "Stacking Bonuses" (owner-verified, AUD-RQ-SKL-004): named bonuses of one descriptor do not stack (the best
// applicable bonus applies); untyped and dodge bonuses stack; circumstance bonuses stack when they arise from genuinely different
// circumstances; all independently applicable penalties stack regardless of source. Register D-017 (equipment bonuses do not stack).
// Duplicate application of one mechanical effect is an identity problem, removed BEFORE stacking, not a stacking rule.
//
// PROPOSED CONTRACT ADJUSTMENT (architecture owner approval, K.8): the Modifier model has no mechanical identity and no circumstance
// identity today, so these expectations use two new optional Modifier fields: `ruleId` (with `sourceId`, the mechanical identity of the
// published rule that produced the modifier) and `circumstance` (the circumstance a circumstance-type modifier arises from). Field names
// are part of the B2 proposal and may change with it.
//
// Every point runs on every target domain (no skill-only workaround). All unmet points are collected and reported together, so this spec
// is the list of what the B2 change to ModifierTypes / ModifierUtils must deliver. Behavior that must not change is locked by
// tests/skill-engine-b2-stacking-preservation.test.mjs. NOT in the rolling suite: guarded by
// tests/skill-engine-stage-a-specs-are-failure-first.test.mjs. Non-mutating.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from '../helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
const { ModifierUtils } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierUtils.js');
const L = await import('/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-ledger.js');

const TARGETS = ['skill.perception', 'defense.reflex', 'defense.damageThreshold', 'global.attack'];
let seq = 0;
const mod = (target, sourceId, type, value, extra = {}) => ({ id: `m${++seq}`, sourceId, sourceName: sourceId, target, type, value, enabled: true, ...extra });
const total = (mods, t) => ModifierUtils.calculateModifierTotal(mods, t);
const appliedIds = (mods) => ModifierUtils.resolveStacking(mods).map((m) => m.id).sort();

const unmet = [];
const expect = (ok, what) => { if (!ok) unmet.push(what); };
for (const t of TARGETS) {
  // named bonus descriptors: best applicable only
  expect(total([mod(t, 'a', 'equipment', 2), mod(t, 'b', 'equipment', 5)], t) === 5, `${t}: equipment +2 and +5 -> +5`);
  expect(total([mod(t, 'a', 'armor', 4), mod(t, 'b', 'armor', 6)], t) === 6, `${t}: armor +4 and +6 -> +6`);
  // penalties: all independently applicable penalties stack regardless of source
  expect(total([mod(t, 's', 'penalty', -2, { ruleId: 'r.one' }), mod(t, 's', 'penalty', -4, { ruleId: 'r.two' })], t) === -6,
    `${t}: two independent penalties from one source -2 and -4 -> -6`);
  // duplicate application of one mechanical effect: removed before stacking
  expect(total([mod(t, 'i', 'penalty', -2, { ruleId: 'r.one' }), mod(t, 'i', 'penalty', -2, { ruleId: 'r.one' })], t) === -2,
    `${t}: one penalty applied twice (same source and rule) -> -2`);
  expect(total([mod(t, 'i', 'untyped', 2, { ruleId: 'r.one' }), mod(t, 'i', 'untyped', 2, { ruleId: 'r.one' })], t) === 2,
    `${t}: one untyped bonus applied twice (same source and rule) -> +2`);
  // circumstance identity, not sourceId
  expect(total([mod(t, 's', 'circumstance', 2, { circumstance: 'higherGround' }), mod(t, 's', 'circumstance', 2, { circumstance: 'aimedLastRound' })], t) === 4,
    `${t}: two different circumstances from one source stack -> +4`);
  expect(total([mod(t, 'a', 'circumstance', 2, { circumstance: 'higherGround' }), mod(t, 'b', 'circumstance', 3, { circumstance: 'higherGround' })], t) === 3,
    `${t}: one circumstance credited by two sources is not double-counted -> +3`);
  // signed semantics: never resolved by absolute magnitude
  const a = mod(t, 'a', 'competence', 2);
  expect(appliedIds([a, mod(t, 'b', 'competence', -5)]).includes(a.id), `${t}: competence +2 is not displaced by a -5 under the same descriptor (no Math.abs)`);
}
// restriction values are caps, not additive bonuses: selection only, kept separate from bonus totals
for (const t of TARGETS) {
  const low = mod(t, 'b', 'restriction', 1);
  expect(JSON.stringify(appliedIds([mod(t, 'a', 'restriction', 3), low])) === JSON.stringify([low.id]), `${t}: restriction caps 3 and 1 -> only the cap of 1 is selected`);
}
// the same rules through the skill ledger boundary (integration review 2026-12-08): the ledger forwards ruleId, circumstance and scope
// identity to the one stacking authority and adds no selection rule of its own, so these are met only when the authority is.
const led = (xs) => L.resolveSkillLedger(xs.map((x) => L.createLedgerEntry({ target: 'skill.perception', ...x }))).total;
expect(led([{ sourceId: 's', ruleId: 'r.1', type: 'circumstance', value: 2, circumstance: 'higherGround' },
  { sourceId: 's', ruleId: 'r.2', type: 'circumstance', value: 2, circumstance: 'aimedLastRound' }]) === 4, 'ledger: two different circumstances from one source -> +4');
expect(led([{ sourceId: 'a', ruleId: 'r.1', type: 'circumstance', value: 2, circumstance: 'higherGround' },
  { sourceId: 'b', ruleId: 'r.1', type: 'circumstance', value: 3, circumstance: 'higherGround' }]) === 3, 'ledger: one circumstance credited by two sources -> +3');
expect(led([{ sourceId: 's', ruleId: 'r.1', type: 'penalty', value: -2 }, { sourceId: 's', ruleId: 'r.2', type: 'penalty', value: -4 }]) === -6,
  'ledger: two independent penalties from one source -> -6');
expect(led([{ sourceId: 'detect-aural-amplifier', ruleId: 'aural-amplifier-listen', type: 'equipment', value: 5, instance: 'item-1' },
  { sourceId: 'detect-aural-amplifier', ruleId: 'aural-amplifier-listen', type: 'equipment', value: 5, instance: 'item-2' }]) === 5,
  'ledger: two Aural Amplifiers (distinct instances, one equipment descriptor) -> +5, not +10');
assert.deepEqual(unmet, [], `B2 stacking expectations unmet (${unmet.length}):\n  ${unmet.join('\n  ')}`);
console.log('S8 B2 stacking authority OK');
