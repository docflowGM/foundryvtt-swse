/**
 * Treat Injury talent adapter (F11): Dull the Pain and Battlefield Remedy.
 *
 * Certified text (packs/talents.db):
 *  - Dull the Pain (Force Unleashed Campaign Guide p.102): "As a full-round action, you can make a DC 15 Treat Injury check on an adjacent
 *    living creature to move it +1 step along the condition track."
 *  - Battlefield Remedy (Galaxy at War p.21): "When you succeed on a Treat Injury check to administer First Aid, the tended creature also
 *    moves +1 step on the condition track."
 *
 * Authorities reused, nothing new: Skill Engine V2 (`rollSkillCheck`), ActionEconomyConsumption (full-round debit with rollback),
 * ActorEngine.applyConditionShift (+1 step = shift -1). Adjacency is table-resolved (owner decision 2026-12-11): the player/GM is responsible for it; the adapter does not check it.
 * Not invented here: equipment/access, persistent-condition and usage-limit rules. A shift is delegated to the Condition Track rules.
 * Target legality reuses the project's existing Treat Injury exclusion (no droids or vehicles; see GMCombatRecoveryService.performTreatInjury).
 */
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";
import { canonicalTalentUuid, sourceUuidOfEmbedded } from "/systems/foundryvtt-swse/scripts/data/talent-source-identity.js";

// Canonical compendium _ids (packs/talents.db). Ownership is identity-first: an item linked to a DIFFERENT compendium talent never satisfies
// the requirement by display name; only a legacy item with no source link keeps the name match.
const TALENT_IDS = { 'Dull the Pain': 'd32459fe16029f2a', 'Battlefield Remedy': 'bc7647fb4684b80f' };

// Injectable for offline tests (same pattern as LIGHTSABER_TALENT_IO).
export const TREAT_INJURY_TALENT_IO = {
  // Lazy: the rolls stack pulls in Application classes; the GM recovery service imports this module for the First Aid rider only.
  async rollSkillCheck(actor, skillKey, options) {
    const { rollSkillCheck } = await import('/systems/foundryvtt-swse/scripts/rolls/skills.js');
    return rollSkillCheck(actor, skillKey, options);
  },
  async spendAction(actor, actionType, metadata) {
    const { ActionEconomyConsumption } = await import('/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-consumption.js');
    return ActionEconomyConsumption.spend(actor, actionType, metadata);
  }
};

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hasTalent = (actor, name) => !!actor?.items?.some?.((i) => {
  if (i?.type !== 'talent' || i?.system?.disabled === true) return false;
  const linked = sourceUuidOfEmbedded(i);
  if (linked) return linked === canonicalTalentUuid(TALENT_IDS[name]);
  return String(i.name).toLowerCase() === name.toLowerCase();
});
const ctOf = (a) => Math.max(0, Number(a?.system?.conditionTrack?.current ?? 0) || 0);
const isDroid = (a) => a?.type === 'droid' || a?.system?.isDroid === true;
const isVehicle = (a) => a?.type === 'vehicle' || a?.type === 'starship' || a?.system?.isVehicle === true || a?.system?.isStarship === true;

function legality(target) {
  if (!target) return 'Declare the adjacent creature to treat.';
  if (isDroid(target) || isVehicle(target)) return 'Treat Injury cannot be used on droids or vehicles.';
  if (target.canUserModify?.(globalThis.game?.user, 'update') === false) return 'You lack permission to change that creature.';
  return null;
}

async function post(actor, title, body, flags = {}) {
  return SWSEChat.postHTML({ actor, content: `<section class="swse-chat-card"><header><strong>${esc(title)}</strong></header>${body}</section>`, flags: { 'foundryvtt-swse': { treatInjuryTalent: true, talentName: title, ...flags } } });
}

