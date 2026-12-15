// F03 Wave 4: behavior evidence for the grant/proficiency effects, driven by the shipped pack records (no hand-written feat shapes).
//  - Exotic Weapon Proficiency (Core p.84): the real consumer is the weapon-runtime proficiency resolver reading the stored choice
//    (flags.choices.weaponProficiency); the proficiencyGrants carrier on the record is metadata with no consumer and must not double-apply.
//  - Improvised Weapon Mastery (Unknown Regions p.27): carrier-level behavior (what the grant ledger does and does not feed).
//  - Skill Training (Core p.88): the progression pending-entitlement mapping is the delivery path (single slot per feat instance).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registry, resolve } from './helpers/weapon-runtime-fixture.mjs';
import { resolveProficiency, getProfile } from '../scripts/items/weapon-runtime/index.js';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader(); installFoundryShimGlobals();
const { UnlockAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/unlock/unlock-adapter.js');

const pack = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const rec = (n) => pack.find((d) => d.name === n);
// A feat item built from the shipped record, carrying its canonical identity flag and a stored choice, exactly as the choice dialog persists it.
const owned = (name, choice) => { const r = rec(name); return { type: 'feat', name: r.name, system: JSON.parse(JSON.stringify(r.system)), flags: { 'foundryvtt-swse': { ...r.flags['foundryvtt-swse'], choices: choice ? { weaponProficiency: choice } : {} } } }; };
const actorOf = (...items) => ({ system: {}, items });
const prof = (key, a) => { const w = resolve(key); return resolveProficiency(w, getProfile(w), a); };

// ---- Exotic Weapon Proficiency: AUTO via the canonical resolver; scope is exactly the one chosen weapon ----
const ident = 'weapon-bowcaster';
assert.equal(prof('weapon-bowcaster', actorOf()).proficient, false, 'no feat: nonproficient');
assert.equal(prof('weapon-bowcaster', actorOf()).penalty, -5, 'Normal: -5 without proficiency');
const withChoice = actorOf(owned('Exotic Weapon Proficiency', { group: 'exotic', weapon: 'Bowcaster', weaponIdentity: ident }));
const r1 = prof('weapon-bowcaster', withChoice);
assert.equal(r1.proficient, true, 'feat + stored identity choice: proficient with the chosen exotic weapon');
assert.equal(r1.penalty, 0);
assert.equal(r1.route.kind, 'normal-exotic-feat');
assert.equal(prof('weapon-wookiee-ryyk-blade', withChoice).proficient, false, 'feat applies to ONE exotic weapon only');
// name-only (pre-5C) choice stays supported
assert.equal(prof('weapon-bowcaster', actorOf(owned('Exotic Weapon Proficiency', { weapon: 'Bowcaster' }))).proficient, true, 'legacy name-only choice');
// feat without a stored choice grants nothing (selection required; no default weapon assigned)
assert.equal(prof('weapon-bowcaster', actorOf(owned('Exotic Weapon Proficiency'))).proficient, false, 'no choice, no proficiency');
// Repeatable: a second instance for a different weapon adds that weapon without disturbing the first
const two = actorOf(owned('Exotic Weapon Proficiency', { weaponIdentity: ident }), owned('Exotic Weapon Proficiency', { weaponIdentity: 'weapon-wookiee-ryyk-blade' }));
assert.equal(prof('weapon-bowcaster', two).proficient, true); assert.equal(prof('weapon-wookiee-ryyk-blade', two).proficient, true, 'repeatable for a different exotic weapon');
// Carrier: the record is executionModel PASSIVE with no abilityMeta.grants, so UnlockAdapter rejects it and writes no ledger grant (cannot double-apply with the resolver path).
const holder = { name: 'T', items: [], system: {} }; UnlockAdapter.register(holder, owned('Exotic Weapon Proficiency', { weaponIdentity: ident }));
assert.deepEqual([...(holder._unlockGrants?.proficiencies?.weapon ?? [])], [], 'carrier is inert metadata: no ledger entry, hence no duplicate application');

// ---- Improvised Weapon Mastery: record is executionModel PASSIVE, so UnlockAdapter rejects its grants carrier; nothing reads the treat-as-simple override or the +1d6 rider ----
const iwm = actorOf(); const iwmItem = owned('Improvised Weapon Mastery'); UnlockAdapter.register(iwm, iwmItem); iwm.items.push(iwmItem);
assert.equal(iwmItem.system.executionModel, 'PASSIVE');
assert.deepEqual([...(iwm._unlockGrants?.proficiencies?.weapon ?? [])], [], 'GAP: the grants carrier never reaches the ledger (UNLOCK contract requires executionModel UNLOCK; pack is read-only)');
assert.equal(prof('weapon-stun-baton', iwm).proficient, false, 'owning the feat changes no canonical weapon-group proficiency (treat-as-simple is not executed)');

// ---- Skill Training: progression maps the feat to exactly one skill_training_slot entitlement ----
const featStep = fs.readFileSync('scripts/apps/progression-framework/steps/feat-step.js', 'utf8');
assert.ok(/name === 'skill training' \|\| slug === 'skill-training'\) return 'skill_training_slot'/.test(featStep), 'feat-step maps Skill Training to a skill_training_slot entitlement');
const st = rec('Skill Training').system;
assert.equal(st.choiceMeta.repeatable, true, 'record marks Skill Training repeatable (Core p.88 canonical shape: repeatable for a different class skill)');
console.log('feat-f03-w4-grants-behavior OK');
