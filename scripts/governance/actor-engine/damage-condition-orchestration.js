/**
 * Damage / Force Point rescue / condition-track / Second Wind orchestration (3N-AE.6, extracted verbatim from ActorEngine).
 *
 * Rules stay in the domain engines (DamageResolutionEngine, ConditionTrackRules, SecondWindRules, ForcePointsService); these functions only
 * orchestrate and receive the engine as `engine`, persisting ONLY through its existing gateway methods. ActorEngine keeps every method name
 * as a thin delegate and remains the only mutation gateway. No rules changes.
 */
import { SWSELogger } from "/systems/foundryvtt-swse/scripts/core/logger.js";
import { SchemaAdapters } from "/systems/foundryvtt-swse/scripts/utils/schema-adapters.js";
import { ConditionTrackRules } from "/systems/foundryvtt-swse/scripts/engine/combat/ConditionTrackRules.js";
import { MetaResourceFeatResolver } from "/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js";
import { SecondWindRules } from "/systems/foundryvtt-swse/scripts/engine/combat/SecondWindRules.js";
import { getEffectiveRechargeShieldsAmount } from "/systems/foundryvtt-swse/scripts/domain/vehicles/vehicle-published-derived.js";
import { HouseRuleService } from "/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js";
import { buildSecondWindOutcome, runSecondWindRiders } from "/systems/foundryvtt-swse/scripts/engine/second-wind/second-wind-rider-registry.js";

// ForcePointsService is injected by ActorEngine (configureDamageOrchestration) so this module does not join the ActorEngine static import cycle.
let ForcePointsService = null;
export function configureDamageOrchestration(deps = {}) {
  if (deps.ForcePointsService) ForcePointsService = deps.ForcePointsService;
}

// P5C-RATCHET-AMEND-32: actual DEATH of a creature persists as ONE `dead` status effect, created through the ActorEngine embedded-document gateway.
// No computed-only value and no second flag: readers (follower hand-off, token HUD, holonet) read the status. A droid's destruction keeps its own
// droidState marker (written below). A living creature at 0 HP is unconscious, not dead, and never gets this effect.
async function persistDeadStatus(engine, actor, source) {
  try {
    if (actor?.statuses?.has?.('dead')) return true;
    await engine.createEmbeddedDocuments(actor, 'ActiveEffect', [{
      name: 'Dead',
      img: 'icons/svg/skull.svg',
      statuses: ['dead'],
      disabled: false,
      transfer: false,
      flags: { 'foundryvtt-swse': { deathSource: source ?? 'coup-de-grace' } }
    }]);
    return true;
  } catch (err) {
    SWSELogger.error(`ActorEngine.applyDamage: death of ${actor?.name ?? 'unknown actor'} could not be persisted as a dead status`, { error: err });
    return false;
  }
}

