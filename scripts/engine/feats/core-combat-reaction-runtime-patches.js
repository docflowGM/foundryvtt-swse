import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";

let registered = false;
let aooMapperPatched = false;

function normalizeKey(value) {
  return String(value ?? '')
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-zA-Z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
}

function actorItems(actor) {
  try {
    return Array.from(actor?.items ?? []);
  } catch (_err) {
    return [];
  }
}

function actorHasFeat(actor, featName) {
  const wanted = normalizeKey(featName);
  return actorItems(actor).some(item => item?.type === 'feat'
    && item?.system?.disabled !== true
    && normalizeKey(item?.name) === wanted);
}

function abilityMod(actor, ability) {
  const key = normalizeKey(ability);
  const aliases = {
    dexterity: ['dexterity', 'dex', 'dexterity-modifier', 'dex-modifier', 'dexmod'],
    strength: ['strength', 'str', 'strength-modifier', 'str-modifier', 'strmod']
  };
  const candidates = aliases[key] ?? [key];
  for (const candidate of candidates) {
    const normalized = normalizeKey(candidate);
    const values = [
      actor?.system?.abilities?.[normalized]?.mod,
      actor?.system?.abilities?.[normalized]?.modifier,
      actor?.system?.abilities?.[normalized]?.value,
      actor?.system?.abilities?.[candidate]?.mod,
      actor?.system?.abilities?.[candidate]?.modifier,
      actor?.system?.attributes?.[normalized]?.mod,
      actor?.system?.stats?.[normalized]?.mod
    ];
    for (const value of values) {
      const number = Number(value);
      if (Number.isFinite(number)) return number;
    }
  }
  return 0;
}

function hasReactionRule(actor, ruleKey) {
  const wanted = normalizeKey(ruleKey);
  return actorItems(actor).some(item => {
    const rules = item?.system?.abilityMeta?.reactionRules;
    if (!rules) return false;
    const list = Array.isArray(rules) ? rules : Object.values(rules).flat();
    return list.some(rule => normalizeKey(rule?.key ?? rule?.id ?? rule?.reactionKey ?? rule?.registryKey) === wanted);
  });
}

function hasRuleType(actor, type) {
  const wanted = String(type ?? '').toUpperCase();
  return actorItems(actor).some(item => Array.isArray(item?.system?.abilityMeta?.rules)
    && item.system.abilityMeta.rules.some(rule => String(rule?.type ?? '').toUpperCase() === wanted));
}

function actorHpValue(actor) {
  const candidates = [
    actor?.system?.attributes?.hp?.value,
    actor?.system?.health?.value,
    actor?.system?.hp?.value,
    actor?.system?.wounds?.hp?.value,
    actor?.system?.derived?.hp?.value
  ];
  for (const value of candidates) {
    const number = Number(value);
    if (Number.isFinite(number)) return number;
  }
  return null;
}

function getPropertyByPath(object, path) {
  if (!object || !path) return undefined;
  const getter = globalThis.foundry?.utils?.getProperty;
  if (typeof getter === 'function') return getter(object, path);
  return String(path).split('.').reduce((value, key) => value?.[key], object);
}

function updateHasHpChange(changes = {}) {
  const keys = [
    'system.attributes.hp.value',
    'system.health.value',
    'system.hp.value',
    'system.wounds.hp.value',
    'system.derived.hp.value'
  ];
  return keys.some(key => getPropertyByPath(changes, key) !== undefined);
}

function cleaveLimitForActor(actor) {
  return CoreCombatReactionFeatActions.hasGreatCleave(actor) ? 'unlimited' : 'oncePerRound';
}

function cleaveAlreadyUsed(context = {}, actor = null) {
  if (cleaveLimitForActor(actor) === 'unlimited') return false;
  return context.alreadyUsedThisRound === true || context.cleaveUsedThisRound === true;
}

function isAttackOfOpportunityAction(action) {
  return normalizeKey(action?.key ?? action?.id ?? action?.name ?? action?.system?.key) === 'attack-of-opportunity';
}

function stripReactionTags(tags = []) {
  return Array.from(new Set((Array.isArray(tags) ? tags : []).filter(tag => normalizeKey(tag) !== 'reaction').concat(['free', 'attackOfOpportunity'])));
}

