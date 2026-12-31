/**
 * Talent Effects Hooks
 *
 * Applies and removes Active Effects defined in scripts/talents/talents.js
 * when talent Items are created or deleted on an Actor.
 *
 * Provenance:
 * - Each created ActiveEffect gets flags['foundryvtt-swse'].talentEffect = { talentItemId, talentName }
 * - On talent deletion, only effects with matching provenance are removed.
 */

import { TALENT_EFFECTS } from "/systems/foundryvtt-swse/scripts/engine/talent/talents.js";
import { TalentNormalizerEngine } from "/systems/foundryvtt-swse/scripts/engine/talent/TalentNormalizerEngine.js";
import { swseLogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { getSwseFlag } from "/systems/foundryvtt-swse/scripts/utils/flags/swse-flags.js";

function _buildEffectData(actor, talentItem, effectDef, idx) {
  const label = `${talentItem.name} (${idx + 1})`;
  return {
    label,
    icon: talentItem.img,
    origin: talentItem.uuid,
    disabled: false,
    transfer: false,
    changes: effectDef.effects.map(c => ({
      key: c.key,
      mode: c.mode,
      value: c.value,
      priority: c.priority ?? 20
    })),
    flags: {
      'foundryvtt-swse': {
        talentEffect: {
          talentItemId: talentItem.id,
          talentName: talentItem.name
        }
      }
    }
  };
}

async function _applyTalentEffects(talentItem) {
  const actor = talentItem.actor;
  if (!actor) return;

  const def = TALENT_EFFECTS[talentItem.name];
  if (!def?.effects?.length) return;

  // Prevent duplicates if re-created / imported
  const existing = actor.effects.filter(e =>
    getSwseFlag(e, 'talentEffect')?.talentItemId === talentItem.id
  );

  if (existing.length) return;

  const effectsData = def.effects.map((_, idx) => _buildEffectData(actor, talentItem, def, idx));

  try {
    // SOVEREIGNTY: Route ActiveEffect creation through ActorEngine
    await ActorEngine.createActiveEffects(actor, effectsData, { source: 'talent-effects-hook' });
  } catch (e) {
    swseLogger.warn(`Failed to apply talent effects for ${talentItem.name}:`, e);
  }
}

async function _removeTalentEffects(talentItem) {
  const actor = talentItem.actor;
  if (!actor) return;

  const ids = actor.effects
    .filter(e => getSwseFlag(e, 'talentEffect')?.talentItemId === talentItem.id)
    .map(e => e.id);

  if (!ids.length) return;

  try {
    // SOVEREIGNTY: Route ActiveEffect deletion through ActorEngine
    await ActorEngine.deleteActiveEffects(actor, ids, { source: 'talent-effects-hook' });
  } catch (e) {
    swseLogger.warn(`Failed to remove talent effects for ${talentItem.name}:`, e);
  }
}

async function _ensureTalentMeta(talentItem) {
  try {
    const oldMeta = talentItem.getFlag('foundryvtt-swse', 'talentMeta') ?? null;
    const { meta } = TalentNormalizerEngine.normalizeTalentMeta(talentItem);
    const changed = Object.keys(TalentNormalizerEngine.diffMeta(oldMeta, meta)).length > 0;
    if (changed) {
      // F-TAL-001: governed write for an owned talent; the fallback keeps unowned behaviour
      if (talentItem.actor?.items && talentItem.id) await ActorEngine.updateOwnedItems(talentItem.actor, [{ _id: talentItem.id, 'flags.foundryvtt-swse.talentMeta': meta }], { meta: { guardKey: 'talent-meta-normalize' } });
      else await talentItem.setFlag('foundryvtt-swse', 'talentMeta', meta); // @mutation-exception: unowned talent item
    }
  } catch (e) {
    // Never break creation for metadata
  }
}

export function initializeTalentEffectsHooks() {
  Hooks.on('createItem', async (item, options, userId) => {
    if (game.user.id !== userId) return;
    if (options?.meta?.guardKey === 'character-reset-restore') return; // FC-143: restore re-creates journaled items
    if (item.type !== 'talent') return;

    await _ensureTalentMeta(item);
    await _applyTalentEffects(item);
  });

  Hooks.on('updateItem', async (item, changes, options, userId) => {
    if (game.user.id !== userId) return;
    if (item.type !== 'talent') return;

    // If description changed, refresh tags/actionType metadata.
    if (changes?.system?.description || changes?.system?.details?.description) {
      await _ensureTalentMeta(item);
    }
  });

  Hooks.on('deleteItem', async (item, options, userId) => {
    if (game.user.id !== userId) return;
    if (item.type !== 'talent') return;

    await _removeTalentEffects(item);
  });
}