export async function applyDamageImpl(engine, actor, damagePacket) {
    try {
      if (!actor) {throw new Error('applyDamage() called with no actor');}
      if (!damagePacket) {throw new Error('applyDamage() called with no damagePacket');}
      if (typeof damagePacket.amount !== 'number' || damagePacket.amount < 0) {
        throw new Error(`Invalid damage amount: ${damagePacket.amount}`);
      }

      SWSELogger.debug(`ActorEngine.applyDamage → ${actor.name}`, {
        amount: damagePacket.amount,
        type: damagePacket.type,
        source: damagePacket.source
      });

      // FC-083 (SH-7): an interrupted HP + item-SR operation that nobody reconciled blocks further automated damage to this actor.
      const unresolvedOp = actor.flags?.['foundryvtt-swse']?.shieldOperation;
      if (unresolvedOp && unresolvedOp.state !== 'settled') {
        ui?.notifications?.error?.(`${actor.name}: an earlier shield operation is unresolved. A GM must reconcile it before damage is applied automatically.`);
        return { applied: 0, newHP: Number(actor.system?.hp?.value ?? 0), conditionShifted: false, adjudicationRequired: true, blocked: true, reason: 'unresolved-shield-operation', operation: unresolvedOp, resolution: null };
      }

      const { DamageResolutionEngine } = await import("/systems/foundryvtt-swse/scripts/engine/combat/damage-resolution-engine.js");

      // Canonical Damage Packet (Phase 3 foundation): normalize every applyDamage
      // input to per-component { amount, type, tags, source } before mitigation, so
      // the resolver always receives damage type/tags instead of a bare number.
      // Shape only — behaviour-preserving: a single-component packet still falls
      // through resolveComponentMitigation() (needs >1) to the unchanged single-total
      // path, and the effective damageType is preserved (explicit type wins; bare
      // numbers stay 'normal'). Immunity/DR/resistance behaviour is unchanged here.
      const { buildCanonicalDamagePacket } = await import("/systems/foundryvtt-swse/scripts/engine/combat/canonical-damage-packet.js");
      const canonicalPacket = buildCanonicalDamagePacket(damagePacket);

      const resolution = await DamageResolutionEngine.resolveDamage({
        actor,
        damage: damagePacket.amount,
        damageType: damagePacket.type ?? canonicalPacket.primaryType,
        source: damagePacket.sourceActor ?? null,
        options: {
          ...(damagePacket.options ?? {}),
          damageComponents: (Array.isArray(damagePacket.options?.damageComponents) && damagePacket.options.damageComponents.length)
            ? damagePacket.options.damageComponents
            : canonicalPacket.components,
          canonicalPacket
        },
      });

      // FC-083 (SH-3/SH-6): unresolved shield mitigation STOPS automatic application. Nothing is written; the GM adjudicates.
      const shieldAdjudication = resolution.mitigation?.shield?.adjudication;
      if (shieldAdjudication?.required) {
        SWSELogger.warn(`Damage to ${actor.name} not applied automatically: GM adjudication required`, shieldAdjudication);
        ui?.notifications?.warn?.(`${actor.name}: shield mitigation needs GM adjudication (${shieldAdjudication.reason ?? 'unresolved'}). No damage was applied.`);
        return { applied: 0, newHP: resolution.hpBefore, conditionShifted: false, adjudicationRequired: true, adjudication: shieldAdjudication, resolution };
      }

      await engine._maybeResolveForcePointRescue(actor, resolution, damagePacket);

      const updates = {
        ...SchemaAdapters.setHPUpdate(resolution.hpAfter)
      };

      // Persist temp-HP pool depletion from the same authoritative resolution packet. system.hp.temp is the
      // damage-absorbing pool; system.hp.bonus is the max-HP accounting contribution and is never written by
      // damage resolution (EXT-9, P5C-RATCHET-AMEND-10).
      if (resolution.mitigation?.tempHP?.after !== undefined) {
        updates['system.hp.temp'] = Math.max(0, Number(resolution.mitigation.tempHP.after) || 0);
      }

      // Persist Shield Rating depletion (RAW CRB p.161: an attack exceeding the
      // current SR permanently reduces SR by 5 until recharged). ShieldMitigationResolver
      // stays pure; ActorEngine is the writer. system.shields is the stored SSOT — only
      // persist when the mitigating SR came from that stored resource (marked
      // derived.shield.stored), never from a transient force-shield effect that writes
      // derived.shield.current directly.
      const shieldMitigation = resolution.mitigation?.shield;
      if (shieldMitigation && Number(shieldMitigation.degraded) > 0 && actor.system?.derived?.shield?.stored === true) {
        updates['system.shields.value'] = Math.max(0, Number(shieldMitigation.remaining) || 0);
      }

      // FC-083: a personal shield's SR lives on the shield ITEM. The HP write carries an operation record (same document update, so it is
      // atomic with HP); the item write follows through ActorEngine and clears the record only when it is confirmed. This is NOT a
      // cross-document transaction: a failure between the two writes leaves the record for GM reconciliation.
      const derivedShield = actor.system?.derived?.shield;
      let shieldOp = null;
      if (shieldMitigation && Number(shieldMitigation.degraded) > 0 && derivedShield?.kind === 'personal-item' && derivedShield.itemId) {
        shieldOp = {
          id: globalThis.foundry?.utils?.randomID?.() || globalThis.crypto?.randomUUID?.() || String(Date.now()),
          state: 'pending',
          itemId: derivedShield.itemId,
          srBefore: Number(derivedShield.current) || 0,
          srAfter: Math.max(0, Number(shieldMitigation.remaining) || 0),
          hpBefore: resolution.hpBefore ?? null,
          hpAfter: resolution.hpAfter ?? null,
          createdAt: Date.now()
        };
        updates['flags.foundryvtt-swse.shieldOperation'] = shieldOp;
      }

      if (resolution.conditionAfter !== undefined && resolution.conditionAfter !== (actor.system?.conditionTrack?.current ?? 0)) {
        updates['system.conditionTrack.current'] = resolution.conditionAfter;
      }
      if (resolution.conditionPersistent === true) {
        updates['system.conditionTrack.persistent'] = true;
      }

      if (actor.type === 'droid') {
        if (resolution.destroyed === true) {
          updates['system.droidState.status'] = 'destroyed';
          updates['system.droidState.destroyed'] = true;
          updates['system.droidState.disabled'] = false;
          updates['system.droidState.canBeRepaired'] = false;
          updates['system.droidState.destroyedAt'] = Date.now();
          updates['system.droidState.destroyedBy'] = damagePacket.source ?? damagePacket.type ?? 'damage';
        } else if (resolution.disabled === true) {
          updates['system.droidState.status'] = 'disabled';
          updates['system.droidState.disabled'] = true;
          updates['system.droidState.destroyed'] = false;
          updates['system.droidState.canBeRepaired'] = true;
        } else if ((resolution.hpAfter ?? 0) > 0 && actor.system?.droidState?.status === 'disabled') {
          updates['system.droidState.status'] = 'operational';
          updates['system.droidState.disabled'] = false;
          updates['system.droidState.canBeRepaired'] = true;
        }
      }

      // RENDER SEQUENCING FIX: Suppress intermediate renders. Damage application affects
      // both HP and condition track, which both impact derived values. After updateActor
      // completes recalcAll(), _refreshOpenActorApps() will render with stable data.
      const rescueReceipt = resolution.forcePointRescueReceipt ?? null;
      try {
        await engine.updateActor(actor, updates, {
          render: false
        });
      } catch (writeErr) {
        if (rescueReceipt) await engine._settleForcePointRescue(actor, rescueReceipt, resolution, writeErr);
        throw writeErr;
      }
      if (rescueReceipt) await engine._settleForcePointRescue(actor, rescueReceipt, resolution, null);

      let shieldSettlement = { state: 'none' };
      if (shieldOp) {
        shieldSettlement = { state: 'pending', operationId: shieldOp.id };
        try {
          await engine.updateOwnedItems(actor, [{ _id: shieldOp.itemId, 'system.currentSR': shieldOp.srAfter }], { source: 'applyDamage.personalShield' });
          try {
            await engine.updateActor(actor, { 'flags.foundryvtt-swse.-=shieldOperation': null }, { render: false });
            shieldSettlement = { state: 'settled', operationId: shieldOp.id };
          } catch (clearErr) {
            shieldSettlement = { state: 'unreconciled', operationId: shieldOp.id, reason: 'operation-record-not-cleared', error: String(clearErr?.message ?? clearErr) };
          }
        } catch (itemErr) {
          shieldSettlement = { state: 'unreconciled', operationId: shieldOp.id, reason: 'item-sr-write-failed', error: String(itemErr?.message ?? itemErr) };
          try { await engine.updateActor(actor, { 'flags.foundryvtt-swse.shieldOperation': { ...shieldOp, state: 'item-write-failed', error: shieldSettlement.error } }, { render: false }); } catch (_e) { /* the pending record from the HP write already marks the operation unresolved */ }
        }
        if (shieldSettlement.state !== 'settled') {
          SWSELogger.error(`Damage to ${actor.name} applied to HP but the shield item SR is not confirmed; GM reconciliation required`, { shieldOp, shieldSettlement });
          ui?.notifications?.error?.(`${actor.name}: hit points were updated but the shield's SR is unconfirmed. A GM must reconcile the shield before further automated damage.`);
        }
      }
      // Notification only (local to the client that applied the damage): consumers such as Force power maintenance
      // react to damage actually taken; they never alter this resolution.
      try { globalThis.Hooks?.callAll?.('swse.damageApplied', { actor, damageToHP: resolution.damageToHP ?? 0, source: damagePacket.source ?? null }); } catch (_e) { /* listeners never break damage */ }

      // AMEND-32: a Coup de Grace that really killed a creature (after any Force Point avoidance was decided) persists the death. Refused or
      // adjudication-required damage returned above and never reaches this point.
      if (resolution.coupDeGraceKill === true && resolution.dead === true && actor.type !== 'droid') {
        resolution.deathPersisted = await persistDeadStatus(engine, actor, damagePacket.source ?? 'coup-de-grace');
      }

      SWSELogger.log(`Damage applied to ${actor.name}: ${damagePacket.amount} incoming → ${resolution.damageToHP} HP`, {
        source: damagePacket.source,
        thresholdExceeded: resolution.thresholdExceeded,
        conditionAfter: resolution.conditionAfter,
        measuredDamageForThreshold: resolution.thresholdMeasuredDamage
      });

      return {
        applied: resolution.damageToHP,
        newHP: resolution.hpAfter,
        conditionShifted: resolution.conditionAfter !== (actor.system?.conditionTrack?.current ?? 0),
        shieldSettlement,
        settled: shieldSettlement.state === 'none' || shieldSettlement.state === 'settled',
        resolution
      };

    } catch (err) {
      SWSELogger.error(`ActorEngine.applyDamage failed for ${actor?.name ?? 'unknown actor'}`, {
        error: err,
        damagePacket
      });
      throw err;
    }
  }

