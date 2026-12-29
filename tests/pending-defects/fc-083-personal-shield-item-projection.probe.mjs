// PENDING / KNOWN-FAILING PROBE (wave20 agent19, FC-083). Not named *.test.mjs, so tools/run-rolling-tests.mjs does not discover it.
// Run: node tests/pending-defects/fc-083-personal-shield-item-projection.probe.mjs   (exit 1 while the defect exists)
// A worn, activated personal energy shield stores its SR on the ITEM (InventoryEngine.toggleActivated writes item system.currentSR and
// system.charges.current). The production async pass (DerivedCalculator.computeAll) projects derived.shield only from ACTOR fields, so
// ShieldMitigationResolver (production) sees no SR and 12 damage stays 12. No SR value or stacking rule is asserted beyond the item's own
// printed rating being absorbed as ShieldMitigationResolver already defines (damage - SR); the SR-5 number is the audit's own repro fixture.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from '../helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader();
installFoundryShimGlobals();

const { DerivedCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/derived-calculator.js');
const { applyDerivedSnapshot } = await import('/systems/foundryvtt-swse/scripts/actors/derived/derived-generation.js');
const { ShieldMitigationResolver } = await import('/systems/foundryvtt-swse/scripts/engine/combat/resolvers/shield-mitigation-resolver.js');

const shieldItem = {
  id: 'shield1', name: 'Energy Shield', type: 'armor',
  system: { equipped: true, activated: true, shieldRating: 5, currentSR: 5, charges: { current: 4, max: 5 }, armorType: 'shield' },
  flags: {}
};
const actor = {
  id: 'char-fc083', type: 'character', name: 'Probe Shield Bearer', _stats: { modifiedTime: 1 },
  system: { attributes: {}, level: 1, size: 'medium', hp: { max: 50, value: 50 }, progression: {}, derived: {} },
  items: [shieldItem], effects: []
};

const updates = await DerivedCalculator.computeAll(actor);
applyDerivedSnapshot(actor.system.derived, updates);
console.log({ derivedShield: actor.system.derived.shield });
const r = ShieldMitigationResolver.resolve({ damage: 12, actor, context: { damageType: 'energy' } });
console.log(r);
assert.ok(actor.system.derived.shield?.current > 0, 'FC-083: derived.shield must reflect the active shield item');
assert.equal(r.damageAfter, 7, 'FC-083: 12 energy damage against active SR 5 must leave 7');
console.log('PASS');
