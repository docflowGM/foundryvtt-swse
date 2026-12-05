// Phase 5C ratchet, Layer C: behavioral invariants of the protected V2 combat authorities.
// Every value is computed by the REAL engines (no reimplementation). The frozen expected values live in
// data/audits/phase-5c-ratchet/combat-invariant-goldens.json, a ratchet-governed file: the feat workstream may not change it to
// accommodate a feat. Scenarios use either no feat, synthetic modifiers (pure combat semantics), or canonical feats whose shipped
// declaration is recorded as consistent with print and whose behavior the feat workstream is not changing.
// Nothing under scripts/ may import this file.
import fs from 'node:fs';
import { registerFoundryPathLoader } from './foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './foundry-shim/globals.mjs';

globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();

const math = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-roll-math.js');
const { CombatOptionResolver } = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-option-resolver.js');
const { applyTargetDamagePacketRules } = await import('/systems/foundryvtt-swse/scripts/engine/combat/damage-packet-rules.js');
const { ModifierEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js');
const { PassiveAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/passive/passive-adapter.js');
const { ActionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/action/action-engine-v2.js');
const { RageEngine } = await import('/systems/foundryvtt-swse/scripts/engine/species/rage-engine.js');

const root = new URL('../../', import.meta.url).pathname;
const PACK = fs.readFileSync(`${root}packs/feats.db`, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const packFeat = (name) => JSON.parse(JSON.stringify(PACK.find((d) => d.name === name)));
const coll = (arr) => { const a = [...arr]; a.get = (id) => a.find((i) => i.id === id); return a; };
const ab = (m) => ({ base: 10 + m * 2, racial: 0, enhancement: 0, temp: 0 });
const actor = ({ bab = 5, str = 2, dex = 2, feats = [], system = {} } = {}) => ({
  id: 'inv-actor', type: 'character', flags: {}, effects: [], getFlag() { return undefined; },
  system: { bab, baseAttackBonus: bab, level: bab, attributes: { str: ab(str), dex: ab(dex), con: ab(0), int: ab(0), wis: ab(0), cha: ab(0) }, abilities: {}, ...system },
  items: coll(feats.map((f, i) => ({ id: `feat${i}`, type: 'feat', name: f.name, system: f.system, flags: f.flags ?? {} })))
});
const ranged = () => ({ id: 'w-r', name: 'Blaster Pistol', type: 'weapon', system: { weaponCategory: 'ranged', proficiency: 'pistols', damage: '3d6' } });
const melee = () => ({ id: 'w-m', name: 'Vibro Axe', type: 'weapon', system: { weaponCategory: 'melee', proficiency: 'simple', damage: '2d6' } });
const unarmed = () => ({ id: 'w-u', name: 'Unarmed', type: 'weapon', system: { weaponCategory: 'melee', proficiency: 'simple', damage: '1d4', unarmed: true, isUnarmed: true } });
const num = (r) => (typeof r === 'number' ? r : Number(r?.total ?? r?.value ?? r?.bonus ?? NaN));
const safe = (fn) => { try { return fn(); } catch (err) { return { error: String(err?.message ?? err) }; } };
const mod = (target, type, value, sourceId) => ({ id: `${sourceId}-${type}-${value}`, source: 'item', sourceId, sourceName: sourceId, target, type, value, enabled: true, priority: 500 });

function packet({ targetId, selected = 't1', hit = true, amount = 20, improvedEvasion = false } = {}) {
  const source = actor({ feats: [packFeat('Targeted Area')] });
  const target = { id: targetId, name: targetId, type: 'character', items: coll([]), effects: [], flags: {}, getFlag() {}, system: { improvedEvasion } };
  const p = {
    amount, rawAmount: amount, type: 'normal', sourceActor: source, disposition: { hit },
    flags: { areaAttack: true, evasionApplies: true }, options: { combatOptions: { targetedArea: true } },
    workflowContext: { attack: { isArea: true }, ruleData: { areaAttack: true, evasionApplies: true }, targetedArea: { targetId: selected } }
  };
  return { p, target };
}
const packetSummary = (r) => ({ amount: r.amount, targetedAreaApplied: r.flags?.targetedAreaPreEvasionApplied === true, evasionNegated: r.flags?.evasionNegatedDamage === true });

export function computeCombatInvariants() {
  const out = {};
  // 1. Attack and damage totals without feats.
  out.attackNoFeatRanged = num(math.resolveAttackBonus(actor(), ranged(), null, {}));
  out.attackNoFeatMelee = num(math.resolveAttackBonus(actor(), melee(), null, {}));
  out.damageBonusNoFeatMelee = num(math.resolveDamageBonus(actor(), melee(), {}));
  out.damageBonusNoFeatRanged = num(math.resolveDamageBonus(actor(), ranged(), {}));
  out.damageFormulaNoFeatMelee = safe(() => math.buildDamageFormula(math.resolveDamageComposition(actor(), melee(), {})));
  // 2. Weapon dice and die steps (combat helpers + canonical attack options consistent with print).
  out.extraWeaponDice = math.buildExtraWeaponDiceFormula('2d6', 1);
  out.dieStepUp = math.stepDamageDieFormula('2d6', 1);
  out.dieStepDown = math.stepDamageDieFormula('2d6', -1);
  const rapid = { combatOptions: { rapidShot: true }, attackOptions: { rapidShot: true } };
  out.rapidShotAttack = num(math.resolveAttackBonus(actor({ feats: [packFeat('Rapid Shot')] }), ranged(), null, rapid));
  out.rapidShotFormula = safe(() => math.buildDamageFormula(math.resolveDamageComposition(actor({ feats: [packFeat('Rapid Shot')] }), ranged(), rapid)));
  out.martialArtsIIUnarmedFormula = safe(() => math.buildDamageFormula(math.resolveDamageComposition(actor({ feats: [packFeat('Martial Arts II')] }), unarmed(), {})));
  // 3. Critical-hit calculation (no D&D-style confirmation; multiplier only).
  out.criticalMultiplierMelee = safe(() => math.resolveCriticalMultiplier(actor(), melee(), {}));
  out.criticalMultiplierRanged = safe(() => math.resolveCriticalMultiplier(actor(), ranged(), {}));
  // 4. Typed modifier stacking (pure ModifierEngine semantics on synthetic modifiers).
  const A = actor();
  const resolve = (mods, target) => safe(() => { const r = ModifierEngine.resolveTargetFromModifiers(A, mods, target, {}); return num(r); });
  out.stackCompetenceHighestOnly = resolve([mod('skill.perception', 'competence', 2, 'a'), mod('skill.perception', 'competence', 3, 'b')], 'skill.perception');
  out.stackDodgeStacks = resolve([mod('defense.reflex', 'dodge', 1, 'a'), mod('defense.reflex', 'dodge', 1, 'b')], 'defense.reflex');
  out.stackUntypedStacks = resolve([mod('defense.reflex', 'untyped', 1, 'a'), mod('defense.reflex', 'untyped', 2, 'b')], 'defense.reflex');
  out.stackCircumstanceSameSource = resolve([mod('skill.stealth', 'circumstance', 2, 'a'), mod('skill.stealth', 'circumstance', 2, 'a')], 'skill.stealth');
  out.stackCircumstanceDifferentSource = resolve([mod('skill.stealth', 'circumstance', 2, 'a'), mod('skill.stealth', 'circumstance', 2, 'b')], 'skill.stealth');
  out.stackForceHighestOnly = resolve([mod('defense.will', 'force', 2, 'a'), mod('defense.will', 'force', 4, 'b')], 'defense.will');
  // 5. Defense aggregation through the PassiveAdapter -> ModifierEngine path (synthetic PASSIVE/MODIFIER feat items).
  const passive = (name, modifiers) => ({ id: name, type: 'feat', name, system: { executionModel: 'PASSIVE', subType: 'MODIFIER', abilityMeta: { modifiers } }, flags: {} });
  const D = actor(); D.items = coll([passive('Inv Dodge A', [{ target: 'defense.reflex', type: 'dodge', value: 1, enabled: true }]), passive('Inv Dodge B', [{ target: 'defense.reflex', type: 'dodge', value: 1, enabled: true }]), passive('Inv Comp', [{ target: 'defense.reflex', type: 'competence', value: 2, enabled: true }])]);
  D._passiveModifiers = {};
  for (const item of D.items) safe(() => PassiveAdapter.register(D, item));
  out.defensePassiveRegistered = safe(() => ModifierEngine._getPassiveModifiers(D).map((m) => `${m.target}:${m.type}:${m.value}`).sort());
  out.defensePassiveReflexTotal = safe(() => num(ModifierEngine.resolveTargetFromModifiers(D, ModifierEngine._getPassiveModifiers(D), 'defense.reflex', {})));
  // 6. Target-specific damage, Evasion ordering, duplicate suppression (damage-packet-rules on synthetic packets).
  const sel = packet({ targetId: 't1' });
  const selRes = applyTargetDamagePacketRules(sel.p, sel.target);
  out.targetedAreaSelected = packetSummary(selRes);
  out.targetedAreaReapplyRefused = packetSummary(applyTargetDamagePacketRules(selRes, sel.target));
  const other = packet({ targetId: 't2' });
  out.targetedAreaOtherTarget = packetSummary(applyTargetDamagePacketRules(other.p, other.target));
  const imp = packet({ targetId: 't1', improvedEvasion: true });
  out.targetedAreaThenImprovedEvasionHit = packetSummary(applyTargetDamagePacketRules(imp.p, imp.target));
  const missImp = packet({ targetId: 't2', hit: false, improvedEvasion: true });
  out.areaMissImprovedEvasion = packetSummary(applyTargetDamagePacketRules(missImp.p, missImp.target));
  const missPlain = packet({ targetId: 't2', hit: false });
  out.areaMissNoEvasionPacketRulesOnly = packetSummary(applyTargetDamagePacketRules(missPlain.p, missPlain.target));
  // 7. Attack-option identity: one option per id even when an item carries two rules for it.
  const dup = packFeat('Rapid Shot'); const rules = dup.system.abilityMeta.rules; rules.push(JSON.parse(JSON.stringify(rules[0])));
  out.attackOptionDedupeById = CombatOptionResolver.getAvailableAttackOptions(actor({ feats: [dup] }), ranged(), {}).filter((o) => o.id === 'rapidShot').length;
  // 8. Action costs (pure ActionEngine v2).
  const turn = ActionEngine.startTurn();
  out.actionTurnStart = turn;
  out.actionCosts = Object.fromEntries(['standard', 'move', 'swift', 'full-round', 'free', 'reaction'].map((t) => [t, safe(() => ActionEngine.costForActionType(t))]));
  out.actionAfterStandard = safe(() => ActionEngine.consume(turn, ActionEngine.costForActionType('standard')));
  out.actionAfterFullRound = safe(() => ActionEngine.consume(turn, ActionEngine.costForActionType('full-round')));
  // 9. Resource consumption baseline (Rage trait, no feats).
  const wookiee = { id: 'wk', type: 'character', items: [], system: { details: { species: 'Wookiee' } }, flags: {} };
  out.rageBaseUses = RageEngine.getRageUsesPerDay(wookiee);
  out.rageDurationCon0 = RageEngine.getRageDurationRounds({ system: { attributes: { con: ab(0) } } });
  return JSON.parse(JSON.stringify(out));
}
