/**
 * Build a lightsaber from a real chassis record, save and reload it, then attune it through the dialog's flow. Real construction,
 * WeaponsEngine, ForcePointsService and contract; the actor writes are applied to plain data. Offline only.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import { graftRealForcePointMethods, setPath } from './helpers/real-force-point-engine.mjs';

globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications ??= { api: { ApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} } };
globalThis.foundry.utils.randomID = (() => { let k = 0; return () => `id-${++k}`; })();
globalThis.foundry.utils.deepClone ??= (v) => structuredClone(v);
globalThis.Hooks = { callAll() {}, on() {}, once() {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.ChatMessage ??= { getSpeaker: () => ({}), create: async () => ({}) };
globalThis.game = Object.assign(globalThis.game ?? {}, { user: { id: 'player', isGM: false }, combat: null, time: { worldTime: 500 }, system: { id: 'foundryvtt-swse' }, settings: { get: () => undefined, settings: { has: () => false } } });
for (const l of ['log', 'info', 'debug', 'warn', 'error']) console[l] = () => {};

const S = '/systems/foundryvtt-swse/scripts/';
const writer = async (actor, update) => { for (const [p, v] of Object.entries(update)) setPath(actor, p, v); return actor; };
const { fake: ActorEngine } = await graftRealForcePointMethods(writer);
const itemList = (items) => Object.assign(items, { get: (id) => items.find((i) => i.id === id) });
ActorEngine.applyMutationPlan = async (actor, plan) => {
  for (const [p, v] of Object.entries(plan.set ?? {})) setPath(actor, p, v);
  // Stored as a document: serialized, given an id, read back.
  for (const data of plan.add?.items ?? []) { const doc = JSON.parse(JSON.stringify(data)); doc.id = doc._id = globalThis.foundry.utils.randomID(); actor.items.push(doc); }
};
ActorEngine.updateEmbeddedDocuments = async (actor, _type, updates) => { for (const { _id, ...changes } of updates) for (const [p, v] of Object.entries(changes)) setPath(actor.items.get(_id), p, v); };
ActorEngine.unsetActorFlag = async () => {};

const { LightsaberConstructionEngine: Construction } = await import(`${S}engine/crafting/lightsaber-construction-engine.js`);
const { LedgerService } = await import(`${S}engine/store/ledger-service.js`);
const { attuneLightsaberFromDialog: attune, attunementBlockedReason: blocked } = await import(`${S}applications/lightsaber/lightsaber-attunement-flow.js`);
const { getWeaponAttunementAndUpgradeModifiers } = await import(`${S}engine/combat/combat-stat-rules.js`);
LedgerService.validateFunds = () => ({ ok: true });
LedgerService.buildCreditDelta = () => ({ set: {} });

const records = (pack) => fs.readFileSync(new URL(`../packs/${pack}`, import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const chassisRecord = records('weapons-lightsabers.db').find((r) => r.name === 'Lightsaber');
const asItem = (data) => ({ ...structuredClone(data), id: data._id, toObject() { const { toObject, id, ...rest } = this; return structuredClone(rest); } });
const crystal = { id: 'lightsaber-crystal-standard-kyber', name: 'Standard Kyber Crystal', type: 'weaponUpgrade', system: { lightsaber: { category: 'crystal', compatibleChassis: ['*'] }, modifiers: [] } };

const actor = (id, fp = 3) => ({
  id, name: id, type: 'character', flags: { 'foundryvtt-swse': { bonusForcePoints: { value: 0, entries: [] } } },
  items: itemList([
    { id: 'fs', name: 'Force Sensitivity', type: 'feat', system: {} }, { id: 'wp', name: 'Weapon Proficiency (Lightsabers)', type: 'feat', system: {} },
    { id: 'jedi', name: 'Jedi', type: 'class', system: { level: 7, levels: 7 } },
  ]),
  system: { forcePoints: { value: fp, max: 5 }, forceSensitive: true, conditionTrack: { current: 0 }, darkSideScore: { value: 0 }, level: { heroic: 7 }, skills: { useTheForce: { total: 30 } }, credits: 10000 },
  getFlag(scope, name) { return this.flags?.[scope]?.[name]; },
});

async function build(a, flags = {}) {
  const chassis = asItem({ ...chassisRecord, _id: 'chassis1', flags: { 'foundryvtt-swse': { ...chassisRecord.flags['foundryvtt-swse'], ...flags } } });
  Construction.getCatalogOptions = async () => ({ chassis: [chassis], crystals: [crystal], accessories: [] });
  a.items.get = (id) => a.items.find((i) => i.id === id);
  const result = await Construction.attemptConstruction(a, { chassisItemId: 'chassis1', crystalItemId: 'lightsaber-crystal-standard-kyber', checkMode: 'take10' });
  assert.equal(result.success, true, result.reason);
  return { result, saber: a.items.get(result.itemId), a };
}
const flagsOf = (i) => i.flags['foundryvtt-swse'];
const spent = (a) => a.flags['foundryvtt-swse'].forcePointLedger?.receipts ?? [];

for (const [label, flags] of [['the shipped chassis (builtBy: null)', {}], ['another builder on the chassis', { builtBy: 'someone', attunedBy: 'someone', builtAt: 1 }]]) {
  test(`construction from ${label} records this builder`, async () => {
    const a = actor('miraj-student');
    const { saber, result } = await build(a, flags);
    assert.equal(result.provenanceVerified, true);
    assert.equal(a.items.filter((i) => i.system?.subtype === 'lightsaber').length, 1);
    assert.equal(flagsOf(saber).builtBy, a.id);
    assert.equal(flagsOf(saber).builtAt, 500);
    assert.equal(flagsOf(saber).attunedBy, null);
    assert.equal(flagsOf(saber).lightsaberConfig.crystalId, 'lightsaber-crystal-standard-kyber');
    assert.equal(flagsOf(saber).canonicalWeapon && true, true, 'source provenance kept');
  });
}

test('the builder attunes once through the dialog; the bonus applies to that character and saber only', async () => {
  const a = actor('builder');
  const { saber } = await build(a);
  assert.equal(blocked(a, saber), '');
  const [first, second] = await Promise.all([attune(a, saber), attune(a, saber)]);
  assert.equal(first.success, true, first.message);
  assert.equal(second.success, false);
  assert.equal(a.system.forcePoints.value, 2);
  assert.equal(spent(a).length, 1);
  assert.equal(spent(a)[0].state, 'finalized');
  assert.equal((await attune(a, saber)).success, false);
  assert.equal(getWeaponAttunementAndUpgradeModifiers(a, saber).filter((m) => /Attuned/.test(m.sourceName)).length, 1);
  assert.equal(getWeaponAttunementAndUpgradeModifiers(actor('other'), saber).length, 0);
});

test('another character, a bought saber and an empty Force Point pool are refused before anything changes', async () => {
  const a = actor('builder');
  const { saber } = await build(a);
  const thief = actor('thief'); const taken = structuredClone(saber); thief.items.push(taken);
  assert.match((await attune(thief, taken)).message, /Only the character who built/);
  const buyer = actor('buyer'); buyer.items.push({ ...structuredClone(chassisRecord), id: 'bought' });
  assert.equal((await attune(buyer, buyer.items.get('bought'))).success, false);
  const tired = actor('tired', 0);
  const made = await build(tired);
  assert.match((await attune(tired, made.saber)).message, /Force Point/);
  for (const who of [thief, buyer, tired]) assert.equal(spent(who).length, 0);
});

test('a failed item write returns the point; nothing is attuned', async () => {
  const a = actor('builder');
  const { saber } = await build(a);
  const write = ActorEngine.updateEmbeddedDocuments;
  ActorEngine.updateEmbeddedDocuments = async () => { throw new Error('write failed'); };
  try { assert.match((await attune(a, saber)).message, /could not be confirmed/); } finally { ActorEngine.updateEmbeddedDocuments = write; }
  assert.equal(a.system.forcePoints.value, 3);
  assert.equal(spent(a)[0].state, 'rolled-back');
});

test('the repair is GM only, one confirmed candidate at a time, and leaves other sabers alone', async () => {
  const a = actor('builder');
  const { saber } = await build(a);
  flagsOf(saber).builtBy = null; // what the old defect stored
  const bought = { ...structuredClone(chassisRecord), id: 'bought' };
  const others = { ...structuredClone(saber), id: 'theirs' }; others.flags['foundryvtt-swse'].builtBy = 'someone';
  a.items.push(bought, others);
  assert.deepEqual(Construction.findProvenanceRepairCandidates(a).map((c) => c.itemId), [saber.id]);
  assert.equal((await Construction.repairBuilderProvenance(a, saber.id, { confirmedBuilt: true })).reason, 'gm_only');
  globalThis.game.user = { id: 'gm', isGM: true };
  try {
    assert.equal((await Construction.repairBuilderProvenance(a, saber.id)).reason, 'confirmation_required');
    assert.equal((await Construction.repairBuilderProvenance(a, 'bought', { confirmedBuilt: true })).reason, 'not_a_candidate');
    const credits = a.system.credits; const count = a.items.length;
    assert.equal((await Construction.repairBuilderProvenance(a, saber.id, { confirmedBuilt: true })).success, true);
    assert.equal(flagsOf(a.items.get(saber.id)).builtBy, 'builder');
    assert.equal(flagsOf(a.items.get('theirs')).builtBy, 'someone');
    assert.equal(a.system.credits, credits); assert.equal(a.items.length, count);
  } finally { globalThis.game.user = { id: 'player', isGM: false }; }
  assert.equal((await attune(a, a.items.get(saber.id))).success, true);
});