function normalizeAttackOfOpportunityActionEconomy(action) {
  if (!isAttackOfOpportunityAction(action)) return action;
  const correctedText = 'Attack of Opportunity is a free action using a separate AoO pool. It does not consume reactions. GM/player confirms provocation, threatened square/reach, visibility, and weapon eligibility.';
  const correctedAdvanced = 'Manual/guided action: use the normal eligible-weapon attack workflow after the table confirms the provoking event and legal target. Attacks of opportunity are free actions, not reactions. Combat Reflexes increases attacks of opportunity per round by the Dexterity modifier and allows AoOs while flat-footed; it does not increase reactions. The normal one-AoO-per-provoking-action limit still applies.';

  if (action.system && typeof action.system === 'object') {
    return {
      ...action,
      system: {
        ...action.system,
        actionType: 'free',
        actionTypeRaw: 'free',
        cost: {},
        summary: 'Make a single immediate free attack when the GM determines a target provokes an attack of opportunity.',
        notes: correctedText,
        notesAdvanced: correctedAdvanced,
        tags: stripReactionTags(action.system.tags),
        actionCost: 'free',
        contextTags: stripReactionTags(action.system.contextTags),
        ruleData: {
          ...(action.system.ruleData ?? {}),
          attackOfOpportunity: true,
          actionEconomy: 'free',
          consumesReaction: false,
          reactionResource: null,
          reactionCost: 0,
          actionPool: 'attacksOfOpportunity',
          combatReflexesIncreasesReactionCapacity: false,
          combatReflexesIncreasesOpportunityAttackCapacity: true,
          doesNotConsumeReaction: true
        }
      }
    };
  }

  return {
    ...action,
    actionType: 'free',
    actionCost: 'free',
    actionTypeRaw: 'free',
    cost: {},
    notes: action.notes === undefined ? correctedText : correctedText,
    notesAdvanced: action.notesAdvanced === undefined ? correctedAdvanced : correctedAdvanced,
    contextTags: stripReactionTags(action.contextTags),
    ruleData: {
      ...(action.ruleData ?? {}),
      attackOfOpportunity: true,
      actionEconomy: 'free',
      consumesReaction: false,
      reactionResource: null,
      reactionCost: 0,
      actionPool: 'attacksOfOpportunity',
      combatReflexesIncreasesReactionCapacity: false,
      combatReflexesIncreasesOpportunityAttackCapacity: true,
      doesNotConsumeReaction: true
    }
  };
}

function patchAttackOfOpportunityActionMapping() {
  if (aooMapperPatched) return;
  const Mapper = globalThis.CombatActionsMapper ?? globalThis.window?.CombatActionsMapper;
  if (!Mapper) return;
  aooMapperPatched = true;

  if (typeof Mapper._normalizeAction === 'function') {
    const originalNormalizeAction = Mapper._normalizeAction.bind(Mapper);
    Mapper._normalizeAction = function swseNormalizeAoOAction(item) {
      return normalizeAttackOfOpportunityActionEconomy(originalNormalizeAction(item));
    };
  }

  if (typeof Mapper._ensureCoreManualCombatActions === 'function') {
    const originalEnsureCoreManualCombatActions = Mapper._ensureCoreManualCombatActions.bind(Mapper);
    Mapper._ensureCoreManualCombatActions = function swseEnsureAoOActionEconomy(actions = []) {
      return originalEnsureCoreManualCombatActions(actions).map(action => normalizeAttackOfOpportunityActionEconomy(action));
    };
  }

  if (Array.isArray(Mapper._combatActions)) {
    Mapper._combatActions = Mapper._combatActions.map(action => normalizeAttackOfOpportunityActionEconomy(action));
  }
}

async function postCleaveAvailableMessage({ attacker, target, context = {} }) {
  if (!attacker || !target) return null;
  const actorName = attacker.name ?? 'Actor';
  const targetName = target.name ?? 'target';
  const limitText = CoreCombatReactionFeatActions.hasGreatCleave(attacker)
    ? 'Great Cleave removes the normal once-per-round Cleave limit.'
    : 'Cleave can normally be used once per round.';
  return SWSEChat.postHTML({ speaker: ChatMessage.getSpeaker?.({ actor: attacker }) ?? { alias: actorName }, content: `<div class="swse-chat-card swse-cleave-prompt"><h3>Cleave Available</h3><p><strong>${actorName}</strong> reduced <strong>${targetName}</strong> to 0 HP. You may make one immediate extra melee attack against a different opponent within reach using the same weapon and attack bonus.</p><p><em>${limitText} GM/player activation: choose a valid target and roll the extra attack manually if applicable.</em></p></div>`, flags: {
      'foundryvtt-swse': {
        cleavePrompt: true,
        greatCleave: CoreCombatReactionFeatActions.hasGreatCleave(attacker),
        actorId: attacker.id ?? attacker._id ?? null,
        targetId: target.id ?? target._id ?? null,
        context
      }
    } });
}

// The Cleave drop window emits this card when Cleave becomes AVAILABLE (trigger targetDroppedToZero), before the player has chosen to use it.
// The printed trigger is "immediately after you use the Cleave Feat" (Unknown Regions p.24), so the card must not say Cleave was used then.
function frighteningCleaveLead(actorName, context = {}) {
  return context?.trigger === 'targetDroppedToZero'
    ? `<strong>${actorName}</strong> may use Cleave. If Cleave is used, then immediately after:`
    : `<strong>${actorName}</strong> used Cleave.`;
}

