import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
// Wave 20 R5 (healing restore group): firstAidEnabled / longTermCareEnabled / performSurgeryEnabled / revivifyEnabled had no reachable reader.
// Their own text is "Allow X" (default on). They now switch the matching GM Combat/Recovery console workflow on or off; nothing else is read.
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader();
const off = new Set();
installFoundryShimGlobals({
  game: {
    user: { id: 'u1', isGM: true },
    actors: { get: () => null },
    settings: { get: (ns, k) => (off.has(k) ? false : true), set() {}, settings: new Map(['firstAidEnabled', 'longTermCareEnabled', 'performSurgeryEnabled', 'revivifyEnabled', 'criticalCareEnabled'].map((k) => [`foundryvtt-swse.${k}`, {}])) }
  }
});
const { GMCombatRecoveryService: S } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/gm-combat-recovery-service.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const healed = [];
ActorEngine.applyHealing = async (a, n) => { healed.push([a.id, n]); };
ActorEngine.updateActor = async () => {};
const actor = { id: 'a1', name: 'A', type: 'character', system: { hp: { value: 1, max: 10 } } };
const ids = () => S.getEnabledTreatInjuryWorkflows().map((w) => w.id);

assert.deepEqual(ids(), ['first-aid', 'surgery', 'critical-care', 'long-term-care', 'revivify'], 'all on by default: list unchanged');
let r = await S.performTreatInjury({ actors: [actor], workflow: 'first-aid' });
assert.equal(r.affected.length, 1, 'default behavior unchanged');

for (const [key, id] of [['firstAidEnabled', 'first-aid'], ['longTermCareEnabled', 'long-term-care'], ['performSurgeryEnabled', 'surgery'], ['revivifyEnabled', 'revivify']]) {
  off.clear(); off.add(key); healed.length = 0;
  assert.ok(!ids().includes(id), `${key} off removes ${id} from the console list`);
  assert.equal(ids().length, 4, 'only that workflow is removed');
  r = await S.performTreatInjury({ actors: [actor], workflow: id });
  assert.equal(r.success, false, `${key} off: ${id} refused`); assert.equal(r.affected.length, 0);
}
off.clear(); off.add('firstAidEnabled');
r = await S.performTreatInjury({ actors: [actor], workflow: 'bogus-id' });
assert.notEqual(r.workflow.id, 'first-aid', 'unknown id never falls back to a disabled workflow');
off.clear(); healed.length = 0;
for (const k of ['firstAidEnabled', 'longTermCareEnabled', 'performSurgeryEnabled', 'revivifyEnabled', 'criticalCareEnabled']) if (k !== 'criticalCareEnabled') off.add(k);
const critical = await S.performTreatInjury({ actors: [actor], workflow: 'critical-care' });
assert.equal(critical.affected.length, 1, 'the console Critical Care/Stabilize workflow is NOT gated by criticalCareEnabled (different mechanic)');

const { HOUSERULE_MANIFEST } = await import('../scripts/houserules/houserules-manifest.js');
for (const k of ['firstAidEnabled', 'longTermCareEnabled', 'performSurgeryEnabled', 'revivifyEnabled']) {
  const e = HOUSERULE_MANIFEST.find((x) => x.key === k); assert.equal(e.status, 'partial'); assert.match(e.description, /^Partly working/);
}
console.log('houserule-treat-injury-gates OK');
