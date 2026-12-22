import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// Full Modification Shakedown Mode: every installable typed definition is installed and removed through the real install service, planner, slot
// authority and TransactionEngine; every unknown needs an explicit GM ruling; the reported effect status is checked against the real consumers.
// The per-definition result is data/audits/modification-v2-shakedown-status.json (regenerate: node tests/modification-v2-shakedown.test.mjs --write).
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry ??= {};
globalThis.foundry.utils ??= {};
globalThis.foundry.utils.randomID ??= () => Math.random().toString(36).slice(2, 10);
globalThis.foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.applications ??= {};
globalThis.foundry.applications.api ??= { ApplicationV2: class {}, HandlebarsApplicationMixin: (Base) => class extends Base {}, DialogV2: class {} };
const notes = { error: [], warn: [], info: [] };
globalThis.ui = { notifications: { warn: (m) => notes.warn.push(m), info: (m) => notes.info.push(m), error: (m) => notes.error.push(m) } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };

const rt = await import('/systems/foundryvtt-swse/scripts/items/weapon-runtime/index.js');
const { registry } = await import('./helpers/weapon-runtime-fixture.mjs');
rt.setSharedWeaponAuthorityRegistry(registry);
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { SnapshotManager } = await import('/systems/foundryvtt-swse/scripts/engine/progression/utils/snapshot-manager.js');
globalThis.foundry.applications.sheets ??= { ActorSheetV2: class {}, ItemSheetV2: class {}, JournalSheet: class {} };
globalThis.foundry.applications.ux ??= { DragDrop: { implementation: class {} }, TextEditor: { implementation: {} } };
globalThis.CONFIG ??= { SWSE: {}, Actor: {}, Item: {}, statusEffects: [] };
globalThis.localStorage ??= { getItem() { return null; }, setItem() {}, removeItem() {} };
const P = await import('/systems/foundryvtt-swse/scripts/engine/customization/modification-v2-runtime/modification-install-service.js');
const D = await import('/systems/foundryvtt-swse/scripts/apps/customization/modification-v2-prompts.js');
const { ItemCustomizationWorkbench } = await import('/systems/foundryvtt-swse/scripts/apps/customization/item-customization-workbench.js');

