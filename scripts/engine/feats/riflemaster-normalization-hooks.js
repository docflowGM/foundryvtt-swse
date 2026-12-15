import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { canWriteGrants } from "/systems/foundryvtt-swse/scripts/houserules/house-rule-grant-table.js";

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

function sameRuleValue(a, b) {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

// A Riflemaster item is current only when ALL FOUR distinct expected rules are stored exactly as riflemasterRules() writes them
// (valid shape, each gated by requiresProficientWeapon) and no stale Riflemaster-sourced rule remains (an ungated legacy rule, a
// duplicate, or a banned-field rule). Pure: reads the item, never mutates it.
export function riflemasterRulesAreCurrent(item) {
  const stored = item?.system?.abilityMeta?.rules;
  if (!Array.isArray(stored)) return false;
  const mine = stored.filter(rule => String(rule?.source ?? '').toLowerCase() === 'riflemaster');
  const expected = riflemasterRules();
  if (mine.length !== expected.length) return false;
  return expected.every(want => mine.filter(have =>
    !BANNED_RULE_FIELDS.some(field => have?.[field] !== undefined)
    && have?.requiresProficientWeapon === true
    && Object.keys(want).every(key => sameRuleValue(have?.[key], want[key]))
  ).length === 1);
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

export async function normalizeRiflemaster(item, options = {}) {
  if (options?.swseRiflemasterNormalization === true) return false;
  if (!item?.actor || item.type !== 'feat') return false;
  if (normalizeName(item.name) !== 'riflemaster') return false;
  if (riflemasterRulesAreCurrent(item)) return false;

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

// World-load pass for already-owned Riflemaster feats (previously normalized with ungated rules; createItem/updateItem never fire for them).
// Same bounded pattern as the house-rule grant pass: only the active GM client, one idempotent normalizeRiflemaster per owned item through
// ActorEngine; never runs during a roll calculation. Unlinked token actors are not in game.actors and are corrected when their item is next touched.
export async function normalizeOwnedRiflemasterFeats(actors = game?.actors ?? []) {
  let updated = 0;
  for (const actor of actors) {
    for (const item of Array.from(actor?.items ?? [])) {
      if (item?.type !== 'feat' || normalizeName(item.name) !== 'riflemaster') continue;
      try { if (await normalizeRiflemaster(item)) updated += 1; } catch (err) { SWSELogger.error('[RiflemasterNormalization] world pass failed', { actor: actor?.name, error: err }); }
    }
  }
  return updated;
}

export function registerRiflemasterNormalizationHooks() {
  Hooks.once('ready', async () => {
    if (!canWriteGrants()) return;
    const updated = await normalizeOwnedRiflemasterFeats();
    if (updated) SWSELogger.log(`[RiflemasterNormalization] Re-normalized ${updated} owned Riflemaster feat(s) to the proficiency-gated rules`);
  });
  Hooks.on('createItem', async (item, options, userId) => (userId === undefined || userId === game.user?.id) ? normalizeRiflemaster(item, options) : false);
  Hooks.on('updateItem', async (item, data, options, userId) => (userId === undefined || userId === game.user?.id) ? normalizeRiflemaster(item, options) : false);
  SWSELogger.log('[RiflemasterNormalization] Hooks registered');
}

export default registerRiflemasterNormalizationHooks;
