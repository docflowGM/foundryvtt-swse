// Phase 5C batch 2b — on-hit-effect ATTACK_OPTION feats through the REAL CombatOptionResolver + combat-roll-math.
// Certifies only what executes: the Staggering Attack (Galaxy at War p.26) -2 / -5 melee attack penalty. Every on-hit effect is checked to be
// forwarded intact by the resolver (declaration -> attack result), which is where execution stops today: CombatTargetEffectAdapter executes
// condition-track shifts only and none of these is one (ECG-014; spec tests/contract-gap-specs/ecg-014-feat-on-hit-effect-routing.spec.mjs).
// A forwarded effect is NOT an executed effect; the registry certifies none of them.
import assert from 'node:assert/strict';
import * as P from './helpers/feat-v2-probes.mjs';
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };

const sel = (o) => (o ? { combatOptions: { [o]: 1 }, attackOptions: { [o]: 1 } } : {});
const atk = (feats, weapon, opt) => {
  const a = P.makeActor({ feats: feats.map((n) => P.packFeat(n)) }); a.system.level = 6; a.system.heroicLevel = 6;
  return Number(P.math.resolveAttackBonus(a, weapon, null, sel(opt))?.total ?? NaN);
};
const M = P.melee(); const R = P.ranged();
const base = atk([], M);
assert.equal(atk(['Staggering Attack'], M, 'staggeringAttackMinor'), base - 2, 'Staggering Attack (-2): melee attack -2');
assert.equal(atk(['Staggering Attack'], M, 'staggeringAttackMajor'), base - 5, 'Staggering Attack (-5): melee attack -5');
assert.equal(atk(['Staggering Attack'], M), base, 'Staggering Attack not selected => no penalty');
assert.equal(atk(['Staggering Attack'], R, 'staggeringAttackMinor'), atk([], R), 'Staggering Attack is melee only');

// Forwarding evidence: each declared on-hit effect reaches the attack result unchanged (type and values), tagged with its option.
const unarmed = { ...P.melee({ unarmed: true, proficiency: 'unarmed', damage: '1d4' }), id: 'unarmed', name: 'Unarmed' };
const forwarded = (name, weapon, opt, ctx = {}) => {
  const feat = P.packFeat(name);
  const a = P.makeActor({ feats: [feat] });
  const rule = feat.system.abilityMeta.rules.find((r) => (r.option ?? r.id) === opt);
  const mods = P.CombatOptionResolver.collectAttackModifiers(a, weapon, { ...sel(opt), ...ctx });
  const got = mods.targetEffectsOnHit.filter((e) => e.sourceOption === opt).map(({ sourceOption, sourceName, ...e }) => e);
  assert.deepEqual(got, rule.targetEffectsOnHit, `${name}: on-hit effects forwarded intact`);
};
forwarded('Staggering Attack', M, 'staggeringAttackMinor');
forwarded('Staggering Attack', M, 'staggeringAttackMajor');
forwarded('Teräs Käsi Training', unarmed, 'terasKasiThreshold');
forwarded('Mechanical Martial Arts', unarmed, 'mechanicalMartialArts');

// Hybrid policy (owner 2026-12-05) — Zero Range is DECLARED_CONTEXT: selecting the option declares "within or adjacent"; the range band is the
// player-chosen attack-dialog band (no canvas). ECG-009 withdrawn. Declared-context handling:
const zr = (extra) => { const a = P.makeActor({ feats: [P.packFeat('Zero Range')] }); a.system.level = 6; a.system.heroicLevel = 6;
  return P.math.buildDamageFormula(P.math.resolveDamageComposition(a, R, { combatOptions: { zeroRange: true }, attackOptions: { zeroRange: true }, ...extra })); };
assert.equal(zr({ rangeBand: 'point-blank' }), '3d6 + 1d6 + 3', 'Zero Range declared at Point-Blank band (no canvas) => +1 die');
assert.equal(zr({ rangeBand: 'short' }), '3d6 + 3', 'Zero Range at Short band => nothing (band gate enforced)');
assert.equal(zr({}), '3d6 + 3', 'Zero Range with no band supplied => nothing (the band is a required declared fact; the dialog always supplies one)');
console.log('feat-b2b-on-hit-attack-options OK');
