import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader(); installFoundryShimGlobals();
// VC-13: with every optional vehicle rule off (the default), Core vehicle math and state are untouched.
const defaults = readFileSync('scripts/utils/settings-defaults.js', 'utf8');
for (const k of ['enableEnhancedShields', 'enableEnhancedEngineer', 'enableEnhancedPilot', 'enableEnhancedCommander']) assert.match(defaults, new RegExp(`${k}:\\s*false`), `${k} defaults off`);
const rules = readFileSync('scripts/engine/combat/vehicle/VehicleRules.js', 'utf8');
for (const k of ['enableEnhancedShields', 'enableEnhancedEngineer', 'enableEnhancedPilot', 'enableEnhancedCommander', 'enableVehicleTurnController']) assert.match(rules, new RegExp(`getBoolean\\('${k}', false\\)`), `${k} read through HouseRuleService with a false default`);

const { EnhancedShields } = await import('/systems/foundryvtt-swse/scripts/engine/combat/starship/enhanced-shields.js');
const { EnhancedEngineer } = await import('/systems/foundryvtt-swse/scripts/engine/combat/starship/enhanced-engineer.js');
const { EnhancedPilot } = await import('/systems/foundryvtt-swse/scripts/engine/combat/starship/enhanced-pilot.js');
const { EnhancedCommander } = await import('/systems/foundryvtt-swse/scripts/engine/combat/starship/enhanced-commander.js');
const { VehicleTurnController } = await import('/systems/foundryvtt-swse/scripts/engine/combat/starship/vehicle-turn-controller.js');
for (const m of [EnhancedShields, EnhancedEngineer, EnhancedPilot, EnhancedCommander, VehicleTurnController]) assert.equal(m.enabled, false, `${m.name} is off by default`);

// A vehicle that would throw if any mutation path were reached.
const trap = () => { throw new Error('mutation reached while the optional rule is off'); };
const vehicle = { type: 'vehicle', name: 'V', system: { shields: { max: 40 }, enhancedShields: { fore: 10, aft: 10, port: 10, starboard: 10 } }, update: trap, updateEmbeddedDocuments: trap, setFlag: trap };
assert.deepEqual(await EnhancedShields.applyDamageToZone(vehicle, 'fore', 25), { absorbed: 0, overflow: 25 }, 'Core damage passes through untouched (the unconditional CombatEngine shield step is a no-op)');
// AMEND-34: a refusal is a structured result (no bare false/null); the stable reason says the house rule is off.
const ruleOff = (r, what) => { assert.equal(r?.ok, false, `${what}: ok:false`); assert.equal(r?.status, 'refused', `${what}: refused`); assert.equal(r?.reason, 'RULE_OFF', `${what}: RULE_OFF`); };
ruleOff(await EnhancedShields.focusShields(vehicle, 'fore'), 'focusShields');
ruleOff(await EnhancedShields.equalizeShields(vehicle), 'equalizeShields');
ruleOff(await EnhancedEngineer.allocatePower(vehicle, { weapons: 4 }), 'allocatePower');
ruleOff(await EnhancedPilot.setManeuver(vehicle, 'allOutMovement'), 'setManeuver');
ruleOff(await EnhancedCommander.issueOrder(vehicle, 'focusFire'), 'issueOrder');
ruleOff(await VehicleTurnController.advancePhase(vehicle), 'advancePhase (turn controller is inert when off)');
assert.equal(vehicle.system.enhancedShields.fore, 10, 'no state changed');
console.log('vehicle optional rules isolation: ok');

// VC-13 UI: every enhanced / phased panel is visibly identified as an optional house rule, never as Core.
for (const f of ['vehicle-pilot-maneuver-panel', 'vehicle-power-summary-panel', 'vehicle-commander-order-panel', 'vehicle-turn-phase-panel', 'vehicle-shield-management-panel']) {
  const t = readFileSync(`templates/actors/vehicle/v2/partials/${f}.hbs`, 'utf8');
  assert.match(t, /SWSE\.ActorUI\.OptionalHouseRuleChip/, `${f} carries the optional-house-rule chip`);
}
const lang = JSON.parse(readFileSync('lang/en.json', 'utf8'));
assert.equal(lang.SWSE.ActorUI.OptionalHouseRuleChip, 'Optional house rule');
console.log('vehicle optional rules labels: ok');
