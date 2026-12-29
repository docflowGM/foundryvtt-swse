import { HouseRuleService } from "/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js";
import { ConditionTrackRules } from "/systems/foundryvtt-swse/scripts/engine/combat/ConditionTrackRules.js";
import { SchemaAdapters } from "/systems/foundryvtt-swse/scripts/utils/schema-adapters.js";

function clampNonNegativeNumber(value, fallback = 0) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.max(0, numeric) : fallback;
}

function readEncounterUseCount(encounterFlag, activeCombatId) {
  if (!activeCombatId || !encounterFlag) return 0;
  if (typeof encounterFlag === 'string') return encounterFlag === activeCombatId ? 1 : 0;
  if (typeof encounterFlag !== 'object') return 0;
  const combatId = encounterFlag.combatId ?? encounterFlag.id ?? encounterFlag.encounterId ?? null;
  if (combatId !== activeCombatId) return 0;
  return Math.max(0, Number(encounterFlag.count ?? encounterFlag.uses ?? encounterFlag.used ?? 1) || 1);
}

function getSecondWindHpThreshold(maxHP, rules = {}) {
  if (Number.isFinite(Number(rules.hpThresholdValue))) return Math.max(0, Number(rules.hpThresholdValue));
  const fraction = Number.isFinite(Number(rules.hpThresholdFraction)) ? Number(rules.hpThresholdFraction) : 0.5;
  return Math.floor(Math.max(0, Number(maxHP) || 0) * Math.max(0, fraction));
}

function getActionCost(rules = {}) {
  return String(rules.actionCost ?? rules.actionEconomy?.action ?? (rules.freeAction ? 'free' : 'swift')).toLowerCase();
}

export class SecondWindRules {
  static defaultConfig() {
    return {
      schemaVersion: 2,
      encounter: { uses: 1, ignoreCap: false },
      daily: { baseUses: 1, extraUseMultiplier: 0, flatBonus: 0 },
      healing: {
        mode: 'maxQuarterMaxHpOrConScore',
        hpFraction: 0.25,
        abilityScore: 'con',
        flatBonus: 0,
        multiplier: 1,
        minimum: 0
      },
      activation: { hpThresholdFraction: 0.5, allowAboveThreshold: false },
      actionEconomy: { action: 'swift', swiftActions: 1 },
      conditionTrack: { recoverySteps: 0 },
      postUse: {
        regainForcePower: false,
        grantMoveAction: false,
        grantMovement: false,
        grantStandardAction: false,
        grantSwiftAction: false,
        grantReaction: false
      },
      riders: []
    };
  }

  /**
   * Does this combatant represent this actor? Identity-aware for unlinked (synthetic) tokens: a token actor matches only its own
   * combatant (by token id), never another token of the same base actor. A linked or sidebar actor matches by actor id, except for
   * combatants whose token is explicitly unlinked (those are separate synthetic actors).
   */
  static combatantMatchesActor(combatant, actor) {
    if (!combatant || !actor) return false;
    if (combatant.actor === actor) return true;
    const actorTokenId = actor.isToken ? (actor.token?.id ?? actor.parent?.id ?? null) : null;
    if (actorTokenId) return (combatant.tokenId ?? combatant.token?.id) === actorTokenId;
    const cActorId = combatant.actor?.id ?? combatant.actor?._id ?? combatant.actorId;
    if (!cActorId || cActorId !== actor.id) return false;
    return combatant.token?.actorLink !== false && combatant.actor?.isToken !== true;
  }

  static findActorCombatant(actor, combat = game?.combat) {
    const list = combat?.combatants;
    if (!actor || !list) return null;
    const arr = Array.isArray(list) ? list : (typeof list.find === 'function' && typeof list.filter === 'function' ? list.filter(() => true) : Array.from(list));
    return arr.find((c) => SecondWindRules.combatantMatchesActor(c, actor)) ?? null;
  }

