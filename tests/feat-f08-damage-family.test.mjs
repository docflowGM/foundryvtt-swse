// F08 (damage: bonus damage, extra dice, DR/DT interactions) review, 2026-12-11. Offline evidence for 22 feats / 36 effects.
// Everything below executes the REAL resolvers (CombatOptionResolver + combat-roll-math, DamageResolutionEngine, SpeciesActivatedAbilityEngine)
// or scans runtime source to prove that a declaration has no reader (no false automation, no conflicting code).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as P from './helpers/feat-v2-probes.mjs';
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null, user: { isGM: true, targets: [] } };
for (const [f, fn] of [['core-attack-option', 'CoreAttackOption'], ['combat-feat-damage', 'CombatFeatDamage'], ['droid-combat', 'DroidCombat']]) {
  (await import(`/systems/foundryvtt-swse/scripts/engine/feats/${f}-runtime-patches.js`))[`register${fn}RuntimePatches`]();
}
const rt = await import('/systems/foundryvtt-swse/scripts/items/weapon-runtime/index.js');
const W = await import('./helpers/weapon-runtime-fixture.mjs'); rt.setSharedWeaponAuthorityRegistry(W.registry);
const canon = (k) => ({ id: `w-${k}`, ...W.stamped(k) });
const CANON = JSON.parse(fs.readFileSync('data/canonical/feats.json', 'utf8')).identities;
const canonFeat = (name) => CANON.find((x) => x.displayName === name);
const dmg = (feats, weapon, ctx = {}) => {
  const a = P.makeActor({ feats: feats.map((n) => P.packFeat(n)) }); a.system.level = 6; a.system.heroicLevel = 6;
  // Sport Hunter benefits require proficiency with the weapon used (main, Sport Hunter proficiency gate): grant the pistol and rifle groups
  a._unlockGrants = { proficiencies: { weapon: new Set(['pistols', 'rifles']) } };
  return P.math.buildDamageFormula(P.math.resolveDamageComposition(a, weapon, ctx));
};

// 1. Sport Hunter (Galaxy at War p.25): slugthrower rifle d8 -> d12 (two die-size steps), pistol +1 die at point-blank. Pack WEAPON_DAMAGE_DIE_SIZE_STEP
//    and ATTACK_OPTION are the ONLY live carriers: the hook (sport-hunter-normalization-hooks / runtime patches) is not registered anywhere.
{
  const rifle = canon('weapon-slugthrower-rifle');
  assert.equal(dmg([], rifle), '2d8 + 3');
  assert.equal(dmg(['Sport Hunter'], rifle), '2d12 + 3', 'slugthrower rifle: every d8 becomes d12');
  assert.equal(dmg(['Sport Hunter'], canon('weapon-slugthrower-pistol'), { rangeBand: 'point-blank' }), '2d6 + 1d6 + 3', 'slugthrower pistol point-blank: +1 weapon die');
  assert.equal(dmg(['Sport Hunter'], canon('weapon-slugthrower-pistol'), { rangeBand: 'short' }), '2d6 + 3', 'pistol outside point-blank: no die');
  const regSrc = fs.readFileSync('scripts/engine/feats/register-feat-runtime.js', 'utf8');
  assert.doesNotMatch(regSrc, /SportHunter|sport-hunter/, 'Sport Hunter hook/patch is not registered, so the pack carrier cannot double-apply');
}

// 2. Martial Arts I/II/III (Core Rulebook p.86 and later): +1 die step each on unarmed damage. Calculation evidence only; the pack-vs-hook
//    representation question (AUD-RQ-FEA-003) is untouched and these effects stay RULES_DECISION_REQUIRED in the matrix.
{
  const unarmed = P.melee({ name: 'Unarmed Attack', damage: '1d4', proficiency: 'unarmed' });
  const steps = [[[], '1d4 + 5'], [['Martial Arts I'], '1d6 + 5'], [['Martial Arts I', 'Martial Arts II'], '1d8 + 5'], [['Martial Arts I', 'Martial Arts II', 'Martial Arts III'], '1d10 + 5']];
  for (const [f, expected] of steps) assert.equal(dmg(f, unarmed, { unarmed: true }), expected, `Martial Arts chain ${f.length}`);
  assert.equal(dmg(['Martial Arts I'], P.melee(), {}), dmg([], P.melee(), {}), 'armed attacks are not stepped');
  const { unarmedAttackDoesNotProvoke } = await import('/systems/foundryvtt-swse/scripts/engine/combat/unarmed-attack-helper.js');
  const withMA = P.makeActor({ feats: [P.packFeat('Martial Arts I')] });
  assert.equal(unarmedAttackDoesNotProvoke(withMA), true, 'Martial Arts I: unarmed attacks do not provoke');
  assert.equal(unarmedAttackDoesNotProvoke(P.makeActor({})), false);
  const mod = P.CombatOptionResolver.collectAttackModifiers(withMA, unarmed, { unarmed: true });
  assert.equal(mod.flags.unarmedDoesNotProvokeAoO, true, 'resolver flag set for unarmed weapons');
  assert.notEqual(P.CombatOptionResolver.collectAttackModifiers(withMA, P.melee(), {}).flags.unarmedDoesNotProvokeAoO, true, 'flag not set for armed attacks');
}