async function postFrighteningCleaveMessage({ actor, context = {} }) {
  if (!actor || !CoreCombatReactionFeatActions.hasFrighteningCleave(actor)) return null;
  const actorName = actor.name ?? 'Actor';
  return SWSEChat.postHTML({ speaker: ChatMessage.getSpeaker?.({ actor }) ?? { alias: actorName }, content: `<div class="swse-chat-card swse-frightening-cleave-prompt"><h3>Frightening Cleave</h3><p>${frighteningCleaveLead(actorName, context)} Each enemy within 6 squares and line of sight takes a stacking -1 mind-affecting penalty to Reflex Defense, attack rolls, and skill checks against ${actorName} until the end of the encounter, to a maximum penalty of -5.</p><p><em>Nothing has been applied automatically: the player/GM applies the penalty at the table to the eligible enemies (positioning and line of sight are table-adjudicated).</em></p></div>`, flags: {
      'foundryvtt-swse': {
        frighteningCleavePrompt: true,
        actorId: actor.id ?? actor._id ?? null,
        context
      }
    } });
}

function findEligibleCleaveAttackers(target, context = {}) {
  const explicitAttacker = context.attacker ?? context.sourceActor ?? context.actor ?? null;
  if (explicitAttacker && CoreCombatReactionFeatActions.canUseCleave(explicitAttacker, { ...context, targetDropped: true, targetReducedToZero: true })) {
    return [explicitAttacker];
  }
  return [];
}

function emitCleaveUsed(actor, context = {}) {
  if (!actor) return;
  const event = {
    actor,
    sourceActor: actor,
    limit: cleaveLimitForActor(actor),
    greatCleave: CoreCombatReactionFeatActions.hasGreatCleave(actor),
    frighteningCleave: CoreCombatReactionFeatActions.hasFrighteningCleave(actor),
    ...context
  };
  Hooks.callAll?.('swse.cleaveUsed', event);
  if (CoreCombatReactionFeatActions.hasFrighteningCleave(actor)) {
    const rider = CoreCombatReactionFeatActions.getFrighteningCleaveRider(actor, event);
    Hooks.callAll?.('swse.frighteningCleaveAvailable', { actor, rider, context: event });
    if (event.postFrighteningCleaveChat !== false) postFrighteningCleaveMessage({ actor, context: event });
  }
}

function emitTargetDropped(target, context = {}) {
  if (!target) return;
  const event = {
    target,
    targetActor: target,
    previousHp: context.previousHp ?? null,
    currentHp: context.currentHp ?? actorHpValue(target),
    source: context.source ?? 'CoreCombatReactionFeatActions',
    ...context
  };
  Hooks.callAll?.('swse.targetDroppedToZero', event);
  Hooks.callAll?.('swse.targetDropped', event);
  for (const attacker of findEligibleCleaveAttackers(target, event)) {
    const cleaveEvent = { attacker, actor: attacker, target, context: event, limit: cleaveLimitForActor(attacker) };
    Hooks.callAll?.('swse.cleaveAvailable', cleaveEvent);
    emitCleaveUsed(attacker, { ...event, target, trigger: 'targetDroppedToZero' });
    if (event.postChat !== false) postCleaveAvailableMessage({ attacker, target, context: event });
  }
}

export class CoreCombatReactionFeatActions {
  static hasCleave(actor) {
    return actorHasFeat(actor, 'cleave') || hasReactionRule(actor, 'cleaveExtraAttack');
  }

  static hasGreatCleave(actor) {
    return actorHasFeat(actor, 'great cleave') || hasRuleType(actor, 'EXTRA_ATTACK_LIMIT_OVERRIDE');
  }

  static hasFrighteningCleave(actor) {
    return actorHasFeat(actor, 'frightening cleave') || hasRuleType(actor, 'CLEAVE_RIDER_EFFECT');
  }

  static hasCombatReflexes(actor) {
    return actorHasFeat(actor, 'combat reflexes')
      || hasRuleType(actor, 'ATTACK_OF_OPPORTUNITY_CAPACITY_OVERRIDE')
      || hasRuleType(actor, 'REACTION_CAPACITY_OVERRIDE');
  }

  static getAttacksOfOpportunityPerRound(actor) {
    const base = 1;
    if (!this.hasCombatReflexes(actor)) return base;
    return Math.max(base, base + Math.max(0, abilityMod(actor, 'dexterity')));
  }

  static getReactionMax() {
    return Number.MAX_SAFE_INTEGER;
  }

  static getReactionLimitPolicy() {
    return {
      limitBasis: 'trigger',
      perRoundLimit: false,
      oneReactionPerTrigger: true,
      combatReflexesDoesNotModifyReactions: true
    };
  }

