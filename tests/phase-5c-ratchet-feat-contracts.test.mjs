// Phase 5C ratchet — Layer B tests: feat declarations are validated against the REAL V2 contracts (vocabulary read from the reader
// source and ModifierTypes at run time) and unsupported declarations are rejected. Valid JSON alone never certifies a feat.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import * as V from '../tools/phase-5c-ratchet/feat-contract-validator.mjs';

globalThis.window = globalThis.window || {};
registerFoundryPathLoader(); installFoundryShimGlobals();
const C = await V.loadContracts();

// Contract vocabularies come from the live sources.
const resolverSrc = fs.readFileSync('scripts/engine/combat/combat-option-resolver.js', 'utf8');
assert.deepEqual(C.rollDamageTargets, ['damage', 'damage.weapon', 'damage.ranged', 'damage.melee'], 'roll-path damage targets parsed from DAMAGE_TARGET_ALIASES');
assert.deepEqual([...C.rollPredicates].sort(), ['attack.weapon-matches-selected-choice', 'attack.with-melee', 'attack.with-ranged', 'range.within-point-blank']);
for (const p of C.rollPredicates) assert.ok(resolverSrc.includes(`case "${p}":`), `${p} is a real case label`);
const { ModifierType } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierTypes.js');
assert.deepEqual(C.modifierTypes, Object.values(ModifierType), 'bonus types are the live ModifierType values');
assert.deepEqual(C.attackOptionControls, ['flag', 'passive', 'slider', 'toggle']);
for (const f of ['option', 'control', 'min', 'max', 'attackModifier', 'damageModifier', 'damageExtraWeaponDice', 'requiresAttackType']) assert.ok(C.attackOptionFields.includes(f), `${f} is read by CombatOptionResolver`);
assert.ok(C.rageTypes.includes('RAGE_USES_BONUS') && C.rageFields.includes('value'));

// Positive: shipped declarations that conform.
const pack = V.loadPack();
const rec = (n) => pack.find((r) => r.name === n).system.abilityMeta;
assert.deepEqual(V.validateDeclaration(C, 'modifiers', rec('Martial Arts I').modifiers[0]), [], 'Martial Arts I dodge modifier conforms');
assert.deepEqual(V.validateDeclaration(C, 'ATTACK_OPTION', rec('Rapid Shot').rules.find((r) => r.type === 'ATTACK_OPTION')), [], 'Rapid Shot option conforms');
assert.deepEqual(V.validateDeclaration(C, 'RAGE', rec('Extra Rage').rules[0]), [], 'Extra Rage pack rule conforms');
assert.deepEqual(V.validateDeclaration(C, 'modifiers', rec('Point-Blank Shot').modifiers.find((m) => m.target === 'damage.ranged')), [], 'PBS damage modifier conforms to the roll path');

