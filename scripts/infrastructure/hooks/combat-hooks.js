import { TemptationOfTheDarkSide } from "/systems/foundryvtt-swse/scripts/engine/force/temptation-of-the-dark-side.js";
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
/**
 * Combat Lifecycle Hooks
 * All combat-related hook handlers consolidated here
 *
 * @module combat-hooks
 * @description
 * Manages all combat lifecycle hooks with proper execution ordering:
 * - createCombat: Combat initialization
 * - combatRound: Round tracking
 * - combatTurn: Turn tracking, condition recovery, automation
 * - deleteCombat: Combat cleanup, species trait reset
 * - SWSE Roll hooks: FX integration (projectiles, blade effects, etc.)
 */

import { HooksRegistry } from "/systems/foundryvtt-swse/scripts/infrastructure/hooks/hooks-registry.js";
import { registerTimedDefenseBonusHooks } from "/systems/foundryvtt-swse/scripts/engine/feats/timed-defense-bonuses.js";
import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { SpeciesRerollHandler } from "/systems/foundryvtt-swse/scripts/species/species-reroll-handler.js";
import { NativeProjectileService } from "/systems/foundryvtt-swse/scripts/visual/native-projectile-service.js";
import { HouseRuleService } from "/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js";
import { EncounterUseTracker } from "/systems/foundryvtt-swse/scripts/engine/feats/encounter-use-tracker.js";
import { isResponsibleGM } from "/systems/foundryvtt-swse/scripts/engine/vehicles/vehicle-scene-state.js";
import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";
import { EffectIntentEngine } from "/systems/foundryvtt-swse/scripts/engine/effects/effect-intent-engine.js";
import { pruneObservations, observeTargetedOpponent } from "/systems/foundryvtt-swse/scripts/engine/combat/class-target-observation.js";
import { pruneMasterOfMovement, useMasterOfMovementMovement } from "/systems/foundryvtt-swse/scripts/engine/combat/class-master-of-movement.js";
import { pruneMarks, markTargetedOpponent } from "/systems/foundryvtt-swse/scripts/engine/combat/class-assassin-mark.js";


let lastCombatBannerKey = '';
let combatTrackerSheetContextRegistered = false;

async function postCombatBanner(combat) {
    if (!combat || game.user?.isGM !== true) return;
    const combatant = combat.combatant;
    const key = `${combat.id}:${combat.round}:${combat.turn}`;
    if (key === lastCombatBannerKey) return;
    lastCombatBannerKey = key;

    try {
        await SWSEChat.postCombatBanner({
            combat,
            round: combat.round,
            turnName: combatant?.actor?.name ?? combatant?.name ?? 'Unknown Combatant',
            actor: combatant?.actor ?? null
        });
    } catch (err) {
        SWSELogger.warn('[CombatHooks] Combat banner chat post failed', err);
    }
}

/**
 * Register all combat-related hooks
 * Called during system initialization
 */
