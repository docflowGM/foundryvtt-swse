import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// FC-135 (removal half): removing a system from a droid must PERSIST. Foundry merges an object update into the stored object, so a plan that
// sends a smaller `system.installedSystems` / `system.droidSystems` leaves the removed keys in place; the postcondition then reports "removed
// record(s) still present" and the whole transaction reverts. The plan has to carry Foundry's replace key (`==`). This test applies the plan
// with Foundry's merge/replace/delete key semantics (the shared fake ActorEngine otherwise REPLACES whole objects, which hid the defect).
// The refund-on-failed-rollback half of FC-135 (FC-070 root cause) is NOT touched here. OFFLINE VERIFIED, LIVE VALIDATION PENDING.
// No WP-23 gate is involved (gate OFF and ON identical).

registerFoundryPathLoader();
const SYSTEM_ID = 'foundryvtt-swse';
installFoundryShimGlobals({ game: { user: { isGM: true, id: 'gm-1' }, actors: { get: () => undefined }, users: [] } });
const { resetFakeActorEngine, ActorEngine } = await import('./helpers/foundry-shim/fakes/actor-engine.fake.mjs');
const { DroidCustomizationEngine } = await import('../scripts/engine/customization/droid-customization-engine.js');

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
function mergeInto(target, src) {                       // Foundry mergeObject semantics (insertKeys, recursive, `==` replace, `-=` delete)
  for (const [k, v] of Object.entries(src)) {
    if (k.startsWith('-=')) { delete target[k.slice(2)]; continue; }
    if (k.startsWith('==')) { target[k.slice(2)] = structuredClone(v); continue; }
    if (isObj(v) && isObj(target[k])) mergeInto(target[k], v); else target[k] = structuredClone(v);
  }
}
function foundryApply(actor, plan) {
  const nested = {};
  for (const [path, value] of Object.entries(plan.set ?? {})) {
    const parts = path.split('.'); let o = nested;
    for (const p of parts.slice(0, -1)) o = (o[p] ??= {});
    o[parts.at(-1)] = value;
  }
  mergeInto(actor, nested);
}
const baseApply = ActorEngine.applyMutationPlan;
ActorEngine.applyMutationPlan = async (actor, plan, options) => { await baseApply({ id: '__log__', items: [], flags: {} }, plan, options); foundryApply(actor, plan); };

function makeDroid() {
  const actor = {
    id: 'd1', name: 'Test Droid', type: 'droid', uuid: 'Actor.d1', isOwner: true,
    system: { credits: 10000, droidSystems: { size: 'medium' }, installedSystems: {} },
    img: 'icons/x.png', items: [], effects: [], flags: { [SYSTEM_ID]: {} },
    getFlag(scope, key) { return this.flags?.[scope]?.[key]; },
    toObject() { return JSON.parse(JSON.stringify({ system: actor.system, name: actor.name, img: actor.img, items: actor.items, effects: actor.effects, flags: actor.flags })); }
  };
  return actor;
}

resetFakeActorEngine();
const d = makeDroid();
const added = await DroidCustomizationEngine.applyDroidCustomization(d, { add: ['plasteel-shell'] });
assert.equal(added.success, true, JSON.stringify(added));
assert.ok(d.system.installedSystems['plasteel-shell'], 'installed');

const removed = await DroidCustomizationEngine.applyDroidCustomization(d, { remove: ['plasteel-shell'] });
assert.equal(removed.success, true, `removal must persist under Foundry merge semantics: ${JSON.stringify(removed)}`);
assert.equal(d.system.installedSystems['plasteel-shell'], undefined, 'the removed ledger record is gone from the stored object');
console.log('ok');