  static canMakeOpportunityAttackWhileFlatFooted(actor) {
    return this.hasCombatReflexes(actor);
  }

  static canUseCleave(actor, context = {}) {
    if (!this.hasCleave(actor)) return false;
    if (cleaveAlreadyUsed(context, actor)) return false;
    const attackType = normalizeKey(context.attackType ?? context.rangeType ?? '');
    if (attackType && attackType !== 'melee') return false;
    if (context.targetReducedToZero === false || context.targetDropped === false) return false;
    if (context.sameTarget === true) return false;
    if (context.targetWithinReach === false) return false;
    return true;
  }

  static getCleaveLimit(actor) {
    return cleaveLimitForActor(actor);
  }

  static describeCleave(actor, context = {}) {
    const available = this.canUseCleave(actor, context);
    const limit = cleaveLimitForActor(actor);
    return {
      available,
      label: limit === 'unlimited' ? 'Great Cleave: Extra Melee Attack' : 'Cleave: Extra Melee Attack',
      oncePerRound: limit !== 'unlimited',
      unlimitedPerRound: limit === 'unlimited',
      sameWeapon: true,
      sameAttackBonus: true,
      targetMustBeDifferent: true,
      targetMustBeWithinReach: true,
      frighteningCleave: this.hasFrighteningCleave(actor),
      reason: available
        ? 'Cleave is available.'
        : 'Cleave is unavailable for the supplied context.'
    };
  }

  static getFrighteningCleaveRider(actor, context = {}) {
    if (!this.hasFrighteningCleave(actor)) return null;
    return {
      label: 'Frightening Cleave',
      source: 'Frightening Cleave',
      actor,
      rangeSquares: 6,
      requiresLineOfSight: true,
      targets: 'enemies',
      mindAffecting: true,
      penalty: -1,
      stackLimit: -5,
      duration: 'encounter',
      appliesTo: ['defense.reflex', 'attack', 'skillChecksAgainstSource'],
      context
    };
  }

  static notifyCleaveUsed(actor, context = {}) {
    emitCleaveUsed(actor, context);
  }

  static notifyTargetDropped(target, context = {}) {
    emitTargetDropped(target, context);
  }
}

function registerCleaveHpHooks() {
  Hooks.on('updateActor', (actor, changes = {}, options = {}, userId) => {
    // F-FEA-006: updateActor fires on every client and this watcher posts chat cards; only the originating client reports the drop.
    if (userId !== undefined && userId !== game.user?.id) return;
    if (options?.swseSkipCleaveHpWatcher === true) return;
    if (!updateHasHpChange(changes)) return;
    const previousHp = Number(options?.swsePreviousHp ?? options?.previousHp ?? options?.oldHp);
    const currentHp = actorHpValue(actor);
    if (!Number.isFinite(currentHp)) return;
    const hadPositiveHp = Number.isFinite(previousHp) ? previousHp > 0 : true;
    if (hadPositiveHp && currentHp <= 0) {
      emitTargetDropped(actor, {
        previousHp: Number.isFinite(previousHp) ? previousHp : null,
        currentHp,
        attacker: options?.attacker ?? options?.sourceActor ?? null,
        attackType: options?.attackType,
        weapon: options?.weapon,
        source: 'updateActor.hpWatcher',
        postChat: options?.postCleaveChat,
        postFrighteningCleaveChat: options?.postFrighteningCleaveChat
      });
    }
  });

  Hooks.on('swse.damageApplied', (event = {}) => {
    const target = event.targetActor ?? event.target ?? event.actor ?? null;
    const previousHp = Number(event.previousHp ?? event.beforeHp ?? event.hpBefore);
    const currentHp = Number(event.currentHp ?? event.afterHp ?? event.hpAfter ?? actorHpValue(target));
    if (!target || !Number.isFinite(currentHp)) return;
    if ((Number.isFinite(previousHp) ? previousHp > 0 : true) && currentHp <= 0) {
      emitTargetDropped(target, {
        ...event,
        target,
        previousHp: Number.isFinite(previousHp) ? previousHp : null,
        currentHp,
        source: 'swse.damageApplied'
      });
    }
  });
}

export function registerCoreCombatReactionRuntimePatches() {
  if (registered) return;
  registered = true;

  patchAttackOfOpportunityActionMapping();
  Hooks.once?.('ready', () => patchAttackOfOpportunityActionMapping());
  registerCleaveHpHooks();

  globalThis.SWSE ??= {};
  globalThis.SWSE.CoreCombatReactionFeatActions = CoreCombatReactionFeatActions;
  if (globalThis.game?.swse) game.swse.CoreCombatReactionFeatActions = CoreCombatReactionFeatActions;
}

export default registerCoreCombatReactionRuntimePatches;
