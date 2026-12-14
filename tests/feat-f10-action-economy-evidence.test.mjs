// F10 (combat actions, action economy, multi-attack) Wave 4 review, 2026-12-14. MEASURED evidence for the 26 UNREVIEWED effects of
// data/audits/feat-scope/mechanical-family-matrix.json (family F10), taken against the certified canonical text, the shipped declarations
// (data/feat-catalog.json) and the real production sources. Nothing here changes behavior; statements marked KNOWN_GAP pin what executes today.
//
// Findings pinned below
//   * 25 declaration types carried by F10 feats have NO production reader (grep of scripts/ outside the normalization hooks that emit them),
//     so they can neither double-apply nor claim an applied benefit: the printed rule is resolved at the table (standard 3 / standard 4).
//   * The combat-action cards for Accelerated Strike, Rapid Assault, Whirlwind Attack, Double/Triple Attack are "Use / Note" manual cards.
//   * Aiming Accuracy +5 is a real calculation (declared fullRoundAim context) and is measured here.
//   * Knock Heads damage/threshold numbers are measured; the helper is reachable only through its own declaration (no UI/production caller).
//   * DATA DEFECTS (not fixable from the writable scope): Rapid Assault declaration/card contradict the certified text; Mounted Combat
//     declaration describes a different benefit than the shipped description; six Unknown Regions feats have no certified rules shape.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeGrappler } from './helpers/grapple-maneuver-harness.mjs';
const P = await import('./helpers/feat-v2-probes.mjs');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const json = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const canon = json('data/canonical/feats.json').identities;
const catalogRaw = json('data/feat-catalog.json');
const catalog = Array.isArray(catalogRaw) ? catalogRaw : (catalogRaw.feats ?? catalogRaw.entries ?? Object.values(catalogRaw));
const shapeOf = (name) => canon.find((i) => i.displayName === name)?.certifiedPublications?.[0]?.content?.canonicalRulesShape ?? null;
const meta = (name) => catalog.find((e) => e.name === name)?.system?.abilityMeta ?? {};
const descText = (name) => String(catalog.find((e) => e.name === name)?.system?.description ?? '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ');

const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) walk(rel, out); else if (/\.(js|mjs)$/.test(e.name)) out.push(rel);
  }
  return out;
};
const sources = walk('scripts').filter((f) => !f.startsWith('scripts/dev/'));
const text = new Map(sources.map((f) => [f, fs.readFileSync(path.join(root, f), 'utf8')]));
// A declaration literal is "read" when any production file other than a normalization-hooks emitter mentions it.
const readers = (lit) => sources.filter((f) => !/normalization-hooks\.js$/.test(f) && text.get(f).includes(lit));

// ---- 1. Certified canonical text carries the clauses each classification relies on ----
const CLAUSES = {
  'Accelerated Strike': [/Once per encounter/, /proficient/, /full attack as a standard action/],
  'Close Combat Escape': [/escape a grapple/, /swift action/, /flat-footed until the start of its next turn/],
  'Lightning Draw': [/Once per encounter/, /single standard action/],
  'Deft Charge': [/swift actions, reactions, and free actions/],
  'Dive for Cover': [/Once per turn/, /horizontal Jump/, /always land prone/],
  'Bad Feeling': [/move action during a surprise round/, /in addition/],
  'Duck and Cover': [/area attack/, /once per turn move 2 squares/, /does not provoke/],
  'Rapid Assault': [/spend a Force Point/, /exactly two attacks as a standard action/, /cannot make more than two/],
  'Whirlwind Attack': [/full-round action/, /melee area attack roll/, /every target within your reach/],
  'Turn and Burn': [/up to 2 squares/, /full speed/, /Force Point as a reaction/],
  'Impulsive Flight': [/one extra square/],
  'Aiming Accuracy': [/full-round action instead of two swift actions/, /\+5/, /line of sight/],
  'Multi-Grab': [/standard action/, /two targets adjacent/, /two empty hands/],
  'Suppression Fire': [/Will Defense/, /immune/, /mind-affecting fear/],
  'Mon Calamari Shipwright': [/two swift actions/, /Automatically succeed/, /three swift actions/],
  'Knock Heads': [/1d6 \+ Strength modifier/, /5 lower/, /remain grabbed/],
  'Multi-Targeting': [/across more than one round/, /other targets/, /aim is lost/],
  'Droid Shield Mastery': [/by 5/, /two swift actions/],
  'Vehicle Systems Expertise': [/two swift actions instead of three/, /DC 30/, /Once per encounter/],
  'Fleet-Footed': [/move both before and after/, /2 squares/],
  'Sensor Link': [/swift action/, /24 squares/, /\+2 to Perception/],
  'Never Surrender': [/first time each encounter/, /DC equals the incoming damage/, /1 HP/],
  'Fatal Hit': [/0 hit points/, /coup de grace as a standard action/]
};
for (const [name, res] of Object.entries(CLAUSES)) {
  const shape = shapeOf(name);
  assert.ok(Array.isArray(shape) && shape.length, `${name}: certified canonical rules shape exists`);
  const joined = shape.join(' ');
  for (const re of res) assert.match(joined, re, `${name}: canonical clause ${re}`);
}
// BLOCKED_DEPENDENCY: six Unknown Regions feats have an identity and page but NO certified rules shape; their shipped descriptions cannot be
// compared with a certified source, so no classification or implementation is made for them (proposed register entry in the F10 report).
for (const name of ['Acrobatic Ally', 'Acrobatic Dodge', 'Mounted Combat', 'Trample', 'Grab Back', 'Maniacal Charge']) {
  const id = canon.find((i) => i.displayName === name);
  assert.equal(id.certifiedPublications[0].content, undefined, `${name}: no certified content block`);
  assert.equal(id.certifiedPublications[0].book, 'Unknown Regions');
}