export async function setConditionStepImpl(engine, actor, step, source = 'manual') {
    try {
      if (!actor) {throw new Error('setConditionStep() requires actor');}
      if (typeof step !== 'number' || !Number.isFinite(step)) {
        throw new Error(`Invalid condition step: ${step}`);
      }

      const conditionCap = ConditionTrackRules.getConditionStepCap();
      const clampedStep = Math.min(conditionCap, Math.max(0, step));
      const current = actor.system.conditionTrack?.current || 0;

      if (clampedStep === current) {
        SWSELogger.debug(`${actor.name} condition already at step ${clampedStep}`);
        return { applied: 0, newStep: clampedStep };
      }

      // RENDER SEQUENCING FIX: Suppress intermediate renders during condition update.
      // Pass render: false to actor.update() to prevent Foundry from auto-rendering.
      // After recalcAll() completes, _refreshOpenActorApps() will render once with
      // stable derived data (system.derived.damage.conditionPenalty). This ensures the
      // condition track step and penalty display are always in sync.
      await engine.updateActor(actor, {
        'system.conditionTrack.current': clampedStep
      }, {
        render: false
      });

      SWSELogger.log(`Condition step updated for ${actor.name}`, {
        from: current,
        to: clampedStep,
        source
      });

      return { applied: 1, newStep: clampedStep };

    } catch (err) {
      SWSELogger.error(`ActorEngine.setConditionStep failed for ${actor?.name ?? 'unknown actor'}`, {
        error: err,
        step,
        source
      });
      throw err;
    }
  }

