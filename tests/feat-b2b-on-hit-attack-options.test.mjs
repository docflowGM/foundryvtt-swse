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

// AUD-RQ-FEA-006 (owner ruling 2026-12-07; Scum and Villainy p.24): Staggering Attack (S&V) may forgo only FEAT-granted extra damage dice;
// Sneak Attack talent dice do not qualify (a prerequisite does not expand the Benefit). The Galaxy at War feat of the same name is a distinct
// identity and must not carry this rule. Execution: forced movement is MANUAL_RESOLUTION (owner hybrid policy); removing the forgone dice from
// damage is ECG-014 part C. These assertions certify the canonical (player-facing) declaration only. No machine rule is declared: a typed
// forgo-extra-dice rule would expand the AUD-RQ-FEA-003 pack-vs-hook population (owner EXP authorization required) and ECG-014 part C has
// no vocabulary for it yet. Until both exist the pack must not carry one, and in particular none that names the Sneak Attack talent.
{
  const docs = (await import('node:fs')).readFileSync(new URL('../packs/feats.db', import.meta.url), 'utf8').split('\n').filter(Boolean).map(JSON.parse);
  const snv = docs.find((d) => d._id === 'c9c4130a55761330'); const gaw = docs.find((d) => d._id === '192923f60db38831');
  assert.equal(snv.name, 'Staggering Attack'); assert.equal(snv.system.source, 'Scum and Villainy'); assert.equal(snv.system.page, 24);
  assert.equal(gaw.name, 'Staggering Attack'); assert.equal(gaw.system.source, 'Galaxy at War');
  assert.notEqual(snv.system.slug, gaw.system.slug, 'same-name feats keep distinct slugs');
  assert.equal((snv.system.abilityMeta?.rules ?? []).length, 0, 'S&V carries no machine rule until EXP authorization and ECG-014 part C vocabulary exist');
  assert.ok(!JSON.stringify(snv.system.abilityMeta ?? {}).includes('sneakAttack'), 'no Sneak Attack talent source is declared eligible');
  assert.match(snv.system.benefit, /Only extra dice granted by a feat qualify/, 'Benefit: feat-granted dice only');
  assert.match(snv.system.benefit, /Sneak Attack talent cannot be sacrificed/, 'player-facing Benefit states the ruling');
  assert.ok(!/preserve this source tension/.test(snv.system.benefit + snv.system.description), 'research note no longer leaks into player text');
  assert.equal(snv.system.prerequisites, 'Sneak Attack talent, Rapid Shot, or Rapid Strike.', 'printed prerequisite unchanged');
  assert.ok(!(gaw.system.abilityMeta.rules ?? []).some((x) => /FORGO|sacrific/i.test(JSON.stringify(x))), 'Galaxy at War Staggering Attack does not carry the S&V rule');
  assert.deepEqual(gaw.system.abilityMeta.rules.map((x) => x.option), ['staggeringAttackMinor', 'staggeringAttackMajor'], 'GaW options unchanged');
}

// Echani Training (KOTOR CG p.33) single-unarmed-attack clause: DECLARED_CONTEXT (selecting the option declares "only one unarmed attack this
// turn"); double the Strength damage bonus, minimum +1. AUD-RQ-FEA-008 resolved (owner 2026-12-07): the feat's own Strength-derived contribution
// is at least +1 and a negative penalty is never doubled (it stays in the base damage once); the attack's final minimum damage is separate.
{
  const U = { ...P.melee({ unarmed: true, proficiency: 'unarmed', damage: '1d4' }), id: 'unarmed', name: 'Unarmed' };
  const d = (str, feats, on) => { const a = P.makeActor({ str, feats: feats.map((n) => P.packFeat(n)) }); a.system.level = 6; a.system.heroicLevel = 6;
    return P.math.buildDamageFormula(P.math.resolveDamageComposition(a, U, sel(on ? 'echaniSingleUnarmedStrike' : null))); };
  assert.equal(d(2, [], false), '1d4 + 5', 'fixture: unarmed 1d4 + Str 2 + half heroic 3');
  assert.equal(d(2, ['Echani Training'], true), '1d4 + 7', 'Echani: Str +2 doubled => +4');
  assert.equal(d(3, ['Echani Training'], true), '1d4 + 9', 'Echani: Str +3 doubled => +6');
  assert.equal(d(0, ['Echani Training'], true), '1d4 + 4', 'Echani: Str +0 => minimum +1');
  assert.equal(d(2, ['Echani Training'], false), '1d4 + 5', 'Echani not declared => no extra damage');
  // AUD-RQ-FEA-008: negative Strength => base penalty once, feat contribution +1
  assert.equal(d(-1, [], false), '1d4 + 2', 'fixture: Str -1 penalty in base damage once');
  assert.equal(d(-1, ['Echani Training'], true), '1d4 + 3', 'Echani Str -1: feat contributes the printed minimum +1 (penalty not doubled)');
  assert.equal(d(-2, ['Echani Training'], true), '1d4 + 2', 'Echani Str -2: feat contributes +1 (penalty not doubled)');
}
console.log('feat-b2b-on-hit-attack-options OK');
