import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";

function normalizeName(value) {
  return String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

// PASSIVE RULE contract (passive-contract.js validateRule) rejects any rule
// object carrying 'value', 'amount', 'operation', 'modifiers' or 'target'.
// A previous version of riflemasterRules() below emitted 'value' on two of
// these rules, so actors normalized by that version carry rules that fail
// validation on every prepareDerivedData() pass. Treat those as *not*
// normalized so this hook re-writes them the next time the item is touched,
// instead of perpetually skipping because a same-named rule already exists.
const BANNED_RULE_FIELDS = ['value', 'amount', 'operation', 'modifiers', 'target'];

function hasValidRuleType(item, types = []) {
  const wanted = new Set((Array.isArray(types) ? types : [types]).map(String));
  const rules = item?.system?.abilityMeta?.rules;
  if (!Array.isArray(rules)) return false;
  return rules.some(rule =>
    wanted.has(String(rule?.type ?? ''))
    && String(rule?.source ?? '').toLowerCase() === 'riflemaster'
    && rule?.requiresProficientWeapon === true
    && !BANNED_RULE_FIELDS.some(field => rule?.[field] !== undefined)
  );
}

function riflemasterRules() {
  return [
    {
      type: 'BRACE_AUTOFIRE_ALLOWED',
      requiresWeaponText: ['blaster-carbine'],
      requiresAttackType: 'ranged',
      requiresProficientWeapon: true,
      source: 'Riflemaster',
      label: 'Riflemaster: Blaster Carbine Autofire Brace'
    },
    {
      type: 'WEAPON_PROPERTY_OVERRIDE',
      property: 'accurate',
      // No explicit `value` field: PASSIVE RULE validation (passive-contract.js)
      // rejects any rule carrying a 'value' key ("Rules are boolean, not
      // numeric"). CombatOptionResolver.collectWeaponRuleModifiers already
      // defaults to `true` when rule.value is absent (`rule.value ?? true`),
      // which is exactly what this override wants.
      requiresWeaponText: ['blaster-rifle'],
      requiresAttackType: 'ranged',
      requiresProficientWeapon: true,
      source: 'Riflemaster',
      label: 'Riflemaster: Blaster Rifle Accurate'
    },
    {
      type: 'WEAPON_DAMAGE_DIE_SIZE_STEP',
      requiresWeaponText: ['heavy-blaster-rifle'],
      requiresAttackType: 'ranged',
      requiresProficientWeapon: true,
      // 'steps' rather than 'value' — see note above. CombatOptionResolver
      // reads `rule.value ?? rule.steps ?? 0` for this rule type.
      steps: 1,
      source: 'Riflemaster',
      label: 'Riflemaster: Heavy Blaster Rifle d10 to d12'
    },
    {
      type: 'EFFECTIVE_WEAPON_SIZE',
      requiresWeaponText: ['light-repeating-blaster'],
      requiresAttackType: 'ranged',
      requiresProficientWeapon: true,
      size: 'medium',
      source: 'Riflemaster',
      label: 'Riflemaster: Light Repeating Blaster Medium Size'
    }
  ];
}

async function normalizeRiflemaster(item, options = {}) {
  if (options?.swseRiflemasterNormalization === true) return false;
  if (!item?.actor || item.type !== 'feat') return false;
  if (normalizeName(item.name) !== 'riflemaster') return false;
  if (hasValidRuleType(item, ['BRACE_AUTOFIRE_ALLOWED', 'WEAPON_PROPERTY_OVERRIDE', 'WEAPON_DAMAGE_DIE_SIZE_STEP', 'EFFECTIVE_WEAPON_SIZE'])) return false;

  try {
    await ActorEngine.updateEmbeddedDocuments(item.actor, 'Item', [{
      _id: item.id,
      'system.executionModel': 'PASSIVE',
      'system.subType': 'RULE',
      'system.abilityMeta.mechanicsMode': 'passive_rule',
      'system.abilityMeta.rules': riflemasterRules()
    }], {
      source: 'Riflemaster.normalization',
      swseRiflemasterNormalization: true,
      render: false
    });
    return true;
  } catch (err) {
    SWSELogger.error(`[RiflemasterNormalization] Failed to normalize ${item.name}`, { error: err });
    return false;
  }
}

export function registerRiflemasterNormalizationHooks() {
  Hooks.on('createItem', async (item, options, userId) => (userId === undefined || userId === game.user?.id) ? normalizeRiflemaster(item, options) : false);
  Hooks.on('updateItem', async (item, data, options, userId) => (userId === undefined || userId === game.user?.id) ? normalizeRiflemaster(item, options) : false);
  SWSELogger.log('[RiflemasterNormalization] Hooks registered');
}

export default registerRiflemasterNormalizationHooks;
