/**
 * Personal energy shield projection (FC-083, P5C-RATCHET-AMEND-28).
 *
 * The shield ITEM owns its maximum SR, class, charges, activation state and current SR. The actor has no independently editable SR for a
 * personal shield: `system.derived.shield` is a READ-ONLY projection built here from item data by DerivedCalculator. This module is pure
 * (no writes, no engine imports); every mutation of item or actor data goes through ActorEngine elsewhere.
 *
 * Owner rulings implemented here: SH-5 (once-per-encounter marker semantics, no fixed duration), SH-6 (several SR sources are flagged for GM
 * adjudication; never highest-only, never a sum, never a silent SR 0), SH-7 (an unresolved interrupted shield operation blocks the projection).
 * Not implemented (DEFERRED_RULES_REVIEW): stacking rules, recharge and charge restoration, equipment bonus, Shield Expert, Field Detection.
 */
import { isEnergyShieldItem, isArmorItemEquipped, resolveArmorData } from "/systems/foundryvtt-swse/scripts/items/armor-data-resolver.js";

export const SHIELD_FLAG_NS = 'foundryvtt-swse';
/** Item flag: { encounterKey, activatedAt }. Written in the same item update as the activation. */
export const SHIELD_ACTIVATION_FLAG = 'shieldActivation';
/** Actor flag: evidence of an in-flight HP + item-SR operation. Cleared only when both writes are confirmed or a GM reconciles it. */
export const SHIELD_OPERATION_FLAG = 'shieldOperation';
export const PERSONAL_SHIELD_KIND = 'personal-item';
export const NARRATIVE_ENCOUNTER_KEY = 'narrative';

/** Published SR classes (KOTOR Campaign Guide, Energy Shields): 5-10 light, 15-20 medium, 25+ heavy. Anything else is NOT established. */
export function publishedShieldClassForRating(rating) {
  const sr = Number(rating);
  if (!Number.isFinite(sr)) return '';
  if (sr === 5 || sr === 10) return 'light';
  if (sr === 15 || sr === 20) return 'medium';
  if (sr >= 25) return 'heavy';
  return '';
}

/** The encounter an activation belongs to: a started Foundry combat, otherwise the single open GM-defined narrative encounter. */
export function currentEncounterKey(gameRef = globalThis.game) {
  const combat = gameRef?.combat;
  return combat?.started && combat?.id ? `combat:${combat.id}` : NARRATIVE_ENCOUNTER_KEY;
}

/**
 * Is an activation marker's encounter still open? A combat encounter is open while that combat document exists. The narrative encounter
 * is open until a GM ends it (InventoryEngine.endEncounter); starting initiative inside it does not close it or grant another activation.
 */
export function isEncounterMarkerOpen(marker, gameRef = globalThis.game) {
  const key = marker?.encounterKey;
  if (!key) return false;
  if (key === NARRATIVE_ENCOUNTER_KEY) return true;
  if (key.startsWith('combat:')) {
    const id = key.slice('combat:'.length);
    const combats = gameRef?.combats;
    if (combats?.get) return !!combats.get(id);
    return gameRef?.combat?.id === id;
  }
  return true;
}

export function getShieldActivationMarker(item) {
  return item?.flags?.[SHIELD_FLAG_NS]?.[SHIELD_ACTIVATION_FLAG] ?? null;
}

/** Single "active" predicate: energy shield, worn, activated, and (when it carries an encounter marker) that encounter still open. */
export function isPersonalShieldActive(item, gameRef = globalThis.game) {
  if (!item || item.type !== 'armor' || !isEnergyShieldItem(item)) return false;
  if (!isArmorItemEquipped(item)) return false;
  if (!resolveArmorData(item).activated) return false;
  const marker = getShieldActivationMarker(item);
  return marker ? isEncounterMarkerOpen(marker, gameRef) : true;
}

export function getUnresolvedShieldOperation(actor) {
  const op = actor?.flags?.[SHIELD_FLAG_NS]?.[SHIELD_OPERATION_FLAG] ?? null;
  return op && op.state !== 'settled' ? op : null;
}

/** Stored (non item) SR on the actor: the droid shield generator resource, or legacy actor SR fields. */
export function hasActorLevelShieldSource(actor) {
  const shields = actor?.system?.shields || {};
  return (Number(shields.value ?? 0) || 0) > 0 || (Number(shields.max ?? shields.rating ?? 0) || 0) > 0
    || (Number(actor?.system?.shieldRating ?? 0) || 0) > 0 || (Number(actor?.system?.currentSR ?? 0) || 0) > 0;
}

const adjudicationShield = (reason, sources, extra = {}) => ({
  current: 0,
  max: 0,
  source: '',
  stored: false,
  adjudication: { required: true, reason, sources, ...extra }
});

/**
 * @returns {{ status: 'none'|'single'|'conflict', shield?: object }}
 *  - none: no active personal shield item and no unresolved operation: the caller's existing actor-level projection runs unchanged.
 *  - single: one worn, active, charged-or-not shield with SR > 0 and no other SR source: `shield` is the derived.shield projection.
 *  - conflict: several SR sources (stacking is unresolved, SHIELD-RQ-003) or an unresolved interrupted shield operation: `shield` carries
 *    `adjudication.required` and zero current SR. The mitigation layer must STOP automatic application for it (it never treats it as "no shield").
 */
export function projectPersonalShield(actor, gameRef = globalThis.game) {
  if (!actor || actor.type === 'vehicle') return { status: 'none' };
  const items = Array.from(actor.items ?? []);
  const active = items.filter((item) => isPersonalShieldActive(item, gameRef) && (resolveArmorData(item).shieldRating > 0));
  const actorLevel = hasActorLevelShieldSource(actor);
  const sources = [
    ...active.map((item) => ({ kind: PERSONAL_SHIELD_KIND, itemId: item.id ?? item._id, name: item.name, max: resolveArmorData(item).shieldRating })),
    ...(actorLevel ? [{ kind: 'actor-level', name: 'Actor shield resource' }] : [])
  ];

  const op = getUnresolvedShieldOperation(actor);
  if (op && (active.length || actorLevel)) return { status: 'conflict', shield: adjudicationShield('unresolved-shield-operation', sources, { operationId: op.id ?? null }) };

  if (!active.length) return { status: 'none' };
  if (sources.length > 1) return { status: 'conflict', shield: adjudicationShield('multiple-sr-sources', sources) };

  const item = active[0];
  const data = resolveArmorData(item);
  const max = data.shieldRating;
  const current = Math.max(0, Math.min(max, data.currentSR));
  return {
    status: 'single',
    shield: {
      current,
      max,
      source: item.name || 'Energy Shield',
      kind: PERSONAL_SHIELD_KIND,
      itemId: item.id ?? item._id ?? null,
      // The item (not actor system.shields) is the stored authority: this keeps the actor-level SR write-back from firing for it.
      stored: false,
      qualifying: ['energy', 'sonic']
    }
  };
}

export default { projectPersonalShield, isPersonalShieldActive, publishedShieldClassForRating, currentEncounterKey, isEncounterMarkerOpen };
