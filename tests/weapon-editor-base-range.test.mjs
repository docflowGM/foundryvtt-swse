// Weapon editor: the base range is the weapon's own profile (the one its attacks use), saved through the real form handler.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

globalThis.window ??= globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
registerFoundryPathLoader(); installFoundryShimGlobals();
class App { static DEFAULT_OPTIONS = {}; constructor(o = {}) { this.document = o.document; } get item() { return this.document; } get isEditable() { return true; } async close() { this.closed = true; } async render() {} }
foundry.applications ??= {};
foundry.applications.api = { ...(foundry.applications.api ?? {}), HandlebarsApplicationMixin: (B) => class extends B {}, ApplicationV2: App, DocumentSheetV2: App };
foundry.applications.sheets = { ItemSheetV2: App, ActorSheetV2: App };
globalThis.ui = { notifications: { info() {}, warn(m) { if (!/validation warning/.test(m)) throw new Error(`unexpected warning: ${m}`); }, error(m) { throw new Error(m); } } };
globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(String(u).replace('systems/foundryvtt-swse/', ''), 'utf8')) });

const { SWSEItemSheet } = await import('/systems/foundryvtt-swse/scripts/items/swse-item-sheet.js');
const R = await import('/systems/foundryvtt-swse/scripts/items/weapon-range-profile-resolver.js');
const { resolveWeaponData } = await import('/systems/foundryvtt-swse/scripts/items/weapon-data-resolver.js');
const { buildEntityDialogContext } = await import('/systems/foundryvtt-swse/scripts/dialogs/entity-dialog/context-builder.js');
const rt = await import('/systems/foundryvtt-swse/scripts/items/weapon-runtime/index.js');
const { registry } = await import('./helpers/weapon-runtime-fixture.mjs');
rt.setSharedWeaponAuthorityRegistry(registry);
const clone = (v) => JSON.parse(JSON.stringify(v));

const records = new Map();
for (const f of fs.readdirSync('packs').filter((n) => /^weapons.*\.db$/.test(n))) for (const l of fs.readFileSync(`packs/${f}`, 'utf8').split('\n')) if (l.trim()) { const d = JSON.parse(l); if (d.type === 'weapon') records.set(d._id, d); }
const byName = (re) => { const d = [...records.values()].find((x) => re.test(x.name)); assert.ok(d, `pack record ${re}`); return clone(d); };

const doc = (data) => {
  const item = { ...clone(data), id: data._id, isEmbedded: false, actor: null, effects: [] };
  item.toObject = () => clone({ name: item.name, type: item.type, system: item.system, flags: item.flags });
  item.update = async (u) => { const x = foundry.utils.expandObject(clone(u)); item.system = foundry.utils.mergeObject(item.system, x.system ?? {}, { inplace: false }); item.flags = foundry.utils.mergeObject(item.flags ?? {}, x.flags ?? {}, { inplace: false }); if (x.name) item.name = x.name; return item; };
  return item;
};
/** Open the editor on the item, change fields, submit through the registered form handler. Disabled inputs are not submitted, as in a browser. */
async function edit(item, changes = {}, { custom = null } = {}) {
  const info = await R.describeWeaponRange(item, item.system);
  const w = resolveWeaponData(item);
  const checked = custom ?? info.custom;
  const object = { name: item.name, 'system.meleeOrRanged': w.branch, 'system.subcategory': w.category, 'system.damage': w.damage, 'system.attackAttribute': w.attackAttribute };
  if (w.isRanged) { if (checked) { object.rangeCustom = 'on'; for (const row of R.rangeInputRows({ ...info, custom: info.custom }, item.system)) for (const f of row.fields) object[f.name] = f.value; } }
  Object.assign(object, changes);
  const form = { querySelectorAll: () => [], querySelector: (q) => (q.includes('rangeCustom') ? (w.isRanged ? { checked } : null) : null) };
  const sheet = new SWSEItemSheet({ document: item });
  await SWSEItemSheet.DEFAULT_OPTIONS.form.handler.call(sheet, { preventDefault() {} }, form, { object });
  assert.equal(sheet.closed, true, 'the save completed');
  return item;
}
const table = (ranges) => ['pb', 'short', 'medium', 'long'].map((k) => [ranges[k].min, ranges[k].max, ranges[k].attackMod]);
const PISTOL = [[0, 20, 0], [21, 40, -2], [41, 60, -5], [61, 80, -10]]; const RIFLE = [[0, 30, 0], [31, 60, -2], [61, 150, -5], [151, 300, -10]];
const ZERO = { pb: { min: 0, max: 0, attackMod: 0 }, short: { min: 0, max: 0, attackMod: 0 }, medium: { min: 0, max: 0, attackMod: 0 }, long: { min: 0, max: 0, attackMod: 0 } };
const homemade = (over = {}) => doc({ _id: 'home', name: 'Table Pistol', type: 'weapon', flags: {}, system: { meleeOrRanged: 'ranged', weaponCategory: 'ranged', subcategory: 'pistol', category: 'pistol', proficiency: 'pistols', rangeProfile: 'pistols', damage: '3d6', attackAttribute: 'dex', ...over } });

