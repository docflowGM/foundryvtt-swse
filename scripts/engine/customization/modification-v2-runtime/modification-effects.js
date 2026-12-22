/**
 * Modification V2 effects -- DERIVED from the verified catalog, never baked into the Item and never trusted from Item flags.
 *
 * An installed instance only names WHICH definition is installed (typedDefinitionId), its state and its basis. The effect operations come
 * from the verified, pinned runtime catalog, and only from definitions whose mechanics are EFFECTS_CERTIFIED. An instance contributes when:
 *   - state === 'installed' (a deactivated or failed upgrade contributes nothing), and
 *   - it is canonical (the definition is runtime-selectable -- none is yet), or it was installed under the GM development policy while the
 *     development setting is on, or under Full Modification Shakedown Mode while that setting is on.
 * Provisional GM-adjudicated installs never automate effects (Q-029). Removing, deactivating or turning the setting off restores the
 * original behavior with no write. With no verified catalog loaded, nothing applies (fail closed).
 */
import { getVerifiedModificationData } from '/systems/foundryvtt-swse/scripts/engine/customization/modification-v2-runtime/modification-data-store.js';
import { DEVELOPMENT_BASIS, isDevelopmentModeEnabled } from '/systems/foundryvtt-swse/scripts/engine/customization/modification-v2-runtime/modification-development-mode.js';
import { SHAKEDOWN_BASIS, isShakedownModeEnabled } from '/systems/foundryvtt-swse/scripts/engine/customization/modification-v2-runtime/modification-shakedown-mode.js';
import { isArmorItemEquipped, isEnergyShieldItem } from '/systems/foundryvtt-swse/scripts/items/armor-data-resolver.js';

const TARGETS = Object.freeze({
  SHOTS_PER_POWER_PACK: 'weapon.reload.shotsPerPowerPack',
  STUN_DT_EQUIPMENT_BONUS: 'armor.protection.stunDamageThresholdEquipmentBonus',
  DAMAGE_TYPE_REDUCTION: 'armor.protection.damageTypeReduction',
  CRITICAL_DAMAGE_ADDITION: 'weapon.critical.critical_damage_addition',
  REROLL_NATURAL_ATTACK_1: 'weapon.capabilities.rerollNaturalAttack1',
});

/**
 * The exact operation shapes the consumers below execute. The consumers and the reported implementation status both read this table, so a
 * modification is never called working for an operation nothing applies.
 */
const PHYSICAL_DAMAGE_TYPES = Object.freeze(['bludgeoning', 'piercing', 'slashing']); // the subtypes an attack records (D-016)
const EXECUTED = Object.freeze({
  [TARGETS.SHOTS_PER_POWER_PACK]: (op) => op.operation === 'multiply' && Number.isFinite(op.value) && op.value > 0,
  [TARGETS.STUN_DT_EQUIPMENT_BONUS]: (op) => op.operation === 'add' && op.bonusType === 'equipment' && Number.isFinite(op.value),
  [TARGETS.DAMAGE_TYPE_REDUCTION]: (op) => op.operation === 'grant' && PHYSICAL_DAMAGE_TYPES.includes(String(op.value?.damageType ?? '').toLowerCase()) && Number(op.value?.dr) > 0,
  [TARGETS.CRITICAL_DAMAGE_ADDITION]: (op) => op.operation === 'critical-post-multiplier-addition' && op.value?.dieType === 'current_weapon_damage_die' && Number.isInteger(Number(op.value?.diceCount)) && Number(op.value.diceCount) > 0,
  [TARGETS.REROLL_NATURAL_ATTACK_1]: (op) => op.operation === 'action-grant' && op.value?.trigger === 'attack_die_natural_1' && op.value?.mustKeep === 'second_roll' && Number(op.value?.oncePerEncounter) === 1,
});
export const isExecutedOperation = (op) => EXECUTED[op?.target]?.(op) === true;

/**
 * What a definition's published effect does in play today, from its certified operations and the consumers above.
 * @returns {{status:'working'|'partial'|'not-implemented', executed:string[], missing:string[], reason:string}}
 */
export function implementationStatus(parent, typed) {
  const ops = (typed?.effects?.operations ?? []).filter(Boolean);
  const certified = parent?.provenance?.mechanicalCertification === 'EFFECTS_CERTIFIED';
  const executed = certified ? ops.filter(isExecutedOperation).map((op) => op.target) : [];
  const missing = ops.filter((op) => !certified || !isExecutedOperation(op)).map((op) => op.target);
  if (!ops.length || !certified) return { status: 'not-implemented', executed, missing, reason: 'The rules text of this effect has not been certified, so there is no effect to run.' };
  if (!executed.length) return { status: 'not-implemented', executed, missing, reason: 'The effect is certified, but installing it here does not apply it yet.' };
  if (missing.length) return { status: 'partial', executed, missing, reason: 'Some parts of the effect apply; the others are not automated yet.' };
  return { status: 'working', executed, missing, reason: 'Every part of the effect applies in play.' };
}

