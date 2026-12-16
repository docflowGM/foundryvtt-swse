#!/usr/bin/env node
// Phase 5C ratchet — Layer B: feat declarations must conform to the EXISTING V2 execution contracts.
//
// Contract vocabularies are derived from the real reader source and the real ModifierTypes module at run time — never from an
// independently invented schema:
//   * abilityMeta.modifiers (roll path): targets = "attack"/"attack.bonus" + DAMAGE_TARGET_ALIASES literal in
//     combat-option-resolver.js; predicates = the `case` labels of modifierAppliesToWeaponRoll (an unknown predicate makes the
//     reader skip the modifier); an attack target is read only with "attack.weapon-matches-selected-choice".
//   * abilityMeta.modifiers (ModifierEngine path): targets accepted by ModifierTypes.VALID_TARGET_PATTERNS; types = ModifierType.
//   * ATTACK_OPTION rules: fields = every option/merged/rule/raw property CombatOptionResolver reads; control ∈ the control literals CombatOptionResolver compares.
//   * RAGE_* rules: types compared by RageEngine (`rule.type === "RAGE_…"`), fields = every `rule.<field>` RageEngine reads.
// Strict validation applies to every declaration listed in data/audits/phase-5c-ratchet/executable-feat-declarations.json
// (declarations the feat workstream has certified as executable). All other feats are reported, not failed.
//
// Usage: node tools/phase-5c-ratchet/feat-contract-validator.mjs --check | --report
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
export const REGISTRY_PATH = 'data/audits/phase-5c-ratchet/executable-feat-declarations.json';
export const DISPLAY_FIELDS = new Set(['label', 'description', 'conditionSummary', 'metadataPhase', 'metadataNotes', 'status', 'priority', 'enabled', 'source', 'id', 'sourceName', 'summary', 'notes']);
export const SCOPE_FIELDS = new Set(['mechanicsMode', 'applicationScope', 'staticSheetPolicy', 'requiresRuntimeContext', 'requiresSelectedChoice', 'predicateRequirements']);

function functionBody(src, name, prefix = 'function ') {
  const i = src.indexOf(`${prefix}${name}(`);
  if (i < 0) return null;
  // skip the parameter list (default values such as `context = {}` contain braces)
  let k = src.indexOf('(', i); let parens = 0;
  for (; k < src.length; k += 1) { if (src[k] === '(') parens += 1; else if (src[k] === ')') { parens -= 1; if (parens === 0) break; } }
  let depth = 0; let started = false;
  for (let j = src.indexOf('{', k); j < src.length; j += 1) {
    if (src[j] === '{') { depth += 1; started = true; } else if (src[j] === '}') { depth -= 1; if (started && depth === 0) return src.slice(i, j + 1); }
  }
  return null;
}

