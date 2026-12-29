// FC-078 regression: the production SWSEV2BaseActor._computeDerivedAsync must not overwrite vehicle system.derived.defenses.
// Run: node tests/fc-078-vehicle-defense-async-overwrite.test.mjs
// Executes the production sync vehicle pass (buildVehicleDerived), then the production async pass (DerivedCalculator.computeAll +
// applyDerivedSnapshot, exactly the pair SWSEV2BaseActor._computeDerivedAsync runs), and reads the value attacks read
// (SchemaAdapters.getDefenseTotalIfPrepared -> system.derived.defenses.<key>.total).
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader();
installFoundryShimGlobals();

const { SWSEV2BaseActor } = await import('/systems/foundryvtt-swse/scripts/actors/v2/base-actor.js');
const { buildVehicleDerived } = await import('/systems/foundryvtt-swse/scripts/actors/v2/vehicle-derived-builder.js');
const { SchemaAdapters } = await import('/systems/foundryvtt-swse/scripts/utils/schema-adapters.js');

const actor = {
  id: 'veh-fc078', type: 'vehicle', name: 'Probe Wayfarer', _stats: { modifiedTime: 1 },
  system: {
    attributes: {}, level: 1, size: 'huge', hp: { max: 100, value: 100 }, progression: {},
    reflexDefense: 12, fortitudeDefense: 20, damageThreshold: 42, derived: {}
  },
  items: [], effects: []
};

buildVehicleDerived(actor, actor.system);                       // synchronous pass
const sheetReflex = actor.system.derived.defenses.ref.total;    // what the sheet reads
const syncAttackReflex = SchemaAdapters.getDefenseTotalIfPrepared(actor, 'reflex');
console.log({ sheetReflex, syncAttackReflex, syncFort: SchemaAdapters.getDefenseTotalIfPrepared(actor, 'fortitude') });
assert.equal(syncAttackReflex, 12, 'precondition: sync vehicle pass publishes Reflex 12');

await SWSEV2BaseActor.prototype._computeDerivedAsync.call(actor, actor.system); // production async pass

const attackReflex = SchemaAdapters.getDefenseTotalIfPrepared(actor, 'reflex');
const attackFort = SchemaAdapters.getDefenseTotalIfPrepared(actor, 'fortitude');
console.log({ sheetRefKeyAfter: actor.system.derived.defenses.ref?.total, defenseKeysAfter: Object.keys(actor.system.derived.defenses), attackReflex, attackFort });
assert.equal(attackReflex, 12, 'FC-078: attacks must read the vehicle Reflex (12), not the character-formula total');
assert.equal(attackFort, 20, 'FC-078: attacks must read the vehicle Fortitude (20)');
console.log('PASS');
