// PENDING / KNOWN-FAILING PROBE (wave20 agent19, FC-078). Not named *.test.mjs, so tools/run-rolling-tests.mjs does not discover it.
// Run: node tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs   (exit 1 while the defect exists)
// Executes the production sync vehicle pass (buildVehicleDerived), then the production async pass (DerivedCalculator.computeAll +
// applyDerivedSnapshot, exactly the pair SWSEV2BaseActor._computeDerivedAsync runs), and reads the value attacks read
// (SchemaAdapters.getDefenseTotalIfPrepared -> system.derived.defenses.<key>.total).
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from '../helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader();
installFoundryShimGlobals();

const { DerivedCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/derived-calculator.js');
const { buildVehicleDerived } = await import('/systems/foundryvtt-swse/scripts/actors/v2/vehicle-derived-builder.js');
const { applyDerivedSnapshot } = await import('/systems/foundryvtt-swse/scripts/actors/derived/derived-generation.js');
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

const updates = await DerivedCalculator.computeAll(actor);      // async pass
applyDerivedSnapshot(actor.system.derived, updates);            // merge, as _computeDerivedAsync does

const attackReflex = SchemaAdapters.getDefenseTotalIfPrepared(actor, 'reflex');
const attackFort = SchemaAdapters.getDefenseTotalIfPrepared(actor, 'fortitude');
console.log({ sheetRefKeyAfter: actor.system.derived.defenses.ref?.total, defenseKeysAfter: Object.keys(actor.system.derived.defenses), attackReflex, attackFort });
assert.equal(attackReflex, 12, 'FC-078: attacks must read the vehicle Reflex (12), not the character-formula total');
assert.equal(attackFort, 20, 'FC-078: attacks must read the vehicle Fortitude (20)');
console.log('PASS');