export function registerCombatHooks() {
    SWSELogger.log('Registering combat hooks');

    // Check if automation is enabled
    const automationEnabled = HouseRuleService.isEnabled('enableAutomation');
    const conditionRecoveryEnabled = HouseRuleService.isEnabled('autoConditionRecovery');

    // ECG-025A: timed defense bonuses declared by feats (Wary Defender) when the Fight Defensively stance effect is created
    registerTimedDefenseBonusHooks(HooksRegistry);

    // Combat creation
    HooksRegistry.register('createCombat', handleCombatCreate, {
        id: 'combat-create',
        priority: 0,
        description: 'Initialize combat tracking',
        category: 'combat',
        enabled: automationEnabled
    });

    // Combat round tracking
    HooksRegistry.register('combatRound', handleCombatRound, {
        id: 'combat-round',
        priority: 0,
        description: 'Track combat rounds',
        category: 'combat',
        enabled: automationEnabled
    });

    // Combat turn tracking (FIRST - before condition recovery)
    HooksRegistry.register('combatTurn', handleCombatTurn, {
        id: 'combat-turn-tracking',
        priority: 0,
        description: 'Track combat turns and log current combatant',
        category: 'combat',
        enabled: automationEnabled
    });

    // Basic SWSE Active Effect lifecycle should remain reliable even when broader automation is disabled.
    HooksRegistry.register('combatTurn', handleBasicEffectLifecycle, {
        id: 'combat-turn-basic-effect-lifecycle',
        priority: 1,
        description: 'Expire Basic SWSE Active Effects with turn/round durations',
        category: 'combat',
        enabled: true
    });

    // Phase 5D-I-C-B: control-bound recurring effects (Lightwhip / Garrote / Electronet) and tractor maintenance at the turn boundaries, through the one
    // existing combat turn hook (idempotent per control + effect + turn slot; no timers, no custom hooks)
    // Space mines: a starship entering a mine's square sets it off (GM client; the registry's own updateToken dispatch, no custom hook)
    HooksRegistry.register('updateToken', handleMineProximity, {
        id: 'token-space-mine-proximity',
        priority: 5,
        description: 'Detonate proximity space mines when a starship enters their square',
        category: 'combat',
        enabled: true
    });

    HooksRegistry.register('combatTurn', handleWeaponControlTurn, {
        id: 'combat-turn-weapon-control',
        priority: 2,
        description: 'Process weapon control recurring effects and tractor maintenance',
        category: 'combat',
        enabled: true
    });

    // Combat turn - condition recovery (AFTER turn tracking)
    HooksRegistry.register('combatTurn', handleConditionRecovery, {
        id: 'combat-turn-condition-recovery',
        priority: 10,
        description: 'Prompt for condition recovery at turn start',
        category: 'combat',
        enabled: conditionRecoveryEnabled
    });

    // Combat deletion - reset encounter traits
    HooksRegistry.register('deleteCombat', handleCombatEnd, {
        id: 'combat-end-species-reset',
        priority: 0,
        description: 'Reset once-per-encounter species traits when combat ends',
        category: 'combat',
        enabled: true // Always enabled - species traits should reset
    });

    // Class observation features (Familiar Foe, Targeted Suspect): game.swse.classFeatures.observeTarget(actor, featureKey)
    game.swse = game.swse || {};
    game.swse.classFeatures = { ...(game.swse.classFeatures || {}), observeTarget: observeTargetedOpponent, markTarget: markTargetedOpponent, masterOfMovement: useMasterOfMovementMovement };

    // Add an initiative-tracker context menu action for quick sheet access.
    registerCombatTrackerSheetContextAction();

    // PHASE 6: FX Integration - Wire projectile FX to attack rolls
    // Triggered after attack rolls to render projectile animations
    Hooks.on('swse.postRollAttack', handlePostAttackFX);
    SWSELogger.log('Post-attack FX hook registered');
}

function registerCombatTrackerSheetContextAction() {
    if (combatTrackerSheetContextRegistered) return;
    combatTrackerSheetContextRegistered = true;

    Hooks.on('getCombatTrackerEntryContext', (_html, options = []) => {
        if (!Array.isArray(options)) return;
        if (options.some(option => option?.name === 'SWSE.OpenActorSheet')) return;

        options.push({
            name: 'SWSE.OpenActorSheet',
            icon: '<i class="fas fa-address-card"></i>',
            condition: entry => {
                const combatant = resolveCombatantFromTrackerEntry(entry);
                const actor = combatant?.actor;
                return !!actor && actorCanBeViewed(actor);
            },
            callback: entry => {
                const combatant = resolveCombatantFromTrackerEntry(entry);
                openCombatantActorSheet(combatant);
            }
        });
    });

    SWSELogger.log('Combat tracker sheet context action registered');
}

