import { isSizeUnresolvedError } from "/systems/foundryvtt-swse/scripts/engine/combat/combat-stat-rules.js";
import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";
import { isVehicleManagedWeaponItem } from "/systems/foundryvtt-swse/scripts/domain/vehicles/vehicle-weapon-damage.js";
import { computeAttackBonus, computeDamageBonus, getCoverBonus, getConcealmentMissChance, checkConcealmentHit, getFlankingBonus, getEffectiveCritRange } from "/systems/foundryvtt-swse/scripts/combat/utils/combat-utils.js";
import { SWSERoll } from "/systems/foundryvtt-swse/scripts/combat/rolls/enhanced-rolls.js";
import { DamageSystem } from "/systems/foundryvtt-swse/scripts/combat/damage-system.js";
import { CombatEngine } from "/systems/foundryvtt-swse/scripts/engine/combat/CombatEngine.js";
import { isCanonicalHintedWeapon } from "/systems/foundryvtt-swse/scripts/combat/rolls/attacks.js";
import { ResolutionContext } from "/systems/foundryvtt-swse/scripts/engine/resolution/resolution-context.js";
import { registerChatInteractionBridge } from "/systems/foundryvtt-swse/scripts/ui/chat/chat-interaction-bridge.js";

/**
 * SWSE Enhanced Combat System (UI Adapter)
 *
 * PHASE 1 REFACTOR: Thin wrapper around CombatEngine
 * - All attack orchestration moved to CombatEngine.resolveAttack()
 * - This class now handles: UI input gathering, roll execution, card display
 * - No mutation logic — all routes through ActorEngine → DamageEngine
 */
// Weapon three-gate W7 (audit section 5): a canonical weapon (or one hinting canonical identity that no longer resolves) must never
// have its damage built from the Item-level damage field. This legacy entry point (reachable through the window.SWSECombat global /
// macros) redirects such weapons to the SAME entry points the character sheet uses (SWSERoll -> attacks.js / damage.js), where the
// selected canonical profile, readiness gate and fail-closed identity checks live. Legacy/custom weapons keep the adapter below.
export { isCanonicalHintedWeapon };

export class SWSECombat {

  static getSelectedActor() { return canvas.tokens.controlled[0]?.actor ?? null; }

