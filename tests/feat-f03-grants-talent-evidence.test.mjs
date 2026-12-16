// F03 (grants) second pass: Vehicular Combat + talent grant effects. Records which grant/proficiency carriers have a production consumer.
// Gap assertions FAIL when an engine owner adds the consumer, forcing a re-review (they are evidence, not endorsements of the gap).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const db = (p) => fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const feats = db('packs/feats.db'); const talents = db('packs/talents.db');
const feat = (n) => feats.find((d) => d.name === n); const talent = (n, src) => talents.find((d) => d.name === n && (!src || d.system.source === src));
const walk = (d, out = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, out); else if (p.endsWith('.js')) out.push(p); } return out; };
const files = walk('scripts').map((f) => [f, fs.readFileSync(f, 'utf8')]);
const outside = (re, exclude = /\/feats?\//) => files.filter(([f, s]) => !exclude.test(f) && re.test(s)).map(([f]) => f);

// ---- Vehicular Combat (Core p.89): two effects, both declared in data, neither has a consumer ----
const vc = feat('Vehicular Combat'); const rules = vc.system.abilityMeta.rules;
assert.equal(vc.system.page, 89);
assert.ok(rules.some((r) => r.type === 'REACTION' && r.effect === 'negateHit' && r.limit === 'oncePerRound' && r.dc === 'incomingAttackRoll' && r.skill === 'pilot'), 'REACTION rule declares Pilot-check hit negation, once per round');
assert.ok(rules.some((r) => r.type === 'PROFICIENCY_GRANT' && r.target === 'vehicleWeapon.pilotOperated' && r.condition === 'whilePilotingVehicle'), 'PROFICIENCY_GRANT rule declares pilot-operated vehicle weapon proficiency');
// REACTION: ReactionRuleAdapter drops rules with no key/id/name/label, so the declared rule never becomes a registry entry.
assert.ok(rules.filter((r) => r.type === 'REACTION').every((r) => !(r.key || r.id || r.reactionKey || r.registryKey || r.name || r.label)), 'REACTION rule carries no registry key, so ReactionRuleAdapter ignores it');
assert.deepEqual(outside(/vehicular.?combat/i, /\/(feats?|data|suggestion|progression|talent)\/|capability-slugs|class-tag-metadata|prestige-prereq|vehicle-cp22|feat-icon-resolver|vehicles\/utils\/vehicle-calculations/), [], 'GAP (ENGINE_CONTRACT): no combat/reaction/vehicle consumer reads Vehicular Combat (ReactionRegistry has no pilot-negation entry)');
assert.deepEqual(outside(/vehicleWeapon\.pilotOperated|vehicleHitWhilePiloting/), [], 'GAP (ENGINE_CONTRACT): no proficiency resolver reads vehicleWeapon.pilotOperated');
// Legacy quarantined path: computeDogfightingModifier adds an unsourced +2 for Vehicular Combat (not printed on Core p.89). It is reachable only
// from the deprecated VC-12 dogfight (vehicle-dogfight-legacy-isolation.test.mjs); recorded as a finding, not a consumer of the printed rule.
const vcalc = fs.readFileSync('scripts/engine/combat/vehicles/utils/vehicle-calculations.js', 'utf8');
assert.ok(/hasVehicularCombat\) \{bonus \+= 2;\}/.test(vcalc), 'legacy dogfight +2 for Vehicular Combat still present (unsourced; quarantined)');
assert.deepEqual(outside(/computeDogfightingModifier/, /vehicle-calculations|subsystems\/vehicle\/vehicle-dogfighting/), [], 'computeDogfightingModifier is reachable only from the deprecated dogfight subsystem');
// Only Spacehound is wired into the attack proficiency resolver for vehicle weapons.
const crm = fs.readFileSync('scripts/engine/combat/combat-roll-math.js', 'utf8');
assert.ok(/actorHasTalentNamed\(actor, 'Spacehound'\) && isVehicleWeapon\(weapon\)/.test(crm), 'Spacehound is the only vehicle-weapon proficiency integration in combat-roll-math');
assert.ok(!/Vehicular Combat|Gunnery Specialist/.test(crm), 'combat-roll-math has no Vehicular Combat / Gunnery Specialist proficiency input');

