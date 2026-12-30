import test from 'node:test';
import assert from 'node:assert/strict';
import { buildUniversalVehiclePackSources } from '../tools/build-universal-vehicle-pack-sources.mjs';
import { installSystemsResolver } from './helpers/systems-resolver.mjs';
import { installFoundryStubs } from './helpers/foundry-stubs.mjs';
import { digestUniversalVehicleSource } from '../scripts/domain/vehicles/vehicle-source-digest.js';
import { assessStockWeaponGroups } from '../scripts/domain/vehicles/vehicle-stock-weapon-groups.js';
import { buildStockWeaponItemData, executableModesOf, planStockWeaponItemSync } from '../scripts/domain/vehicles/vehicle-stock-weapon-items.js';
import { resolveVehicleWeaponAuthority } from '../scripts/domain/vehicles/vehicle-weapon-damage.js';
import * as L from '../scripts/domain/vehicles/vehicle-ammunition-ledger.js';
import * as P from '../scripts/domain/vehicles/vehicle-guided-projectile.js';

installSystemsResolver(); installFoundryStubs();
const { ActorEngine } = await import('../scripts/governance/actor-engine/actor-engine.js');
const { rollAttack } = await import('../scripts/combat/rolls/attacks.js');
const { resolveDamageComposition, buildDamageFormula } = await import('../scripts/engine/combat/combat-roll-math.js');
const { VehicleAmmunitionService } = await import('../scripts/engine/vehicles/vehicle-ammunition-service.js');
const { VehicleProjectileService } = await import('../scripts/engine/vehicles/vehicle-projectile-service.js');
const { RollEngine } = await import('../scripts/engine/roll-engine.js');
const { SWSEChat } = await import('../scripts/chat/swse-chat.js');

const docs = [...buildUniversalVehiclePackSources().output.values()].flat();
const keyOf = d => d.flags['foundryvtt-swse'].canonicalPublication.sourceEntryKey;
const ARC = 'sotg-incom-subpro-arc-170-starfighter';          // Starships of the Galaxy p. 61: its group evidence prints payloadCount 6

class Items extends Map {
  [Symbol.iterator]() { return this.values(); }
  get contents() { return [...this.values()]; }
  filter(f) { return this.contents.filter(f); } find(f) { return this.contents.find(f); } map(f) { return this.contents.map(f); } some(f) { return this.contents.some(f); }
}
const token = (x, y) => ({ center: { x, y }, document: { rotation: 0 } });
let seq = 0;

/**
 * SYNTHETIC FIXTURE (tests only). No published group has a verified single launcher, so this clones the ARC-170 and prints a launcher
 * count of 1 on its proton torpedoes (the evidence shape the records use), recomputing the record digest. The vehicle then verifies as
 * source-backed with a COMPLETE launcher family (payload 6, proton torpedo launcher capacity 3). Item sync would reject it by design,
 * so the Item is built with the sync's own builder. It certifies nothing about any published group.
 */
function launcherDoc({ launchers = 1 } = {}) {
  const d = structuredClone(docs.find(x => keyOf(x) === ARC));
  const src = d.flags['foundryvtt-swse'].universalVehicleSource.source;
  const g = src.armament.firingGroups.find(x => x.label === 'proton torpedoes');
  g.specialNotes = g.specialNotes.replace('"hardwareCount":"SOURCE_SILENT_CONFIRMED"', `"hardwareCount":${launchers}`);
  d.flags['foundryvtt-swse'].universalVehicleSource.recordDigest = digestUniversalVehicleSource(src);
  return d;
}
function ship(doc = launcherDoc(), id = 'veh1') {
  const v = Object.assign(structuredClone(doc), { id, isOwner: true, items: new Items(), getActiveTokens: () => [token(0, 0)], getRollData: () => ({}),
    toObject() { const { toObject, items, getActiveTokens, getRollData, ...r } = this; return structuredClone(r); } });
  const record = v.flags['foundryvtt-swse'].universalVehicleSource.source;
  for (const g of assessStockWeaponGroups(record).groups) for (const mode of executableModesOf(g)) {
    const iid = 'i' + (++seq); v.items.set(iid, { id: iid, ...structuredClone(buildStockWeaponItemData(record, g, mode)), actor: v });
  }
  return v;
}
const itemNamed = (v, name) => [...v.items.values()].find(i => i.flags?.['foundryvtt-swse']?.vehicleStockWeapon && i.name === name);
const vtarget = (reflex = 15, id = 'tgt') => ({ id, type: 'vehicle', items: [], system: { size: 'medium', defenses: { reflex: { total: reflex } } }, getActiveTokens: () => [token(300, 0)] });
const log = [];
globalThis.ui = { notifications: { warn: m => log.push(String(m)), error: m => log.push('ERR ' + m), info() {} } };
globalThis.game.settings = { get: () => undefined };
globalThis.game.user.id = 'u1';

