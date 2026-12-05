import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? { api: { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll() {}, on() {}, once() {} };
// PKG-E3 / F-NPC-002 acceptance: adding or removing a minion talent performs ONE governed ActorEngine write per actor (the owner's flags were three writes before).
// The flags themselves are unchanged (their necessity is the owner's open question AUD-RQ-18).
const { MinionManager } = await import('/systems/foundryvtt-swse/scripts/apps/minion-manager.js');
const { MinionCreator } = await import('/systems/foundryvtt-swse/scripts/apps/minion-creator.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const writes = [];
const setPath = (o, p, v) => { const k = p.split('.'); let t = o; for (const x of k.slice(0, -1)) t = (t[x] ??= {}); t[k.at(-1)] = JSON.parse(JSON.stringify(v)); };
ActorEngine.applyMutationPlan = async (a, plan, o) => { writes.push({ id: a.id, source: o?.source }); for (const [k, v] of Object.entries(plan.set)) setPath(a, k, v); };
ActorEngine.updateActorFlags = async (a, scope, key, value) => { writes.push({ id: a.id, source: `flag:${key}` }); setPath(a, `flags.${scope}.${key}`, value); };
ActorEngine.unsetActorFlag = async (a, scope, key) => { writes.push({ id: a.id, source: `unset:${key}` }); };
const mk = (id) => ({ id, name: id, type: 'character', flags: { 'foundryvtt-swse': {} }, items: [], getFlag(s, k) { return this.flags[s]?.[k]; } });
const owner = mk('owner'); const m1 = mk('m1'); const m2 = mk('m2');
MinionCreator.getMinions = () => [m1, m2];
const talent = { id: 't1', name: 'Bodyguard I' };

await MinionManager.applyTalent(owner, talent, { silent: true });
const byActor = (id) => writes.filter((w) => w.id === id).length;
assert.equal(byActor('owner'), 1, 'owner: one write'); assert.equal(byActor('m1'), 1); assert.equal(byActor('m2'), 1);
assert.deepEqual(owner.flags['foundryvtt-swse'].minionTacticalAbilities, ['Bodyguard I']);
assert.equal(owner.flags['foundryvtt-swse'].minionTalentRegistry['Bodyguard I'].benefit, 'bodyguard-i');
console.log('  [1] adding a minion talent: one write per actor OK');

writes.length = 0;
await MinionManager.removeTalent(owner, talent);
assert.equal(byActor('owner'), 1, 'owner: one write on removal');
assert.deepEqual(owner.flags['foundryvtt-swse'].minionTacticalAbilities, []);
assert.equal(owner.flags['foundryvtt-swse'].minionTalentRegistry['Bodyguard I'], undefined);
console.log('  [2] removing a minion talent: one owner write OK');

writes.length = 0;
owner.flags['foundryvtt-swse'].minionTacticalAbilities = ['Shelter', 'Frighten'];
owner.flags['foundryvtt-swse'].minionTalentRegistry = { Shelter: {}, Frighten: {} };
await MinionManager._removeStaleFlags(owner, new Set(['Shelter']));
assert.equal(byActor('owner'), 1, 'stale cleanup is one write'); assert.deepEqual(owner.flags['foundryvtt-swse'].minionTacticalAbilities, ['Shelter']);
writes.length = 0; await MinionManager._removeStaleFlags(owner, new Set(['Shelter']));
assert.equal(writes.length, 0, 'nothing stale: no write');
console.log('  [3] stale cleanup is one write, none when clean OK');
console.log('minion-manager-batched-writes: ok');
