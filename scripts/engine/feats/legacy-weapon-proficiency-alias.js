/**
 * Phase 5C compatibility: the six pre-cutover implementation-derivative feat records
 * (Weapon Proficiency (Simple Weapons)/(Pistols)/(Rifles)/(Heavy Weapons), Advanced Melee Weapon Proficiency,
 * Heavy Weapon Proficiency) no longer exist as compendium feats. Name-based callers resolve these labels to the
 * canonical Weapon Proficiency feat plus an explicit choice. The authoritative mapping is
 * data/migrations/feat-canonical-aliases.json (verified equal to this table by tools/verify-canonical-production.mjs).
 * Retire when name-based feat lookups are replaced by canonical-id + choice lookups (Phase 5G).
 */
export const CANONICAL_WEAPON_PROFICIENCY_ID = 'ecc2471ac96ec2d4';

export const LEGACY_WEAPON_PROFICIENCY_LABELS = Object.freeze({
  'weapon proficiency (simple weapons)': 'simple',
  'weapon proficiency (pistols)': 'pistols',
  'weapon proficiency (rifles)': 'rifles',
  'weapon proficiency (heavy weapons)': 'heavy-weapons',
  'weapon proficiency (advanced melee weapons)': 'advanced-melee',
  'advanced melee weapon proficiency': 'advanced-melee',
  'heavy weapon proficiency': 'heavy-weapons',
});

export function legacyWeaponProficiencyChoice(name) {
  return LEGACY_WEAPON_PROFICIENCY_LABELS[String(name ?? '').trim().toLowerCase()] ?? null;
}

/** A class starting-feat label that names one weapon group ("Weapon Proficiency (Lightsabers)") -> that group, else null. */
export function startingFeatWeaponGroup(name) {
  const scope = /^weapon proficiency \(([^)]+)\)$/i.exec(String(name ?? '').trim())?.[1]?.toLowerCase();
  return { 'simple weapons': 'simple', pistols: 'pistols', rifles: 'rifles', lightsabers: 'lightsabers' }[scope] ?? null;
}

/** Weapon groups the actor's own feats (and unlock grants) already carry. Progression-side read; combat uses the weapon runtime. */
export function ownedWeaponGroups(actor) {
  const groups = new Set(Array.from(actor?._unlockGrants?.proficiencies?.weapon ?? []));
  for (const item of Array.from(actor?.items ?? [])) {
    if (item?.type !== 'feat') continue;
    const choice = item.flags?.['foundryvtt-swse']?.choices?.weaponProficiency ?? item.system?.selectedChoice;
    const group = (typeof choice === 'string' ? choice : choice?.group || choice?.value)
      || startingFeatWeaponGroup(item.name) || legacyWeaponProficiencyChoice(item.name);
    if (/proficiency/i.test(item.name ?? '') && typeof group === 'string') groups.add(group);
  }
  return groups;
}

/** Item data for the canonical feat carrying the explicit choice, keeping the label as the item name. */
export function applyLegacyWeaponProficiencyChoice(itemData, label, group) {
  const data = foundry.utils.deepClone(itemData);
  data.name = label;
  data.flags = { ...(data.flags ?? {}), 'foundryvtt-swse': { ...(data.flags?.['foundryvtt-swse'] ?? {}), choices: { ...(data.flags?.['foundryvtt-swse']?.choices ?? {}), weaponProficiency: { group } } } };
  return data;
}
