/**
 * A follower owner's open sheet must settle. Every governed write here re-renders the sheet through the hooks, as ActorEngine does in
 * Foundry, and updates merge objects as Foundry does. Real follower hooks, both reconcilers and both managers. Offline only.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.window ??= globalThis;
globalThis.HTMLElement ??= class {};
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document ??= { addEventListener() {}, createElement: () => ({ style: {}, classList: { add() {} } }) };
globalThis.foundry.applications ??= { api: { ApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {}, DialogV2: class {}, DocumentSheetV2: class {} }, sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} }, ux: {}, handlebars: {} };
globalThis.foundry.utils.flattenObject ??= (o, prefix = '') => Object.entries(o).reduce((out, [k, v]) => Object.assign(out, v && typeof v === 'object' && !Array.isArray(v) ? globalThis.foundry.utils.flattenObject(v, `${prefix}${k}.`) : { [prefix + k]: v }), {});
globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };
for (const l of ['log', 'info', 'debug', 'warn']) console[l] = () => {};

const listeners = new Map();
const on = (name, fn) => { listeners.set(name, [...(listeners.get(name) ?? []), fn]); };
const fire = (name, ...args) => { for (const fn of listeners.get(name) ?? []) fn(...args); };
globalThis.Hooks = { on, once: on, callAll: fire, call: fire };

const actors = new Map();
globalThis.game = { ...globalThis.game, user: { id: 'gm', isGM: true }, users: { activeGM: { id: 'gm' } }, settings: { get: () => undefined, settings: { has: () => false } }, actors: { get: (id) => actors.get(id), contents: [], [Symbol.iterator]: () => actors.values() } };

const S = '/systems/foundryvtt-swse/scripts/';
const { ActorEngine } = await import(`${S}governance/actor-engine/actor-engine.js`);
const { FollowerCreator } = await import(`${S}apps/follower-creator.js`);
const { MinionCreator } = await import(`${S}apps/minion-creator.js`);
const { initializeFollowerHooks, reconcileFollowerEnhancementsForActor } = await import(`${S}infrastructure/hooks/follower-hooks.js`);
const { registerFollowerRepeatableEntitlementHotfix } = await import(`${S}patches/follower-repeatable-entitlement-hotfix.js`);

const writes = [];
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
function write(target, key, value) {
  const path = key.split('.'); const last = path.pop();
  let node = target; for (const part of path) node = node[part] ??= {};
  if (last.startsWith('-=')) { delete node[last.slice(2)]; return; }
  if (!isObject(value)) { node[last] = value === null || typeof value !== 'object' ? value : structuredClone(value); return; }
  if (!isObject(node[last])) node[last] = {};
  for (const [k, v] of Object.entries(value)) write(node[last], k, v);
}
let renders = 0;
const render = (actor) => { renders += 1; fire('renderApplicationV2', { actor, element: null }); };
const commit = (actor, updates, source) => {
  writes.push({ id: actor.id, source });
  assert.ok(writes.length < 50, `write storm: ${writes.slice(-4).map((w) => w.source).join(', ')}`);
  for (const [k, v] of Object.entries(updates)) write(actor, k, v);
  render(actor);
};
ActorEngine.updateActor = async (actor, updates, o) => commit(actor, updates, o?.source);
ActorEngine.applyMutationPlan = async (actor, plan, o) => commit(actor, plan.set, o?.source);
ActorEngine.updateActorFlags = async (actor, scope, key, value) => commit(actor, { [`flags.${scope}.${key}`]: value }, `flag:${key}`);
ActorEngine.unsetActorFlag = async (actor, scope, key) => commit(actor, { [`flags.${scope}.${key.replace(/([^.]+)$/, '-=$1')}`]: null }, `unset:${key}`);
ActorEngine.updateEmbeddedDocuments = async (actor, _type, updates) => {
  for (const { _id, ...changes } of updates) for (const [k, v] of Object.entries(changes)) write(actor.items.find((i) => i.id === _id), k, v);
  writes.push({ id: actor.id, source: 'item' }); render(actor);
};

const actor = (id, type, items = []) => {
  const a = { id, name: id, type, system: {}, flags: { 'foundryvtt-swse': {} }, items, isOwner: true, getFlag(s, k) { return this.flags[s]?.[k]; } };
  actors.set(id, a); return a;
};
const talent = (id, name) => ({ id, name, type: 'talent', system: {}, flags: {} });
const TALENTS = [talent('t1', 'Reconnaissance Team Leader'), talent('t2', 'Get Into Position'), talent('t3', 'Reconnaissance Actions'),
  talent('t4', 'Attract Minion'), talent('t5', 'Shelter')];
const kira = actor('kira', 'character', [...TALENTS]);
const followers = [actor('f1', 'npc')];
const minions = [actor('m1', 'npc')];
FollowerCreator.getFollowers = () => followers;
MinionCreator.getMinions = () => minions;

initializeFollowerHooks();
registerFollowerRepeatableEntitlementHotfix();
const settle = async () => { for (let i = 0; i < 30; i += 1) await new Promise((r) => setTimeout(r, 30)); };
const flags = () => kira.flags['foundryvtt-swse'];
const sources = () => writes.map((w) => w.source);

test('loading the world repairs once, then the open sheet causes nothing', async () => {
  fire('ready'); await settle();
  assert.deepEqual(flags().followerTacticalAbilities, ['Reconnaissance Actions', 'Shelter']);
  assert.deepEqual(flags().followerSpeedBonuses, { 'Get Into Position': 2 });
  assert.deepEqual(flags().minionTacticalAbilities, ['Shelter']);
  writes.length = 0; renders = 0;
  for (let i = 0; i < 20; i += 1) render(kira);
  await settle();
  assert.deepEqual(sources(), []);
  assert.equal(renders, 20);
});

test('reconciling unchanged state, repeatedly and concurrently, writes nothing', async () => {
  writes.length = 0;
  const stamp = flags().minionTalentRegistry.Shelter.updatedAt;
  await Promise.all(Array.from({ length: 5 }, () => reconcileFollowerEnhancementsForActor(kira)));
  await reconcileFollowerEnhancementsForActor(kira);
  assert.deepEqual(sources(), []);
  assert.equal(flags().minionTalentRegistry.Shelter.updatedAt, stamp);
});

test('a new follower changes the reached followers once', async () => {
  writes.length = 0;
  const granted = flags().followerTacticalAbilityDetails['Reconnaissance Actions'].grantedAt;
  const second = actor('f2', 'npc'); second.system = { npcProfile: { owner: { actorId: 'kira' } } }; followers.push(second);
  fire('createActor', second, {}, 'gm'); await settle();
  const detail = flags().followerTacticalAbilityDetails['Reconnaissance Actions'];
  assert.deepEqual(detail.targetFollowerIds, ['f1', 'f2']);
  assert.equal(detail.grantedAt, granted);
  assert.equal(sources().filter((s) => s === 'FollowerManager.addTacticalAbility').length, 2, 'one for each of the two tactical talents');
  writes.length = 0; await reconcileFollowerEnhancementsForActor(kira); assert.deepEqual(sources(), []);
});

test('a removed talent takes only its own records with it, and stays removed', async () => {
  flags().followerSpeedBonuses.manual = 9;
  kira.items = kira.items.filter((i) => i.name !== 'Get Into Position' && i.name !== 'Reconnaissance Actions');
  kira.items.filter = Array.prototype.filter;
  writes.length = 0;
  await reconcileFollowerEnhancementsForActor(kira);
  assert.deepEqual(flags().followerSpeedBonuses, { manual: 9 });
  assert.deepEqual(flags().followerTacticalAbilities, ['Shelter']);
  assert.deepEqual(Object.keys(flags().followerTacticalAbilityDetails), ['Shelter']);
  assert.deepEqual(flags().minionTacticalAbilities, ['Shelter']);
  assert.equal(sources().length, 1);
  writes.length = 0; await reconcileFollowerEnhancementsForActor(kira); assert.deepEqual(sources(), []);
});

test('another player never repairs on load', async () => {
  globalThis.game.user = { id: 'player', isGM: false };
  delete flags().minionTacticalAbilities; writes.length = 0;
  fire('ready'); render(kira); await settle();
  assert.deepEqual(sources(), []);
});