// ---- 2. No production reader for the declaration types below (MANUAL_RESOLUTION candidates, standard 3 and 4) ----
const UNREAD = {
  'Close Combat Escape': ['ESCAPE_GRAPPLE_AND_ATTACK'],
  'Lightning Draw': ['DRAW_AND_ATTACK_AS_STANDARD_ACTION'],
  'Deft Charge': ['ACTIONS_AFTER_CHARGE'],
  'Dive for Cover': ['REACTION_JUMP_FOR_COVER'],
  'Bad Feeling': ['SURPRISE_ROUND_MOVE_ACTION'],
  'Duck and Cover': ['DIVE_FOR_COVER_AFTER_AVOIDING_AREA_ATTACK'],
  'Whirlwind Attack': ['MULTI_TARGET_ATTACK_ACTION'],
  'Turn and Burn': ['WITHDRAW_THREATENED_SQUARES_EXTENSION'],
  'Impulsive Flight': ['WITHDRAW_MOVEMENT_BONUS'],
  'Multi-Grab': ['MULTI_TARGET_GRAB'],
  'Suppression Fire': ['AID_ANOTHER_SUPPRESSION_FIRE'],
  'Mon Calamari Shipwright': ['VEHICLE_CONDITION_RECOVERY_ACTION_ECONOMY', 'AUTO_SUCCEED_REROUTE_POWER'],
  'Knock Heads': ['KNOCK_HEADS_AFTER_MULTI_GRAB'],
  'Multi-Targeting': ['AIM_ACTIONS_PERSIST_ACROSS_ROUNDS'],
  'Droid Shield Mastery': ['AUTO_SUCCEED_RECHARGE_SHIELDS', 'RECHARGE_SHIELDS_ACTION_ECONOMY'],
  'Vehicle Systems Expertise': ['VEHICLE_SYSTEM_ACTION_ECONOMY', 'VEHICLE_SYSTEM_ACTION_ECONOMY_CHECK'],
  'Fleet-Footed': ['RUNNING_ATTACK_SPEED_BONUS', 'RUNNING_ATTACK_RIDER'],
  'Sensor Link': ['SENSOR_SHARE_SWIFT_ACTION'],
  'Never Surrender': ['ENDURANCE_CHECK_AVOID_ZERO_HP'],
  'Fatal Hit': ['AUTO_KILL_ZERO_HP_TARGET']
};
let unreadTypes = 0;
for (const [name, lits] of Object.entries(UNREAD)) {
  for (const lit of lits) { unreadTypes += 1; assert.deepEqual(readers(lit), [], `${name}: nothing in scripts/ reads ${lit}`); }
}
assert.ok(unreadTypes >= 24, `at least 24 unread declaration types pinned (${unreadTypes})`);
// Declared types that ARE emitted by hooks but whose only "reader" is an exposure getter (no applying consumer):
//   WITHDRAW_ACTION_RIDER / AIM_ACTION_VARIANT / AIM_ACTION_RIDER / DROID_SHIELD_RECHARGE_RIDER / SENSOR_LINK_ACTION -> droid-combat-runtime-patches getters.
{
  const patch = text.get('scripts/engine/feats/droid-combat-runtime-patches.js');
  for (const getter of ['getDroidMovementRiders', 'getAimActionRiders', 'getDroidShieldRiders', 'getDroidSensorActions']) {
    const callers = sources.filter((f) => f !== 'scripts/engine/feats/droid-combat-runtime-patches.js' && new RegExp(`(?<![A-Za-z'])\\.?${getter}\\(`).test(text.get(f)));
    assert.deepEqual(callers, [], `${getter} is exposed only; nothing in scripts/ calls it (KNOWN_GAP: rider data is displayed, never applied)`);
    assert.ok(patch.includes(`function ${getter}`));
  }
}

