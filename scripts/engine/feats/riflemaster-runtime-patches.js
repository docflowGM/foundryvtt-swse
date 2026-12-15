import { CombatOptionResolver } from "/systems/foundryvtt-swse/scripts/engine/combat/combat-option-resolver.js";
import { actorProficientWithWeapon } from "/systems/foundryvtt-swse/scripts/engine/combat/weapon-target-gate-classifiers.js";
import { EffectiveWeaponQualityResolver } from "/systems/foundryvtt-swse/scripts/engine/combat/effective-weapon-quality-resolver.js";

let registered = false;

function normalizeKey(value) {
  return String(value ?? '').trim().replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[\s_]+/g, '-').replace(/[^a-zA-Z0-9-]/g, '').toLowerCase();
}

function weaponText(weapon) {
  const system = weapon?.system ?? {};
  const fields = [
    weapon?.name,
    system.weaponType,
    system.weaponGroup,
    system.group,
    system.category,
    system.type,
    system.subtype,
    system.itemType,
    system.sourceType,
    Array.isArray(system.traits) ? system.traits.join(' ') : system.traits,
    Array.isArray(system.properties) ? system.properties.join(' ') : system.properties
  ];
  return fields.map(normalizeKey).filter(Boolean).join(' ');
}

function actorItems(actor) {
  try {
    return Array.from(actor?.items ?? []);
  } catch (_err) {
    return [];
  }
}

function actorHasRiflemaster(actor) {
  return actorItems(actor).some(item => item?.type === 'feat'
    && item?.system?.disabled !== true
    && normalizeKey(item?.name) === 'riflemaster');
}

function hasRiflemasterRule(actor, ruleType) {
  return actorItems(actor).some(item => {
    if (!['feat', 'talent'].includes(item?.type) || item?.system?.disabled === true) return false;
    const rules = item?.system?.abilityMeta?.rules;
    return Array.isArray(rules) && rules.some(rule => rule?.type === ruleType && String(rule?.source ?? '').toLowerCase() === 'riflemaster');
  });
}

function isRifleAttack(weapon, context = {}) {
  const explicit = normalizeKey(context.attackType ?? context.rangeType ?? context.weaponType ?? '');
  if (explicit && explicit !== 'ranged') return false;
  const text = weaponText(weapon);
  return text.includes('rifle') || text.includes('carbine') || text.includes('light-repeating-blaster');
}

function rangeBand(context = {}) {
  const key = normalizeKey(context.rangeBand ?? context.rangeCategory ?? context.range ?? '');
  if (key === 'pointblank' || key === 'point-blank' || key === 'close') return 'point-blank';
  return key;
}

function addBreakdown(result, label, value, type) {
  result.breakdown ??= [];
  if (!result.breakdown.some(entry => entry?.label === label && entry?.type === type)) {
    result.breakdown.push({ label, value, type });
  }
}

function addAttackBonus(result, value, label) {
  result.attackBonus = Number(result.attackBonus ?? 0) + value;
  addBreakdown(result, label, value, 'attack');
}

function applyAccurateShortRangeBonus(result, weapon, context, label) {
  const qualities = EffectiveWeaponQualityResolver.resolve(weapon, {
    ...(context ?? {}),
    effectiveWeaponQualities: result.effectiveWeaponQualities,
    flags: result.flags
  });
  if (!qualities.has('accurate')) return;
  if (rangeBand(context) !== 'short') return;
  if (result.flags?.[`swse.${label}.shortRangeBonusApplied`] === true) return;
  result.flags ??= {};
  result.flags[`swse.${label}.shortRangeBonusApplied`] = true;
  addAttackBonus(result, 2, label);
}

// Riflemaster: "with which you are proficient" (Galaxy at War p.25, quoted in the F14 review note): the same declared-context convention the Disabler middleware uses
// (droid-combat-runtime-patches.js isProficientContext). An attack context that declares the weapon non-proficient gets no feat benefit from
// this middleware; an undeclared context is treated as proficient (unchanged behavior). The attack dialog does not yet offer the declaration
// (interface need recorded, not built), and the pack WEAPON_DAMAGE_DIE_SIZE_STEP rule is read by CombatOptionResolver (read-only) with no
// proficiency input, so the die-size step is not gated by this check.
function weaponProficiencyDeclaredDenied(context = {}) {
  const explicit = context.weaponProficient ?? context.isWeaponProficient ?? context.workflowContext?.weaponProficient ?? context.workflowContext?.isWeaponProficient;
  if (explicit === undefined) return false;
  return !(explicit === true || explicit === 'true' || explicit === 1 || explicit === '1');
}

function applyRiflemaster(result, actor, weapon, context = {}) {
  if (!actor || !weapon || !isRifleAttack(weapon, context) || weaponProficiencyDeclaredDenied(context)) return result;
  const text = weaponText(weapon);
  const hasFeat = actorHasRiflemaster(actor);
  const hasRule = hasRiflemasterRule(actor, 'WEAPON_PROPERTY_OVERRIDE')
    || hasRiflemasterRule(actor, 'BRACE_AUTOFIRE_ALLOWED')
    || hasRiflemasterRule(actor, 'WEAPON_DAMAGE_DIE_SIZE_STEP')
    || hasRiflemasterRule(actor, 'EFFECTIVE_WEAPON_SIZE');
  if (!hasFeat && !hasRule) return result;
  // Printed prerequisite "Proficient with weapon used" (Galaxy at War p.25): the shared weapon-runtime proficiency predicate (AMEND-11)
  // decides per weapon; unproficient or legacy/unresolvable weapons get no benefit (the attack itself is unaffected).
  if (!actorProficientWithWeapon(actor, weapon, context)) return result;

  result.flags ??= {};

  const blasterRifle = text.includes('blaster-rifle') && !text.includes('heavy-blaster-rifle');
  if (blasterRifle) {
    EffectiveWeaponQualityResolver.apply(result, [{ quality: 'accurate', mode: 'add', label: 'Riflemaster: Blaster Rifle gains Accurate' }], 'Riflemaster');
    applyAccurateShortRangeBonus(result, weapon, context, 'Riflemaster: Accurate Short Range');
  }

  if (text.includes('blaster-carbine')) {
    result.flags.braceAutofireAllowed = true;
    result.flags['weaponProperty.braceAutofireAllowed'] = true;
    addBreakdown(result, 'Riflemaster: Blaster Carbine Autofire Brace', 0, 'braceAutofireAllowed');
  }

  if (text.includes('light-repeating-blaster')) {
    result.flags.effectiveWeaponSize = 'medium';
    EffectiveWeaponQualityResolver.apply(result, [{ quality: 'large', mode: 'remove', label: 'Riflemaster: Light Repeating Blaster is not Large for this actor' }], 'Riflemaster');
    result.flags['weaponProperty.effectiveSize'] = 'medium';
    addBreakdown(result, 'Riflemaster: Light Repeating Blaster Medium Size', 0, 'effectiveWeaponSize');
  }

  return result;
}

export function registerRiflemasterRuntimePatches() {
  if (registered) return;
  registered = true;

  CombatOptionResolver.registerAttackModifierMiddleware('riflemaster', (next, actor, weapon, options) => {
    const result = next(actor, weapon, options);
    return applyRiflemaster(result, actor, weapon, options);
  });
}

export default registerRiflemasterRuntimePatches;
