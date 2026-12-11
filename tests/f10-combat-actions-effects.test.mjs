// F10 combat actions / action economy: effect-level review of the UNREVIEWED actionRules/reactionRules/combatActions effects.
// Evidence only; nothing here is production code. Verifies (1) the certified canonical text each decision rests on, (2) Advantageous Cover's new
// writer feeds the real consumer (damage-packet-builder.js), (3) "covered elsewhere" claims point at real consumers, and (4) the MANUAL_RESOLUTION
// set has no runtime reader of its declared rule types (no false automation / no conflicting code).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();

const canon = JSON.parse(fs.readFileSync('data/canonical/feats.json', 'utf8')).identities;
const byName = (n) => canon.find((i) => i.displayName === n);
const rules = (n) => (byName(n)?.certifiedPublications ?? []).flatMap((p) => p.content?.canonicalRulesShape ?? []).join(' | ');

// 1. Canonical text anchors
const anchors = {
  'Advantageous Cover': /take no damage from area attacks even if the attack roll exceeds your Reflex Defense/i,
  'Close Combat Escape': /swift action to make one melee or unarmed attack.*flat-footed until the start of its next turn/i,
  'Dive for Cover': /Once per turn, as a reaction.*horizontal Jump check.*always land prone/i,
  'Impulsive Flight': /Withdraw one extra square/i,
  'Lightning Draw': /Once per encounter, draw a holstered weapon and attack with it as a single standard action/i,
  'Suppression Fire': /compare your attack roll to that enemy's Will Defense.*end its next turn in cover/i,
  'Never Surrender': /reduced to 0 HP.*Endurance check as a reaction.*DC equals the incoming damage/i,
  'Fatal Hit': /automatically kill it even if the damage does not exceed its damage threshold/i,
  'Fleet-Footed': /speed increases by 2 squares until the end of your turn/i,
  'Multi-Grab': /separate grab attack against each of two targets/i,
  'Knock Heads': /1d6 \+ Strength modifier.*damage threshold as 5 lower/i,
  'Accelerated Strike': /full attack as a standard action/i,
  'Whirlwind Attack': /one melee area attack roll and apply it against every target within your reach/i,
  'Rapid Assault': /exactly two attacks as a standard action/i,
  'Mon Calamari Shipwright': /two swift actions.*Automatically succeed on Mechanics checks to reroute power/i,
  'Vehicle Systems Expertise': /two swift actions instead of three.*DC 30 Mechanics/i,
  'Droid Shield Mastery': /Automatically succeed on Endurance checks to restore shield rating by 5/i,
  'Aiming Accuracy': /full-round action instead of two swift actions.*\+5 on your next attack/i,
  'Multi-Targeting': /spread the swift actions used to aim across more than one round/i,
  'Turn and Burn': /clear threatened squares with up to 2 squares.*Force Point as a reaction/i,
  'Sensor Link': /\+2 to Perception checks/i
};
for (const [n, re] of Object.entries(anchors)) assert.match(rules(n), re, `${n}: certified canonical rule text`);

