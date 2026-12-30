// D2 (owner pending/terminal ruling 2026-12-30): Force Lightning / Force Slam against damage held for GM adjudication return an honest refused
// result, restore the suite use and the Force Point, keep the dice (no reroll), apply nothing (no damage, no Prone), resume the SAME operation on
// retry and land exactly once. OFFLINE VERIFIED, LIVE VALIDATION PENDING.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import { graftRealForcePointMethods, setPath } from './helpers/real-force-point-engine.mjs';

globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {}, once: () => {} };
globalThis.ChatMessage = globalThis.ChatMessage ?? { getSpeaker: () => ({}), create: async () => ({}) };
globalThis.foundry.utils.randomID = (() => { let n = 0; return () => `fd-${++n}`; })();
globalThis.localStorage = globalThis.localStorage ?? { getItem: () => null, setItem() {}, removeItem() {} };
const warns = [];
globalThis.ui = { notifications: { warn: m => warns.push(String(m)), info() {}, error() {} } };
globalThis.game.user = { id: 'u', isGM: false };
globalThis.game.combat = null;
globalThis.game.actors = { get: () => null };

const rolled = []; let rollQueue = [];
globalThis.Roll = class { constructor(f) { this.formula = f; } async evaluate() { rolled.push(this.formula); this.total = rollQueue.length ? rollQueue.shift() : 10; return this; } };

const writer = async (actor, update) => { for (const [path, value] of Object.entries(update)) setPath(actor, path, value); return actor; };
const { fake: ActorEngine } = await graftRealForcePointMethods(writer);
ActorEngine.updateActorFlags = async (a, scope, key, value) => { setPath(a, `flags.${scope}.${key}`, value); return a; };
ActorEngine.unsetActorFlag = async (a, scope, key) => { const parts = key.split('.'); let n = a.flags?.[scope]; for (let i = 0; i < parts.length - 1; i++) n = n?.[parts[i]]; if (n) delete n[parts.at(-1)]; return a; };
ActorEngine.updateEmbeddedDocuments = async (a, _t, updates) => { for (const u of updates) { const it = a.items.find(i => i.id === u._id); for (const [k, v] of Object.entries(u)) if (k !== '_id') setPath(it, k, v); } };
const prone = [];
ActorEngine.createActiveEffects = async (t) => { prone.push(t.id); return [{ id: 'eff' }]; };

const { installPhase6ForceDamage } = await import('../scripts/engine/force/phase6-force-direct-damage.js');
let middleware = null;
installPhase6ForceDamage({ registerExecuteMiddleware: (id, m) => { middleware = m; } });
// Wrapper installed as a property by the real installer is irrelevant here: defineProperty on a plain object is fine.

const flagOf = (a, p) => p.split('.').reduce((n, k) => n?.[k], a.flags?.['foundryvtt-swse']);
const mkActor = (id, extra = {}) => ({
  id, name: id, type: 'character', isOwner: true, items: [], effects: [],
  system: { forcePoints: { value: 6, max: 6 }, conditionTrack: { current: 0 }, hp: { value: 20, max: 20 }, defenses: { fortitude: { total: 12 } } },
  flags: { 'foundryvtt-swse': { bonusForcePoints: { value: 0, entries: [] } } },
  getFlag(scope, key) { return key.split('.').reduce((n, k) => n?.[k], this.flags?.[scope]); },
  ...extra
});
let damageMode = 'refuse'; const landed = [];
const mkTarget = (id) => mkActor(id, { applyDamage: async function (amount) { if (damageMode === 'refuse' || (damageMode === `refuse:${id}`)) return { applied: 0, adjudicationRequired: true }; landed.push({ target: id, amount }); return { applied: amount }; } });
const mkCaster = (powerName) => { const c = mkActor('caster'); c.items = [{ id: 'pw', type: 'force-power', name: powerName, system: { discarded: false } }]; c.items.get = (id) => c.items.find(i => i.id === id); return c; };
const power = (c) => c.items[0];
const receipts = (a) => a.flags['foundryvtt-swse'].forcePointLedger?.receipts ?? [];
let baseCalls = 0;
// stands in for the base executor: pays the Force Point like RollCore (spend + finalize), discards the power, returns the check
const baseFor = (c, { useForce, check }) => async () => {
  baseCalls++;
  let receipt = null;
  if (useForce) { receipt = await ActorEngine.spendForcePoints(c, 1, { useKind: 'roll-bonus', rollDomain: 'force-power.activation', domain: 'force-power.activation', targetItemInstanceId: 'pw' }); await ActorEngine.finalizeForcePointSpend(c, receipt); }
  power(c).system.discarded = true;
  return { success: true, roll: check, dc: 15, powerName: power(c).name, discarded: true, forcePowerSpent: useForce, forcePointReceipt: receipt };
};
const run = (c, opts, base) => middleware(base, c, 'pw', opts);