// 3. Devastating Bellow (Rebellion Era Campaign Guide p.31): Bellow base damage 4d6 instead of 3d6; half damage on a miss. Executed by the species engine.
{
  const { SpeciesActivatedAbilityEngine } = await import('/systems/foundryvtt-swse/scripts/engine/species/species-activated-ability-engine.js');
  const { ConditionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/ConditionEngine.js');
  const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
  const rolled = [];
  globalThis.Roll = class { constructor(f) { this.f = f; } async evaluate() { rolled.push(this.f); this.total = 20; return this; } };
  ConditionEngine.applyConditionStep = async () => true;
  const cards = []; SWSEChat.postHTML = async (o) => { cards.push(o.content); return o; };
  const bellow = { name: 'Bellow', flags: { 'foundryvtt-swse': { speciesAbilityId: 'bellow' } } };
  const mkTarget = () => ({ actor: { name: 'Dummy', system: { defenses: { fortitude: { total: 25 } } } } });
  const ithorian = (feats) => ({ id: 'i', name: 'Ith', type: 'character', system: { level: 6 }, items: feats.map((n) => ({ type: 'feat', name: n, system: {} })) });
  game.user.targets = [mkTarget()];
  rolled.length = 0; let r = await SpeciesActivatedAbilityEngine.use(ithorian([]), bellow);
  assert.equal(r.damageFormula, '3d6', 'without the feat: 3d6');
  rolled.length = 0; r = await SpeciesActivatedAbilityEngine.use(ithorian(['Devastating Bellow']), bellow);
  assert.equal(r.damageFormula, '4d6', 'Devastating Bellow: 4d6');
  assert.match(cards.at(-1), /half on miss/);
  assert.match(cards.at(-1), /Fortitude 25; miss \(10 sonic damage, half on miss\)/, 'miss => half of the 20 rolled');
  // Limitation recorded in the report: the card reports damage per target; it does not apply HP loss (player/GM applies it).
}

// 4. Damage Conversion (Scavenger's Guide to Droids p.22): the engine carrier (resourceRules.conditionTrack) is now declared on the canonical record
//    (the pack carried only an unread phase10Special entry). The engine executes the replacement only when the player DECLARES use
//    (options.useDamageConversion); no production caller passes that option yet (interface need, see the report).
{
  const { registerFoundryPathLoader } = await import('./helpers/foundry-shim/register.mjs'); registerFoundryPathLoader();
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const { DamageResolutionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/damage-resolution-engine.js');
  ActorEngine.updateActorFlags = async (actor, scope, key, value) => { actor.flags[scope][key] = value; };
  const am = canonFeat('Damage Conversion').production.legacySystemCapture.abilityMeta;
  const rule = am.resourceRules.conditionTrack.find((x) => x.type === 'DROID_DAMAGE_CONVERSION_THRESHOLD_REPLACEMENT');
  assert.deepEqual([rule.additionalDamageBase, rule.additionalDamageIncrementPerEncounterUse, rule.excludesAreaAttack, rule.excludesDamageTypes], [10, 5, true, ['ion', 'force']], 'printed numbers and exclusions');
  const col = (arr) => { const a = [...arr]; a.get = (id) => a.find((x) => x.id === id); return a; };
  const mk = () => { const a = { id: 'd', name: 'Droid', type: 'character', flags: { 'foundryvtt-swse': {} }, effects: [],
    items: col([{ id: 'f0', type: 'feat', name: 'Damage Conversion', system: { abilityMeta: am } }]),
    system: { size: 'medium', hp: { value: 100, max: 100 }, conditionTrack: { current: 0 }, derived: { damageThreshold: 20 } } };
    a.getFlag = (s, k) => a.flags[s]?.[k]; a.setFlag = async (s, k, v) => { a.flags[s][k] = v; }; a.unsetFlag = async (s, k) => { delete a.flags[s][k]; }; return a; };
  const hit = async (a, damage, damageType, options) => { const r = await DamageResolutionEngine.resolveDamage({ actor: a, damage, damageType, source: null, options }); return r; };
  game.combat = { id: 'c1', started: true, round: 1, combatants: [] };
  const a = mk();
  assert.equal((await hit(a, 25, 'energy', {})).conditionAfter, 1, 'not declared: normal -1 step (declared context, never automatic)');
  const b = mk();
  const first = await hit(b, 25, 'energy', { useDamageConversion: true });
  assert.equal(first.conditionAfter, 0); assert.equal(first.damageConversion.additionalDamage, 10); assert.equal(first.damageToHP, 35);
  const second = await hit(b, 25, 'energy', { useDamageConversion: true });
  assert.equal(second.damageConversion.additionalDamage, 15, 'each later use in the encounter: +5');
  for (const [label, t, o] of [['area', 'energy', { useDamageConversion: true, areaAttack: true }], ['ion', 'ion', { useDamageConversion: true }], ['force', 'force', { useDamageConversion: true }]]) {
    const r = await hit(mk(), 25, t, o);
    assert.notEqual(r.damageConversion?.applied, true, `${label}: excluded by the printed rule`);
  }
  const src = fs.readFileSync('scripts/engine/combat/damage-resolution-engine.js', 'utf8');
  assert.match(src, /options\.useDamageConversion === true/);
  // No production caller supplies the declaration yet (documented interface need).
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.(js|hbs|html)$/.test(e.name) ? [path.join(d, e.name)] : []));
  const callers = [...walk('scripts'), ...walk('templates')].filter((f) => /useDamageConversion|damageConversion:/.test(fs.readFileSync(f, 'utf8')) && !/damage-resolution-engine|droid-combat-feat-normalization/.test(f));
  assert.deepEqual(callers, [], 'no UI/caller passes the declared Damage Conversion choice');
}

