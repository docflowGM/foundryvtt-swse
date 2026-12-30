/**
 * Read-only: does a weapon declare a damage type? Mirrors the lookup the attack-to-damage path performs
 * (CombatEngine.resolveAttack, AMEND-43: system.combat.damageType, system.damageType, system.damage.type, system.damageTypes), so the chat card
 * can tell the table when a weapon will resolve as 'normal' and an energy shield will not stop it. It never assigns or guesses a type.
 */
export function declaredWeaponDamageType(weapon) {
  const s = weapon?.system ?? {};
  const v = s.combat?.damageType ?? s.damageType ?? s.damage?.type ?? s.damageTypes;
  const t = Array.isArray(v) ? v.find(Boolean) : v;
  const text = t == null ? '' : String(t).trim();
  return text || null;
}

export const UNTYPED_WEAPON_NOTICE = 'No damage type is declared for this weapon. Against a target with an active personal shield the damage is refused for GM adjudication and nothing is applied; with no active shield it resolves as normal damage. A GM can set the weapon\'s damage type.';