function actorCanBeViewed(actor) {
    if (!actor) return false;
    if (game.user?.isGM || actor.isOwner) return true;
    return actor.testUserPermission?.(game.user, 'OBSERVER') === true;
}

function trackerEntryElement(entry) {
    const candidate = entry?.currentTarget ?? entry?.target ?? entry;
    if (candidate instanceof HTMLElement) return candidate;
    if (candidate?.[0] instanceof HTMLElement) return candidate[0];
    if (candidate?.element instanceof HTMLElement) return candidate.element;
    return null;
}

function resolveCombatantFromTrackerEntry(entry) {
    const element = trackerEntryElement(entry);
    const host = element?.closest?.('[data-combatant-id], [data-combatant], [data-document-id], [data-entry-id], [data-token-id], li.combatant, .combatant');
    const data = host?.dataset ?? element?.dataset ?? {};
    const candidateIds = [
        data.combatantId,
        data.combatant,
        data.documentId,
        data.entryId,
        data.id
    ].filter(Boolean);

    const combat = game.combat;
    for (const id of candidateIds) {
        const combatant = combat?.combatants?.get?.(id);
        if (combatant) return combatant;
    }

    const tokenId = data.tokenId || data.token;
    if (tokenId) {
        const combatant = combat?.combatants?.find?.(candidate => candidate?.tokenId === tokenId || candidate?.token?.id === tokenId);
        if (combatant) return combatant;
    }

    return null;
}

function openCombatantActorSheet(combatant) {
    const actor = combatant?.actor;
    if (!actorCanBeViewed(actor)) {
        ui.notifications?.warn?.('You do not have permission to view that actor.');
        return;
    }

    try {
        actor.sheet?.render?.(true, { focus: true });
    } catch (err) {
        SWSELogger.warn('[CombatHooks] Failed to open combatant actor sheet', err);
        ui.notifications?.error?.(`Unable to open ${actor?.name ?? 'combatant'} sheet.`);
    }
}

/**
 * Handle combat creation
 * Initializes combat tracking and emits phase change
 *
 * @param {Combat} combat - The combat being created
 * @param {Object} options - Creation options
 * @param {string} userId - The user ID creating the combat
 */
function handleCombatCreate(combat, options, userId) {
    SWSELogger.log('Combat created:', combat.name);
    // Emit phase-changed hook so scene controls can re-filter
    Hooks.callAll('swse:phase-changed', 'combat');
}

/**
 * Handle combat round changes
 * Tracks and logs combat rounds
 *
 * @param {Combat} combat - The combat tracker
 * @param {Object} updateData - The update data
 * @param {Object} updateOptions - Update options
 */
function handleCombatRound(combat, updateData, updateOptions) {
    SWSELogger.log(`Combat Round ${combat.round}`);
    void postCombatBanner(combat);
}

/**
 * Handle combat turn changes
 * Tracks and logs whose turn it is
 *
 * @param {Combat} combat - The combat tracker
 * @param {Object} updateData - The update data
 * @param {Object} updateOptions - Update options
 */
function handleCombatTurn(combat, updateData, updateOptions) {
    const combatant = combat.combatant;
    if (combatant?.actor) {
        SWSELogger.log(`Turn: ${combatant.actor.name}`);
    }
    void postCombatBanner(combat);
}

async function handleMineProximity(tokenDoc, change, options) {
    if (game?.user?.isGM !== true || !(('x' in (change ?? {})) || ('y' in (change ?? {})))) return;
    try {
        const { onTokenMoved } = await import('/systems/foundryvtt-swse/scripts/engine/vehicles/vehicle-mine-service.js');
        await onTokenMoved({ scene: tokenDoc?.parent ?? globalThis.canvas?.scene ?? null, tokenDoc, options });
    } catch (err) {
        SWSELogger.warn('[CombatHooks] Space mine proximity processing failed', err);
    }
}

