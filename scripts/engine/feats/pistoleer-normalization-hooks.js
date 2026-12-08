import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";

function normalizeName(value) {
  return String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

// Phase 5C (ECG-019 / owner review 2026-12-07): earlier versions of pistoleerRules() also wrote a WEAPON_ATTACK_BONUS for the Hold-Out
// opening shot. CombatOptionResolver's weapon-rule reader does not evaluate requiresContextFlags, so that rule added +2 on EVERY hold-out
// attack, and the registered pistoleer middleware (the gated executor of the opening shot) added a second +2 against a target that had not
// acted. Items still carrying that stale rule are treated as not normalized so the hook rewrites them the next time the item is touched.
function isStaleHoldOutRule(rule) {
  return rule?.type === 'WEAPON_ATTACK_BONUS' && String(rule?.source ?? '').toLowerCase() === 'pistoleer';
}

function hasPistoleerRule(item) {
  const rules = item?.system?.abilityMeta?.rules;
  if (!Array.isArray(rules)) return false;
  if (rules.some(isStaleHoldOutRule)) return false;
  return rules.some(rule => String(rule?.source ?? '').toLowerCase() === 'pistoleer');
}

function pistoleerRules() {
  return [
    {
      type: 'WEAPON_PROPERTY_OVERRIDE',
      property: 'accurate',
      value: true,
      requiresWeaponText: ['blaster-pistol'],
      excludesWeaponText: ['heavy-blaster-pistol', 'hold-out-blaster-pistol'],
      requiresAttackType: 'ranged',
      source: 'Pistoleer',
      label: 'Pistoleer: Blaster Pistol Accurate'
    },
    {
      type: 'WEAPON_PROPERTY_OVERRIDE',
      property: 'inaccurate',
      value: false,
      requiresWeaponText: ['heavy-blaster-pistol'],
      requiresAttackType: 'ranged',
      source: 'Pistoleer',
      label: 'Pistoleer: Heavy Blaster Pistol Not Inaccurate'
    }
    // The Hold-Out opening shot (+2 against a target that has not yet acted) is executed by the registered pistoleer middleware
    // (pistoleer-runtime-patches.js), which evaluates that condition; no weapon rule is written for it (see isStaleHoldOutRule).
  ];
}

async function normalizePistoleer(item, options = {}) {
  if (options?.swsePistoleerNormalization === true) return false;
  if (!item?.actor || item.type !== 'feat') return false;
  if (normalizeName(item.name) !== 'pistoleer') return false;
  if (hasPistoleerRule(item)) return false;

  try {
    await ActorEngine.updateEmbeddedDocuments(item.actor, 'Item', [{
      _id: item.id,
      'system.executionModel': 'PASSIVE',
      'system.subType': 'RULE',
      'system.abilityMeta.mechanicsMode': 'passive_rule',
      'system.abilityMeta.rules': pistoleerRules()
    }], {
      source: 'Pistoleer.normalization',
      swsePistoleerNormalization: true,
      render: false
    });
    return true;
  } catch (err) {
    SWSELogger.error(`[PistoleerNormalization] Failed to normalize ${item.name}`, { error: err });
    return false;
  }
}

export function registerPistoleerNormalizationHooks() {
  Hooks.on('createItem', async (item, options, userId) => (userId === undefined || userId === game.user?.id) ? normalizePistoleer(item, options) : false);
  Hooks.on('updateItem', async (item, data, options, userId) => (userId === undefined || userId === game.user?.id) ? normalizePistoleer(item, options) : false);
  SWSELogger.log('[PistoleerNormalization] Hooks registered');
}

export default registerPistoleerNormalizationHooks;
