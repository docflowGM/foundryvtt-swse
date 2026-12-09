import { summarizeCombatWorkflowContext } from "/systems/foundryvtt-swse/scripts/engine/combat/workflow/combat-context-serializer.js";
import {
  applyTargetDamagePacketRules,
  getDamageTargetCategory,
  isIonEligibleDamageTarget
} from "/systems/foundryvtt-swse/scripts/engine/combat/damage-packet-rules.js";
import { RecurringDamageEngine } from "/systems/foundryvtt-swse/scripts/engine/combat/recurring-damage-engine.js";
import { damageTypesFromContext } from "/systems/foundryvtt-swse/scripts/engine/combat/damage-type-rules.js";
import { buildDamageComponents } from "/systems/foundryvtt-swse/scripts/engine/combat/damage-component-rules.js";
import { enhanceWeaponDamagePacket } from "/systems/foundryvtt-swse/scripts/engine/combat/builders/weapon-damage-packet-builder.js";
import { resolveSaboteurDestructive } from "/systems/foundryvtt-swse/scripts/engine/combat/class-saboteur-destructive.js";

// Area attack cover damage negation (an ability rule of type AREA_ATTACK_COVER_DAMAGE_NEGATION on the target): a combat damage-disposition
// rule, owned here with its only consumer. Moved unchanged from the retired skill-feat-runtime-patches.js (Skill Engine cutover, stage 5).
function normalizeRuleKey(value = '') {
  return String(value ?? '').trim().replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[\s_]+/g, '-').replace(/[^a-zA-Z0-9-]/g, '')
    .replace(/-+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();
}

function contextAffirms(value) {
  return value === true || value === 'true' || value === 1 || value === '1';
}

function isAreaAttackContext(context = {}, options = {}) {
  const attack = context.attack ?? {};
  const ruleData = context.ruleData ?? {};
  const tags = asArray(context.contextTags).map(normalizeRuleKey);
  return attack.isArea === true
    || contextAffirms(context.areaAttack)
    || contextAffirms(context.isAreaAttack)
    || contextAffirms(ruleData.areaAttack)
    || contextAffirms(options.areaAttack)
    || tags.includes('area-attack')
    || tags.includes('areaattack');
}

function hasCoverContext(context = {}, options = {}) {
  const defense = context.defense ?? {};
  const targetContext = context.targetContext ?? options.targetContext ?? {};
  const coverValue = context.cover ?? options.cover ?? defense.cover ?? targetContext.cover ?? context.targetCover ?? options.targetCover;
  if (contextAffirms(coverValue) || contextAffirms(context.hasCover) || contextAffirms(options.hasCover)) return true;
  const coverText = normalizeRuleKey(coverValue ?? context.coverState ?? options.coverState ?? targetContext.coverState ?? '');
  return ['cover', 'improved-cover', 'total-cover', 'partial-cover'].includes(coverText) || coverText.endsWith('-cover');
}

function areaAttackCoverDamageRules(actor, context = {}) {
  const rules = [];
  let items = [];
  try { items = Array.from(actor?.items ?? []); } catch (_err) { items = []; }
  for (const item of items) {
    if (!['feat', 'talent', 'species', 'class'].includes(item?.type) || item?.system?.disabled === true) continue;
    for (const rule of asArray(item?.system?.abilityMeta?.rules)) {
      if (normalizeRuleKey(rule?.type) !== 'area-attack-cover-damage-negation') continue;
      rules.push({ ...rule, source: rule.source ?? item?.name, sourceName: item?.name, sourceId: item?.id });
    }
  }
  return rules
    .filter(rule => rule.requiresCover !== true || hasCoverContext(context))
    .filter(rule => rule.appliesToAreaAttacks !== true || isAreaAttackContext(context));
}

