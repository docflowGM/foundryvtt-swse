/**
 * MetaResourceFeatResolver
 *
 * Small feat-rule bridge for resources that already have canonical engines
 * elsewhere: Force Points, Destiny Points, and Second Wind. This module does
 * not spend resources or create new resource systems. It reads explicit feat
 * metadata first, then falls back to narrow feat-name checks for older pack
 * rows that have not been normalized yet.
 */

import { distinctFeatInstances } from "/systems/foundryvtt-swse/scripts/utils/canonical-ability-identity.js";
import { EncounterUseTracker } from "/systems/foundryvtt-swse/scripts/engine/feats/encounter-use-tracker.js";
import { modificationAttackRerollRules } from "/systems/foundryvtt-swse/scripts/engine/customization/modification-v2-runtime/modification-effects.js";
import { isForcePowerItem } from "/systems/foundryvtt-swse/scripts/utils/item-classification.js";
import { AttackOutcomeResolver } from "/systems/foundryvtt-swse/scripts/engine/combat/attack-outcome-resolver.js";
import { AttackRollDiagnostics } from "/systems/foundryvtt-swse/scripts/engine/combat/attack-roll-diagnostics.js";
import { getAttackEntry, getActiveRevision, appendRevision } from "/systems/foundryvtt-swse/scripts/engine/combat/full-attack-message-state.js";
import { readAttackProvenance, verifyAttackProvenance, resolveAttackWeapon } from "/systems/foundryvtt-swse/scripts/engine/attack-provenance/attack-provenance.js";
import { renderFullAttackCardContent } from "/systems/foundryvtt-swse/scripts/engine/combat/full-attack-card-renderer.js";
function normalizeName(value) {
  return String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

// Talents may carry the same abilityMeta.resourceRules carrier as feats (e.g. Tested in Battle, Second Wind condition recovery).
function getActorTalentItems(actor) {
  if (!actor?.items) return [];
  const items = Array.from(actor.items).filter(item => item?.type === 'talent');
  return items.filter(item => item?.system?.disabled !== true);
}

function getActorFeatItems(actor) {
  if (!actor?.items) return [];
  const items = typeof actor.items.filter === 'function'
    ? actor.items.filter(item => item?.type === 'feat')
    : Array.from(actor.items).filter(item => item?.type === 'feat');
  return items.filter(item => item?.system?.disabled !== true);
}



/** A recorded attack total is trusted only when it is an actual finite number; null, '' and strings are NOT coerced to 0 or a number. */
function recordedTotalOrNaN(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : NaN;
}

function actorForcePoints(actor) {
  return Number(actor?.system?.forcePoints?.value ?? actor?.system?.forcePoints ?? 0) || 0;
}

function buildRollJson(roll) {
  try { return typeof roll?.toJSON === 'function' ? roll.toJSON() : null; }
  catch (_err) { return null; }
}

function normalizeToken(value) {
  return String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function getWeaponText(weapon = null) {
  const system = weapon?.system ?? {};
  const fields = [
    weapon?.name,
    system.weaponType,
    system.weaponGroup,
    system.group,
    system.category,
    system.subtype,
    system.type,
    system.damageType,
    system.damage?.type,
    system.traits,
    system.properties
  ];
  const flat = [];
  for (const field of fields) {
    if (Array.isArray(field)) flat.push(...field);
    else if (field && typeof field === 'object') flat.push(...Object.values(field));
    else if (field !== undefined && field !== null) flat.push(field);
  }
  return flat.map(normalizeToken).filter(Boolean).join(' ');
}

function getAttackType(weapon = null, context = {}) {
  const explicit = normalizeToken(context.attackType ?? context.rangeType ?? context.weaponType ?? '');
  if (explicit.includes('ranged')) return 'ranged';
  if (explicit.includes('melee')) return 'melee';
  const text = getWeaponText(weapon);
  if (text.includes('ranged') || text.includes('pistol') || text.includes('rifle') || text.includes('blaster') || text.includes('bowcaster') || text.includes('grenade')) return 'ranged';
  if (text.includes('melee') || text.includes('lightsaber') || text.includes('unarmed') || text.includes('blade')) return 'melee';
  return 'unknown';
}

function textIncludesAny(text, values = []) {
  const wanted = (Array.isArray(values) ? values : [values]).map(normalizeToken).filter(Boolean);
  if (!wanted.length) return false;
  return wanted.some(value => text.includes(value));
}

// A weapon mounted on a vehicle (vehicleMount, set by the vehicle weapon import/installation authorities), owned by a vehicle actor, or
// described as a vehicle weapon is a Vehicle Weapon.
function isVehicleWeapon(weapon = null, text = '') {
  if (weapon?.system?.vehicleMount && typeof weapon.system.vehicleMount === 'object') return true;
  if (weapon?.parent?.type === 'vehicle' || weapon?.actor?.type === 'vehicle') return true;
  return String(text ?? '').includes('vehicle');
}

function attackRerollRuleMatches(rule = {}, weapon = null, context = {}) {
  if (rule.requiresAttackType && getAttackType(weapon, context) !== String(rule.requiresAttackType).toLowerCase()) return false;
  const text = getWeaponText(weapon);
  if (rule.requiresVehicleWeapon && !isVehicleWeapon(weapon, text)) return false;
  if (rule.requiresWeaponText && !textIncludesAny(text, rule.requiresWeaponText)) return false;
  if (rule.requiresDamageType && !textIncludesAny(text, rule.requiresDamageType)) return false;
  if (rule.excludesDamageType && textIncludesAny(text, rule.excludesDamageType)) return false;
  return true;
}

function getForcePowerItems(actor) {
  try {
    return Array.from(actor?.items ?? []).filter(item => isForcePowerItem(item));
  } catch (_err) {
    return [];
  }
}

// One contribution per feat identity for the non-repeatable resource families below (Force Boon, Toughness). A feat that cannot legally
// be acquired twice (progression blocks the second selection as "Already owned") must not double its benefit when a duplicate record
// reaches the resolver (owner ruling, Phase 5C review 3). Identity = canonical feat identityKey (canonical-ability-identity.js), so
// same-name feats from different publications stay distinct. Repeatable resource feats (Extra Second Wind) are NOT routed through this.
function getDistinctFeatItems(actor) {
  return distinctFeatInstances(getActorFeatItems(actor));
}

function getResourceRules(item, key) {
  const resourceRules = item?.system?.abilityMeta?.resourceRules;
  if (!resourceRules || typeof resourceRules !== 'object') return [];
  const rules = resourceRules[key];
  return Array.isArray(rules) ? rules : [];
}

export class MetaResourceFeatResolver {
  static getFeatItems(actor) {
    return getActorFeatItems(actor);
  }

  static hasFeat(actor, featName) {
    const target = normalizeName(featName);
    return getActorFeatItems(actor).some(item => normalizeName(item?.name) === target);
  }

  static countFeat(actor, featName) {
    const target = normalizeName(featName);
    return getActorFeatItems(actor).filter(item => normalizeName(item?.name) === target).length;
  }

  static getForcePointMaxBonus(actor) {
    let total = 0;
    for (const item of getDistinctFeatItems(actor)) {
      const rules = getResourceRules(item, 'forcePoints');
      for (const rule of rules) {
        if (rule?.type !== 'MAX_BONUS') continue;
        const value = Number(rule.value ?? 0);
        if (Number.isFinite(value)) total += value;
      }
    }

    // Compatibility fallback for unnormalized actors/packs.
    if (!total && this.hasFeat(actor, 'Force Boon')) total += 3;
    return total;
  }

  static getForcePointDieSize(actor) {
    let dieSize = 6;
    for (const item of getActorFeatItems(actor)) {
      const rules = getResourceRules(item, 'forcePoints');
      for (const rule of rules) {
        if (rule?.type !== 'DIE_SIZE') continue;
        const value = Number(rule.value ?? rule.dieSize ?? 0);
        if (Number.isFinite(value)) dieSize = Math.max(dieSize, value);
      }
    }

    if (this.hasFeat(actor, 'Strong in the Force')) dieSize = Math.max(dieSize, 8);
    return dieSize;
  }

  static getHitPointMaxBonus(actor) {
    let total = 0;
    const level = Math.max(1, Number(actor?.system?.level ?? actor?.system?.details?.level ?? actor?.system?.progression?.level ?? 1) || 1);

    for (const item of getDistinctFeatItems(actor)) {
      const rules = getResourceRules(item, 'hitPoints');
      for (const rule of rules) {
        const value = Number(rule.value ?? 0);
        if (!Number.isFinite(value) || value === 0) continue;
        switch (rule?.type) {
          case 'MAX_BONUS_PER_LEVEL':
            total += value * level;
            break;
          case 'MAX_BONUS':
            total += value;
            break;
          default:
            break;
        }
      }
    }

    // Compatibility fallback for older embedded actors that still have the feat
    // but not the normalized resourceRules payload.
    const hasNormalizedToughness = getActorFeatItems(actor).some(item => {
      if (normalizeName(item?.name) !== 'toughness') return false;
      return getResourceRules(item, 'hitPoints').length > 0;
    });
    if (!hasNormalizedToughness && this.hasFeat(actor, 'Toughness')) total += level;

    return total;
  }

  static getDamageThresholdRules(actor) {
    const rules = {
      flatBonus: 0,
      useWillAsBase: false,
      useBestFortitudeOrWill: false,
      displayNotes: []
    };

    for (const item of getActorFeatItems(actor)) {
      const itemRules = getResourceRules(item, 'damageThreshold');
      for (const rule of itemRules) {
        switch (rule?.type) {
          case 'FLAT_BONUS': {
            const value = Number(rule.value ?? 0);
            if (Number.isFinite(value)) rules.flatBonus += value;
            break;
          }
          case 'USE_WILL_AS_BASE':
            rules.useWillAsBase = true;
            rules.useBestFortitudeOrWill = rule.useBest !== false;
            break;
          case 'DISPLAY_NOTE':
            if (rule.note) rules.displayNotes.push({ sourceName: item.name, note: rule.note });
            break;
          default:
            break;
        }
      }
    }

    // Compatibility fallback for older embedded actors/packs. Improved Damage
    // Threshold is intentionally not name-fallbacked here because older actor
    // items often already expose it as a defense.damageThreshold modifier.
    if (!rules.useWillAsBase && this.hasFeat(actor, 'Fight Through Pain')) {
      rules.useWillAsBase = true;
      rules.useBestFortitudeOrWill = true;
    }

    return rules;
  }

  static getSecondWindRules(actor) {
    const rules = {
      extraUseMultiplier: 0,
      allowAboveHalfHp: false,
      ignoreEncounterCap: false,
      freeAction: false,
      conditionRecoverySteps: 0,
      regainForcePowerOnUse: false,
      grantMoveActionOnUse: false,
      grantMovementOnUse: false,
      extraHealing: 0,
      halfHealingForMovement: false,
      delayedHealing: null,
      displayNotes: []
    };

    for (const item of [...getActorFeatItems(actor), ...getActorTalentItems(actor)]) {
      const itemRules = getResourceRules(item, 'secondWind');
      for (const rule of itemRules) {
        switch (rule?.type) {
          case 'EXTRA_DAILY_USE_MULTIPLIER':
            rules.extraUseMultiplier += Number(rule.value ?? 1) || 1;
            break;
          case 'ALLOW_ABOVE_HALF_HP':
            rules.allowAboveHalfHp = true;
            break;
          case 'IGNORE_ENCOUNTER_CAP':
            rules.ignoreEncounterCap = true;
            break;
          case 'ACTION_COST':
            if (rule.action === 'free') rules.freeAction = true;
            break;
          case 'CONDITION_RECOVERY_ON_USE':
            rules.conditionRecoverySteps += Number(rule.steps ?? 1) || 1;
            break;
          case 'REGAIN_FORCE_POWER_ON_USE':
            rules.regainForcePowerOnUse = true;
            break;
          case 'GRANT_MOVE_ACTION_ON_USE':
            rules.grantMoveActionOnUse = true;
            break;
          case 'GRANT_MOVEMENT_ON_USE':
            rules.grantMovementOnUse = true;
            break;
          case 'EXTRA_HEALING': {
            const value = Number(rule.value ?? 0);
            if (Number.isFinite(value)) rules.extraHealing += value;
            break;
          }
          case 'EXTRA_HEALING_CON_MOD_MULTIPLIER': {
            const multiplier = Number(rule.multiplier ?? 1) || 1;
            const minimum = Number(rule.minimum ?? 0) || 0;
            const conMod = Number(actor?.system?.derived?.attributes?.con?.mod ?? actor?.system?.abilities?.con?.mod ?? actor?.system?.attributes?.con?.mod ?? 0) || 0;
            rules.extraHealing += Math.max(minimum, conMod * multiplier);
            break;
          }
          case 'HALF_HEALING_FOR_MOVEMENT':
            rules.halfHealingForMovement = true;
            rules.grantMovementOnUse = true;
            break;
          case 'DELAYED_HEALING_ON_USE':
            rules.delayedHealing = {
              amountPerTurn: Number(rule.amountPerTurn ?? 5) || 5,
              limit: rule.limit ?? 'fullHpOrEncounterEnd',
              oncePer: rule.oncePer ?? 'day',
              source: rule.source ?? 'Regenerative Healing'
            };
            break;
          case 'DISPLAY_NOTE':
            if (rule.note) rules.displayNotes.push({ sourceName: item.name, note: rule.note });
            break;
          default:
            break;
        }
      }
    }

    // Compatibility fallbacks for unnormalized actors/packs (only for feats not yet normalized with resourceRules)
    if (this.hasFeat(actor, 'Vitality Surge')) rules.allowAboveHalfHp = true;
    if (this.hasFeat(actor, 'Fast Surge')) rules.freeAction = true;

    return rules;
  }

  /**
   * Read damage-based feat rules (e.g., condition track modifications on damage threshold)
   * @param {Actor} actor - Target actor
   * @returns {Object} Rules object with damage-based feat behaviors
   */
  static getDamageRules(actor) {
    const rules = {
      preventFirstThresholdExceedance: false,
      capIonDamageCtToOneStep: false
    };

    for (const item of getActorFeatItems(actor)) {
      const itemRules = getResourceRules(item, 'damage');
      for (const rule of itemRules) {
        switch (rule?.type) {
          case 'PREVENT_FIRST_THRESHOLD_EXCEEDANCE_PER_ENCOUNTER':
            rules.preventFirstThresholdExceedance = true;
            break;
          case 'CAP_ION_DAMAGE_CT_TO_1_STEP':
            rules.capIonDamageCtToOneStep = true;
            break;
          default:
            break;
        }
      }
    }

    return rules;
  }

  /**
   * Read condition track interaction feat rules
   * @param {Actor} actor - Target actor
   * @returns {Object} Rules object with condition track interaction behaviors
   */
  static getConditionTrackRules(actor) {
    const rules = {
      moveTargetCtOnCoupDeGrace: false,
      spendCtToReduceDamage: false,
      damageReductionAmount: 10,
      swiftActionConditionRecovery: false,
      swiftActionCost: 2
    };

    for (const item of getActorFeatItems(actor)) {
      const itemRules = getResourceRules(item, 'conditionTrack');
      for (const rule of itemRules) {
        switch (rule?.type) {
          case 'MOVE_TARGET_CT_ON_COUP_DE_GRACE':
            rules.moveTargetCtOnCoupDeGrace = true;
            break;
          case 'SPEND_CT_TO_REDUCE_DAMAGE':
            rules.spendCtToReduceDamage = true;
            rules.damageReductionAmount = Number(rule.damageReduction ?? 10);
            break;
          case 'SWIFT_ACTION_CONDITION_RECOVERY':
            rules.swiftActionConditionRecovery = true;
            rules.swiftActionCost = Number(rule.swiftActionCost ?? 2);
            break;
          default:
            break;
        }
      }
    }

    return rules;
  }

  static getAttackRerollRules(actor, weapon = null, { naturalD20 = null } = {}) {
    const rules = [];
    for (const item of getActorFeatItems(actor)) {
      const itemRules = item?.system?.abilityMeta?.attackRerolls;
      if (!Array.isArray(itemRules)) continue;
      for (const rule of itemRules) {
        if (rule?.type && String(rule.type).toUpperCase() !== 'ATTACK_REROLL') continue;
        rules.push({
          id: rule.id ?? `${item.id}-attack-reroll`,
          sourceId: item.id,
          sourceName: item.name,
          label: rule.label ?? item.name,
          // No printed cost is never an invented Force Point cost: a declaration pays a Force Point only when it says so (Instinctive Attack).
          cost: rule.cost ?? 'none',
          outcome: this.normalizeRerollOutcome(rule.outcome),
          description: rule.description ?? item.system?.description?.value ?? '',
          rule
        });
      }
    }
    if (!rules.length && this.hasFeat(actor, 'Instinctive Attack')) {
      const item = getActorFeatItems(actor).find(feat => normalizeName(feat?.name) === 'instinctive attack');
      rules.push({
        id: `${item?.id ?? 'instinctive-attack'}-attack-reroll`,
        sourceId: item?.id ?? '',
        sourceName: 'Instinctive Attack',
        label: 'Instinctive Attack',
        cost: 'forcePoint',
        outcome: 'keepBetter',
        description: 'Spend a Force Point to reroll an attack and take the better result.'
      });
    }
    // Modification V2: rerolls granted by the attacking weapon's certified modifications (e.g. Enhanced Energy Projector on a natural 1)
    rules.push(...modificationAttackRerollRules(weapon, naturalD20));
    return rules;
  }

  /** Execution-time check: is this rule still offered, and is its once-per limit unspent? Spends the limit when it is. */
  static async claimAttackReroll(actor, weapon, { ruleId, sourceId, oncePer, naturalD20 } = {}) {
    const stillEligible = this.getAttackRerollRules(actor, weapon, { naturalD20 }).some((rule) => this.attackRerollRuleIdentityMatches(rule, { ruleId, sourceId }));
    if (!stillEligible) return { ok: false, reason: 'no-longer-available' };
    if (oncePer && (await EncounterUseTracker.checkAndMarkUsed(actor, `reroll-attack-${ruleId}`, { oncePer }))?.allowed !== true) return { ok: false, reason: 'used-this-encounter' };
    return { ok: true };
  }

  /** The actor's real reroll rule for a button (rule data comes from the actor, the dataset only SELECTS which rule). */
  static findAttackRerollRule(actor, weapon, dataset = {}) {
    const ruleId = String(dataset.ruleId ?? '');
    const naturalD20 = Number(dataset.originalNaturalD20);
    return this.getAttackRerollRules(actor, weapon, { naturalD20: Number.isFinite(naturalD20) ? naturalD20 : null })
      .find((rule) => this.attackRerollRuleIdentityMatches(rule, { ruleId, sourceId: dataset.sourceId })) ?? null;
  }

  /**
   * Rule identity for a reroll button. A button that carries a stable ruleId must match that EXACT id in the actor's current rule set:
   * a stale, removed or edited id never resolves to a sibling rule that happens to share the same source feat. Only a legacy button with
   * NO ruleId at all falls back to its source id (the pre-EXT-8 compatibility path).
   */
  static attackRerollRuleIdentityMatches(rule, { ruleId, sourceId } = {}) {
    const id = String(ruleId ?? '');
    if (id) return rule?.id === id;
    return !!sourceId && rule?.sourceId === sourceId;
  }

  /** EXT-8: a reroll rule may require that the attack used a committed Force Point and/or reuse that Force Point's die instead of spending another. */
  static attackRerollNeedsProvenance(rule) {
    const r = rule?.rule ?? {};
    return r.reusesForcePoint === true || (Array.isArray(r.requires) && r.requires.includes('attackUsedForcePoint'));
  }

  /**
   * Fail-closed gate for provenance-requiring rules. Everything is read from the VERIFIED message/entry provenance, never the button dataset:
   * the attack must belong to this actor, its weapon must resolve, and the attack must have committed a Force Point.
   */
  static gateAttackRerollProvenance(rule, provenance, trustedWeapon, trustedOriginalTotal) {
    if (!this.attackRerollNeedsProvenance(rule)) return { ok: true, legacy: true, reuse: false };
    if (!provenance) return { ok: false, reason: 'This attack has no verified record, so this reroll is not available.' };
    if (!trustedWeapon) return { ok: false, reason: 'The weapon used for this attack could not be verified.' };
    if (provenance.forcePoint.committed !== true) return { ok: false, reason: 'This attack did not use a Force Point.' };
    if (!Number.isFinite(trustedOriginalTotal)) return { ok: false, reason: 'The original attack result could not be verified.' };
    return { ok: true, legacy: false, reuse: rule.rule?.reusesForcePoint === true, bonus: Number(provenance.forcePoint.bonus) || 0, includedInTotal: provenance.forcePoint.includedInTotal === true, originalTotal: trustedOriginalTotal, weapon: trustedWeapon, attackExecutionId: provenance.attackExecutionId };
  }

  /** Reroll result when the original Force Point die is reused: the die is applied exactly once to whichever result is selected. */
  static combineReusedForcePoint({ outcome, originalTotal, rerollTotal, bonus, includedInTotal }) {
    const base = includedInTotal ? originalTotal - bonus : originalTotal;
    const usedNew = outcome === 'keepBetter' ? rerollTotal >= base : true;
    return { finalTotal: (usedNew ? rerollTotal : base) + bonus, usedNew };
  }

  static buildAttackRerollChatOptions(actor, weapon, roll, context = {}) {
    const rules = this.getAttackRerollRules(actor, weapon, { naturalD20: roll?.dice?.[0]?.results?.[0]?.result ?? null });
    if (!rules.length || !roll) return [];
    // The caller's formula (without any committed Force Point die) is what a reroll starts from; the rolled formula may include that die.
    const formula = context.formula ?? roll.formula ?? '1d20';
    const isHit = context.isHit;

    return rules
      .filter(rule => {
        if (!attackRerollRuleMatches(rule.rule ?? {}, weapon, context)) return false;

        // EXT-8: a rule that requires a Force Point-powered attack is offered only when this attack committed one
        if (this.attackRerollNeedsProvenance(rule) && context.attackProvenance?.forcePoint?.committed !== true) return false;

        // Filter based on trigger requirement
        const trigger = rule.rule?.trigger;
        if (trigger === 'missedAttack' && isHit !== false) {
          // Only show missed attack rerolls when attack actually missed
          return false;
        }

        // Filter based on encounter-limited availability (read-only check)
        if (rule.rule?.oncePer) {
          const featureKey = `reroll-attack-${rule.id}`;
          if (!EncounterUseTracker.canUse(actor, featureKey, { oncePer: rule.rule.oncePer })) {
            // Already used this encounter, hide from options
            return false;
          }
        }

        return true;
      })
      .map(rule => ({
        ...rule,
        actorId: actor?.id ?? '',
        weaponId: weapon?.id ?? context.weaponId ?? '',
        originalTotal: roll.total,
        // Carried through so resolveAttackRerollButton() can build a fresh
        // AttackOutcomeResolver verdict for the reroll instead of only
        // replacing the total and leaving stale hit/critical metadata.
        originalNaturalD20: roll.dice?.[0]?.results?.[0]?.result ?? null,
        targetDefense: Number.isFinite(Number(context.targetDefense)) ? Number(context.targetDefense) : null,
        criticalThreshold: Number.isFinite(Number(context.criticalThreshold)) ? Number(context.criticalThreshold) : 20,
        critMultiplier: Number.isFinite(Number(context.critMultiplier)) ? Number(context.critMultiplier) : 2,
        formula,
        outcomeLabel: rule.outcome === 'keepBetter' ? 'Keep better result' : 'Must accept reroll',
        canUse: rule.rule?.reusesForcePoint === true || rule.cost !== 'forcePoint' || actorForcePoints(actor) > 0,
        disabledReason: rule.rule?.reusesForcePoint !== true && rule.cost === 'forcePoint' && actorForcePoints(actor) <= 0 ? 'No Force Points remaining' : null,
        ruleId: rule.id,
        oncePer: rule.rule?.oncePer ?? null
      }));
  }

  static normalizeRerollOutcome(value) {
    const normalized = normalizeName(value).replace(/\s+/g, '');
    if (normalized === 'keepbetter' || normalized === 'better' || normalized === 'best') return 'keepBetter';
    return 'keepSecond';
  }

  /** A reroll invalidates the original attack's reaction event (03B): old Block/Deflect buttons must fail verification. */
  static async _supersedeAttackEvent(actor, message) {
    try {
      const eventId = message?.getFlag?.('foundryvtt-swse', 'eventId') ?? message?.flags?.['foundryvtt-swse']?.eventId ?? null;
      if (!eventId) return;
      const { AttackEventAuthority } = await import('/systems/foundryvtt-swse/scripts/engine/combat/reactions/attack-event-authority.js');
      await AttackEventAuthority.supersede(actor, eventId, 'rerolled');
    } catch (error) {
      console.error('SWSE | could not supersede the original attack event', error);
    }
  }

  static async resolveAttackRerollButton(button, { message = null } = {}) {
    if (!(button instanceof HTMLElement)) return null;
    const actor = game.actors?.get?.(button.dataset.actorId);
    if (!actor) {
      ui?.notifications?.warn?.('Attack reroll actor could not be resolved.');
      return null;
    }
    if (!actor.isOwner) {
      ui?.notifications?.warn?.('You do not control this actor.');
      return null;
    }

    const sourceName = button.dataset.sourceName || 'Attack Reroll';
    // EXT-8: verified provenance (trusted message data) decides weapon identity and Force Point eligibility for rules that require it.
    const provenance = readAttackProvenance(message, actor);
    const trustedWeapon = provenance ? resolveAttackWeapon(provenance, actor) : null;
    const rerollWeapon = trustedWeapon ?? actor.items?.get?.(button.dataset.weaponId) ?? null;
    const rerollRule = this.findAttackRerollRule(actor, rerollWeapon, button.dataset);
    // The button only SELECTS a rule; a selection that no longer resolves to an actual actor/weapon reroll entitlement is refused (never treated as a legacy rule).
    if (!rerollRule) {
      ui?.notifications?.warn?.(`${sourceName} is no longer available for this actor.`);
      return null;
    }
    const gate = this.gateAttackRerollProvenance(rerollRule, provenance, trustedWeapon, recordedTotalOrNaN(message?.rolls?.[0]?.total));
    if (!gate.ok) {
      ui?.notifications?.warn?.(`${sourceName}: ${gate.reason}`);
      return null;
    }
    // Owner ruling 2026-12-14 (AMEND-13): the comparison uses the recorded complete original total (with any committed Force Point die), never the
    // button's claim. Without a recorded total the reroll fails closed before anything is claimed, rolled or spent.
    const recordedTotal = recordedTotalOrNaN(message?.rolls?.[0]?.total);
    if (!Number.isFinite(recordedTotal)) {
      ui?.notifications?.warn?.(`${sourceName}: the original attack result could not be verified.`);
      return null;
    }
    const cost = gate.reuse ? 'none' : (button.dataset.cost || 'forcePoint');
    if (cost === 'forcePoint' && actorForcePoints(actor) <= 0) {
      ui?.notifications?.warn?.(`${sourceName} requires a Force Point.`);
      return null;
    }

    // a once-per-encounter reroll is re-validated and its use spent here (it was only displayed as available when the card rendered)
    if (button.dataset.oncePer || String(button.dataset.ruleId ?? '').startsWith('mod-')) {
      const claim = await this.claimAttackReroll(actor, rerollWeapon, { ruleId: button.dataset.ruleId || '', sourceId: button.dataset.sourceId, oncePer: button.dataset.oncePer || null, naturalD20: Number(button.dataset.originalNaturalD20) });
      if (!claim.ok) {
        ui?.notifications?.warn?.(claim.reason === 'used-this-encounter' ? `${sourceName} has already been used this encounter.` : `${sourceName} is no longer available for this actor.`);
        return null;
      }
    }

    const formula = button.dataset.formula || '1d20';
    const originalTotal = gate.legacy ? recordedTotal : gate.originalTotal;
    const outcome = this.normalizeRerollOutcome(gate.legacy ? button.dataset.outcome : (rerollRule.outcome ?? 'keepBetter'));
    const newRoll = await globalThis.SWSE?.RollEngine?.safeRoll?.(formula, actor.getRollData?.() ?? {}, {
      actor,
      domain: 'attack.reroll',
      context: { rerollSource: sourceName, sourceMessageId: message?.id ?? null }
    }) ?? await (await import('/systems/foundryvtt-swse/scripts/engine/roll-engine.js')).RollEngine.safeRoll(formula, actor.getRollData?.() ?? {});

    if (!newRoll) {
      ui?.notifications?.error?.('Attack reroll failed.');
      return null;
    }

    if (cost === 'forcePoint') {
      const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
      const spend = await ActorEngine.spendForcePoints(actor, 1, { useKind: 'ability-option', abilitySourceRef: 'meta-resource-feat:resolveAttackRerollButton' });
      if (!spend?.spent) {
        ui?.notifications?.warn?.(`${sourceName} requires a Force Point.`);
        return null;
      }
      // The paid reroll has already been rolled: settle the receipt exactly.
      try { await ActorEngine.finalizeForcePointSpend(actor, spend); } catch (error) { console.error('[SWSE] Force Point paid effect applied but finality was not persisted; receipt stays committed for audit.', error); }
    }

    const rerollTotal = Number(newRoll.total ?? 0);
    const reused = gate.reuse ? this.combineReusedForcePoint({ outcome, originalTotal, rerollTotal, bonus: gate.bonus, includedInTotal: gate.includedInTotal }) : null;
    const finalTotal = reused ? reused.finalTotal : (outcome === 'keepBetter' ? Math.max(originalTotal, rerollTotal) : rerollTotal);
    const usedNew = reused ? reused.usedNew : finalTotal === rerollTotal;

    // Build a completely fresh AttackOutcomeResolver verdict for whichever
    // roll (original or reroll) backs finalTotal. This replaces the stale
    // hit/critical/damage-multiplier metadata from the original attack
    // entirely rather than merging any of its fields — a reroll that flips
    // miss->hit (or hit->miss, or crit->normal, etc.) must not carry over
    // the old verdict.
    const originalNaturalD20Raw = Number(button.dataset.originalNaturalD20);
    const originalNaturalD20 = Number.isFinite(originalNaturalD20Raw) ? originalNaturalD20Raw : null;
    const rerollNaturalD20 = newRoll.dice?.[0]?.results?.[0]?.result ?? null;
    const finalNaturalD20 = usedNew ? rerollNaturalD20 : originalNaturalD20;
    const targetDefenseRaw = button.dataset.targetDefense;
    const targetDefense = targetDefenseRaw !== undefined && targetDefenseRaw !== '' && targetDefenseRaw !== 'null'
      ? Number(targetDefenseRaw)
      : null;
    const criticalThreshold = Number.isFinite(Number(button.dataset.criticalThreshold)) ? Number(button.dataset.criticalThreshold) : 20;
    const critMultiplier = Number.isFinite(Number(button.dataset.critMultiplier)) ? Number(button.dataset.critMultiplier) : 2;
    const newOutcome = AttackOutcomeResolver.resolve({
      naturalD20: finalNaturalD20,
      total: finalTotal,
      targetDefense,
      criticalThreshold,
      critMultiplier
    });

    // Desperate Gambit: the Reflex Defense penalty (-2, or -5 when the missed attack was a natural 1) is a managed EffectIntent effect.
    if (cost === 'reflexDefensePenalty') {
      await this.applyRerollReflexPenalty(actor, { sourceId: button.dataset.sourceId, sourceName, originalNaturalD20, useId: this.deriveRerollPenaltyUseId(button, message) });
    }

    button.disabled = true;
    button.innerHTML = '<i class="fa-solid fa-check"></i> Reroll used';
    await this._supersedeAttackEvent(actor, message);

    const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
    const rolls = buildRollJson(newRoll) ? [buildRollJson(newRoll)] : [];
    const outcomeLabel = newOutcome.hit === null
      ? ''
      : newOutcome.critical
        ? 'Critical Hit'
        : newOutcome.hit
          ? 'Hit'
          : 'Miss';
    const revision = (Number(message?.getFlag?.('foundryvtt-swse', 'revision')) || 0) + 1;
    const newMessage = await SWSEChat.postHTML({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="swse-chat-card swse-attack-reroll-card">
          <header class="card-header">
            <h3>${sourceName}: Attack Reroll</h3>
            <div class="card-subtitle">${cost === 'forcePoint' ? 'Force Point spent' : 'Reroll'}</div>
          </header>
          <div class="card-content">
            <div><strong>Original:</strong> ${originalTotal}</div>
            <div><strong>Reroll:</strong> ${rerollTotal}</div>
            <div><strong>Result:</strong> ${finalTotal} ${outcome === 'keepBetter' ? (usedNew ? '(reroll kept)' : '(original kept)') : '(must accept reroll)'}</div>
            ${outcomeLabel ? `<div><strong>Outcome:</strong> ${outcomeLabel}</div>` : ''}
          </div>
        </div>
      `,
      rolls,
      flags: {
        'foundryvtt-swse': {
          attackReroll: true,
          sourceName,
          outcome,
          originalTotal,
          rerollTotal,
          finalTotal,
          // The full replacement AttackOutcomeResolver verdict — the
          // authoritative source for any downstream consumer (damage
          // workflow, GM review) instead of the original message's now-
          // stale hit/critical data.
          attackOutcome: newOutcome,
          weaponId: trustedWeapon?.id ?? button.dataset.weaponId ?? null,
          forcePointReused: gate.reuse === true,
          attackExecutionId: gate.attackExecutionId ?? null,
          sourceMessageId: message?.id ?? null,
          revision,
          authoritative: true
        }
      }
    });

    // Mark the original attack message as superseded so it cannot be used
    // as a second, independently-actionable outcome (Phase 3 rolling-system
    // alignment). Best-effort: the new reroll result above is already
    // created and returned regardless of whether this update succeeds.
    if (message?.id && newMessage?.id) {
      try {
        await message.update({
          'flags.foundryvtt-swse.authoritative': false,
          'flags.foundryvtt-swse.superseded': true,
          'flags.foundryvtt-swse.supersededBy': newMessage.id,
          'flags.foundryvtt-swse.supersededReason': 'reroll',
          content: `${message.content ?? ''}<div class="swse-superseded-banner"><i class="fa-solid fa-rotate"></i> Superseded by a reroll — see the newer message for the current result.</div>`
        });
      } catch (err) {
        console.warn('[SWSE] Failed to mark original attack message as superseded after reroll; treat the newest reroll message as authoritative.', err);
        ui?.notifications?.warn?.('Reroll succeeded, but the original attack card could not be updated. The reroll result above is authoritative.');
      }
    }

    AttackRollDiagnostics.record({
      domain: 'combat.attack.reroll',
      attackType: actor?.type === 'vehicle' ? 'vehicle' : 'character',
      actor,
      naturalD20: finalNaturalD20,
      finalTotal,
      outcome: newOutcome,
      transactions: { forcePointSpent: cost === 'forcePoint' }
    });

    return { actor, message, newMessage, sourceName, originalTotal, newRoll, finalTotal, outcome, attackOutcome: newOutcome, revision };
  }

  /**
   * Interactive per-attack reroll for one row of a combined Full Attack
   * chat card (Phase 5 rolling-system alignment). Distinct from
   * resolveAttackRerollButton() above (which creates a brand-new message
   * and marks the whole original message superseded) because a combined
   * card holds N independent attacks in ONE message — this updates only
   * the ONE attack's stored revision (via full-attack-message-state.js's
   * appendRevision(), which validates the expected revision before
   * writing, so a stale card can't clobber a newer reroll) and leaves
   * every sibling attack's state untouched.
   *
   * Reuses the same eligibility/policy authority as the single-attack
   * path: the button's data attributes come from
   * MetaResourceFeatResolver.buildAttackRerollChatOptions() (via
   * full-attack-executor.js#_postCombinedCard, which stores that exact
   * per-attack reroll-options array on the attack entry — see
   * full-attack-card-renderer.js). Eligibility is re-validated here at
   * execution time (feat still present, oncePer limit not yet consumed,
   * Force Points still available), which is a stronger check than the
   * single-attack path currently performs — an intentional Phase 5
   * hardening, not an inconsistency introduced by accident.
   *
   * @param {HTMLElement} button
   * @param {{message: ChatMessage}} context
   * @returns {Promise<Object|null>}
   */
  static async resolveFullAttackRerollButton(button, { message = null } = {}) {
    if (!(button instanceof HTMLElement) || !message) return null;
    const actor = game.actors?.get?.(button.dataset.actorId);
    if (!actor) {
      ui?.notifications?.warn?.('Attack reroll actor could not be resolved.');
      return null;
    }
    if (!actor.isOwner) {
      ui?.notifications?.warn?.('You do not control this actor.');
      return null;
    }

    const attackInstanceId = button.dataset.attackInstanceId;
    const expectedRevision = Number(button.dataset.expectedRevision ?? 0);
    if (!attackInstanceId) {
      ui?.notifications?.warn?.('This reroll button is missing its attack reference.');
      return null;
    }

    const sourceName = button.dataset.sourceName || 'Attack Reroll';
    const ruleId = button.dataset.ruleId || '';
    // EXT-8: the stored entry's verified provenance (not the dataset) decides weapon identity and Force Point eligibility for rules that require it.
    const entryForProvenance = getAttackEntry(message, attackInstanceId);
    const provenance = verifyAttackProvenance(entryForProvenance?.attackProvenance, actor);
    const trustedWeapon = provenance ? resolveAttackWeapon(provenance, actor) : null;

    // Re-validate eligibility at execution time, not just at render time:
    // the granting feat must still be on the actor, and any oncePer
    // encounter-use limit must not have been consumed since the card was
    // rendered (e.g. by a different attack's reroll in the same sequence
    // using the same limited feature).
    const rerollWeapon = trustedWeapon ?? actor.items?.get?.(button.dataset.weaponId) ?? null;
    const rerollNatural = Number(button.dataset.originalNaturalD20);
    const currentRules = this.getAttackRerollRules(actor, rerollWeapon, { naturalD20: rerollNatural });
    const stillEligible = currentRules.some(rule => this.attackRerollRuleIdentityMatches(rule, { ruleId, sourceId: button.dataset.sourceId }));
    if (!stillEligible) {
      ui?.notifications?.warn?.(`${sourceName} is no longer available for this actor.`);
      return null;
    }
    const activeForGate = entryForProvenance ? getActiveRevision(entryForProvenance) : null;
    const rerollRule = this.findAttackRerollRule(actor, rerollWeapon, button.dataset);
    if (!rerollRule) {
      ui?.notifications?.warn?.(`${sourceName} is no longer available for this actor.`);
      return null;
    }
    const gate = this.gateAttackRerollProvenance(rerollRule, provenance, trustedWeapon, recordedTotalOrNaN(activeForGate?.rollResult?.total));
    if (!gate.ok) {
      ui?.notifications?.warn?.(`${sourceName}: ${gate.reason}`);
      return null;
    }
    // The original Force Point die is reused once per attack: a row whose history already reused it cannot do so again.
    if (gate.reuse && (entryForProvenance?.revisions ?? []).some((r) => r?.forcePointReused === true)) {
      ui?.notifications?.warn?.(`${sourceName}: this attack's Force Point result has already been reused.`);
      return null;
    }
    const cost = gate.reuse ? 'none' : (button.dataset.cost || 'forcePoint');
    const outcome = this.normalizeRerollOutcome(button.dataset.outcome);
    // A gated rule's selection policy is the actor's own rule; a button that disagrees was edited and is refused (fail closed).
    if (!gate.legacy && outcome !== this.normalizeRerollOutcome(rerollRule.outcome ?? 'keepBetter')) {
      ui?.notifications?.warn?.(`${sourceName}: this reroll button does not match the actor's rule.`);
      return null;
    }
    if (button.dataset.oncePer) {
      const featureKey = `reroll-attack-${ruleId}`;
      if (!EncounterUseTracker.canUse(actor, featureKey, { oncePer: button.dataset.oncePer })) {
        ui?.notifications?.warn?.(`${sourceName} has already been used this encounter.`);
        return null;
      }
    }
    if (cost === 'forcePoint' && actorForcePoints(actor) <= 0) {
      ui?.notifications?.warn?.(`${sourceName} requires a Force Point.`);
      return null;
    }

    // Stale-card protection: read the CURRENTLY STORED state before
    // spending anything. If a concurrent action (another reroll, a page
    // from a different client) already advanced this attack past the
    // revision this button was rendered for, refuse rather than silently
    // overwriting a newer result.
    const entry = getAttackEntry(message, attackInstanceId);
    if (!entry) {
      ui?.notifications?.warn?.('This attack could not be found on the current card.');
      return null;
    }
    if (entry.activeRevision !== expectedRevision) {
      ui?.notifications?.warn?.('This attack has already been updated by a newer action. Reopen the card to see the current result.');
      return { ok: false, conflict: 'stale-revision' };
    }
    const activeRevision = getActiveRevision(entry);
    // The comparison uses the recorded revision total only; a missing total fails closed before anything is claimed, rolled or spent.
    const recordedRevisionTotal = recordedTotalOrNaN(activeRevision?.rollResult?.total);
    if (!Number.isFinite(recordedRevisionTotal)) {
      ui?.notifications?.warn?.(`${sourceName}: the original attack result could not be verified.`);
      return null;
    }
    // Damage applications are recorded in entry.damageApplications[] (via
    // full-attack-message-state.js#recordDamageApplication), not as a flag
    // on the revision's own damageContext — checking damageApplications
    // directly, rather than a damageContext.applied flag nothing sets, is
    // what actually detects "damage has already been applied for this
    // attack."
    if (Array.isArray(entry.damageApplications) && entry.damageApplications.length > 0) {
      // No rule in this codebase permits rerolling an attack after its
      // damage has already been applied — reject clearly rather than
      // silently changing hit/critical state under already-resolved
      // damage.
      ui?.notifications?.warn?.('Damage has already been applied for this attack; it cannot be rerolled.');
      return { ok: false, conflict: 'damage-already-applied' };
    }

    // the once-per-encounter use is spent only once the reroll is going to happen (the stale-card / applied-damage checks above passed)
    if (button.dataset.oncePer && (await EncounterUseTracker.checkAndMarkUsed(actor, `reroll-attack-${ruleId}`, { oncePer: button.dataset.oncePer }))?.allowed !== true) {
      ui?.notifications?.warn?.(`${sourceName} has already been used this encounter.`);
      return null;
    }

    const formula = button.dataset.formula || activeRevision?.rollResult?.formula || '1d20';
    const newRoll = await globalThis.SWSE?.RollEngine?.safeRoll?.(formula, actor.getRollData?.() ?? {}, {
      actor,
      domain: 'attack.reroll',
      context: { rerollSource: sourceName, sequenceId: button.dataset.sequenceId ?? null, attackInstanceId, sourceMessageId: message?.id ?? null }
    }) ?? await (await import('/systems/foundryvtt-swse/scripts/engine/roll-engine.js')).RollEngine.safeRoll(formula, actor.getRollData?.() ?? {});

    if (!newRoll) {
      ui?.notifications?.error?.('Attack reroll failed.');
      return null;
    }

    if (cost === 'forcePoint') {
      const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
      const spend = await ActorEngine.spendForcePoints(actor, 1, { useKind: 'ability-option', abilitySourceRef: 'meta-resource-feat:resolveFullAttackRerollButton' });
      if (!spend?.spent) {
        ui?.notifications?.warn?.(`${sourceName} requires a Force Point.`);
        return null;
      }
      // The paid reroll has already been rolled: settle the receipt exactly.
      try { await ActorEngine.finalizeForcePointSpend(actor, spend); } catch (error) { console.error('[SWSE] Force Point paid effect applied but finality was not persisted; receipt stays committed for audit.', error); }
    }
    if (cost === 'reflexDefensePenalty') {
      const penaltyNatural = Number(button.dataset.originalNaturalD20 ?? activeRevision?.rollResult?.naturalD20);
      await this.applyRerollReflexPenalty(actor, { sourceId: button.dataset.sourceId, sourceName, originalNaturalD20: Number.isFinite(penaltyNatural) ? penaltyNatural : null, useId: this.deriveRerollPenaltyUseId(button, message, attackInstanceId) });
    }

    // Reused Force Point die: select between the two results WITHOUT the die, then apply it once to the selected result (scoredTotal).
    const reuseBonus = gate.reuse ? gate.bonus : 0;
    const originalTotal = gate.legacy ? recordedRevisionTotal : gate.originalTotal - (gate.reuse && gate.includedInTotal ? gate.bonus : 0);
    const rerollTotal = Number(newRoll.total ?? 0);
    const finalTotal = outcome === 'keepBetter' ? Math.max(originalTotal, rerollTotal) : rerollTotal;
    const usedNew = finalTotal === rerollTotal;
    const scoredTotal = finalTotal + reuseBonus;

    const originalNaturalD20Raw = Number(button.dataset.originalNaturalD20 ?? activeRevision?.rollResult?.naturalD20);
    const originalNaturalD20 = Number.isFinite(originalNaturalD20Raw) ? originalNaturalD20Raw : null;
    const rerollNaturalD20 = newRoll.dice?.[0]?.results?.[0]?.result ?? null;
    const finalNaturalD20 = usedNew ? rerollNaturalD20 : originalNaturalD20;
    const targetDefenseRaw = button.dataset.targetDefense;
    const targetDefense = targetDefenseRaw !== undefined && targetDefenseRaw !== '' && targetDefenseRaw !== 'null'
      ? Number(targetDefenseRaw)
      : (activeRevision?.outcome?.targetDefense ?? null);
    const criticalThreshold = Number.isFinite(Number(button.dataset.criticalThreshold)) ? Number(button.dataset.criticalThreshold) : 20;
    const critMultiplier = Number.isFinite(Number(button.dataset.critMultiplier)) ? Number(button.dataset.critMultiplier) : (activeRevision?.outcome?.critMultiplier ?? 2);

    // A completely fresh AttackOutcomeResolver verdict — never merges
    // stale hit/critical fields from the previous revision.
    const newOutcome = AttackOutcomeResolver.resolve({
      naturalD20: finalNaturalD20,
      total: scoredTotal,
      targetDefense,
      criticalThreshold,
      critMultiplier
    });

    const revisionData = {
      rollInstanceId: foundry.utils?.randomID?.() ?? null,
      rollResult: { naturalD20: finalNaturalD20, total: scoredTotal, formula },
      // Preserve the exact component ledger from the resolved attack —
      // rerolling changes the die and (via AttackOutcomeResolver) the
      // outcome, never the resolved formula components themselves (Phase
      // 3/4's "reroll preserves resolved formula components" invariant,
      // extended here to full-attack rows).
      componentLedger: activeRevision?.componentLedger ?? [],
      transactions: { forcePointSpent: cost === 'forcePoint' },
      forcePointReused: gate.reuse === true,
      rerollSource: { ruleId, sourceId: button.dataset.sourceId ?? null, sourceName },
      resultPolicy: outcome,
      outcome: { ...newOutcome, targetDefense, critMultiplier },
      damageContext: activeRevision?.damageContext ?? null
    };

    button.disabled = true;
    await this._supersedeAttackEvent(actor, { flags: { 'foundryvtt-swse': { eventId: button.dataset.swseEventId || null } } });

    let persisted;
    try {
      persisted = await appendRevision(message, attackInstanceId, expectedRevision, revisionData);
      if (persisted?.ok) {
        // Rebuild the whole card content from the message's OWN
        // now-updated stored state (not from any in-memory HTML) so
        // sibling rows are reproduced verbatim and only this row reflects
        // the new revision.
        const attacksFlag = message.getFlag('foundryvtt-swse', 'attacks') ?? [];
        const updatedAttacks = attacksFlag.map(a => (a.attackInstanceId === attackInstanceId ? { ...persisted.entry, sequenceId: button.dataset.sequenceId ?? null, criticalThreshold } : { ...a, sequenceId: button.dataset.sequenceId ?? null }));
        const packageType = message.getFlag('foundryvtt-swse', 'packageType');
        const breakdown = message.getFlag('foundryvtt-swse', 'breakdown') ?? [];
        const target = updatedAttacks[0]?.targetUuid && typeof fromUuidSync === 'function' ? fromUuidSync(updatedAttacks[0].targetUuid) : null;
        const content = renderFullAttackCardContent(actor, target, packageType, updatedAttacks, breakdown);
        await message.update({ content });
      }
    } catch (err) {
      console.warn('[SWSE] Full-attack reroll succeeded but the combined card could not be updated.', err);
      ui?.notifications?.warn?.(`Reroll succeeded (new total ${scoredTotal}), but the card could not be updated. The result was recorded in diagnostics.`);
      AttackRollDiagnostics.record({
        domain: 'combat.attack.fullAttackReroll',
        attackType: 'character',
        actor,
        naturalD20: finalNaturalD20,
        finalTotal: scoredTotal,
        outcome: newOutcome,
        transactions: { forcePointSpent: cost === 'forcePoint' }
      });
      return { ok: false, conflict: 'render-failed', actor, attackInstanceId, finalTotal: scoredTotal, outcome: newOutcome };
    }

    if (!persisted?.ok) {
      if (persisted?.conflict === 'stale-revision') {
        ui?.notifications?.warn?.('This attack was updated by another action while this reroll was in progress. The Force Point spent was not refunded automatically — check the card before spending another.');
      }
      return persisted ?? { ok: false, conflict: 'unknown' };
    }

    AttackRollDiagnostics.record({
      domain: 'combat.attack.fullAttackReroll',
      attackType: 'character',
      actor,
      naturalD20: finalNaturalD20,
      finalTotal: scoredTotal,
      outcome: newOutcome,
      transactions: { forcePointSpent: cost === 'forcePoint' }
    });

    return { ok: true, actor, message, attackInstanceId, revision: persisted.revision, finalTotal: scoredTotal, outcome: newOutcome };
  }

  /**
   * Desperate Gambit (Scum and Villainy p.21): the reroll of a missed attack costs a -2 penalty to Reflex Defense until the end of your next turn,
   * or -5 when the first attack missed because of a natural 1. Pure: EffectIntent ActiveEffect data (a typed penalty ModifierEngine reads into
   * the Reflex Defense; expired by the managed combat-hook lifecycle). The former path wrote a non-expiring legacy `system.activeEffects` entry
   * and only when a `data-rule` attribute existed, which no reroll button renders, so the penalty was never applied.
   */
  static REROLL_REFLEX_PENALTY = Object.freeze({ standard: 2, naturalOne: 5 });

  /**
   * Per-use identity (owner stacking ruling: distinct uses with overlapping durations are cumulative; the same use is never applied twice).
   * Derived from the chat message + attack instance + original roll the reroll button belongs to; when the button context carries none of
   * those, a one-off id is generated at claim time (such a claim cannot be recognised as a repeat, but the consumed button is disabled).
   */
  static deriveRerollPenaltyUseId(button, message = null, attackInstanceId = null) {
    const ds = button?.dataset ?? {};
    if (ds.useId) return `use:${ds.useId}`;
    const instance = attackInstanceId ?? ds.attackInstanceId ?? null;
    const msgId = message?.id ?? null;
    if (msgId || instance) {
      return ['gambit', msgId ?? '', instance ?? '', ds.ruleId ?? '', ds.originalTotal ?? '', ds.originalNaturalD20 ?? ''].join(':');
    }
    return `gen:${foundry?.utils?.randomID?.() ?? Math.random().toString(36).slice(2)}:${Date.now()}`;
  }

  static _rerollPenaltyInFlight = new Set();

  static buildRerollReflexPenaltyEffect({ sourceId = null, sourceName = 'Reroll penalty', originalNaturalD20 = null, useId = null } = {}) {
    const naturalOne = Number(originalNaturalD20) === 1;
    const amount = naturalOne ? this.REROLL_REFLEX_PENALTY.naturalOne : this.REROLL_REFLEX_PENALTY.standard;
    return {
      name: `${sourceName} (reflex)`,
      icon: 'icons/svg/downgrade.svg',
      disabled: false,
      transfer: false,
      description: `${sourceName}: -${amount} to Reflex Defense until the end of your next turn${naturalOne ? ' (the missed attack was a natural 1)' : ''}.`,
      changes: [],
      flags: { 'foundryvtt-swse': {
        rerollReflexPenaltySource: sourceId ?? null,
        rerollReflexPenaltyUse: useId ?? null,
        effectIntent: { version: 1, mode: 'basic', application: 'always', activeState: 'enabled', scope: 'self', operation: 'decrease',
          category: 'defense', target: 'reflex', amount, bonusType: 'penalty', duration: 'until-end-next-turn', transfer: true,
          filterType: 'all', filterValue: '', conditions: [], note: `${sourceName}: -${amount} to reflex defense.` }
      } }
    };
  }

  static async applyRerollReflexPenalty(actor, { sourceId = null, sourceName = 'Reroll penalty', originalNaturalD20 = null, useId = null } = {}) {
    if (!actor) return { success: false, reason: 'No actor.' };
    const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
    const { EffectIntentEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/effect-intent-engine.js');
    const identity = useId ?? `gen:${foundry?.utils?.randomID?.() ?? Math.random().toString(36).slice(2)}:${Date.now()}`;
    const flightKey = `${actor.id ?? ''}|${identity}`;
    // Idempotent per use: the same claim processed twice (including an expired/disabled earlier copy) never adds a second penalty.
    const already = Array.from(actor?.effects ?? []).some((e) => e?.flags?.['foundryvtt-swse']?.rerollReflexPenaltyUse === identity);
    if (already || this._rerollPenaltyInFlight.has(flightKey)) return { success: true, duplicate: true, useId: identity };
    this._rerollPenaltyInFlight.add(flightKey);
    try {
      // Distinct uses are separate effects with their own expiry (typed penalties stack: ModifierTypes STACKING_RULES.penalty = 'stack').
      const effect = EffectIntentEngine.stampLifecycle(this.buildRerollReflexPenaltyEffect({ sourceId, sourceName, originalNaturalD20, useId: identity }), { actor });
      await ActorEngine.createActiveEffects(actor, [effect], { source: 'meta-resource-feat:applyRerollReflexPenalty' });
      return { success: true, effect, useId: identity };
    } finally {
      this._rerollPenaltyInFlight.delete(flightKey);
    }
  }

  static getTemporaryDefenseRules(actor) {
    const rules = [];
    for (const item of getActorFeatItems(actor)) {
      const forceRules = getResourceRules(item, 'forcePoints');
      for (const rule of forceRules) {
        if (rule?.type !== 'SPEND_FOR_TEMP_DEFENSE') continue;
        rules.push({
          id: rule.id ?? `${item.id}-temp-defense`,
          sourceId: item.id,
          sourceName: item.name,
          label: rule.label ?? item.name,
          cost: rule.cost ?? 'forcePoint',
          value: Number(rule.value ?? 0) || 0,
          duration: rule.duration ?? '1round',
          targets: Array.isArray(rule.targets) ? rule.targets : ['defense.reflex', 'defense.fortitude', 'defense.will'],
          description: rule.description ?? item.system?.description?.value ?? ''
        });
      }
    }
    return rules;
  }

  /** Pure: ActiveEffect data (EffectIntent) for a SPEND_FOR_TEMP_DEFENSE rule — one per defense target. */
  static buildTemporaryDefenseEffects(rule) {
    const duration = /startofnextturn/i.test(String(rule?.duration ?? '').replace(/[-_\s]/g, '')) ? 'until-start-next-turn'
      : /endofnextturn/i.test(String(rule?.duration ?? '').replace(/[-_\s]/g, '')) ? 'until-end-next-turn' : 'until-start-next-turn';
    const targets = Array.isArray(rule?.targets) && rule.targets.length ? rule.targets : ['defense.reflex', 'defense.fortitude', 'defense.will'];
    return targets.map(target => {
      const defense = String(target).replace(/^defense\./, '');
      return {
        name: `${rule.sourceName} (${defense})`,
        icon: 'icons/svg/aura.svg',
        disabled: false,
        transfer: false,
        description: rule.description || `${rule.sourceName}: +${rule.value} ${defense} defense.`,
        changes: [],
        flags: { 'foundryvtt-swse': {
          temporaryDefenseSource: rule.sourceId ?? null,
          effectIntent: { version: 1, mode: 'basic', application: 'always', activeState: 'enabled', scope: 'self', operation: 'increase',
            category: 'defense', target: defense, amount: Number(rule.value || 0), bonusType: 'untyped', duration, transfer: true,
            filterType: 'all', filterValue: '', conditions: [], note: `${rule.sourceName}: +${rule.value} to ${defense} defense.` }
        } }
      };
    });
  }

  static async applyTemporaryDefenseRule(actor, ruleOrId = null) {
    const rule = typeof ruleOrId === 'object'
      ? ruleOrId
      : this.getTemporaryDefenseRules(actor).find(candidate => !ruleOrId || candidate.id === ruleOrId || candidate.sourceId === ruleOrId);
    if (!actor || !rule) return { success: false, reason: 'Temporary defense rule not found.' };
    if (rule.cost === 'forcePoint' && actorForcePoints(actor) <= 0) {
      return { success: false, reason: `${rule.sourceName} requires a Force Point.` };
    }

    const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
    let defenseSpend = null;
    if (rule.cost === 'forcePoint') {
      const spend = await ActorEngine.spendForcePoints(actor, 1, { useKind: 'ability-option', abilitySourceRef: 'meta-resource-feat:applyTemporaryDefenseRule' });
      if (!spend?.spent) return { success: false, reason: `${rule.sourceName} requires a Force Point.` };
      defenseSpend = spend;
    }

    // One managed EffectIntent ActiveEffect per defense (read by ModifierEngine; expired by the combat-hook lifecycle).
    // The old legacy-array entry had no expiry, so the +2 was permanent.
    const { EffectIntentEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/effect-intent-engine.js');
    const effectData = this.buildTemporaryDefenseEffects(rule).map(data => EffectIntentEngine.stampLifecycle(data, { actor }));
    const staleIds = Array.from(actor.effects ?? [])
      .filter(effect => effect?.flags?.['foundryvtt-swse']?.temporaryDefenseSource === rule.sourceId)
      .map(effect => effect.id);
    if (staleIds.length) await ActorEngine.deleteActiveEffects(actor, staleIds, { source: 'meta-resource-feat:applyTemporaryDefenseRule' });
    await ActorEngine.createActiveEffects(actor, effectData, { source: 'meta-resource-feat:applyTemporaryDefenseRule' });
    const newEffects = effectData;
    // The paid defense effect is now applied: settle the receipt exactly.
    if (defenseSpend?.receiptId) { try { await ActorEngine.finalizeForcePointSpend(actor, defenseSpend); } catch (error) { console.error('[SWSE] Force Point paid effect applied but finality was not persisted; receipt stays committed for audit.', error); } }

    return { success: true, rule, effects: newEffects };
  }

  /* ---------------------------------------- */
  /* CUSTOMIZATION CAPABILITIES              */
  /* ---------------------------------------- */

  static getCustomizationCapabilities(actor) {
    const capabilities = [];
    if (!actor) return capabilities;

    for (const item of getActorFeatItems(actor)) {
      const caps = item?.system?.abilityMeta?.customizationCapabilities ?? [];
      if (Array.isArray(caps)) {
        capabilities.push(...caps);
      }
    }
    return capabilities;
  }

  static hasCustomizationCapability(actor, capabilityType) {
    const capabilities = this.getCustomizationCapabilities(actor);
    return capabilities.some(c => c?.type === capabilityType);
  }

  static canActorPerformTechSpecialistModifications(actor) {
    if (!actor) return false;
    return this.hasCustomizationCapability(actor, 'TECH_SPECIALIST_MODIFICATIONS');
  }

  /* ---------------------------------------- */
  /* GRAPPLE RESISTANCE RULES                */
  /* ---------------------------------------- */

  // Reflex Defense bonus against an incoming Grab/Grapple attack --
  // GRAB_GRAPPLE_RESISTANCE's `reflexBonus` channel only. This is a
  // separate channel from a bonus to the wielder's OWN opposed Grapple
  // checks (`opposedGrappleBonus`, consumed by
  // grappling-system.js#collectContextualGrappleModifiers() instead) --
  // Grapple Resistance grants both (coincidentally the same value, +5),
  // but Grab Back grants only this Reflex channel (+2 reflexBonus,
  // 0 opposedGrappleBonus). The two were bundled into a single `bonus`
  // field under the old RESIST_GRAB_AND_GRAPPLE shape, which incorrectly
  // let Grab Back's Reflex-only bonus also apply to opposed Grapple checks
  // -- see the Grapple domain section of
  // docs/audits/v2-math-integrity-authority-ledger.md.
  static getGrappleResistanceBonus(actor, context = {}) {
    if (!actor) return 0;
    const mode = context.mode;
    if (mode !== 'resistGrab' && mode !== 'resistGrapple') return 0;

    let totalBonus = 0;
    for (const item of getActorFeatItems(actor)) {
      const grappleRules = item?.system?.abilityMeta?.grappleRules ?? [];
      if (Array.isArray(grappleRules)) {
        for (const rule of grappleRules) {
          if (rule.type === 'GRAB_GRAPPLE_RESISTANCE') {
            totalBonus += Number(rule.reflexBonus ?? 0) || 0;
          } else if (rule.type === 'RESIST_GRAB_AND_GRAPPLE') {
            // Legacy shape (pre-dating the channel split), possibly still
            // present on an already-embedded item copied before this fix.
            // Its single `bonus` field is conservatively treated as
            // Reflex-only, since that's the one channel both known feats
            // (Grapple Resistance, Grab Back) actually agree on.
            totalBonus += Number(rule.bonus ?? 0) || 0;
          }
        }
      }
    }
    return totalBonus;
  }

  static getForcefulRecoveryPending(actor) {
    return actor?.getFlag?.('foundryvtt-swse', 'forcefulRecoveryPending') ?? actor?.flags?.['foundryvtt-swse']?.forcefulRecoveryPending ?? null;
  }

  static getRecoverableForcePowers(actor) {
    return getForcePowerItems(actor).filter(power => power?.system?.discarded === true);
  }

  static async recoverForcefulRecoveryPower(actor, powerId) {
    if (!actor) return { success: false, reason: 'Actor not found.' };
    const pending = this.getForcefulRecoveryPending(actor);
    if (!pending) return { success: false, reason: 'No Forceful Recovery is pending.' };
    const power = actor.items?.get?.(powerId) ?? getForcePowerItems(actor).find(item => item.id === powerId || item._id === powerId);
    if (!power || !isForcePowerItem(power)) return { success: false, reason: 'Force power not found.' };
    if (power?.system?.discarded !== true) return { success: false, reason: `${power.name} is not expended.` };

    const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
    const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');

    await ActorEngine.updateEmbeddedDocuments(actor, 'Item', [{
      _id: power.id,
      'system.discarded': false,
      'system.lastRecovered': Date.now(),
      'flags.foundryvtt-swse.lastRecoverySource': 'forceful-recovery'
    }], { source: 'forceful-recovery', render: false });

      // A maintained effect is an independent instance (ForcePowerMaintenance); recovering the Power copy never ends it.
    await actor.unsetFlag?.('foundryvtt-swse', 'forcefulRecoveryPending');
    await SWSEChat.postHTML({
      actor,
      content: `<div class="swse-force-recovery swse-force-recovery--forceful-recovery">
        <h3>${actor.name} uses Forceful Recovery</h3>
        <p><strong>${power.name}</strong> returns to the Force Power Suite after catching a Second Wind.</p>
      </div>`
    });
    return { success: true, recovered: 1, powers: [power.name], powerName: power.name };
  }


  static getDestinyRules(actor) {
    const rules = [];
    for (const item of getActorFeatItems(actor)) {
      for (const rule of getResourceRules(item, 'destinyPoints')) {
        rules.push({ ...rule, sourceId: item.id, sourceName: item.name });
      }
    }
    return rules;
  }
}

export default MetaResourceFeatResolver;