  /**
   * Spend the rule-supplied Second Wind action cost through the V2 action-economy tracker (FC-085, P5C-RATCHET-AMEND-27). The action-economy modules
   * are loaded here (combat layer) so the actor-engine orchestration gains no new upward dependency. No remaining action is refused in every
   * enforcement mode (the prior contract); policy refusal of the spend is honored. Free/passive costs spend nothing.
   * @returns {Promise<{ok:boolean, reason?:string, handle:object|null}>}
   */
  static async spendActionCost(actor, featRules = {}) {
    const [{ ActionEconomyConsumption }, { ActionEconomyPersistence }, { ActionEngine }] = await Promise.all([
      import('/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-consumption.js'),
      import('/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-persistence.js'),
      import('/systems/foundryvtt-swse/scripts/engine/combat/action/action-engine-v2.js')
    ]);
    const costType = ActionEconomyConsumption.normalizeActionType(getActionCost(featRules));
    if (costType === 'free' || costType === 'passive') return { ok: true, handle: null };
    if (costType !== 'reaction') {
      const preview = ActionEngine.previewConsume(ActionEconomyPersistence.getTurnState(actor, game.combat.id), ActionEngine.costForActionType(costType));
      if (preview?.allowed === false) return { ok: false, reason: `Cannot use Second Wind: no ${costType} action available`, handle: null };
    }
    const handle = await ActionEconomyConsumption.spend(actor, costType, { actionName: 'Second Wind', source: 'second-wind' });
    if (!handle || handle.allowed === false || handle.permitted === false) {
      return { ok: false, reason: `Cannot use Second Wind: the ${costType} action could not be spent`, handle: null };
    }
    return { ok: true, handle };
  }

  static canUseSecondWind(actor, options = {}, featRules = {}) {
    const heroicLevel = Number(actor.system?.heroicLevel ?? actor.system?.level ?? 0);
    const isHeroic = actor.type === 'character' || heroicLevel > 0;
    const canNonHeroicSecondWind = featRules.extraUseMultiplier > 0 || featRules.dailyUseBonus > 0 || featRules.allowNonHeroicUse === true;

    if (!isHeroic && !canNonHeroicSecondWind) {
      return { allowed: false, reason: `${actor.name} is not eligible to use Second Wind` };
    }

    const currentHP = SchemaAdapters.getHP(actor);
    const maxHP = SchemaAdapters.getMaxHP(actor);
    const threshold = getSecondWindHpThreshold(maxHP, featRules);
    const allowAboveThreshold = featRules.allowAboveHalfHp === true || featRules.allowAboveThreshold === true;
    if (currentHP > threshold && !allowAboveThreshold) {
      return { allowed: false, reason: `Second Wind may only be used at ${threshold} Hit Points or lower` };
    }

    const activeCombatId = game.combat?.started ? game.combat.id : null;
    const encounterFlag = actor.getFlag?.('foundryvtt-swse', 'secondWindEncounterUsed') ?? null;
    const encounterUseCap = Math.max(1, Number(featRules.encounterUses ?? featRules.encounterUseCap ?? 1) || 1);
    const encounterUsed = readEncounterUseCount(encounterFlag, activeCombatId);
    if (activeCombatId && encounterUsed >= encounterUseCap && !featRules.ignoreEncounterCap) {
      return { allowed: false, reason: `Second Wind can only be used ${encounterUseCap} time${encounterUseCap === 1 ? '' : 's'} per encounter` };
    }

    // FC-085 (P5C-RATCHET-AMEND-27): in a started combat Second Wind is a swift action taken on the character's OWN turn. The old
    // old per-combatant swift-resource read is removed (nothing ever set it, so every in-combat use was refused); action availability and cost
    // are enforced by the V2 action-economy tracker in applySecondWindImpl. Out of combat and validateCombat:false are unchanged.
    if (options.validateCombat !== false && game.combat?.started) {
      const mine = SecondWindRules.findActorCombatant(actor, game.combat);
      if (mine) {
        const actionCost = getActionCost(featRules);
        const swiftActions = Math.max(0, Number(featRules.swiftActions ?? featRules.actionEconomy?.swiftActions ?? (actionCost === 'swift' ? 1 : 0)) || 0);
        // A free-cost Second Wind (Fast Surge: "On your turn") is still taken on the character's own turn, but spends no action.
        if ((actionCost === 'swift' && swiftActions > 0) || actionCost === 'free') {
          const current = game.combat.combatant ?? null;
          if (!current) {
            return { allowed: false, reason: 'Second Wind cannot be taken while no combatant has the current turn' };
          }
          if (!SecondWindRules.combatantMatchesActor(current, actor)) {
            return { allowed: false, reason: 'Second Wind can only be taken on your own turn in combat' };
          }
        }
      }
    }

    return { allowed: true, reason: '' };
  }

