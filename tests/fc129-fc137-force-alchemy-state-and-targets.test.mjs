// WP-12: FC-129 (project `completable` must be derived, not a stale stored false) and FC-137 (non-weapons must not be offered as melee weapons).
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {}, once: () => {} };
globalThis.ui = globalThis.ui ?? { notifications: { warn() {}, info() {}, error() {} } };

const { readForceAlchemyState } = await import('/systems/foundryvtt-swse/scripts/engine/force/alchemy/force-alchemy-state-service.js');
const { getForceAlchemyTargetKinds } = await import('/systems/foundryvtt-swse/scripts/apps/force-alchemy/force-alchemy-context-resolver.js');

// FC-129: a project created not-ready stores completable:false; once progress reaches requiredUnits it must read completable:true.
const project = (progress, extra = {}) => ({ id: 'p1', riteId: 'sith-weapon', name: 'Sith Weapon', progress, requiredUnits: 3, status: 'pending', completable: false, ...extra });
const actorWith = (p) => ({ flags: { 'foundryvtt-swse': { forceAlchemy: { projects: [p] } } } });
const read = (p) => readForceAlchemyState(actorWith(p)).projects[0];
assert.equal(read(project(1)).completable, false, 'incomplete work is not completable');
assert.equal(read(project(3)).completable, true, 'stored completable:false is recomputed once the work is done');
assert.equal(read(project(5)).completable, true, 'overshoot still completable');
assert.equal(read(project(3, { gmGated: true })).completable, false, 'GM-gated rite stays gated');
assert.equal(read(project(3, { completable: true })).completable, true);
assert.equal(read(project(1, { completable: true })).completable, false, 'a stored true cannot complete unfinished work');

// FC-137: armor, shields and medpacs must not be melee-weapon targets; a real melee weapon still is.
const item = (type, name, system = {}) => ({ id: name, name, type, system });
const kinds = (i) => getForceAlchemyTargetKinds(i);
for (const [t, n] of [['armor', 'Heavy Armor'], ['equipment', 'Medpac'], ['armor', 'Energy Shield']]) {
  assert.ok(!kinds(item(t, n)).includes('melee-weapon'), `${n} is not a melee weapon`);
}
assert.ok(kinds(item('weapon', 'Vibroblade', { weaponCategory: 'melee', subcategory: 'simple', range: 'melee' })).includes('melee-weapon'), 'a melee weapon is still offered');
console.log('ok - FC-129 / FC-137');