const setPath = (o, p, v) => { const parts = p.split('.'); let t = o; for (let i = 0; i < parts.length - 1; i++) t = (t[parts[i]] ??= {}); t[parts.at(-1)] = JSON.parse(JSON.stringify(v)); };
const silent = async (fn) => { const e = console.error; const w = console.warn; console.error = () => {}; console.warn = () => {}; try { return await fn(); } finally { console.error = e; console.warn = w; } };
const readText = async (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const readJson = async (p) => JSON.parse(await readText(p));
const data = await P.loadModificationData({ fetchText: readText });

// ---- models (as in modification-v2-convergence): persistence and snapshots (TransactionEngine itself is real)
const model = { applyCalls: 0, dropItem: false, itemWrites: 0 };
const snaps = [];
SnapshotManager.createSnapshot = async (a, label) => { const s = { schemaVersion: 2, scope: 'full-actor', timestamp: snaps.length + 1, label, data: JSON.parse(JSON.stringify({ credits: a.system.credits, items: a.items.map((i) => [i.id, i.flags]) })) }; snaps.push(s); return s; };
SnapshotManager.getSnapshot = (a, ts) => snaps.find((s) => s.timestamp === ts) ?? null;
SnapshotManager.restoreSnapshot = async (a, ts) => { const s = snaps.find((x) => x.timestamp === ts); a.system.credits = s.data.credits; for (const [id, f] of s.data.items) a.items.get(id).flags = JSON.parse(JSON.stringify(f)); return true; };
ActorEngine.applyMutationPlan = async (a, plan) => {
  model.applyCalls += 1;
  for (const [k, v] of Object.entries(plan.set ?? {})) setPath(a, k, v);
  for (const u of plan.update?.items ?? []) { if (model.dropItem) continue; const it = a.items.get(u._id); for (const [k, v] of Object.entries(u)) if (k !== '_id') setPath(it, k, v); }
  return true;
};
ActorEngine.updateOwnedItems = async (a, updates) => { model.itemWrites += 1; for (const u of updates) { const it = a.items.get(u._id); for (const [k, v] of Object.entries(u)) if (k !== '_id') setPath(it, k, v); } return updates; };

const pistol = () => ({ id: 'w1', name: 'Blaster Pistol', type: 'weapon', system: {}, flags: { 'foundryvtt-swse': { canonicalWeapon: { identityKey: 'weapon-blaster-pistol' } } } });
const kit = () => ({ id: 'e1', name: 'Tool Kit', type: 'equipment', system: {}, flags: {} });
const vest = () => ({ id: 'a1', name: 'Blast Vest', type: 'armor', system: { armorType: 'light' }, flags: {} });
let actor;
const reset = (credits = 1000, trained = true) => {
  actor = { id: 'buyer', name: 'Tech', type: 'character', isOwner: true, system: { credits, skills: { mechanics: { trained } } }, flags: {}, items: [pistol(), vest(), kit()] };
  actor.items.get = (id) => actor.items.find((i) => i.id === id) ?? null;
  for (const i of actor.items) i.actor = actor;
  globalThis.game = { ...(globalThis.game ?? {}), actors: { get: (id) => (id === actor.id ? actor : null) }, user: { isGM: true, id: 'gm1', name: 'GM' }, settings: { get: () => undefined } };
  Object.assign(model, { applyCalls: 0, dropItem: false, itemWrites: 0 }); snaps.length = 0; notes.warn.length = notes.error.length = notes.info.length = 0;
};
const E = await import('/systems/foundryvtt-swse/scripts/engine/customization/modification-v2-runtime/modification-effects.js');
const { DamageReductionResolver } = await import('/systems/foundryvtt-swse/scripts/engine/combat/resolvers/damage-reduction-resolver.js');
const STATUS_FILE = new URL('../data/audits/modification-v2-shakedown-status.json', import.meta.url);
const deps = (extra = {}) => ({ data, isGm: () => true, currentUserId: () => 'gm1', shakedownMode: true, ...extra });
const HOST = { weapon: 'w1', armor: 'a1', equipment: 'e1' };
const armorReq = { stockClass: 'light', powered: false };
const armorOf = (item) => (item.type === 'armor' ? P.armorAttestation({ ...armorReq, gmId: 'gm1' }) : null);
const wl = await P.productionWeaponLookup();
const instancesOf = (it) => it.flags?.['foundryvtt-swse']?.customization?.installedUpgrades ?? [];
const itemOf = (d) => actor.items.get(HOST[d]);
const reviewOf = (id, d) => P.reviewShakedownInstall({ data, item: itemOf(d), typedDefinitionId: id, weaponLookup: d === 'weapon' ? wl : null, armor: armorOf(itemOf(d)), shakedownMode: true });
/** What a GM would enter: only the values the review asks for. */
const answers = (r) => ({ price: 40, slotCost: 0, dc: 15, time: '1 hour', capacity: true, repeat: true, ...(r ?? {}) });
let seq = 0;
const install = (id, d, extra = {}, x = {}) => silent(() => { const r = reviewOf(id, d); return P.installProvisionalUpgrade(actor, itemOf(d), { typedDefinitionId: id, attemptId: `t${++seq}`, shakedown: true, priceConfirmed: r.price ?? 40, hostRuling: { compatible: true }, rulings: answers(), armor: armorReq, check: { mode: 'gm-entered', total: 99 }, ...extra }, deps(x)); });
const remove = (d, inst, extra = {}, x = {}) => silent(() => P.removeProvisionalUpgrade(actor, itemOf(d), { instanceId: inst.instanceId, attemptId: `t${++seq}`, check: { mode: 'gm-entered', total: 99 }, ...extra }, deps(x)));

reset();
const all = ['weapon', 'armor', 'equipment'].flatMap((d) => data.catalog.listTyped({ domain: d }).map((id) => ({ id, d })));
assert.equal(all.length, 232);
const lists = Object.fromEntries(['weapon', 'armor', 'equipment'].map((d) => [d, P.listDomainModifications({ data, item: itemOf(d), weaponLookup: d === 'weapon' ? wl : null, armor: armorOf(itemOf(d)), shakedownMode: true })]));
assert.deepEqual(['weapon', 'armor', 'equipment'].map((d) => [lists[d].length, lists[d].filter((m) => m.availability === 'shakedown').length]), [[121, 120], [73, 73], [38, 38]]);
const notInstallable = Object.values(lists).flat().filter((m) => m.availability !== 'shakedown');
assert.deepEqual(notInstallable.map((m) => [m.typedDefinitionId, m.hard.map((h) => h.code)]), [['web-outlaw-tech-personalized-modifications::weapon', ['NOT_INSTALLABLE_CANDIDATE']]]);

// off = exactly the previous behaviour, and independent of the other workflows
const offList = P.listDomainModifications({ data, item: itemOf('weapon'), weaponLookup: wl, developmentMode: false, shakedownMode: false });
assert.deepEqual(offList.filter((m) => m.availability !== 'blocked').map((m) => m.typedDefinitionId).sort(), ['sv-ion-charger::weapon', 'sv-rangefinder::weapon', 'sv-targeting-scope-standard::weapon']);
assert.equal((await install('sv-pulse-charger::weapon', 'weapon', {}, { shakedownMode: false })).reason, 'hard-blockers');

// the matrix
const before = JSON.stringify(data.catalog.getTyped(all[0].id));
const records = [];
for (const { id, d } of all) {
  reset(500000); const item = itemOf(d); const r = reviewOf(id, d); const found = data.catalog.getTyped(id);
  const row = { id, name: found.parent.name, domain: d, installable: r.ok, publishedPrice: r.price, publishedSlots: r.slotCost, publishedDc: r.dc, rulings: r.rulings.map((x) => x.key), status: r.implementation.status, executedEffects: r.implementation.executed, missingEffects: r.implementation.missing, install: null, removal: null };
  if (r.ok) {
    const flagsBefore = JSON.stringify(item.flags);
    // each asked-for ruling is really required: without it nothing is written or charged
    for (const k of row.rulings.filter((x) => x !== 'host')) {
      const missing = answers(); delete missing[k]; if (k === 'capacity') missing.slotCost = 99;
      const res = await install(id, d, { rulings: missing, ...(k === 'price' ? { priceConfirmed: NaN } : {}) });
      assert.equal(res.status, 'REFUSED', `${id}: ${k}`); assert.equal(res.reason, `ruling-required:${k}`, id);
    }
    assert.equal((await install(id, d, { hostRuling: undefined })).reason, 'host-ruling-required', id);
    assert.equal((await install(id, d, { priceConfirmed: (r.price ?? 40) + 1 })).reason, 'price-not-confirmed', id);
    assert.equal(JSON.stringify(item.flags), flagsBefore, id); assert.equal(actor.system.credits, 500000, id); assert.equal(model.applyCalls, 0, id);

    const res = await install(id, d); row.install = res.status; assert.equal(res.status, 'INSTALLED', `${id}: ${res.reason} ${JSON.stringify(res.hard ?? '')}`);
    const [inst] = instancesOf(item); assert.equal(inst.typedDefinitionId, id); assert.equal(inst.basis, 'SHAKEDOWN_GM_TEST'); assert.equal(inst.testLabel, 'SHAKEDOWN TEST RULING');
    assert.equal(actor.system.credits, 500000 - (r.price ?? 40), id); assert.equal(inst.install.price, r.price ?? 40);
    assert.deepEqual(Object.keys(inst.rulings).sort(), row.rulings.filter((k) => !(k === 'capacity' && r.rulings.find((x) => x.key === k).onlyIfOver !== undefined)).sort(), id);
    assert.ok(Object.values(inst.rulings).every((x) => x.label === 'SHAKEDOWN TEST RULING' && x.by === 'gm1'), id);
    // the recorded instance survives serialization and is what the slot authority counts
    item.flags = JSON.parse(JSON.stringify(item.flags)); const again = reviewOf(id, d);
    if (Number.isInteger(again.slotImpact.used)) assert.equal(again.slotImpact.used, r.slotCost ?? 0, id);
    if (found.parent.eligibility.maxPerHost === 1) assert.ok(again.hard.some((h) => h.code === 'ALREADY_INSTALLED'), id); else assert.ok(again.rulings.some((x) => x.key === 'repeat'), id);
    // status is what the real consumers do with the installed instance
    assert.deepEqual(E.activeEffectOperations(item, null, { data, shakedownMode: true, developmentMode: false }).filter(E.isExecutedOperation).map((o) => o.target), row.executedEffects, id);
    assert.deepEqual(E.activeEffectOperations(item, null, { data, shakedownMode: false, developmentMode: false }), [], `${id}: nothing applies with the mode off`);

    const failed = await remove(d, inst, { check: { mode: 'gm-entered', total: 0 } }); assert.equal(failed.status, 'DEACTIVATED', id); assert.equal(instancesOf(item)[0].state, 'deactivated');
    assert.deepEqual(E.activeEffectOperations(item, null, { data, shakedownMode: true }), [], id);
    const gone = await remove(d, inst, {}, { shakedownMode: false }); row.removal = gone.status; assert.equal(gone.status, 'REMOVED', `${id}: ${gone.reason} ${JSON.stringify(gone.hard ?? '')}`);
    assert.deepEqual(instancesOf(item), [], id); assert.equal(actor.system.credits, 500000 - (r.price ?? 40), `${id}: removal moves no credits`);
  }
  records.push(row);
}
assert.equal(JSON.stringify(data.catalog.getTyped(all[0].id)), before, 'the catalog is untouched');
assert.ok(all.every(({ id }) => data.catalog.getTyped(id).typed.runtimeSelectable !== true), 'nothing was certified');

// the working and partial definitions change the real consumers, and stop when removed
{
  const on = { data, shakedownMode: true, developmentMode: false }; reset(500000);
  const ids = records.filter((x) => x.executedEffects.length);
  for (const { id, domain: d } of ids) {
    reset(500000); const item = itemOf(d); item.system.equipped = true; await install(id, d);
    const seen = [E.effectiveShotCapacity(item, 10, on) !== 10, d === 'weapon' && E.criticalPostMultiplierDice(item, '3d6+2', on).terms.length > 0, d === 'weapon' && E.modificationAttackRerollRules(item, 1, on).length > 0, E.wornArmorStunThresholdBonus(actor, on).value > 0, E.wornArmorDamageTypeReductions(actor, on).length > 0];
    assert.ok(seen.some(Boolean), `${id} is reported as having effects but no consumer changed`);
    if (seen[4]) { // through the damage-reduction resolver, against the type it names
      globalThis.game.settings.get = (_s, k) => k === 'modificationV2ShakedownMode'; const { setVerifiedModificationData } = await import('/systems/foundryvtt-swse/scripts/engine/customization/modification-v2-runtime/modification-data-store.js'); setVerifiedModificationData(data);
      const [{ damageType, amount }] = E.wornArmorDamageTypeReductions(actor, on);
      const against = (type) => DamageReductionResolver.getEventDamageReductionEntries(actor, { physicalDamageTypes: [type] }).map((e) => e.value);
      assert.deepEqual(against(damageType), [amount], id); assert.deepEqual(against(damageType === 'piercing' ? 'slashing' : 'piercing'), [], id);
    }
    await remove(d, instancesOf(item)[0]);
    assert.equal(E.effectiveShotCapacity(item, 10, on), 10); assert.equal(E.wornArmorDamageTypeReductions(actor, on).length, 0);
  }
}

// failure outcomes: failed check, duplicate attempt, failed write, insufficient credits, a player
{
  const id = 'sv-pulse-charger::weapon'; reset(500000); const price = reviewOf(id, 'weapon').price ?? 40;
  assert.equal((await install(id, 'weapon', { check: { mode: 'gm-entered', total: 1 } })).status, 'INSTALL_FAILED_CHECK'); assert.equal(actor.system.credits, 500000); assert.deepEqual(instancesOf(itemOf('weapon')), []);
  assert.equal((await install(id, 'weapon', { attemptId: 'same' })).status, 'INSTALLED'); assert.equal((await install(id, 'weapon', { attemptId: 'same' })).status, 'DUPLICATE'); assert.equal(actor.system.credits, 500000 - price);
  reset(500000); model.dropItem = true; assert.equal((await install(id, 'weapon')).status, 'TRANSACTION_FAILED'); assert.equal(actor.system.credits, 500000); assert.deepEqual(instancesOf(itemOf('weapon')), []);
  reset(1); assert.equal((await install(id, 'weapon')).status, 'TRANSACTION_FAILED'); assert.equal(actor.system.credits, 1);
  reset(500000); assert.equal((await install(id, 'weapon', {}, { isGm: () => false })).reason, 'not-a-gm');
}

// the form asks for exactly the unknowns, leaves them empty and says what is missing
{
  reset(); const r = reviewOf('kotor-crystal-opila::weapon', 'weapon'); const html = D.buildInstallContent(r, { item: itemOf('weapon') });
  for (const k of ['slotCost', 'dc', 'time']) assert.equal(html.includes(`name="ruling.${k}"`), r.rulings.some((x) => x.key === k), k);
  assert.ok(!/name="(ruling\.\w+|priceConfirmed)"[^>]*value="\d/.test(html), 'no unknown is pre-filled');
  assert.match(D.describeOutcome('Pistol', { status: 'REFUSED', reason: 'ruling-required:slotCost', review: r }).text, /enter the upgrade slots used/);
  const form = D.readInstallForm(new Map([['ruling.slotCost', ''], ['priceConfirmed', '']])); assert.ok(Number.isNaN(form.rulings.slotCost) && Number.isNaN(form.rulings.price), 'an empty field is missing, never zero');
}

const count = (k) => records.filter((x) => x.installable && x.status === k).length;
const out = { note: 'Generated by tests/modification-v2-shakedown.test.mjs --write. Offline results; not a certification and not Foundry-tested.', counts: { typedDefinitions: records.length, installable: records.filter((x) => x.installable).length, working: count('working'), partial: count('partial'), notImplemented: count('not-implemented'), installFailures: records.filter((x) => x.installable && x.install !== 'INSTALLED').length, removalFailures: records.filter((x) => x.installable && x.removal !== 'REMOVED').length }, definitions: records };
const text = `${JSON.stringify(out, null, 1)}\n`;
if (process.argv.includes('--write')) fs.writeFileSync(STATUS_FILE, text);
assert.equal(fs.readFileSync(STATUS_FILE, 'utf8'), text, 'status file is current');
console.log(`PASS modification shakedown ${JSON.stringify(out.counts)}`);
