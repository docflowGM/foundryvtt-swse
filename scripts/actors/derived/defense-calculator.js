/**
 * Defense Calculator — Derived Layer (HARDENED)
 *
 * Calculates Fortitude, Reflex, and Will defense bonuses.
 * PHASE 4: Includes PASSIVE/STATE predicate evaluation
 *
 * Formula (SWSE):
 *   Defense = 10 + heroic level + class bonus + ability mod + [state modifiers]
 *
 * NONHEROIC:
 *   Only heroic levels contribute.
 *
 * DROID EXCEPTION:
 *   Fortitude = STR only
 */

import { conditionTrackPenaltyForStep } from '/systems/foundryvtt-swse/scripts/utils/condition-track-penalty.js';
import { serenityTranceActive } from "/systems/foundryvtt-swse/scripts/engine/progression/utils/serenity-state.js";
import { followerTemplateDefenseBonus } from '/systems/foundryvtt-swse/scripts/domain/followers/follower-defense-rules.js';
import { actorUsesResolvedSnapshot } from '/systems/foundryvtt-swse/scripts/species/species-variant-profile.js';
import { swseLogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { getHeroicLevel, getClassLevel } from "/systems/foundryvtt-swse/scripts/actors/derived/level-split.js";
import { getClassData } from "/systems/foundryvtt-swse/scripts/engine/progression/utils/class-data-loader.js"; // STATIC import (no dynamic)
import { evaluateStatePredicates } from "/systems/foundryvtt-swse/scripts/engine/abilities/passive/passive-state.js";
import { getReflexSizeModifier, isActorSizeUnresolved, reflexIncompleteReasons as reflexIncompleteReasonsOf } from "/systems/foundryvtt-swse/scripts/engine/combat/combat-stat-rules.js";
import { ModifierEngine } from "/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js";
import { ModifierUtils } from "/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierUtils.js";
import { isEnergyShieldItem, isArmorItemEquipped, resolveArmorData } from "/systems/foundryvtt-swse/scripts/items/armor-data-resolver.js";
import { ImplantRules } from "/systems/foundryvtt-swse/scripts/engine/implants/ImplantRules.js";
import { actorHasGrappleState } from "/systems/foundryvtt-swse/scripts/engine/combat/grapple-state-query.js";
import { resolveArmorUsageEffects } from "/systems/foundryvtt-swse/scripts/engine/effects/armor-usage-resolver.js";

function getActorFeatItems(actor) {
  try {
    return Array.from(actor?.items ?? []).filter(item => item?.type === 'feat' && item?.system?.disabled !== true);
  } catch (_err) {
    return [];
  }
}


function isFollowerNpc(actor) {
  const profile = actor?.system?.npcProfile ?? {};
  return actor?.type === 'npc' && (
    actor?.system?.isFollower === true ||
    actor?.system?.progression?.isFollower === true ||
    profile.kind === 'follower' ||
    profile.legalProfile === 'follower' ||
    actor?.flags?.['foundryvtt-swse']?.follower?.isFollower === true ||
    actor?.getFlag?.('foundryvtt-swse', 'isFollower') === true
  );
}

function getFollowerDefenseLevel(actor, fallbackHeroicLevel = 0) {
  if (!isFollowerNpc(actor)) return Number(fallbackHeroicLevel) || 0;

  const ownerId = actor?.system?.npcProfile?.owner?.actorId || actor?.flags?.['foundryvtt-swse']?.follower?.ownerId || actor?.getFlag?.('foundryvtt-swse', 'ownerId') || null;
  const owner = ownerId ? globalThis.game?.actors?.get?.(String(ownerId).replace(/^Actor\./, '')) : null;
  const ownerHeroicLevel = owner ? getHeroicLevel(owner) : 0;
  const storedFollowerLevel = Number(actor?.system?.level ?? actor?.system?.attributes?.level ?? 0) || 0;
  return Math.max(0, ownerHeroicLevel || storedFollowerLevel || Number(fallbackHeroicLevel) || 0);
}

function readFiniteNumber(value, fallback = null) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function normalizeDefenseAbilityCandidate(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const base = readFiniteNumber(raw.base, null);
  const racial = readFiniteNumber(raw.racial, 0) || 0;
  const enhancement = readFiniteNumber(raw.enhancement, 0) || 0;
  const temp = readFiniteNumber(raw.temp, 0) || 0;
  const explicitTotal = readFiniteNumber(raw.total ?? raw.value ?? raw.score, null);
  const score = explicitTotal ?? ((base ?? 10) + racial + enhancement + temp);
  if (!Number.isFinite(score)) return null;
  const hasPopulatedValue = explicitTotal !== null
    || base !== null
    || racial !== 0
    || enhancement !== 0
    || temp !== 0
    || raw.mod !== undefined;
  const isMeaningful = score !== 10 || racial !== 0 || enhancement !== 0 || temp !== 0;
  return {
    score,
    mod: Math.floor((score - 10) / 2),
    hasPopulatedValue,
    isMeaningful
  };
}

function resolveDefenseAbilityCandidate(actor, abilityKey) {
  const key = String(abilityKey || '').toLowerCase().slice(0, 3);
  const canonical = normalizeDefenseAbilityCandidate(actor?.system?.attributes?.[key]);
  const legacy = normalizeDefenseAbilityCandidate(actor?.system?.abilities?.[key]);
  const derived = normalizeDefenseAbilityCandidate(actor?.system?.derived?.attributes?.[key]);

  // Existing beta followers may have schema-default system.attributes scores while
  // their actual template/species scores live in system.abilities. Prefer a
  // meaningful legacy/derived value over a blank canonical default so existing
  // NPCs repair themselves on the next derived pass.
  if (canonical?.isMeaningful) return canonical;
  if (legacy?.isMeaningful) return legacy;
  if (derived?.isMeaningful) return derived;
  return canonical ?? legacy ?? derived ?? null;
}


function normalizeArmorCategory(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (!raw) return '';
  if (raw.includes('heavy')) return 'heavy';
  if (raw.includes('medium')) return 'medium';
  if (raw.includes('light')) return 'light';
  return raw;
}

function armorRank(value) {
  const category = normalizeArmorCategory(value);
  if (category === 'light') return 1;
  if (category === 'medium') return 2;
  if (category === 'heavy') return 3;
  return 0;
}

function getArmorCategory(armor) {
  const armorData = resolveArmorData(armor);
  return normalizeArmorCategory(
    armor?.system?.armorProficiencyRequired ||
    armorData.armorType ||
    'light'
  );
}

function isArmoredSpaceSuitArmor(armor) {
  if (!armor || armor.type !== 'armor') return false;
  const system = armor.system || {};
  const text = [
    armor.name,
    system.armorType,
    system.category,
    system.subtype,
    system.description,
    Array.isArray(system.traits) ? system.traits.join(' ') : ''
  ].filter(Boolean).join(' ').toLowerCase();
  return text.includes('armored space suit') || text.includes('armoured space suit') || text.includes('armored spacesuit');
}

function actorHasArmorProficiency(actor, armor) {
  const required = getArmorCategory(armor);
  const requiredRank = armorRank(required);
  if (!requiredRank) return false;

  if (isArmoredSpaceSuitArmor(armor) && actorHasTalent(actor, 'Armored Spacer')) {
    return true;
  }

  const candidates = [];
  const armorProficiency = actor?.system?.armorProficiency;
  if (armorProficiency && typeof armorProficiency === 'object') {
    for (const [key, value] of Object.entries(armorProficiency)) {
      if (value === true) candidates.push(key);
    }
  }

  const structured = actor?.system?.proficiencies?.armor;
  if (structured instanceof Set) candidates.push(...structured);
  else if (Array.isArray(structured)) candidates.push(...structured);
  else if (structured && typeof structured === 'object') {
    for (const [key, value] of Object.entries(structured)) {
      if (value === true) candidates.push(key);
    }
  }

  const legacyList = actor?.system?.armorProficiencies;
  if (Array.isArray(legacyList)) candidates.push(...legacyList);

  const unlockArmor = actor?._unlockGrants?.proficiencies?.armor;
  if (unlockArmor instanceof Set) candidates.push(...unlockArmor);
  else if (Array.isArray(unlockArmor)) candidates.push(...unlockArmor);

  for (const item of actor?.items ?? []) {
    if (item?.type !== 'feat') continue;
    const name = String(item?.name || '').toLowerCase();
    if (!name.includes('armor proficiency')) continue;
    if (name.includes('heavy')) candidates.push('heavy');
    else if (name.includes('medium')) candidates.push('medium');
    else if (name.includes('light')) candidates.push('light');
  }

  return candidates.some(candidate => armorRank(candidate) >= requiredRank);
}

function getTalentText(item) {
  const description = item?.system?.description;
  return [
    item?.system?.benefit,
    typeof description === 'string' ? description : description?.value,
    item?.system?.category,
    item?.system?.treeId,
    item?.system?.talent_tree,
    item?.system?.tree
  ].filter(Boolean).join(' ').toLowerCase();
}

function actorHasTalent(actor, talentName) {
  const wanted = String(talentName || '').trim().toLowerCase();
  if (!wanted) return false;
  return Array.from(actor?.items ?? []).some(item =>
    item?.type === 'talent' && String(item?.name || '').trim().toLowerCase() === wanted
  );
}


function getForceAdeptTalentClassLevel(actor, fallbackHeroicLevel = 1) {
  const direct = getClassLevel(actor, 'force_adept') || getClassLevel(actor, 'force adept') || getClassLevel(actor, 'adept');
  return Math.max(1, Number(direct || fallbackHeroicLevel || 1) || 1);
}

function getPsychicCitadelWillBonus(actor, fallbackHeroicLevel = 1) {
  return actorHasTalent(actor, 'Psychic Citadel') ? getForceAdeptTalentClassLevel(actor, fallbackHeroicLevel) : 0;
}

function actorHasArmorSpecialistArmorMastery(actor) {
  return Array.from(actor?.items ?? []).some(item => {
    if (item?.type !== 'talent') return false;
    if (String(item?.name || '').trim().toLowerCase() !== 'armor mastery') return false;
    const treeId = String(item?.system?.treeId || '').trim();
    const text = getTalentText(item);
    return treeId === '17cec542331cb4e4'
      || text.includes('maximum dexterity')
      || text.includes('max dexterity')
      || text.includes('max dex');
  });
}

function actorHasKnightArmorMastery(actor) {
  return Array.from(actor?.items ?? []).some(item => {
    if (item?.type !== 'talent') return false;
    if (String(item?.name || '').trim().toLowerCase() !== 'armor mastery') return false;
    const treeId = String(item?.system?.treeId || '').trim();
    const text = getTalentText(item);
    return treeId === 'ea01d740c91888b3'
      || (text.includes('heroic level') && text.includes('half armor bonus'))
      || text.includes('counts as armored and improved armored defense');
  });
}

function collectDefenseAbilityRule(actor, defenseKey) {
  const key = String(defenseKey || '').toLowerCase();
  for (const item of getActorFeatItems(actor)) {
    const rules = item?.system?.abilityMeta?.defenseAbilityRules;
    if (!Array.isArray(rules)) continue;
    for (const rule of rules) {
      if (String(rule?.type || '').toUpperCase() !== 'USE_BETTER_ABILITY') continue;
      if (String(rule?.defense || '').toLowerCase() !== key) continue;
      const abilities = Array.isArray(rule.abilities) ? rule.abilities.map(a => String(a || '').toLowerCase().slice(0, 3)).filter(Boolean) : [];
      if (abilities.length) return { ...rule, abilities, sourceName: item.name };
    }
  }
  return null;
}

function resolveDefenseAbility(actor, defenseKey, defaultAbilityKey, getAbilityMod) {
  const fallbackKey = String(defaultAbilityKey || '').toLowerCase().slice(0, 3);
  let best = { key: fallbackKey, mod: getAbilityMod(fallbackKey, 0), sourceName: null };
  const rule = collectDefenseAbilityRule(actor, defenseKey);
  if (!rule) return best;

  for (const ability of rule.abilities) {
    const mod = getAbilityMod(ability, 0);
    if (mod > best.mod) best = { key: ability, mod, sourceName: rule.sourceName };
  }
  return best;
}

function hasDefenseArmorRule(actor, ruleType) {
  const target = String(ruleType || '').toUpperCase();
  for (const item of getActorFeatItems(actor)) {
    const rules = item?.system?.abilityMeta?.defenseArmorRules;
    if (!Array.isArray(rules)) continue;
    if (rules.some(rule => String(rule?.type || '').toUpperCase() === target)) return true;
  }
  return false;
}


function currentCombatEncounterId() {
  return game?.combat?.started && game.combat?.id ? game.combat.id : 'out-of-combat';
}

function actorHpValueForSithCommander(actor) {
  return Number(actor?.system?.hp?.value ?? actor?.system?.hitPoints?.value ?? actor?.system?.attributes?.hp?.value ?? 1) || 0;
}

function sourceActorStillThreateningForSithCommander(sourceActorId) {
  if (!sourceActorId) return true;
  const source = game?.actors?.get?.(sourceActorId) ?? null;
  if (!source) return true;
  return actorHpValueForSithCommander(source) > 0;
}

function getSithCommanderDefenseBonus(actor, defenseType) {
  if (String(defenseType ?? '').toLowerCase() !== 'reflex') return 0;
  const state = actor?.getFlag?.('foundryvtt-swse', 'sithCommander.inciteRage') ?? null;
  if (!state || state.encounterId !== currentCombatEncounterId()) return 0;
  if (!sourceActorStillThreateningForSithCommander(state.sourceActorId)) return 0;
  return Number(state.reflexPenalty ?? -2) || -2;
}

function getSystemActiveDefenseBonus(actor, defenseType) {
  const effects = Array.isArray(actor?.system?.activeEffects) ? actor.system.activeEffects : [];
  let total = 0;
  for (const effect of effects) {
    if (effect?.enabled === false) continue;
    const target = String(effect?.target ?? '');
    if (target !== 'defense' && target !== `defense.${defenseType}`) continue;
    const value = Number(effect?.value ?? 0);
    if (Number.isFinite(value)) total += value;
  }
  return total + getSithCommanderDefenseBonus(actor, defenseType);
}

export class DefenseCalculator {

  static _defenseSourceCache = new Map();
  static _defenseSourceCacheOrder = [];
  static _defenseSourceCacheMax = 120;
  static _saveBonusCache = new Map();
  static _saveBonusCacheOrder = [];
  static _saveBonusCacheMax = 160;

  static clearCaches(actorId = null) {
    if (!actorId) {
      this._defenseSourceCache.clear();
      this._defenseSourceCacheOrder.length = 0;
      this._saveBonusCache.clear();
      this._saveBonusCacheOrder.length = 0;
      return;
    }

    const prefix = `${actorId}|`;
    for (const key of Array.from(this._defenseSourceCache.keys())) {
      if (key.startsWith(prefix)) this._defenseSourceCache.delete(key);
    }
    this._defenseSourceCacheOrder = this._defenseSourceCacheOrder.filter(key => !key.startsWith(prefix));
  }

  static _rememberBounded(cache, order, key, value, max) {
    if (!key) return;
    cache.set(key, value);
    const existing = order.indexOf(key);
    if (existing >= 0) order.splice(existing, 1);
    order.push(key);
    while (order.length > max) {
      const stale = order.shift();
      if (stale) cache.delete(stale);
    }
  }

  static _safeJson(value) {
    try { return JSON.stringify(value ?? null); }
    catch (_err) { return 'unserializable'; }
  }

  static _actorDefenseSourceSignature(actor) {
    if (!actor?.id) return null;

    const itemSignature = Array.from(actor?.items ?? [])
      .map(item => [
        item?.id ?? item?._id ?? 'no-id',
        item?.type ?? 'unknown',
        item?.name ?? '',
        item?._stats?.modifiedTime ?? item?._source?._stats?.modifiedTime ?? item?.system?._version ?? '',
        item?.system?.equipped ?? item?.system?.isEquipped ?? '',
        item?.system?.weaponPosture ?? '',
        JSON.stringify(item?.system?.weaponOccupancy ?? ''),
        JSON.stringify(item?.flags?.['foundryvtt-swse']?.fireState?.wielded ?? ''),
        item?.system?.activated ?? item?.system?.active ?? '',
        item?.system?.quantity ?? ''
      ].join(':'))
      .sort()
      .join('|');

    const effectSignature = Array.from(actor?.effects ?? [])
      .map(effect => [
        effect?.id ?? effect?._id ?? 'no-id',
        effect?._stats?.modifiedTime ?? effect?._source?._stats?.modifiedTime ?? '',
        effect?.disabled === true ? 'disabled' : 'enabled',
        effect?.origin ?? ''
      ].join(':'))
      .sort()
      .join('|');

    const relevantState = {
      race: actor?.system?.race ?? null,
      species: actor?.system?.species ?? null,
      speciesTraitBonuses: actor?.system?.speciesTraitBonuses ?? null,
      speciesCombatBonuses: actor?.system?.speciesCombatBonuses ?? null,
      speciesPassiveBonuses: actor?.flags?.['foundryvtt-swse']?.speciesPassiveBonuses ?? null,
      abilityRegistration: actor?._swseAbilityRegistrationSignature ?? null
    };

    return [
      actor.id,
      actor.type ?? 'actor',
      itemSignature,
      effectSignature,
      this._safeJson(relevantState)
    ].join('|');
  }

  static _getDefenseSourceProfile(actor) {
    const cacheKey = this._actorDefenseSourceSignature(actor);
    if (cacheKey && this._defenseSourceCache.has(cacheKey)) return this._defenseSourceCache.get(cacheKey);

    const talentNames = new Set();
    const armorProficiencyCandidates = new Set();
    const defenseArmorRules = new Set();
    const defenseAbilityRules = new Map();
    const passiveStateDefenseModifiers = [];
    const contextualDefenseModifiers = [];
    let hasArmorSpecialistArmorMastery = false;
    let hasKnightArmorMastery = false;

    for (const item of actor?.items ?? []) {
      const type = item?.type;
      const name = String(item?.name || '').trim().toLowerCase();

      if (type === 'talent') {
        if (name) talentNames.add(name);
        if (name === 'armor mastery') {
          const treeId = String(item?.system?.treeId || '').trim();
          const text = getTalentText(item);
          if (treeId === '17cec542331cb4e4'
            || text.includes('maximum dexterity')
            || text.includes('max dexterity')
            || text.includes('max dex')) {
            hasArmorSpecialistArmorMastery = true;
          }
          if (treeId === 'ea01d740c91888b3'
            || (text.includes('heroic level') && text.includes('half armor bonus'))
            || text.includes('counts as armored and improved armored defense')) {
            hasKnightArmorMastery = true;
          }
        }
      }

      if (type === 'feat') {
        if (name.includes('armor proficiency')) {
          if (name.includes('heavy')) armorProficiencyCandidates.add('heavy');
          else if (name.includes('medium')) armorProficiencyCandidates.add('medium');
          else if (name.includes('light')) armorProficiencyCandidates.add('light');
        }

        const armorRules = item?.system?.abilityMeta?.defenseArmorRules;
        if (Array.isArray(armorRules)) {
          for (const rule of armorRules) {
            const ruleType = String(rule?.type || '').toUpperCase();
            if (ruleType) defenseArmorRules.add(ruleType);
          }
        }

        const abilityRules = item?.system?.abilityMeta?.defenseAbilityRules;
        if (Array.isArray(abilityRules)) {
          for (const rule of abilityRules) {
            if (String(rule?.type || '').toUpperCase() !== 'USE_BETTER_ABILITY') continue;
            const rawDefense = String(rule?.defense || '').trim();
            if (!rawDefense) continue;
            const defense = this._normalizeDefenseKey(rawDefense);
            const abilities = Array.isArray(rule.abilities)
              ? rule.abilities.map(a => String(a || '').toLowerCase().slice(0, 3)).filter(Boolean)
              : [];
            if (defense && abilities.length && !defenseAbilityRules.has(defense)) {
              defenseAbilityRules.set(defense, { ...rule, abilities, sourceName: item.name });
            }
          }
        }
      }

      if (item?.system?.executionModel === 'PASSIVE' && item?.system?.subType === 'STATE') {
        const meta = item?.system?.abilityMeta;
        if (Array.isArray(meta?.modifiers)) {
          for (const modifier of meta.modifiers) {
            const targets = new Set((Array.isArray(modifier?.target) ? modifier.target : [modifier?.target])
              .map(target => String(target || ''))
              .filter(Boolean));
            if (!targets.has('defense') && !Array.from(targets).some(target => target.startsWith('defense.'))) continue;
            passiveStateDefenseModifiers.push({
              modifier: {
                ...modifier,
                mechanicsMode: modifier.mechanicsMode || meta.mechanicsMode,
                applicationScope: modifier.applicationScope || meta.applicationScope,
                staticSheetPolicy: modifier.staticSheetPolicy || meta.staticSheetPolicy,
                requiresRuntimeContext: modifier.requiresRuntimeContext ?? meta.requiresRuntimeContext,
                requiresSelectedChoice: modifier.requiresSelectedChoice ?? meta.requiresSelectedChoice,
                predicateRequirements: modifier.predicateRequirements || meta.predicateRequirements || []
              },
              targets,
              predicates: Array.isArray(modifier.predicates) ? modifier.predicates : [],
              value: Number(modifier.value || 0) || 0
            });
          }
        }
      }
      // ECG-025 part C: attack-time contextual defense modifiers (Dodge, Mobility). Collected for any PASSIVE feat regardless of subType, but ONLY
      // read by getContextualReflexBonus: the static path above never sees them, so the sheet Reflex Defense is unchanged.
      if (type === 'feat' && item?.system?.executionModel === 'PASSIVE' && Array.isArray(item?.system?.abilityMeta?.modifiers)) {
        for (const modifier of item.system.abilityMeta.modifiers) {
          if (!modifier || modifier.enabled === false || modifier.requiresRuntimeContext !== true || String(modifier.staticSheetPolicy || 'include') === 'include') continue;
          const targets = (Array.isArray(modifier.target) ? modifier.target : [modifier.target]).map(t => String(t || ''));
          if (!targets.includes('defense.reflex')) continue;
          contextualDefenseModifiers.push({ modifier: { ...modifier, sourceName: item.name, sourceId: item.id ?? item._id ?? item.name, ruleId: modifier.ruleId ?? `contextual-defense:${item.name}` }, predicates: Array.isArray(modifier.predicates) ? modifier.predicates : [], value: Number(modifier.value || 0) || 0 });
        }
      }
    }

    const profile = {
      talentNames,
      armorProficiencyCandidates,
      defenseArmorRules,
      defenseAbilityRules,
      passiveStateDefenseModifiers,
      contextualDefenseModifiers,
      hasArmorSpecialistArmorMastery,
      hasKnightArmorMastery
    };

    if (cacheKey) this._rememberBounded(this._defenseSourceCache, this._defenseSourceCacheOrder, cacheKey, profile, this._defenseSourceCacheMax);
    return profile;
  }

  static _hasTalent(profile, talentName) {
    const wanted = String(talentName || '').trim().toLowerCase();
    return !!wanted && profile?.talentNames?.has(wanted) === true;
  }

  static _actorHasArmorProficiencyFromProfile(actor, armor, profile) {
    const required = getArmorCategory(armor);
    const requiredRank = armorRank(required);
    if (!requiredRank) return false;

    if (isArmoredSpaceSuitArmor(armor) && this._hasTalent(profile, 'Armored Spacer')) return true;

    const candidates = new Set(profile?.armorProficiencyCandidates ?? []);
    const armorProficiency = actor?.system?.armorProficiency;
    if (armorProficiency && typeof armorProficiency === 'object') {
      for (const [key, value] of Object.entries(armorProficiency)) {
        if (value === true) candidates.add(key);
      }
    }

    const structured = actor?.system?.proficiencies?.armor;
    if (structured instanceof Set) for (const entry of structured) candidates.add(entry);
    else if (Array.isArray(structured)) for (const entry of structured) candidates.add(entry);
    else if (structured && typeof structured === 'object') {
      for (const [key, value] of Object.entries(structured)) {
        if (value === true) candidates.add(key);
      }
    }

    const legacyList = actor?.system?.armorProficiencies;
    if (Array.isArray(legacyList)) for (const entry of legacyList) candidates.add(entry);

    const unlockArmor = actor?._unlockGrants?.proficiencies?.armor;
    if (unlockArmor instanceof Set) for (const entry of unlockArmor) candidates.add(entry);
    else if (Array.isArray(unlockArmor)) for (const entry of unlockArmor) candidates.add(entry);

    return Array.from(candidates).some(candidate => armorRank(candidate) >= requiredRank);
  }

  static _resolveDefenseAbilityFromProfile(actor, defenseKey, defaultAbilityKey, getAbilityMod, profile) {
    const fallbackKey = String(defaultAbilityKey || '').toLowerCase().slice(0, 3);
    let best = { key: fallbackKey, mod: getAbilityMod(fallbackKey, 0), sourceName: null };
    const rule = profile?.defenseAbilityRules?.get?.(this._normalizeDefenseKey(defenseKey));
    if (!rule) return best;

    for (const ability of rule.abilities) {
      const mod = getAbilityMod(ability, 0);
      if (mod > best.mod) best = { key: ability, mod, sourceName: rule.sourceName };
    }
    return best;
  }

  static _sumPassiveStateDefenseModifiers(actor, profile, defenseType, context = {}, { onlyDodge = false } = {}) {
    try {
      const entries = profile?.passiveStateDefenseModifiers ?? [];
      if (!entries.length) return 0;
      const defenseKey = this._normalizeDefenseKey(defenseType);
      const defenseTarget = `defense.${defenseKey}`;
      const isStaticSheetContext = !context || Object.keys(context).length === 0;
      // AMEND-17 (ECG-003 Part B): collect the applicable modifiers, then resolve typed stacking through the shared authority (as
      // getContextualReflexBonus does) instead of a raw sum. Gating below is unchanged.
      const allowed = [];

      for (const entry of entries) {
        if (!entry.targets.has('defense') && !entry.targets.has(defenseTarget)) continue;
        // onlyDodge isolates dodge-type modifiers (e.g. Martial Arts I-III's
        // Reflex dodge bonus) for the flat-footed calculation below -- SWSE
        // RAW: a flat-footed character loses dodge bonuses along with their
        // Dexterity bonus, not just the Dexterity bonus.
        if (onlyDodge && entry.modifier?.type !== 'dodge' && entry.modifier?.bonusType !== 'dodge') continue;
        if (!ModifierEngine.isModifierAllowedInContext(actor, entry.modifier, context, { staticSheet: isStaticSheetContext })) continue;
        if (!evaluateStatePredicates(actor, entry.predicates, context)) continue;
        if (entry.value) allowed.push({ ...entry.modifier, type: entry.modifier?.type || entry.modifier?.bonusType || 'untyped', enabled: true, value: entry.value });
      }

      return ModifierUtils.sumModifiers(ModifierUtils.resolveStacking(allowed));
    } catch (err) {
      swseLogger.error('DefenseCalculator._sumPassiveStateDefenseModifiers:', err);
      return 0;
    }
  }

  /**
   * ECG-025 part C: Reflex Defense bonus that exists only against one incoming attack (Dodge against a designated opponent, Mobility against an
   * attack of opportunity provoked by movement). The caller supplies the declared/verified context; the actor's stored Reflex is never changed.
   * Predicates are evaluated by PassiveState; bonuses stack by type through the shared stacking authority (dodge bonuses stack). Dodge-typed bonuses
   * are lost when the defender loses its Dexterity bonus to Reflex Defense (context.deniedDexBonus), as the printed Dodge and Mobility text states.
   * @returns {number}
   */
  static getContextualReflexBonus(actor, context = {}) {
    try {
      const entries = this._getDefenseSourceProfile(actor)?.contextualDefenseModifiers ?? [];
      if (!entries.length) return 0;
      const ctx = { ...context, defenseType: 'reflex' };
      const dodgeSelected = ctx.designatedDodgeTarget === true || !!ctx.dodgeTargetId;
      const allowed = [];
      for (const entry of entries) {
        const modifier = { ...entry.modifier, enabled: true, choiceResolved: entry.modifier.requiresSelectedChoice === true ? dodgeSelected : entry.modifier.choiceResolved };
        if (ctx.deniedDexBonus === true && String(modifier.type || modifier.bonusType).toLowerCase() === 'dodge') continue;
        if (!ModifierEngine.isModifierAllowedInContext(actor, modifier, ctx, { staticSheet: false })) continue;
        if (!evaluateStatePredicates(actor, entry.predicates, ctx)) continue;
        allowed.push({ ...modifier, value: entry.value });
      }
      return ModifierUtils.sumModifiers(ModifierUtils.resolveStacking(allowed));
    } catch (err) {
      swseLogger.error('DefenseCalculator.getContextualReflexBonus:', err);
      return 0;
    }
  }

  static _numberOrZero(value) {
    const num = Number(value);
    return Number.isFinite(num) ? num : 0;
  }

  static _normalizeDefenseKey(defenseType) {
    const key = String(defenseType || '').toLowerCase();
    if (key === 'fort' || key === 'fortitude') return 'fortitude';
    if (key === 'ref' || key === 'reflex') return 'reflex';
    return 'will';
  }

  /**
   * @param {Actor} actor
   * @param {string} defenseType
   * @param {Item[]} [speciesItems] - Pre-filtered actor.items of type 'species', from
   *   a caller iterating fort/ref/will in the same calculate() cycle, so the items
   *   array isn't re-filtered per defense type for identical actor state.
   */
  static _collectSpeciesDefenseBonus(actor, defenseType, speciesItems = null) {
    return this._collectSpeciesDefenseBonusDetail(actor, defenseType, speciesItems).value;
  }

  /**
   * Same lookup as _collectSpeciesDefenseBonus, plus a display provenance label for the breakdown (e.g. "Twi'lek — Great Fortitude").
   * The value is unchanged; the label is presentation only.
   */
  static _collectSpeciesDefenseBonusDetail(actor, defenseType, speciesItems = null) {
    const speciesName = String(actor?.system?.species?.name ?? actor?.system?.species ?? actor?.system?.details?.species ?? '').trim()
      || (actor?.items || []).find(item => item?.type === 'species')?.name || 'Species';
    const key = this._normalizeDefenseKey(defenseType);
    const defensesState = actor?.system?.defenses ?? {};
    const defenseState = defensesState?.[key] ?? {};

    const direct = this._numberOrZero(defenseState?.speciesBonus)
      + this._numberOrZero(defenseState?.species)
      + this._numberOrZero(defenseState?.misc?.auto?.species)
      + this._numberOrZero(actor?.system?.speciesTraitBonuses?.defenses?.[key])
      + this._numberOrZero(actor?.system?.speciesCombatBonuses?.defenses?.[key]);
    if (direct !== 0) return { value: direct, source: speciesName };

    let ruleTotal = 0;
    const ruleSources = [];
    if (!speciesItems) speciesItems = (actor?.items || []).filter(item => item?.type === 'species');
    // The embedded species item is the base compendium document. A snapshot-resolved actor takes
    // its species defenses only from the resolved flags below, never from base traits or prose.
    if (actorUsesResolvedSnapshot(actor)) speciesItems = [];
    for (const item of speciesItems) {
      const traitBuckets = [
        item?.system?.structuralTraits,
        item?.system?.canonicalTraits,
        item?.system?.traits,
        item?.system?.speciesTraits,
      ].flatMap(value => Array.isArray(value) ? value : (value && typeof value === 'object' ? Object.values(value) : []));

      for (const trait of traitBuckets) {
        const rules = Array.isArray(trait?.rules) ? trait.rules : [];
        for (const rule of rules) {
          const type = String(rule?.type || '').toLowerCase();
          const ruleDefense = this._normalizeDefenseKey(rule?.defense || rule?.target || '');
          if (type !== 'defensemodifier' && type !== 'defense_modifier') continue;
          if (ruleDefense !== key) continue;
          const ruleValue = this._numberOrZero(rule?.value ?? rule?.bonus ?? rule?.modifier);
          ruleTotal += ruleValue;
          const traitName = String(trait?.name ?? trait?.label ?? '').trim();
          if (ruleValue !== 0) ruleSources.push(traitName ? `${item?.name || speciesName} — ${traitName}` : (item?.name || speciesName));
        }
      }
    }
    if (ruleTotal !== 0) return { value: ruleTotal, source: [...new Set(ruleSources)].join(', ') || speciesName };

    // Legacy/manual species items may only carry rules in prose. Scan once as a
    // fallback so Neimoidian-style species penalties are still honored after
    // migration without requiring old actors to be repaired by hand.
    for (const item of speciesItems) {
      const text = [
        item?.name,
        item?.system?.description,
        item?.system?.special,
        JSON.stringify(item?.system?.structuralTraits || []),
        JSON.stringify(item?.system?.canonicalTraits || []),
      ].join(' ');
      const defenseLabel = key === 'fortitude' ? 'fortitude' : key === 'reflex' ? 'reflex' : 'will';
      const patterns = [
        new RegExp(`([+-]\\d+)\\s+species\\s+(?:bonus|penalty)[^.!?]{0,80}${defenseLabel}\\s+defense`, 'i'),
        new RegExp(`takes?\\s+a?\\s*([+-]\\d+)\\s+species\\s+(?:bonus|penalty)[^.!?]{0,80}${defenseLabel}\\s+defense`, 'i'),
      ];
      for (const pattern of patterns) {
        const match = text.match(pattern);
        const value = Number(match?.[1]);
        if (Number.isFinite(value)) return { value, source: item?.name || speciesName };
      }
    }

    // Phase 3 canonical materialization: passive defense bonuses stored in actor flags
    // (e.g. natural armor → flags.foundryvtt-swse.speciesPassiveBonuses.reflex)
    const passiveBonuses = actor?.flags?.['foundryvtt-swse']?.speciesPassiveBonuses || {};
    const passiveEntries = passiveBonuses[key] || [];
    const passiveTotal = passiveEntries.reduce((sum, b) => sum + (Number(b.value) || 0), 0);
    if (passiveTotal !== 0) {
      const labels = [...new Set(passiveEntries.map(b => String(b?.trait ?? b?.label ?? '').trim()).filter(Boolean))];
      return { value: passiveTotal, source: labels.length ? `${speciesName} — ${labels.join(', ')}` : speciesName };
    }

    return { value: 0, source: null };
  }

  /**
   * Calculate defense bonuses.
   * PHASE 4: Includes state-dependent modifiers
   *
   * @param {Actor} actor
   * @param {Array} classLevels
   * @param {Object} options
   * @param {Object} context - Optional context for state predicates (attackType, attacker, etc.)
   */
  static async calculate(actor, classLevels = [], options = {}, context = {}) {

    if (!actor?.system) {
      swseLogger.error('DefenseCalculator: Invalid actor provided');
      return this._emptyResult();
    }

    const rawHeroicLevel = getHeroicLevel(actor) ?? 0;
    const heroicLevel = getFollowerDefenseLevel(actor, rawHeroicLevel);
    const safeClassLevels = Array.isArray(classLevels) ? classLevels : [];
    const defensesState = actor.system?.defenses ?? {};
    const abilitiesState = actor.system?.abilities ?? {};
    const isDroidActor = actor.type === 'droid' || actor.system?.isDroid === true;
    const defenseProfile = this._getDefenseSourceProfile(actor);

    const [computedFortClassBonus, computedRefClassBonus, computedWillClassBonus] = await Promise.all([
      this._getSaveBonus(safeClassLevels, 'fort'),
      this._getSaveBonus(safeClassLevels, 'ref'),
      this._getSaveBonus(safeClassLevels, 'will')
    ]);

    // F-NPC-003: followers take the OWNER's heroic level and no Nonheroic class save benefits; template +2 is added below.
    const followerActor = isFollowerNpc(actor);
    const followerTemplate = (defense) => (followerActor ? followerTemplateDefenseBonus(actor, defense) : 0);

    const adjustments = options?.adjustments ?? {};
    const fortAdjust = Number(adjustments.fort ?? 0) || 0;
    const refAdjust = Number(adjustments.ref ?? 0) || 0;
    // ECG-025A: the dodge-typed share of the Reflex adjustment (e.g. a timed Moving Target bonus carried by an EffectIntent). The adjustment arrives as
    // one stacked number, so the flat-footed calculation below needs the dodge share separately to strip it (dodge bonuses are lost with the Dex bonus).
    let refDodgeAdjust = 0;
    if (adjustments.refDodge !== undefined) refDodgeAdjust = Number(adjustments.refDodge) || 0;
    else if (refAdjust !== 0) {
      try {
        const reflexMods = (await ModifierEngine.getStaticModifiersByTarget(actor)).get('defense.reflex') ?? [];
        refDodgeAdjust = ModifierUtils.sumModifiers(ModifierUtils.resolveStacking(reflexMods.filter(m => m?.type === 'dodge')));
      } catch (err) { swseLogger.warn('DefenseCalculator: could not resolve the dodge share of the Reflex adjustment', err); }
    }
    const willAdjust = Number(adjustments.will ?? 0) || 0;

    const fortStateBonus = this._sumPassiveStateDefenseModifiers(actor, defenseProfile, 'fortitude', context) + getSystemActiveDefenseBonus(actor, 'fortitude');
    const refStateBonus = this._sumPassiveStateDefenseModifiers(actor, defenseProfile, 'reflex', context) + getSystemActiveDefenseBonus(actor, 'reflex');
    const willStateBonus = this._sumPassiveStateDefenseModifiers(actor, defenseProfile, 'will', context) + getSystemActiveDefenseBonus(actor, 'will');

    const isEnergyShieldArmor = (item) => item?.type === 'armor' && isEnergyShieldItem(item);

    // Personal energy shields are defensive generators/accessories, not armor
    // replacement. They grant SR against Energy damage when activated and may
    // impose active-use penalties, but they do not override heroic-level Reflex
    // contribution like worn armor does.
    const equippedArmor = actor.items?.find(item => item.type === 'armor' && isArmorItemEquipped(item) && !isEnergyShieldArmor(item)) ?? null;
    const equippedArmorStats = equippedArmor ? resolveArmorData(equippedArmor) : null;
    const armorProficient = equippedArmor ? this._actorHasArmorProficiencyFromProfile(actor, equippedArmor, defenseProfile) : false;
    const hasKnightArmorMastery = defenseProfile.hasKnightArmorMastery;
    const hasArmoredDefense = this._hasTalent(defenseProfile, 'Armored Defense') || hasKnightArmorMastery;
    const hasImprovedArmoredDefense = this._hasTalent(defenseProfile, 'Improved Armored Defense') || hasKnightArmorMastery;
    const hasArmorMastery = defenseProfile.hasArmorSpecialistArmorMastery;
    const hasSecondSkin = this._hasTalent(defenseProfile, 'Second Skin');

    const getAbilityMod = (abilityKey, fallback = 0) => {
      const candidate = resolveDefenseAbilityCandidate(actor, abilityKey);
      return candidate ? candidate.mod : fallback;
    };

    const getMiscBonus = (defenseState) => {
      let total = 0;
      if (defenseState?.misc?.auto && typeof defenseState.misc.auto === 'object') {
        for (const [key, value] of Object.entries(defenseState.misc.auto)) {
          if (String(key || '').toLowerCase() === 'species') continue;
          total += Number(value || 0);
        }
      }
      total += Number(defenseState?.misc?.user?.extra ?? 0) || 0;
      return total;
    };

    const getConditionPenalty = () => {
      const derivedPenalty = actor.system?.derived?.damage?.conditionPenalty;
      if (Number.isFinite(Number(derivedPenalty))) return Number(derivedPenalty);
      const step = Number(actor.system?.conditionTrack?.current ?? 0) || 0;
      return conditionTrackPenaltyForStep(step);
    };

    const conditionPenalty = getConditionPenalty();
    const reflexSizeModifier = getReflexSizeModifier(actor);
    // AMEND-36: with no recorded size the size term above is ABSENT (0), not a published +0. The Reflex total is flagged incomplete.
    const reflexSizeUnresolved = isActorSizeUnresolved(actor);
    // AMEND-39: an ACTIVE shield with an unresolved class leaves nonproficiency (-5 Reflex, Dex loss) unknown. No number changes; the
    // Reflex is marked incomplete so attacks against it are GM-adjudicated until the class is reconciled. Not stored.
    const reflexIncompleteReasons = reflexIncompleteReasonsOf(actor);
    const reflexIncomplete = reflexIncompleteReasons.length > 0;

    const reflexState = defensesState?.reflex ?? {};
    const fortitudeState = defensesState?.fortitude ?? {};
    const willState = defensesState?.will ?? {};

    // Pre-filter species items once for the fort/ref/will trio below instead of
    // re-scanning actor.items per defense type for identical actor state.
    const speciesItemsForDefense = (actor?.items || []).filter(item => item?.type === 'species');
    const reflexSpeciesDetail = this._collectSpeciesDefenseBonusDetail(actor, 'reflex', speciesItemsForDefense);
    const fortSpeciesDetail = this._collectSpeciesDefenseBonusDetail(actor, 'fortitude', speciesItemsForDefense);
    const willSpeciesDetail = this._collectSpeciesDefenseBonusDetail(actor, 'will', speciesItemsForDefense);
    const reflexSpeciesBonus = reflexSpeciesDetail.value;
    const fortSpeciesBonus = fortSpeciesDetail.value;
    const willSpeciesBonus = willSpeciesDetail.value;

    let reflexAbilityKey = String(reflexState.ability || 'dex').toLowerCase();
    let reflexAbilityResolution = this._resolveDefenseAbilityFromProfile(actor, 'reflex', reflexAbilityKey, getAbilityMod, defenseProfile);
    reflexAbilityKey = reflexAbilityResolution.key;
    let reflexAbilityMod = reflexAbilityResolution.mod;
    const reflexClassBonus = followerActor ? 0 : Number(computedRefClassBonus ?? reflexState.classBonus ?? 0) || 0;
    const reflexMiscBonus = getMiscBonus(reflexState);
    // Equipped armor is the SSOT for armor Reflex contribution.  Older actor
    // records may retain system.defenses.reflex.armor from a previous sheet
    // edit/recalc; do not let that stale stored value override the equipped
    // item and inflate armor math.  The manual field remains a no-equipped-
    // armor fallback for legacy actors.
    let reflexArmorBonus = equippedArmor
      ? Number(equippedArmorStats?.reflexBonus ?? 0) || 0
      : Number(reflexState.armor ?? 0) || 0;
    if (equippedArmor && armorProficient && hasSecondSkin) {
      reflexArmorBonus += 1;
    }
    if (equippedArmor) {
      // resolveArmorData() returns maxDexBonus as either a finite number or
      // exactly `null` ("uncapped" -- including the legacy 99/999 sentinel
      // values it normalizes to null). Number(null) is 0, not NaN, so
      // wrapping in Number() first silently turned "uncapped" into "capped
      // to +0", stripping the actor's entire positive Dex bonus. Read the
      // already-normalized value directly instead.
      const maxAbilityBonus = equippedArmorStats?.maxDexBonus;
      if (Number.isFinite(maxAbilityBonus)) {
        const effectiveMaxAbilityBonus = armorProficient && hasArmorMastery ? maxAbilityBonus + 1 : maxAbilityBonus;
        reflexAbilityMod = Math.min(reflexAbilityMod, effectiveMaxAbilityBonus);
      }
    }

    // Math Integrity Freeze Batch 2A: active Energy Shields are a separate
    // layer from body armor, not a replacement for it (a character may wear
    // both at once). An active shield's own Max Dex restriction applies
    // independently of any body-armor cap above -- when both apply, the
    // MORE RESTRICTIVE cap wins, per SWSE RAW. Armor Mastery is a body-armor
    // talent; it is deliberately NOT extended to shields here (no rule text
    // supports it). An inactive shield contributes nothing at all.
    const activeEnergyShields = resolveArmorUsageEffects(actor).activeEnergyShields;
    for (const shield of activeEnergyShields) {
      if (Number.isFinite(shield.maxDexCap)) {
        reflexAbilityMod = Math.min(reflexAbilityMod, shield.maxDexCap);
      }
    }
    // Nonproficiency with an active shield imposes a flat -5 Reflex penalty
    // (never for body armor, and never while the shield is inactive) and
    // denies the POSITIVE Dexterity bonus to Reflex -- it never removes a
    // Dexterity penalty. proficient active shields impose neither.
    const shieldReflexPenalty = activeEnergyShields.reduce((sum, shield) => sum + (shield.reflexPenalty || 0), 0);
    const shieldDeniesPositiveDex = activeEnergyShields.some(shield => shield.denyPositiveDexToReflex);

    let reflexLevelTerm = heroicLevel;
    if (equippedArmor) {
      if (armorProficient && hasImprovedArmoredDefense) {
        reflexLevelTerm = Math.max(heroicLevel + Math.floor(reflexArmorBonus / 2), reflexArmorBonus);
      } else if (armorProficient && hasArmoredDefense) {
        reflexLevelTerm = Math.max(heroicLevel, reflexArmorBonus);
      } else if (followerActor) {
        // Follower rule (owner ruling F-NPC-003): the higher of the armor bonus and the owner's heroic-level contribution; never both.
        reflexLevelTerm = Math.max(heroicLevel, reflexArmorBonus);
      } else {
        reflexLevelTerm = reflexArmorBonus;
      }
    }
    const reflexBase = 10 + reflexLevelTerm + reflexClassBonus + reflexSizeModifier;
    const reflexTotalBeforePin = Math.max(1, reflexBase + reflexAbilityMod + reflexMiscBonus + reflexSpeciesBonus + refStateBonus + refAdjust + conditionPenalty + shieldReflexPenalty + followerTemplate('reflex'));
    // Pin (SWSE RAW): a Pinned creature loses its POSITIVE Dexterity bonus
    // to Reflex Defense -- not a flat universal penalty. This mirrors the
    // flat-footed treatment's own component-aware Dex-strip immediately
    // below (never remove a Dex penalty, only a Dex bonus) rather than
    // adding a second, competing formula. See
    // docs/audits/v2-math-integrity-authority-ledger.md's Grapple domain
    // section, "Certification-correction addendum 7". Applied only to the
    // primary Reflex total -- flatFootedTotal below is computed from this
    // same pre-Pin baseline since flat-footed already strips positive Dex
    // on its own; reducing it a second time for an actor that happens to
    // be both Pinned and flat-footed would double-count the same removal.
    const pinnedReflexDexReduction = actorHasGrappleState(actor, 'pinned') ? Math.max(0, reflexAbilityMod) : 0;
    // An active nonproficient shield denies the same POSITIVE Dex bonus Pin
    // does. Both are "deny the bonus", not "deny it twice" -- if an actor is
    // somehow both Pinned and wearing an active nonproficient shield, only
    // pinnedReflexDexReduction (identical in value) applies so the bonus is
    // not subtracted a second time.
    const shieldReflexDexReduction = (shieldDeniesPositiveDex && pinnedReflexDexReduction === 0) ? Math.max(0, reflexAbilityMod) : 0;
    // Serenity (Core p.220) denies the POSITIVE Dexterity bonus only while
    // in the active trance, using the canonical combat encounter identity.
    // A non-Dexterity substitute ability bonus is NOT silently stripped.
    // Multiple effects denying the same Dex bonus never stack reductions.
    const serenityDexReduction = serenityTranceActive(actor, globalThis.game?.combat)
      && reflexAbilityKey === 'dex'
      && pinnedReflexDexReduction === 0 && shieldReflexDexReduction === 0
      ? Math.max(0, reflexAbilityMod) : 0;
    const reflexTotal = Math.max(1, reflexTotalBeforePin - pinnedReflexDexReduction - shieldReflexDexReduction - serenityDexReduction);

    const fortDefaultAbility = isDroidActor ? 'str' : 'con';
    // SWSE RAW: nonliving targets without Constitution, including Droids, add STR to Fortitude.
    // Do not allow stale legacy data (system.defenses.fortitude.ability = 'con') to override this.
    let fortAbilityKey = isDroidActor ? 'str' : String(fortitudeState.ability || fortDefaultAbility).toLowerCase();
    let fortAbilityResolution = { key: fortAbilityKey, mod: getAbilityMod(fortAbilityKey, 0), sourceName: null };
    if (!isDroidActor) {
      fortAbilityResolution = this._resolveDefenseAbilityFromProfile(actor, 'fortitude', fortAbilityKey, getAbilityMod, defenseProfile);
      fortAbilityKey = fortAbilityResolution.key;
    }
    const fortAbilityMod = fortAbilityResolution.mod;
    const fortClassBonus = followerActor ? 0 : Number(computedFortClassBonus ?? fortitudeState.classBonus ?? 0) || 0;
    const fortMiscBonus = getMiscBonus(fortitudeState);
    let fortArmorBonus = equippedArmor && armorProficient
      ? Number(equippedArmorStats?.fortitudeBonus ?? 0) || 0
      : 0;
    if (equippedArmor && armorProficient && hasSecondSkin) {
      fortArmorBonus += 1;
    }
    const fortBase = 10 + heroicLevel + fortClassBonus + fortAbilityMod + fortArmorBonus;
    const fortTotal = Math.max(1, fortBase + fortMiscBonus + fortSpeciesBonus + fortStateBonus + fortAdjust + conditionPenalty + followerTemplate('fortitude'));

    let willAbilityKey = String(willState.ability || 'wis').toLowerCase();
    const willAbilityResolution = this._resolveDefenseAbilityFromProfile(actor, 'will', willAbilityKey, getAbilityMod, defenseProfile);
    willAbilityKey = willAbilityResolution.key;
    const willAbilityMod = willAbilityResolution.mod;
    const willClassBonus = followerActor ? 0 : Number(computedWillClassBonus ?? willState.classBonus ?? 0) || 0;
    const willMiscBonus = getMiscBonus(willState);
    const willArmorBonus = defenseProfile.defenseArmorRules.has('APPLY_ARMOR_FORT_EQUIPMENT_TO_WILL')
      && equippedArmor
      && armorProficient
      ? Number(equippedArmorStats?.fortitudeBonus ?? 0) || 0
      : 0;
    const willBase = 10 + heroicLevel + willClassBonus + willAbilityMod;
    const psychicCitadelBonus = this._hasTalent(defenseProfile, 'Psychic Citadel') ? getForceAdeptTalentClassLevel(actor, heroicLevel) : 0;
    const implantWillPenalty = ImplantRules.getWillDefensePenalty(actor);
    const willTotal = Math.max(1, willBase + willMiscBonus + willSpeciesBonus + willArmorBonus + psychicCitadelBonus + willStateBonus + willAdjust + conditionPenalty + implantWillPenalty + followerTemplate('will'));

    const flatFootedBase = reflexBase;
    // Flat-footed removes a positive Dexterity bonus, but never removes a
    // Dexterity penalty. SWSE RAW: lose Dex bonus, not Dex penalty. It also
    // removes dodge-type bonuses (e.g. Martial Arts I-III's Reflex dodge
    // bonus) -- these previously survived into flat-footed because they
    // flow into refStateBonus/reflexTotal like any other Reflex modifier,
    // and only the ability mod was being stripped. See
    // docs/audits/v2-math-integrity-authority-ledger.md's Flat-Footed
    // Reflex domain for the live fail-before proof.
    const reflexDodgeBonus = this._sumPassiveStateDefenseModifiers(actor, defenseProfile, 'reflex', context, { onlyDodge: true });
    // Computed from reflexTotalBeforePin, not reflexTotal: flat-footed
    // already strips the positive Dex bonus on its own, so if this actor is
    // also Pinned (which strips the same Dex bonus from reflexTotal above),
    // subtracting it again here would double-count the same removal.
    const flatFootedTotal = Math.max(1, reflexTotalBeforePin - Math.max(0, reflexAbilityMod) - Math.max(0, reflexDodgeBonus) - Math.max(0, refDodgeAdjust));

    return {
      fortitude: {
        base: fortBase,
        total: fortTotal,
        adjustment: fortAdjust,
        stateBonus: fortStateBonus,
        classBonus: fortClassBonus,
        heroicLevel,
        levelContribution: heroicLevel,
        speciesBonus: fortSpeciesBonus,
        speciesSource: fortSpeciesDetail.source,
        miscBonus: fortMiscBonus,
        armorBonus: fortArmorBonus,
        abilityKey: fortAbilityKey,
        abilityMod: fortAbilityMod,
        conditionPenalty
      },
      reflex: {
        base: reflexBase,
        total: reflexTotal,
        sizeUnresolved: reflexSizeUnresolved,
        incomplete: reflexIncomplete,
        incompleteReasons: reflexIncompleteReasons,
        adjustment: refAdjust,
        stateBonus: refStateBonus,
        classBonus: reflexClassBonus,
        heroicLevel,
        levelContribution: reflexLevelTerm,
        speciesBonus: reflexSpeciesBonus,
        speciesSource: reflexSpeciesDetail.source,
        miscBonus: reflexMiscBonus,
        armorBonus: reflexArmorBonus,
        armorContribution: reflexLevelTerm,
        sizeModifier: reflexSizeModifier,
        sizeUnresolved: reflexSizeUnresolved,
        incomplete: reflexIncomplete,
        incompleteReasons: reflexIncompleteReasons,
        abilityKey: reflexAbilityKey,
        abilityMod: reflexAbilityMod,
        // Pin removes the positive Dex bonus above from the total -- this
        // is that removal as an explicit, provable line item (0 unless
        // Pinned) so base + abilityMod + ... + pinnedDexReduction still
        // sums to total, rather than total silently diverging from its own
        // listed parts. See the comment on reflexTotalBeforePin above.
        pinnedDexReduction: -pinnedReflexDexReduction,
        // Active-nonproficient-Energy-Shield equivalents of the two Pin line
        // items immediately above, explicit for the same reason. 0 unless an
        // active, nonproficient shield is worn.
        shieldReflexPenalty,
        shieldDexReduction: -shieldReflexDexReduction,
        serenityDexReduction: -serenityDexReduction,
        conditionPenalty
      },
      will: {
        base: willBase,
        total: willTotal,
        adjustment: willAdjust,
        stateBonus: willStateBonus,
        classBonus: willClassBonus,
        heroicLevel,
        levelContribution: heroicLevel,
        speciesBonus: willSpeciesBonus,
        speciesSource: willSpeciesDetail.source,
        miscBonus: willMiscBonus,
        armorBonus: willArmorBonus,
        psychicCitadelBonus,
        implantWillPenalty,
        abilityKey: willAbilityKey,
        abilityMod: willAbilityMod,
        conditionPenalty
      },
      flatFooted: {
        base: flatFootedBase,
        total: flatFootedTotal,
        adjustment: refAdjust,
        stateBonus: refStateBonus,
        classBonus: reflexClassBonus,
        heroicLevel,
        levelContribution: reflexLevelTerm,
        speciesBonus: reflexSpeciesBonus,
        speciesSource: reflexSpeciesDetail.source,
        miscBonus: reflexMiscBonus,
        armorBonus: reflexArmorBonus,
        armorContribution: reflexLevelTerm,
        sizeModifier: reflexSizeModifier,
        sizeUnresolved: reflexSizeUnresolved,
        incomplete: reflexIncomplete,
        incompleteReasons: reflexIncompleteReasons,
        abilityKey: reflexAbilityKey,
        abilityMod: 0,
        conditionPenalty
      }
    };
  }

  /**
   * Get state-dependent modifiers from PASSIVE/STATE abilities.
   * PHASE 4: Evaluates predicates and sums applicable modifiers.
   *
   * @param {Actor} actor
   * @param {string} defenseType - 'fortitude', 'reflex', or 'will'
   * @param {Object} context - Attack context with attackType, etc.
   * @returns {Promise<number>} - Sum of state-dependent modifiers
   */
  static async _getStateModifiers(actor, defenseType, context = {}) {
    try {
      if (!actor?.items) return 0;

      let stateBonus = 0;

      // Check all items for PASSIVE/STATE abilities
      for (const item of actor.items) {
        if (item.system?.executionModel !== 'PASSIVE' || item.system?.subType !== 'STATE') {
          continue;
        }

        const meta = item.system?.abilityMeta;
        if (!meta?.modifiers || !Array.isArray(meta.modifiers)) {
          continue;
        }

        const isStaticSheetContext = !context || Object.keys(context).length === 0;

        // Apply each modifier in the PASSIVE/STATE item
        for (const modifier of meta.modifiers) {
          const scopedModifier = {
            ...modifier,
            mechanicsMode: modifier.mechanicsMode || meta.mechanicsMode,
            applicationScope: modifier.applicationScope || meta.applicationScope,
            staticSheetPolicy: modifier.staticSheetPolicy || meta.staticSheetPolicy,
            requiresRuntimeContext: modifier.requiresRuntimeContext ?? meta.requiresRuntimeContext,
            requiresSelectedChoice: modifier.requiresSelectedChoice ?? meta.requiresSelectedChoice,
            predicateRequirements: modifier.predicateRequirements || meta.predicateRequirements || []
          };

          if (!ModifierEngine.isModifierAllowedInContext(actor, scopedModifier, context, { staticSheet: isStaticSheetContext })) {
            continue;
          }

          // Check if this modifier applies to the current defense type
          const targets = Array.isArray(modifier.target) ? modifier.target : [modifier.target];
          const appliesToDefense = targets.some(t => t === `defense.${defenseType}` || t === 'defense');

          if (!appliesToDefense) continue;

          // Evaluate predicates (all must be true)
          const predicates = modifier.predicates || [];
          const predicatesMatch = evaluateStatePredicates(actor, predicates, context);

          if (predicatesMatch && modifier.value) {
            stateBonus += modifier.value;
          }
        }
      }

      return stateBonus;
    } catch (err) {
      swseLogger.error('DefenseCalculator._getStateModifiers:', err);
      return 0;
    }
  }

  /**
   * Determine highest class defense bonus.
   */
  static async _getSaveBonus(classLevels, saveType) {

    if (!Array.isArray(classLevels) || classLevels.length === 0) {
      return 0;
    }

    const saveKey =
      saveType === 'fort' ? 'fortitude' :
      saveType === 'ref' ? 'reflex' :
      'will';

    const uniqueClasses = [
      ...new Set(
        classLevels
          .map(cl => cl?.class)
          .filter(Boolean)
      )
    ];

    if (uniqueClasses.length === 0) {
      return 0;
    }

    const cacheKey = `${saveKey}|${uniqueClasses.map(name => String(name || '').trim().toLowerCase()).sort().join('|')}`;
    if (this._saveBonusCache.has(cacheKey)) return this._saveBonusCache.get(cacheKey);

    const classDataList = await Promise.all(
      uniqueClasses.map(className => getClassData(className))
    );

    let maxBonus = 0;

    for (let i = 0; i < uniqueClasses.length; i++) {
      const className = uniqueClasses[i];
      const classData = classDataList[i];

      if (!classData) {
        swseLogger.warn(`DefenseCalculator: Unknown class "${className}"`);
        continue;
      }

      const classBonus = classData.defenses?.[saveKey] ?? 0;
      maxBonus = Math.max(maxBonus, classBonus);
    }

    this._rememberBounded(this._saveBonusCache, this._saveBonusCacheOrder, cacheKey, maxBonus, this._saveBonusCacheMax);
    return maxBonus;
  }

  static _emptyResult() {
    return {
      fortitude: { base: 0, total: 0, adjustment: 0 },
      reflex: { base: 0, total: 0, adjustment: 0 },
      will: { base: 0, total: 0, adjustment: 0 }
    };
  }

  /**
   * Debug helper: log defense breakdown for an actor.
   * Usage: SWSE.debug.defenses(actor)
   * @param {Actor} actor
   */
  static async debugFor(actor) {
    if (!actor?.system) { console.warn('[DefenseCalculator.debugFor] no actor'); return; }
    const prog = actor.system.progression || {};
    const classLevels = prog.classLevels || [];
    const result = await DefenseCalculator.calculate(actor, classLevels);
    const attrs = actor.system.attributes || actor.system.abilities || {};
    const lines = [];
    lines.push(`=== Defense Breakdown: ${actor.name} ===`);
    lines.push(`  Class levels: ${JSON.stringify(classLevels)}`);
    for (const [key, val] of Object.entries(attrs)) {
      const base = val?.base ?? 10;
      const racial = val?.racial ?? 0;
      const enhancement = val?.enhancement ?? 0;
      const temp = val?.temp ?? 0;
      const total = base + racial + enhancement + temp;
      const mod = Math.floor((total - 10) / 2);
      lines.push(`  ${key}: base=${base} racial=${racial} enh=${enhancement} temp=${temp} total=${total} mod=${mod}`);
    }
    for (const def of ['reflex', 'fortitude', 'will']) {
      const d = result[def];
      lines.push(`  ${def}: 10 + level(${d.levelContribution ?? d.heroicLevel}) + class(${d.classBonus}) + abil(${d.abilityMod}) + size(${d.sizeModifier ?? 0}) + misc(${d.miscBonus ?? 0}) + cond(${d.conditionPenalty}) = ${d.total}`);
    }
    console.log(lines.join('\n'));
    return result;
  }
}