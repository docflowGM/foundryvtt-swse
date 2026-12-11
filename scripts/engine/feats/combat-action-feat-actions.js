/**
 * Combat-action feat adapter (F10): Lightning Draw and the vehicle/shield swift-action COST resolver.
 * Accelerated Strike is intentionally NOT adapted here: it would need a direct FullAttackExecutor call that bypasses the sheet eligibility
 * gate (combat-action-eligibility-coverage pins the known callers), so it stays a manual card until routed through that gate.
 *
 * Certified text (data/canonical/feats.json):
 *  - Lightning Draw (Scum and Villainy): "Once per encounter, draw a holstered weapon and attack with it as a single standard action."
 *  - Accelerated Strike (Knights of the Old Republic CG): "Once per encounter, while using only weapons with which you are proficient, take a full
 *    attack as a standard action."
 * Their pack declarations (ACTION_COMPOSITION_MUTATION / ACTION_SPEED_MUTATION `usesPerEncounter: 1`) were read by no limiter; this adapter is that
 * limiter. Reused, nothing new: ActionEconomyConsumption (via the gate), EncounterUseTracker, FullAttackExecutor (actionCostOverride 'standard' is its
 * own documented hook, so the executor spends the standard action and nothing is charged twice), rollAttack (does not spend economy itself).
 * Table-declared: holstered weapon (Lightning Draw), proficiency with every weapon used (Accelerated Strike). The pack declaration's extra
 * "melee or close weapon context" for Accelerated Strike is NOT in the certified text and is not enforced here (data defect, reported).
 */
import { useEncounterAction, canUseEncounterAction, ENCOUNTER_ACTION_IO, hasItem } from "/systems/foundryvtt-swse/scripts/engine/feats/encounter-action-gate.js";

export const COMBAT_ACTION_FEAT_IO = {
  async rollAttack(actor, weapon, options) {
    const { rollAttack } = await import('/systems/foundryvtt-swse/scripts/combat/rolls/attacks.js');
    return rollAttack(actor, weapon, options);
  }
};

const LIGHTNING_DRAW = {
  key: 'feat:lightning-draw', label: 'Lightning Draw', actionType: 'standard',
  requires: [{ key: 'weaponHolstered', label: 'The weapon being drawn is holstered' }],
  summary: 'Draw a holstered weapon and attack with it as a single standard action.'
};

export class CombatActionFeatActions {
  static canLightningDraw(actor, io = ENCOUNTER_ACTION_IO) {
    if (!hasItem(actor, 'feat', 'Lightning Draw')) return { allowed: false, reason: 'no-feat' };
    return { allowed: canUseEncounterAction(actor, LIGHTNING_DRAW.key, io).available, reason: 'already-used-this-encounter' };
  }

  /** Spend one standard action, record the encounter use, then roll ONE attack with the drawn weapon (no second action charge). */
  static async lightningDraw(actor, weapon, { declared = {}, attackOptions = {}, io = COMBAT_ACTION_FEAT_IO, gateIo = ENCOUNTER_ACTION_IO } = {}) {
    if (!hasItem(actor, 'feat', 'Lightning Draw')) return { success: false, reason: 'no-feat' };
    if (!weapon) return { success: false, reason: 'weapon-required' };
    const gate = await useEncounterAction(actor, LIGHTNING_DRAW, { declared, io: gateIo, details: `Weapon: ${weapon.name ?? 'weapon'}.` });
    if (!gate.success) return gate;
    let attack;
    try { attack = await io.rollAttack(actor, weapon, attackOptions); }
    catch (err) { await this._undo(actor, LIGHTNING_DRAW.key, gate, gateIo); throw err; }
    if (!attack) { await this._undo(actor, LIGHTNING_DRAW.key, gate, gateIo); return { success: false, reason: 'attack-not-made' }; }
    return { ...gate, attack };
  }

  static async _undo(actor, key, gate, io) {
    await gate.action?.rollback?.();
    if (gate.encounterUseTracked) await io.clearUse(actor, key);
  }
}

/**
 * Swift-action COST resolver for Recharge Shields / Reroute Power (pure; reads the actor's declared rules, executes nothing).
 * The base cost of three swift actions is the figure printed in the certified text of Vehicle Systems Expertise, Mon Calamari Shipwright and Droid
 * Shield Mastery. Reductions are never combined (no printed rule adds them). The DC 30 option is reported separately as an option; whether a failed
 * attempt consumes the encounter use is not printed and is registered as a rules question (VSE-1).
 * Execution (tracking swift actions across turns, restoring SR, moving the vehicle) belongs to the vehicle/crew authorities and is NOT done here.
 */
export function resolveVehicleSystemAction(actor, actionKey) {
  const names = { 'recharge-shields': 'Recharge Shields', 'reroute-power': 'Reroute Power' };
  const name = names[actionKey];
  if (!name) return null;
  const out = { action: name, baseSwiftActions: 3, swiftActions: 3, autoSuccess: null, oncePerEncounterCheckOption: null, sources: [] };
  for (const item of Array.from(actor?.items ?? [])) {
    if (item?.type !== 'feat' || item?.system?.disabled === true) continue;
    for (const rule of Array.from(item.system?.abilityMeta?.actionRules ?? [])) {
      const t = rule?.type;
      const lists = Array.isArray(rule.actions) && rule.actions.includes(name);
      if (t === 'VEHICLE_SYSTEM_ACTION_ECONOMY' && lists) { out.swiftActions = Math.min(out.swiftActions, Number(rule.swiftActions)); out.sources.push(item.name); }
      if (t === 'VEHICLE_SYSTEM_ACTION_ECONOMY_CHECK' && lists) {
        out.oncePerEncounterCheckOption = { source: item.name, skillKey: rule.skillKey, dc: rule.dc, swiftActions: rule.swiftActions, oncePer: 'encounter', featureKey: `feat:${item.name.toLowerCase().replace(/\s+/g, '-')}:one-swift-check` };
      }
      if (actionKey === 'recharge-shields' && t === 'RECHARGE_SHIELDS_ACTION_ECONOMY') { out.swiftActions = Math.min(out.swiftActions, Number(rule.swiftActions)); out.sources.push(item.name); }
      if (actionKey === 'recharge-shields' && t === 'AUTO_SUCCEED_RECHARGE_SHIELDS') { out.autoSuccess = { source: item.name, skillKey: rule.skillKey, restores: rule.amount }; if (!out.sources.includes(item.name)) out.sources.push(item.name); }
      if (actionKey === 'reroute-power' && t === 'VEHICLE_CONDITION_RECOVERY_ACTION_ECONOMY') { out.swiftActions = Math.min(out.swiftActions, Number(rule.swiftActions)); out.sources.push(item.name); }
      if (actionKey === 'reroute-power' && t === 'AUTO_SUCCEED_REROUTE_POWER') { out.autoSuccess = { source: item.name, skillKey: rule.skillKey }; if (!out.sources.includes(item.name)) out.sources.push(item.name); }
    }
  }
  return out;
}

export default CombatActionFeatActions;
