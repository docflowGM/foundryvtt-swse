// ============================================
// FILE: rolls/skills.js
// Skill check rolling using unified RollCore pipeline
// ============================================

import { SkillEnforcementEngine } from "/systems/foundryvtt-swse/scripts/engine/skills/skill-enforcement-engine.js";
import { beginSkillEncounterUse } from "/systems/foundryvtt-swse/scripts/engine/skills/skill-encounter-use.js";
import { RollCore } from "/systems/foundryvtt-swse/scripts/engine/roll/roll-core.js";
import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";
import { swseLogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
// PHASE 5: Import species reroll handler for skill reroll integration
import { SpeciesRerollHandler } from "/systems/foundryvtt-swse/scripts/species/species-reroll-handler.js";
import { SkillFeatResolver } from "/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js";
import { RageEngine } from "/systems/foundryvtt-swse/scripts/engine/species/rage-engine.js";
import { showRollModifiersDialog } from "/systems/foundryvtt-swse/scripts/rolls/roll-config.js";
import { ImplantEffectRules } from "/systems/foundryvtt-swse/scripts/engine/implants/ImplantEffectRules.js";
import { TeamFeatRuntime } from "/systems/foundryvtt-swse/scripts/engine/feats/team-feat-runtime-patches.js";
import { resolveEquipmentForSkillUse } from "/systems/foundryvtt-swse/scripts/engine/equipment/equipment-skill-hook-resolver.js";
import { shaperLoreBonus } from "/systems/foundryvtt-swse/scripts/engine/skills/class-shaper-lore.js";
import { authoritativeSkillCheckMessage, markSkillCheckResultConsumed, postSkillChallengeReviewForResult } from "/systems/foundryvtt-swse/scripts/engine/skills/skill-check-result.js";
import { resolveSkillCheckLedger } from "/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-ledger.js";
import { spendMasterOfMovement } from "/systems/foundryvtt-swse/scripts/engine/combat/class-master-of-movement.js";
import { observedSkillBonus, observedSkillRerolls, soleTargetedActor } from "/systems/foundryvtt-swse/scripts/engine/combat/class-target-observation.js";
import { canMasterSaboteurReroll } from "/systems/foundryvtt-swse/scripts/engine/combat/class-master-saboteur-reroll.js";
import { resolveSaboteurSkillUse } from "/systems/foundryvtt-swse/scripts/engine/progression/utils/saboteur-quick-sabotage.js";
import { HouseRuleService } from "/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js";


const ATHLETICS_COMPONENT_KEYS = ['acrobatics', 'climb', 'jump', 'swim'];

function athleticsConsolidationActive() {
  return HouseRuleService.getBoolean('athleticsConsolidation', false);
}

function isAthleticsComponentKey(skillKey) {
  return ATHLETICS_COMPONENT_KEYS.includes(String(skillKey ?? '').toLowerCase());
}

function readDerivedSkill(derivedSkills, skillKey) {
  if (Array.isArray(derivedSkills?.list)) return derivedSkills.list.find((row) => row?.key === skillKey);
  return derivedSkills?.[skillKey];
}

function actorHasFeat(actor, featName) {
  const wanted = String(featName ?? '').trim().toLowerCase();
  try {
    return Array.from(actor?.items ?? []).some(item => item?.type === 'feat' && item?.system?.disabled !== true && String(item?.name ?? '').trim().toLowerCase() === wanted);
  } catch (_err) {
    return false;
  }
}

function normalizeUseKey(value = '') {
  return String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function buildSkillResultRiders(actor, effectiveSkillKey, rollTotal, skillContext = {}) {
  const riders = [];
  const useKey = normalizeUseKey(skillContext.useKey ?? skillContext.extraUseId ?? skillContext.skillUse?.key ?? skillContext.skillUse?.id ?? '');
  const isScavengeUse = useKey === 'scavenge-building-materials'
    || useKey === 'perception-scavenge-building-materials'
    || useKey === 'scavenger-scavenge-building-materials';
  if (effectiveSkillKey === 'perception' && actorHasFeat(actor, 'Scavenger') && isScavengeUse) {
    const credits = Math.max(0, Number(rollTotal) || 0) * 30;
    riders.push({
      id: 'scavenger-scavenged-materials-value',
      label: 'Scavenger',
      text: `Scavenged raw materials worth ${credits} credits.`,
      value: credits,
      unit: 'credits',
      gmArbitrated: true
    });
  }
  return riders;
}

function buildAthleticsRollSkill(actor, derivedSkills = {}) {
  const systemSkills = actor?.system?.skills ?? {};
  const derivedAthletics = readDerivedSkill(derivedSkills, 'athletics') ?? {};
  const systemAthletics = systemSkills.athletics ?? {};
  const componentRows = ATHLETICS_COMPONENT_KEYS.map((key) => ({
    key,
    system: systemSkills[key] ?? {},
    derived: readDerivedSkill(derivedSkills, key) ?? {}
  }));
  const selectedAbility = systemAthletics.selectedAbility
    || derivedAthletics.selectedAbility
    || derivedAthletics.ability
    || 'dex';
  const componentTotals = componentRows
    .map(({ system, derived }) => Number(derived?.total ?? system?.total))
    .filter(Number.isFinite);
  const abilityMod = Number.isFinite(Number(derivedAthletics.abilityMod))
    ? Number(derivedAthletics.abilityMod)
    : Number(actor?.system?.derived?.attributes?.[selectedAbility]?.mod ?? 0) || 0;
  const halfLevel = Number(actor?.system?.derived?.identity?.halfLevel ?? Math.floor((Number(actor?.system?.level) || 1) / 2)) || 0;
  const trained = systemAthletics.trained === true || derivedAthletics.trained === true || componentRows.some(({ system, derived }) => system?.trained === true || derived?.trained === true);
  const focused = systemAthletics.focused === true || derivedAthletics.focused === true || componentRows.some(({ system, derived }) => system?.focused === true || derived?.focused === true);
  const miscMod = Number.isFinite(Number(systemAthletics.miscMod))
    ? Number(systemAthletics.miscMod)
    : componentRows.reduce((sum, { system }) => sum + (Number(system?.miscMod) || 0), 0);
  const fallbackTotal = abilityMod + halfLevel + (trained ? 5 : 0) + (focused ? 5 : 0) + miscMod;
  const total = Number.isFinite(Number(derivedAthletics.total))
    ? Number(derivedAthletics.total)
    : (componentTotals.length ? Math.max(...componentTotals) : fallbackTotal);

  const skill = {
    ...systemAthletics,
    label: systemAthletics.label ?? derivedAthletics.label ?? 'Athletics',
    selectedAbility,
    trained,
    focused,
    miscMod,
    total
  };
  const derivedSkill = {
    ...derivedAthletics,
    key: 'athletics',
    label: 'Athletics',
    selectedAbility,
    ability: selectedAbility,
    abilityMod,
    halfLevel,
    trained,
    focused,
    total
  };
  return { skill, derivedSkill };
}

/**
 * Phase 5D-I-D-A1: equipment / weapon-carried modifiers of this skill use (EquipmentSkillHookResolver is the only authority).
 * The derived skill total never includes them (nothing else reads item skillHooks), so adding them here cannot double count.
 * A hook that needs the object it concerns (the weapon being concealed / used to snipe) or a terrain is only applied when the caller states it; a guarded
 * prompt asks the owner once, and an unanswered / unavailable prompt applies nothing (never a guess).
 */
const escapeHtml = (value) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

async function resolveEquipmentSkillModifiers(actor, effectiveSkillKey, skillContext) {
  const empty = { modifiers: [], skipped: [], notes: [] };
  try {
    const skillUse = skillContext.skillUse ?? {};
    const resolve = () => resolveEquipmentForSkillUse(actor, skillUse, { skill: effectiveSkillKey, context: skillContext });
    let state = resolve();
    const needsContext = state.skippedSkillModifiers.filter((entry) => ['item-context-missing', 'terrain-unstated'].includes(entry.reason));
    if (needsContext.length && skillContext.skipEquipmentSkillPrompt !== true && actor?.isOwner && typeof Dialog?.prompt === 'function') {
      const offered = offeredEquipmentSkillContext(needsContext);
      const answers = await promptForEquipmentSkillContext(offered);
      if (answers) {
        // only what was offered is accepted: an item id that is not one of the candidates, or a terrain that was not an option, is ignored
        if (answers.hookItemId && !skillContext.hookItemId && offered.items.some((e) => String(e.itemId) === String(answers.hookItemId))) skillContext.hookItemId = answers.hookItemId;
        if (answers.terrain && !skillContext.terrain && offered.terrains.includes(answers.terrain)) skillContext.terrain = answers.terrain;
        state = resolve();
      }
    }
    const notes = state.skippedSkillModifiers.filter((e) => ['item-context-missing', 'terrain-unstated'].includes(e.reason)).map((e) => `${e.label}: ${e.value > 0 ? '+' : ''}${e.value} not applied (${e.reason === 'terrain-unstated' ? 'terrain not stated' : 'no item selected'})`);
    return { modifiers: state.skillModifiers, skipped: state.skippedSkillModifiers, notes };
  } catch (err) {
    swseLogger.warn('Equipment skill modifiers failed; continuing without them.', err);
    return empty;
  }
}

function offeredEquipmentSkillContext(needed) {
  const items = [...new Map(needed.filter((e) => e.reason === 'item-context-missing').map((e) => [String(e.itemId), e])).values()];
  const terrains = [...new Set(needed.filter((e) => e.reason === 'terrain-unstated').flatMap((e) => e.terrainOptions ?? []))];
  return { items, terrains };
}

async function promptForEquipmentSkillContext({ items, terrains }) {
  const itemOptions = items.map((e) => `<option value="${escapeHtml(e.itemId)}">${escapeHtml(e.label)}</option>`).join('');
  const terrainOptions = terrains.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(String(t).replace(/^./, (c) => c.toUpperCase()))}</option>`).join('');
  const content = `<form class="swse-equipment-skill-prompt">
    ${items.length ? `<label>Which item does this check concern (concealed object / sniping weapon)? <select name="hookItemId"><option value="">None of these</option>${itemOptions}</select></label>` : ''}
    ${terrains.length ? `<label>Terrain <select name="terrain"><option value="">Other / not applicable</option>${terrainOptions}</select></label>` : ''}
  </form>`;
  try {
    return await Dialog.prompt({
      title: 'Equipment Bonuses',
      content,
      label: 'Apply',
      callback: (html) => {
        const root = html?.[0] ?? html;
        return { hookItemId: root?.querySelector?.('[name="hookItemId"]')?.value || null, terrain: root?.querySelector?.('[name="terrain"]')?.value || null };
      },
      rejectClose: false
    });
  } catch (_err) { return null; }
}

export async function rollSkill(actor, skillKey, options = {}) {
  const utils = game.swse.utils;
  const athleticsOn = athleticsConsolidationActive();
  const requestedSkillKey = String(skillKey ?? '').trim();
  const effectiveSkillKey = athleticsOn && isAthleticsComponentKey(requestedSkillKey) ? 'athletics' : requestedSkillKey;

  const derivedSkills = actor.system.derived?.skills;
  let derivedSkill = readDerivedSkill(derivedSkills, effectiveSkillKey);

  let skill = actor.system.skills?.[effectiveSkillKey];
  if (!skill && athleticsOn && effectiveSkillKey === 'athletics') {
    const athletics = buildAthleticsRollSkill(actor, derivedSkills);
    skill = athletics.skill;
    derivedSkill = athletics.derivedSkill;
  }
  if (!skill) {
    ui.notifications.warn(`Skill ${effectiveSkillKey} not found in system`);
    return null;
  }

  const skillConfig = CONFIG?.SWSE?.skills?.[effectiveSkillKey] ?? (effectiveSkillKey === 'athletics' ? { label: 'Athletics', name: 'Athletics', ability: 'dex' } : {});
  const abilityKey = derivedSkill?.ability || derivedSkill?.selectedAbility || skill.selectedAbility || skillConfig?.ability || 'str';
  const abilityMod = Number.isFinite(Number(derivedSkill?.abilityMod))
    ? Number(derivedSkill.abilityMod)
    : Number(actor.system?.derived?.attributes?.[abilityKey]?.mod ?? 0) || 0;
  const halfLevel = Number(actor.system?.derived?.identity?.halfLevel ?? Math.floor((Number(actor.system?.level) || 1) / 2)) || 0;
  const fallbackTotal = abilityMod
    + halfLevel
    + (skill.trained ? 5 : 0)
    + (skill.focused ? 5 : 0)
    + (Number(skill.miscMod) || 0);
  const canonicalTotal = Number.isFinite(Number(derivedSkill?.total)) ? Number(derivedSkill.total) : fallbackTotal;

  // The one permission authority (SkillEnforcementEngine): considered-trained, trained-only skills and applications, retry, and Take 10/20
  // legality with declared circumstances (options.facts) and published exceptions.
  const requestedCheckMode = String(options?.checkMode || (options?.take20 === true ? 'take20' : options?.take10 === true ? 'take10' : 'roll')).toLowerCase();
  const permission = SkillEnforcementEngine.evaluate({
    actor,
    skillKey: effectiveSkillKey,
    actionType: requestedCheckMode === 'take10' || requestedCheckMode === 'take20' ? requestedCheckMode : 'check',
    context: { skillDef: skillConfig || {}, skillUse: options?.skillUse ?? null, facts: options?.facts ?? {}, retryAttempt: options?.retryAttempt === true, aidAnother: options?.aidAnother === true }
  });

  if (!permission.allowed) {
    ui.notifications.warn(`${permission.reason}`);
    return null;
  }

  const skillContext = {
    ...(options || {}),
    skillKey: effectiveSkillKey,
    skillUse: options?.skillUse ?? null,
    useKey: options?.useKey ?? options?.skillUse?.key ?? null
  };
  skillContext.contextFlags = RageEngine.getSkillContextFlags(actor, skillContext.contextFlags ?? skillContext.flags ?? []);
  skillContext.flags = skillContext.contextFlags;

  try {
    Object.assign(skillContext, await TeamFeatRuntime.promptForTeamFeatAllyCounts(actor, effectiveSkillKey, skillContext));
  } catch (err) {
    swseLogger.warn('Team feat prompt failed; continuing with base Team Feat bonuses only.', err);
  }

  const forcePointDieUpgrade = SkillFeatResolver.getForcePointDieUpgrade(actor, effectiveSkillKey, skillContext);
  if (forcePointDieUpgrade) skillContext.forcePointDieUpgrade = forcePointDieUpgrade;

  const featSkillBonuses = SkillFeatResolver.getSkillCheckBonuses(actor, effectiveSkillKey, skillContext);
  const equipmentSkill = await resolveEquipmentSkillModifiers(actor, effectiveSkillKey, skillContext);
  // Shaper Lore is situational: the GM/player must identify this as a check
  // regarding a biotech device. Never grant it to every check of this skill.
  const shaperLore = shaperLoreBonus(actor,effectiveSkillKey,{
    biotechDevice:options?.biotechDevice === true,
  });
  // Targeted Suspect is opt-in for the designated suspect: the player/GM states the check concerns the observed opponent.
  // Score (Charlatan) uses the same designation: Deception against the observed target rolls two d20s and keeps the better.
  const observedTargetActor = options?.observedTarget === true ? (options?.targetActor ?? soleTargetedActor()) : null;
  const observedSuspect = observedTargetActor ? observedSkillBonus(actor, effectiveSkillKey, observedTargetActor) : 0;
  const observedScoreReroll = observedTargetActor !== null && String(options?.checkMode || 'roll').toLowerCase() === 'roll'
    && observedSkillRerolls(actor, effectiveSkillKey, observedTargetActor);
  const skillCheckMode = requestedCheckMode;
  const keepBetterSource = skillCheckMode === 'roll' && typeof options?.keepBetterSource === 'string' && options.keepBetterSource.trim()
    ? options.keepBetterSource.trim() : null;
  const skillTakeXValue = skillCheckMode === 'take20' ? 20 : skillCheckMode === 'take10' ? 10 : 10;
  const skillIsTakeX = skillCheckMode === 'take10' || skillCheckMode === 'take20';

  // A real class-owned Master Saboteur rolls two d20s and retains the better
  // die. Use one canonical RollCore invocation so all normal modifiers,
  // equipment hooks, Force Point spending and the chat card apply ONCE.
  // The published skill-use identity gates this, not arbitrary options.
  const saboteurUse = effectiveSkillKey === 'mechanics'
    ? resolveSaboteurSkillUse(skillContext.skillUse) : null;
  const masterSaboteurDice = skillCheckMode === 'roll' && saboteurUse
    && canMasterSaboteurReroll(actor, saboteurUse.application);
  const masterSaboteurEvidence = masterSaboteurDice
    ? { source: 'Saboteur — Master Saboteur', application: saboteurUse.application, dice: '2d20kh1' }
    : null;

  // Once-per-encounter exceptions reported by the permission gate (Quick Skill): refuse a second use, record BEFORE rolling, release if the
  // check does not complete (the use is never consumed by a rejected or failed check).
  const encounterUse = await beginSkillEncounterUse({ actor, permission });
  if (!encounterUse.ok) {
    ui.notifications.warn(encounterUse.reason);
    return null;
  }
  // Melee Duelist — Master of Movement: one use buys a single Jump or Acrobatics reroll (keep the better). Committed before the roll,
  // refunded if the roll fails. The check is matched by the skill the player requested, not the consolidated Athletics key.
  let masterOfMovement = null;
  if (options?.masterOfMovementReroll === true) {
    try {
      masterOfMovement = await spendMasterOfMovement({ actor, choice: 'reroll', requestedSkillKey, checkMode: skillCheckMode });
    } catch (error) {
      await encounterUse.release();
      ui.notifications.warn(error.message);
      return null;
    }
  }

  const domain = `skill.${effectiveSkillKey}`;
  // Skill Engine V2: ONE resolution of the check's bonus. Static contributions (derived receipts) and roll-time contributions are stacked
  // together by the skill ledger over the shared stacking authority; nothing is added outside it.
  const rollTimeContributions = [
    ...featSkillBonuses.bonuses.map((b) => ({ sourceId: b.sourceId, ruleId: b.rule?.id ?? b.id ?? null, sourceName: b.sourceName, type: b.type, value: Number(b.value), origin: 'featRoll' })),
    ...equipmentSkill.modifiers.map((m) => ({ sourceId: String(m.itemId ?? m.source), ruleId: m.ruleId, sourceName: m.label, type: m.type, value: Number(m.value), origin: 'equipment', application: m.useKey ?? null })),
    { sourceId: 'shaper-lore', sourceName: 'Shaper Lore', type: 'untyped', value: Number(shaperLore || 0), origin: 'classRider' },
    { sourceId: 'targeted-suspect', sourceName: 'Targeted Suspect', type: 'untyped', value: Number(observedSuspect || 0), origin: 'classRider' },
    { sourceId: 'custom', sourceName: 'Custom modifier', type: 'untyped', value: Number(options?.customModifier || 0), origin: 'custom' }
  ];
  const checkLedger = resolveSkillCheckLedger({
    target: domain,
    staticContributions: Array.isArray(derivedSkill?.contributions) ? derivedSkill.contributions : null,
    fallbackTotal: canonicalTotal,
    rollTime: rollTimeContributions
  });
  const ledgerSum = (origin) => checkLedger.entries.filter((e) => e.origin === origin).reduce((n, e) => n + e.effectiveValue, 0);
  featSkillBonuses.total = ledgerSum('featRoll');
  equipmentSkill.total = ledgerSum('equipment');
  const rollResult = await RollCore.execute({
    actor,
    domain,
    baseBonus: checkLedger.total,
    rollOptions: {
      baseDice: masterSaboteurDice ? '2d20kh1' : '1d20',
      // Score and Master of Movement use the same keep-better primitive (two d20s, keep the higher)
      ...((observedScoreReroll || masterOfMovement) ? { baseDice: '2d20kh1' } : {}),
      // A caller-owned "roll twice, keep the better result" (talents such as Difficult to Sense) uses the same primitive: one
      // canonical check with two d20s, never two separately-computed totals.
      ...(keepBetterSource ? { baseDice: '2d20kh1' } : {}),
      useForce: options?.useForcePoint === true,
      forcePointDieUpgradeSteps: forcePointDieUpgrade?.steps ?? 0,
      forcePointDieUpgradeSource: forcePointDieUpgrade?.source ?? null,
      isTakeX: skillIsTakeX,
      takeXValue: skillTakeXValue,
      skipStaticModifiers: true
    },
    context: {
      skillKey: effectiveSkillKey,
      trained: permission.trained === true,
      skillUse: skillContext.skillUse,
      useKey: skillContext.useKey,
      // Verified Block/Deflect reaction evidence and the player's temporary-point choice (never trusted without re-verification in ForcePointsService)
      reactionEvent: options?.reactionEvent ?? null,
      useTemporaryForcePoint: options?.useTemporaryForcePoint === true,
      masterSaboteur: masterSaboteurEvidence,
      featSkillBonuses: featSkillBonuses.bonuses,
      equipmentSkillModifiers: equipmentSkill.modifiers,
      shaperLoreBonus: shaperLore,
      observedSuspectBonus: observedSuspect,
      observedScoreReroll,
      biotechDevice:options?.biotechDevice === true,
      teamFeatAllyCounts: skillContext.teamFeatAllyCounts ?? null,
      forcePointDieUpgrade: forcePointDieUpgrade ?? null,
      checkMode: skillCheckMode,
      takeXValue: skillIsTakeX ? skillTakeXValue : null
    }
  }).catch(async (error) => {
    await masterOfMovement?.refund(); // a thrown roll never keeps the spent use
    await encounterUse.release();
    throw error;
  });

  if (!rollResult.success) {
    await masterOfMovement?.refund();
    await encounterUse.release();
    ui.notifications.error(`Skill roll failed: ${rollResult.error}`);
    return null;
  }

  const skillLabel = skill.label || utils?.string?.capitalize?.(effectiveSkillKey) || String(effectiveSkillKey || 'Skill').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[\-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  let chatRoll = rollResult.roll;
  if (!chatRoll && rollResult.isTakeX) {
    chatRoll = await new Roll(String(rollResult.finalTotal), actor.getRollData?.() ?? {}).evaluate({ async: true });
  }
  if (chatRoll) {
    const total = chatRoll?.total ?? rollResult.finalTotal ?? 'unknown';
    const resultRiders = buildSkillResultRiders(actor, effectiveSkillKey, total, skillContext);
    const resultRiderText = resultRiders.length ? ` ${resultRiders.map(rider => rider.text).join(' ')}` : '';
    const flavor = `${actor.name} used ${skillLabel} and got ${total}.${shaperLore ? ` Shaper Lore +${shaperLore} (biotech device).` : ""}${resultRiderText}${masterSaboteurDice ? ' Master Saboteur: rolled twice, kept the higher d20.' : ''}${keepBetterSource ? ` ${keepBetterSource}: rolled twice, kept the higher d20.` : ''}`;
    const sourcePrefix = typeof options?.sourceName === 'string' && options.sourceName.trim() ? `${options.sourceName.trim()} — ` : '';

    // A Take 10 / Take 20 result has no die to reroll. The Memory Implant Knowledge reroll (owner ruling SKL-CUT-RD-002) is a real
    // keep-better reroll button resolved by the same canonical reroll authority as feat and talent rerolls.
    const rerollOptions = skillIsTakeX ? [] : [
      ...SkillFeatResolver.buildRerollChatOptions(actor, effectiveSkillKey, chatRoll, skillContext),
      ...SkillFeatResolver.toRerollChatOptions(actor, ImplantEffectRules.buildKnowledgeRerollOptions(actor, effectiveSkillKey), chatRoll)
    ];
    // Immediate-result consumer (Block, Deflect, a talent, a grapple escape...): the caller resolves with the returned result, so the
    // reroll grants are offered before return instead of as chat buttons, and the final result is then locked against later rerolls.
    const resultConsumer = typeof options?.resultConsumer === 'string' && options.resultConsumer.trim() ? options.resultConsumer.trim() : null;
    const chatRerollOptions = resultConsumer ? [] : rerollOptions;

    const checkMessage = await SWSEChat.postRoll({
      roll: chatRoll,
      actor,
      flavor: `${sourcePrefix}${flavor}`,
      flags: {
        'foundryvtt-swse': {
          skillRoll: true,
          skillKey: effectiveSkillKey,
          masterSaboteur: masterSaboteurEvidence,
          skillUseKey: skillContext.useKey ?? null,
          featSkillBonuses: featSkillBonuses.bonuses,
          equipmentSkillModifiers: equipmentSkill.modifiers,
          equipmentSkillNotes: equipmentSkill.notes,
          shaperLoreBonus: shaperLore,
          biotechDevice:options?.biotechDevice === true,
          teamFeatAllyCounts: skillContext.teamFeatAllyCounts ?? null,
          forcePointDieUpgrade: forcePointDieUpgrade ?? null,
          skillResultRiders: resultRiders,
          rerollOptions: chatRerollOptions,
          // the check's final-result record (skill-check-result.js): a reroll re-evaluates checkFormula and supersedes this message
          skillCheckResult: true,
          actorId: actor.id ?? null,
          skillLabel,
          dc: options?.dc ?? null,
          checkFormula: chatRoll.formula ?? null
        }
      },
      context: {
        type: 'skill',
        label: skillLabel,
        skillKey: effectiveSkillKey,
        abilityKey,
        trained: permission.trained === true,
        // the displayed Base is the DERIVED skill total only: the custom modifier, feat bonuses and gear modifiers are listed separately on the card, so
        // every modifier appears exactly once (Base + the listed lines = the rolled bonus)
        baseBonus: checkLedger.total - ['featRoll', 'equipment', 'classRider', 'custom'].reduce((n, o) => n + ledgerSum(o), 0),
        // every contribution with its applied / suppressed state (one resolution)
        skillLedger: checkLedger.entries.map((e) => ({ sourceName: e.sourceName, type: e.type, value: e.value, origin: e.origin,
          applied: e.applied, suppressedBy: e.suppressedBy, effectiveValue: e.effectiveValue, note: e.note })),
        // Display class-granted skill bonuses by provenance, separately
        // from other situational modifiers, feat and equipment sources.
        situationalMods: rollResult.modifierTotal,
        classSkillBonuses: shaperLore ? [{name:'Shaper Lore',value:shaperLore}] : [],
        observedSuspectBonus: observedSuspect,
        shaperLoreBonus: shaperLore,
        biotechDevice:options?.biotechDevice === true,
        customModifier: Number(options?.customModifier || 0),
        featSkillBonus: featSkillBonuses.total,
        featSkillBonuses: featSkillBonuses.bonuses,
        equipmentSkillBonus: equipmentSkill.total,
        equipmentSkillModifiers: equipmentSkill.modifiers,
        teamFeatAllyCounts: skillContext.teamFeatAllyCounts ?? null,
        forcePointDieUpgrade: forcePointDieUpgrade ?? null,
        skillResultRiders: resultRiders,
        rerollOptions: chatRerollOptions,
        masterSaboteur: masterSaboteurEvidence,
        dc: options?.dc ?? null,
        sourceElement: options?.sourceElement ?? null,
        companionSource: options?.companionSource ?? null,
        sheet: options?.sheet ?? null,
        showRollCompanion: options?.showRollCompanion !== false,
        targetContext: options?.targetContext ?? null
      }
    });

    // A species reroll supersedes the posted check (one final result); the Skill Challenge review card is posted once, from that
    // final result, after any reroll was resolved. Direct callers receive the final result: a reroll's Roll when it stands, the
    // earlier Roll when keep-better kept it.
    let finalRoll = chatRoll;
    const adopt = (reroll) => {
      if (reroll?.newRoll && reroll.finalTotal === Number(reroll.newRoll.total)) finalRoll = reroll.newRoll;
    };
    if (!skillIsTakeX && SpeciesRerollHandler.getApplicableRerolls(actor, effectiveSkillKey).length > 0) {
      adopt(await SpeciesRerollHandler.offerReroll(actor, effectiveSkillKey, chatRoll, { skillKey: effectiveSkillKey, skillLabel, message: checkMessage }));
    }
    if (resultConsumer) {
      const applied = await SkillFeatResolver.offerRerollsBeforeResolution(actor, rerollOptions, { message: checkMessage, consumer: resultConsumer });
      for (const reroll of applied) adopt(reroll);
      await markSkillCheckResultConsumed(checkMessage, resultConsumer);
    }
    await postSkillChallengeReviewForResult({ actor, message: authoritativeSkillCheckMessage(checkMessage), skillKey: effectiveSkillKey, skillLabel, dc: options?.dc ?? null })
      .catch((err) => console.warn('[SWSE] Skill Challenge review card failed', err));
    return finalRoll;
  }

  return chatRoll;
}

export const rollSkillCheck = rollSkill;

// F-ROL-001: the caller-less local skill-total formula calculateSkillModifier was deleted; skill totals come from derived data (system.derived.skills).
export async function rollSkillWithConfig(actor, skillKey, options = {}) {
  try {
    // The dialog only collects options (null = cancelled); the roll happens once, here, on confirm.
    const chosen = await showRollModifiersDialog({
      actor,
      rollType: 'skill',
      skillKey,
      domain: `skill.${skillKey}`,
      title: `Roll ${skillKey}`,
      defaultOptions: {
        useForcePoint: false,
        take10: false,
        take20: false,
        customModifier: 0,
        ...options
      }
    });
    if (chosen === null || chosen === undefined) return null;
    // The caller's options (DC, Skill Use, source) are kept; the dialog's choices override only the fields it collected.
    return await rollSkill(actor, skillKey, { ...options, ...chosen, customModifier: Number(chosen.customModifier || 0), useForcePoint: chosen.useForcePoint === true });
  } catch (error) {
    swseLogger.error('Failed to open skill roll config', error);
    throw error; // a failure must not read as a cancelled dialog
  }
}

export default rollSkill;