export function resolveAreaAttackCoverDamageDisposition(actor, context = {}, { disposition = null, options = {} } = {}) {
  if (!actor || !isAreaAttackContext(context, options) || !hasCoverContext(context, options)) return null;
  const rules = areaAttackCoverDamageRules(actor, context);
  if (!rules.length) return null;
  const source = rules[0]?.source ?? rules[0]?.label ?? 'Advantageous Cover';
  return {
    ...(disposition ?? {}),
    damageAllowed: false,
    multiplier: 0,
    reason: `${source}: cover negates area attack damage.`,
    hit: disposition?.hit ?? context?.damage?.hit,
    areaAttack: true,
    advantageousCover: true,
    cover: true,
    source,
    sourceId: rules[0]?.sourceId ?? null,
    rule: rules[0]
  };
}

function idOf(doc) {
  return doc?.id ?? doc?._id ?? null;
}

function nameOf(doc) {
  return doc?.name ?? null;
}

function asArray(value) {
  if (Array.isArray(value)) return value;
  if (value === undefined || value === null || value === '') return [];
  return [value];
}

function asBool(value) {
  return value === true || value === 'true';
}

function asNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeKey(value = '') {
  return String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function uniqueStrings(values = []) {
  return [...new Set(asArray(values).flatMap(asArray).map(v => String(v ?? '').trim()).filter(Boolean))];
}

function workflowTags(context = {}) {
  return new Set(uniqueStrings(context?.contextTags).map(normalizeKey));
}

function hasWorkflowTag(context = {}, tag = '') {
  return workflowTags(context).has(normalizeKey(tag));
}

function weaponDamageType(weapon = null) {
  const value = weapon?.system?.damageType
    ?? weapon?.system?.damage?.type
    ?? weapon?.system?.damageTypes
    ?? '';
  if (Array.isArray(value)) return value.find(Boolean) ?? '';
  return String(value ?? '').trim();
}

export function normalizeDamageWorkflowContext(workflowContext = null, extra = {}) {
  return summarizeCombatWorkflowContext(workflowContext, extra)
    ?? summarizeCombatWorkflowContext(extra.combatContext ?? extra.workflowContext ?? null, extra)
    ?? summarizeCombatWorkflowContext(extra, extra)
    ?? null;
}

export function resolveDamagePacketType({ weapon = null, workflowContext = null, options = {} } = {}) {
  const context = normalizeDamageWorkflowContext(workflowContext, options) ?? {};
  const attack = context.attack ?? {};
  const damage = context.damage ?? {};
  const ruleData = context.ruleData ?? {};

  if (attack.isIon === true || hasWorkflowTag(context, 'ion') || asBool(options.ion) || asBool(ruleData.ion)) return 'ion';
  if (attack.isStun === true || attack.damageMode === 'stun' || hasWorkflowTag(context, 'stun') || asBool(options.stun) || ruleData.damageMode === 'stun') return 'stun';

  const candidate = options.damageType
    ?? damage.damageType
    ?? ruleData.damageType
    ?? weaponDamageType(weapon)
    ?? 'normal';
  if (Array.isArray(candidate)) return String(candidate.find(Boolean) ?? 'normal').trim() || 'normal';
  return String(candidate || 'normal').trim() || 'normal';
}

export function resolveDamageDisposition(workflowContext = null, options = {}) {
  const context = normalizeDamageWorkflowContext(workflowContext, options) ?? {};
  const attack = context.attack ?? {};
  const damage = context.damage ?? {};
  const ruleData = context.ruleData ?? {};
  const hit = damage.hit;
  const natural1 = damage.natural1 === true || options.natural1 === true;
  const areaAttack = attack.isArea === true || hasWorkflowTag(context, 'areaAttack') || ruleData.areaAttack === true;
  const burstFire = attack.isBurstFire === true || hasWorkflowTag(context, 'burstFire');
  const autofire = attack.isAutofire === true || hasWorkflowTag(context, 'autofire');
  const halfDamageOnMiss = ruleData.halfDamageOnMiss === true || options.halfDamageOnMiss === true;
  const damageOnMiss = ruleData.damageOnMiss === true || options.damageOnMiss === true;

  if (ruleData.noDamage === true) {
    return { damageAllowed: false, multiplier: 0, reason: 'This weapon deals no damage.', hit, areaAttack, burstFire, autofire, halfDamageOnMiss, damageOnMiss };
  }
  if (natural1) {
    return {
      damageAllowed: false,
      multiplier: 0,
      reason: 'Natural 1 does not deal damage.',
      hit,
      areaAttack,
      burstFire,
      autofire,
      halfDamageOnMiss,
      damageOnMiss
    };
  }

  const coverNegation = resolveAreaAttackCoverDamageDisposition(
    options.target ?? options.targetActor ?? context.target ?? context.targetActor ?? null,
    context,
    { options }
  );
  if (coverNegation) {
    return {
      ...coverNegation,
      hit,
      burstFire,
      autofire,
      halfDamageOnMiss,
      damageOnMiss
    };
  }

  if (hit === false) {
    if (damageOnMiss) {
      return {
        damageAllowed: true,
        multiplier: 1,
        reason: 'Miss still deals damage by rule context.',
        hit,
        areaAttack,
        burstFire,
        autofire,
        halfDamageOnMiss,
        damageOnMiss
      };
    }
    if (halfDamageOnMiss) {
      return {
        damageAllowed: true,
        multiplier: 0.5,
        reason: 'Miss deals half damage by rule context.',
        hit,
        areaAttack,
        burstFire,
        autofire,
        halfDamageOnMiss,
        damageOnMiss
      };
    }
    return {
      damageAllowed: false,
      multiplier: 0,
      reason: 'Miss does not deal damage.',
      hit,
      areaAttack,
      burstFire,
      autofire,
      halfDamageOnMiss,
      damageOnMiss
    };
  }

  return {
    damageAllowed: true,
    multiplier: 1,
    reason: hit === true ? 'Hit deals normal damage.' : 'No hit state; damage is GM/adjudication-controlled.',
    hit,
    areaAttack,
    burstFire,
    autofire,
    halfDamageOnMiss,
    damageOnMiss
  };
}

export function shouldOfferDamageRoll(workflowContext = null, options = {}) {
  const context = normalizeDamageWorkflowContext(workflowContext, options);
  if (!context) return options.defaultAllow !== false;
  const disposition = resolveDamageDisposition(context, options);
  if (disposition.damageAllowed === false) return false;
  return true;
}

function buildBaseDamagePacket({ attacker, target, weapon, rawAmount, context, disposition, type, options }) {
  const multiplier = asNumber(options.damageMultiplier ?? disposition.multiplier, disposition.multiplier);
  const appliedAmount = Math.max(0, Math.floor(rawAmount * multiplier));
  const targetKind = getDamageTargetCategory(target);
  const ionEligible = type === 'ion' ? isIonEligibleDamageTarget(target) : undefined;
  const source = options.source
    ?? context?.actionId
    ?? context?.actionName
    ?? idOf(weapon)
    ?? 'combat-damage';
  const damageTypeContext = damageTypesFromContext({ weapon, workflowContext: context, options: { ...options, damageType: type } });
  const components = buildDamageComponents({
    rawAmount,
    amount: appliedAmount,
    type,
    damageTypes: damageTypeContext.expanded,
    originalDamageTypes: damageTypeContext.original,
    source,
    weapon,
    workflowContext: context,
    options
  });
  const hasMixedComponents = components.length > 1;
  const recurringDamage = RecurringDamageEngine.recurringDamageSpecFromPacket({
    type,
    originalType: type,
    damageTypes: damageTypeContext.expanded,
    originalDamageTypes: damageTypeContext.original,
    rawAmount,
    amount: appliedAmount,
    source,
    sourceActor: attacker ?? null,
    sourceActorId: idOf(attacker) ?? context?.actorId ?? options.attackerId ?? null,
    sourceActorName: nameOf(attacker) ?? context?.actorName ?? '',
    targetActorId: idOf(target) ?? context?.targetId ?? options.targetId ?? null,
    targetActorName: nameOf(target) ?? context?.targetName ?? '',
    targetCategory: targetKind,
    weaponId: idOf(weapon) ?? context?.weaponId ?? options.weaponId ?? null,
    weaponName: nameOf(weapon) ?? context?.weaponName ?? '',
    workflowContext: context,
    components,
    options: { ...options, weapon, sourceActor: attacker ?? null }
  }, options);

  return {
    schema: 'swse.damage.packet.v1',
    amount: appliedAmount,
    rawAmount,
    multiplier,
    type,
    originalType: type,
    damageTypes: damageTypeContext.expanded,
    originalDamageTypes: damageTypeContext.original,
    components,
    source,
    sourceActor: attacker ?? null,
    sourceActorId: idOf(attacker) ?? context?.actorId ?? options.attackerId ?? null,
    sourceActorName: nameOf(attacker) ?? context?.actorName ?? '',
    targetActorId: idOf(target) ?? context?.targetId ?? options.targetId ?? null,
    targetActorName: nameOf(target) ?? context?.targetName ?? '',
    targetCategory: targetKind,
    weaponId: idOf(weapon) ?? context?.weaponId ?? options.weaponId ?? null,
    weaponName: nameOf(weapon) ?? context?.weaponName ?? '',
    workflowContext: context,
    disposition,
    recurringDamage,
    flags: {
      areaAttack: disposition.areaAttack === true,
      burstFire: disposition.burstFire === true,
      autofire: disposition.autofire === true,
      advantageousCover: disposition.advantageousCover === true,
      halfDamageOnMiss: disposition.halfDamageOnMiss === true,
      damageOnMiss: disposition.damageOnMiss === true,
      stun: type === 'stun',
      ion: type === 'ion',
      ionEligible,
      recurringDamage: Boolean(recurringDamage),
      damageComponents: hasMixedComponents,
      mixedDamage: hasMixedComponents,
      componentCount: components.length,
      damageTypes: damageTypeContext.expanded,
      originalDamageTypes: damageTypeContext.original,
      sonic: damageTypeContext.original.includes('sonic'),
      force: damageTypeContext.expanded.includes('force'),
      energy: damageTypeContext.expanded.includes('energy'),
      evasionApplies: context?.ruleData?.evasionApplies === true
    },
    resources: {
      ammoCost: asNumber(context?.resources?.ammoCost ?? options.ammoCost, 0)
    },
    options: {
      ...(options.applyOptions ?? {}),
      combatContext: context,
      workflowContext: context,
      damageType: type,
      damageTypes: damageTypeContext.expanded,
      originalDamageTypes: damageTypeContext.original,
      type,
      source,
      sourceActor: attacker ?? null,
      weapon,
      weaponId: idOf(weapon) ?? context?.weaponId ?? options.weaponId ?? null,
      areaAttack: disposition.areaAttack === true,
      burstFire: disposition.burstFire === true,
      autofire: disposition.autofire === true,
      advantageousCover: disposition.advantageousCover === true,
      halfDamageOnMiss: disposition.halfDamageOnMiss === true,
      damageOnMiss: disposition.damageOnMiss === true,
      stun: type === 'stun',
      ion: type === 'ion',
      ionEligible,
      recurringDamage,
      damageComponents: components,
      evasionApplies: context?.ruleData?.evasionApplies === true,
      ammoCost: asNumber(context?.resources?.ammoCost ?? options.ammoCost, 0)
    }
  };
}

export function buildDamagePacket({
  attacker = null,
  target = null,
  weapon = null,
  amount = 0,
  roll = null,
  workflowContext = null,
  options = {}
} = {}) {
  // The damage packet is the shared pre-mitigation authority. Apply
  // Destructive to the damage roll before any damage-type/target defenses,
  // rather than doubling the target's post-DR hit point loss.
  const rolledTotal = asNumber(amount ?? roll?.total, 0);
  const baseRollAmount = Math.max(0, rolledTotal);
  const destructive = resolveSaboteurDestructive({
    attacker, target, targetCategory: getDamageTargetCategory(target),
    unattendedTarget: options.unattendedTarget === true
  });
  const context = normalizeDamageWorkflowContext(workflowContext ?? options.combatContext ?? options.workflowContext ?? null, {
    ...options,
    actor: attacker,
    weapon,
    target,
    targetId: idOf(target) ?? options.targetId ?? null,
    targetName: nameOf(target) ?? options.targetName ?? null,
    damageType: options.damageType ?? weaponDamageType(weapon),
    hit: options.hit ?? options.isHit ?? undefined,
    isCritical: options.isCritical ?? undefined,
    critMultiplier: options.critMultiplier ?? undefined
  });
  const disposition = resolveDamageDisposition(context, { ...options, target });
  // Weapon-hit minimum (Core Rulebook, Combat Statistics > Damage; weapon three-gate audit C-DMG-01): a CONFIRMED hit with an
  // ordinary damaging weapon always deals at least 1 point, even when penalties push the roll below 1. The floor is applied here, at the
  // shared pre-mitigation seam, so shields/DR/temp HP/HP/threshold all see the effective amount; the original roll total rides in flags.
  // Needs carried hit evidence (disposition.hit === true), a weapon, full-damage disposition; a miss, half-damage, no-damage form or
  // hit-less detached roll is never floored.
  const hitFloorApplies = disposition.hit === true && disposition.damageAllowed !== false && weapon != null
    && asNumber(options.damageMultiplier ?? disposition.multiplier, disposition.multiplier) === 1;
  const unfloored = baseRollAmount * destructive.multiplier;
  const minimumHitDamageApplied = hitFloorApplies && unfloored < 1;
  const rawAmount = minimumHitDamageApplied ? 1 : unfloored;
  const type = resolveDamagePacketType({ weapon, workflowContext: context, options });
  const basePacket = buildBaseDamagePacket({ attacker, target, weapon, rawAmount, context, disposition, type, options });
  const weaponPacket = enhanceWeaponDamagePacket(basePacket, {
    actor: attacker,
    attacker,
    target,
    weapon,
    roll,
    workflowContext: context,
    options
  });
  const finalized=finalizeDamagePacketForTarget(weaponPacket, target);
  const packet = minimumHitDamageApplied
    ? { ...finalized, flags: { ...(finalized.flags ?? {}), minimumHitDamageApplied: true, rolledTotal } }
    : finalized;
  if (!destructive.applies) return packet;
  return {
    ...packet,
    flags: {
      ...(packet.flags ?? {}),
      saboteurDestructiveApplied:true,
      saboteurDestructiveMultiplier:2,
      saboteurDestructiveBaseRoll:baseRollAmount
    }
  };
}

export function buildWeaponDamagePacket(args = {}) {
  return buildDamagePacket(args);
}

export function finalizeDamagePacketForTarget(packet = {}, target = null) {
  return applyTargetDamagePacketRules(packet, target);
}

export function buildDamageApplyOptions(packet = {}) {
  const safePacket = {
    ...packet,
    sourceActor: undefined,
    options: undefined
  };
  if (Array.isArray(safePacket.components)) {
    safePacket.components = safePacket.components.map(component => ({
      ...component,
      sourceActor: undefined,
      options: undefined
    }));
  }
  return {
    ...(packet.options ?? {}),
    damageType: packet.type ?? packet.options?.damageType ?? 'normal',
    type: packet.type ?? packet.options?.type ?? 'normal',
    source: packet.source ?? packet.options?.source ?? 'combat-damage',
    sourceActor: packet.sourceActor ?? packet.options?.sourceActor ?? null,
    combatContext: packet.workflowContext ?? packet.options?.combatContext ?? null,
    workflowContext: packet.workflowContext ?? packet.options?.workflowContext ?? null,
    damagePacket: safePacket,
    damageComponents: Array.isArray(packet.components) ? packet.components : []
  };
}

export const DamagePacketBuilder = {
  normalizeDamageWorkflowContext,
  resolveDamagePacketType,
  resolveDamageDisposition,
  shouldOfferDamageRoll,
  buildDamagePacket,
  buildWeaponDamagePacket,
  finalizeDamagePacketForTarget,
  buildDamageApplyOptions
};

export default DamagePacketBuilder;
