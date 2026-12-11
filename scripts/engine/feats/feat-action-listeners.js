/**
 * Feat Action Listeners
 *
 * Registers Hooks.on() listeners for feats that trigger on game events
 * (combat outcomes, damage, actions, etc.)
 *
 * Registered feats:
 * - Sadistic Strike: Move opponent -1 step on CT when delivering Coup de Grace
 * - Stay Up: legacy pre-damage hook for half damage and CT cost
 * Bone Crusher is applied once by the damage-packet path (grapple-expanded-runtime-patches.js); its former grapple-maneuver listener
 * here applied a second shift for the same damage and was retired (tests/feat-bone-crusher-single-application.test.mjs).
 * - (Future) Forceful Strike: Spend Force Point to move target -1 step on CT with Force Stun
 * - (Future) Forceful Telekinesis: Spend Force Point to move target -1 step on CT with Move Object
 */

import { MetaResourceFeatResolver } from "/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js";
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { ConditionTrackRules } from "/systems/foundryvtt-swse/scripts/engine/combat/ConditionTrackRules.js";
import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";

function normalizeFeatName(value) {
  return String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function normalizeRuleType(value) {
  return String(value ?? '').trim().toUpperCase();
}

function asArray(value) {
  if (Array.isArray(value)) return value;
  if (value === undefined || value === null) return [];
  return [value];
}

function activeCombatId() {
  return game?.combat?.started && game.combat?.id ? game.combat.id : null;
}

function actorHasFeat(actor, featName) {
  const wanted = normalizeFeatName(featName);
  try {
    return Array.from(actor?.items ?? []).some(item => item?.type === 'feat'
      && item?.system?.disabled !== true
      && normalizeFeatName(item?.name) === wanted);
  } catch (_err) {
    return false;
  }
}

function actorConditionTrackRules(actor) {
  const rules = [];
  try {
    for (const item of Array.from(actor?.items ?? [])) {
      if (!['feat', 'talent'].includes(item?.type) || item?.system?.disabled === true) continue;
      for (const rule of asArray(item?.system?.abilityMeta?.resourceRules?.conditionTrack)) {
        rules.push({ ...rule, sourceName: item.name, sourceId: item.id });
      }
    }
  } catch (_err) {
    // Treat malformed actor/items as having no condition-track rules.
  }
  return rules;
}

function findConditionTrackRule(actor, type) {
  const wanted = normalizeRuleType(type);
  return actorConditionTrackRules(actor).find(rule => normalizeRuleType(rule?.type) === wanted) ?? null;
}

function conditionStep(actor) {
  return Math.max(0, Number(actor?.system?.conditionTrack?.current ?? 0) || 0);
}

function canWorsenCondition(actor) {
  return !!actor && conditionStep(actor) < ConditionTrackRules.getConditionStepCap();
}

function uniqueActors(values = []) {
  const seen = new Set();
  const out = [];
  for (const value of values) {
    const actor = value?.actor ?? value;
    if (!actor?.id || seen.has(actor.id)) continue;
    seen.add(actor.id);
    out.push(actor);
  }
  return out;
}

export class FeatActionListeners {
  /**
   * Initialize all feat action listeners.
   * Called from init-hooks during ready phase.
   */
  static initialize() {
    SWSELogger.log('[FeatActionListeners] Initializing feat action listeners');

    this._registerSadisticStrike();
    // Future listeners will be registered here
    // this._registerForcefulStrike();
    // this._registerForcefulTelekinesis();
  }

  /* ---------------------------------------- */
  /* SADISTIC STRIKE                          */
  /* ---------------------------------------- */
  /**
   * Sadistic Strike: Move opponent -1 step on CT when delivering Coup de Grace.
   * Listens for swse.coupDeGrace event emitted by CombatEngine.
   */
  static _registerSadisticStrike() {
    Hooks.on('swse.coupDeGrace', async (context = {}) => {
      const { attacker, target } = context;
      if (!attacker) return;

      const ctRules = MetaResourceFeatResolver.getConditionTrackRules(attacker);
      if (!ctRules.moveTargetCtOnCoupDeGrace && !findConditionTrackRule(attacker, 'MOVE_TARGET_CT_ON_COUP_DE_GRACE')) {
        return;
      }

      const explicitTargets = uniqueActors([
        ...(Array.isArray(context.affectedActors) ? context.affectedActors : []),
        ...(Array.isArray(context.observers) ? context.observers : []),
        ...(Array.isArray(context.targets) ? context.targets : [])
      ]);
      const affected = explicitTargets.length ? explicitTargets : uniqueActors([target]);

      for (const affectedActor of affected) {
        if (!affectedActor || affectedActor.id === attacker.id) continue;
        if (!canWorsenCondition(affectedActor)) continue;

        try {
          const oldCT = conditionStep(affectedActor);
          await ActorEngine.applyConditionShift(affectedActor, 1, 'Sadistic Strike');
          const newCT = conditionStep(affectedActor);

          SWSELogger.log(
            `[FeatActionListeners] Sadistic Strike applied by ${attacker.name}: ` +
            `${affectedActor.name} moved from CT ${oldCT} to CT ${newCT}`
          );

          ui.notifications.info(
            `${attacker.name} uses Sadistic Strike: ${affectedActor.name} moved -1 step on the Condition Track.`
          );
        } catch (err) {
          SWSELogger.error('[FeatActionListeners] Sadistic Strike error:', err);
        }
      }
    });

    SWSELogger.log('[FeatActionListeners] Sadistic Strike listener registered');
  }

  /* ---------------------------------------- */
  /* STAY UP (legacy listener retired)        */
  /* ---------------------------------------- */
  // The former swse.damage-before listener opened a Dialog and wrote context.damage AFTER the answer. Hooks.callAll() does not await async
  // listeners, so CombatEngine had already applied full damage by then: the player paid the Condition Track step and the once-per-encounter
  // use but never received the half damage. Stay Up executes in DamageResolutionEngine.resolveDamage (options.stayUp / options.useStayUp
  // with the STAY_UP_HALF_DAMAGE_AND_CT carrier), which halves the HP damage, shifts the track and marks the encounter use in one place
  // (tests/stay-up-legacy-listener-retired.test.mjs). A damage-application surface that passes that option is the remaining UI need.

  /* ---------------------------------------- */
  /* FUTURE: FORCEFUL STRIKE                  */
  /* ---------------------------------------- */
  // static _registerForcefulStrike() {
  //   // Listen for Force Stun activation
  //   // When Force Stun is resolved:
  //   //   - Check if attacker has Forceful Strike
  //   //   - If yes: Offer to spend Force Point to move target -1 step on CT
  // }

  /* ---------------------------------------- */
  /* FUTURE: FORCEFUL TELEKINESIS             */
  /* ---------------------------------------- */
  // static _registerForcefulTelekinesis() {
  //   // Listen for Move Object activation
  //   // When Move Object is resolved:
  //   //   - Check if user has Forceful Telekinesis
  //   //   - If yes: Offer to spend Force Point to move target -1 step on CT
  // }
}