/** Certified operations of the active instances on an Item, optionally for one target. */
export function activeEffectOperations(item, target = null, { data = getVerifiedModificationData(), developmentMode = isDevelopmentModeEnabled(), shakedownMode = isShakedownModeEnabled() } = {}) {
  const list = item?.flags?.['foundryvtt-swse']?.customization?.installedUpgrades;
  if (!Array.isArray(list) || !data?.ok) return [];
  const ops = [];
  for (const inst of list) {
    if (!inst || inst.state !== 'installed' || typeof inst.typedDefinitionId !== 'string') continue;
    const found = data.catalog.getTyped(inst.typedDefinitionId);
    if (!found || found.domain !== item.type || found.parent?.provenance?.mechanicalCertification !== 'EFFECTS_CERTIFIED') continue;
    const canonical = found.typed.runtimeSelectable === true && inst.provisional !== true;
    const development = inst.basis === DEVELOPMENT_BASIS && developmentMode === true;
    const shakedown = inst.basis === SHAKEDOWN_BASIS && shakedownMode === true;
    if (!canonical && !development && !shakedown) continue;
    for (const op of found.typed.effects?.operations ?? []) if (op && (!target || op.target === target)) ops.push({ ...op, instanceId: inst.instanceId, typedDefinitionId: inst.typedDefinitionId });
  }
  return ops;
}

/** Effective tracked shot capacity: the base pool multiplied by certified "shots per power pack" multipliers. */
export function effectiveShotCapacity(item, base, options = {}) {
  const n = Number(base);
  if (!Number.isFinite(n) || n <= 0) return Number.isFinite(n) ? n : 0;
  let factor = 1;
  for (const op of activeEffectOperations(item, TARGETS.SHOTS_PER_POWER_PACK, options)) {
    if (isExecutedOperation(op)) factor *= op.value;
  }
  return Math.floor(n * factor);
}

/**
 * Equipment bonus to the wearer's damage threshold against stun damage from the WORN armor's certified operations (Mesh Underlay).
 * Only equipped armor counts (an energy shield is not worn armor). Equipment bonuses do not stack with each other: the highest applies.
 * @returns {{value:number, source:string|null}}
 */
export function wornArmorStunThresholdBonus(actor, options = {}) {
  let value = 0; let source = null;
  for (const item of Array.from(actor?.items ?? [])) {
    if (item?.type !== 'armor' || !isArmorItemEquipped(item) || isEnergyShieldItem(item)) continue;
    for (const op of activeEffectOperations(item, TARGETS.STUN_DT_EQUIPMENT_BONUS, options)) {
      if (!isExecutedOperation(op) || op.value <= value) continue;
      value = op.value; source = item.name ?? null;
    }
  }
  return { value, source };
}

/**
 * Damage reduction the WORN armor grants against one named damage type (Armor Reinforcement: DR 2 against piercing), from certified
 * "grant" operations. Highest per type. DamageReductionResolver matches these against the subtype the attack actually dealt and lets them
 * compete with every other applicable DR, highest only (D-016; Core Rulebook p.158).
 * @returns {Array<{damageType:string, amount:number, source:string|null}>}
 */
export function wornArmorDamageTypeReductions(actor, options = {}) {
  const best = new Map();
  for (const item of Array.from(actor?.items ?? [])) {
    if (item?.type !== 'armor' || !isArmorItemEquipped(item) || isEnergyShieldItem(item)) continue;
    for (const op of activeEffectOperations(item, TARGETS.DAMAGE_TYPE_REDUCTION, options)) {
      const type = typeof op.value?.damageType === 'string' ? op.value.damageType.toLowerCase() : null;
      const amount = Number(op.value?.dr);
      if (op.operation !== 'grant' || !type || !Number.isFinite(amount) || amount <= 0) continue;
      if (amount > (best.get(type)?.amount ?? 0)) best.set(type, { damageType: type, amount, source: item.name ?? null });
    }
  }
  return [...best.values()];
}

/**
 * Dice a certified weapon modification adds AFTER the critical multiplier (Durasteel Bonding, KotOR p.75: one die of the current weapon
 * damage die). "Current weapon damage die" is read from the formula actually rolled for this attack (die-size steps applied); when that
 * formula has no die or mixes die sizes there is no single current die, so nothing is added and the reason is returned.
 * @returns {{terms:string[], unresolved:Array<{instanceId:string, reason:string}>}}
 */