async function handleWeaponControlTurn(combat, updateData, updateOptions) {
    if (game?.user?.isGM !== true) return;
    try {
        const { handleControlTurnChange } = await import('/systems/foundryvtt-swse/scripts/engine/combat/weapon-control-effects.js');
        await handleControlTurnChange(combat, updateData, updateOptions);
        // a starship that starts its turn in an active gravity-well interdiction field (same turn hook; GM client only)
        const incoming = (updateData?.turn != null ? combat?.turns?.[updateData.turn] : null) ?? combat?.combatant ?? null;
        if (incoming?.actor?.type === 'vehicle' && isResponsibleGM()) {
            const { applyAtTurnStart } = await import('/systems/foundryvtt-swse/scripts/engine/vehicles/vehicle-interdiction-service.js');
            await applyAtTurnStart({ actor: incoming.actor, scene: combat?.scene ?? null, combat });
        }
    } catch (err) {
        SWSELogger.warn('[CombatHooks] Weapon control turn processing failed', err);
    }
}

async function handleBasicEffectLifecycle(combat, updateData, updateOptions) {
    const actor = combat?.combatant?.actor;
    if (!actor) return;
    try {
        await EffectIntentEngine.expireManagedEffectsForActor(actor, { combat, timing: 'turn-start' });
        // Phase 5D-I-C-A: an effect carried by one combatant but timed by another actor's turns (weapon effects "until the end of the attacker's next
        // turn") must be examined on every turn change, not only on its bearer's turn. Legacy lifecycles still require their own actor's turn.
        for (const combatant of Array.from(combat?.combatants ?? [])) {
            const other = combatant?.actor;
            if (!other || other.id === actor.id) continue;
            await EffectIntentEngine.expireManagedEffectsForActor(other, { combat, timing: 'turn-start' });
        }
    } catch (err) {
        SWSELogger.warn('[CombatHooks] Basic effect lifecycle expiration failed', err);
    }
}

/**
 * Handle condition recovery at turn start
 * Prompts player to attempt condition track recovery
 *
 * @param {Combat} combat - The combat tracker
 * @param {Object} updateData - The update data
 * @param {Object} updateOptions - Update options
 */
async function handleConditionRecovery(combat, updateData, updateOptions) {
    const combatant = combat.combatant;
    if (!combatant) {return;}

    const actor = combatant.actor;
    if (!actor) {return;}

    // RAW note: Recover Action is not an Endurance check. It requires 3 Swift Actions
    // spent in the same round or across consecutive rounds, and cannot be used while
    // the condition is Persistent. This hook only expires stale progress when
    // rounds are skipped so actors do not keep illegal recovery credit forever.
    const progress = actor.getFlag?.('foundryvtt-swse', 'conditionRecoverProgress');
    if (!progress) {return;}

    const round = Number(combat.round ?? 0);
    const progressRound = Number(progress.round ?? -999);
    const sameCombat = progress.combatId === combat.id;
    if (!sameCombat || round > progressRound + 1) {
      await ActorEngine.unsetActorFlag(actor, 'foundryvtt-swse', 'conditionRecoverProgress', { recalc: false });
    }
}

/**
 * Handle combat end (deletion)
 * Resets once-per-encounter species traits and reroll uses for all combatants
 *
 * @param {Combat} combat - The combat being deleted
 * @param {Object} options - Deletion options
 * @param {string} userId - The user ID deleting the combat
 */
function isResponsibleGmForCombatEnd() {
    const gms = (game.users ?? []).filter?.(u => u.isGM && u.active) ?? [];
    return game.user?.isGM === true && (gms.length === 0 || gms[0]?.id === game.user.id);
}

