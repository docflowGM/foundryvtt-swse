/**
 * Combat action dispatch classification (sheet side, presentation routing only).
 *
 * WP-25 / FC-005 / FC-033 / FC-136. The sheet runner used to reach an attack roll or a skill roll by GUESSING from a record's wording
 * (the words "attack roll" in a name, a related-skill list, or any item id being treated as a weapon id). That made Brace, Coup de Grace and
 * Maiming Foes open an unarmed attack, Fall Prone / Run open an unrelated skill roll, and every species ability open a weapon attack.
 *
 * This module routes only by EXPLICIT canonical identity carried on the record:
 *   - actor-item   : the record is an actor-owned combat-action item (key `item:<id>`, origin `actor-item`, or resolutionMode `actorItem`);
 *                    it goes to CombatEngine.executeAction (which owns SpeciesActivatedAbilityEngine), never to an attack.
 *   - attack       : the record DECLARES itself an attack (isAttack, domain/category `attack`, or resolutionMode `attack`), or names a weapon
 *                    (weaponId, or an item id that resolves to a weapon/lightsaber item owned by the actor).
 *   - skill        : the record DECLARES resolutionMode `skillAction`.
 *   - unsupported  : anything else. It fails explicitly BEFORE any action economy is spent and substitutes nothing.
 * It decides no game rules and invents no handler; the engines and workflow handlers it routes to are unchanged.
 */

const WEAPON_TYPES = new Set(['weapon', 'lightsaber']);

export function isActorItemCombatAction(actionId, actionData = {}) {
  return String(actionId ?? actionData?.key ?? '').startsWith('item:')
    || String(actionData?.key ?? '').startsWith('item:')
    || actionData?.origin === 'actor-item'
    || actionData?.resolutionMode === 'actorItem';
}

/** A weapon id only when the record names one explicitly; an item id counts only if that owned item really is a weapon. */
export function resolveExplicitWeaponId(actor, actionData = {}) {
  if (actionData?.weaponId) return actionData.weaponId;
  const itemId = actionData?.itemId;
  if (!itemId) return null;
  const item = actor?.items?.get?.(itemId) ?? Array.from(actor?.items ?? []).find((i) => i?.id === itemId || i?._id === itemId) ?? null;
  return item && WEAPON_TYPES.has(item.type) ? itemId : null;
}

export function isExplicitAttackAction(actor, actionData = {}) {
  return actionData?.isAttack === true
    || actionData?.domain === 'attack'
    || String(actionData?.category ?? '').toLowerCase() === 'attack'
    || actionData?.resolutionMode === 'attack'
    || Boolean(resolveExplicitWeaponId(actor, actionData));
}

export function isExplicitSkillAction(actionData = {}) {
  return actionData?.resolutionMode === 'skillAction';
}

/**
 * An owned feat/talent action card that declares no mechanism at all (no resolutionMode, no attack identity, no *TalentAction/*SpiritAction
 * routing flag) was labelled "auto" and then refused on click ("no automated handler"). It is resolved at the table, so the sheet registers it as
 * a manual card: the click spends the card's action type and posts a card that claims no automated effect. Passive/modifier cards need no
 * activation and are left as they were. Declared mechanisms are never touched.
 */
export function isUndeclaredAbilityCard(action = {}) {
  if (action?.origin !== 'ability') return false;
  if (action.manualResolution === true || action.isAttack === true || action.weaponId) return false;
  const raw = action.ruleData && typeof action.ruleData === 'object' ? action.ruleData : {};
  if (raw.resolutionMode || action.resolutionMode === 'manual' || action.resolutionMode === 'reference') return false;
  if (action.resolutionMode && action.resolutionMode !== 'auto') return false;
  if (['passive', 'modifier'].includes(String(action.actionType ?? action.type ?? '').toLowerCase())) return false;
  if (Object.keys(raw).some((k) => /(Talent|Spirit|Suite)Action$/.test(k) && raw[k])) return false;
  return true;
}

export function classifyCombatActionDispatch(actor, actionId, actionData = {}) {
  if (isActorItemCombatAction(actionId, actionData)) return { route: 'actor-item' };
  if (isExplicitAttackAction(actor, actionData)) return { route: 'attack' };
  if (isExplicitSkillAction(actionData)) return { route: 'skill' };
  return { route: 'unsupported' };
}

export function unsupportedCombatActionMessage(actionData = {}, actionId = '') {
  const name = actionData?.name ?? actionId ?? 'This combat action';
  return `${name} has no automated handler in this system. Nothing was rolled and no action was spent.`;
}