export class TreatInjuryTalentActions {
  /** Dull the Pain: full-round, DC 15 Treat Injury on a declared adjacent living creature; success moves it +1 step. Adjacency is
   * the player's and GM's responsibility (owner decision 2026-12-11: table-resolved; the adapter does not check it). */
  static async dullThePain(actor, target, options = {}) {
    if (!hasTalent(actor, 'Dull the Pain')) return { success: false, reason: 'no-talent' };
    const illegal = legality(target);
    if (illegal) return { success: false, reason: 'illegal-target', message: illegal };
    if (ctOf(target) <= 0) return { success: false, reason: 'nothing-to-restore', message: `${target.name} is already at the top of the Condition Track.` };

    const action = await TREAT_INJURY_TALENT_IO.spendAction(actor, 'full-round', { actionName: 'Dull the Pain', abilitySourceRef: 'treat-injury:dullThePain' });
    if (action?.permitted === false || action?.allowed === false) return { success: false, reason: 'insufficient-action' };

    let roll;
    try {
      roll = await TREAT_INJURY_TALENT_IO.rollSkillCheck(actor, 'treatInjury', {
        dc: 15, source: 'dull-the-pain', resultConsumer: 'Dull the Pain', skillUse: { key: 'dull-the-pain', label: 'Dull the Pain' },
        sourceElement: options.sourceElement ?? null
      });
    } catch (err) { await action?.rollback?.(); throw err; }
    if (!roll) { await action?.rollback?.(); return { success: false, reason: 'roll-cancelled' }; } // no check was made: the action is returned

    const total = Number(roll.total ?? roll.finalTotal ?? roll.kept?.total);
    const passed = roll.success ?? (Number.isFinite(total) && total >= 15);
    if (!passed) {
      await post(actor, 'Dull the Pain', `<p>${esc(actor.name)}'s Treat Injury check${Number.isFinite(total) ? ` (${total})` : ''} fails DC 15 on <strong>${esc(target.name)}</strong>; the full-round action is spent.</p>`);
      return { success: false, reason: 'check-failed', total };
    }
    try {
      const shifted = await ActorEngine.applyConditionShift(target, -1, 'Dull the Pain');
      if (!shifted || !(Number(shifted.applied) < 0)) {
        // The Condition Track rules refused the step (for example a persistent condition): never report a movement that did not happen.
        await post(actor, 'Dull the Pain', `<p>The check succeeded but <strong>${esc(target.name)}</strong> did not move along the Condition Track (the Condition Track rules applied no change). The action is spent.</p>`);
        return { success: false, reason: 'no-condition-change', total, shifted };
      }
      await post(actor, 'Dull the Pain', `<p>${esc(actor.name)} succeeds on DC 15 Treat Injury; <strong>${esc(target.name)}</strong> moves +1 step along the Condition Track (now step ${shifted?.newCondition ?? '?'}).</p>`, { targetActorId: target.id });
      return { success: true, total, shifted };
    } catch (err) {
      await post(actor, 'Dull the Pain', `<p>The check succeeded but the Condition Track update for <strong>${esc(target.name)}</strong> FAILED (${esc(err?.message ?? err)}). The action is spent; apply +1 step manually.</p>`);
      return { success: false, reason: 'update-failed', total, error: String(err?.message ?? err) };
    }
  }

  /**
   * Battlefield Remedy rider on an EXISTING successful First Aid (no second check, no second action). Called by the First Aid authority
   * once per tended creature after the check succeeded. Returns null when the treater lacks the talent.
   */
  static async afterFirstAidSuccess(treater, tended) {
    if (!treater || !tended || !hasTalent(treater, 'Battlefield Remedy')) return null;
    if (treater.canUserModify?.(globalThis.game?.user, 'update') === false) return { applied: false, reason: 'You lack permission to act as that treating actor.' };
    const illegal = legality(tended);
    if (illegal) return { applied: false, reason: illegal };
    if (ctOf(tended) <= 0) return { applied: false, reason: 'already at the top of the Condition Track' };
    try {
      const shifted = await ActorEngine.applyConditionShift(tended, -1, 'Battlefield Remedy');
      if (!shifted || !(Number(shifted.applied) < 0)) {
        // The Condition Track rules refused the step (for example a persistent condition): never report a movement that did not happen.
        await post(treater, 'Battlefield Remedy', `<p>First Aid succeeded but <strong>${esc(tended.name)}</strong> did not move along the Condition Track (the Condition Track rules applied no change).</p>`, { targetActorId: tended.id });
        return { applied: false, reason: 'no-condition-change', shifted };
      }
      await post(treater, 'Battlefield Remedy', `<p><strong>${esc(tended.name)}</strong> also moves +1 step along the Condition Track from ${esc(treater.name)}'s successful First Aid.</p>`, { targetActorId: tended.id });
      return { applied: true, shifted };
    } catch (err) {
      return { applied: false, reason: String(err?.message ?? err), failed: true };
    }
  }
}

export default TreatInjuryTalentActions;