// the DH-23 opens as Ranged / Pistols with its bands filled in, whether its stored bands are absent, null or all zero
for (const ranges of [undefined, { short: null, medium: null, long: null }, ZERO]) {
  const item = doc(byName(/DH-23 Outback/)); if (ranges) item.system.ranges = clone(ranges);
  const w = resolveWeaponData(item); assert.deepEqual([w.branchLabel, w.categoryLabel], ['Ranged', 'Pistols']);
  const info = await R.describeWeaponRange(item);
  assert.deepEqual([info.source, info.profileName, info.custom], ['published', 'Pistols', false]);
  assert.deepEqual(table(info.standard.ranges), PISTOL);
  // the reported defect: saving wrote zeros over the profile
  await edit(item, { 'system.damage': '3d6+1' });
  assert.deepEqual(table(item.system.ranges), PISTOL, 'a save keeps the standard bands');
  assert.deepEqual([item.system.weaponCategory, item.system.subcategory, item.system.damage], ['ranged', 'pistol', '3d6+1'], 'classification fields keep their contract');
  await edit(item); assert.deepEqual(table(item.system.ranges), PISTOL, 'reopen and save again');
}
// zeros arriving from an old open form are not a customization
{ const item = homemade(); await edit(item, Object.fromEntries(R.rangeInputRows(null).flatMap((r) => r.fields.map((f) => [f.name, 0])))); assert.deepEqual(table(item.system.ranges), PISTOL); }

// category change: the family wins over the stored profile name; both ways
{
  const item = homemade(); await edit(item); assert.deepEqual(table(item.system.ranges), PISTOL);
  await edit(item, { 'system.subcategory': 'rifle' });
  assert.deepEqual(table(item.system.ranges), RIFLE); assert.deepEqual([item.system.rangeProfile, item.system.proficiency, item.system.weaponCategory], ['rifles', 'rifles', 'ranged']);
  await edit(item, { 'system.meleeOrRanged': 'melee', 'system.subcategory': 'simple' });
  assert.equal(resolveWeaponData(item).branch, 'melee'); assert.equal((await R.describeWeaponRange(item)).source, 'melee');
}
// a published weapon keeps the range its attacks use when its category is changed
{ const item = doc(byName(/DH-23 Outback/)); await edit(item, { 'system.subcategory': 'rifle' }); assert.equal(item.system.subcategory, 'rifle'); assert.deepEqual(table(item.system.ranges), PISTOL); assert.match(R.rangeSummaryHtml(await R.describeWeaponRange(item), { categoryChanged: true }), /range stays its own/); }

// customization: kept across saves and reopen, never written to the standard profile, removable
{
  const item = homemade(); await edit(item, { 'system.ranges.long.max': 100 }, { custom: true });
  let info = await R.describeWeaponRange(item);
  assert.equal(info.custom, true); assert.equal(item.system.ranges.long.max, 100); assert.equal(item.system.rangeProfileName, 'Custom'); assert.equal(info.standard.ranges.long.max, 80);
  await edit(item, { 'system.damage': '3d8' }); assert.equal(item.system.ranges.long.max, 100, 'an unrelated save keeps it');
  assert.match(R.rangeSummaryHtml(info), /Custom/);
  await edit(item, {}, { custom: false }); info = await R.describeWeaponRange(item);
  assert.deepEqual(table(item.system.ranges), PISTOL); assert.equal(info.custom, false); assert.equal(item.system.rangeProfileName, 'Pistols');
}
// no table is assumed for an exotic ranged weapon the books do not define
{ const item = homemade({ subcategory: 'exotic', category: 'exotic', proficiency: 'exotic', rangeProfile: '' }); const info = await R.describeWeaponRange(item); assert.equal(info.standard, null); assert.match(info.warning, /No standard range profile/); }

// every published weapon: the editor's rows are the attack runtime's bands and penalties, every form is listed, and a save reclassifies nothing
let forms = 0; let pending = 0;
for (const rec of records.values()) {
  const item = doc(rec); const info = await R.describeWeaponRange(item); const built = rt.buildAttackForms(item, {});
  if (info.source === 'published') assert.equal(info.forms.length, built.forms.length, rec.name);
  for (const [i, f] of info.forms.entries()) {
    const range = rt.resolveAttackWeaponRuntime(item, rt.attackFormSelection(built.forms[i])).range;
    if (range.status !== 'banded') { assert.equal(f.rows.length, 0, rec.name); pending += 1; continue; }
    forms += 1; assert.equal(f.rows.length, range.allowedBands.length, `${rec.name}: only the bands it can use`);
    for (const r of f.rows) { const k = r.key === 'pb' ? 'pointBlank' : r.key; assert.equal(r.min, range.bandSquares[k][0]); assert.equal(r.mod, k === 'short' ? range.shortPenaltyOverride ?? range.basePenalties[k] : range.basePenalties[k], rec.name); }
  }
  const before = resolveWeaponData(item); assert.ok(before.categoryOptions.some((o) => o.value === before.category), `${rec.name}: its category is offered`);
  if (rec.system.subcategory) assert.equal(before.category, rec.system.subcategory, rec.name);
  const identity = JSON.stringify(item.flags['foundryvtt-swse'].canonicalWeapon);
  await edit(item); assert.equal(resolveWeaponData(item).category, before.category, `${rec.name} keeps its category`); assert.equal(resolveWeaponData(item).branch, before.branch, rec.name);
  assert.equal(JSON.stringify(item.flags['foundryvtt-swse'].canonicalWeapon), identity);
}
assert.ok(forms > 100 && pending > 0);
// thrown and grenade weapons use the thrown table, not the simple-weapon one stored on the record
assert.deepEqual(table((await R.describeWeaponRange(doc(byName(/^Thermal Detonator$/)))).standard.ranges), [[0, 6, 0], [7, 8, -2], [9, 10, -5], [11, 12, -10]]);