export async function setConditionPersistentImpl(engine, actor, persistent, source = 'manual') {
    try {
      if (!actor) {throw new Error('setConditionPersistent() requires actor');}

      const current = actor.system.conditionTrack?.persistent ?? false;

      if (persistent === current) {
        SWSELogger.debug(`${actor.name} persistent condition already ${persistent ? 'set' : 'clear'}`);
        return { applied: 0, persistent };
      }

      // RENDER SEQUENCING FIX: Suppress intermediate renders during condition update.
      await engine.updateActor(actor, {
        'system.conditionTrack.persistent': persistent,
        ...(persistent ? {} : { 'system.conditionTrack.persistentSteps': 0 })
      }, {
        render: false
      });

      SWSELogger.log(`Condition persistent flag updated for ${actor.name}`, {
        persistent,
        source
      });

      return { applied: 1, persistent };

    } catch (err) {
      SWSELogger.error(`ActorEngine.setConditionPersistent failed for ${actor?.name ?? 'unknown actor'}`, {
        error: err,
        persistent,
        source
      });
      throw err;
    }
  }

export async function incrementPersistentConditionStepsImpl(engine, actor, amount = 1, source = 'threshold') {
    try {
      if (!actor) throw new Error('incrementPersistentConditionSteps() requires actor');
      const delta = Math.max(0, Number(amount) || 0);
      if (delta === 0) return { applied: 0, total: Number(actor.system?.conditionTrack?.persistentSteps ?? 0) };

      const current = Math.max(0, Number(actor.system?.conditionTrack?.persistentSteps ?? 0));
      const total = current + delta;
      // RENDER SEQUENCING FIX: Suppress intermediate renders during condition update.
      await engine.updateActor(actor, { 'system.conditionTrack.persistentSteps': total }, {
        render: false
      });
      return { applied: delta, total, source };
    } catch (err) {
      SWSELogger.error(`ActorEngine.incrementPersistentConditionSteps failed for ${actor?.name ?? 'unknown actor'}`, { error: err, amount, source });
      throw err;
    }
  }

export async function settleForcePointRescue(engine, actor, receipt, resolution, writeError) {
    try {
      const applied = !writeError || Number(actor.system?.hp?.value) === Number(resolution.hpAfter) &&
        Number(actor.system?.conditionTrack?.current ?? 0) === Number(resolution.conditionAfter);
      if (applied) {
        const finality = await engine.finalizeForcePointSpend(actor, receipt);
        if (!finality?.finalized) SWSELogger.error('Force Point rescue applied but receipt finalization failed', finality);
        return;
      }
      const outcome = await engine.rollbackForcePointSpend(actor, receipt);
      if (!outcome?.rolledBack) SWSELogger.error('Force Point rescue failed and compensation was refused; manual reconciliation required', outcome);
      await actor.unsetFlag?.('foundryvtt-swse', 'alreadyRescuedThisResolution');
    } catch (settleErr) {
      SWSELogger.error('Force Point rescue settlement indeterminate; manual reconciliation required', { error: settleErr });
    }
  }

export async function maybeResolveForcePointRescue(engine, actor, resolution, damagePacket = {}) {
    try {
      if (!actor || !resolution?.forceRescueEligible || (!resolution.dead && !resolution.destroyed)) return false;

      const { ForcePointsService } = await import('/systems/foundryvtt-swse/scripts/engine/force/force-points-service.js');
      const rescueContext = {
        damage: resolution.thresholdMeasuredDamage ?? damagePacket.amount ?? 0,
        hp: resolution.hpAfter,
        threshold: resolution.thresholdTotal
      };
      if (!ForcePointsService.canRescue(actor, rescueContext)) return false;

      const { SWSEDialogV2 } = await import('/systems/foundryvtt-swse/scripts/apps/dialogs/swse-dialog-v2.js');
      const label = resolution.destroyed ? 'destruction' : 'death';
      const title = resolution.destroyed ? 'Spend Force Point to Avoid Destruction?' : 'Spend Force Point to Avoid Death?';
      const yes = await SWSEDialogV2.confirm({
        title,
        content: `<p><strong>${actor.name}</strong> would suffer ${label} from this hit.</p><p>Spend 1 Force Point to remain at <strong>0 HP</strong>, move to the bottom of the Condition Track, and become ${resolution.destroyed ? 'disabled' : 'unconscious'} instead?</p>`,
        defaultYes: true
      });
      if (!yes) return false;

      // Post-dialog re-check: FP may have been spent elsewhere while the dialog was open.
      if (!ForcePointsService.canRescue(actor, rescueContext)) {
        ui.notifications?.warn?.(`${actor.name}: Force Point rescue is no longer available — a Force Point may have been spent while the dialog was open.`);
        return false;
      }

      // This method is the damage owner: it has just verified the lethal hit
      // (forceRescueEligible + canRescue) and the player's confirmation, so it
      // persists the event receipt that ForcePointsService.authorizeSpend
      // requires for 'avoid-death'. Core p.93: the rescue is a reaction.
      const sourceEventId = globalThis.foundry?.utils?.randomID?.() || globalThis.crypto?.randomUUID?.();
      if (!sourceEventId) throw new Error('Death-rescue event identity unavailable');
      await engine.updateActor(actor, {
        'flags.foundryvtt-swse.forceDeathRescueEvent': { id: sourceEventId, actorId: actor.id, state: 'eligible', createdAt: Date.now() }
      });
      let spend;
      try {
        spend = await engine.spendForcePoints(actor, 1, { useKind: 'avoid-death', sourceEventId });
      } catch (spendErr) {
        ui.notifications?.warn?.(`${actor.name}: Force Point rescue not permitted — ${spendErr.message}`);
        return false;
      } finally {
        // Single-use: the receipt can never authorize a second spend.
        await engine.updateActor(actor, { 'flags.foundryvtt-swse.forceDeathRescueEvent': { id: sourceEventId, actorId: actor.id, state: 'consumed' } });
      }
      if (!spend?.spent) {
        ui.notifications?.warn?.(`${actor.name}: Force Point rescue failed — no Force Points remaining.`);
        return false;
      }
      // Finality is NOT granted here: the rescue is only real once applyDamage
      // persists the rescued HP/condition state. applyDamage finalizes (or
      // compensates) the receipt at that boundary.
      resolution.forcePointRescueReceipt = spend;
      await actor.setFlag?.('foundryvtt-swse', 'alreadyRescuedThisResolution', true);

      resolution.forceRescueUsed = true;
      resolution.forceRescueEligible = false;
      resolution.dead = false;
      resolution.destroyed = false;
      resolution.unconscious = actor.type === 'character' || actor.type === 'npc' || actor.type === 'beast';
      resolution.disabled = actor.type === 'droid' || actor.type === 'object' || actor.type === 'device' || actor.type === 'vehicle';
      resolution.hpAfter = 0;
      resolution.conditionAfter = 5;
      resolution.conditionDelta = Math.max(0, 5 - Number(resolution.conditionBefore ?? 0));
      resolution.resolutionNote = 'force-point-rescue';
      return true;
    } catch (err) {
      SWSELogger.error(`ActorEngine._maybeResolveForcePointRescue failed for ${actor?.name ?? 'unknown actor'}`, { error: err });
      return false;
    }
  }

