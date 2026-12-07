// ECG-017 — failure-first specification for the general V2 combat workstream (feat workstream may not change combat-option-resolver.js).
// CombatOptionResolver hydrates a slider option with max = min(BAB, declared max) and a clamped `value`, but
// _collectAttackModifiersBase applies the RAW submitted selection (`selectedValue`). A submitted value above the bound is applied in full.
// Printed rules: Melee Defense (Core p.86) and Power Attack (Core p.87) — the amount may not exceed your base attack bonus; Melee Defense
// is also capped at 5. Expected contract: every modifier derived from a slider uses the clamped value; values within the bound are unchanged.
import assert from 'node:assert/strict';
import * as P from '../helpers/feat-v2-probes.mjs';
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const M = P.melee();
const ctx = (id, v) => ({ combatOptions: { [id]: v }, attackOptions: { [id]: v } });
const atk = (feats, bab, c) => Number(P.math.resolveAttackBonus(P.makeActor({ bab, feats: feats.map((n) => P.packFeat(n)) }), M, null, c).total);
const reflex = (bab, v) => P.CombatOptionResolver.collectAttackModifiers(P.makeActor({ bab, feats: [P.packFeat('Melee Defense')] }), M, ctx('meleeDefense', v)).defenseModifiers.map((d) => d.value);
// Within the bound: unchanged (regression rows; these pass today).
assert.equal(atk(['Melee Defense'], 5, ctx('meleeDefense', 3)), atk([], 5, {}) - 3, 'Melee Defense BAB 5, select 3 => -3');
assert.equal(atk(['Power Attack'], 5, ctx('powerAttack', 5)), atk([], 5, {}) - 5, 'Power Attack BAB 5, select 5 => -5');
// Above the bound: clamped.
assert.equal(atk(['Melee Defense'], 2, ctx('meleeDefense', 5)), atk([], 2, {}) - 2, 'Melee Defense BAB 2, select 5 => -2 (clamped to BAB)');
assert.deepEqual(reflex(2, 5), [2], 'Melee Defense BAB 2, select 5 => forwarded Reflex +2 (clamped to BAB)');
assert.equal(atk(['Melee Defense'], 12, ctx('meleeDefense', 9)), atk([], 12, {}) - 5, 'Melee Defense BAB 12, select 9 => -5 (declared max 5)');
assert.equal(atk(['Power Attack'], 2, ctx('powerAttack', 5)), atk([], 2, {}) - 2, 'Power Attack BAB 2, select 5 => -2 (clamped to BAB)');
console.log('ECG-017 spec OK');
