/**
 * removeUndefinedValues / toFoundryDotPathPayload (scripts/utils/actor-utils.js): an empty object under a Foundry forced-replace
 * (`==`) key is intentional replacement data (FC-081 `receipts: {}`) and must reach actor.update(); all other behavior is unchanged.
 * OFFLINE VERIFIED, LIVE VALIDATION PENDING (does V13 hand the preUpdate guard a trimmed diff).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals();
const { applyActorUpdateAtomic } = await import('/systems/foundryvtt-swse/scripts/utils/actor-utils.js');

const mk = () => ({ id: 'a1', name: 'A', type: 'character', collection: { name: 'Actors' }, isToken: false, constructor: { name: 'Actor' },
  calls: [], async update(p, o) { this.calls.push(p); return this; } });
const send = async (payload) => { const a = mk(); await applyActorUpdateAtomic(a, payload); return a.calls[0]; };
const KEY = 'flags.foundryvtt-swse.==vehicleAmmunition';

test('empty object under a nested == key survives to the final payload', async () => {
  const p = await send({ flags: { 'foundryvtt-swse': { '==ledger': { receipts: {}, reserve: 2 } } } });
  assert.deepEqual(p, { 'flags.foundryvtt-swse.==ledger': { receipts: {}, reserve: 2 } });
});
test('empty object under a bare ==receipts key and a flattened ...==x.receipts key survives', async () => {
  assert.deepEqual(await send({ system: { '==receipts': {} } }), { 'system.==receipts': {} });
  assert.deepEqual(await send({ 'system.==receipts': {}, 'system.hp.value': 3 }), { 'system.==receipts': {}, 'system.hp.value': 3 });
  assert.deepEqual(await send({ [`${KEY}.receipts`]: {}, [`${KEY}.reserve`]: 1 }), { [`${KEY}.receipts`]: {}, [`${KEY}.reserve`]: 1 });
});
test('ordinary empty objects are still dropped (including beside == keys)', async () => {
  assert.deepEqual(await send({ system: { empty: {}, a: { b: {} }, keep: 1 } }), { 'system.keep': 1 });
  assert.equal(await send({ system: { empty: {} } }), undefined);
  assert.deepEqual(await send({ system: { empty: {}, '==r': {} } }), { 'system.==r': {} });
});
test('undefined removed, falsy kept, -= deletion preserved', async () => {
  assert.deepEqual(await send({ system: { a: undefined, z: 0, f: false, s: '', n: null }, '-=flags.x': null, 'flags.foundryvtt-swse.-=old': null, '==r': { u: undefined, e: {} } }),
    { 'system.z': 0, 'system.f': false, 'system.s': '', 'system.n': null, '-=flags.x': null, 'flags.foundryvtt-swse.-=old': null, '==r': { e: {} } });
});
test('representative ordinary payloads are byte-identical to the pre-change output', async () => {
  const cases = [
    [{ name: 'X', system: { hp: { value: 0 }, flag: false, note: '', skills: { acr: { focused: true } }, x: undefined } },
      '{"name":"X","system.hp.value":0,"system.flag":false,"system.note":"","system.skills.acr.focused":true}'],
    [{ system: { empty: {}, nested: { a: {} }, arr: [], list: [1, 2], speed: '30 ft' } }, '{"system.arr":[],"system.list":[1,2],"system.speed":30}'],
    [{ 'system.hp.value': 5, 'system.credits': 0, '-=flags.x': null, 'flags.foundryvtt-swse.-=old': null },
      '{"system.hp.value":5,"system.credits":0,"-=flags.x":null,"flags.foundryvtt-swse.-=old":null}'],
    [{ system: { '-=gone': null, a: { b: undefined } } }, '{"system.-=gone":null}'],
    [{ flags: { 'foundryvtt-swse': { a: { b: 1 }, c: null } } }, '{"flags.foundryvtt-swse.a.b":1,"flags.foundryvtt-swse.c":null}']
  ];
  for (const [payload, expected] of cases) assert.equal(JSON.stringify(await send(payload)), expected);
});
// Foundry's flattenObject keeps an empty plain object as a leaf (`a.b: {}`); the shared shim's narrower copy drops it,
// so the ActorEngine flatten step is emulated faithfully here.
const flattenKeepEmpty = (o, pre = '') => Object.entries(o).reduce((out, [k, v]) => {
  const path = pre ? `${pre}.${k}` : k;
  if (v && typeof v === 'object' && !Array.isArray(v) && v.constructor === Object && Object.keys(v).length) Object.assign(out, flattenKeepEmpty(v, path));
  else out[path] = v;
  return out;
}, {});
test('FC-081 ammo purchase plan: receipts {} survives expand -> ActorEngine-style flatten -> atomic path', async () => {
  const next = { reserve: 2, receipts: {}, units: 1 };
  const plan = { set: { [KEY]: next } };
  // ActorEngine.updateActor expands then flattens the plan before handing it to applyActorUpdateAtomic.
  const flat = flattenKeepEmpty(foundry.utils.expandObject(plan.set));
  const p = await send(flat);
  assert.deepEqual(p, { [`${KEY}.receipts`]: {}, [`${KEY}.reserve`]: 2, [`${KEY}.units`]: 1 });
  // and via the unflattened plan directly
  assert.deepEqual(await send(plan.set), { [KEY]: next });
});
