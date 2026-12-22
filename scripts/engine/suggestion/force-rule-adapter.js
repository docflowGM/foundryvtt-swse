import { SchemaAdapters } from '/systems/foundryvtt-swse/scripts/utils/schema-adapters.js';
import { HouseRuleService } from "/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js";

function getSetting(key, fallback) {
  try {
    const value = HouseRuleService.get(key, fallback);
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

export function getForceTrainingAbilityKey() {
  const setting = String(getSetting('forceTrainingAttribute', 'wisdom')).toLowerCase();
  return setting === 'charisma' ? 'cha' : 'wis';
}

export function getUseTheForceAbilityKey() {
  const setting = String(getSetting('useTheForceAttribute', 'charisma')).toLowerCase();
  return setting === 'wisdom' ? 'wis' : 'cha';
}

export function getForceAbilityConfig() {
  return {
    capacityAbility: getForceTrainingAbilityKey(),
    executionAbility: getUseTheForceAbilityKey()
  };
}

export function getAbilityScore(actor, key) {
  return SchemaAdapters.getAbilityScore(actor, key);
}

export function getAbilityMod(actor, key) {
  return SchemaAdapters.getAbilityMod(actor, key);
}

export function getForceAxisSnapshot(actor) {
  const { capacityAbility, executionAbility } = getForceAbilityConfig();
  return {
    capacityAbility,
    executionAbility,
    capacityScore: getAbilityScore(actor, capacityAbility),
    executionScore: getAbilityScore(actor, executionAbility),
    capacityMod: getAbilityMod(actor, capacityAbility),
    executionMod: getAbilityMod(actor, executionAbility)
  };
}