export async function applySecondWindImpl(engine, actor, options = {}) {
    try {
      if (!actor) {throw new Error('applySecondWind() requires actor');}

      const secondWindFeatRules = MetaResourceFeatResolver.getSecondWindRules(actor);

      // Eligibility check (pure calculation delegated to SecondWindRules)
      const eligibility = SecondWindRules.canUseSecondWind(actor, options, secondWindFeatRules);
      if (!eligibility.allowed) {
        SWSELogger.warn(`Second Wind attempt blocked for ${actor.name}: ${eligibility.reason}`);
        return { success: false, reason: eligibility.reason };
      }

      const currentHP = SchemaAdapters.getHP(actor);
      const maxHP = SchemaAdapters.getMaxHP(actor);
      const activeCombatId = game.combat?.started ? game.combat.id : null;

      const { conScore, conMod, fortClassBonus, hasToughAsNails } = SecondWindRules.readInputs(actor, (a) => engine._getCanonicalAbilityMod(a, 'con'));

      // Uses calculation delegated to SecondWindRules
      const computedMaxUses = SecondWindRules.calculateMaxUses(conMod, fortClassBonus, secondWindFeatRules, hasToughAsNails);
      const storedUses = Number(actor.system.secondWind?.uses ?? 0);
      const uses = Math.max(0, Math.min(storedUses, computedMaxUses));
      if (uses < 1) {
        return { success: false, reason: 'No Second Wind uses remaining' };
      }

      // Healing amount delegated to SecondWindRules, then adjusted by explicit feat rules.
      let heal = SecondWindRules.calculateHealingAmount(maxHP, conScore) + Number(secondWindFeatRules.extraHealing || 0);
      const impetuousMoveSelected = options.impetuousMove === true || options.halfHealingForMovement === true;
      if (secondWindFeatRules.halfHealingForMovement && impetuousMoveSelected) {
        heal = Math.max(0, Math.floor(heal / 2));
      }

      const newHP = Math.min(currentHP + heal, maxHP);
      const actualHealing = newHP - currentHP;

      // ========================================
      // PHASE B FIX 6: Improved Second Wind houserule
      // ========================================
      const improvements = {
        ...SchemaAdapters.setHPUpdate(newHP),
        'system.secondWind.max': computedMaxUses,
        'system.secondWind.uses': Math.max(0, uses - 1)
      };

      const improvedSecondWind = HouseRuleService.isEnabled('secondWindImproved');
      // Condition recovery steps delegated to SecondWindRules
      const recoverySteps = SecondWindRules.calculateConditionRecovery(secondWindFeatRules, improvedSecondWind);
      if (recoverySteps > 0) {
        // Also move up condition track (+1 improvement = -1 on numeric scale)
        const currentCT = actor.system.conditionTrack?.current ?? 0;
        improvements['system.conditionTrack.current'] = Math.max(0, currentCT - recoverySteps);

        SWSELogger.debug(`Second Wind condition recovery: moving condition track from ${currentCT} to ${Math.max(0, currentCT - recoverySteps)}`);
      }

      // Add action grants to improvements BEFORE actor update
      if (secondWindFeatRules.grantMoveActionOnUse) {
        improvements['system.actions.moveAction'] = (actor.system.actions?.moveAction ?? 0) + 1;
      }

      if (secondWindFeatRules.grantMovementOnUse && (!secondWindFeatRules.halfHealingForMovement || impetuousMoveSelected)) {
        improvements['system.actions.movement'] = (actor.system.actions?.movement ?? 0) + 1;
      }

      // EXT-7: snapshot the Condition Track BEFORE the write (in Foundry updateActor mutates the document, so reading it afterwards returns the new value).
      const conditionBefore = Number(actor.system.conditionTrack?.current ?? 0) || 0;

      // FC-085 (P5C-RATCHET-AMEND-27): in a started combat, spend the rule-supplied action cost through the V2 action-economy tracker BEFORE any
      // write. A refused spend (no action remaining, or policy) changes neither HP nor uses; a failed HP/uses write refunds the spend.
      // validateCombat:false (Force Revive) and out-of-combat use are unchanged and spend nothing.
      let actionSpend = null;
      if (options.validateCombat !== false && game.combat?.started && SecondWindRules.findActorCombatant(actor, game.combat)) {
        const spent = await SecondWindRules.spendActionCost(actor, secondWindFeatRules);
        if (!spent.ok) {
          SWSELogger.warn(`Second Wind attempt blocked for ${actor.name}: ${spent.reason}`);
          return { success: false, reason: spent.reason };
        }
        actionSpend = spent.handle;
      }

      // Batch update: HP restoration + use consumption + optional condition improvement + action grants
      try {
        await engine.updateActor(actor, improvements);
      } catch (writeErr) {
        if (actionSpend?.committed) {
          let refunded = false;
          try { refunded = await actionSpend.rollback(); } catch (rollbackErr) { SWSELogger.error('Second Wind action rollback threw', { error: rollbackErr }); }
          writeErr.secondWindActionRefunded = refunded === true;
          writeErr.secondWindRollbackStatus = actionSpend.rollbackStatus ?? (refunded ? 'refunded' : 'failed');
          if (!refunded) SWSELogger.error(`Second Wind write failed and the action could not be refunded for ${actor.name}; correct the action tracker by hand`);
        }
        throw writeErr;
      }
      if (activeCombatId) {
        await actor.setFlag?.('foundryvtt-swse', 'secondWindEncounterUsed', activeCombatId);
      }
      if (secondWindFeatRules.regainForcePowerOnUse) {
        await actor.setFlag?.('foundryvtt-swse', 'forcefulRecoveryPending', {
          source: 'Forceful Recovery',
          note: 'Regain one expended Force power after catching a Second Wind.',
          timestamp: Date.now()
        });
      }
      if (secondWindFeatRules.delayedHealing) {
        await actor.setFlag?.('foundryvtt-swse', 'delayedSecondWindHealing', {
          ...secondWindFeatRules.delayedHealing,
          timestamp: Date.now()
        });
      }

      // EXT-7: the committed outcome (actual HP and Condition Track as written above, never inferred from the house-rule flag).
      const conditionAfter = improvements['system.conditionTrack.current'] ?? conditionBefore;
      const committedOutcome = buildSecondWindOutcome(actor, {
        combatId: activeCombatId, hpBefore: currentHP, hpAfter: newHP, maxHP, usesRemaining: Math.max(0, uses - 1),
        conditionBefore, conditionAfter, options
      });

      const resultLog = {
        healed: actualHealing,
        newHP,
        maxHP,
        usesRemaining: Math.max(0, uses - 1)
      };

      if (committedOutcome.conditionImproved) {
        resultLog.conditionImproved = true;
        resultLog.newCondition = conditionAfter;
      }

      SWSELogger.log(`Second wind used by ${actor.name}`, resultLog);

      // Post-success riders run only now; a rider failure never changes this already-committed result.
      const riderResults = await runSecondWindRiders(engine, actor, committedOutcome);

      return {
        success: true,
        executionId: committedOutcome.executionId,
        riders: riderResults,
        healed: actualHealing,
        newHP,
        usesRemaining: Math.max(0, uses - 1),
        conditionImproved: committedOutcome.conditionImproved,
        conditionStepsApplied: committedOutcome.conditionStepsApplied,
        newCondition: committedOutcome.conditionImproved ? conditionAfter : undefined,
        grantedMoveAction: secondWindFeatRules.grantMoveActionOnUse ? true : undefined,
        grantedMovement: (secondWindFeatRules.grantMovementOnUse && (!secondWindFeatRules.halfHealingForMovement || impetuousMoveSelected)) ? true : undefined,
        delayedHealing: secondWindFeatRules.delayedHealing ?? undefined
      };

    } catch (err) {
      SWSELogger.error(`ActorEngine.applySecondWind failed for ${actor?.name ?? 'unknown actor'}`, {
        error: err
      });
      throw err;
    }
  }

