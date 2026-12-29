import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
const { buildVehicleWeaponMountPanel } = await import('../scripts/sheets/v2/vehicle-sheet/vehicle-context-builder.js');
const veh = (crewPositions) => ({ type: 'vehicle', isOwner: true, items: [], system: { crewPositions, weapons: [{ name: 'Port Lasers', crewRole: 'gunner', operatorStation: 'gunner' }, { name: 'Starboard Lasers', crewRole: 'gunner', operatorStation: 'gunner-2' }] } });
// UI-02: the operator label comes from the assigned crew, not a hard-coded "Unassigned"
let panel = buildVehicleWeaponMountPanel(veh({ gunner: { name: 'Lead', uuid: 'Actor.l1' }, 'gunner-2': { name: 'Wing', uuid: 'Actor.w1' } }));
assert.deepEqual(panel.mounts.map((m) => m.gunner), ['Lead', 'Wing']);
assert.deepEqual(panel.mounts.map((m) => m.operatorStatus), ['assigned', 'assigned']);
panel = buildVehicleWeaponMountPanel(veh({ gunner: null, 'gunner-2': null }));
assert(panel.mounts.every((m) => m.operatorStatus === 'abstract-crew' && /abstract crew/.test(m.gunner)), 'unassigned station says abstract crew with the station label');
assert(panel.mounts.every((m) => m.operatorOccupantName === null));
// two gunner stations + an unmapped weapon is ambiguous (never a guess): no occupant is displayed for it
const amb = buildVehicleWeaponMountPanel({ ...veh({ gunner: { name: 'Lead' } }), system: { crewPositions: { gunner: { name: 'Lead' } }, weapons: [{ name: 'A', crewRole: 'gunner' }, { name: 'B', crewRole: 'gunner' }] } });
assert(amb.mounts.every((m) => m.operatorStatus === 'ambiguous' && m.gunner === null));
// UI-08: zero percent keeps its bar; non-bar resources do not get one
const src = readFileSync(new URL('../scripts/sheets/v2/vehicle-sheet/vehicle-context-builder.js', import.meta.url), 'utf8');
assert.match(src, /const hasBar = entry\.bar !== null/);
const hbs = readFileSync(new URL('../templates/actors/vehicle/v2/partials/vehicle-sheet-content.hbs', import.meta.url), 'utf8');
assert.match(hbs, /\{\{#if resource\.hasBar\}\}/);
assert.doesNotMatch(hbs, /\{\{#if resource\.bar\}\}/);
// D8/FC-018: unfinished Import Vehicle control is not offered (only an HBS comment record remains)
assert.doesNotMatch(hbs.replace(/\{\{!--[\s\S]*?--\}\}/g, ''), /import-vehicle/);
// UI-07: header copy no longer asserts that no mount anywhere is certified
assert.doesNotMatch(src, /no installed mounts are certified/);
// UI-06: read-only readiness from resolved facts; never a promise that the weapon can fire
panel = buildVehicleWeaponMountPanel(veh({ gunner: { name: 'Lead', uuid: 'Actor.l1' }, 'gunner-2': { name: 'Wing', uuid: 'Actor.w1' } }));
assert.deepEqual(panel.mounts.map((m) => m.readiness.state), ['staffed', 'staffed']);
assert.match(panel.mounts[0].readiness.label, /Operator: Lead/);
panel = buildVehicleWeaponMountPanel(veh({ gunner: null, 'gunner-2': null }));
assert(panel.mounts.every((m) => m.readiness.state === 'abstract'));
assert(amb.mounts.every((m) => m.readiness.state === 'needs-station'));
assert(panel.mounts.every((m) => !/can fire|ready to fire/i.test(m.readiness.label + m.readiness.reason)), 'never promises the weapon can fire');
console.log('vehicle sheet presentation: ok');