  /**
   * UI ADAPTER: Gather inputs → SWSERoll → CombatEngine → Display cards
   *
   * All attack resolution orchestration delegated to CombatEngine.resolveAttack()
   * This method only handles:
   * 1. Input gathering (target selection, modifiers)
   * 2. Attack roll execution (via SWSERoll)
   * 3. Engine coordination
   * 4. UI display (chat cards)
   */
  static async rollAttack(attacker, weapon, target = null, opts = {}) {
    if (!attacker || !weapon) {return;}
    if (isCanonicalHintedWeapon(weapon)) return SWSERoll.rollAttack(attacker, weapon, { ...opts, ...(target ? { target } : {}) });

    /* GATHER TARGET */
    if (!target) {
      const t = [...game.user.targets];
      if (t.length === 1) {target = t[0].actor;}
    }

    if (!target) {return;}

    /* GET TOKENS FOR FLANKING CHECK */
    const attackerToken = attacker.getActiveTokens()[0];
    const targetToken = target?.getActiveTokens()[0];

    /* GATHER MODIFIERS (UI layer only — not sent to engine) */
    const atkBonus = computeAttackBonus(attacker, weapon);
    let dmgBonus;
    try { dmgBonus = computeDamageBonus(attacker, weapon); } catch (err) {
      // AMEND-40: the damage bonus is not settled (Size Unresolved): nothing has been rolled or spent yet, so the attack is not started; the GM decides
      if (!isSizeUnresolvedError(err)) throw err;
      ui.notifications?.warn?.(`${weapon.name}: attack not rolled. ${err.message}. GM adjudicates.`);
      return null;
    }

    /* ROLL ATTACK (via SWSERoll for FP support, advantage, etc.) */
    const { roll: attackRoll } = await SWSERoll.rollAttack(attacker, weapon, { fpBefore: true });

    /* GATHER TACTICAL MODIFIERS */
    const coverType = opts.coverType || 'none';
    // PHASE 4E: Pass attacker context for IGNORE_COVER rule
    const attackerContext = new ResolutionContext(attacker);
    const coverBonus = getCoverBonus(coverType, attackerContext);

    const concealment = opts.concealment || 'none';
    const concealChance = getConcealmentMissChance(concealment);

    let flankingBonus = 0;
    if (attackerToken && targetToken && this._checkFlanking(attackerToken, targetToken)) {
      // PHASE 4E: Pass target context for CANNOT_BE_FLANKED rule
      const targetContext = new ResolutionContext(target);
      flankingBonus = getFlankingBonus(true, targetContext);
    }

    /* DELEGATE ATTACK ORCHESTRATION TO COMBATENGINE */
    const engineResult = await CombatEngine.resolveAttack({
      attacker,
      target,
      weapon,
      attackRoll,
      options: {
        coverBonus,
        concealmentMissChance: concealChance,
        flankingBonus,
        damageBonus: dmgBonus,
        modifiers: {
          flanking: flankingBonus,
          cover: coverBonus,
          concealment: concealChance
        }
      }
    });

    /* FORMAT RESULT FOR UI DISPLAY */
    const d20 = attackRoll.dice?.[0]?.results?.[0]?.result ?? 0;
    const critRange = getEffectiveCritRange(attacker, weapon);
    const result = {
      attacker,
      weapon,
      target,
      roll: attackRoll,
      d20,
      total: attackRoll.total,
      critThreat: d20 >= critRange,
      natural20: d20 === 20,
      natural1: d20 === 1,
      hit: engineResult.hit,
      adjudicated: engineResult.adjudicated === true,
      adjudicationReason: engineResult.reason ?? null,
      hitContext: engineResult.context,
      damageRoll: engineResult.damageRoll,
      damage: engineResult.damage,
      damageApplied: engineResult.damageApplied,
      threshold: engineResult.threshold
    };

    /* CREATE CHAT CARD (UI responsibility) */
    await this._createAttackCard(result);
    return result;
  }

  static async rollFullAttack(attacker, weapon, target = null, opts = {}) {
    const attacks = [];

    const doubleFeat = attacker.items.find(i => i.type === 'feat' && i.name.toLowerCase().includes('double attack'));
    const tripleFeat = attacker.items.find(i => i.type === 'feat' && i.name.toLowerCase().includes('triple attack'));

    let count = 1;
    let penalty = 0;

    if (doubleFeat) { count = 2; penalty = -5; }
    if (tripleFeat && doubleFeat) { count = 3; penalty = -10; }

    for (let i = 0; i < count; i++) {
      const r = await this.rollAttack(attacker, weapon, target, { ...opts, multipleAttackPenalty: penalty });
      attacks.push(r);
      if (i < count - 1) {await new Promise(r => setTimeout(r, 300));}
    }

    return { attacks, count, penalty };
  }

  static async rollDamage(attacker, weapon, target = null, opts = {}) {
    if (attacker && weapon && isCanonicalHintedWeapon(weapon)) {
      const canonicalRoll = await SWSERoll.rollDamage(attacker, weapon, { ...opts, ...(target ? { target } : {}) });
      return canonicalRoll ? { attacker, weapon, target, roll: canonicalRoll, total: canonicalRoll.total, formula: canonicalRoll.swseDamageFormula ?? canonicalRoll.formula, applied: false, canonical: true } : null;
    }
    // Installed vehicle weapons take their damage from the certified installation (canonical rollDamage only).
    if (isVehicleManagedWeaponItem(weapon)) { ui?.notifications?.warn?.(`${weapon.name}: roll vehicle weapon damage from the attack result.`); return null; }
    let dmgBonus;
    try { dmgBonus = computeDamageBonus(attacker, weapon); } catch (err) {
      if (!isSizeUnresolvedError(err)) throw err;
      ui.notifications?.warn?.(`${weapon.name}: damage not rolled. ${err.message}. GM adjudicates.`);
      return null;
    }
    const base = weapon.system?.damage ?? '1d6';
    const formula = `${base} + ${dmgBonus}`;
    const roll = await globalThis.SWSE.RollEngine.safeRoll(formula, attacker.getRollData?.() ?? {}, { actor: attacker, domain: 'combat.damage', context: { weaponId: weapon.id, targetId: target?.id ?? null } });

    const result = {
      attacker,
      weapon,
      target,
      roll,
      total: roll.total,
      formula,
      applied: false
    };

    await this._createDamageCard(result);
    return result;
  }