export async function resetSecondWindImpl(engine, actor) {
    try {
      if (!actor) {throw new Error('resetSecondWind() called with no actor');}

      const { conMod, fortClassBonus, hasToughAsNails } = SecondWindRules.readInputs(actor, (a) => engine._getCanonicalAbilityMod(a, 'con'));
      const secondWindFeatRules = MetaResourceFeatResolver.getSecondWindRules(actor);
      // Max uses calculation delegated to SecondWindRules
      const maxUses = SecondWindRules.calculateMaxUses(conMod, fortClassBonus, secondWindFeatRules, hasToughAsNails);

      await engine.updateActor(actor, {
        'system.secondWind.max': maxUses,
        'system.secondWind.uses': maxUses
      });
      await actor.unsetFlag?.('foundryvtt-swse', 'secondWindEncounterUsed');

      SWSELogger.log(`Second wind reset for ${actor.name}`, {
        restoredUses: maxUses,
        max: maxUses
      });

      return {
        reset: true,
        restoredUses: maxUses,
        max: maxUses
      };

    } catch (err) {
      SWSELogger.error(`ActorEngine.resetSecondWind failed for ${actor?.name ?? 'unknown actor'}`, { error: err });
      throw err;
    }
  }

export async function rechargeShieldsImpl(engine, actor, { amount = 5 } = {}) {
    if (!actor) {throw new Error('rechargeShields() requires actor');}
    // Regenerating shields (certified installation) raise a vehicle's normal 5 to 10.
    amount = getEffectiveRechargeShieldsAmount(actor, amount);

    const shields = actor.system?.shields || {};
    const max = Math.max(
      Number(shields.max ?? shields.rating ?? 0) || 0,
      Number(actor.system?.shieldRating ?? 0) || 0,
      Number(actor.system?.derived?.shield?.max ?? 0) || 0
    );

    if (max <= 0) {
      return { restored: 0, current: Number(shields.value ?? 0) || 0, max: 0 };
    }

    const current = Number(actor.system?.derived?.shield?.current ?? shields.value ?? 0) || 0;
    const next = Math.min(max, current + (Number(amount) || 0));
    const restored = Math.max(0, next - current);

    if (restored > 0) {
      await engine.updateActor(actor, { 'system.shields.value': next });
    }

    return { restored, current: next, max };
  }