let passed = 0; const failures = [];
const test = async (name, fn) => { try { rolled.length = 0; warns.length = 0; landed.length = 0; prone.length = 0; baseCalls = 0; rollQueue = []; damageMode = 'refuse'; await fn(); passed++; console.log('PASS', name); } catch (e) { failures.push(name); console.log('FAIL', name, '->', e.message); } };

await test('1 Force Lightning refused: honest refused result, suite use and Force Point restored, no damage, dice kept', async () => {
  const c = mkCaster('Force Lightning'); const t = mkTarget('v'); rollQueue = [13];
  const r = await run(c, { target: t, useForce: true }, baseFor(c, { useForce: true, check: 22 }));
  assert.equal(r.refused, true); assert.equal(r.adjudicationRequired, true); assert.equal(r.success, false);
  assert.equal(r.forcePointRefunded, true); assert.equal(r.suiteUseRestored, true); assert.ok(r.operationId);
  assert.equal(power(c).system.discarded, false, 'suite use restored'); assert.equal(c.system.forcePoints.value, 6, 'Force Point restored');
  assert.equal(landed.length, 0); assert.equal(t.system.hp.value, 20);
  const held = flagOf(c, 'refusedOperations.force_pw'); assert.equal(held.damage, 13); assert.equal(held.checkTotal, 22); assert.equal(held.id, r.operationId);
  assert.equal(r.outcome, 'refused'); assert.notEqual(r.outcome, 'damage');
});

await test('2 retry RESUMES the same operation: no new check, no new damage roll, same id, FP spent again, power discarded again, lands once', async () => {
  const c = mkCaster('Force Lightning'); const t = mkTarget('v'); rollQueue = [13];
  const first = await run(c, { target: t, useForce: true }, baseFor(c, { useForce: true, check: 22 }));
  baseCalls = 0; const n = rolled.length; damageMode = 'ok'; rollQueue = [1];
  const r = await run(c, { target: t, useForce: true }, baseFor(c, { useForce: true, check: 3 }));
  assert.equal(baseCalls, 0, 'the base check was not rolled again'); assert.equal(rolled.length, n, 'no fresh damage roll');
  assert.equal(r.resumedOperationId, first.operationId); assert.equal(r.outcome, 'damage');
  assert.deepEqual(landed, [{ target: 'v', amount: 13 }], 'original roll, applied exactly once');
  assert.equal(c.system.forcePoints.value, 5, 'the Force Point is genuinely spent now'); assert.equal(power(c).system.discarded, true);
  assert.equal(flagOf(c, 'refusedOperations.force_pw'), undefined, 'record cleared');
});

await test('3 repeated refusals never leak or mint Force Points and never reroll', async () => {
  const c = mkCaster('Force Lightning'); const t = mkTarget('v'); rollQueue = [13];
  const first = await run(c, { target: t, useForce: true }, baseFor(c, { useForce: true, check: 22 }));
  const n = rolled.length;
  for (let i = 0; i < 3; i++) { const r = await run(c, { target: t, useForce: true }, baseFor(c, { useForce: true, check: 3 })); assert.equal(r.operationId, first.operationId); assert.equal(r.forcePointRefunded, true); }
  assert.equal(rolled.length, n); assert.equal(c.system.forcePoints.value, 6); assert.equal(power(c).system.discarded, false);
});