// ---- 3. Combat-action cards are manual "Use / Note" cards (no false automation) ----
for (const [feat, cardId] of [['Accelerated Strike', 'accelerated-strike-full-attack'], ['Rapid Assault', 'rapid-assault-standard-full-attack'],
  ['Whirlwind Attack', 'whirlwind-attack-area-melee'], ['Double Attack', 'double-attack-full-attack'], ['Triple Attack', 'triple-attack-full-attack']]) {
  const card = (meta(feat).combatActions ?? []).find((c) => c.id === cardId);
  if (feat === 'Accelerated Strike') {
    // the shipped card is generated from actionEconomyRules by AbilityCombatActionResolver, which forces manualResolution:true
    assert.equal(meta(feat).actionEconomyRules[0].type, 'FULL_ATTACK_AS_STANDARD');
    assert.match(text.get('scripts/engine/combat/ability-combat-action-resolver.js'), /FULL_ATTACK_AS_STANDARD[\s\S]{0,400}manualResolution: true[\s\S]{0,120}resolutionMode: "manual"/);
  }
  if (card) { assert.equal(card.manualResolution, true, `${feat}: card is manual`); assert.equal(card.resolutionMode, 'manual'); assert.equal(card.useLabel, 'Use / Note'); }
}
assert.ok(meta('Whirlwind Attack').combatActions[0].manualResolution);
{
  // Whirlwind Attack hook rule states its own limits (advisoryOnly, no canvas automation); the runtime only exposes it.
  const hooks = text.get('scripts/engine/feats/area-explosives-feat-normalization-hooks.js');
  assert.match(hooks, /whirlwindAttack[\s\S]{0,900}advisoryOnly: true[\s\S]{0,60}canvasAutomation: false/);
  assert.match(hooks, /SPECIAL_AREA_ATTACK_ACTION/);
}

// ---- 4. DATA DEFECTS pinned (KNOWN_GAP; fix belongs to the pack/catalog owner, outside the writable scope) ----
{
  // Rapid Assault (Wave 5 correction): certified text = spend a Force Point, EXACTLY two attacks, as a standard action. The former
  // FULL_ATTACK_AFTER_MOVEMENT declaration and the "one less attack than normal" card text are removed; the manual card now states the certified rule.
  assert.deepEqual(meta('Rapid Assault').actionRules, []);
  assert.match(meta('Rapid Assault').combatActions[0].notes, /exactly two attacks as a standard action/);
  assert.doesNotMatch(JSON.stringify(meta('Rapid Assault')), /FULL_ATTACK_AFTER_MOVEMENT|one less attack|after moving/i);
  assert.doesNotMatch(shapeOf('Rapid Assault').join(' '), /movement|one less attack/i);
  assert.match(shapeOf('Rapid Assault').join(' '), /exactly two attacks/);
  // Mounted Combat (Unknown Regions p.27): declaration = Ride vs attack roll to negate a hit; shipped description = DC 20 Ride check as a swift
  // action to spur the mount. The two disagree and no certified shape exists to arbitrate (BLOCKED_DEPENDENCY, not decided here).
  assert.equal(meta('Mounted Combat').reactionRules[0].type, 'NEGATE_MOUNT_OR_RIDER_HIT_WITH_RIDE');
  assert.match(descText('Mounted Combat'), /DC 20 Ride check as a Swift Action to spur/);
  // Aiming Accuracy: the shipped prerequisite line omits the printed "proficient with weapon" prerequisite (certified DESCRIPTION_ERROR).
  assert.doesNotMatch(descText('Aiming Accuracy').split('Effect:')[0], /proficient/i, 'shipped prerequisite line omits proficiency');
  assert.match((shapeOf('Aiming Accuracy') ?? []).join(' '), /\+5/);
  const row = json('data/audits/architecture-census/implementation/feat-mechanical-matrix.json').rows.find((r) => r.name === 'Aiming Accuracy');
  assert.match(row.prerequisites, /proficient with weapon/);
}