  static async applyDamage(attackerId, targetId, weaponId, amount) {
    const attacker = game.actors.get(attackerId);
    const target = game.actors.get(targetId);
    if (!attacker || !target) {return;}

    if (!(game.user.isGM || attacker.isOwner)) {
      return ui.notifications.warn('You do not have permission to apply this damage.');
    }

    await DamageSystem.applyToSelected(amount, { checkThreshold: true });
  }

  static async _createAttackCard(result) {
    const { attacker, weapon, target, roll, total, hit, hitContext, d20, critThreat, adjudicated, adjudicationReason } = result;

    let html = `
      <div class="swse-attack-card">
        <h3>${attacker.name} attacks with ${weapon.name}</h3>
        <div class="roll-line">Attack Roll: ${total} (d20=${d20})</div>
    `;

    if (target) {
      html += `
        <div class="target-line">Target: ${target.name}</div>
        <div class="def-line">Defense: ${hitContext?.defenseValue ?? 'incomplete'}</div>
        <div class="hit-line">${adjudicated ? `GM ADJUDICATES: ${adjudicationReason ?? 'defense not determined'}` : (hit ? '✔ HIT' : '✘ MISS')}</div>
      `;
      if (critThreat && hit) {html += `<div class="crit-threat">⚠ Critical Threat!</div>`;}
      if (hit) {
        html += `
          <button class="swse-roll-damage-btn"
                  data-attacker="${attacker.id}"
                  data-weapon="${weapon.id}"
                  data-target="${target.id}">
            Roll Damage
          </button>
        `;
      }
    }

    html += `</div>`;

    await SWSEChat.postHTML({ actor: attacker, content: html, rolls: [roll] });
  }

  static async _createDamageCard(result) {
    const { attacker, target, weapon, roll, total } = result;

    let html = `
      <div class="swse-damage-card">
        <h3>${weapon.name} Damage</h3>
        <div class="roll-line">Damage: ${total}</div>
    `;

    if (target) {
      html += `
        <button class="swse-apply-damage-btn"
                data-attacker="${attacker.id}"
                data-target="${target.id}"
                data-weapon="${weapon.id}"
                data-amount="${total}">
          Apply Damage
        </button>
      `;
    }

    html += `</div>`;

    await SWSEChat.postHTML({ actor: attacker, content: html, rolls: [roll] });
  }

  static _checkFlanking(attackerToken, targetToken) {
    const dist = canvas.grid.measureDistance(attackerToken, targetToken);
    if (dist > 5) {return false;}

    const allies = canvas.tokens.placeables.filter(t =>
      t !== attackerToken &&
      t.actor?.system &&
      t.document.disposition === attackerToken.document.disposition &&
      canvas.grid.measureDistance(t, targetToken) <= 5
    );

    for (const ally of allies) {
      const ang1 = Math.atan2(attackerToken.center.y - targetToken.center.y, attackerToken.center.x - targetToken.center.x);
      const ang2 = Math.atan2(ally.center.y - targetToken.center.y, ally.center.x - targetToken.center.x);
      const diff = Math.abs(ang1 - ang2);
      if (diff > Math.PI) {diff = 2 * Math.PI - diff;}
      if (diff > 2.3) {return true;}
    }
    return false;
  }

  static init() {
    // Chat button listeners are centralized in ChatInteractionBridge.
    // This legacy init remains as a compatibility entry point.
    return registerChatInteractionBridge();
  }
}

window.SWSECombat = SWSECombat;
