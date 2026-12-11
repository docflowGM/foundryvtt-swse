// A3 preparation (Amendment Proposal 01): the canonical Armor Proficiency carrier is abilityMeta.grants, read by UnlockAdapter into
// _unlockGrants.proficiencies.armor and consumed by collectActorArmorProficiencies. Proven here WITHOUT the feat-name fallback
// (the items are renamed), per category, for duplicate grants, and for parity with the legacy abilityMeta.proficiencyGrants carrier.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader(); installFoundryShimGlobals();
const { UnlockAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/unlock/unlock-adapter.js');
const { collectActorArmorProficiencies, actorHasArmorProficiencyForType } = await import('/systems/foundryvtt-swse/scripts/items/armor-data-resolver.js');
const pack = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const rec = (n) => pack.find((d) => d.name === n);
// A feat item whose NAME carries no "armor proficiency" text, so only the grant ledger can supply the proficiency.
const renamed = (n, mut) => { const r = JSON.parse(JSON.stringify(rec(n))); if (mut) mut(r.system.abilityMeta); return { type: 'feat', name: 'Opaque Training', system: r.system, flags: {} }; };
const actorWith = (...items) => { const a = { name: 'T', items, system: {}, _unlockGrants: undefined }; for (const i of items) UnlockAdapter.register(a, i); return a; };
const profs = (a) => collectActorArmorProficiencies(a).sort();

const EXPECT = { 'Armor Proficiency (Light)': ['light'], 'Armor Proficiency (Medium)': ['light', 'medium'], 'Armor Proficiency (Heavy)': ['heavy', 'light', 'medium'] };
for (const [n, want] of Object.entries(EXPECT)) {
  assert.deepEqual(profs(actorWith(renamed(n))), want, `${n}: grants alone (no name fallback) yields ${want}`);
}
assert.equal(actorHasArmorProficiencyForType(actorWith(renamed('Armor Proficiency (Light)')), 'heavy'), false, 'Light grant does not cover heavy armor');
assert.equal(actorHasArmorProficiencyForType(actorWith(renamed('Armor Proficiency (Medium)')), 'light'), true, 'Medium grant covers light armor');
assert.equal(actorHasArmorProficiencyForType(actorWith(renamed('Armor Proficiency (Heavy)')), 'medium'), true, 'Heavy grant covers medium armor');

// Duplicate detection: when grants exists, proficiencyGrants is ignored by the adapter, so two carriers never produce two grants.
const both = renamed('Armor Proficiency (Medium)');
assert.ok(both.system.abilityMeta.grants.length === 1 && both.system.abilityMeta.proficiencyGrants.length === 1, 'record carries both carriers today');
const norm = UnlockAdapter._normalizeUnlockAbility(both);
assert.equal(norm, both, 'adapter keeps the record as is when grants is present (the legacy carrier is not added on top)');
const a2 = actorWith(both);
assert.deepEqual([...a2._unlockGrants.proficiencies.armor].sort(), ['light', 'medium'], 'one grant ledger entry set, no duplicates');

// Parity: with grants removed, the legacy carrier normalizes to the same category the canonical grant names (retirement-safety evidence).
for (const [n, cat] of [['Armor Proficiency (Light)', 'light'], ['Armor Proficiency (Medium)', 'medium'], ['Armor Proficiency (Heavy)', 'heavy']]) {
  const legacyOnly = renamed(n, (am) => { delete am.grants; });
  const got = profs(actorWith(legacyOnly));
  assert.ok(got.includes(cat), `${n}: legacy carrier alone still yields ${cat}`);
}
// Retirement blocker: the only feat carrying proficiencyGrants WITHOUT grants is Exotic Weapon Proficiency.
const legacyOnly = pack.filter((d) => d.system?.abilityMeta?.proficiencyGrants?.length && !d.system.abilityMeta.grants?.length).map((d) => d.name);
assert.deepEqual(legacyOnly, ['Exotic Weapon Proficiency'], 'retiring proficiencyGrants first needs Exotic Weapon Proficiency migrated');
console.log('armor-proficiency-grants-carrier OK');
