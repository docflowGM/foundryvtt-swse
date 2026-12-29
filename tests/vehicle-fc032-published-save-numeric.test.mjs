// FC-032 / FC-110: Save on a published (source-backed) vehicle must not be refused as PUBLISHED_HP_DRIFT.
// Executes the production preUpdate guard (vehicle-precreate-hooks.js, loaded as in the P0 lifecycle test) on every
// generated published ship, with the update built exactly as the sheet Save handler builds it: DOM field strings
// run through the production isVehicleFieldWritable + coerceVehicleFieldValue.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { buildUniversalVehiclePackSources } from '../tools/build-universal-vehicle-pack-sources.mjs';
import { classifyVehicleActorSource } from '../scripts/domain/vehicles/vehicle-runtime-contract.js';
import { checkProvenanceUpdate, claimsPublishedSource } from '../scripts/domain/vehicles/vehicle-source-identity.js';
import { isVehicleFieldWritable, coerceVehicleFieldValue } from '../scripts/sheets/v2/vehicle-sheet/vehicle-edit-form-contract.js';

const docs = [...buildUniversalVehiclePackSources().output.values()].flat();
const code = readFileSync('scripts/actors/vehicle/vehicle-precreate-hooks.js', 'utf8')
  .replace(/^import .*;\s*$/gm, '').replace(/\bexport\s+/g, '');
const ctx = { classifyVehicleActorSource, checkProvenanceUpdate, claimsPublishedSource, console: { error() {} }, structuredClone };
runInNewContext(code + '\nglobalThis.guard=guardVehicleProvenance;', ctx);

// Mirror of _onSubmitVehicleActorForm's field loop, using the production contract functions.
function sheetSave(fields, kind) {
  const allowed = {};
  for (const [path, value] of Object.entries(fields)) {
    if (!isVehicleFieldWritable(path, kind)) continue;
    allowed[path] = coerceVehicleFieldValue(path, value);   // DOM .value is always a string
  }
  return allowed;
}
const actorOf = d => ({ type: 'vehicle', flags: structuredClone(d.flags), system: structuredClone(d.system), toObject: () => structuredClone(d) });

test('FC-032: renaming an untouched published ship (name only) is accepted for all published ships', () => {
  for (const d of docs) assert.equal(ctx.guard(actorOf(d), { name: 'Falcon' }), undefined, d.system.vehicleSourceEntryKey);
});

test('FC-110: Save with the sheet\'s string hit-point input is accepted (no PUBLISHED_HP_DRIFT) for all published ships', () => {
  for (const d of docs) {
    const hp = String(d.system.hp.value);
    const changes = sheetSave({ name: 'Red Leader', 'system.hp.value': hp, 'system.notes': 'x' }, 'canonical');
    assert.equal(ctx.guard(actorOf(d), changes), undefined, d.system.vehicleSourceEntryKey);
  }
});

test('lowering current HP via the form works; exceeding printed max is still refused', () => {
  const d = docs[0];
  assert.equal(ctx.guard(actorOf(d), sheetSave({ 'system.hp.value': '1' }, 'canonical')), undefined);
  assert.equal(ctx.guard(actorOf(d), sheetSave({ 'system.hp.value': String(d.system.hp.max + 1) }, 'canonical')), false);
  assert.equal(ctx.guard(actorOf(d), sheetSave({ 'system.hp.value': '-1' }, 'canonical')), false);
});

test('blank/garbage HP input is not coerced into a silent zero', () => {
  assert.equal(coerceVehicleFieldValue('system.hp.value', ''), '');
  assert.equal(coerceVehicleFieldValue('system.hp.value', 'abc'), 'abc');
});

test('published printed maximum is never writable from the form', () => {
  assert.equal(isVehicleFieldWritable('system.hp.max', 'canonical'), false);
});