// 2. Advantageous Cover: writer -> real consumer
const { payloadForFeat, advantageousCoverRules } = await import('../scripts/engine/feats/damage-threshold-feat-normalization-hooks.js');
const { resolveAreaAttackCoverDamageDisposition } = await import('../scripts/engine/combat/damage-packet-builder.js');
const payload = payloadForFeat('Advantageous Cover');
assert.deepEqual(payload.rules, advantageousCoverRules());
assert.equal(payload.rules[0].type, 'AREA_ATTACK_COVER_DAMAGE_NEGATION');
assert.equal(payloadForFeat('Dodge'), null, 'unrelated feats untouched');
const target = { items: [{ id: 'ac', type: 'feat', name: 'Advantageous Cover', system: { abilityMeta: { rules: payload.rules } } }] };
const neg = resolveAreaAttackCoverDamageDisposition(target, { areaAttack: true, cover: 'cover' });
assert.equal(neg.damageAllowed, false); assert.equal(neg.multiplier, 0); assert.equal(neg.advantageousCover, true); assert.equal(neg.source, 'Advantageous Cover');
assert.equal(resolveAreaAttackCoverDamageDisposition(target, { areaAttack: true }), null, 'no cover: no negation');
assert.equal(resolveAreaAttackCoverDamageDisposition(target, { cover: 'cover' }), null, 'not an area attack: no negation');
assert.equal(resolveAreaAttackCoverDamageDisposition({ items: [] }, { areaAttack: true, cover: true }), null, 'without the feat: no negation');
assert.equal(resolveAreaAttackCoverDamageDisposition({ items: [{ ...target.items[0], system: { disabled: true, abilityMeta: { rules: payload.rules } } }] }, { areaAttack: true, cover: true }), null, 'disabled feat: no negation');
// declared cover (no token/canvas needed) works
assert.equal(resolveAreaAttackCoverDamageDisposition(target, { contextTags: ['area-attack'], hasCover: true })?.damageAllowed, false);

// 3. Covered-elsewhere consumers exist
const read = (f) => fs.readFileSync(f, 'utf8');
const grapple = read('scripts/engine/feats/grapple-feat-actions.js');
assert.match(grapple, /static async knockHeads/); assert.match(grapple, /1d6/); assert.match(grapple, /thresholdMeasuredDamage/);
assert.match(grapple, /Multi-Grab/); assert.match(grapple, /static async grabBack/);
assert.match(read('scripts/engine/feats/action-speed-runtime-patches.js'), /lightningDrawAttack/);
assert.match(read('scripts/engine/combat/ability-combat-action-resolver.js'), /FULL_ATTACK_AS_STANDARD/);
assert.match(read('scripts/engine/crew/vehicle-crew-action-catalog.js'), /costTracked: false/, 'swift-cost tracking for Recharge Shields / Reroute Power is an open engine gap');

// 4. MANUAL_RESOLUTION set: declared types are read by no runtime module (normalizer writers excepted)
const manualTypes = ['ACROBATICALLY_MOVE_ADJACENT_ALLY', 'MOVE_AFTER_MISSED_MELEE_ATTACK', 'REACTION_JUMP_FOR_COVER', 'COUNTER_GRAB_OR_GRAPPLE_ON_MISS',
  'NEGATE_MOUNT_OR_RIDER_HIT_WITH_RIDE', 'MOUNTED_CHARGE_TRAMPLE_ATTACKS', 'AID_ANOTHER_SUPPRESSION_FIRE', 'ESCAPE_GRAPPLE_AND_ATTACK',
  'WITHDRAW_MOVEMENT_BONUS', 'MULTI_TARGET_GRAB', 'DRAW_AND_ATTACK_AS_STANDARD_ACTION', 'RUNNING_ATTACK_SPEED_BONUS', 'SENSOR_SHARE_SWIFT_ACTION',
  'AIM_ACTIONS_PERSIST_ACROSS_ROUNDS', 'WITHDRAW_THREATENED_SQUARES_EXTENSION', 'ENDURANCE_CHECK_AVOID_ZERO_HP', 'AUTO_KILL_ZERO_HP_TARGET',
  'COUP_DE_GRACE_AS_STANDARD_ACTION', 'KNOCK_HEADS_AFTER_MULTI_GRAB', 'COVER_BENEFIT_UPGRADE', 'FULL_ATTACK_AFTER_MOVEMENT'
  ];
// the vehicle/shield swift-cost types are not in this list: their cost resolver is held out of integration (testOnlyRuntimeModules ratchet; see swarm ledger)

const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } })('scripts');
for (const t of manualTypes) for (const f of files) assert.ok(!read(f).includes(t), `${t} is read by ${f}`);
console.log('f10-combat-actions-effects: ok');