export async function applyHealingImpl(engine, actor, amount, source = 'healing') {
    try {
      if (!actor) {throw new Error('applyHealing() called with no actor');}
      if (typeof amount !== 'number' || amount < 0) {
        throw new Error(`Invalid healing amount: ${amount}`);
      }

      SWSELogger.debug(`ActorEngine.applyHealing → ${actor.name}`, {
        amount,
        source
      });

      if (actor.type === 'droid' && actor.system?.droidState?.destroyed === true) {
        throw new Error(`${actor.name} is destroyed and cannot be repaired or healed.`);
      }

      const currentHP = SchemaAdapters.getHP(actor);
      const maxHP = SchemaAdapters.getMaxHP(actor);
      const currentCT = Number(actor.system?.conditionTrack?.current ?? 0);
      const newHP = Math.min(maxHP, currentHP + amount);
      const actualHealing = newHP - currentHP;

      if (actualHealing === 0) {
        SWSELogger.debug(`${actor.name} healing had no effect (already at max HP)`);
        return { applied: 0, newHP };
      }

      const updates = {
        ...SchemaAdapters.setHPUpdate(newHP)
      };

      // RAW: Any healing while at 0 HP / disabled revives and moves +1 step up the CT.
      const recoveredStep = ConditionTrackRules.resolveHealingConditionRecovery(currentHP, currentCT);
      if (recoveredStep !== null) {
        updates['system.conditionTrack.current'] = recoveredStep;
      }
      if (actor.type === 'droid' && newHP > 0 && actor.system?.droidState?.status === 'disabled') {
        updates['system.droidState.status'] = 'operational';
        updates['system.droidState.disabled'] = false;
        updates['system.droidState.canBeRepaired'] = true;
      }

      await engine.updateActor(actor, updates);

      SWSELogger.log(`Healing applied to ${actor.name}: +${actualHealing}HP (now: ${newHP}/${maxHP})`, {
        source
      });

      return {
        applied: actualHealing,
        newHP
      };

    } catch (err) {
      SWSELogger.error(`ActorEngine.applyHealing failed for ${actor?.name ?? 'unknown actor'}`, {
        error: err,
        amount,
        source
      });
      throw err;
    }
  }

export async function applyConditionShiftImpl(engine, actor, direction, source = 'manual') {
    try {
      if (!actor) {throw new Error('applyConditionShift() called with no actor');}
      if (!Number.isInteger(direction) || direction === 0) {
        throw new Error(`Invalid shift direction: ${direction} (must be a non-zero integer)`);
      }

      SWSELogger.debug(`ActorEngine.applyConditionShift → ${actor.name}`, {
        direction,
        source
      });

      const shift = ConditionTrackRules.resolveConditionShift(actor, direction);

      if (shift.appliedShift === 0) {
        SWSELogger.debug(`${actor.name} condition shift had no effect (at boundary)`);
        return { applied: 0, newCondition: shift.next };
      }

      // RENDER SEQUENCING FIX: Suppress intermediate renders during condition update.
      await engine.updateActor(actor, {
        'system.conditionTrack.current': shift.next
      }, {
        render: false
      });

      const directionLabel = direction > 0 ? 'worsened' : 'improved';
      SWSELogger.log(`Condition ${directionLabel} for ${actor.name} (now: ${shift.next})`, {
        source,
        requestedShift: direction,
        implantExtraStep: shift.implantExtraStep,
        appliedShift: shift.appliedShift
      });

      return {
        applied: shift.appliedShift,
        newCondition: shift.next
      };

    } catch (err) {
      SWSELogger.error(`ActorEngine.applyConditionShift failed for ${actor?.name ?? 'unknown actor'}`, {
        error: err,
        direction,
        source
      });
      throw err;
    }
  }

