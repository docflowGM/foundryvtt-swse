// F14 (equipment / weapon-property feats: Riflemaster, Disabler, Pistoleer, Long Haft Strike) review, 2026-12-11.
//  1. Riflemaster (Galaxy at War p.25, "with which you are proficient"): the middleware now honors a DECLARED non-proficient attack context
//     (same convention Disabler's middleware already uses). Undeclared context is unchanged (treated as proficient).
//  2. Gap evidence (fails when an engine owner adds the consumer, forcing a re-review): braceAutofireAllowed and effectiveWeaponSize have no
//     reader outside the feat middleware / dual-wield resolver; Accurate has no central executor; Long Haft Strike's declaration is unread.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const P = await import('./helpers/feat-v2-probes.mjs');
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };

const { registerRiflemasterRuntimePatches } = await import('/systems/foundryvtt-swse/scripts/engine/feats/riflemaster-runtime-patches.js');
registerRiflemasterRuntimePatches();
const actor = (feats) => { const a = P.makeActor({ feats }); a.system.level = 6; a.system.heroicLevel = 6; return a; };
const atk = (a, w, c = {}) => Number(P.math.resolveAttackBonus(a, w, null, c)?.total ?? NaN);
const BR = { ...P.ranged({ proficiency: 'rifles', damage: '3d8' }), name: 'Blaster Rifle' };
const rm = actor([P.packFeat('Riflemaster')]);
// The pack carries the Riflemaster rules; the middleware applies Accurate's short-range effect for the Blaster Rifle branch.
const none = actor([]);
const s = { rangeBand: 'short' };
const withFeat = atk(rm, BR, s); const without = atk(none, BR, s);
// the Riflemaster benefits now require proficiency with the weapon used; with none established there is no benefit, a declared proficiency restores the +2
assert.equal(withFeat - without, 0, 'Riflemaster: proficiency with the weapon is not established, so no benefit (main Riflemaster proficiency gate)');
// The positive case (proficiency established through the weapon-runtime authority) is covered by tests/feat-f08-riflemaster-proficiency.test.mjs;
// here only the no-benefit paths remain pinned.
assert.equal(atk(rm, BR, { ...s, weaponProficient: false }) - without, 0, 'declared NON-proficient: the Riflemaster middleware grants nothing');
assert.equal(atk(rm, BR, { ...s, workflowContext: { weaponProficient: false } }) - without, 0, 'workflowContext declaration is honored too');
assert.equal(atk(rm, BR, { ...s, isWeaponProficient: 'false' }) - without, 0, 'string false is a denial');

// ---- gap evidence ----
const walk = (d, out = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, out); else if (p.endsWith('.js')) out.push(p); } return out; };
const files = walk('scripts').map((f) => [f, fs.readFileSync(f, 'utf8')]);
const readers = (re) => files.filter(([f, t]) => re.test(t) && !/\/engine\/feats?\/|\/data\/|suggestion|progression/.test(f)).map(([f]) => f);
assert.deepEqual(readers(/braceAutofireAllowed/), ['scripts/engine/combat/combat-option-resolver.js'], 'GAP (ECG-019 B): braceAutofireAllowed is only WRITTEN (combat-option-resolver BRACE_AUTOFIRE_ALLOWED case); no reader executes the Riflemaster Blaster Carbine branch');
assert.ok(!/braceAutofireAllowed[^;\n]*(if|\?|&&)|(if|&&)\s*\(?[^;\n]*braceAutofireAllowed/.test(fs.readFileSync('scripts/engine/combat/combat-option-resolver.js', 'utf8').replace(/result\.flags\.braceAutofireAllowed = true;/, '')), 'the resolver only assigns braceAutofireAllowed');
const eff = readers(/effectiveWeaponSize/).filter((f) => !/combat-option-resolver/.test(f));
assert.deepEqual(eff, ['scripts/engine/combat/dual-wield-combat-shape-resolver.js', 'scripts/items/weapon-runtime/wielding-size.js'], 'GAP (ECG-019 C): the feat flag effectiveWeaponSize is read only by the dual-wield shape resolver; wielding-size reads a DIFFERENT input (preparedAttack.temporaryOverrides)');
assert.match(fs.readFileSync('scripts/items/weapon-runtime/wielding-size.js', 'utf8'), /preparedAttack\?\.temporaryOverrides/, 'wielding-size reads the prepared-attack override, not the attack-modifier flag');
// Long Haft Strike: the pack declaration is unread; the double-weapon mode comes from the weapon relation (weapon workstream).
const lhs = JSON.parse(fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).find((l) => JSON.parse(l).name === 'Long Haft Strike'));
assert.ok((lhs.system.abilityMeta?.rules ?? []).some((r) => r.type === 'WEAPON_PROPERTY_OVERRIDE'), 'Long Haft Strike still carries the unread WEAPON_PROPERTY_OVERRIDE declaration');
const cond = fs.readFileSync('scripts/items/weapon-runtime/condition-policy.js', 'utf8');
assert.match(cond, /UNLOCKS_DOUBLE_WEAPON_MODE/, 'the weapon-relation consumer for the double-weapon mode exists (mechanic owner)');
console.log('feat-f14-equipment-weapon-feats OK');

// ---- Exotic Weapon Proficiency (Core p.84) carrier evidence (pack-level; recorded, not changed here) ----
// The pack carrier is proficiencyGrants[{type:'EXOTIC_WEAPON_PROFICIENCY', targetFromSelectedChoice:true}]. UnlockAdapter rejects the record
// (UNLOCK contract violation: executionModel is not UNLOCK and abilityMeta.grants is absent; its legacy normalizer reads only ARMOR_PROFICIENCY and
// WEAPON_PROFICIENCY types), so this carrier yields no grant; the combat proficiency reader matches only feat NAMES starting
// with "weaponproficiency". Flips (forcing a re-review) when a consumer for the exotic carrier lands.
{
  const { UnlockAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/unlock/unlock-adapter.js');
  const rec = JSON.parse(fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).find((l) => JSON.parse(l).name === 'Exotic Weapon Proficiency'));
  assert.equal(rec.system.abilityMeta.proficiencyGrants[0].type, 'EXOTIC_WEAPON_PROFICIENCY');
  const holder = { name: 'T', items: [], system: {}, _unlockGrants: undefined };
  UnlockAdapter.register(holder, { type: 'feat', name: 'Exotic Weapon Proficiency', id: 'ewp', system: { ...rec.system, selectedChoice: 'Bowcaster' }, flags: {} });
  assert.deepEqual([...(holder._unlockGrants?.proficiencies?.weapon ?? [])], [], 'GAP (pack carrier / adapter): EXOTIC_WEAPON_PROFICIENCY produces no weapon proficiency grant');
}
console.log('feat-f14-equipment-weapon-feats exotic evidence OK');