// owned-item and actor writes land on the in-memory objects as ActorEngine would apply them (the '==' replace syntax included)
const real = { items: ActorEngine.updateOwnedItems, actor: ActorEngine.updateActor, post: SWSEChat.postRoll };
ActorEngine.updateOwnedItems = async (actor, updates) => { for (const u of updates) { const item = actor.items.get(u._id); for (const [path, value] of Object.entries(u)) { if (path === '_id') continue; const parts = path.split('.'); let o = item; for (const k of parts.slice(0, -1)) o = (o[k] ??= {}); const last = parts.at(-1); o[last.startsWith('==') ? last.slice(2) : last] = structuredClone(value); } } };
ActorEngine.updateActor = async (actor, data) => { for (const [path, value] of Object.entries(data)) { const parts = path.split('.'); let o = actor; for (const k of parts.slice(0, -1)) o = (o[k] ??= {}); o[parts.at(-1)] = structuredClone(value); } };
SWSEChat.postRoll = async () => ({ id: 'm' });
test.after(() => { ActorEngine.updateOwnedItems = real.items; ActorEngine.updateActor = real.actor; SWSEChat.postRoll = real.post; });

async function withD20(d20, fn) {
  const r0 = RollEngine.safeRoll;
  RollEngine.safeRoll = async formula => { const b = Number(/1d20\s*\+\s*(-?\d+)/.exec(String(formula))?.[1] ?? 0); const total = d20 + b; return { total, formula, dice: [{ results: [{ result: d20 }] }], toJSON() { return { total, formula }; } }; };
  try { return await fn(); } finally { RollEngine.safeRoll = r0; }
}
const shoot = (v, w, d20, { reflex = 15, aim = false, followUp = null, target = vtarget(reflex) } = {}) => withD20(d20, async () => { log.length = 0; return rollAttack(v, w, { abstractCrewQuality: 'normal', target, ...(aim ? { aim: true } : {}), ...(followUp ? { guidedFollowUp: followUp } : {}) }); });
const ledgerOf = w => w.flags['foundryvtt-swse'].vehicleAmmo;
const conserved = l => l.loaded + l.reserve + l.expended === l.payload;
const withCombat = (actors, round, fn) => { const prev = globalThis.game.combat; globalThis.game.combat = { id: 'c1', round, combatants: { contents: actors.map(a => ({ actor: a })) } }; return Promise.resolve(fn()).finally(() => { globalThis.game.combat = prev; }); };

// AMEND-39 item 1: the guided-projectile follow-up must not turn a non-authoritative (null) verdict into a recorded miss.
const shieldTarget = (id = 'tgt') => ({ id, type: 'character', name: 'Shielded', flags: {}, items: Object.assign([{ id: 'shield1', name: 'Energy Shield', type: 'armor', flags: {}, system: { equipped: true, activated: true, armorType: 'shield', shieldRating: 25, currentSR: 25, armorProficiencyRequired: 'light' } }], { get(i) { return this.find(x => x.id === i); } }),
  system: { size: 'medium', defenses: { reflex: { total: 15 } } }, getActiveTokens: () => [token(300, 0)] });

test('AMEND-39 #1: a follow-up against an unresolved-shield target does not self-destruct the projectile; nat 1 still does', async () => {
  const R = await import('../scripts/engine/combat/combat-stat-rules.js');
  assert.deepEqual(R.reflexIncompleteReasons(shieldTarget()), ['shield-class-unresolved']);
  const v = ship(); const w = itemNamed(v, 'proton torpedoes');
  const launch = await shoot(v, w, 2, { reflex: 40, aim: true });
  const id = launch.guidedProjectile.id;
  const fu = await withCombat([v, vtarget()], 2, () => shoot(v, w, 10, { followUp: id, target: shieldTarget() }));
  assert.ok(fu, log.join('|'));
  assert.equal(fu.isHit, null, 'verdict is non-authoritative');
  assert.equal(VehicleProjectileService.read(v, id).state, 'awaiting-follow-up', 'no state written for a null verdict');
  assert.equal(VehicleProjectileService.awaiting(v).length, 1);
  // a nat 1 is authoritative without the defense: a real miss, so the second miss self-destructs
  const fu1 = await withCombat([v, vtarget()], 2, () => shoot(v, w, 1, { followUp: id, target: shieldTarget() }));
  assert.equal(fu1.isHit, false); assert.equal(VehicleProjectileService.read(v, id).state, 'self-destructed');
});

test('AMEND-39 #1b: the launch-side predicate creates no projectile for a null verdict (only a real miss does)', () => {
  assert.equal(P.shouldCreateProjectile({ guided: true, aimed: true, hit: null }), false);
  assert.equal(P.shouldCreateProjectile({ guided: true, aimed: true, hit: false }), true);
});