export async function recoverConditionStepImpl(engine, actor, source = 'recover-action') {
    try {
      if (!actor) throw new Error('recoverConditionStep() requires actor');

      const current = Math.max(0, Number(actor.system?.conditionTrack?.current ?? 0));
      const persistent = actor.system?.conditionTrack?.persistent === true;
      if (current <= 0) return { applied: false, reason: 'no-condition' };
      if (persistent) return { applied: false, reason: 'persistent' };

      const combat = game.combat;
      const combatant = combat?.combatants?.find?.(c => c.actorId === actor.id) ?? actor.combatant;
      const inCombat = !!combat && !!combatant;

      if (!inCombat) {
        await engine.applyConditionShift(actor, -1, source);
        await actor.unsetFlag?.('foundryvtt-swse', 'conditionRecoverProgress');
        return { applied: true, stepsRecovered: 1, spent: 3, inCombat: false, complete: true };
      }

      const progress = foundry.utils.deepClone(
        actor.getFlag?.('foundryvtt-swse', 'conditionRecoverProgress') ?? {}
      );
      const combatId = combat.id;
      const round = Number(combat.round ?? 0);

      const sameCombat = progress.combatId === combatId;
      const sameRound = Number(progress.round ?? -999) == round;
      const nextRound = Number(progress.round ?? -999) == (round - 1);

      const spent = (sameCombat && (sameRound || nextRound)) ? Number(progress.spent ?? 0) + 1 : 1;
      const payload = { combatId, round, spent };

      if (spent >= 3) {
        await engine.applyConditionShift(actor, -1, source);
        await actor.unsetFlag?.('foundryvtt-swse', 'conditionRecoverProgress');
        return { applied: true, stepsRecovered: 1, spent, inCombat: true, complete: true };
      }

      await actor.setFlag?.('foundryvtt-swse', 'conditionRecoverProgress', payload);
      return { applied: false, reason: 'progress', spent, remaining: Math.max(0, 3 - spent), inCombat: true, complete: false };
    } catch (err) {
      SWSELogger.error(`ActorEngine.recoverConditionStep failed for ${actor?.name ?? 'unknown actor'}`, {
        error: err,
        source
      });
      return { applied: false, reason: 'error', error: err };
    }
  }

export async function updateActionEconomyImpl(engine, actor, actionEconomy) {
    try {
      if (!actor) {throw new Error('updateActionEconomy() called with no actor');}
      if (!actionEconomy || typeof actionEconomy !== 'object') {
        throw new Error('updateActionEconomy() requires actionEconomy object');
      }

      SWSELogger.debug(`ActorEngine.updateActionEconomy → ${actor.name}`, {
        swift: actionEconomy.swift,
        move: actionEconomy.move,
        standard: actionEconomy.standard,
        fullRound: actionEconomy.fullRound,
        reaction: actionEconomy.reaction
      });

      await engine.updateActor(actor, {
        'system.actionEconomy': actionEconomy
      });

      SWSELogger.log(`Action economy updated for ${actor.name}`, {
        actionEconomy
      });

      return { updated: true, actionEconomy };

    } catch (err) {
      SWSELogger.error(`ActorEngine.updateActionEconomy failed for ${actor?.name ?? 'unknown actor'}`, {
        error: err,
        actionEconomy
      });
      throw err;
    }
  }

export async function applySecondWindEdgeOfExhaustionImpl(engine, actor) {
    try {
      if (!actor) {throw new Error('applySecondWindEdgeOfExhaustion() requires actor');}

      // Eligibility check delegated to SecondWindRules
      const eligibility = SecondWindRules.canUseEdgeOfExhaustion(actor);
      if (!eligibility.allowed) {
        return { success: false, reason: eligibility.reason };
      }

      // Trade: Worsen condition by 1, gain 1 Second Wind use
      const currentCT = Number(actor.system.conditionTrack?.current ?? 0);
      const conditionStepCap = ConditionTrackRules.getConditionStepCap();
      const newCT = Math.min(conditionStepCap, currentCT + 1);

      await engine.updateActor(actor, {
        'system.secondWind.uses': 1,
        'system.conditionTrack.current': newCT,
        'system.conditionTrack.persistent': true
      });

      SWSELogger.log(`${actor.name} accepts Edge of Exhaustion`, {
        trade: 'condition for Second Wind',
        conditionBefore: currentCT,
        conditionAfter: newCT,
        secondWindRestored: 1
      });

      return {
        success: true,
        reason: 'Edge of Exhaustion accepted',
        condition: currentCT,
        newCondition: newCT
      };

    } catch (err) {
      SWSELogger.error(`ActorEngine.applySecondWindEdgeOfExhaustion failed for ${actor?.name ?? 'unknown actor'}`, {
        error: err
      });
      throw err;
    }
  }