// base range never contains the wielder: an owner with a range-granting talent leaves the weapon's own profile alone
{
  const item = doc(byName(/^Discblade$/)); const alone = JSON.stringify((await R.describeWeaponRange(item)).forms);
  item.actor = { items: [{ type: 'talent', name: 'Distant Discblade Throw', system: {}, flags: {} }], system: {}, flags: {} };
  assert.equal(JSON.stringify((await R.describeWeaponRange(item)).forms), alone);
}

// installed modifications are listed, change no base field, and a modified value is shown only when play uses it
{
  const { setVerifiedModificationData } = await import('/systems/foundryvtt-swse/scripts/engine/customization/modification-v2-runtime/modification-data-store.js');
  const typed = { effects: { operations: [{ target: 'weapon.reload.shotsPerPowerPack', operation: 'multiply', value: 2 }] }, runtimeSelectable: true };
  const parent = { name: 'Improved Energy Cell', provenance: { mechanicalCertification: 'EFFECTS_CERTIFIED' }, display: { summary: 'Doubles shots.' } };
  setVerifiedModificationData?.({ ok: true, catalog: { getTyped: (id) => (id === 'cell::weapon' ? { typed, parent, domain: 'weapon' } : null) } });
  const item = homemade({ ammunition: { type: 'pack', current: 10, max: 50 } });
  item.flags = { 'foundryvtt-swse': { customization: { installedUpgrades: [{ instanceId: 'a', typedDefinitionId: 'cell::weapon', state: 'installed' }] }, techSpecialist: { traits: [{ name: 'Superior Range', benefit: "The weapon's ranges all increase by 50%.", update: { kind: 'rangeMultiplier', amount: 1.5 } }] }, rangeMultiplier: 1.5 } };
  const base = JSON.stringify(item.system);
  const view = () => buildEntityDialogContext({ item, system: item.system }).weapon.installed;
  assert.deepEqual(view().changes, [{ label: 'Shots', base: 50, modified: 100, sources: ['Improved Energy Cell'] }]);
  assert.deepEqual(view().entries.map((e) => [e.name, e.status]), [['Improved Energy Cell', 'Applied in play'], ['Superior Range', 'Not applied automatically']]);
  item.actor = { name: 'New owner', items: [], system: {} }; assert.equal(view().changes[0].modified, 100, 'it follows the weapon to another owner');
  item.actor = null; item.flags['foundryvtt-swse'].customization.installedUpgrades[0].state = 'deactivated'; assert.deepEqual(view().changes, []); assert.equal(view().entries[0].status, 'Inactive');
  item.flags['foundryvtt-swse'].customization.installedUpgrades = []; assert.equal(view().entries.length, 1); assert.equal(JSON.stringify(item.system), base, 'the base statistics never moved');
}

// player-facing text
const body = fs.readFileSync('templates/dialogs/entity/parts/body-weapon.hbs', 'utf8'); const header = fs.readFileSync('templates/dialogs/entity/parts/header.hbs', 'utf8');
for (const gone of ['hydrat', 'schema path', 'Profile Slug', 'Profile Name', '<code>', 'Weapon records use']) assert.ok(!body.includes(gone), gone);
for (const label of ['Item Type', 'Weapon Type', 'Weapon Category']) assert.ok(header.includes(`<label>${label}</label>`), label);
assert.ok(!header.includes('name="system.weaponCategory"'));
for (const name of ['attackAttribute', 'attackBonus', 'damage', 'damageType', 'damageBonus', 'criticalRange', 'criticalMultiplier', 'size', 'restriction', 'weight', 'cost', 'value', 'upgradeSlots', 'gearTemplate', 'gearTemplateSecondary', 'integrated', 'ammunition.type', 'ammunition.current', 'ammunition.max', 'autofire', 'specialEffects', 'properties']) assert.ok(body.includes(`name="system.${name}"`), `${name} is still editable`);
console.log(`PASS weapon editor base range (${records.size} published weapons, ${forms} banded forms)`);
