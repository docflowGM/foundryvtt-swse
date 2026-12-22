// PERMANENT CONTRACT (owner invariant, 2026-12-22): class starting feats are free, a class's published list is never ownership,
// and conditional starting feats need their prerequisites. Full package: first class, or a new base class under BOTH enhanced settings.
import assert from 'node:assert/strict';
import { installOfflineEnvironment } from '../tools/playtest-bot/offline/offline-env.mjs';

await installOfflineEnvironment({ quiet: true });
const { ClassesRegistry } = await import('/systems/foundryvtt-swse/scripts/engine/registries/classes-registry.js').catch(() => import('/systems/foundryvtt-swse/scripts/registries/classes-registry.js'));
await ClassesRegistry.initialize();
const { FeatRegistry } = await import('/systems/foundryvtt-swse/scripts/registries/feat-registry.js');
await (FeatRegistry.initialize?.() ?? FeatRegistry.load?.());
const S = '/systems/foundryvtt-swse/scripts/';
const { ProgressionRules } = await import(`${S}engine/progression/ProgressionRules.js`);
const { buildClassGrantLedger } = await import(`${S}engine/progression/utils/class-grant-ledger-builder.js`);
const { ProgressionFinalizer: F } = await import(`${S}apps/progression-framework/shell/progression-finalizer.js`);
const { FeatChoiceResolver: R } = await import(`${S}engine/progression/feats/feat-choice-resolver.js`);
const { PrerequisiteChecker: P } = await import(`${S}data/prerequisite-checker.js`);

let house = { enhanced: false, full: false };
ProgressionRules.isMulticlassEnhancedEnabled = () => house.enhanced;
ProgressionRules.multiclassExtraStartingFeatsEnabled = () => house.full;

const col = (list) => { const a = [...list]; a.contents = a; a.get = (id) => a.find((i) => i.id === id); a.some = Array.prototype.some.bind(a); return a; };
const klass = (name, level = 1) => ({ id: name, type: 'class', name, system: { classId: name.toLowerCase(), level }, flags: {} });
const actor = ({ items = [], int = 10, con = 10, endurance = false } = {}) => ({
  id: 'a', name: 'T', type: 'character', flags: {}, getFlag() {}, items: col(items),
  system: { level: items.length, species: 'Human', attributes: { int: { base: int, value: int, total: int }, con: { base: con, value: con, total: con } },
    skills: { endurance: { trained: endurance } } },
});
const granted = (a, cls, pending = {}) => {
  const l = buildClassGrantLedger(a, { name: cls }, pending);
  return [...l.grantedFeats, ...l.grantedProficiencies].map((g) => g.name).sort();
};

// First class: the whole package, with conditions.
const FULL = { Jedi: 3, Noble: 2, Scoundrel: 3, Scout: 3, Soldier: 5 };
for (const [cls, n] of Object.entries(FULL)) assert.equal(granted(actor(), cls).length, n, `${cls} initial grants ${granted(actor(), cls)}`);
assert.ok(!granted(actor({ int: 12 }), 'Noble').includes('Linguist'));
assert.ok(granted(actor({ int: 13 }), 'Noble').includes('Linguist'));
assert.ok(!granted(actor({ con: 12, endurance: true }), 'Scout').includes('Shake It Off'));
assert.ok(!granted(actor({ con: 13 }), 'Scout').includes('Shake It Off'));
assert.ok(granted(actor({ con: 13, endurance: true }), 'Scout').includes('Shake It Off'));
assert.ok(granted(actor({ con: 13 }), 'Scout', { selectedSkills: [{ key: 'endurance' }] }).includes('Shake It Off'), 'training chosen at creation counts');

// Later levels and RAW multiclass grant nothing by themselves; each house-rule switch alone changes nothing.
const soldier = () => actor({ items: [klass('Soldier')] });
assert.deepEqual(granted(soldier(), 'Soldier'), [], 'returning class');
for (const [enhanced, full] of [[false, false], [true, false], [false, true]]) {
  house = { enhanced, full };
  assert.deepEqual(granted(soldier(), 'Jedi'), [], `RAW multiclass (${enhanced},${full})`);
}
house = { enhanced: true, full: true };
assert.equal(granted(soldier(), 'Jedi').length, 3);
house = { enhanced: false, full: false };

// Class levels are never ownership: a multiclass Jedi who picked neither has neither.
const phantom = actor({ items: [klass('Soldier'), klass('Jedi')] });
assert.equal(F._hasForceSensitivityGrant(phantom, { class: { name: 'Jedi' } }), false);
for (const name of ['Force Sensitivity', 'Weapon Proficiency (Lightsabers)', 'Armor Proficiency (Medium)']) {
  assert.equal(P._actorHasNamedItem(phantom, {}, 'feat', name), false, name);
  assert.equal(P._actorHasNamedItem(phantom, { selectedClass: { name: 'Jedi' } }, 'feat', name), false, `${name} with the class pending`);
}
assert.deepEqual(R.getWeaponProficiencyChoices(phantom, {}, {}).map((e) => e.value ?? e.id), []);
// The real feat item is the evidence.
const owner = actor({ items: [klass('Soldier'), { id: 'f', type: 'feat', name: 'Weapon Proficiency (Lightsabers)', system: {}, flags: {} }] });
assert.equal(R.getWeaponProficiencyChoices(owner, {}, {}).length, 1);

