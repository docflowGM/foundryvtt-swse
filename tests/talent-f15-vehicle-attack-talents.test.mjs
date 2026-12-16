// F15 (vehicle/starship talents): talents whose printed benefit is a numeric attack modifier, executed through the REAL resolveAttackBonus and
// the REAL resolveVehicleAttackBonus with the REAL shipped pack talent records. Printed text: packs/talents.db benefit (certified).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as P from './helpers/feat-v2-probes.mjs';

const T = fs.readFileSync(new URL('../packs/talents.db', import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const talent = (n) => JSON.parse(JSON.stringify(T.find((x) => x.name === n)));
const withTalents = (names) => { const a = P.makeActor({}); names.forEach((n, i) => a.items.push({ id: `t${i}`, type: 'talent', name: n, system: talent(n).system, flags: {} })); return a; };
const vw = { id: 'vw', name: 'Laser Cannon', type: 'weapon', system: { vehicleMount: { sourceRowId: 'x' }, weaponCategory: 'ranged', proficiency: 'pistols', damage: '5d10' } };
const hw = P.ranged();
const total = (actor, weapon, ctx = {}) => P.math.resolveAttackBonus(actor, weapon, null, ctx).total;
const base = (w, c) => total(P.makeActor({}), w, c);

// Expert Gunner (Saga Edition Core Rulebook p207): +1 on attack rolls made using Vehicle Weapons.
assert.equal(total(withTalents(['Expert Gunner']), vw) - base(vw), 1, 'Expert Gunner: +1 with a vehicle weapon');
assert.equal(total(withTalents(['Expert Gunner']), hw) - base(hw), 0, 'Expert Gunner: nothing with a personal weapon');
assert.equal(total(withTalents(['Expert Gunner', 'Expert Gunner']), vw) - base(vw), 1, 'a duplicate record does not double-apply (same rule id)');

// Starship Raider (Saga Edition Core Rulebook p47): +1 while aboard a Starship. DECLARED_CONTEXT: the table declares aboardStarship.
assert.equal(total(withTalents(['Starship Raider']), hw, { aboardStarship: true }) - base(hw, { aboardStarship: true }), 1, 'declared aboard a starship: +1 with a personal weapon');
assert.equal(total(withTalents(['Starship Raider']), vw, { aboardStarship: true }) - base(vw, { aboardStarship: true }), 1, 'declared aboard a starship: +1 with a starship weapon');
assert.equal(total(withTalents(['Starship Raider']), hw) - base(hw), 0, 'not declared aboard a starship: no bonus');
// Expert Gunner and Starship Raider are untyped and stack when both apply.
assert.equal(total(withTalents(['Expert Gunner', 'Starship Raider']), vw, { aboardStarship: true }) - base(vw, { aboardStarship: true }), 2);

// Great Shot (Starships of the Galaxy p17): treat a vehicle-weapon target as one range category closer. Core Rulebook range penalties:
// point blank 0, short -2, medium -5, long -10, so the gain is 0 / +2 / +3 / +5 (the same one-step table as Far Shot).
for (const [band, gain] of [['point-blank', 0], ['short', 2], ['medium', 3], ['long', 5]]) {
  assert.equal(total(withTalents(['Great Shot']), vw, { rangeBand: band }) - base(vw, { rangeBand: band }), gain, `Great Shot at ${band}`);
}
assert.equal(total(withTalents(['Great Shot']), hw, { rangeBand: 'long' }) - base(hw, { rangeBand: 'long' }), 0, 'Great Shot: vehicle weapons only');

// The vehicle attack authority reuses the gunner baseline exactly once: Expert Gunner appears as one ledger entry on the real vehicle formula.
const { resolveVehicleAttackBonus } = await import('/systems/foundryvtt-swse/scripts/engine/combat/vehicle-attack-math.js');
const veh = { id: 'v1', type: 'vehicle', name: 'Ship', system: { attributes: { int: { base: 10, total: 10 } }, size: 'Huge' }, flags: {}, getFlag() { return undefined; } };
const vctx = { vehicleRange: { band: 'short', bandLabel: 'Short', squares: 5, scale: 'starship', slug: 'short' } };
const none = await resolveVehicleAttackBonus(withTalents([]), veh, vw, vctx);
const eg = await resolveVehicleAttackBonus(withTalents(['Expert Gunner']), veh, vw, vctx);
assert.equal(none.error, null); assert.equal(eg.error, null);
assert.equal(eg.total - none.total, 1, 'vehicle formula: Expert Gunner +1');
assert.equal(eg.ledger.filter((e) => /expert gunner/i.test(e.label)).length, 1, 'exactly one Expert Gunner ledger entry');
console.log('F15 vehicle attack talent tests passed.');
