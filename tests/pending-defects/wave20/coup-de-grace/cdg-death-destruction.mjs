// P5C-RATCHET-AMEND-32 DRAFT failing-first contract: death / destruction consequences of a Coup de Grace through the REAL
// DamageResolutionEngine (protected). NOT in the rolling suite. Run from repo root:
//   node tests/pending-defects/wave20/coup-de-grace/cdg-death-destruction.mjs
// Owner ruling R-3 (Core Rulebook p.154, owner-verified): an unconscious or disabled defender struck by a Coup de Grace dies / is destroyed
// immediately; a defender reduced to 0 HP by it dies (droid: destroyed); vehicles and objects are ineligible. Condition-track state is NOT
// helplessness (a bound or sleeping target at track step 0 may be helpless independently, declared by the table).
// ILLUSTRATIVE API: option name `coupDeGrace` is a placeholder the amendment fixes; the contract is the resolution result.
import { check, finish } from './_harness.mjs';
const { DamageResolutionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/damage-resolution-engine.js');
const mk = (type, { hp = 20, ct = 0 } = {}) => ({ id: `${type}-${hp}-${ct}`, name: type, type, flags: {}, items: [], effects: [],
  system: { hp: { value: hp, max: 40 }, conditionTrack: { current: ct }, derived: { damageThreshold: { total: 30 } }, defenses: { fortitude: { total: 15 } }, abilities: {} } });
const hit = (actor, dmg, options = {}) => DamageResolutionEngine.resolveDamage({ actor, damage: dmg, damageType: 'normal', options });

// Controls: ordinary damage far below threshold never kills (must PASS before and after).
{ const r = await hit(mk('character', { hp: 20, ct: 5 }), 3); check('C1 control: ordinary 3 damage to an unconscious creature does not kill', r.dead === false && r.destroyed === false, JSON.stringify(r)); }
{ const r = await hit(mk('droid', { hp: 20, ct: 5 }), 3); check('C2 control: ordinary 3 damage to a disabled droid does not destroy it', r.destroyed === false, JSON.stringify(r)); }

// D1 unconscious creature struck by a Coup de Grace dies immediately even though HP stays above 0 and the threshold is not exceeded.
{ const r = await hit(mk('character', { hp: 20, ct: 5 }), 3, { coupDeGrace: true }); check('D1 unconscious creature hit by Coup de Grace dies immediately', r.dead === true, `dead=${r.dead} hpAfter=${r.hpAfter}`); }
// D2 disabled droid struck by a Coup de Grace is destroyed immediately.
{ const r = await hit(mk('droid', { hp: 20, ct: 5 }), 3, { coupDeGrace: true }); check('D2 disabled droid hit by Coup de Grace is destroyed immediately', r.destroyed === true, `destroyed=${r.destroyed}`); }
// D3 a defender reduced to 0 HP by the Coup de Grace dies even when the damage does not exceed the damage threshold.
{ const r = await hit(mk('character', { hp: 5, ct: 0 }), 8, { coupDeGrace: true }); check('D3 creature reduced to 0 HP by Coup de Grace dies (threshold not exceeded)', r.hpAfter <= 0 && r.dead === true, `hpAfter=${r.hpAfter} dead=${r.dead}`); }
{ const r = await hit(mk('droid', { hp: 5, ct: 0 }), 8, { coupDeGrace: true }); check('D4 droid reduced to 0 HP by Coup de Grace is destroyed', r.hpAfter <= 0 && r.destroyed === true, `hpAfter=${r.hpAfter} destroyed=${r.destroyed}`); }
// D5 a healthy, non-helpless-at-0 creature that survives the hit is NOT killed merely because the declaration is present (no death without the printed trigger).
{ const r = await hit(mk('character', { hp: 20, ct: 0 }), 3, { coupDeGrace: true }); check('D5 conscious creature left above 0 HP is not killed by the declaration alone', r.dead === false, `dead=${r.dead}`); }
// D6 vehicles and objects are ineligible: the engine/consumer must refuse before damage (observable: no kill flag for a vehicle).
{ const r = await hit(mk('vehicle', { hp: 5, ct: 0 }), 8, { coupDeGrace: true }); check('C3 control (vacuous on main; must keep passing): a vehicle is not treated as a Coup de Grace target (no destruction attributed to it)', r.coupDeGrace !== true && r.destroyed !== true, `destroyed=${r.destroyed} coupDeGrace=${r.coupDeGrace}`); }
finish();