// The finalizer materializes exactly that package, and each weapon grant carries the group combat reads.
const { extractActorEntitlements } = await import(`${S}items/weapon-runtime/proficiency-resolver.js`);
const compile = async (a, cls) => (await F._compileClassAutoGrantItems(a, { class: { name: cls }, feats: [] }, { mode: 'chargen', sessionId: 's' })).items;
const items = await compile(actor(), 'Soldier');
assert.equal(items.length, 5, items.map((i) => i.name).join());
assert.deepEqual([...extractActorEntitlements({ items, system: {} }).groups].sort(), ['pistols', 'rifles', 'simple']);
assert.deepEqual([...extractActorEntitlements({ items: await compile(actor(), 'Jedi'), system: {} }).groups].sort(), ['lightsabers', 'simple']);
// RAW multiclass: the offer applies conditions, and it is its own entitlement beside the general feat.
const M = await import(`${S}engine/progression/utils/levelup-entitlement-manifest.js`);
const offer = (a, cls) => M.buildLevelUpEntitlementManifest(a, { draftSelections: { class: { name: cls, id: cls.toLowerCase() }, feats: [] }, getSelection: () => ({ name: cls }) }, { selectedClass: { name: cls, id: cls.toLowerCase() } });
const two = (extra) => actor({ items: [klass('Soldier', 2)], ...extra });
const offered = (a, cls) => offer(a, cls).multiclassStartingFeat.availableOptions.map((o) => o.name);
assert.ok(!offered(two({ int: 12 }), 'Noble').includes('Linguist'));
assert.ok(offered(two({ int: 13 }), 'Noble').includes('Linguist'));
assert.ok(!offered(two({ con: 13 }), 'Scout').includes('Shake It Off'));
assert.ok(offered(two({ con: 13, endurance: true }), 'Scout').includes('Shake It Off'));
const atThree = offer(two({}), 'Jedi');
assert.equal(atThree.multiclassStartingFeat.required, true);
assert.equal(atThree.generalFeat.required ?? atThree.generalFeat.count > 0, true, 'level 3 still owes its general feat');

// Every foundation class in every way of gaining a level, as the finalizer materializes it. RAW offers one pick and grants nothing itself;
// a prestige class has no starting package.
const conditions = { int: 13, con: 13, endurance: true };
const eligible = { Jedi: 3, Noble: 3, Scoundrel: 3, Scout: 4, Soldier: 5 };
const grantsFor = async (a, cls, mode) => (await F._compileClassAutoGrantItems(a, { class: { name: cls, id: cls.toLowerCase() }, feats: [] },
  { mode, sessionId: 's', progressionSession: { draftSelections: { class: { name: cls, id: cls.toLowerCase() }, feats: [] }, getSelection: () => ({ name: cls }) } })).items;
for (const cls of Object.keys(eligible)) {
  const other = cls === 'Soldier' ? 'Noble' : 'Soldier';
  house = { enhanced: false, full: false };
  assert.equal((await grantsFor(actor(conditions), cls, 'chargen')).length, eligible[cls], `${cls} first class`);
  assert.equal((await grantsFor(actor({ ...conditions, items: [klass(other)] }), cls, 'levelup')).length, 0, `${cls} RAW multiclass`);
  assert.equal((await grantsFor(actor({ ...conditions, items: [klass(cls)] }), cls, 'levelup')).length, 0, `${cls} returning`);
  house = { enhanced: true, full: true };
  const full = await grantsFor(actor({ ...conditions, items: [klass(other)] }), cls, 'levelup');
  assert.equal(full.length, eligible[cls], `${cls} multiclass, full package: ${full.map((i) => i.name)}`);
  assert.ok(full.every((i) => i.flags['foundryvtt-swse'].progression.selectionKey === 'class-auto-grants'), 'never a feat-slot pick');
  assert.equal((await grantsFor(actor({ ...conditions, items: [klass(cls)] }), cls, 'levelup')).length, 0, `${cls} returning under the house rule`);
}
for (const cls of ['Jedi Knight', 'Elite Trooper']) assert.equal((await grantsFor(actor({ ...conditions, items: [klass('Soldier', 7)] }), cls, 'levelup')).length, 0, `${cls} prestige entry`);
house = { enhanced: false, full: false };

// Certification: exactly the awarded grants, no more and no fewer, and only this transaction's.
const { auditClassStartingGrants: audit } = await import(`${S}engine/progression/utils/levelup-finalization-audit.js`);
const jedi = await grantsFor(actor(), 'Jedi', 'chargen');
assert.equal(audit({ items: jedi }, jedi, 's').ok, true);
assert.match(audit({ items: jedi.slice(1) }, jedi, 's').errors.join(), /not materialized/);
assert.match(audit({ items: jedi }, jedi.slice(1), 's').errors.join(), /without being awarded/);
assert.match(audit({ items: [...jedi, jedi[0]] }, jedi, 's').errors.join(), /without being awarded/, 'a duplicate');
assert.equal(audit({ items: jedi }, [], 'another-session').vacuous, true, 'grants from an earlier level are not this transaction');
process.stdout.write('PASS class starting feat invariant\n');
