// First level in a new base class: the pick is one starting feat, and a weapon proficiency is the canonical feat with a fixed group.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import { installPackShim, installFetchShim } from './helpers/pack-shim.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals();
installPackShim();
installFetchShim();

const S = '/systems/foundryvtt-swse/scripts/';
const { FeatRegistry } = await import(`${S}registries/feat-registry.js`);
await (FeatRegistry.initialize?.() ?? FeatRegistry.load?.());
const M = await import(`${S}engine/progression/utils/levelup-entitlement-manifest.js`);
const { FeatTalentPlanBuilder } = await import(`${S}apps/progression-framework/shell/mutation/feat-talent-plan-builder.js`);
const { extractActorEntitlements } = await import(`${S}items/weapon-runtime/proficiency-resolver.js`);

const col = (list) => { const a = [...list]; a.contents = a; a.get = (id) => a.find((i) => i.id === id); return a; };
const feat = (name, group) => ({ id: name, type: 'feat', name, system: {}, flags: group ? { 'foundryvtt-swse': { choices: { weaponProficiency: { group } } } } : {} });
const actor = (...items) => ({
  id: 'a', name: 'Tester', type: 'character', flags: {}, getFlag() {}, system: { species: 'Human', level: 1, attributes: {} },
  items: col([{ id: 'c', type: 'class', name: 'Noble', system: { classId: 'noble', level: 1 }, flags: {} }, ...items]),
});
const jedi = { id: 'jedi', name: 'Jedi', system: {} };
const manifest = (a, feats = []) => M.buildLevelUpEntitlementManifest(a, { draftSelections: { class: jedi, feats }, getSelection: () => jedi }, { selectedClass: jedi }).multiclassStartingFeat;
const names = (m) => m.availableOptions.map((o) => o.name).sort();

const base = actor(feat('Weapon Proficiency', 'simple'));
const m = manifest(base);
assert.deepEqual(names(m), ['Force Sensitivity', 'Weapon Proficiency (Lightsabers)']);
assert.deepEqual(names(manifest(actor(feat('Weapon Proficiency', 'simple'), feat('Force Sensitivity')))), ['Weapon Proficiency (Lightsabers)']);
assert.deepEqual(names(manifest(actor(feat('Weapon Proficiency', 'lightsabers'), feat('Weapon Proficiency', 'simple')))), ['Force Sensitivity']);
const all = manifest(actor(feat('Weapon Proficiency', 'lightsabers'), feat('Weapon Proficiency', 'simple'), feat('Force Sensitivity')));
assert.equal(all.waived, true);
assert.equal(all.required, false);

// The pick survives the draft normalizer's {id, name, system} shape and finalizes as exactly that proficiency.
const option = m.availableOptions.find((o) => o.weaponGroup === 'lightsabers');
const picked = { id: option.id, name: option.name, type: 'feat', system: option.system, source: 'multiclass-starting-feat', slotType: 'class' };
const { items } = await FeatTalentPlanBuilder.build({ actor: base, selections: { feats: [picked] }, sessionState: { sessionId: 's', mode: 'levelup' } });
assert.equal(items.length, 1);
assert.equal(items[0].name, 'Weapon Proficiency (Lightsabers)');
assert.deepEqual([...extractActorEntitlements({ items: items, system: {} }).groups], ['lightsabers']);
console.log('PASS multiclass scoped starting feats');
