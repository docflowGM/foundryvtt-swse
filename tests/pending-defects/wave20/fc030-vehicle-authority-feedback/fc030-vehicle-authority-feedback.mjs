// P5C-RATCHET-AMEND-34 (DRAFT) failing-first contract, FC-030: state-changing starship methods return a STRUCTURED result {ok, reason, ...} with stable
// reason codes; no truthiness-based caller may turn a refusal into a success card. NOT in the rolling suite, NOT a Foundry acceptance test.
// Run from the repo root: node tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs   (exit 1 while any contract fails)
// Production code: the six scripts/engine/combat/starship authorities, bindVehicleRuleControls, CombatEngine pass-throughs. The reason CODES below are the
// draft's proposal (illustrative; the amendment may rename them as long as they stay stable strings). This test adds NO Mechanics DC, action cost or
// repair expense: every house-rule number it touches already exists in the authorities (see the amendment, section "Not changed").
import { registerFoundryPathLoader } from '../../../helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../../../helpers/foundry-shim/globals.mjs';
globalThis.window ??= {}; registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.localStorage ??= { getItem() { return null; }, setItem() {}, removeItem() {} };
globalThis.CONFIG ??= { SWSE: {}, Actor: {}, Item: {}, statusEffects: [] };
globalThis.foundry.applications ??= {};
globalThis.foundry.applications.api ??= { ApplicationV2: class {}, DialogV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.foundry.applications.sheets ??= { ActorSheetV2: class {}, ItemSheetV2: class {} };
const seen = [];
globalThis.ui = { notifications: { warn: (m) => seen.push(`warn:${m}`), info: (m) => seen.push(`info:${m}`), error: (m) => seen.push(`error:${m}`) } };

const { bindVehicleRuleControls } = await import('/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/vehicle-rule-controls.js');
const { VehicleRules } = await import('/systems/foundryvtt-swse/scripts/engine/combat/vehicle/VehicleRules.js');
const { SubsystemEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/starship/subsystem-engine.js');
const { VehicleTurnController } = await import('/systems/foundryvtt-swse/scripts/engine/combat/starship/vehicle-turn-controller.js');
const { EnhancedShields } = await import('/systems/foundryvtt-swse/scripts/engine/combat/starship/enhanced-shields.js');
const { EnhancedEngineer } = await import('/systems/foundryvtt-swse/scripts/engine/combat/starship/enhanced-engineer.js');
const { EnhancedPilot } = await import('/systems/foundryvtt-swse/scripts/engine/combat/starship/enhanced-pilot.js');
const { EnhancedCommander } = await import('/systems/foundryvtt-swse/scripts/engine/combat/starship/enhanced-commander.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
const { CombatEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/CombatEngine.js');

const RULES = ['swesEnabled', 'enhancedShieldsEnabled', 'enhancedEngineerEnabled', 'enhancedPilotEnabled', 'enhancedCommanderEnabled', 'vehicleTurnControllerEnabled', 'subsystemRepairCostEnabled'];
const setRules = (on, except = []) => { for (const k of RULES) VehicleRules[k] = () => (except.includes(k) ? false : on); };
setRules(true, ['subsystemRepairCostEnabled']);
const chat = [], writes = [];
SWSEChat.postHTML = async (m) => { chat.push(String(m?.content ?? '')); return { id: 'm' }; };
ActorEngine.updateActor = async (_a, data) => { writes.push(Object.keys(data ?? {})); };
const vehicle = (system = {}) => ({ id: 'v1', name: 'Ship', type: 'vehicle', isOwner: true, system: { shields: { max: 40 }, ...system } });
const reset = () => { seen.length = 0; chat.length = 0; writes.length = 0; };
const isFail = (r, code) => r && typeof r === 'object' && r.ok === false && r.reason === code && typeof r.message === 'string' && r.message.length > 0;
const quiet = () => chat.length === 0 && writes.length === 0;

let failures = 0;
const check = (label, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  ${detail}`}`); };

// ---- C0 controls (pass on main, must stay): a real repair posts its card and writes only the subsystem tier; no cost is invented even with the cost rule on
{
  reset(); setRules(true);                                                           // every house rule ON, including enableSubsystemRepairCost
  const r = await SubsystemEngine.repairSubsystem(vehicle({ subsystems: { engines: 'damaged' } }), 'engines');
  check('C0a a real repair posts its card', chat.some((m) => /Repaired/i.test(m)), JSON.stringify(chat));
  check('C0b a real repair writes only the subsystem tier: no credits, hull, action or expense write (no invented cost)', writes.length === 1 && writes[0].every((k) => /subsystem/i.test(k)), JSON.stringify(writes));
  check('C0c a real repair reports ok:true, the old and new tier', r?.ok === true && r?.oldTier === 'damaged' && r?.newTier && r.newTier !== 'damaged', JSON.stringify(r));   // fails on main: no ok field
  setRules(true, ['subsystemRepairCostEnabled']);
}
// ---- R1..R3 SubsystemEngine
{
  reset(); const r1 = await SubsystemEngine.repairSubsystem(vehicle({ subsystems: { engines: 'normal' } }), 'engines');
  check('R1 repair of an undamaged subsystem: ok:false NOTHING_TO_REPAIR, no card, no write', isFail(r1, 'NOTHING_TO_REPAIR') && quiet(), `r=${JSON.stringify(r1)} chat=${chat.length} writes=${writes.length}`);
  reset(); const r2 = await SubsystemEngine.repairSubsystem(vehicle({ subsystems: { engines: 'destroyed' } }), 'engines');
  check('R2 repair of a destroyed subsystem: ok:false DESTROYED_NEEDS_DRYDOCK, no card, no write', isFail(r2, 'DESTROYED_NEEDS_DRYDOCK') && quiet(), `r=${JSON.stringify(r2)}`);
  reset(); setRules(false);
  const r3 = await SubsystemEngine.repairSubsystem(vehicle({ subsystems: { engines: 'damaged' } }), 'engines');
  check('R3 with the house rule off the AUTHORITY itself refuses (RULE_OFF); it does not rely on the sheet gate', isFail(r3, 'RULE_OFF') && quiet(), `r=${JSON.stringify(r3)} writes=${JSON.stringify(writes)}`);
  setRules(true, ['subsystemRepairCostEnabled']);
}
// ---- R4..R5 VehicleTurnController
{
  const last = VehicleTurnController.PHASES.length - 1;
  const done = () => vehicle({ turnState: { currentPhase: 'cleanup', phaseIndex: last, completedPhases: [], crewActed: {} } });
  reset(); const r4 = await VehicleTurnController.advancePhase(done());
  check('R4a advancing a finished turn: ok:false TURN_COMPLETE', isFail(r4, 'TURN_COMPLETE'), `r=${JSON.stringify(r4)}`);
  check('R4b ...and it neither rewrites turnState nor posts a success card (no repeated write on every press)', quiet(), `writes=${JSON.stringify(writes)} chat=${chat.length}`);
  reset(); setRules(false);
  const r5a = await VehicleTurnController.advancePhase(vehicle()); const r5b = await VehicleTurnController.startTurn(vehicle());
  check('R5 with the rule off, advancePhase and startTurn refuse with RULE_OFF', isFail(r5a, 'RULE_OFF') && isFail(r5b, 'RULE_OFF') && quiet(), `a=${JSON.stringify(r5a)} b=${JSON.stringify(r5b)}`);
  setRules(true, ['subsystemRepairCostEnabled']);
  reset(); const ok = await VehicleTurnController.advancePhase(vehicle({ turnState: { currentPhase: 'commander', phaseIndex: 0, completedPhases: [], crewActed: {} } }));
  check('R5c control shape: a real advance reports ok:true and the new phase', ok?.ok === true && typeof ok.phase === 'string', `r=${JSON.stringify(ok)}`);   // fails on main: returns the bare phase string
  // CombatEngine pass-throughs must hand the structured result on untouched (no truthiness coercion)
  reset(); const viaEngine = await CombatEngine.advanceVehiclePhase(done());
  check('R5d CombatEngine.advanceVehiclePhase returns the structured result', isFail(viaEngine, 'TURN_COMPLETE'), `r=${JSON.stringify(viaEngine)}`);
}
// ---- R6 shield operations that are unavailable never post a success card
{
  const noShields = () => vehicle({ shields: { max: 0 } });
  for (const [label, call] of [['focusShields', () => EnhancedShields.focusShields(noShields(), 'fore')], ['equalizeShields', () => EnhancedShields.equalizeShields(noShields())], ['redistribute', () => EnhancedShields.redistribute(noShields(), { fore: 0, aft: 0, port: 0, starboard: 0 })]]) {
    reset(); const r = await call();
    check(`R6 ${label} on a ship with no shields: ok:false NO_SHIELDS, no "Shields Redistributed" card, no write`, isFail(r, 'NO_SHIELDS') && quiet(), `r=${JSON.stringify(r)} chat=${chat.length} writes=${writes.length}`);
  }
  reset(); const bad = await EnhancedShields.focusShields(vehicle(), 'dorsal');
  check('R6b an invalid zone: ok:false with a stable reason (INVALID_ZONE)', isFail(bad, 'INVALID_ZONE'), JSON.stringify(bad));
  reset(); const over = await EnhancedShields.redistribute(vehicle(), { fore: 50, aft: 0, port: 0, starboard: 0 });
  check('R6c a distribution above capacity: ok:false OVER_CAPACITY, not a bare false', isFail(over, 'OVER_CAPACITY') && quiet(), JSON.stringify(over));
}
// ---- R7 Pilot / Commander / Engineer: the refusal paths that today return a bare false
{
  reset(); const a = await EnhancedPilot.setManeuver(vehicle(), 'no-such-maneuver');
  check('R7a Pilot: unknown maneuver -> ok:false UNKNOWN_MANEUVER', isFail(a, 'UNKNOWN_MANEUVER') && quiet(), JSON.stringify(a));
  reset(); const b = await EnhancedCommander.issueOrder(vehicle(), 'no-such-order');
  check('R7b Commander: unknown order -> ok:false UNKNOWN_ORDER', isFail(b, 'UNKNOWN_ORDER') && quiet(), JSON.stringify(b));
  reset(); const c = await EnhancedEngineer.allocatePower(vehicle(), { weapons: 4, shields: 4, engines: 4 });
  check('R7c Engineer: allocation above the budget -> ok:false OVER_BUDGET', isFail(c, 'OVER_BUDGET') && quiet(), JSON.stringify(c));
  reset(); setRules(false);
  const d = [await EnhancedPilot.setManeuver(vehicle(), 'evasive'), await EnhancedCommander.issueOrder(vehicle(), 'focus-fire'), await EnhancedEngineer.allocatePower(vehicle(), { weapons: 2, shields: 2, engines: 2 }), await EnhancedShields.equalizeShields(vehicle())];
  check('R7d with the rules off every authority answers RULE_OFF itself', d.every((r) => isFail(r, 'RULE_OFF')) && quiet(), JSON.stringify(d));
  setRules(true, ['subsystemRepairCostEnabled']);
}
// ---- R8 no caller may turn a refusal into a success card (truthiness-based callers migrated in the same change)
{
  const realRepair = SubsystemEngine.repairSubsystem;
  for (const refusal of [null, { ok: false, reason: 'NOTHING_TO_REPAIR', message: 'x' }]) {
    SubsystemEngine.repairSubsystem = async () => refusal;
    reset(); const r = await EnhancedEngineer.attemptRepair(vehicle({ subsystems: { engines: 'damaged' } }), { name: 'Eng' }, 'engines', 30);
    check(`R8a attemptRepair does not post "Repair Successful" when repairSubsystem refused (${refusal === null ? 'null' : 'structured'})`, !chat.some((m) => /Repair Successful/i.test(m)) && r?.success !== true, `r=${JSON.stringify(r)} chat=${JSON.stringify(chat)}`);
  }
  SubsystemEngine.repairSubsystem = realRepair;
  const realSet = EnhancedPilot.setManeuver;
  for (const refusal of [false, { ok: false, reason: 'RULE_OFF', message: 'x' }]) {
    EnhancedPilot.setManeuver = async () => refusal;
    reset(); const r = await EnhancedPilot.attemptTrickManeuver(vehicle(), { name: 'T' }, 20, 5);
    check(`R8b attemptTrickManeuver does not post a success card when setManeuver refused (${refusal === false ? 'false' : 'structured'})`, !chat.some((m) => /Success/i.test(m)) && r?.success !== true, `r=${JSON.stringify(r)} chat=${JSON.stringify(chat)}`);
  }
  EnhancedPilot.setManeuver = realSet;
  const realOrder = EnhancedCommander.issueOrder;
  EnhancedCommander.issueOrder = async () => ({ ok: false, reason: 'RULE_OFF', message: 'x' });
  reset(); const ba = await EnhancedCommander.battleAnalysis(vehicle(), { name: 'T', type: 'vehicle', system: {} }, { name: 'Cmdr' }, 25);
  check('R8c battleAnalysis does not reveal target data when issueOrder refused', ba?.success !== true && !chat.some((m) => /Battle Analysis —/i.test(m)), `r=${JSON.stringify(ba)}`);
  EnhancedCommander.issueOrder = realOrder;
}
// ---- R9 the sheet binder reads the structured result and says why; a successful result adds no extra notification
{
  const run = { 'repair-subsystem': (actor, el) => SubsystemEngine.repairSubsystem(actor, el.dataset.subsystem), 'advance-phase': (actor) => VehicleTurnController.advancePhase(actor) };
  const rules = { turn: VehicleTurnController, pilot: EnhancedPilot, commander: EnhancedCommander, engineer: EnhancedEngineer, shields: EnhancedShields, subsystems: SubsystemEngine };
  const click = async (name, actor, dataset) => {
    const ls = []; const el = { dataset, addEventListener: (_t, fn) => ls.push(fn) };
    bindVehicleRuleControls({ querySelectorAll: (sel) => (sel.includes(`"${name}"`) ? [el] : []) }, actor, { rules, run, notify: globalThis.ui.notifications, localize: (k) => k });
    reset(); for (const fn of ls) await fn({ preventDefault() {}, currentTarget: el }); return [...seen];
  };
  const f1 = await click('repair-subsystem', vehicle({ subsystems: { engines: 'normal' } }), { subsystem: 'engines' });
  check('R9a the binder tells the user why an undamaged subsystem was not repaired', f1.some((m) => /(nothing to repair|not damaged|undamaged|already)/i.test(m)), JSON.stringify(f1));
  const f2 = await click('repair-subsystem', vehicle({ subsystems: { engines: 'destroyed' } }), { subsystem: 'engines' });
  check('R9b the binder tells the user a destroyed subsystem needs a drydock', f2.some((m) => /(dry ?dock|destroyed)/i.test(m)), JSON.stringify(f2));
  const last = VehicleTurnController.PHASES.length - 1;
  const f3 = await click('advance-phase', vehicle({ turnState: { currentPhase: 'cleanup', phaseIndex: last, completedPhases: [], crewActed: {} } }), {});
  check('R9c the binder tells the user the turn is already complete', f3.some((m) => /(turn (is )?(over|complete|ended)|already)/i.test(m)), JSON.stringify(f3));
  const ok = await click('repair-subsystem', vehicle({ subsystems: { engines: 'damaged' } }), { subsystem: 'engines' });
  check('R9d control: a successful repair adds no notification beyond the authority card', ok.length === 0 && chat.some((m) => /Repaired/i.test(m)), `seen=${JSON.stringify(ok)}`);
}
console.log(failures ? `\n${failures} contract(s) FAIL` : '\nall contracts pass');
process.exit(failures ? 1 : 0);