// 5. Declarations with no reader (no false automation / no double application): these effects execute nothing today.
{
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.js$/.test(e.name) ? [path.join(d, e.name)] : []));
  const SRC = walk('scripts').map((f) => [f, fs.readFileSync(f, 'utf8')]);
  const files = (needle, exclude = /normalization-hooks/) => SRC.filter(([f, t]) => t.includes(needle) && !exclude.test(f)).map(([f]) => f);
  for (const t of ['NEARBY_ALLIES_REACTION_ATTACK_ON_DAMAGE', 'MOVE_AFTER_SUCCESSFUL_AOO_DAMAGE', 'OPTIONAL_REDUCE_TO_ZERO_HP_INSTEAD_OF_KILL', 'ATTACK_OF_OPPORTUNITY_DAMAGE_RIDER'])
    assert.deepEqual(files(t), [], `no runtime reads ${t} (Stand Tall / Tactical Advantage / Brink of Death)`);
  // Brink of Death: the killing-blow branch of DamageResolutionEngine offers no attacker choice.
  const dre = fs.readFileSync('scripts/engine/combat/damage-resolution-engine.js', 'utf8');
  assert.doesNotMatch(dre, /spareKill|brink|reduceToZeroInstead|instead of (killing|death)/i);
  // Area/grenade/attack-option riders: readers exist in area-explosives-runtime-patches but nothing outside that file calls them (ECG-014).
  for (const fn of ['resolveAreaDamageRiders', 'resolveGrenadeDamageRiders']) {
    const users = SRC.filter(([f, t]) => new RegExp(`\\b${fn}\\b`).test(t) && !/area-explosives-runtime-patches/.test(f));
    assert.deepEqual(users, [], `${fn} has no external call site`);
  }
  // Inert hook duplicates of Ion Shielding / Damage Conversion: getDroidThresholdRiders is only exported/aliased, never called.
  for (const [f, t] of SRC.filter(([f]) => !/droid-combat-runtime-patches/.test(f)))
    assert.doesNotMatch(t.replace(/ruleData: \{ helper: 'CombatOptionResolver\.getDroidThresholdRiders'[^}]*\}/, ''), /getDroidThresholdRiders\(/, `${f} calls getDroidThresholdRiders`);
}

// 6. Tactical Advantage (Scum and Villainy p.25) manual standards 2-4 and Brink of Death (Legacy Era CG p.35) unresolved state.
{
  const ta = P.packFeat('Tactical Advantage');
  assert.match(String(ta.system.benefit || ta.system.description), /successfully damage an opponent using an\s*(<[^>]*>)*\s*Attack of Opportunity.*move 1 square/is, 'Tactical Advantage: printed text present');
  const hooks = await import('/systems/foundryvtt-swse/scripts/engine/feats/mobility-positioning-feat-normalization-hooks.js');
  const src = fs.readFileSync('scripts/engine/feats/mobility-positioning-feat-normalization-hooks.js', 'utf8');
  const block = src.slice(src.indexOf("id: 'tacticalAdvantage'"), src.indexOf("id: 'opportunisticRetreat'"));
  assert.match(block, /advisoryOnly: true/, 'Tactical Advantage: the movement is declared advisory only (no automation claim)');
  assert.doesNotMatch(block, /advisoryOnly: false/);
  assert.ok(hooks, 'module loads');
  const bod = P.packFeat('Brink of Death');
  assert.match(String(bod.system.benefit || bod.system.description), /choose to reduce the target to 0/i, 'Brink of Death: printed text present');
  assert.equal(bod.system.abilityMeta.damageResolutionRules[0].type, 'OPTIONAL_REDUCE_TO_ZERO_HP_INSTEAD_OF_KILL');
}
console.log('feat-f08-damage-family OK');
