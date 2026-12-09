// Vehicle authority — failure-first spec S7 (AUD-RQ-SKL-002 ruling). OWNER: vehicle / general architecture workstream, NOT the Skill Engine.
// Owner ruling 2026-12-08 (Core Rulebook p.168, Vehicle Defenses): Reflex Defense = 10 + vehicle Dexterity modifier + vehicle size modifier
// + (vehicle armor bonus OR the pilot's heroic level). The Pilot skill modifier is not part of it; the printed formula has no handling term.
// computeVehicleReflexDefense() (scripts/engine/combat/vehicles/utils/vehicle-calculations.js) adds system.skills.pilot.total and
// system.vehicle.handling instead. It has no caller at the time of writing; live vehicle Reflex comes from printed/statblock values in
// scripts/actors/v2/vehicle-derived-builder.js, which applies no pilot-heroic-level option. The vehicle owner reconciles both; patching the
// missing skill field alone would keep the wrong formula. NOT in the rolling suite; guarded by the Stage A guard. Non-mutating.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from '../helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
Math.clamp ??= (v, lo, hi) => Math.min(Math.max(v, lo), hi); // Foundry core helper used by the condition-track penalty
const { computeVehicleReflexDefense } = await import('/systems/foundryvtt-swse/scripts/engine/combat/vehicles/utils/vehicle-calculations.js');
const vehicle = (pilotTotal, handling) => ({ system: { size: 'colossal', skills: { pilot: { total: pilotTotal } }, vehicle: { handling }, conditionTrack: { current: 0 } } });
const base = computeVehicleReflexDefense(vehicle(0, 0)).reflex;
assert.equal(computeVehicleReflexDefense(vehicle(12, 0)).reflex, base, 'the Pilot skill modifier is not part of vehicle Reflex Defense (Core p.168)');
assert.equal(computeVehicleReflexDefense(vehicle(0, 3)).reflex, base, 'handling is not a term of the printed vehicle Reflex formula (Core p.168)');
console.log('S7 vehicle Reflex excludes Pilot skill OK');
