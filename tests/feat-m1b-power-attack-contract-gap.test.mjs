// Phase 5C-M1B-2b — evidence for ECG-001 (docs/audits/phase-5c-engine-contract-gaps.md). NOT a fix: Power Attack's printed cap
// (up to base attack bonus; approved ruling) cannot be declared faithfully through the existing ATTACK_OPTION slider contract, and the
// resolver is protected. These probes run the REAL CombatOptionResolver against the shipped record and variants of it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as P from './helpers/feat-v2-probes.mjs';
import * as V from '../tools/phase-5c-ratchet/feat-contract-validator.mjs';

const { CombatOptionResolver } = P;
const sword = { id: 'S', name: 'Sword', type: 'weapon', system: { damage: '2d8', weaponType: 'melee', range: 'melee', weaponCategory: 'melee' } };
const sliderMax = (bab, mutate = null) => {
  const feat = P.packFeat('Power Attack'); if (mutate) mutate(feat.system.abilityMeta.rules.find((r) => (r.option ?? r.id) === 'powerAttack'));
  const actor = P.makeActor({ bab, feats: [feat] }); actor.system.baseAttackBonus = bab; actor.system.level = bab;
  return CombatOptionResolver.getAvailableAttackOptions(actor, sword, {}).find((o) => o.id === 'powerAttack')?.max;
};

// Current behavior (unchanged, approved ruling not yet executable): fixed cap 5.
assert.equal(sliderMax(12), 5, 'shipped record: BAB 12 offered 5 (printed: 12)');
assert.equal(sliderMax(3), 3, 'shipped record: BAB below 5 already bounded by BAB');
// Removing the declared max does not help: the resolver default DEFAULT_ATTACK_OPTIONS.powerAttack.max = 5 is merged in.
assert.equal(sliderMax(12, (r) => { delete r.max; delete r.maximum; }), 5, 'no declared max => resolver default 5');
// The only declarations that reach BAB are forbidden by the ratchet: a non-numeric sentinel (NaN fallback) or an arbitrary constant.
assert.equal(sliderMax(12, (r) => { r.max = 'BAB'; }), 12, 'string sentinel reaches BAB only via the NaN fallback (undocumented)');
assert.equal(sliderMax(12, (r) => { r.max = 99; }), 12, 'arbitrary constant reaches BAB (forbidden: arbitrary constant)');
// An invented field is ignored by the resolver.
assert.equal(sliderMax(12, (r) => { r.maxBound = 'baseAttackBonus'; }), 5, 'maxBound is read by nothing');

// The ratchet's Layer B rejects both the sentinel and the invented field.
const C = await V.loadContracts();
const rule = P.packFeat('Power Attack').system.abilityMeta.rules.find((r) => (r.option ?? r.id) === 'powerAttack');
assert.ok(V.validateDeclaration(C, 'ATTACK_OPTION', { ...rule, max: 'BAB' }).some((p) => /finite number/.test(p)));
assert.ok(V.validateDeclaration(C, 'ATTACK_OPTION', { ...rule, maxBound: 'baseAttackBonus' }).some((p) => /maxBound/.test(p)));

// The gap is registered for the owner.
const reg = fs.readFileSync('docs/audits/phase-5c-engine-contract-gaps.md', 'utf8');
assert.match(reg, /## ECG-001 — Power Attack/);
assert.match(reg, /ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED/);
console.log('M1B-2b Power Attack contract-gap evidence OK (ECG-001; behavior unchanged)');