async function handleCombatEnd(combat, options, userId) {
    SWSELogger.log('Combat ended - resetting encounter-limited features');

    // FC-083: personal energy shields activated in this combat end with it (active state cleared; charges are not replenished).
    if (isResponsibleGmForCombatEnd()) {
        try {
            const { InventoryEngine } = await import("/systems/foundryvtt-swse/scripts/engine/inventory/InventoryEngine.js");
            await InventoryEngine.endEncounter({ combatId: combat?.id ?? null, actors: Array.from(combat.combatants ?? []).map(c => c.actor).filter(Boolean) });
        } catch (err) { SWSELogger.error('Personal shield encounter end failed', err); }
    }

    // Get all combatants from the combat
    for (const combatant of combat.combatants) {
        const actor = combatant.actor;
        if (!actor) {continue;}

        try {
            // Expire encounter-duration Basic SWSE Active Effects before resetting other encounter state.
            await EffectIntentEngine.expireManagedEffectsForActor(actor, { combat, timing: 'combat-end' });

            // EXT-9: encounter-scoped bonus HP grants expire with this encounter only (idempotent; unattributed and other-encounter bonus HP stay).
            if (isResponsibleGmForCombatEnd()) {
                const { ActorEngine } = await import("/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js");
                const { endEncounterBonusHp } = await import("/systems/foundryvtt-swse/scripts/engine/HP/bonus-hp-pool.js");
                await endEncounterBonusHp(ActorEngine, actor, combat?.id ?? null);
            }

            // Familiar Foe / Targeted Suspect last until the end of the encounter (reads already ignore other combats; this is hygiene)
            if (actor.isOwner) {await pruneObservations(actor, combat.id); await pruneMarks(actor, combat.id); await pruneMasterOfMovement(actor, combat.id);}

            // FUCG p.85 Temptation of the Dark Side: temporary powers/talents end with the encounter (one client acts).
            if (isResponsibleGmForCombatEnd()) await TemptationOfTheDarkSide.endEncounter(actor, { combatId: combat?.id ?? null });

            // Channel Rage (Galaxy of Intrigue p.16): the +5 Will Defense lasts until the end of the encounter.
            if (isResponsibleGmForCombatEnd()) {
                const { RageEngine } = await import("/systems/foundryvtt-swse/scripts/engine/species/rage-engine.js");
                if (RageEngine.isChannelingRage(actor)) await RageEngine.endRage(actor);
            }

            // Reset species encounter traits
            await SpeciesRerollHandler.resetEncounterTraits(actor);
            SWSELogger.log(`Reset species traits for ${actor.name}`);

            // Reset encounter-limited reroll uses
            await EncounterUseTracker.resetAllUses(actor);
            SWSELogger.log(`Reset encounter-limited features for ${actor.name}`);
        } catch (err) {
            SWSELogger.error(`Error resetting encounter features for ${actor.name}:`, err);
        }
    }

    // Emit phase-changed hook so scene controls can re-filter
    Hooks.callAll('swse:phase-changed', 'narrative');
}

/**
 * Handle post-attack FX
 * Fires projectile animations for attack rolls when cinematic effects are enabled
 *
 * @param {Object} context - The attack roll context
 * @param {Object} context.weapon - The weapon used for the attack
 * @param {Actor} context.attacker - The actor performing the attack
 * @param {Actor} context.target - The target actor
 * @param {Token} context.attackerToken - Token of attacker
 * @param {Token} context.targetToken - Token of target
 * @param {Object} context.outcome - Attack outcome details
 */
async function handlePostAttackFX(context) {
    // Check if cinematic effects are enabled
    const cinematicEffectsEnabled = HouseRuleService.isEnabled('enableCinematicEffects');
    if (!cinematicEffectsEnabled) {
        return;
    }

    const { weapon, attackerToken, targetToken, outcome } = context;

    // Validate required context
    if (!weapon || !attackerToken || !targetToken) {
        return;
    }

    try {
        // Fire projectile with weapon and token data
        await NativeProjectileService.fire(attackerToken, targetToken, weapon, context);
    } catch (err) {
        SWSELogger.error('Error firing projectile FX:', err);
    }
}