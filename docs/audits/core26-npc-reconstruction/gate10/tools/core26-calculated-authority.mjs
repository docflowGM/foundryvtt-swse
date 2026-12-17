/** Core 26 calculation-authority transition, deliberately separate from the inventory-only stager.
 * Invoke ONLY after complete canonical V2 ownership has been assembled.
 * No Foundry globals or actor writes outside the supplied object.
 */
const REQUIRED = ['class', 'feat', 'species'];
const asArray = value => Array.isArray(value) ? value : [];
const copy = value => structuredClone(value);
const validReference = value => value && typeof value === 'object' && !Array.isArray(value);

/** Return a new Actor record. A blocked transition never mutates its input. */
export function prepareCalculatedNpc(actor, evidence) {
  if (actor?.type !== 'npc' || !actor._id) throw Error('NPC_ACTOR_REQUIRED');
  if (evidence?.actorId !== actor._id || evidence?.ownershipCertified !== true || evidence?.sourceReconciled !== true) {
    throw Error('CORE26_OWNERSHIP_NOT_CERTIFIED');
  }
  if (evidence?.unresolvedClaims?.length || evidence?.unresolvedChoices?.length || evidence?.unresolvedEquipment?.length) {
    throw Error('CORE26_UNRESOLVED_OWNERSHIP');
  }
  const items = asArray(actor.items);
  for (const type of REQUIRED) if (!items.some(item => item.type === type)) throw Error(`CORE26_MISSING_${type.toUpperCase()}`);
  if (!items.filter(item => item.type === 'class').every(item => Number(item.system?.level) > 0)) throw Error('CORE26_CLASS_LEVEL_INVALID');
  if (items.some(item => item.flags?.['foundryvtt-swse']?.npc?.useFlat === true)) throw Error('CORE26_FLAT_ATTACK_ITEM_REMAINS');
  const prior = actor.system?.npcProfile || {};
  const published = evidence.publishedStatblock;
  if (!validReference(published)) throw Error('CORE26_PUBLISHED_REFERENCE_REQUIRED');
  const result = copy(actor);
  result.system ??= {};
  result.system.npcProfile = {
    ...prior,
    mode: 'play',
    sourceAuthority: 'statblock',
    calculationMode: 'progression',
    // Printed HP is a rolled/assigned starting resource, not a derived stat to regenerate.
    overrides: { ...(prior.overrides || {}), hp: true, bab: false, defenses: false, skills: false, attacks: false },
    core26CalculatedAuthority: {
      schema: 'swse.core26.calculated-authority/1',
      publishedStatblock: copy(published),
      publishedSource: evidence.publishedSource || 'Core Rulebook',
      discrepancyLedger: copy(evidence.discrepancies || []),
      ownershipCertified: true,
      runtimeCertified: false
    }
  };
  result.system.useProgression = false;
  result.flags ??= {};
  result.flags['foundryvtt-swse'] ??= {};
  result.flags['foundryvtt-swse'].npcLevelUp ??= {};
  result.flags['foundryvtt-swse'].npcLevelUp.mode = 'statblock';
  // Do not change HP, abilities, class levels, or owned Items.
  return result;
}
