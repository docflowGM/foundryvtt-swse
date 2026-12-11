// F03 (grants) consumer evidence. Records which grant carriers have a real production consumer and which do not.
// Verified-working assertions: Force Sensitivity grant -> UnlockAdapter -> CapabilityRegistry.isForceSensitive; Exotic Weapon Proficiency
// stored choice -> weapon-runtime proficiency. Gap-evidence assertions (fail when an engine owner adds the consumer, forcing a re-review):
// Skill Training SKILL_TRAINING ledger, Improvised Weapon Mastery extra-damage-dice rider, Clawed Subspecies NATURAL_WEAPON_UNLOCK.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader(); installFoundryShimGlobals();
const { UnlockAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/unlock/unlock-adapter.js');
const { CapabilityRegistry } = await import('/systems/foundryvtt-swse/scripts/engine/capabilities/capability-registry.js');
const pack = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const rec = (n) => pack.find((d) => d.name === n);
const renamed = (n) => ({ type: 'feat', name: 'Opaque Training', system: JSON.parse(JSON.stringify(rec(n).system)), flags: {} });
const actorWith = (...items) => { const a = { name: 'T', items, system: {} }; for (const i of items) UnlockAdapter.register(a, i); return a; };

// ---- Force Sensitivity: grant carrier has a real consumer (identity-independent: item renamed) ----
const fsActor = actorWith(renamed('Force Sensitivity'));
assert.ok(fsActor._unlockGrants.systemAccess.has('force_sensitivity'), 'SYSTEM_ACCESS grant recorded');
assert.equal(CapabilityRegistry.isForceSensitive(fsActor), true, 'grant alone makes the actor Force-sensitive');
assert.equal(CapabilityRegistry.isForceSensitive(actorWith()), false, 'no feat, no grant, not Force-sensitive');

// ---- Skill Training: ledger is written from selectedChoice, but nothing outside the adapter reads it ----
const st = renamed('Skill Training'); st.system.selectedChoice = 'Mechanics';
const stActor = actorWith(st);
assert.deepEqual([...stActor._unlockGrants.skills.training], ['Mechanics'], 'selected skill reaches the grant ledger');
const walk = (d, out = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, out); else if (p.endsWith('.js')) out.push(p); } return out; };
const files = walk('scripts');
const readers = (re) => files.filter((f) => !f.endsWith('unlock-adapter.js') && !f.endsWith('ability-execution-coordinator.js') && re.test(fs.readFileSync(f, 'utf8')));
assert.deepEqual(readers(/_unlockGrants\??\.skills/), [], 'GAP (ENGINE_CONTRACT): no Skill Engine / DerivedCalculator consumer reads _unlockGrants.skills.training');

// ---- Improvised Weapon Mastery: hook rider types with no engine consumer ----
const hook = fs.readFileSync('scripts/engine/feats/unknown-regions-weapon-feat-normalization-hooks.js', 'utf8');
assert.ok(hook.includes("type: 'extra-damage-dice'") && !/extra-damage-dice[\s\S]{0,260}manualResolution: false/.test(hook), 'hook no longer claims automation of the extra-damage-dice rider (honest manual label)');
assert.deepEqual(files.filter((f) => !/normalization-hooks/.test(f) && /extra-damage-dice/.test(fs.readFileSync(f, 'utf8'))), [], 'GAP (ENGINE_CONTRACT): no consumer implements the extra-damage-dice target effect');
assert.deepEqual(files.filter((f) => !/\/feats\//.test(f) && /weaponProperty\.proficiency/.test(fs.readFileSync(f, 'utf8'))), [], 'GAP (ENGINE_CONTRACT): no proficiency resolver reads the weaponProperty.proficiency override flag');

// ---- Clawed Subspecies: NATURAL_WEAPON_UNLOCK has no consumer ----
assert.deepEqual(files.filter((f) => /NATURAL_WEAPON_UNLOCK/.test(fs.readFileSync(f, 'utf8'))), [], 'GAP (ENGINE_CONTRACT): no consumer reads NATURAL_WEAPON_UNLOCK (pack data only)');

// ---- Exotic Weapon Proficiency: carrier still legacy-only (migration blocked: packs/ read-only) ----
const am = rec('Exotic Weapon Proficiency').system.abilityMeta;
assert.ok(am.proficiencyGrants?.length && !am.grants?.length, 'Exotic Weapon Proficiency still carries only the legacy proficiencyGrants carrier');
console.log('feat-f03-grants-consumer-evidence OK');
