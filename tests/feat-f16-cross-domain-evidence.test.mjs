// F16 (cross-domain / unclassified) feat effects: evidence for what is verified, what is orphaned, and what is blocked.
// Printed rules: data/canonical/feats.json (legacySystemCapture benefit/special). Nothing here invents a rule; where the engine or a read-only
// layer cannot execute an effect the assertion pins the CURRENT behavior as failure-first evidence (it fails on purpose when an owner lands it).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import * as P from './helpers/feat-v2-probes.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.Hooks = globalThis.Hooks ?? { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game ??= {};
const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const canon = JSON.parse(fs.readFileSync(`${root}/data/canonical/feats.json`, 'utf8'));
const cap = (n, nth = 0) => canon.identities.filter((i) => i.displayName === n)[nth].production.legacySystemCapture;
const text = (v) => String(v ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
let n = 0; const ok = (m) => { n++; console.log(`ok ${n} - ${m}`); };

// ---------------------------------------------------------------- 1. printed text anchors (canonical accuracy)
assert.match(text(cap('Advantageous Attack').benefit), /full Heroic Level to damage rolls/);
assert.match(text(cap('Imperial Military Training').benefit), /Once per encounter, as a Free Action on your turn, you can negate any one Mind-Affecting effect/);
assert.match(text(cap('Mission Specialist').benefit), /\+2 competence bonus to the Skill while they are within 12 squares/);
assert.match(text(cap('Cybernetic Surgery').benefit), /DC 20 Treat Injury/);
assert.match(text(cap('Cybernetic Surgery').special), /-5 penalty/);
assert.match(text(cap('Relentless Attack').benefit), /\+2 competence bonus on your next attack roll made before the end of your next turn against the missed target/);
assert.match(text(cap('Withdrawal Strike').benefit), /adjacent opponents may not Withdraw from squares you threaten/);
assert.match(text(cap('Savage Attack').benefit), /\+1 die of damage on each successful attack remaining in the Full Attack/);
ok('printed-rule anchors in the canonical registry');

// ---------------------------------------------------------------- 2. Advantageous Attack: hook-written declaration + resolver (HP-Q1 declaration)
const { payloadForFeat } = await import('/systems/foundryvtt-swse/scripts/engine/feats/damage-threshold-feat-normalization-hooks.js');
const { CombatFeatDamageRuleResolver: R } = await import('/systems/foundryvtt-swse/scripts/engine/feats/combat-feat-damage-rule-resolver.js');
const rider = payloadForFeat('Advantageous Attack').attackOptionRules;
assert.equal(rider.length, 1); assert.equal(rider[0].damageMutation.type, 'HEROIC_LEVEL_DAMAGE_REPLACEMENT');
const mkActor = (heroic, nonheroic = 0) => {
  const items = [{ id: 'aa', type: 'feat', name: 'Advantageous Attack', system: { abilityMeta: { attackOptionRules: rider } } },
    { id: 'c1', type: 'class', name: 'Soldier', system: { level: heroic } }];
  if (nonheroic) items.push({ id: 'c2', type: 'class', name: 'Nonheroic', system: { level: nonheroic, isNonheroic: true } });
  items.get = (id) => items.find((i) => i.id === id);
  return { id: 'atk', type: 'character', items, system: {}, flags: {}, getFlag: () => undefined };
};
const target = { id: 'tgt', type: 'character', items: [], system: {}, flags: {} };
const bonus = (a, ctx, weapon = P.melee()) => R.getDamageFormulaParts(a, weapon, ctx, '2d6').flatBonus;
const prevCombat = globalThis.game.combat;
globalThis.game.combat = null;
// numbers: extra = heroic - floor(heroic/2) (owner-approved replacement of half by full), heroic levels only
assert.equal(bonus(mkActor(6), { targetHasNotActed: true, target }), 3, 'heroic 6 => +3 (full 6 replaces half 3)');
assert.equal(bonus(mkActor(5), { targetHasNotActed: true, target }), 3, 'heroic 5 => +3 (full 5 replaces half 2)');
assert.equal(bonus(mkActor(1), { targetHasNotActed: true, target }), 1, 'heroic 1 => +1');
assert.equal(bonus(mkActor(5, 4), { targetHasNotActed: true, target }), 3, 'nonheroic levels never count');
// declaration is authoritative and needs no combat / canvas / tracker
assert.equal(bonus(mkActor(6), { targetHasNotActed: false, target }), 0, 'declared "has acted" => nothing');
assert.equal(bonus(mkActor(6), { target }), 0, 'nothing declared and no combat => nothing established');
assert.equal(bonus(mkActor(6), { workflowContext: { targetHasNotActed: 'true' } }), 3, 'declaration via workflow context');
assert.equal(bonus(mkActor(6), { targetHasNotActed: true, targetHasNotActedSource: 'gm-confirmed' }), 3, 'GM-confirmed provenance accepted');
// tracker only prefills, by TURN ORDER; the declaration overrides it either way
const combatant = (id, actor) => ({ id, actorId: actor.id, actor });
const atk = mkActor(6);
const notActed = { started: true, round: 1, turn: 0, combatants: [combatant('ca', atk), combatant('ct', target)], turns: [combatant('ca', atk), combatant('ct', target)] };
const acted = { started: true, round: 1, turn: 1, combatants: [combatant('ct', target), combatant('ca', atk)], turns: [combatant('ct', target), combatant('ca', atk)] };
globalThis.game.combat = notActed;
const prefillNotActed = bonus(atk, { target });
globalThis.game.combat = acted;
const prefillActed = bonus(atk, { target });
assert.equal(bonus(atk, { target, targetHasNotActed: true }), 3, 'declaration overrides tracker that says acted');
globalThis.game.combat = notActed;
assert.equal(bonus(atk, { target, targetHasNotActed: false }), 0, 'declaration overrides tracker that says not acted');
assert.equal(prefillNotActed, 3, 'tracker prefill (not acted) applies once, never doubled');
assert.equal(prefillActed, 0, 'tracker prefill (acted) => none');
globalThis.game.combat = prevCombat;
ok('Advantageous Attack: resolver applies heroic - floor(heroic/2) from a declaration, tracker only prefills (HP-Q1)');

// ---- Advantageous Attack: DEFECT evidence in a READ-ONLY layer (scripts/engine/combat/damage-timing-rider-adapter.js builtInCompatibilityRules).
// A second, built-in rule adds floor(level/2) (min 1) to the damage PACKET whenever it cannot show the target has acted -- with no combat it
// always matches. It ignores the declaration and the printed number, and stacks on the resolver's contribution above (double application).
const { DamageTimingRiderAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/combat/damage-timing-rider-adapter.js');
{
  const a = mkActor(6); a.system = { level: 6 };
  const declaredActed = DamageTimingRiderAdapter.buildPlan({ attacker: a, targetActor: target, hit: true, targetHasNotActed: false, damagePacket: { amount: 10 } });
  assert.ok(declaredActed.appliedRiders?.some((r) => r.sourceName === 'Advantageous Attack'),
    'BLOCKED (read-only adapter): compat rule still fires although the table declared the target HAS acted; owner must retire it (single authority = combat-feat-damage-rule-resolver)');
}
ok('Advantageous Attack: duplicate/incorrect packet-level compat rule pinned as failure-first evidence (retire in the read-only combat layer)');

// ---------------------------------------------------------------- 3. which F16 runtime declarations are actually registered
const featsDir = `${root}/scripts/engine/feats`;
const registerSrc = fs.readFileSync(`${featsDir}/register-feat-runtime.js`, 'utf8');
for (const file of ['remaining-weapon-armor-feat-normalization-hooks', 'weapon-armor-rider-normalization-hooks', 'weapon-armor-rider-runtime-patches',
  'return-fire-feat-normalization-hooks', 'return-fire-runtime-patches', 'unknown-regions-weapon-feat-normalization-hooks']) {
  assert.equal(registerSrc.includes(file), false, `${file} is not wired by register-feat-runtime (orphan): its declarations (Relentless Attack, Withdrawal Strike, Savage Attack, Return Fire, Improvised Weapon Mastery) do not run`);
}
for (const file of ['damage-threshold-feat-normalization-hooks', 'defense-avoidance-feat-normalization-hooks', 'droid-combat-feat-normalization-hooks', 'combat-feat-damage-runtime-patches']) {
  assert.equal(registerSrc.includes(file), true, `${file} is wired`);
}
ok('registration status of the F16 hook/runtime modules');

// ---------------------------------------------------------------- 4. no reader exists for the F16 declarations that stay blocked / manual
const files = fs.readdirSync(`${root}/scripts`, { recursive: true }).filter((f) => f.endsWith('.js') && !f.startsWith('dev/')).map((f) => `${root}/scripts/${f}`);
const readers = (re, except = /normalization-hooks/) => files.filter((f) => !except.test(f) && re.test(fs.readFileSync(f, 'utf8'))).map((f) => f.slice(root.length + 1));
assert.deepEqual(readers(/NEGATE_MIND_AFFECTING_EFFECT/), [], 'Imperial Military Training: nothing reads resourceRules.mindAffecting (manual table resolution; nothing claims automation)');
assert.deepEqual(readers(/MISS_RIDER/, /normalization-hooks|unarmed-attack-helper/), [], 'Relentless Attack: nothing consumes the MISS_RIDER mark (+2 competence next attack is not applied by the engine)');
assert.deepEqual(readers(/THREAT_MOVEMENT_RESTRICTION|preventsWithdrawFromThreatenedSquares/), [], 'Withdrawal Strike: nothing consumes the withdraw restriction (table-adjudicated)');
assert.deepEqual(readers(/Mission Specialist|MISSION_SPECIALIST/i, /feat-prerequisite-authority|feat-icon-resolver/), [], 'Mission Specialist: no runtime reads it (ally +2 competence within 12 squares is not applied)');
assert.deepEqual(readers(/PERSUASION_FAVORABLE_CIRCUMSTANCE_AFTER_SUCCESS/), [], 'Lasting Influence: no reader');
assert.deepEqual(readers(/TUMBLE_DC_BONUS_AGAINST_YOU/), [], 'Tumble Defense: the pack passiveStateRules flat +5 has no reader');
assert.deepEqual(readers(/resolveTumbleDefenseRiders\(/, /defense-avoidance-runtime-patches/), [], 'Tumble Defense: the advisory rider API has no production caller');
assert.deepEqual(readers(/SHAPESHIFT_SIZE_STEP_CHOICE/), [], 'Metamorph: the pack activeRules declaration has no reader');
ok('blocked/manual F16 declarations have no runtime reader and no false automation consumer');

// ---------------------------------------------------------------- 5. Savage Attack: the follow-up rider needs context no caller supplies
const sav = fs.readFileSync(`${featsDir}/weapon-armor-rider-runtime-patches.js`, 'utf8');
assert.ok(/context\.firstAttackHit|workflowContext\?\.firstAttackHit/.test(sav));
assert.deepEqual(readers(/firstAttackHit|sameTargetAsFirstAttack|usesDoubleAttack/, /weapon-armor-rider/), [], 'Savage Attack: no Full Attack caller supplies firstAttackHit / chosen Double Attack weapon (engine contract gap)');
ok('Savage Attack: blocked on a Full Attack workflow context (read-only combat layer) and on orphan registration');

console.log(`# ${n} evidence groups passed`);
