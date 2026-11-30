import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
// F-MEN-005 follow-up: advisory ability rankings stay correct and mutually consistent whether the actor carries temporary bonuses,
// enhancements, only partial derived data, or only the legacy abilities block.
const { extractAbilityScores, extractAbilityModifiers, findHighestAbility } = await import('/systems/foundryvtt-swse/scripts/engine/suggestion/shared-suggestion-utilities.js');
const KEYS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const attrs = (o) => Object.fromEntries(KEYS.map(k => [k, { base: 10, racial: 0, enhancement: 0, temp: 0, ...(o[k] || {}) }]));
const modOf = (s) => Math.floor((s - 10) / 2);

// 1. Components are summed: a temporary bonus or enhancement can change which ability ranks highest.
{
  const a = { system: { attributes: attrs({ str: { base: 14 }, dex: { base: 12, temp: 4 }, con: { base: 10, enhancement: 6 } }) } };
  const s = extractAbilityScores(a);
  assert.deepEqual([s.str, s.dex, s.con], [14, 16, 16]);
  assert.equal(findHighestAbility(a), 'dex', 'ties keep the first-listed ability, and the temp bonus lifts dex above str');
  const m = extractAbilityModifiers(a);
  for (const k of KEYS) assert.equal(m[k], modOf(s[k]), `${k}: modifier agrees with the score the ranking used`);
}
// 2. Derived data wins where present, reconstruction fills the rest (partial derived data must not skew the ranking order).
{
  const a = { system: { attributes: attrs({ str: { base: 18 }, dex: { base: 12 }, wis: { base: 13 } }), derived: { attributes: { dex: { total: 20, mod: 5 } } } } };
  const s = extractAbilityScores(a); const m = extractAbilityModifiers(a);
  assert.equal(s.dex, 20); assert.equal(m.dex, 5); assert.equal(s.str, 18); assert.equal(m.str, 4); assert.equal(s.wis, 13); assert.equal(m.wis, 1);
  assert.equal(findHighestAbility(a), 'dex');
}
// 3. Derived block with a missing/NaN field falls through instead of producing NaN or 0.
{
  const a = { system: { attributes: attrs({ cha: { base: 16 } }), derived: { attributes: { cha: {}, str: { total: 'n/a', mod: null } } } } };
  const s = extractAbilityScores(a); const m = extractAbilityModifiers(a);
  assert.equal(s.cha, 16); assert.equal(m.cha, 3); assert.equal(s.str, 10); assert.equal(m.str, 0);
  assert.ok(Object.values(s).every(Number.isFinite) && Object.values(m).every(Number.isFinite), 'no NaN reaches a ranking');
  assert.equal(findHighestAbility(a), 'cha');
}
// 4. Legacy abilities-only actor and an actor with nothing at all.
{
  const legacy = { system: { abilities: { str: { base: 8, total: 8 }, int: { total: 17 } } } };
  assert.equal(extractAbilityScores(legacy).int, 17); assert.equal(extractAbilityModifiers(legacy).int, 3);
  assert.equal(findHighestAbility(legacy), 'int');
  const empty = { system: {} };
  assert.deepEqual(extractAbilityScores(empty), { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 });
  assert.equal(findHighestAbility(empty), 'str', 'all-equal actors resolve deterministically to the first key');
}
// 5. Equivalent data expressed three ways yields the identical ranking order.
{
  const order = (a) => { const s = extractAbilityScores(a); return KEYS.slice().sort((x, y) => s[y] - s[x] || KEYS.indexOf(x) - KEYS.indexOf(y)).join(','); };
  const base = { str: 12, dex: 16, con: 14, int: 8, wis: 15, cha: 10 };
  const comps = { system: { attributes: attrs(Object.fromEntries(KEYS.map(k => [k, { base: base[k] - 2, racial: 1, temp: 1 }]))) } };
  const derived = { system: { attributes: attrs({}), derived: { attributes: Object.fromEntries(KEYS.map(k => [k, { total: base[k], mod: modOf(base[k]) }])) } } };
  const legacy = { system: { abilities: Object.fromEntries(KEYS.map(k => [k, { total: base[k] }])) } };
  assert.equal(order(comps), order(derived)); assert.equal(order(derived), order(legacy));
}
console.log('suggestion-ability-ranking-stability OK');
