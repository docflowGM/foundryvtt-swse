/**
 * Ship ammunition (FC-081) and fuel/supplies (FC-084): the purchase plan must write the guarded flag with Foundry's REPLACE key
 * (`==flag`), exactly as the same services' direct writes do. A plain-path write of an existing record reaches the preUpdateActor
 * ledger guard as a changed-fields delta, which can never equal the whole authorized record, so every purchase after the first was refused
 * (TRANSACTION_FAILED). This test emulates the guard's delivery (plain path = delta of changed leaves; `==` = whole value) and runs the REAL
 * services and the REAL isLedgerUpdateAllowed. OFFLINE VERIFIED, LIVE VALIDATION PENDING. No WP-23 gate is involved (gate OFF and ON identical).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { S, ActorEngine, world, install, state, readAftermarketLedgers } from './helpers/vehicle-weapon-world.mjs';

const { isLedgerUpdateAllowed } = await import('../scripts/domain/vehicles/vehicle-installation-ledger.js');
const { VehicleLogisticsService: V } = await import('../scripts/engine/vehicles/vehicle-logistics-service.js');

const get = (o, path) => path.reduce((n, k) => (n == null ? undefined : n[k]), o);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Foundry hands preUpdate a delta: for a plain path only the leaves that differ from the stored value; `==key` carries the whole replacement. */
function delta(stored, next) {
  if (stored === undefined || stored === null || typeof next !== 'object' || next === null || Array.isArray(next)) return next;
  const out = {};
  for (const k of Object.keys(next)) if (!same(stored[k], next[k])) out[k] = typeof next[k] === 'object' && !Array.isArray(next[k]) && next[k] !== null ? delta(stored[k], next[k]) : next[k];
  return out;
}
const recorded = [];
function installGuardEmulation() {
  const inner = ActorEngine.applyMutationPlan;
  ActorEngine.applyMutationPlan = async (actor, plan) => {
    if (actor.id === 'veh1') {
      for (const [k, value] of Object.entries(plan.set ?? {})) {
        const m = /^flags\.foundryvtt-swse\.(==)?(.+)$/.exec(k);
        if (!m) continue;
        recorded.push(k);
        const stored = actor.flags?.['foundryvtt-swse']?.[m[2]];
        const changes = { flags: { 'foundryvtt-swse': { [(m[1] ?? '') + m[2]]: m[1] ? value : delta(stored, value) } } };
        if (!isLedgerUpdateAllowed(actor.id, changes)) throw new Error(`preUpdateActor guard refused ${k}`);
      }
    }
    return inner(actor, plan);
  };
}

test('FC-081: a SECOND ammunition purchase for an installed launcher is accepted by the ledger guard (replace key, whole record)', async () => {
  world({ hull: 'frigate' });
  const w = await install('proton-torpedo-launcher', null, 'turret-1');
  const { vehicle, owner } = state();
  const installId = w.flags['foundryvtt-swse'].vehicleInstalledWeapon.installId;
  installGuardEmulation();
  const key = `installed:${installId}`;
  const a = await S.purchaseLauncherAmmunition({ ownerActor: owner, vehicle, launcherKey: key, units: 1 });
  const credits = owner.system.credits;
  const b = await S.purchaseLauncherAmmunition({ ownerActor: owner, vehicle, launcherKey: key, units: 1 });
  assert.equal(a.success, true, JSON.stringify(a));
  assert.equal(b.success, true, `second purchase: ${JSON.stringify(b)}`);
  assert.equal(readAftermarketLedgers(vehicle)[installId].reserve, 2);
  assert.ok(owner.system.credits < credits, 'the second purchase charged credits');
  assert.ok(recorded.filter(k => k.endsWith('vehicleAmmunition')).every(k => k.includes('.==')), `plan keys must be replace keys: ${recorded}`);
});

test('FC-084: buying fuel and supplies for a configured ship is accepted by the ledger guard (replace key, whole record)', async () => {
  world({ hull: 'frigate' });
  const { vehicle, owner } = state();
  globalThis.game.user.isGM = true;
  installGuardEmulation();
  recorded.length = 0;
  const cfg = await V.gmConfigureFuel(vehicle, { capacity: 10, current: 2, reason: 'table ruling', user: globalThis.game.user });
  assert.equal(cfg.success, true, JSON.stringify(cfg));
  const fuel = await V.purchaseFuel({ ownerActor: owner, vehicle, days: 2 });
  assert.equal(fuel.success, true, JSON.stringify(fuel));
  assert.equal(V.view(vehicle).fuel.current, 4);
  assert.ok(recorded.filter(k => k.endsWith('shipLogistics')).every(k => k.includes('.==')), `purchase plan must use the replace key: ${recorded}`);
});