  static calculateHealingAmount(maxHP, conScore, rules = {}) {
    const healing = rules.healing ?? {};
    const fraction = Number.isFinite(Number(rules.healingFraction ?? healing.hpFraction)) ? Number(rules.healingFraction ?? healing.hpFraction) : 0.25;
    const hpFractionAmount = Math.floor(Math.max(0, Number(maxHP) || 0) * Math.max(0, fraction));
    const abilityAmount = Math.max(0, Number(conScore) || 0);
    const mode = String(rules.healingMode ?? healing.mode ?? 'maxQuarterMaxHpOrConScore');

    let base;
    if (mode === 'hpFractionOnly') base = hpFractionAmount;
    else if (mode === 'abilityScoreOnly') base = abilityAmount;
    else if (mode === 'flatOnly') base = 0;
    else base = Math.max(hpFractionAmount, abilityAmount);

    const multiplier = Number.isFinite(Number(rules.healingMultiplier ?? healing.multiplier)) ? Number(rules.healingMultiplier ?? healing.multiplier) : 1;
    const minimum = clampNonNegativeNumber(rules.minimumHealing ?? healing.minimum, 0);
    return Math.max(minimum, Math.floor(base * multiplier));
  }

  /**
   * The ONE read of the actor facts Second Wind depends on (engine apply/reset and the progression mannequin all use it, so the three can never feed
   * the calculators different inputs). `conModOf(actor)` is the caller's canonical Constitution modifier read.
   * @returns {{isDroid:boolean, conScore:number, conMod:number, fortClassBonus:number, hasToughAsNails:boolean}}
   */
  static readInputs(actor, conModOf) {
    const isDroid = actor?.type === 'droid' || actor?.system?.isDroid === true;
    return {
      isDroid,
      conScore: isDroid ? 0 : Number(actor?.system?.derived?.attributes?.con?.total ?? actor?.system?.attributes?.con?.base ?? 10),
      conMod: isDroid ? 0 : conModOf(actor),
      fortClassBonus: Number(actor?.system?.defenses?.fortitude?.classBonus ?? 0),
      hasToughAsNails: actor?.items?.some?.((i) => i.type === 'talent' && i.name === 'Tough as Nails') === true,
    };
  }

  static calculateMaxUses(conMod, fortClassBonus, featRules = {}, hasToughAsNails = false) {
    const baseDailyUses = Number.isFinite(Number(featRules.dailyBaseUses))
      ? Math.max(1, Number(featRules.dailyBaseUses))
      : (HouseRuleService.isEnabled('secondWindWebEnhancement') ? Math.max(1, 1 + fortClassBonus + conMod) : 1);
    const flatBonus = Math.max(0, Number(featRules.dailyUseBonus ?? 0) || 0);
    const extraUseMultiplier = Number(featRules.extraUseMultiplier || 0) + (hasToughAsNails ? 1 : 0);
    return Math.max(1, baseDailyUses + flatBonus + (baseDailyUses * extraUseMultiplier));
  }

  static calculateConditionRecovery(featRules = {}, improvedHouseRule = false) {
    const houseRuleSteps = improvedHouseRule ? 1 : 0;
    const featSteps = Math.max(0, Number(featRules.conditionRecoverySteps || 0));
    return houseRuleSteps + featSteps;
  }

  static canUseEdgeOfExhaustion(actor) {
    const uses = actor.system.secondWind?.uses ?? 0;
    if (uses > 0) return { allowed: false, reason: 'Second Wind uses still available (not at edge of exhaustion)' };

    const isHeroic = actor.type === 'character' || (actor.type === 'npc' && actor.system.class);
    if (!isHeroic) return { allowed: false, reason: `${actor.name} is not heroic and cannot use Edge of Exhaustion` };

    const inCombat = game.combat?.combatants.some(c => c.actor?.id === actor.id);
    if (!inCombat) return { allowed: false, reason: 'Edge of Exhaustion can only be used in active combat' };

    const currentCT = Number(actor.system.conditionTrack?.current ?? 0);
    const conditionStepCap = ConditionTrackRules.getConditionStepCap();
    if (currentCT >= conditionStepCap) return { allowed: false, reason: 'Cannot accept condition penalty when already at helpless' };

    return { allowed: true, reason: '' };
  }
}
