// F08-PRQ-001 (owner ruling 2026-12-14): Sport Hunter's printed prerequisite is "Proficient with weapon used" (Galaxy at War p.25).
// The previous stored form "Weapon Proficiency (Pistols) or Weapon Proficiency (Rifles)" is not equivalent and is corrected in the canonical record.
//  1. data: canonical record, generated pack and static authority carry the printed prerequisite and no hardcoded OR.
//  2. evaluator: the contextual prerequisite is NOT compiled into an approximation; the evaluator treats it as advisory (manual verification).
//  3. proficiency authority (existing V2 weapon proficiency path, read through resolveAttackBonus): class/species-granted proficiency counts,
//     mixed pistol/rifle proficiency is per weapon, an unproficient weapon takes the non-proficient penalty.
//  4. GAP EVIDENCE (not a pass for the feature): the attack-time benefit gate "no benefit for a weapon you are not proficient with" needs the
//     protected CombatOptionResolver (ruleAppliesToWeapon has no proficiency predicate). Until an owner-approved protected amendment lands, the
//     benefits still apply to an unproficient actor; this test pins that fact so the amendment must flip it deliberately.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const P = await import('./helpers/feat-v2-probes.mjs');
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const PRINTED = 'Proficient with weapon used';

// 1. data
const canon = JSON.parse(fs.readFileSync('data/canonical/feats.json', 'utf8')).identities.find((r) => r.displayName === 'Sport Hunter');
const cap = canon.production.legacySystemCapture;
for (const f of ['prerequisites', 'prerequisite', 'prerequisitesText']) assert.equal(cap[f], PRINTED, `canonical ${f}`);
assert.match(cap.description, /Prerequisites:<\/strong> Proficient with weapon used</);
assert.ok(!/Weapon Proficiency \(Pistols\)/.test(cap.description));
const pack = P.packFeat('Sport Hunter');
for (const f of ['prerequisites', 'prerequisite', 'prerequisitesText']) assert.equal(pack.system[f], PRINTED, `pack ${f}`);
const { FEAT_PREREQUISITE_AUTHORITY } = await import('../scripts/data/authority/feat-prerequisite-authority.js');
assert.equal(FEAT_PREREQUISITE_AUTHORITY.sport_hunter.prerequisite, PRINTED);
const idx = JSON.parse(fs.readFileSync('data/generated/canonical-prerequisite-index.json', 'utf8'));
const entry = Object.values(idx.entries ?? idx).find((e) => e?.recordId === '8778b4271420f789');
assert.equal(entry.text, PRINTED);
assert.notEqual(entry.state, 'COMPILED', 'a contextual prerequisite must not be compiled into an approximation');

// 2. evaluator: manual verification (advisory), never a pistols-or-rifles approximation
const { PrerequisiteChecker } = await import('../scripts/data/prerequisite-checker.js');
const parsed = PrerequisiteChecker._parseLegacyPrerequisitePart(PRINTED, 'feat');
assert.equal(parsed.type, 'unknown_advisory', 'recorded as manual verification');
assert.ok(!/pistol|rifle/i.test(JSON.stringify(parsed)));

// 3. proficiency authority
const actor = (grants, feats = []) => {
  const a = P.makeActor({ feats });
  a.system.level = 6; a.system.heroicLevel = 6;
  if (grants) a._unlockGrants = { proficiencies: { weapon: new Set(grants) } };
  return a;
};
const atk = (a, w) => Number(P.math.resolveAttackBonus(a, w, null, {})?.total ?? NaN);
const SP = { ...P.ranged({ weaponGroup: 'slugthrower-pistol', proficiency: 'pistols', proficient: false, damage: '2d4' }), name: 'Slugthrower Pistol' };
const SR = { ...P.ranged({ weaponGroup: 'slugthrower-rifle', proficiency: 'rifles', proficient: false, damage: '2d8' }), name: 'Slugthrower Rifle' };
const none = actor(['simple weapons']);
const pistolOnly = actor(['simple weapons', 'pistols']);
const both = actor(['simple weapons', 'pistols', 'rifles']);
assert.equal(atk(pistolOnly, SP) - atk(none, SP), 5, 'class/species-granted pistol proficiency removes the -5 on the pistol');
assert.equal(atk(pistolOnly, SR), atk(none, SR), 'pistol proficiency does nothing for a rifle (per weapon)');
assert.equal(atk(both, SR) - atk(none, SR), 5, 'later-gained rifle proficiency applies to the rifle');

// 4. gap evidence: benefits are not yet gated by weapon proficiency (protected resolver)
const dmg = (a, w, c = {}) => P.math.buildDamageFormula(P.math.resolveDamageComposition(a, w, c));
const sh = (grants) => { const a = actor(grants, [P.packFeat('Sport Hunter')]); return a; };
assert.notEqual(dmg(sh(['simple weapons']), SR), dmg(none, SR), 'GAP (protected): rifle d8->d12 still applies without rifle proficiency; flip when the amendment lands');
console.log('feat-f08-sport-hunter-prerequisite OK');
