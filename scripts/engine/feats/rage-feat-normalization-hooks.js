import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";

function normalizeName(value) {
  return String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function asArray(value) {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function getExistingRules(item) {
  return asArray(item?.system?.abilityMeta?.rules);
}

function hasRageRule(item, source) {
  const wanted = normalizeName(source);
  return getExistingRules(item).some(rule => String(rule?.type ?? '').startsWith('RAGE_') && normalizeName(rule?.source ?? '') === wanted);
}

// Phase 5C-M1B-2a: the compendium Extra Rage record ships its RAGE_USES_BONUS rule without a `source`, so the source-keyed guard
// above never matched and this hook appended a second copy. For Extra Rage the guard is the rule type: any existing
// RAGE_USES_BONUS means the effect is already declared. Controlled Rage (AUD-RQ-FEA-004) and Dreadful Rage keep the source guard
// until their consolidation is ruled on.
const TYPE_GUARDED_FEATS = new Map([['extra rage', 'RAGE_USES_BONUS']]);
function hasDeclaredRageEffect(item) {
  const guardedType = TYPE_GUARDED_FEATS.get(normalizeName(item?.name));
  if (guardedType) return getExistingRules(item).some(rule => rule?.type === guardedType);
  return hasRageRule(item, item?.name);
}

function rageRulesForFeat(name) {
  const normalized = normalizeName(name);
  if (normalized === 'extra rage') {
    return [{
      type: 'RAGE_USES_BONUS',
      value: 1,
      source: 'Extra Rage',
      label: 'Extra Rage: +1 Rage use per day'
    }];
  }

  if (normalized === 'dreadful rage') {
    return [{
      type: 'RAGE_ATTACK_DAMAGE_BONUS_OVERRIDE',
      value: 5,
      attackBonus: 5,
      damageBonus: 5,
      source: 'Dreadful Rage',
      label: 'Dreadful Rage: +5 Rage attack and damage bonus'
    }];
  }

  if (normalized === 'controlled rage') {
    return [{
      type: 'RAGE_ACTION_MODE',
      activation: 'swift',
      canEndAtWill: true,
      source: 'Controlled Rage',
      label: 'Controlled Rage: Rage can be ended at will'
    }];
  }

  return null;
}

async function normalizeRageFeat(item, options = {}) {
  if (options?.swseRageFeatNormalization === true) return false;
  if (!item?.actor || item.type !== 'feat') return false;

  const rules = rageRulesForFeat(item.name);
  if (!rules) return false;
  if (hasDeclaredRageEffect(item)) return false;

  try {
    await ActorEngine.updateEmbeddedDocuments(item.actor, 'Item', [{
      _id: item.id,
      'system.executionModel': 'PASSIVE',
      'system.subType': 'RULE',
      'system.abilityMeta.mechanicsMode': 'passive_rule',
      'system.abilityMeta.applicationScope': 'rage_engine',
      'system.abilityMeta.staticSheetPolicy': 'include',
      'system.abilityMeta.rules': [
        ...getExistingRules(item),
        ...rules
      ]
    }], {
      source: 'RageFeatNormalization.normalize',
      swseRageFeatNormalization: true,
      render: false
    });
    return true;
  } catch (err) {
    SWSELogger.error(`[RageFeatNormalization] Failed to normalize ${item.name}`, { error: err });
    return false;
  }
}

export function registerRageFeatNormalizationHooks() {
  Hooks.on('createItem', async (item, options, userId) => (userId === undefined || userId === game.user?.id) ? normalizeRageFeat(item, options) : false);
  Hooks.on('updateItem', async (item, data, options, userId) => (userId === undefined || userId === game.user?.id) ? normalizeRageFeat(item, options) : false);
  SWSELogger.log('[RageFeatNormalization] Hooks registered');
}

export default registerRageFeatNormalizationHooks;