export async function loadContracts() {
  const resolver = read('scripts/engine/combat/combat-option-resolver.js');
  const rage = read('scripts/engine/species/rage-engine.js');
  const aliasMatch = resolver.match(/const DAMAGE_TARGET_ALIASES = new Set\(\[([^\]]*)\]\)/);
  if (!aliasMatch) throw new Error('DAMAGE_TARGET_ALIASES literal not found in combat-option-resolver.js (contract source moved?)');
  const damageTargets = [...aliasMatch[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  const appliesBody = functionBody(resolver, 'modifierAppliesToWeaponRoll');
  const collectBody = functionBody(resolver, 'collectModifierRollBonuses');
  if (!appliesBody || !collectBody) throw new Error('roll-path modifier readers not found in combat-option-resolver.js');
  const rollPredicates = [...appliesBody.matchAll(/case "([^"]+)":/g)].map((m) => m[1]);
  const rollModifierFields = [...new Set([...`${appliesBody}${collectBody}`.matchAll(/\bmodifier\.(\w+)/g)].map((m) => m[1]))];
  const attackOptionFields = [...new Set([...resolver.matchAll(/\b(?:option|merged|rule|raw)\.([a-zA-Z_]\w*)/g)].map((m) => m[1]))];
  const attackOptionControls = [...new Set([...resolver.matchAll(/control(?: ===|:) "([a-z]+)"/g)].map((m) => m[1]))].sort();
  const rageTypes = [...new Set([...rage.matchAll(/rule\.type === "(RAGE_[A-Z_]+)"/g)].map((m) => m[1]))];
  const rageFields = [...new Set([...rage.matchAll(/\brule\.(\w+)/g)].map((m) => m[1]))];
  // ModifierEngine-path targets: the ModifierTypes patterns plus every target literal the engine/defense/derived readers reference.
  const engineReaders = ['scripts/engine/effects/modifiers/ModifierEngine.js', 'scripts/actors/derived/defense-calculator.js', 'scripts/actors/derived/derived-calculator.js'];
  const engineTargetLiterals = [...new Set(engineReaders.flatMap((f) => [...read(f).matchAll(/['"]((?:defense|skill|ability|hp|speed|initiative|bab|global)\.[A-Za-z][\w-]*)['"]/g)].map((m) => m[1])))].sort();
  // Resource-rule read-sets (abilityMeta.resourceRules.<key>), parsed from the feat-side resolvers that the real resource authorities call.
  // Each consumer = authority -> resolver method(s); the wiring call must exist in the authority source, the read-set is the rule types the
  // method switches on and the rule fields it reads. No generic resource engine: one consumer per existing authority.
  const metaSrc = read('scripts/engine/feats/meta-resource-feat-resolver.js');
  const fpRulesSrc = read('scripts/engine/feats/force-point-feat-rules.js');
  const RESOURCE_CONSUMERS = {
    'resource.forcePointMax': { key: 'forcePoints', authority: ['scripts/engine/force/force-points-service.js', 'scripts/data/force-points.js'], call: 'getForcePointMaxBonus(', methods: [[metaSrc, 'getForcePointMaxBonus'], [fpRulesSrc, 'getForcePointMaxBonus']] },
    'resource.forcePointDie': { key: 'forcePoints', authority: ['scripts/engine/force/force-points-service.js'], call: 'getForcePointDieSize(', methods: [[metaSrc, 'getForcePointDieSize'], [fpRulesSrc, 'getForcePointDieSize']] },
    'resource.secondWind': { key: 'secondWind', authority: ['scripts/governance/actor-engine/damage-condition-orchestration.js', 'scripts/apps/progression-framework/shell/mannequin/mannequin-builder.js'], call: 'getSecondWindRules(', methods: [[metaSrc, 'getSecondWindRules']] },
    'resource.hitPointMax': { key: 'hitPoints', authority: ['scripts/engine/HP/hp-accounting.js'], call: 'getHitPointMaxBonus(', methods: [[metaSrc, 'getHitPointMaxBonus']] },
    'resource.damageThreshold': { key: 'damageThreshold', authority: ['scripts/actors/derived/derived-calculator.js'], call: 'getDamageThresholdRules(', methods: [[metaSrc, 'getDamageThresholdRules']] },
    'resource.damage': { key: 'damage', authority: ['scripts/engine/combat/damage-resolution-engine.js'], call: 'getDamageRules(', methods: [[metaSrc, 'getDamageRules']] }
  };
  const resourceReadSets = {};
  for (const [consumer, spec] of Object.entries(RESOURCE_CONSUMERS)) {
    for (const file of spec.authority) if (!read(file).includes(spec.call)) throw new Error(`${file} no longer calls ${spec.call} (resource contract source moved?)`);
    const bodies = spec.methods.map(([src, name]) => { const b = functionBody(src, name, 'static '); if (!b) throw new Error(`resolver method ${name} not found`); return b; });
    // Every method that reads the rule type must accept it (no type that only one of two summed readers understands).
    const typeSets = bodies.map((b) => new Set([...b.matchAll(/rule\?\.type (?:!==|===) '([A-Z0-9_]+)'|case '([A-Z0-9_]+)':|\[((?:'[A-Z0-9_]+',?\s*)+)\]\.includes\(rule\?\.type\)/g)].flatMap((m) => m[3] ? [...m[3].matchAll(/'([A-Z0-9_]+)'/g)].map((x) => x[1]) : [m[1] ?? m[2]])));
    const types = [...typeSets[0]].filter((t) => typeSets.every((set) => set.has(t))).sort();
    const fields = [...new Set(bodies.flatMap((b) => [...b.matchAll(/\brule\??\.(\w+)/g)].map((m) => m[1])))].sort();
    resourceReadSets[consumer] = { key: spec.key, types, fields };
  }
  // Skill contracts: abilityMeta carriers read by SkillFeatResolver (whose output the protected skill roll adds / offers). Field read-sets
  // parsed from the reader methods. Team Feat scaling (TEAM_FEAT_SKILL_BONUS in abilityMeta.rules) is read by the same resolver's team methods
  // (AUD-RQ-FEA-003/EXP-1); getSkillCheckBonuses must still append buildTeamFeatBonuses.
  const skillSrc = read('scripts/engine/skills/skill-feat-resolver.js');
  const rollSrc = read('scripts/rolls/skills.js');
  for (const call of ['SkillFeatResolver.getSkillCheckBonuses(', 'SkillFeatResolver.buildRerollChatOptions(']) if (!rollSrc.includes(call)) throw new Error(`scripts/rolls/skills.js no longer calls ${call} (skill contract source moved?)`);
  const fieldsOf = (src, names, prefix = 'static ', re = /\brule\.(\w+)/g) => [...new Set(names.flatMap((n) => { const b = functionBody(src, n, prefix); if (!b) throw new Error(`reader ${n} not found`); return [...b.matchAll(re)].map((m) => m[1]); }))].sort();
  const matchFields = fieldsOf(skillSrc, ['_ruleMatchesSkill', '_ruleMatchesContext', '_resolveRuleValue']);
  const valueFormulas = [...(functionBody(skillSrc, '_resolveRuleValue', 'static ') ?? '').matchAll(/case '([A-Za-z]+)':/g)].map((m) => m[1]);
  const skillContracts = {
    'skill.checkBonus': { carrier: 'skillCheckBonuses', fields: [...new Set([...matchFields, ...fieldsOf(skillSrc, ['getSkillCheckBonuses'])])].sort(), valueFormulas },
    'skill.reroll': { carrier: 'skillRerolls', fields: [...new Set([...matchFields, ...fieldsOf(skillSrc, ['getSkillRerollOptions'])])].sort() },
    'skill.rerollUpgrade': { carrier: 'skillRerollOutcomeUpgrades', fields: [...new Set([...fieldsOf(skillSrc, ['_ruleMatchesSkill']), 'outcome'])].sort() },
    'skill.teamBonus': { carrier: 'rules', ruleType: 'TEAM_FEAT_SKILL_BONUS', fields: [...new Set(['type', ...fieldsOf(skillSrc, ['_ruleMatchesSkill', 'collectTeamFeatSkillRules', 'teamFeatCountKeys', 'buildTeamFeatBonuses'])])].filter((f) => !['sourceId', 'sourceName'].includes(f)).sort() }
  };
  // AMENDMENT 01 (A1, owner-authorized 2026-12-10): Force Point die upgrade. Read by SkillFeatResolver.getForcePointDieUpgrade, which the protected
  // skill roll (scripts/rolls/skills.js) calls to step up the Force Point die on a skill check. Field read-set parsed from the reader methods.
  if (!rollSrc.includes('SkillFeatResolver.getForcePointDieUpgrade(')) throw new Error('scripts/rolls/skills.js no longer calls SkillFeatResolver.getForcePointDieUpgrade (skill.forcePointDie contract source moved?)');
  if (!/compactKey\(rule\?\.type\) !== 'skillforcepointdieupgrade'/.test(functionBody(skillSrc, 'getForcePointDieUpgrade', 'static ') ?? '')) throw new Error('getForcePointDieUpgrade no longer selects SKILL_FORCE_POINT_DIE_UPGRADE');
  skillContracts['skill.forcePointDie'] = { carrier: 'rules', ruleType: 'SKILL_FORCE_POINT_DIE_UPGRADE', fields: [...new Set(['type', 'requiresContext', 'context', ...fieldsOf(skillSrc, ['getForcePointDieUpgrade', '_ruleMatchesSkill', '_ruleContextGatesMatch'])])].filter((f) => !['sourceId', 'sourceName'].includes(f)).sort() };
  // AMENDMENT 01 (A2, owner-authorized 2026-12-10): better-of-abilities defense. The LIVE reader is DefenseCalculator._getDefenseSourceProfile
  // (abilityMeta.defenseAbilityRules -> profile.defenseAbilityRules), consumed by _resolveDefenseAbilityFromProfile in calculate() for each of
  // the three defenses. (The module-level collectDefenseAbilityRule/resolveDefenseAbility pair has no caller and is deliberately NOT used as the source.)
  const defenseSrc = read('scripts/actors/derived/defense-calculator.js');
  const profileBody = functionBody(defenseSrc, '_getDefenseSourceProfile', 'static ');
  const ruleStart = profileBody?.indexOf('const abilityRules = item?.system?.abilityMeta?.defenseAbilityRules;') ?? -1;
  if (ruleStart < 0) throw new Error('_getDefenseSourceProfile no longer reads abilityMeta.defenseAbilityRules (defense.betterAbility contract source moved?)');
  const ruleRegion = profileBody.slice(ruleStart, profileBody.indexOf("executionModel === 'PASSIVE'", ruleStart));
  if (!/toUpperCase\(\) !== 'USE_BETTER_ABILITY'/.test(ruleRegion)) throw new Error('_getDefenseSourceProfile no longer selects USE_BETTER_ABILITY');
  const calcBody = functionBody(defenseSrc, 'calculate', 'static async ') ?? functionBody(defenseSrc, 'calculate', 'static ') ?? '';
  for (const d of ['reflex', 'fortitude', 'will']) if (!new RegExp(`_resolveDefenseAbilityFromProfile\\(actor, '${d}'`).test(calcBody)) throw new Error(`DefenseCalculator.calculate no longer resolves ${d} through _resolveDefenseAbilityFromProfile`);
  const defenseContracts = { 'defense.betterAbility': { carrier: 'defenseAbilityRules', ruleType: 'USE_BETTER_ABILITY', defenses: ['fortitude', 'reflex', 'will'], fields: [...new Set(['type', ...[...ruleRegion.matchAll(/\brule\??\.(\w+)/g)].map((m) => m[1])])].sort() } };
  // AMENDMENT A3 (P5C-RATCHET-AMEND-15, owner-approved design 2026-12-15): armor proficiency grants. The canonical carrier is abilityMeta.grants
  // (category PROFICIENCY, proficiencyType armor). UnlockAdapter.register routes it through processGrant/handleProficiency into
  // actor._unlockGrants.proficiencies.armor, which collectActorArmorProficiencies reads; armorProficiencyRank defines the category ladder. The field
  // read-set and the category set are parsed from those functions, never hand-listed.
  const unlockSrc = read('scripts/engine/abilities/unlock/unlock-adapter.js');
  const armorSrc = read('scripts/items/armor-data-resolver.js');
  const grantBody = `${functionBody(unlockSrc, 'processGrant', 'static ') ?? ''}\n${functionBody(unlockSrc, 'handleProficiency', 'static ') ?? ''}`;
  if (!/case 'PROFICIENCY':[\s\S]*?this\.handleProficiency\(/.test(grantBody)) throw new Error('UnlockAdapter.processGrant no longer routes PROFICIENCY to handleProficiency (proficiency.armor contract source moved?)');
  if (!/actor\._unlockGrants\.proficiencies\[proficiencyType\]/.test(grantBody)) throw new Error('UnlockAdapter.handleProficiency no longer writes _unlockGrants.proficiencies[proficiencyType] (proficiency.armor contract source moved?)');
  if (!/collectTruthyKeys\(actor\?\._unlockGrants\?\.proficiencies\?\.armor, candidates\)/.test(functionBody(armorSrc, 'collectActorArmorProficiencies') ?? '')) throw new Error('collectActorArmorProficiencies no longer reads _unlockGrants.proficiencies.armor (proficiency.armor contract source moved?)');
  const rankBody = functionBody(armorSrc, 'armorProficiencyRank') ?? '';
  const armorCategories = [...rankBody.matchAll(/raw\.includes\('(\w+)'\)/g)].map((m) => m[1]).sort();
  if (armorCategories.length !== 3) throw new Error('armorProficiencyRank category ladder not parsed (proficiency.armor contract source moved?)');
  const proficiencyContracts = { 'proficiency.armor': { carrier: 'grants', grantCategory: 'PROFICIENCY', proficiencyType: 'armor', categories: armorCategories, fields: [...new Set([...grantBody.matchAll(/\bgrant\??\.(\w+)/g)].map((m) => m[1]))].sort() } };
  if (!/static getSkillCheckBonuses[\s\S]*?this\.buildTeamFeatBonuses\(/.test(skillSrc)) throw new Error('getSkillCheckBonuses no longer appends buildTeamFeatBonuses (skill.teamBonus contract source moved?)');
  if (!/rule\?\.type !== 'TEAM_FEAT_SKILL_BONUS'/.test(functionBody(skillSrc, 'collectTeamFeatSkillRules', 'static ') ?? '')) throw new Error('collectTeamFeatSkillRules no longer selects TEAM_FEAT_SKILL_BONUS');
  // Weapon rules (abilityMeta.rules typed weapon rules): CombatOptionResolver.collectWeaponRuleModifiers switches on rule.type; each case
  // that gates on ruleAppliesToWeapon(rule, ...) also reads that function's weapon-scope fields. Read-set per type = the case body's rule.*
  // reads (+ the scope fields when gated). Only the numeric damage/attack outputs are certifiable here: flag-only cases (property, brace,
  // effective size) publish flags whose downstream consumers are proven separately or not at all (ECG-019).
  const weaponCollect = functionBody(resolver, 'collectWeaponRuleModifiers');
  const weaponApplies = functionBody(resolver, 'ruleAppliesToWeapon');
  if (!weaponCollect || !weaponApplies) throw new Error('collectWeaponRuleModifiers / ruleAppliesToWeapon not found in combat-option-resolver.js (weapon.rule contract source moved?)');
  const weaponScopeFields = [...new Set([...weaponApplies.matchAll(/\brule\.(\w+)/g)].map((m) => m[1]))].sort();
  const weaponRuleTypes = {};
  const segs = weaponCollect.split(/case "([A-Z_]+)":/);
  for (let i = 1; i < segs.length; i += 2) {
    const body = segs[i + 1].split(/\bdefault:/)[0];
    const gated = /ruleAppliesToWeapon\(rule\b/.test(body);
    weaponRuleTypes[segs[i]] = { gated, fields: [...new Set([...[...body.matchAll(/\brule\.(\w+)/g)].map((m) => m[1]), ...(gated ? weaponScopeFields : [])])].sort() };
  }
  // Certifiable weapon-rule outputs: those combat-roll-math folds into the attack total / damage formula.
  const WEAPON_RULE_NUMERIC = ['WEAPON_DAMAGE_DIE_STEP', 'WEAPON_DAMAGE_DIE_SIZE_STEP', 'ATTACK_ABILITY_BONUS', 'WEAPON_ATTACK_BONUS', 'WEAPON_DAMAGE_BONUS'];
  for (const t of WEAPON_RULE_NUMERIC) if (!weaponRuleTypes[t]?.gated) throw new Error(`weapon rule ${t} is no longer a weapon-scoped case of collectWeaponRuleModifiers`);
  const types = await import(pathToFileURL(path.join(ROOT, 'scripts/engine/effects/modifiers/ModifierTypes.js')).href);
  return {
    sources: { resolver: 'scripts/engine/combat/combat-option-resolver.js', rage: 'scripts/engine/species/rage-engine.js', types: 'scripts/engine/effects/modifiers/ModifierTypes.js' },
    modifierTypes: Object.values(types.ModifierType),
    targetPatterns: Object.values(types.VALID_TARGET_PATTERNS),
    engineTargetLiterals,
    rollAttackTargets: ['attack', 'attack.bonus'],
    rollDamageTargets: damageTargets,
    rollPredicates,
    rollModifierFields,
    attackOptionFields,
    attackOptionControls,
    rageTypes,
    rageFields,
    resourceReadSets,
    skillContracts,
    defenseContracts,
    proficiencyContracts,
    weaponRuleTypes,
    weaponRuleNumeric: WEAPON_RULE_NUMERIC,
    consumers: {
      'skill.checkBonus': 'scripts/rolls/skills.js featSkillBonuses <- SkillFeatResolver.getSkillCheckBonuses (abilityMeta.skillCheckBonuses)',
      'skill.reroll': 'scripts/rolls/skills.js buildRerollChatOptions <- SkillFeatResolver.getSkillRerollOptions (abilityMeta.skillRerolls)',
      'skill.rerollUpgrade': 'SkillFeatResolver.getSkillRerollOptions outcome upgrade (abilityMeta.skillRerollOutcomeUpgrades; never grants a reroll)',
      'skill.teamBonus': 'scripts/rolls/skills.js featSkillBonuses <- SkillFeatResolver.getSkillCheckBonuses -> buildTeamFeatBonuses (abilityMeta.rules TEAM_FEAT_SKILL_BONUS; ally count player-declared via the roll prompt)',
      'skill.forcePointDie': 'scripts/rolls/skills.js <- SkillFeatResolver.getForcePointDieUpgrade (abilityMeta.rules SKILL_FORCE_POINT_DIE_UPGRADE; steps the Force Point die on the matching skill check)',
      'defense.betterAbility': 'DefenseCalculator.calculate -> _resolveDefenseAbilityFromProfile <- _getDefenseSourceProfile (abilityMeta.defenseAbilityRules USE_BETTER_ABILITY; the better named ability modifier, used once)',
      'proficiency.armor': 'UnlockAdapter.processGrant/handleProficiency -> actor._unlockGrants.proficiencies.armor -> collectActorArmorProficiencies (abilityMeta.grants PROFICIENCY armor; the category covers lower categories via armorProficiencyCovers)',
      'resource.forcePointMax': 'ForcePointsService.getMax + calculateMaxForcePointsForBuildPlan <- MetaResourceFeatResolver/ForcePointFeatRules.getForcePointMaxBonus (one contribution per non-repeatable feat identity)',
      'resource.forcePointDie': 'ForcePointsService.getDieSize/getScalingDice <- MetaResourceFeatResolver/ForcePointFeatRules.getForcePointDieSize',
      'resource.secondWind': 'SecondWindRules.calculateMaxUses/canUseSecondWind (damage-condition-orchestration apply/reset, progression mannequin) <- MetaResourceFeatResolver.getSecondWindRules',
      'resource.hitPointMax': 'hp-accounting readHpContributions/planHpRecompute (ActorEngine.recomputeHP is the sole writer) <- MetaResourceFeatResolver.getHitPointMaxBonus',
      'resource.damageThreshold': 'DerivedCalculator.computeAll system.derived.damageThreshold (the single DT authority ThresholdEngine consumes) <- MetaResourceFeatResolver.getDamageThresholdRules',
      'resource.damage': 'DamageResolutionEngine.resolveDamage threshold condition-track shift <- MetaResourceFeatResolver.getDamageRules',
      'modifiers.roll': 'CombatOptionResolver.collectModifierRollBonuses (combat-option-resolver.js)',
      'modifiers.engine': 'PassiveAdapter.handleModifier -> ModifierEngine._getPassiveModifiers / DefenseCalculator / DerivedCalculator',
      'modifiers.defenseState': 'DefenseCalculator._getDefenseSourceProfile (PASSIVE/STATE defense modifiers) -> _sumPassiveStateDefenseModifiers (totals; dodge stripped when flat-footed)',
      ATTACK_OPTION: 'CombatOptionResolver._getAvailableAttackOptionsBase -> hydrateOption -> _collectAttackModifiersBase',
      RAGE: 'RageEngine (rage-engine.js)',
      'weapon.rule': 'CombatOptionResolver.collectWeaponRuleModifiers (weapon-scoped by ruleAppliesToWeapon) -> combat-roll-math resolveAttackBonus / resolveDamageComposition'
    }
  };
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const NUMERIC_OPTION_FIELDS = new Set(['min', 'max', 'maximum', 'minimum', 'step', 'attackModifier', 'damageModifier', 'damageExtraWeaponDice', 'damageDiceStepBonus', 'extraDice', 'ammoCost', 'ammunitionCost', 'criticalThreatMin', 'criticalThreatNaturalMin', 'criticalMultiplierMin', 'critMultiplierMin', 'criticalDamageDieStepBonus', 'value']);
// attackAbilityBonus / damageAbilityBonus are OBJECTS to CombatOptionResolver._collectAttackModifiersBase ({ability|key, multiplier, minimum};
// ability sliced to 3 letters, default 'str'). A bare number would silently compute as Strength x1, so the exact structure is enforced.
const ABILITY_BONUS_FIELDS = new Set(['attackAbilityBonus', 'damageAbilityBonus']);
// Owner decision HP-Q3 (2026-12-07): once-per-turn/round/encounter limits are tracked by the player or GM; no automatic enforcement is
// required. `oncePer` is therefore accepted as a PLAYER/GM-TRACKED LIMIT declaration (never executed by CombatOptionResolver) when it names a
// known period, and checkRegistry requires a certified entry whose declaration carries it to cite HP-Q3 in its scope, so a manual limit is
// never presented as automated. Resource expenditures are NOT covered and stay unsupported.
export const PLAYER_TRACKED_LIMIT_PERIODS = Object.freeze(['turn', 'round', 'encounter', 'day']);
// Owner decision HP-Q4 (2026-12-07, K'thri Training): a declared action cost is tracked by the player or GM; no automatic action tracker is
// required. `actionCost` is accepted as a PLAYER/GM-TRACKED ACTION EXPENDITURE (never executed by CombatOptionResolver) when it names a
// standard SWSE action type, and checkRegistry requires a certified entry whose declaration carries it to cite HP-Q4 in its scope.
export const PLAYER_TRACKED_ACTION_COSTS = Object.freeze(['free', 'swift', 'move', 'standard', 'fullRound', 'reaction']);
const ABILITY_KEYS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
function abilityBonusProblems(k, v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return [`field "${k}" must be an object {ability, multiplier, minimum} (read as one by CombatOptionResolver)`];
  const p = [];
  for (const key of Object.keys(v)) if (!['ability', 'key', 'multiplier', 'minimum'].includes(key)) p.push(`field "${k}.${key}" is not read by CombatOptionResolver`);
  const ab = v.ability ?? v.key;
  if (ab !== undefined && !ABILITY_KEYS.includes(String(ab).toLowerCase().slice(0, 3))) p.push(`field "${k}.ability" "${ab}" is not an ability key`);
  for (const n of ['multiplier', 'minimum']) if (v[n] !== undefined && !isNum(v[n])) p.push(`field "${k}.${n}" must be a finite number`);
  return p;
}

// defenseModifier is an OBJECT to CombatOptionResolver._collectAttackModifiersBase: it is spread into result.defenseModifiers with
// value = defenseModifier.value ?? the selected option value. valueFormula 'value' restates that default; any other formula is not read.
// NOTE: result.defenseModifiers has no downstream consumer (ECG-016 part A) — conformance here means "forwarded intact", not "applied".
function defenseModifierProblems(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return ['field "defenseModifier" must be an object {target, type, value|valueFormula, duration} (spread by CombatOptionResolver)'];
  const p = [];
  for (const key of Object.keys(v)) if (!['target', 'type', 'value', 'valueFormula', 'duration'].includes(key)) p.push(`field "defenseModifier.${key}" is not part of the forwarded defense modifier`);
  if (typeof v.target !== 'string' || !v.target) p.push('field "defenseModifier.target" must be a non-empty string');
  if (v.value !== undefined && !isNum(v.value)) p.push('field "defenseModifier.value" must be a finite number');
  if (v.valueFormula !== undefined && v.valueFormula !== 'value') p.push(`field "defenseModifier.valueFormula" "${v.valueFormula}" is not read (only the selected value is used when value is absent)`);
  return p;
}

// Validate ONE declaration against the contract it claims. Returns a list of problems (empty = conforms).
export function validateDeclaration(C, contract, decl) {
  const problems = [];
  if (!decl || typeof decl !== 'object') return ['declaration is not an object'];
  if (contract === 'modifiers') {
    const targets = Array.isArray(decl.target) ? decl.target : [decl.target];
    if (!targets.length || targets.some((t) => typeof t !== 'string' || !t)) problems.push('modifier.target missing');
    if (!isNum(decl.value)) problems.push('modifier.value must be a finite number');
    if (!C.modifierTypes.includes(decl.type)) problems.push(`modifier.type "${decl.type}" is not a ModifierType`);
    const preds = Array.isArray(decl.predicates) ? decl.predicates : [];
    for (const t of targets) {
      const roll = C.rollAttackTargets.includes(t) || C.rollDamageTargets.includes(t);
      if (roll) {
        for (const p of preds) if (!C.rollPredicates.includes(p)) problems.push(`predicate "${p}" is not evaluated by modifierAppliesToWeaponRoll (reader would skip the modifier)`);
        if (C.rollAttackTargets.includes(t) && !preds.includes('attack.weapon-matches-selected-choice')) problems.push(`attack target "${t}" without "attack.weapon-matches-selected-choice" is skipped by collectModifierRollBonuses; executable only through a subtype-routed reader proven by a registry test`);
      } else if (C.targetPatterns.some((re) => re.test(t)) || C.engineTargetLiterals.includes(t)) {
        if (preds.length) problems.push(`predicates on ModifierEngine target "${t}" have no proven reader in this validator; declare via an approved contract`);
      } else problems.push(`target "${t}" is accepted by no V2 reader (roll-path aliases, ModifierTypes.VALID_TARGET_PATTERNS, or a target literal read by ModifierEngine/DefenseCalculator/DerivedCalculator)`);
    }
    const allowed = new Set([...C.rollModifierFields, 'target', 'value', 'type', 'predicates', ...DISPLAY_FIELDS, ...SCOPE_FIELDS]);
    for (const k of Object.keys(decl)) if (!allowed.has(k)) problems.push(`unsupported executable field "${k}"`);
  } else if (contract === 'ATTACK_OPTION') {
    if (decl.type !== 'ATTACK_OPTION') problems.push('rule.type must be ATTACK_OPTION');
    if (!(decl.option ?? decl.id)) problems.push('ATTACK_OPTION needs option or id');
    const control = decl.control ?? decl.inputType ?? 'toggle';
    if (!C.attackOptionControls.includes(control)) problems.push(`control "${control}" is not handled by CombatOptionResolver (${C.attackOptionControls.join('/')})`);
    const allowed = new Set([...C.attackOptionFields, 'type', ...DISPLAY_FIELDS]);
    for (const [k, v] of Object.entries(decl)) {
      if (k === 'oncePer') { if (!PLAYER_TRACKED_LIMIT_PERIODS.includes(v)) problems.push(`field "oncePer" "${v}" is not a player-tracked limit period (${PLAYER_TRACKED_LIMIT_PERIODS.join('/')})`); continue; }
      if (k === 'actionCost') { if (!PLAYER_TRACKED_ACTION_COSTS.includes(v)) problems.push(`field "actionCost" "${v}" is not a player-tracked action type (${PLAYER_TRACKED_ACTION_COSTS.join('/')})`); continue; }
      if (!allowed.has(k)) problems.push(`unsupported executable field "${k}" (not read by CombatOptionResolver)`);
      else if (NUMERIC_OPTION_FIELDS.has(k) && v !== undefined && !isNum(v)) problems.push(`field "${k}" must be a finite number (non-numeric values are undocumented sentinels)`);
      else if (ABILITY_BONUS_FIELDS.has(k) && v !== undefined) problems.push(...abilityBonusProblems(k, v));
      else if (k === 'defenseModifier' && v !== undefined) problems.push(...defenseModifierProblems(v));
    }
  } else if (contract === 'RAGE') {
    if (!C.rageTypes.includes(decl.type)) problems.push(`rule.type "${decl.type}" is not read by RageEngine`);
    const allowed = new Set([...C.rageFields, ...DISPLAY_FIELDS]);
    for (const k of Object.keys(decl)) if (!allowed.has(k)) problems.push(`unsupported executable field "${k}" (not read by RageEngine)`);
    if ('value' in decl && !isNum(decl.value)) problems.push('rule.value must be a finite number');
  } else if (contract === 'weapon.rule') {
    const wr = C.weaponRuleTypes[decl.type];
    if (!wr || !C.weaponRuleNumeric.includes(decl.type)) return [`rule.type "${decl.type}" is not a certifiable numeric weapon rule (${C.weaponRuleNumeric.join('/')})`];
    const allowed = new Set([...wr.fields, 'type', ...DISPLAY_FIELDS]);
    for (const k of Object.keys(decl)) if (!allowed.has(k)) problems.push(`unsupported executable field "${k}" (not read by collectWeaponRuleModifiers for ${decl.type})`);
    if (decl.type === 'ATTACK_ABILITY_BONUS') { if (!ABILITY_KEYS.includes(String(decl.ability ?? 'str').toLowerCase().slice(0, 3))) problems.push(`field "ability" "${decl.ability}" is not an ability key`); }
    else { const v = decl.value ?? decl.steps ?? decl.bonus; if (!isNum(v) || v === 0) problems.push('weapon rule needs a finite non-zero value'); }
    for (const f of ['weaponGroups', 'groups', 'requiresWeaponGroups', 'requiresWeaponText', 'weaponText']) if (decl[f] !== undefined && !(Array.isArray(decl[f]) ? decl[f].every((x) => typeof x === 'string' && x) : typeof decl[f] === 'string' && decl[f])) problems.push(`field "${f}" must be a string or an array of strings`);
    if (!['weaponGroups', 'groups', 'requiresWeaponGroups', 'requiresWeaponText', 'weaponText', 'selectedChoice'].some((f) => decl[f] !== undefined)) problems.push('weapon rule declares no weapon scope (it would apply to every weapon)');
  } else if (contract.startsWith('skill.')) {
    const sc = C.skillContracts[contract];
    if (!sc) return [`unknown skill contract "${contract}"`];
    const allowed = new Set([...sc.fields, ...DISPLAY_FIELDS, ...SCOPE_FIELDS, 'featName']);
    for (const k of Object.keys(decl)) if (!allowed.has(k)) problems.push(`unsupported executable field "${k}" (not read by the ${contract} reader)`);
    if (contract === 'skill.checkBonus') {
      if (decl.valueFormula !== undefined && !sc.valueFormulas.includes(decl.valueFormula)) problems.push(`valueFormula "${decl.valueFormula}" is not handled by _resolveRuleValue (${sc.valueFormulas.join('/')})`);
      if (decl.valueFormula === undefined && !isNum(decl.value)) problems.push('skill bonus needs a finite value or a handled valueFormula');
    }
    if ('value' in decl && contract !== 'skill.checkBonus' && !isNum(decl.value)) problems.push('rule.value must be a finite number');
    if (contract === 'skill.teamBonus') {
      if (decl.type !== sc.ruleType) problems.push(`rule.type "${decl.type}" is not ${sc.ruleType}`);
      for (const f of ['baseValue', 'perMatchingAllyWithinRange', 'maxValue', 'rangeSquares']) if (!isNum(decl[f])) problems.push(`team rule field "${f}" must be a finite number`);
      if (!C.modifierTypes.includes(decl.bonusType)) problems.push(`bonusType "${decl.bonusType}" is not a ModifierType`);
    }
    if (contract === 'skill.forcePointDie') {
      if (decl.type !== sc.ruleType) problems.push(`rule.type "${decl.type}" is not ${sc.ruleType}`);
      if (!isNum(decl.dieUpgradeSteps) || decl.dieUpgradeSteps <= 0) problems.push('dieUpgradeSteps must be a finite positive number');
      if (!(Array.isArray(decl.skillKeys) ? decl.skillKeys.length > 0 && decl.skillKeys.every((k) => typeof k === 'string' && k) : typeof decl.skillKeys === 'string' && decl.skillKeys)) problems.push('skillKeys must name the skill(s) the upgrade applies to (a missing scope would upgrade every skill)');
    }
  } else if (contract.startsWith('defense.')) {
    const dc = C.defenseContracts[contract];
    if (!dc) return [`unknown defense contract "${contract}"`];
    const allowed = new Set([...dc.fields, ...DISPLAY_FIELDS]);
    for (const k of Object.keys(decl)) if (!allowed.has(k)) problems.push(`unsupported executable field "${k}" (not read by DefenseCalculator._getDefenseSourceProfile)`);
    if (decl.type !== dc.ruleType) problems.push(`rule.type "${decl.type}" is not ${dc.ruleType}`);
    if (!dc.defenses.includes(String(decl.defense ?? '').toLowerCase())) problems.push(`defense "${decl.defense}" is not one DefenseCalculator resolves (${dc.defenses.join('/')})`);
    const abil = Array.isArray(decl.abilities) ? decl.abilities.map((a) => String(a ?? '').toLowerCase().slice(0, 3)) : [];
    if (abil.length < 2 || abil.some((a) => !ABILITY_KEYS.includes(a))) problems.push('abilities must name at least two ability keys (the better modifier is used)');
  } else if (contract.startsWith('proficiency.')) {
    const pc = C.proficiencyContracts[contract];
    if (!pc) return [`unknown proficiency contract "${contract}"`];
    const allowed = new Set([...pc.fields, ...DISPLAY_FIELDS]);
    for (const k of Object.keys(decl)) if (!allowed.has(k)) problems.push(`unsupported executable field "${k}" (not read by UnlockAdapter.handleProficiency)`);
    if (decl.category !== pc.grantCategory) problems.push(`grant category "${decl.category}" is not ${pc.grantCategory}`);
    if (decl.proficiencyType !== pc.proficiencyType) problems.push(`proficiencyType "${decl.proficiencyType}" is not ${pc.proficiencyType}`);
    const list = Array.isArray(decl.proficiencies) ? decl.proficiencies : [];
    if (list.length < 1) problems.push('proficiencies must name at least one armor category');
    for (const c of list) if (!pc.categories.includes(String(c))) problems.push(`proficiency "${c}" is not an armor category (${pc.categories.join('/')})`);
  } else if (contract.startsWith('resource.')) {
    const rs = C.resourceReadSets[contract];
    if (!rs) return [`unknown resource contract "${contract}"`];
    if (!rs.types.includes(decl.type)) problems.push(`resource rule type "${decl.type}" is not read by every ${contract} resolver (${rs.types.join('/')})`);
    const allowed = new Set([...rs.fields, 'type', ...DISPLAY_FIELDS]);
    for (const k of Object.keys(decl)) if (!allowed.has(k)) problems.push(`unsupported executable field "${k}" (not read by the ${contract} resolver)`);
    if ('value' in decl && !isNum(decl.value)) problems.push('rule.value must be a finite number');
  } else problems.push(`unknown contract "${contract}"`);
  return problems;
}

export function loadPack() { return read('packs/feats.db').split('\n').filter(Boolean).map((l) => JSON.parse(l)); }
export function loadCanonicalIds() {
  const c = JSON.parse(read('data/canonical/feats.json'));
  const list = Array.isArray(c) ? c : (c.identities ?? c.feats ?? c.records ?? Object.values(c).find(Array.isArray) ?? []);
  return new Map(list.map((r) => [r.canonicalId ?? r.id, r]));
}

function selectEffect(record, entry) {
  const meta = record?.system?.abilityMeta ?? {};
  const list = entry.carrier === 'modifiers' ? (meta.modifiers ?? [])
    : String(entry.carrier).startsWith('resourceRules.') ? (meta.resourceRules?.[entry.carrier.slice('resourceRules.'.length)] ?? [])
      : entry.carrier === 'rules' ? (meta.rules ?? [])
        : (Array.isArray(meta[entry.carrier]) ? meta[entry.carrier] : []);
  return list.filter((d) => Object.entries(entry.selector ?? {}).every(([k, v]) => JSON.stringify(d?.[k]) === JSON.stringify(v)));
}

// Strict check of the certified-executable registry. Each entry: { feat, canonicalId, carrier, selector, contract, consumer, expected }.
export const EVIDENCE_LEVELS = Object.freeze(['OFFLINE_TESTED', 'FOUNDRY_TESTED']);
export function checkRegistry(C, registry, pack, canonical) {
  const failures = [];
  const keys = new Set();
  for (const entry of registry.entries ?? []) {
    const label = `${entry.feat} [${entry.contract}] ${JSON.stringify(entry.selector)}`;
    const key = `${entry.canonicalId}|${entry.carrier}|${JSON.stringify(entry.selector)}`;
    if (keys.has(key)) failures.push(`${label}: duplicate registry entry`); keys.add(key);
    if (entry.evidenceLevel !== undefined && !EVIDENCE_LEVELS.includes(entry.evidenceLevel)) failures.push(`${label}: evidenceLevel must be one of ${EVIDENCE_LEVELS.join(', ')}`);
    if (entry.evidenceLevel === 'OFFLINE_TESTED' && !entry.foundryTestRequired) failures.push(`${label}: OFFLINE_TESTED certification must state foundryTestRequired (what live runtime evidence is still owed)`);
    for (const f of ['feat', 'canonicalId', 'carrier', 'selector', 'contract', 'consumer', 'expected', 'test', 'evidenceLevel']) if (entry[f] === undefined || entry[f] === '') failures.push(`${label}: registry entry missing "${f}"`);
    if (!C.consumers[entry.consumer]) failures.push(`${label}: consumer "${entry.consumer}" is not an identified V2 consumer`);
    if (canonical && !canonical.has(entry.canonicalId)) failures.push(`${label}: canonicalId not in data/canonical/feats.json`);
    else if (canonical && canonical.get(entry.canonicalId)?.displayName !== entry.feat) failures.push(`${label}: canonicalId names a different feat (${canonical.get(entry.canonicalId)?.displayName})`);
    if (entry.test && !fs.existsSync(path.join(ROOT, 'tests', entry.test))) failures.push(`${label}: regression test tests/${entry.test} missing`);
    const record = pack.find((r) => r.name === entry.feat);
    if (!record) { failures.push(`${label}: no generated pack record`); continue; }
    const matches = selectEffect(record, entry);
    if (matches.length !== 1) { failures.push(`${label}: expected exactly one generated declaration, found ${matches.length}`); continue; }
    for (const p of validateDeclaration(C, entry.contract, matches[0])) failures.push(`${label}: ${p}`);
    if (matches[0]?.oncePer !== undefined && !/HP-Q3/.test(String(entry.scope ?? ''))) failures.push(`${label}: declaration carries a player/GM-tracked limit (oncePer "${matches[0].oncePer}"); the entry scope must say it is tracked manually (cite HP-Q3)`);
    if (matches[0]?.actionCost !== undefined && !/HP-Q4/.test(String(entry.scope ?? ''))) failures.push(`${label}: declaration carries a player/GM-tracked action cost (actionCost "${matches[0].actionCost}"); the entry scope must say it is tracked manually (cite HP-Q4)`);
    // Route check: the consumer must be the one that actually reads this record's execution model (no dual or dead routing).
    const sub = record.system?.subType; const model = record.system?.executionModel;
    if (entry.consumer === 'modifiers.engine' && !(model === 'PASSIVE' && sub === 'MODIFIER')) failures.push(`${label}: modifiers.engine requires PASSIVE/MODIFIER (record is ${model}/${sub})`);
    if (entry.consumer.startsWith('skill.') && (entry.contract !== entry.consumer || entry.carrier !== C.skillContracts[entry.consumer]?.carrier)) failures.push(`${label}: ${entry.consumer} reads abilityMeta.${C.skillContracts[entry.consumer]?.carrier} under contract ${entry.consumer} (entry has ${entry.carrier} / ${entry.contract})`);
    if (entry.consumer.startsWith('defense.') && (entry.contract !== entry.consumer || entry.carrier !== C.defenseContracts[entry.consumer]?.carrier)) failures.push(`${label}: ${entry.consumer} reads abilityMeta.${C.defenseContracts[entry.consumer]?.carrier} under contract ${entry.consumer} (entry has ${entry.carrier} / ${entry.contract})`);
    if (entry.consumer.startsWith('proficiency.') && (entry.contract !== entry.consumer || entry.carrier !== C.proficiencyContracts[entry.consumer]?.carrier)) failures.push(`${label}: ${entry.consumer} reads abilityMeta.${C.proficiencyContracts[entry.consumer]?.carrier} under contract ${entry.consumer} (entry has ${entry.carrier} / ${entry.contract})`);
    if (entry.consumer.startsWith('resource.') && (entry.contract !== entry.consumer || entry.carrier !== `resourceRules.${C.resourceReadSets[entry.consumer]?.key}`)) failures.push(`${label}: ${entry.consumer} reads resourceRules.${C.resourceReadSets[entry.consumer]?.key} under contract ${entry.consumer} (entry has ${entry.carrier} / ${entry.contract})`);
    if (entry.consumer === 'modifiers.defenseState' && !(model === 'PASSIVE' && sub === 'STATE' && [].concat(matches[0].target).every((t) => String(t).startsWith('defense')))) failures.push(`${label}: modifiers.defenseState requires PASSIVE/STATE and a defense target (record is ${model}/${sub})`);
  }
  return failures;
}

export function reportAll(C, pack) {
  const summary = { feats: pack.length, declarations: 0, conforming: 0, nonConforming: 0, byProblem: {} };
  for (const r of pack) {
    const meta = r.system?.abilityMeta ?? {};
    const decls = [...(meta.modifiers ?? []).map((d) => ['modifiers', d]), ...(meta.rules ?? []).filter((d) => d?.type === 'ATTACK_OPTION').map((d) => ['ATTACK_OPTION', d]), ...(meta.rules ?? []).filter((d) => String(d?.type ?? '').startsWith('RAGE_')).map((d) => ['RAGE', d]), ...(meta.rules ?? []).filter((d) => d?.type === 'TEAM_FEAT_SKILL_BONUS').map((d) => ['skill.teamBonus', d])];
    for (const [c, d] of decls) {
      summary.declarations += 1;
      const p = validateDeclaration(C, c, d);
      if (p.length) { summary.nonConforming += 1; for (const x of p) { const k = x.replace(/"[^"]*"/g, '"…"'); summary.byProblem[k] = (summary.byProblem[k] ?? 0) + 1; } } else summary.conforming += 1;
    }
  }
  return summary;
}

async function main(argv) {
  const C = await loadContracts();
  const pack = loadPack();
  if (argv.includes('--report')) { console.log(JSON.stringify(reportAll(C, pack), null, 1)); return 0; }
  const registry = JSON.parse(read(REGISTRY_PATH));
  const failures = checkRegistry(C, registry, pack, loadCanonicalIds());
  console.log(`phase-5c feat contract validator: ${registry.entries.length} certified-executable declaration(s); contracts from ${Object.values(C.sources).join(', ')}`);
  for (const f of failures) console.log(`  FAIL ${f}`);
  if (failures.length) return 1;
  console.log('  OK: every certified-executable declaration conforms to its V2 contract and has an identified consumer and test');
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(await main(process.argv.slice(2)));