export function criticalPostMultiplierDice(weapon, rolledFormula, options = {}) {
  const terms = []; const unresolved = [];
  for (const op of activeEffectOperations(weapon, TARGETS.CRITICAL_DAMAGE_ADDITION, options)) {
    const count = Number(op.value?.diceCount);
    if (!isExecutedOperation(op)) continue;
    const sizes = [...new Set([...String(rolledFormula ?? '').matchAll(/\d*d(\d+)/gi)].map((m) => Number(m[1])))];
    if (sizes.length === 1) terms.push(`${count}d${sizes[0]}`);
    else unresolved.push({ instanceId: op.instanceId, reason: sizes.length ? 'mixed weapon damage dice' : 'no weapon damage die' });
  }
  return { terms, unresolved };
}

/**
 * Attack rerolls a certified weapon modification grants for this attack roll (Enhanced Energy Projector, KotOR p.75: once per encounter,
 * reroll an attack whose die shows a natural 1 and keep the second result). Shaped as MetaResourceFeatResolver attack-reroll rules; the
 * once-per-encounter limit is spent through EncounterUseTracker when the reroll is made. Returns [] unless the die shows a natural 1.
 */
export function modificationAttackRerollRules(weapon, naturalD20, options = {}) {
  if (Number(naturalD20) !== 1 || !weapon) return [];
  const data = options.data ?? getVerifiedModificationData();
  const rules = [];
  for (const op of activeEffectOperations(weapon, TARGETS.REROLL_NATURAL_ATTACK_1, options)) {
    if (!isExecutedOperation(op)) continue;
    const name = data?.catalog?.getTyped?.(op.typedDefinitionId)?.parent?.name ?? 'Weapon modification';
    rules.push({
      id: `mod-${op.instanceId}`, sourceId: weapon.id ?? '', sourceName: name, label: name, cost: 'none', outcome: 'keepSecond',
      description: `${name}: reroll an attack roll whose die shows a natural 1; the second result must be kept. Once per encounter.`,
      rule: { type: 'ATTACK_REROLL', trigger: 'natural1', oncePer: 'encounter', source: 'modification-v2' },
    });
  }
  return rules;
}

/**
 * What is installed on a weapon and what it changes, for display. Statistics listed under `changes` come from the consumers above, so a modified
 * value is shown only when play uses it. The weapon's own (base) fields are never touched.
 * @returns {{entries:Array<{name:string, effect:string, applied:boolean, status:string}>, changes:Array<{label:string, base:number, modified:number, sources:string[]}>}}
 */
export function describeInstalledChanges(item, options = {}) {
  const flags = item?.flags?.['foundryvtt-swse'] ?? {};
  const data = options.data ?? getVerifiedModificationData();
  const ops = activeEffectOperations(item, null, options);
  const entries = [];
  for (const inst of Array.isArray(flags.customization?.installedUpgrades) ? flags.customization.installedUpgrades : []) {
    if (!inst) continue;
    const found = typeof inst.typedDefinitionId === 'string' ? data?.catalog?.getTyped?.(inst.typedDefinitionId) : null;
    const mine = ops.filter((op) => op.instanceId === inst.instanceId);
    const run = mine.filter(isExecutedOperation).length;
    const status = inst.state && inst.state !== 'installed' ? 'Inactive' : run && run === mine.length ? 'Applied in play' : run ? 'Partly applied' : 'Not applied automatically';
    entries.push({ name: found?.parent?.name ?? inst.name ?? inst.upgradeKey ?? 'Unknown modification', effect: found?.parent?.display?.summary ?? '', applied: run > 0, status });
  }
  for (const trait of Array.isArray(flags.techSpecialist?.traits) ? flags.techSpecialist.traits : []) {
    if (!trait) continue;
    const baked = ['weaponAttack', 'weaponDamage', 'upgradeSlot'].includes(trait.update?.kind);
    entries.push({ name: trait.name ?? 'Tech Specialist modification', effect: trait.benefit ?? '', applied: baked, status: baked ? 'Included in the base values' : 'Not applied automatically' });
  }
  const changes = [];
  const base = Number(item?.system?.ammunition?.max);
  if (Number.isFinite(base) && base > 0) {
    const modified = effectiveShotCapacity(item, base, options);
    if (modified !== base) changes.push({ label: 'Shots', base, modified, sources: ops.filter((op) => op.target === TARGETS.SHOTS_PER_POWER_PACK && isExecutedOperation(op)).map((op) => data?.catalog?.getTyped?.(op.typedDefinitionId)?.parent?.name).filter(Boolean) });
  }
  return { entries, changes };
}

export { TARGETS as EFFECT_TARGETS };
export default { activeEffectOperations, effectiveShotCapacity, wornArmorStunThresholdBonus, wornArmorDamageTypeReductions, criticalPostMultiplierDice, modificationAttackRerollRules, isExecutedOperation, implementationStatus, EFFECT_TARGETS: TARGETS };