// Negative: each unsupported shape is rejected.
const has = (problems, re) => assert.ok(problems.some((p) => re.test(p)), `expected ${re} in ${JSON.stringify(problems)}`);
const base = { target: 'damage.ranged', value: 1, type: 'untyped', predicates: ['attack.with-ranged'] };
has(V.validateDeclaration(C, 'modifiers', { ...base, damageBonusFormula: 'BAB' }), /unsupported executable field "damageBonusFormula"/);
// Ability-bonus fields are objects to CombatOptionResolver (B2b): the exact structure is enforced; a bare number is rejected.
{ const opt = { type: 'ATTACK_OPTION', id: 'x', control: 'toggle' };
  assert.deepEqual(V.validateDeclaration(C, 'ATTACK_OPTION', rec('Echani Training').rules.find((r) => r.type === 'ATTACK_OPTION')), [], 'Echani damageAbilityBonus object conforms');
  has(V.validateDeclaration(C, 'ATTACK_OPTION', { ...opt, damageAbilityBonus: 2 }), /damageAbilityBonus" must be an object/);
  has(V.validateDeclaration(C, 'ATTACK_OPTION', { ...opt, attackAbilityBonus: { ability: 'luck' } }), /attackAbilityBonus.ability" "luck" is not an ability key/);
  has(V.validateDeclaration(C, 'ATTACK_OPTION', { ...opt, damageAbilityBonus: { ability: 'str', multiplier: 'double' } }), /damageAbilityBonus.multiplier" must be a finite number/);
  has(V.validateDeclaration(C, 'ATTACK_OPTION', { ...opt, damageAbilityBonus: { ability: 'str', bonusType: 'x' } }), /damageAbilityBonus.bonusType" is not read/);
  // defenseModifier is an object spread by the resolver (forwarded only: ECG-016 part A), not a number.
  for (const n of ['Sniper Shot', 'Tool Frenzy', 'Rebel Military Training']) assert.deepEqual(V.validateDeclaration(C, 'ATTACK_OPTION', rec(n).rules.find((r) => r.type === 'ATTACK_OPTION')), [], `${n} defenseModifier object conforms`);
  // weapon.rule: typed weapon rules read by collectWeaponRuleModifiers (read-set parsed per case from the resolver source).
  for (const [n, t] of [['Riflemaster', 'WEAPON_DAMAGE_DIE_SIZE_STEP'], ['Disabler', 'WEAPON_DAMAGE_DIE_SIZE_STEP'], ['Primitive Warrior', 'WEAPON_DAMAGE_DIE_STEP']]) assert.deepEqual(V.validateDeclaration(C, 'weapon.rule', rec(n).rules.find((r) => r.type === t)), [], `${n} ${t} conforms to weapon.rule`);
  // HP-Q3: oncePer is a player/GM-tracked limit (accepted with a known period, never executed); the registry entry must cite HP-Q3.
  assert.deepEqual(V.validateDeclaration(C, 'ATTACK_OPTION', rec('Flèche').rules.find((r) => r.type === 'ATTACK_OPTION')), [], 'Flèche (oncePer encounter) conforms as a player-tracked limit');
  has(V.validateDeclaration(C, 'ATTACK_OPTION', { ...opt, oncePer: 'fortnight' }), /"oncePer" "fortnight" is not a player-tracked limit period/);
  // HP-Q4 (owner, 2026-12-07): actionCost is a player/GM-tracked action expenditure when it names a standard action type (was rejected
  // before the ruling); unknown action types are still rejected, and the registry entry must cite HP-Q4.
  assert.deepEqual(V.validateDeclaration(C, 'ATTACK_OPTION', { ...opt, actionCost: 'swift' }), [], 'actionCost swift conforms as a player-tracked action cost');
  has(V.validateDeclaration(C, 'ATTACK_OPTION', { ...opt, actionCost: 'luxury' }), /"actionCost" "luxury" is not a player-tracked action type/);
  {
    const reg = JSON.parse(fs.readFileSync('data/audits/phase-5c-ratchet/executable-feat-declarations.json', 'utf8'));
    const fl = reg.entries.find((e) => e.feat === 'Flèche');
    const bad = V.checkRegistry(C, { entries: [{ ...fl, scope: 'PARTIAL: limit unmentioned' }] }, V.loadPack(), V.loadCanonicalIds());
    has(bad, /player\/GM-tracked limit.*cite HP-Q3/);
    const kt = reg.entries.find((e) => e.feat === "K'thri Training");
    const badKt = V.checkRegistry(C, { entries: [{ ...kt, scope: kt.scope.replace(/HP-Q4/g, 'owner') }] }, V.loadPack(), V.loadCanonicalIds());
    has(badKt, /player\/GM-tracked action cost.*cite HP-Q4/);
  }
  const wr = { type: 'WEAPON_DAMAGE_DIE_STEP', value: 1, weaponGroups: ['simple'] };
  assert.deepEqual(V.validateDeclaration(C, 'weapon.rule', { type: 'ATTACK_ABILITY_BONUS', ability: 'str', weaponGroups: ['thrown'] }), [], 'ATTACK_ABILITY_BONUS with scope conforms');
  assert.deepEqual(V.validateDeclaration(C, 'ATTACK_OPTION', rec('Mighty Throw').rules.find((r) => r.type === 'ATTACK_OPTION')), [], 'Mighty Throw passive option (attackAbilityBonus minimum 0) conforms');
  has(V.validateDeclaration(C, 'weapon.rule', { ...wr, type: 'WEAPON_PROPERTY_OVERRIDE' }), /not a certifiable numeric weapon rule/);
  has(V.validateDeclaration(C, 'weapon.rule', { ...wr, addProperty: 'double-weapon' }), /unsupported executable field "addProperty"/);
  has(V.validateDeclaration(C, 'weapon.rule', { ...wr, value: 0 }), /finite non-zero value/);
  has(V.validateDeclaration(C, 'weapon.rule', { type: 'WEAPON_DAMAGE_DIE_STEP', value: 1 }), /declares no weapon scope/);
  has(V.validateDeclaration(C, 'weapon.rule', { type: 'ATTACK_ABILITY_BONUS', ability: 'luck', weaponGroups: ['thrown'] }), /"ability" "luck" is not an ability key/);
  has(V.validateDeclaration(C, 'weapon.rule', { ...wr, weaponGroups: [3] }), /must be a string or an array of strings/);
  has(V.validateDeclaration(C, 'ATTACK_OPTION', { ...opt, defenseModifier: -5 }), /defenseModifier" must be an object/);
  has(V.validateDeclaration(C, 'ATTACK_OPTION', { ...opt, defenseModifier: { type: 'dodge', value: 2 } }), /defenseModifier.target" must be a non-empty string/);
  has(V.validateDeclaration(C, 'ATTACK_OPTION', { ...opt, defenseModifier: { target: 'defense.reflex', value: 'two' } }), /defenseModifier.value" must be a finite number/);
  has(V.validateDeclaration(C, 'ATTACK_OPTION', { ...opt, defenseModifier: { target: 'defense.reflex', valueFormula: 'halfLevel' } }), /defenseModifier.valueFormula" "halfLevel" is not read/);
  has(V.validateDeclaration(C, 'ATTACK_OPTION', { ...opt, defenseModifier: { target: 'defense.reflex', value: 2, stacking: 'x' } }), /defenseModifier.stacking" is not part/); }
has(V.validateDeclaration(C, 'modifiers', { ...base, type: 'luck' }), /not a ModifierType/);
has(V.validateDeclaration(C, 'modifiers', { ...base, predicates: ['target.is-flanked'] }), /not evaluated by modifierAppliesToWeaponRoll/);
has(V.validateDeclaration(C, 'modifiers', { ...base, target: 'attack.bonus' }), /skipped by collectModifierRollBonuses/);
has(V.validateDeclaration(C, 'modifiers', { ...base, target: 'damage.targetedArea' }), /accepted by no V2 reader/);
has(V.validateDeclaration(C, 'modifiers', { ...base, value: '1' }), /finite number/);
has(V.validateDeclaration(C, 'ATTACK_OPTION', { type: 'ATTACK_OPTION', option: 'powerAttack', control: 'slider', max: 'BAB' }), /"max" must be a finite number/);
has(V.validateDeclaration(C, 'ATTACK_OPTION', { type: 'ATTACK_OPTION', option: 'powerAttack', control: 'slider', maxBound: 'baseAttackBonus' }), /unsupported executable field "maxBound"/);
has(V.validateDeclaration(C, 'ATTACK_OPTION', { type: 'ATTACK_OPTION', option: 'x', control: 'dial' }), /not handled by CombatOptionResolver/);
has(V.validateDeclaration(C, 'ATTACK_OPTION', { type: 'ATTACK_OPTION', control: 'toggle' }), /needs option or id/);
has(V.validateDeclaration(C, 'RAGE', { type: 'RAGE_DURATION_BONUS', value: 2 }), /not read by RageEngine/);
has(V.validateDeclaration(C, 'RAGE', { type: 'RAGE_ACTION_MODE', activation: 'free', endDelayRounds: 1 }), /unsupported executable field "endDelayRounds"/);
has(V.validateDeclaration(C, 'nonsense', {}), /unknown contract/);

// Registry: strict, and syntactically valid entries are not enough.
const canonical = V.loadCanonicalIds();
const registry = JSON.parse(fs.readFileSync(V.REGISTRY_PATH, 'utf8'));
assert.deepEqual(V.checkRegistry(C, registry, pack, canonical), [], 'the committed registry conforms');
const pbsId = [...canonical.values()].find((r) => r.displayName === 'Point-Blank Shot')?.canonicalId;
assert.match(pbsId ?? '', /^[0-9a-f]{16}$/);
const entry = { feat: 'Point-Blank Shot', canonicalId: pbsId, carrier: 'modifiers', selector: { target: 'damage.ranged' }, contract: 'modifiers', consumer: 'modifiers.roll', expected: '+1 damage within point-blank', test: 'phase-5c-ratchet-feat-contracts.test.mjs', evidenceLevel: 'OFFLINE_TESTED', foundryTestRequired: 'live roll' };
assert.deepEqual(V.checkRegistry(C, { entries: [entry] }, pack, canonical), [], 'a conforming, consumer-identified, tested entry passes');
const fails = (e) => V.checkRegistry(C, { entries: [e] }, pack, canonical);
assert.ok(fails({ ...entry, consumer: 'MyNewEngine' }).some((f) => /not an identified V2 consumer/.test(f)));
assert.ok(fails({ ...entry, test: 'missing.test.mjs' }).some((f) => /regression test/.test(f)));
assert.ok(fails({ ...entry, canonicalId: 'feat:not-real' }).some((f) => /canonicalId not in/.test(f)));
assert.ok(fails({ ...entry, canonicalId: [...canonical.values()].find((r) => r.displayName === 'Dodge').canonicalId }).some((f) => /names a different feat/.test(f)), 'identity mismatch rejected');
assert.ok(fails({ ...entry, selector: { target: 'attack.bonus' } }).some((f) => /skipped by collectModifierRollBonuses/.test(f)), 'a declaration with no consumer cannot be certified');
assert.ok(fails({ ...entry, selector: { target: 'damage.nothing' } }).some((f) => /exactly one generated declaration/.test(f)));
assert.ok(V.checkRegistry(C, { entries: [entry, entry] }, pack, canonical).some((f) => /duplicate registry entry/.test(f)));

// Certification scope: offline evidence must say what live runtime evidence is still owed.
assert.ok(fails({ ...entry, evidenceLevel: undefined }).some((f) => /missing "evidenceLevel"/.test(f)));
assert.ok(fails({ ...entry, evidenceLevel: 'RUNTIME_CERTIFIED' }).some((f) => /evidenceLevel must be one of/.test(f)));
assert.ok(fails({ ...entry, foundryTestRequired: '' }).some((f) => /must state foundryTestRequired/.test(f)));

// Route check: the named consumer must be the reader of the record's execution model (no dead or dual routing).
const maId = [...canonical.values()].find((r) => r.displayName === 'Martial Arts I').canonicalId;
const ma = { feat: 'Martial Arts I', canonicalId: maId, carrier: 'modifiers', selector: { target: 'defense.reflex' }, contract: 'modifiers', consumer: 'modifiers.defenseState', expected: '+1 dodge Reflex', test: 'phase-5c-ratchet-feat-contracts.test.mjs', evidenceLevel: 'OFFLINE_TESTED', foundryTestRequired: 'live sheet' };
assert.deepEqual(fails(ma), [], 'PASSIVE/STATE defense record certified against the state reader');
assert.ok(fails({ ...ma, consumer: 'modifiers.engine' }).some((f) => /requires PASSIVE\/MODIFIER/.test(f)), 'STATE record cannot claim the ModifierEngine passive pool');
const idId = [...canonical.values()].find((r) => r.displayName === 'Improved Defenses').canonicalId;
assert.ok(fails({ ...ma, feat: 'Improved Defenses', canonicalId: idId }).some((f) => /requires PASSIVE\/STATE/.test(f)), 'MODIFIER record cannot claim the state reader');

// Resource contracts: read-sets parsed from the resolvers the real authorities call (one consumer per authority, no generic resource engine).
const rr = (n, k) => rec(n).resourceRules[k][0];
assert.deepEqual(V.validateDeclaration(C, 'resource.forcePointMax', rr('Force Boon', 'forcePoints')), [], 'Force Boon MAX_BONUS conforms');
assert.deepEqual(V.validateDeclaration(C, 'resource.forcePointDie', rr('Strong in the Force', 'forcePoints')), [], 'Strong in the Force DIE_SIZE conforms');
assert.deepEqual(V.validateDeclaration(C, 'resource.secondWind', rr('Extra Second Wind', 'secondWind')), [], 'Extra Second Wind conforms');
assert.deepEqual(V.validateDeclaration(C, 'resource.hitPointMax', rr('Toughness', 'hitPoints')), [], 'Toughness conforms');
has(V.validateDeclaration(C, 'resource.forcePointMax', { type: 'DIE_SIZE', value: 8 }), /not read by every resource.forcePointMax resolver/);
has(V.validateDeclaration(C, 'resource.forcePointMax', { type: 'MAX_BONUS', value: 3, perLevel: true }), /unsupported executable field "perLevel"/);
has(V.validateDeclaration(C, 'resource.hitPointMax', { type: 'MAX_BONUS_PER_LEVEL', value: 'level' }), /finite number/);
has(V.validateDeclaration(C, 'resource.unknown', { type: 'X' }), /unknown resource contract/);
const fbId = [...canonical.values()].find((r) => r.displayName === 'Force Boon').canonicalId;
const fb = { feat: 'Force Boon', canonicalId: fbId, carrier: 'resourceRules.forcePoints', selector: { type: 'MAX_BONUS' }, contract: 'resource.forcePointMax', consumer: 'resource.forcePointMax', expected: '+3 FP max', test: 'phase-5c-ratchet-feat-contracts.test.mjs', evidenceLevel: 'OFFLINE_TESTED', foundryTestRequired: 'live finalization' };
assert.deepEqual(fails(fb), [], 'resource entry routed to its authority passes');
assert.ok(fails({ ...fb, consumer: 'resource.forcePointDie', contract: 'resource.forcePointDie' }).some((f) => /not read by every resource.forcePointDie/.test(f)), 'MAX_BONUS cannot claim the die-size authority');
assert.ok(fails({ ...fb, carrier: 'resourceRules.hitPoints' }).some((f) => /expected exactly one generated declaration|reads resourceRules.forcePoints/.test(f)), 'carrier must be the authority key');
assert.ok(fails({ ...fb, contract: 'resource.secondWind' }).some((f) => /reads resourceRules.forcePoints under contract resource.forcePointMax/.test(f)), 'contract must equal the consumer');

// Skill contracts (batch 1): read-sets parsed from SkillFeatResolver; the protected skill roll (scripts/rolls/skills.js) must still call it.
assert.deepEqual(Object.keys(C.skillContracts).sort(), ['skill.checkBonus', 'skill.forcePointDie', 'skill.reroll', 'skill.rerollUpgrade', 'skill.teamBonus'], 'skill contracts incl. team scaling (AUD-RQ-FEA-003/EXP-1) and the Amendment 01 A1 Force Point die contract');
assert.deepEqual(Object.keys(C.proficiencyContracts), ['proficiency.armor'], 'proficiency contracts (Amendment A3)');
assert.deepEqual(Object.keys(C.defenseContracts), ['defense.betterAbility'], 'defense contracts (Amendment 01 A2)');
assert.equal(C.skillContracts['skill.teamBonus'].carrier, 'rules');
for (const f of ['baseValue', 'perMatchingAllyWithinRange', 'maxValue', 'bonusType', 'skillKeys']) assert.ok(C.skillContracts['skill.teamBonus'].fields.includes(f), `team field ${f} parsed from the resolver`);
assert.ok(!C.skillContracts['skill.teamBonus'].fields.includes('sourceName'), 'resolver-stamped fields are not declaration fields');
assert.ok(C.skillContracts['skill.checkBonus'].valueFormulas.includes('abilityDelta'), 'abilityDelta formula parsed from _resolveRuleValue');
const sk = (n, carrier, pred) => rec(n)[carrier].find(pred);
assert.deepEqual(V.validateDeclaration(C, 'skill.checkBonus', sk('Veteran Spacer', 'skillCheckBonuses', () => true)), [], 'Veteran Spacer conforms');
assert.deepEqual(V.validateDeclaration(C, 'skill.checkBonus', sk('Mind of Reason', 'skillCheckBonuses', () => true)), [], 'Mind of Reason abilityDelta conforms');
assert.deepEqual(V.validateDeclaration(C, 'skill.reroll', sk('Conditioning', 'skillRerolls', () => true)), [], 'Conditioning reroll conforms');
assert.deepEqual(V.validateDeclaration(C, 'skill.rerollUpgrade', sk('Perfect Swimmer', 'skillRerollOutcomeUpgrades', () => true)), [], 'Perfect Swimmer upgrade conforms');
assert.equal((rec('Wary Sentries').skillCheckBonuses ?? []).length, 0, 'Wary Sentries: static +3 removed (no double +3)');
const ws = rec('Wary Sentries').rules.find((r) => r.type === 'TEAM_FEAT_SKILL_BONUS');
assert.deepEqual(V.validateDeclaration(C, 'skill.teamBonus', ws), [], 'Wary Sentries team scaling conforms');
has(V.validateDeclaration(C, 'skill.teamBonus', { ...ws, maxValue: 'seven' }), /"maxValue" must be a finite number/);
has(V.validateDeclaration(C, 'skill.teamBonus', { ...ws, bonusType: 'teamwork' }), /not a ModifierType/);
has(V.validateDeclaration(C, 'skill.teamBonus', { ...ws, verifyPosition: true }), /unsupported executable field "verifyPosition"/);
has(V.validateDeclaration(C, 'skill.checkBonus', { skillKeys: ['pilot'], value: 2, context: 'starship' }), /unsupported executable field "context"/);
has(V.validateDeclaration(C, 'skill.checkBonus', { skillKeys: ['pilot'], valueFormula: 'halfLevelPlusCha' }), /not handled by _resolveRuleValue/);
has(V.validateDeclaration(C, 'skill.checkBonus', { skillKeys: ['pilot'] }), /finite value or a handled valueFormula/);
has(V.validateDeclaration(C, 'skill.reroll', { skillKeys: ['pilot'], outcome: 'keepBetter', value: 'x' }), /finite number/);
has(V.validateDeclaration(C, 'skill.nothing', {}), /unknown skill contract/);
const vsId = [...canonical.values()].find((r) => r.displayName === 'Veteran Spacer').canonicalId;
const vs = { feat: 'Veteran Spacer', canonicalId: vsId, carrier: 'skillCheckBonuses', selector: { id: 'veteran-spacer' }, contract: 'skill.checkBonus', consumer: 'skill.checkBonus', expected: '+5 Astrogate', test: 'feat-m1c-skill-family.test.mjs', evidenceLevel: 'OFFLINE_TESTED', foundryTestRequired: 'live roll' };
assert.deepEqual(fails(vs), [], 'skill entry routed to its authority passes');
assert.ok(fails({ ...vs, consumer: 'skill.reroll', contract: 'skill.reroll' }).some((f) => /reads abilityMeta.skillRerolls/.test(f)), 'a bonus cannot claim the reroll consumer');

console.log(`phase-5c ratchet Layer B OK (report: ${JSON.stringify(V.reportAll(C, pack).conforming)} conforming of ${V.reportAll(C, pack).declarations} shipped declarations)`);
