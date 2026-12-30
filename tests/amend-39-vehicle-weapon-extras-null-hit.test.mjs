/**
 * AMEND-39 items 4 (vehicle weapon extras): a tractor beam / gravity well fire only on a verified hit. Against a target whose Reflex is incomplete
 * (unresolved shield class) the verdict is null, so no hold and no scene field is created. Characterization: the guard (`isHit &&`) already held;
 * the positive control proves the same shot at a complete target does fire the extra.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, install, shootD20, targetAt, log } from './helpers/vehicle-weapon-world.mjs';

const shieldItems = () => { const a = [{ id: 'shield1', name: 'Energy Shield', type: 'armor', flags: {}, system: { equipped: true, activated: true, armorType: 'shield', shieldRating: 25, currentSR: 25, armorProficiencyRequired: 'light' } }]; a.get = (i) => a.find((x) => x.id === i); return a; };
const wearer = (sq) => Object.assign(targetAt(sq, { type: 'character', size: 'medium', reflex: 10 }), { name: 'Wearer', flags: {}, items: shieldItems() });
const plain = (sq) => Object.assign(targetAt(sq, { type: 'character', size: 'medium', reflex: 1 }), { name: 'Plain', flags: {}, items: Object.assign([], { get() { return undefined; } }) });

test('AMEND-39 #4 tractor beam: null verdict creates no control; complete target still reaches the control engine', async () => {
  world({ hull: 'frigate' });
  const tb = await install('tractor-beam');
  const none = await shootD20(15, tb, wearer(2));
  assert.ok(none, log.join('|'));
  assert.equal(none.isHit, null); assert.equal(none.tractorControl, undefined);
  const ok = await shootD20(20, tb, plain(2));   // natural 20: automatic hit
  assert.ok(ok, log.join('|'));
  assert.equal(ok.isHit, true); assert.notEqual(ok.tractorControl, undefined, 'positive control: the hit path calls the control engine');
});

test('AMEND-39 #4 gravity well: null verdict records no interdiction', async () => {
  world({ hull: 'frigate' });
  const gw = await install('gravity-well-projector');
  const none = await shootD20(15, gw, wearer(2), { interdictionArea: { col: 2, row: 0 } });
  assert.ok(none, log.join('|'));
  assert.equal(none.isHit, null); assert.equal(none.interdiction, undefined);
});