await test('4 a different target is blocked while held (no target-shopping reroll); nothing spent', async () => {
  const c = mkCaster('Force Lightning'); rollQueue = [13];
  await run(c, { target: mkTarget('v'), useForce: true }, baseFor(c, { useForce: true, check: 22 }));
  baseCalls = 0;
  const r = await run(c, { target: mkTarget('other'), useForce: true }, baseFor(c, { useForce: true, check: 22 }));
  assert.equal(r.success, false); assert.equal(baseCalls, 0); assert.equal(c.system.forcePoints.value, 6); assert.ok(warns.some(w => /held for GM adjudication/.test(w)));
});

await test('5 no Force Point was used: nothing to refund, result does not claim a refund; suite use still restored', async () => {
  const c = mkCaster('Force Lightning'); const t = mkTarget('v'); rollQueue = [9];
  const r = await run(c, { target: t }, baseFor(c, { useForce: false, check: 22 }));
  assert.equal(r.refused, true); assert.equal(r.forcePointSpent, false); assert.equal(r.forcePointRefunded, false); assert.equal(c.system.forcePoints.value, 6); assert.equal(power(c).system.discarded, false);
});

await test('6 Force Slam all refused: restored, no Prone on any target, stored roll reused on retry, lands once per target, Prone only after landing', async () => {
  const c = mkCaster('Force Slam'); const a = mkTarget('a'); const b = mkTarget('b'); b.system.defenses.fortitude.total = 30; rollQueue = [18];
  const r = await run(c, { targets: [a, b], useForce: true }, baseFor(c, { useForce: true, check: 20 }));
  assert.equal(r.refused, true); assert.equal(r.forcePointRefunded, true); assert.equal(power(c).system.discarded, false); assert.equal(prone.length, 0, 'no Prone while refused'); assert.equal(c.system.forcePoints.value, 6);
  const n = rolled.length; damageMode = 'ok'; rollQueue = [1];
  const r2 = await run(c, { targets: [a, b], useForce: true }, baseFor(c, { useForce: true, check: 1 }));
  assert.equal(rolled.length, n); assert.equal(r2.resumedOperationId, r.operationId);
  assert.deepEqual(landed.map(x => [x.target, x.amount]).sort(), [['a', 18], ['b', 9]]);
  assert.deepEqual(prone, ['a'], 'Prone applied once, to the target hit, only after landing');
});

await test('7 Force Slam partial refusal: resolved target stays resolved, no refund, no held record, refused target reported with its roll', async () => {
  const c = mkCaster('Force Slam'); const a = mkTarget('a'); const b = mkTarget('b'); rollQueue = [16]; damageMode = 'refuse:b';
  const r = await run(c, { targets: [a, b], useForce: true }, baseFor(c, { useForce: true, check: 20 }));
  assert.equal(r.partialRefusal, true); assert.equal(r.forcePointRefunded, false); assert.equal(c.system.forcePoints.value, 5); assert.equal(power(c).system.discarded, true);
  assert.deepEqual(landed.map(x => x.target), ['a']); assert.deepEqual(prone, ['a'], 'no Prone on the refused target');
  assert.equal(r.pendingAdjudication.length, 1); assert.equal(r.pendingAdjudication[0].targetId, 'b');
  assert.equal(flagOf(c, 'refusedOperations.force_pw'), undefined);
});

await test('8 a landed (not refused) use is unchanged: no held record, Force Point stays spent', async () => {
  const c = mkCaster('Force Lightning'); const t = mkTarget('v'); rollQueue = [7]; damageMode = 'ok';
  const r = await run(c, { target: t, useForce: true }, baseFor(c, { useForce: true, check: 22 }));
  assert.equal(r.outcome, 'damage'); assert.equal(c.system.forcePoints.value, 5); assert.equal(flagOf(c, 'refusedOperations'), undefined); assert.deepEqual(landed, [{ target: 'v', amount: 7 }]);
});

console.log(`${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