// ---- 5. Aiming Accuracy +5: real calculation through the resolver, declared fullRoundAim context (DECLARED_CONTEXT) ----
{
  globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
  globalThis.game = { ...(globalThis.game ?? {}), combat: null };
  (await import('/systems/foundryvtt-swse/scripts/engine/feats/droid-combat-runtime-patches.js')).registerDroidCombatRuntimePatches();
  (await import('/systems/foundryvtt-swse/scripts/engine/feats/core-attack-option-runtime-patches.js')).registerCoreAttackOptionRuntimePatches();
  const R = P.ranged();
  const atk = (feats, opts, extra) => {
    const a = P.makeActor({ feats: feats.map((n) => P.packFeat(n)) });
    const sel = Object.fromEntries(opts.map((o) => [o, true]));
    return Number(P.math.resolveAttackBonus(a, R, null, { combatOptions: sel, attackOptions: sel, ...extra })?.total ?? 0);
  };
  const base = atk([], [], {});
  assert.equal(atk(['Aiming Accuracy'], ['aimingAccuracy'], { aim: true, fullRoundAim: true }) - base, 5, 'full-round aim declared: +5');
  assert.equal(atk(['Aiming Accuracy'], ['aimingAccuracy'], { aim: true }) - base, 0, 'two-swift aim: nothing');
  assert.equal(atk(['Aiming Accuracy'], [], { aim: true, fullRoundAim: true }) - base, 0, 'option not selected: nothing');
  // KNOWN_GAP: "next attack in the following round against that target" is not enforced (no aimed-target state); the table declares the context.
}

// ---- 6. Knock Heads numbers (Legacy Era Campaign Guide p.36): 1d6 + Str mod bludgeoning, DT treated as 5 lower, both stay grabbed ----
{
  const { GrappleFeatActions } = await import('/systems/foundryvtt-swse/scripts/engine/feats/grapple-feat-actions.js');
  const { rulesForFeat } = await import('/systems/foundryvtt-swse/scripts/engine/feats/grapple-feat-normalization-hooks.js');
  const withRules = (actor) => { for (const it of actor.items) it.system = { abilityMeta: { grappleRules: rulesForFeat(it.name) } }; return actor; };
  const holder = withRules(makeGrappler('Holder', ['Multi-Grab', 'Knock Heads']));
  holder.system.attributes.str.mod = 2; // derived Str modifier (Str 14), the field the helper reads
  assert.equal(GrappleFeatActions.canUse(holder, 'Multi-Grab'), true);
  assert.equal(GrappleFeatActions.canUse(withRules(makeGrappler('Plain', ['Multi-Grab'])), 'Knock Heads'), false, 'Knock Heads needs the feat');
  assert.deepEqual(GrappleFeatActions.getKnockHeadsRiders(holder, { successfulGrabCount: 1 }), [], 'two successful grabs required');
  const [rider] = GrappleFeatActions.getKnockHeadsRiders(holder, { successfulGrabCount: 2 });
  assert.equal(rider.damageFormula, '1d6 + 2', 'Str mod +2');
  assert.equal(rider.damageType, 'bludgeoning');
  assert.equal(rider.damageThresholdModifier, -5);
  assert.equal(rider.preserveGrabbedState, true);
  // KNOWN_GAP: no production caller reaches multiGrab/knockHeads (only the declarations name them); the adjacency/two-empty-hands conditions are
  // GM/player assisted. The helper is therefore not a certified entry point until the sheet/combat-action UI gains a caller (interface need).
  const callers = sources.filter((f) => f !== 'scripts/engine/feats/grapple-feat-actions.js' && /\.(multiGrab|knockHeads)\(/.test(text.get(f)));
  assert.deepEqual(callers, []);
}

// ---- 7. Multi-attack arithmetic stays correct (read-only owners; ECG-019/ECG-031 are certification gaps, not calculation defects) ----
{
  const { getDualWeaponPenalty } = await import('/systems/foundryvtt-swse/scripts/combat/multi-attack.js');
  assert.deepEqual([0, 1, 2, 3].map(getDualWeaponPenalty), [-10, -5, -2, 0], 'none -10, DWM I -5, II -2, III 0 (Core Rulebook p.84)');
  assert.deepEqual(shapeOf('Dual Weapon Mastery II'), ['Reduce the two-weapon/double-weapon Full Attack penalty to -2 instead of -10, with proficient weapons.']);
  assert.match(shapeOf('Dual Weapon Mastery I').join(' '), /-5 instead of -10/);
  assert.match(shapeOf('Dual Weapon Mastery III').join(' '), /no attack penalty/i);
}

console.log('F10 action-economy evidence OK');
