// FC-030 protected-remainder contract (investigation; NOT in the rolling suite, NOT a Foundry test).
// Run from repo root: node tests/pending-defects/wave20/combat-tab/fc030-vehicle-authority-feedback.mjs   (exit 1 while any contract fails)
// PR 1328 made a SWITCHED-OFF house rule explain itself (bindVehicleRuleControls). With the rule ON the real starship authorities still answer
// "nothing happened" with a bare null/false and no message, so the control looks dead exactly as FC-030 describes. Executes the production
// binder wired to the production authorities exactly as vehicle-actor-sheet.js wires them (rules on).
import { registerFoundryPathLoader } from '../../../helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../../../helpers/foundry-shim/globals.mjs';
globalThis.window ??= {}; registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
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

// every house rule ON
for (const k of ['swesEnabled', 'enhancedShieldsEnabled', 'enhancedEngineerEnabled', 'enhancedPilotEnabled', 'enhancedCommanderEnabled', 'vehicleTurnControllerEnabled']) VehicleRules[k] = () => true;
const chat = [];
SWSEChat.postHTML = async (m) => { chat.push(String(m?.content ?? '')); return { id: 'm' }; };
const writes = [];
ActorEngine.updateActor = async (a, data) => { writes.push(data); };

const vehicle = (system = {}) => ({ id: 'v1', name: 'Ship', type: 'vehicle', isOwner: true, system: { shields: { max: 40 }, ...system } });
// the same wiring table the vehicle sheet passes to the binder (scripts/sheets/v2/vehicle-actor-sheet.js ~552)
const run = {
  'repair-subsystem': (actor, el) => el.dataset?.subsystem && SubsystemEngine.repairSubsystem(actor, el.dataset.subsystem),
  'advance-phase': (actor) => VehicleTurnController.advancePhase(actor),
};
const rules = { turn: VehicleTurnController, pilot: EnhancedPilot, commander: EnhancedCommander, engineer: EnhancedEngineer, shields: EnhancedShields, subsystems: SubsystemEngine };

async function click(actionName, actor, dataset) {
  const listeners = [];
  const el = { dataset, addEventListener: (_t, fn) => listeners.push(fn) };
  const root = { querySelectorAll: (sel) => (sel.includes(`"${actionName}"`) ? [el] : []) };
  bindVehicleRuleControls(root, actor, { rules, run, notify: globalThis.ui.notifications, localize: (k) => k });
  seen.length = 0; chat.length = 0; writes.length = 0;
  for (const fn of listeners) await fn({ preventDefault() {}, currentTarget: el });
  return { said: [...seen, ...chat], writes: [...writes] };
}

let failures = 0;
const check = (label, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  ${detail}`}`); };

// control: a repair that works says so (chat card) -> must PASS before and after any fix
{
  const r = await click('repair-subsystem', vehicle({ subsystems: { engines: 'damaged' } }), { subsystem: 'engines' });
  check('control: repairing a damaged subsystem posts its result', r.said.some((m) => /Repaired/i.test(m)), JSON.stringify(r.said));
}
// F1 nothing to repair: authority returns null, user told nothing
{
  const r = await click('repair-subsystem', vehicle({ subsystems: { engines: 'normal' } }), { subsystem: 'engines' });
  check('F1 repair of an undamaged subsystem explains why nothing changed', r.said.some((m) => /(undamaged|not damaged|nothing to repair|already (normal|undamaged|fully))/i.test(m)), `said=${JSON.stringify(r.said)} writes=${r.writes.length}`);
}
// F2 destroyed subsystem cannot be repaired in combat: authority returns null, user told nothing
{
  const r = await click('repair-subsystem', vehicle({ subsystems: { engines: 'destroyed' } }), { subsystem: 'engines' });
  check('F2 repair of a destroyed subsystem explains it cannot be repaired here', r.said.some((m) => /(destroyed|cannot be repaired|can't be repaired|dry ?dock)/i.test(m)), `said=${JSON.stringify(r.said)}`);
}
// F3 turn already complete: advancePhase re-runs endTurn and returns null, user told nothing
{
  const last = VehicleTurnController.PHASES.length - 1;
  const r = await click('advance-phase', vehicle({ turnState: { currentPhase: 'cleanup', phaseIndex: last, completedPhases: [], crewActed: {} } }), {});
  check('F3 advancing past the last phase says the turn is over', r.said.some((m) => /(turn (is )?(over|complete|ended)|end of (the )?turn)/i.test(m)), `said=${JSON.stringify(r.said)} writes=${r.writes.length}`);
}
console.log(failures ? `\n${failures} contract(s) FAIL` : '\nall contracts pass');
process.exit(failures ? 1 : 0);