// ---- Spacehound (Core p.47): WEAPON_PROFICIENCY_OVERRIDE is consumed by combat-roll-math via the talent name (verified by weapon-phase-5d-a test 13) ----
const sh = talent('Spacehound');
assert.equal(sh.system.abilityMeta.rules[0].type, 'WEAPON_PROFICIENCY_OVERRIDE');
assert.equal(sh.system.abilityMeta.rules[0].requiresVehicleWeapon, true);

// ---- Armored Spacer (FUCG p.52): consumer exists in DefenseCalculator ----
assert.equal(talent('Armored Spacer').system.abilityMeta.implementedBy, 'DefenseCalculator.actorHasArmorProficiency');
assert.ok(/isArmoredSpaceSuitArmor\(armor\) && actorHasTalent\(actor, 'Armored Spacer'\)/.test(fs.readFileSync('scripts/actors/derived/defense-calculator.js', 'utf8')), 'Armored Spacer proficiency is consumed');

// ---- Engineer (SGotG p.16): declares "DerivedCalculator skill training" but no consumer reads a training grant for it ----
assert.equal(talent('Engineer').system.abilityMeta.implementedBy, 'DerivedCalculator skill training');
assert.deepEqual(outside(/['"]Engineer['"]\s*[,)]?[\s\S]{0,40}mechanics|engineerMechanics/i, /\/(feats?|data|generation|progression|houserules|suggestion)\/|npc-|vehicle|crew|sheets|apps|combat/), [], 'GAP (ENGINE_CONTRACT): no Skill Engine/DerivedCalculator consumer grants Mechanics training for the Engineer talent');

// ---- Exotic Weapon Mastery (Core p.212): "proficient with any exotic weapon" - no resolver reads it ----
assert.deepEqual(outside(/exotic.?weapon.?mastery/i, /\/(data|suggestion|progression)\/|class-tag|prerequisite-authority/), [], 'GAP (ENGINE_CONTRACT): weapon-runtime proficiency resolver does not read Exotic Weapon Mastery');
assert.ok(/Future progression picker/.test(talent('Exotic Weapon Mastery').system.abilityMeta.implementedBy), 'record itself says implementation is future work');

// ---- Class-skill grants: Commanding Presence (FUCG p.28 / GaW p.19) and Dark Deception (KotOR p.39) ----
assert.ok(!talent('Dark Deception').system.abilityMeta.grants && !talent('Commanding Presence').system.abilityMeta.grants, 'no structured class-skill grant carried by these talents');
assert.deepEqual(outside(/classSkillGrants|CLASS_SKILL_GRANT|_unlockGrants\??\.classSkills/), [], 'GAP (ENGINE_CONTRACT): no class-skill grant carrier consumer exists');

// ---- Follower feat grants (Undying Loyalty, Coordinated Tactics, Close-Combat Assault, Inspire Loyalty, Commanding Officer, Akk Dog Attack Training) ----
for (const n of ['Undying Loyalty', 'Close-Combat Assault', 'Inspire Loyalty']) {
  const cas = talent(n).system.abilityMeta.combatActions ?? [];
  assert.ok(cas.length && cas.every((a) => a.manualResolution === true), `${n}: declared as reference/manual only (no false automation claim)`);
}
assert.deepEqual(outside(/followerFeatGrant|grantFeatToFollower|FOLLOWER_FEAT_GRANT/, /\/data\//), [], 'GAP (ENGINE_CONTRACT): no follower feat-grant consumer');

console.log('feat-f03-grants-talent-evidence OK');
