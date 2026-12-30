import test from 'node:test';
import assert from 'node:assert/strict';
import { S, VehicleAmmunitionService, ActorEngine, world, install, state } from './helpers/vehicle-weapon-world.mjs';

const { ActionEconomyConsumption } = await import('../scripts/engine/combat/action/action-economy-consumption.js');
const { RollEngine } = await import('../scripts/engine/roll-engine.js');
const bombs = await import('../scripts/engine/vehicles/vehicle-ion-bomb-service.js');
const { resolveVehicleWeaponAuthority } = await import('../scripts/domain/vehicles/vehicle-weapon-damage.js');
const { BOMB_REASONS, ION_BOMB_ATTACK_PENALTY, ION_BOMB_RACK_CAPACITY, tokenInBlast, footprintDistance } = await import('../scripts/domain/vehicles/vehicle-ion-bomb.js');
const { launcherStandardCapacity } = await import('../scripts/domain/vehicles/vehicle-launcher-capacity.js');

const GM = { isGM: true, id: 'gm1' };
const unit = (id, type = 'vehicle', reflex = 15) => ({ id, type, name: id, system: { size: 'medium', hp: { value: 400, max: 400 }, conditionTrack: { current: 0 }, derived: { defenses: { reflex: { total: reflex } }, damageThreshold: 999, damage: { threshold: 999, reduction: 0 }, hp: { value: 400, max: 400 }, shield: { current: 0, stored: false } } }, flags: { 'foundryvtt-swse': {} }, effects: [], items: [], getFlag() {}, setFlag: async () => {} });
const tok = (actor, col, row) => ({ id: `t-${actor.id}`, actor, x: col * 100, y: row * 100, width: 1, height: 1 });
const sceneWith = tokens => { const scene = { id: 's1', grid: { size: 100 }, flags: { 'foundryvtt-swse': {} }, tokens }; globalThis.canvas.scene = scene; return scene; };
async function rack(env = 'atmosphere') {
  const w = await install('ion-bomb-rack', null, 'turret-1');
  const { vehicle, owner } = state();
  assert.equal((await S.purchaseAmmunition({ ownerActor: owner, vehicle, installId: w.flags['foundryvtt-swse'].vehicleInstalledWeapon.installId, units: 4 })).success, true);
  await VehicleAmmunitionService.gmReload(vehicle, w, { user: globalThis.game.user });
  vehicle.getActiveTokens = () => [{ document: { x: 300, y: 100, width: 1, height: 1, parent: { id: 's1' } } }];
  if (env) vehicle.flags['foundryvtt-swse'].vehicleEnvironment = { state: env };
  return w;
}
const ledgerOf = w => state().vehicle.flags['foundryvtt-swse'].vehicleAmmunition[w.flags['foundryvtt-swse'].vehicleInstalledWeapon.installId];
function stubs(d20 = 15) {
  const real = { spend: ActionEconomyConsumption.spend, apply: ActorEngine.applyDamage, roll: RollEngine.safeRoll };
  const spends = [], rollbacks = [], applied = [], rolled = [];
  ActionEconomyConsumption.spend = async (a, type) => { spends.push([a.id, type]); return { allowed: true, rollback: async () => { rollbacks.push(type); } }; };
  ActorEngine.applyDamage = async (t, x) => { applied.push({ id: t.id, amount: x.amount, type: x.type }); return { resolution: { damageToHP: x.amount } }; };
  RollEngine.safeRoll = async f => { rolled.push(String(f)); return /1d20/.test(f) ? { total: d20 + Number(/\+\s*(-?\d+)/.exec(f)?.[1] ?? 0), formula: f, dice: [{ results: [{ result: d20 }] }] } : { total: 30, formula: f, dice: [] }; };
  return { spends, rollbacks, applied, rolled, restore() { ActionEconomyConsumption.spend = real.spend; ActorEngine.applyDamage = real.apply; RollEngine.safeRoll = real.roll; } };
}


const shieldItems = () => { const a = [{ id: 'shield1', name: 'Energy Shield', type: 'armor', flags: {}, system: { equipped: true, activated: true, armorType: 'shield', shieldRating: 25, currentSR: 25, armorProficiencyRequired: 'light' } }]; a.get = (i) => a.find((x) => x.id === i); return a; };
const shielded = (id, reflex = 10) => Object.assign(unit(id, 'character', reflex), { items: shieldItems() });

test('AMEND-39 ion bomb: an unresolved-shield wearer is not decided by the Reflex number (no hit/miss, no damage); a resolved target still is', async () => {
  world({ hull: 'frigate' });
  const resolved = unit('resolved', 'character', 10), wearer = shielded('wearer', 10);
  const scene = sceneWith([tok(resolved, 4, 1), tok(wearer, 5, 1)]);
  const w = await rack(); const { vehicle } = state(); scene.tokens.push(tok(vehicle, 3, 1)); const s = stubs(15);
  try {
    const r = await bombs.drop({ vehicle, weapon: w, scene, user: GM });
    assert.equal(r.ok, true, JSON.stringify(r));
    const byId = Object.fromEntries(r.results.map(x => [x.targetId, x]));
    assert.equal(byId.resolved.hit, true);
    assert.equal(byId.wearer.hit, null); assert.equal(byId.wearer.adjudicated, true); assert.deepEqual(byId.wearer.reflexIncompleteReasons, ['shield-class-unresolved']);
    assert.deepEqual(s.applied.map((x) => x.id), ['resolved'], 'no damage packet is built or applied for the wearer');
    // nat 20 / nat 1 stay authoritative
    s.applied.length = 0; s.restore();
    const s2 = stubs(20);
    try { const r2 = await bombs.drop({ vehicle, weapon: w, scene, user: GM }); assert.equal(r2.results.find((x) => x.targetId === 'wearer').hit, true); } finally { s2.restore(); }
  } finally { try { s.restore(); } catch {} }
});
