/**
 * UnarmedAttackHelper
 *
 * Pure helper for SWSE unarmed attacks. It does not create embedded Items and
 * does not mutate actor data. Sheets can expose the returned virtual weapon as
 * an always-available combat option, while the existing roll pipeline can still
 * consume the familiar { id, name, type, img, system } shape.
 */

import { DROID_SYSTEMS } from "/systems/foundryvtt-swse/scripts/data/droid-systems.js";
import { actorHasFeat as actorHasGrappleFeat, findGrappleRule } from "/systems/foundryvtt-swse/scripts/engine/feats/grapple-rules-reader.js";

const SIZE_ORDER = ['fine', 'diminutive', 'tiny', 'small', 'medium', 'large', 'huge', 'gargantuan', 'colossal'];
const DIE_STEPS = ['1', '1d2', '1d3', '1d4', '1d6', '1d8', '1d10', '1d12', '2d6', '2d8', '2d10', '2d12'];
const LIVING_UNARMED_BY_SIZE = Object.freeze({
  fine: '1',
  diminutive: '1',
  tiny: '1',
  small: '1d3',
  medium: '1d4',
  large: '1d6',
  huge: '1d8',
  gargantuan: '2d6',
  colossal: '2d8'
});

function slug(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function cloneRule(rule) {
  const deepClone = globalThis.foundry?.utils?.deepClone;
  return deepClone ? deepClone(rule) : JSON.parse(JSON.stringify(rule));
}

// P5C-RATCHET-AMEND-32: an actor with no recorded size has no unarmed damage table row. Never Medium.
function normalizeSize(actor) {
  const raw = String(
    actor?.system?.size
    ?? actor?.system?.traits?.size
    ?? actor?.system?.droidSystems?.size
    ?? actor?.system?.droidSize
    ?? ''
  ).toLowerCase().trim();
  if (!raw) return null;
  const normalized = raw.includes('gargantuan') ? 'gargantuan'
    : raw.includes('colossal') ? 'colossal'
    : raw.includes('diminutive') ? 'diminutive'
    : raw.includes('tiny') ? 'tiny'
    : raw.includes('small') ? 'small'
    : raw.includes('large') ? 'large'
    : raw.includes('huge') ? 'huge'
    : raw.includes('fine') ? 'fine'
    : raw.includes('medium') ? 'medium'
    : null;
  return normalized && SIZE_ORDER.includes(normalized) ? normalized : null;
}

function actorHasFeat(actor, featName) {
  const target = slug(featName);
  return Array.from(actor?.items ?? []).some(item =>
    item?.type === 'feat' && (slug(item.name) === target || slug(item.system?.slug) === target)
  );
}

function getFeatRules(actor) {
  const rules = [];
  for (const item of Array.from(actor?.items ?? [])) {
    if (item?.type !== 'feat') continue;
    const abilityRules = item?.system?.abilityMeta?.rules;
    if (!Array.isArray(abilityRules)) continue;
    for (const rule of abilityRules) {
      if (!rule?.type) continue;
      rules.push({ ...rule, sourceItemId: item.id, sourceName: item.name });
    }
  }
  return rules;
}

function ruleNumber(rule, keys, fallback = 0) {
  for (const key of keys) {
    const value = rule?.[key] ?? rule?.params?.[key];
    const numeric = Number(value);
    if (Number.isFinite(numeric)) return numeric;
  }
  return fallback;
}

export function getMartialArtsStep(actor) {
  const rules = getFeatRules(actor).filter(rule => String(rule.type) === 'UNARMED_DAMAGE_STEP');
  const explicitSteps = rules.reduce((total, rule) => total + Math.max(0, ruleNumber(rule, ['value', 'steps'], 1)), 0);

  let fallbackSteps = 0;
  if (actorHasFeat(actor, 'Martial Arts I')) fallbackSteps = Math.max(fallbackSteps, 1);
  if (actorHasFeat(actor, 'Martial Arts II')) fallbackSteps = Math.max(fallbackSteps, 2);
  if (actorHasFeat(actor, 'Martial Arts III')) fallbackSteps = Math.max(fallbackSteps, 3);

  return Math.max(explicitSteps, fallbackSteps);
}

function getAllOwnedRules(actor) {
  const rules = [];
  for (const item of Array.from(actor?.items ?? [])) {
    const abilityRules = item?.system?.abilityMeta?.rules;
    if (!Array.isArray(abilityRules)) continue;
    for (const rule of abilityRules) {
      if (!rule?.type) continue;
      rules.push({ ...rule, sourceItemId: item.id, sourceName: item.name });
    }
  }
  return rules;
}

export function getUnarmedFamilyExtraWeaponDice(actor) {
  const rules = getAllOwnedRules(actor).filter(rule => String(rule.type) === 'UNARMED_EXTRA_WEAPON_DICE');
  let total = 0;
  const highestByKey = new Map();
  for (const rule of rules) {
    const value = Math.max(0, ruleNumber(rule, ['value', 'dice', 'extraDice'], 0));
    if (!value) continue;
    const stackingKey = String(rule.stackingKey || rule.stackKey || rule.id || '').trim();
    if (stackingKey && rule.stacking === 'highest') {
      highestByKey.set(stackingKey, Math.max(highestByKey.get(stackingKey) || 0, value));
    } else {
      total += value;
    }
  }
  for (const value of highestByKey.values()) total += value;
  return total;
}

export function getUnarmedStyleRules(actor) {
  return getAllOwnedRules(actor).filter(rule => String(rule.type || '').toUpperCase().startsWith('UNARMED_STYLE_'));
}

function categorizedUnarmedStyleRules(actor) {
  const categories = {
    damageAbilityMultipliers: [],
    conditionalDamageDice: [],
    onDamageRiders: [],
    onHitRiders: [],
    onHitMutators: [],
    missRiders: [],
    reactionAttacks: [],
    actionAttacks: [],
    actionMarks: [],
    grappleMutators: [],
    criticalDamageSteps: [],
    alternateDefenseAttacks: [],
    talentSynergies: [],
    all: []
  };
  for (const rule of getUnarmedStyleRules(actor)) {
    const copy = cloneRule(rule);
    categories.all.push(copy);
    switch (String(copy.type || '').toUpperCase()) {
      case 'UNARMED_STYLE_DAMAGE_ABILITY_MULTIPLIER': categories.damageAbilityMultipliers.push(copy); break;
      case 'UNARMED_STYLE_CONDITIONAL_DAMAGE_DICE': categories.conditionalDamageDice.push(copy); break;
      case 'UNARMED_STYLE_ON_DAMAGE_RIDER': categories.onDamageRiders.push(copy); break;
      case 'UNARMED_STYLE_ON_HIT_RIDER': categories.onHitRiders.push(copy); break;
      case 'UNARMED_STYLE_ON_HIT_MUTATOR': categories.onHitMutators.push(copy); break;
      case 'UNARMED_STYLE_MISS_RIDER': categories.missRiders.push(copy); break;
      case 'UNARMED_STYLE_REACTION_ATTACK': categories.reactionAttacks.push(copy); break;
      case 'UNARMED_STYLE_ACTION_ATTACK': categories.actionAttacks.push(copy); break;
      case 'UNARMED_STYLE_ACTION_MARK': categories.actionMarks.push(copy); break;
      case 'UNARMED_STYLE_GRAPPLE_MUTATOR': categories.grappleMutators.push(copy); break;
      case 'UNARMED_STYLE_CRITICAL_DAMAGE_STEP': categories.criticalDamageSteps.push(copy); break;
      case 'UNARMED_STYLE_ALTERNATE_DEFENSE_ATTACK': categories.alternateDefenseAttacks.push(copy); break;
      case 'UNARMED_STYLE_TALENT_SYNERGY': categories.talentSynergies.push(copy); break;
      default: break;
    }
  }
  return categories;
}

export function unarmedAttackDoesNotProvoke(actor) {
  const hasExplicitRule = getFeatRules(actor).some(rule => String(rule.type) === 'UNARMED_DOES_NOT_PROVOKE_AOO');
  return hasExplicitRule || actorHasFeat(actor, 'Martial Arts I');
}

export function increaseDamageDie(baseDamage, steps = 0) {
  const base = String(baseDamage || '1').trim();
  let index = DIE_STEPS.indexOf(base);
  if (index < 0) index = DIE_STEPS.indexOf('1d4');
  // Special rule requested for flat 1: first Martial Arts step becomes 1d4.
  if (base === '1' && steps > 0) {
    index = DIE_STEPS.indexOf('1d4');
    steps -= 1;
  }
  return DIE_STEPS[Math.min(DIE_STEPS.length - 1, index + Math.max(0, steps))] ?? base;
}

function normalizeAppendageType(entry) {
  const raw = slug(entry?.damageType ?? entry?.appendageType ?? entry?.type ?? entry?.id ?? entry?.name);
  if (raw.includes('claw')) return 'claw';
  if (raw.includes('hand') || raw.includes('arm')) return 'hand';
  if (raw.includes('tool') || raw.includes('mount')) return 'tool';
  if (raw.includes('instrument')) return 'instrument';
  if (raw.includes('probe')) return 'probe';
  return '';
}

function getInstalledDroidAppendageTypes(actor) {
  const droidSystems = actor?.system?.droidSystems ?? {};
  const builderAppendages = Array.isArray(droidSystems.appendages) ? droidSystems.appendages : [];
  const itemAppendages = Array.from(actor?.items ?? []).filter(item => {
    const partType = slug(item?.system?.droidSystemType ?? item?.system?.droidPartType ?? item?.flags?.['foundryvtt-swse']?.droidPartType ?? item?.type);
    return partType.includes('appendage') || partType === 'droid-appendage';
  });
  const types = [...builderAppendages, ...itemAppendages].map(normalizeAppendageType).filter(Boolean);
  return types.length ? types : ['hand'];
}

function compareDamageFormula(a, b) {
  return DIE_STEPS.indexOf(a) - DIE_STEPS.indexOf(b);
}

function getPrimaryDamageDieFormula(baseFormula) {
  const match = String(baseFormula ?? '').match(/(?:^|[^\d])(\d*)d(\d+)/i);
  if (!match) return null;
  const sides = Number(match[2]);
  return Number.isFinite(sides) && sides > 0 ? `d${sides}` : null;
}

function appendExtraWeaponDice(baseFormula, extraDice) {
  const count = Number(extraDice ?? 0);
  if (!Number.isFinite(count) || count <= 0) return String(baseFormula ?? '1');
  const die = getPrimaryDamageDieFormula(baseFormula);
  if (!die) return String(baseFormula ?? '1');
  return `${baseFormula} + ${count}${die}`;
}

export function getBaseUnarmedDamage(actor, options = {}) {
  const size = normalizeSize(actor);
  if (!size) return null; // no recorded size: no unarmed damage is invented (AMEND-32)
  const isDroid = actor?.type === 'droid' || actor?.system?.isDroid === true;
  if (!isDroid) return LIVING_UNARMED_BY_SIZE[size] ?? '1d4';

  const table = DROID_SYSTEMS?.unarmedDamageTable ?? {};
  const requestedType = normalizeAppendageType(options.appendage ?? {});
  const appendageTypes = requestedType ? [requestedType] : getInstalledDroidAppendageTypes(actor);
  let best = null;
  for (const type of appendageTypes) {
    const damage = table?.[type]?.[size] ?? null;
    if (!damage) continue;
    if (!best || compareDamageFormula(String(damage), best) > 0) best = String(damage);
  }
  return best || '1';
}

export function getUnarmedDamage(actor, options = {}) {
  const base = getBaseUnarmedDamage(actor, options);
  if (base === null) return null;
  return increaseDamageDie(base, getMartialArtsStep(actor));
}

/**
 * Provenance of the virtual unarmed source (E4-C1 WP5-C2 R2). `buildVirtualUnarmedWeapon` is the ONLY producer: every record it returns is
 * registered here, bound to the actor it was built for and to a digest of its exact content. The virtual+unarmed flags a caller can write onto
 * any object prove nothing; combat readiness asks `isGenuineVirtualUnarmed`, which accepts only a registered record that is still byte-identical
 * to what the helper built, for the SAME actor. A fabricated marker, an edited damage record, a clone / serialized copy, or a record built for
 * another actor is rejected. The registry is module-private, so it cannot be populated or spoofed from outside this module.
 */
const GENUINE_VIRTUAL_UNARMED = new WeakMap();
const digestOf = (w) => { try { return JSON.stringify({ id: w.id, name: w.name, type: w.type, flags: w.flags, system: w.system }); } catch { return null; } };

/**
 * True only for a record `buildVirtualUnarmedWeapon` produced for this very actor OBJECT and that has not been altered since. The binding is the
 * actor's object identity, not its id / uuid: two distinct objects that merely share an identifier (a copy, a stale instance, a stand-in) are not
 * the actor the strike was built for. Callers that attack as an actor must build the strike from that same actor object.
 */
export function isGenuineVirtualUnarmed(actor, weapon) {
  if (!weapon || typeof weapon !== 'object' || !actor || typeof actor !== 'object') return false;
  const rec = GENUINE_VIRTUAL_UNARMED.get(weapon);
  if (!rec || rec.actor !== actor) return false;
  const digest = digestOf(weapon);
  return digest !== null && digest === rec.digest;
}

/**
 * Eligibility of the Slammer strike's extra damage die, resolved HERE from the actor's own feat and grapple-rule facts (the same readers the
 * grapple actions use). It is never a value a caller supplies: asking for the Slammer variant grants the Crush die only to an actor that has it.
 */
function slammerCrushDieEligible(actor) {
  return actorHasGrappleFeat(actor, 'Crush') || findGrappleRule(actor, 'SLAMMER_SPECIAL_ATTACK')?.crushFeatAddsUnarmedDamageDie === true;
}

/**
 * The only mechanically distinct strike variants. A caller names a variant; it cannot hand the builder bonuses, flags or attack options. Each
 * variant's mechanics are decided in this module from the actor.
 */
export const VIRTUAL_UNARMED_VARIANTS = Object.freeze({ slammer: Object.freeze({ id: 'swse-virtual-slammer', name: 'Slammer' }) });

/**
 * @param {object} actor
 * @param {object} [options]
 * @param {string} [options.variant] 'slammer' (the only variant). Its Crush die-step is granted only when slammerCrushDieEligible(actor).
 * @param {string} [options.id] @param {string} [options.name] @param {string} [options.img] cosmetic identity of the strike; confers no mechanics
 * @param {object} [options.appendage] a droid appendage; honoured only when that appendage type is actually installed on the actor
 * Any other option (including extra damage steps, flag markers or attack options) is ignored.
 */
export function buildVirtualUnarmedWeapon(actor, rawOptions = {}) {
  const variant = rawOptions.variant === 'slammer' ? VIRTUAL_UNARMED_VARIANTS.slammer : null;
  const requestedType = rawOptions.appendage ? normalizeAppendageType(rawOptions.appendage) : null;
  const options = {
    id: variant ? variant.id : rawOptions.id,
    name: variant ? variant.name : rawOptions.name,
    img: rawOptions.img,
    ...(requestedType && getInstalledDroidAppendageTypes(actor).includes(requestedType) ? { appendage: rawOptions.appendage } : {})
  };
  const crushDie = !!variant && slammerCrushDieEligible(actor);
  const baseDamage = getUnarmedDamage(actor, options);
  // AMEND-32: size unresolved => no virtual unarmed weapon. Callers refuse (and may show the Size Unresolved notice) instead of rolling an invented die.
  if (baseDamage === null) return null;
  const martialArtsStep = getMartialArtsStep(actor);
  const extraWeaponDice = getUnarmedFamilyExtraWeaponDice(actor);
  // same order Slammer used when it edited the built record: extra weapon dice first, then the die-step increase
  const damage = increaseDamageDie(appendExtraWeaponDice(baseDamage, extraWeaponDice), crushDie ? 1 : 0);
  const appendageLabel = options.appendage?.name ? ` (${options.appendage.name})` : '';
  const noProvokeOpportunity = unarmedAttackDoesNotProvoke(actor);
  const styleRules = categorizedUnarmedStyleRules(actor);
  const styleFlags = {
    hasUnarmedStyles: styleRules.all.length > 0,
    styles: [...new Set(styleRules.all.map(rule => rule.style).filter(Boolean))],
    ruleCount: styleRules.all.length
  };
  const weapon = {
    id: options.id ?? 'swse-virtual-unarmed',
    name: options.name ?? `Unarmed Strike${appendageLabel}`,
    type: 'weapon',
    img: options.img ?? actor?.img ?? 'icons/svg/fist.svg',
    flags: {
      'foundryvtt-swse': {
        virtual: true,
        unarmed: true,
        droidAppendage: actor?.type === 'droid' || actor?.system?.isDroid === true,
        martialArtsStep,
        martialArtsDamageApplied: true,
        unarmedExtraWeaponDice: extraWeaponDice,
        unarmedExtraWeaponDiceApplied: extraWeaponDice > 0,
        noProvokeOpportunity,
        unarmedStyle: styleFlags,
        unarmedStyleRules: styleRules.all,
        ...(crushDie ? { slammerCrushExtraDie: true } : {})
      }
    },
    system: {
      damage,
      damageType: 'bludgeoning',
      attackAttribute: 'str',
      meleeOrRanged: 'melee',
      weaponType: 'unarmed',
      weaponGroup: 'simple',
      proficiency: 'simple',
      isUnarmed: true,
      properties: ['unarmed', 'simple', 'melee'],
      provokesOpportunityAttack: !noProvokeOpportunity,
      noProvokeOpportunity,
      attackOptions: {
        noProvokeOpportunity,
        unarmedStyle: styleRules,
        ...(variant ? { slammer: true } : {})
      },
      unarmedStyle: styleRules,
      description: `Always-available unarmed strike. Damage includes size, droid appendage type when applicable, Martial Arts feat die-step increases, unarmed-family extra weapon dice from talents, and Strength modifier via the damage pipeline.${noProvokeOpportunity ? ' Martial Arts I prevents this unarmed attack from provoking attacks of opportunity.' : ''}${styleRules.all.length ? ' Unarmed style feat riders are exposed in system.unarmedStyle and flags.foundryvtt-swse.unarmedStyleRules for the roll workflow.' : ''}`
    }
  };
  const digest = digestOf(weapon);
  if (actor && typeof actor === 'object' && digest !== null) GENUINE_VIRTUAL_UNARMED.set(weapon, { actor, digest });
  return weapon;
}

export function buildUnarmedAttackContext(actor, options = {}) {
  const weapon = buildVirtualUnarmedWeapon(actor, options);
  if (!weapon) return null; // AMEND-32: size unresolved
  return {
    id: weapon.id,
    name: weapon.name,
    img: weapon.img,
    isVirtual: true,
    isUnarmed: true,
    isDroidAppendage: weapon.flags['foundryvtt-swse'].droidAppendage,
    martialArtsStep: weapon.flags['foundryvtt-swse'].martialArtsStep,
    unarmedStyle: weapon.system.unarmedStyle,
    noProvokeOpportunity: weapon.flags['foundryvtt-swse'].noProvokeOpportunity,
    weapon
  };
}
