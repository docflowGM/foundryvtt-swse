// Phase 5C batch 2c — ATTACK_OPTION fields through the REAL CombatOptionResolver + combat-roll-math (tests/helpers/feat-v2-probes.mjs).
// Certifies only the parts that execute. Forwarded-but-unconsumed fields are asserted as forwarding evidence, not execution:
//  - `defenseModifier` (attacker's own Reflex change) reaches `collectAttackModifiers().defenseModifiers`, which nothing consumes (ECG-016 A);
//  - `oncePer` usage limits are not enforced on attack options (ECG-016 B);
//  - follow-up attacks (`followupAttack`), area extents (`areaBonusSquares`, `autofireAreaSquares`, `areaShape`) and `targetDefenseFlags`
//    are unread (ledger review: ECG-014 parts D/E, hybrid-policy manual area extent).
import assert from 'node:assert/strict';
import * as P from './helpers/feat-v2-probes.mjs';
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };

const opts = (o, v = 1, more = {}) => { const sel = o ? { [o]: v, ...more } : { ...more }; return { combatOptions: sel, attackOptions: sel }; };
const actor = (feats, o = {}) => { const a = P.makeActor({ feats: feats.map((n) => P.packFeat(n)), ...o }); a.system.level = 6; a.system.heroicLevel = 6; return a; };
const atk = (a, w, ctx) => Number(P.math.resolveAttackBonus(a, w, null, ctx)?.total ?? NaN);
const dmg = (a, w, ctx) => P.math.buildDamageFormula(P.math.resolveDamageComposition(a, w, ctx));
const mods = (a, w, ctx) => P.CombatOptionResolver.collectAttackModifiers(a, w, ctx);
const avail = (a, w, ctx, id) => P.CombatOptionResolver.summarizeAttackOptions(a, w, ctx).some((o) => o.id === id);
const M = P.melee(); const R = P.ranged();
const U = { ...P.melee({ unarmed: true, proficiency: 'unarmed', damage: '1d4' }), id: 'unarmed', name: 'Unarmed' };
const HEAVY = P.ranged({ weaponGroup: 'heavy weapons' }); const VEH = P.ranged({ weaponGroup: 'vehicle weapons' });

// Melee Defense (Core p.86): slider value N => -N attack (cap 5 and BAB, ECG-001 resolution). The +N dodge Reflex is forwarded only (ECG-016 A).
{
  const a = actor(['Melee Defense']); const b = actor([]);
  assert.equal(atk(a, M, opts('meleeDefense', 3)), atk(b, M, {}) - 3, 'Melee Defense 3: attack -3');
  assert.equal(atk(a, M, {}), atk(b, M, {}), 'Melee Defense 0: no change');
  // The slider bound min(BAB, 5) is computed for the dialog; the APPLIED modifier uses the raw submitted value (ECG-017, failure-first spec).
  const md = (bab) => P.CombatOptionResolver.summarizeAttackOptions(actor(['Melee Defense'], { bab }), M, {}).find((o) => o.id === 'meleeDefense').max;
  assert.deepEqual([md(2), md(5), md(12)], [2, 5, 5], 'Melee Defense slider bound: min(BAB, 5)');
  assert.equal(avail(a, R, opts('meleeDefense', 3), 'meleeDefense'), false, 'Melee Defense is melee only');
  const d = mods(a, M, opts('meleeDefense', 3)).defenseModifiers;
  assert.deepEqual(d.map(({ target, type, value }) => ({ target, type, value })), [{ target: 'defense.reflex', type: 'dodge', value: 3 }], 'forwarded: +3 dodge Reflex (not applied: ECG-016 A)');
}
// Sniper Shot (KotOR CG p.35): +2 ranged attack; not with heavy or vehicle weapons. -5 Reflex forwarded only (ECG-016 A).
{
  const a = actor(['Sniper Shot']); const b = actor([]);
  assert.equal(atk(a, R, opts('sniperShot')), atk(b, R, {}) + 2, 'Sniper Shot: +2 ranged attack');
  assert.equal(avail(a, HEAVY, opts('sniperShot'), 'sniperShot'), false, 'Sniper Shot: not with heavy weapons');
  assert.equal(avail(a, VEH, opts('sniperShot'), 'sniperShot'), false, 'Sniper Shot: not with vehicle weapons');
  assert.equal(avail(a, M, opts('sniperShot'), 'sniperShot'), false, 'Sniper Shot: ranged only');
  assert.deepEqual(mods(a, R, opts('sniperShot')).defenseModifiers.map((x) => x.value), [-5], 'forwarded: -5 Reflex (not applied: ECG-016 A)');
}
// Tool Frenzy (Scavenger's Guide p.25): +2 on the unarmed/appendage melee attack; not with a true weapon. -2 Reflex forwarded only.
{
  const a = actor(['Tool Frenzy']); const b = actor([]);
  assert.equal(atk(a, U, opts('toolFrenzy')), atk(b, U, {}) + 2, 'Tool Frenzy: +2 attack');
  assert.equal(avail(a, M, opts('toolFrenzy'), 'toolFrenzy'), false, 'Tool Frenzy: true melee weapons are not tools');
  assert.deepEqual(mods(a, U, opts('toolFrenzy')).defenseModifiers.map((x) => x.value), [-2], 'forwarded: -2 Reflex (not applied: ECG-016 A)');
}
// Rebel Military Training (Rebellion Era CG p.30): only with Running Attack selected; +2 dodge Reflex forwarded only.
{
  const a = actor(['Rebel Military Training']);
  assert.equal(avail(a, R, opts('rebelMilitaryTraining'), 'rebelMilitaryTraining'), false, 'requires Running Attack');
  const ctx = opts('rebelMilitaryTraining', 1, { runningAttack: 1 });
  assert.equal(avail(a, R, ctx, 'rebelMilitaryTraining'), true, 'available with Running Attack declared');
  assert.deepEqual(mods(a, R, ctx).defenseModifiers.map(({ type, value }) => ({ type, value })), [{ type: 'dodge', value: 2 }], 'forwarded: +2 dodge Reflex (not applied: ECG-016 A)');
}
// Flèche (Galaxy of Intrigue p.27): while charging, natural 17+ is a critical hit (attacks.js reads criticalThreatNaturalMin). Once per
// encounter is not enforced (ECG-016 B).
{
  const a = actor(['Flèche']);
  assert.equal(mods(a, M, { ...opts('fleche'), charge: true }).criticalThreatNaturalMin, 17, 'Flèche charging: crit on natural 17+');
  assert.equal(avail(a, M, opts('fleche'), 'fleche'), false, 'Flèche requires a declared charge');
  assert.ok(!mods(a, M, opts('fleche')).criticalThreatNaturalMin, 'no charge => no threshold change');
}
// K'thri Training (Galaxy at War p.27): the swift unarmed attack deals base unarmed damage only (no Strength, no half level).
{
  const a = actor(['K\'thri Training'], { str: 2 });
  assert.equal(dmg(a, U, {}), '1d4 + 5', 'fixture: 1d4 + Str 2 + half level 3');
  assert.equal(dmg(a, U, opts('kthriSwiftUnarmedAttack')), '1d4', 'K\'thri swift attack: base unarmed damage only');
  assert.equal(avail(a, M, opts('kthriSwiftUnarmedAttack'), 'kthriSwiftUnarmedAttack'), false, 'K\'thri swift attack: unarmed attacks only');
  // HP-Q4/HP-Q3 (owner, 2026-12-07): the swift action and once-per-round limit are declared for the player/GM and never executed.
  const o = P.packFeat('K\'thri Training').system.abilityMeta.rules.find((r) => r.option === 'kthriSwiftUnarmedAttack');
  assert.equal(o.actionCost, 'swift'); assert.equal(o.oncePer, 'round');
  assert.equal(dmg(a, U, opts('kthriSwiftUnarmedAttack')), dmg(a, U, opts('kthriSwiftUnarmedAttack')), 'selecting twice changes nothing (no tracker)');
}
// K'tara Training (Galaxy at War p.27) mute strike: the follow-up unarmed attack targets Fortitude, only vs a target denied Dex to Reflex.
// The mute condition itself does not execute (ECG-014). The flat-footed +1 die clause is certified in batch 2a.
{
  const a = actor(['K\'tara Training']);
  assert.equal(avail(a, U, opts('ktaraMuteStrike'), 'ktaraMuteStrike'), false, 'requires target denied Dex');
  assert.equal(mods(a, U, { ...opts('ktaraMuteStrike'), targetDeniedDexBonus: true }).targetDefenseType, 'fortitude', 'mute strike vs Fortitude');
}
// Wrruushi Training (Galaxy at War p.28): the unarmed attack targets Fortitude instead of Reflex (attacks.js resolvedDefenseType reads it).
{
  const a = actor(['Wrruushi Training']);
  assert.equal(mods(a, U, opts('wrruushiFortitudeStrike')).targetDefenseType, 'fortitude', 'Wrruushi: vs Fortitude');
  assert.equal(mods(a, U, {}).targetDefenseType ?? null, null, 'not selected => normal defense');
}
// Slammer (Scavenger's Guide p.25): unarmed damage with double the Strength bonus. AUD-RQ-FEA-009 resolved (owner 2026-12-07): a positive
// bonus is doubled; a negative modifier applies once (never doubled). Source discrepancy: the p.23 summary table says triple; the full p.25
// Benefit (authority) says double. The persistent condition is ECG-014 part E; the Crush +1 die Special is undeclared (data gap).
{
  const d = (str, on) => dmg(actor(['Slammer'], { str }), U, on ? opts('slammer') : {});
  assert.equal(d(2, true), '1d4 + 7', 'Slammer Str +2: +4 total Strength');
  assert.equal(d(3, true), '1d4 + 9', 'Slammer Str +3: +6 total Strength');
  assert.equal(d(0, true), '1d4 + 3', 'Slammer Str +0: nothing to double');
  assert.equal(d(2, false), '1d4 + 5', 'not selected => normal damage');
  // AUD-RQ-FEA-009: a negative modifier applies once (the ordinary penalty), never doubled
  assert.equal(d(-1, true), d(-1, false), 'Slammer Str -1: penalty stays -1 (not doubled)');
  assert.equal(d(-1, true), '1d4 + 2', 'Slammer Str -1: 1d4 - 1 + half level 3');
  assert.equal(d(-3, true), d(-3, false), 'Slammer Str -3: penalty applied once');
}
// Gated-but-inert options: availability gates execute; the declared effect is not read (see header).
{
  assert.equal(avail(actor(['Wicked Strike']), M, opts('wickedStrike'), 'wickedStrike'), false, 'Wicked Strike requires Rapid Strike');
  assert.equal(avail(actor(['Wicked Strike']), M, opts('wickedStrike', 1, { rapidStrike: 1 }), 'wickedStrike'), true, 'Wicked Strike with Rapid Strike');
  for (const [feat, w, id, ctx] of [['Grazing Shot', R, 'grazingShot', {}], ['Crossfire', R, 'crossfire', { targetHasSoftCover: true }], ['Spray Shot', P.ranged({ autofire: true, fireMode: 'autofire' }), 'sprayShot', {}], ['Strafe', P.ranged({ autofire: true, fireMode: 'autofire' }), 'strafe', {}], ['Steadying Position', R, 'steadyingPosition', { aim: true, attackerProne: true }]]) {
    const a = actor([feat]); const b = actor([]); const c = { ...opts(id), ...ctx };
    assert.equal(atk(a, w, c), atk(b, w, c), `${feat}: no attack change`);
    assert.equal(dmg(a, w, c), dmg(b, w, c), `${feat}: no damage change`);
  }
}
// Anointed Hunter (Clone Wars CG p.28): +1 on thrown-weapon attacks after a declared move of 2+ squares. The printed type is competence;
// option contributions are untyped (ECG-018 part C). The flag has no live dialog input (ECG-018 part A); the math is certified offline.
{
  const TH = { ...P.ranged({ weaponType: 'thrown', properties: ['thrown'] }), name: 'Throwing Knife' };
  const a = actor(['Anointed Hunter']); const b = actor([]);
  assert.equal(atk(a, TH, { movedAtLeastTwoSquares: true }), atk(b, TH, {}) + 1, 'Anointed Hunter: +1 thrown after declared 2+ squares');
  assert.equal(atk(a, TH, {}), atk(b, TH, {}), 'no declared move => nothing');
  assert.equal(atk(a, R, { movedAtLeastTwoSquares: true }), atk(b, R, {}), 'non-thrown => nothing');
}
// Precise Shot (Core p.87): executes through the name-keyed check in combat-roll-math (not its declared suppresses flag; ECG-018 part B).
{
  assert.equal(atk(actor([]), R, { firingIntoMelee: true }), atk(actor([]), R, {}) - 5, 'fixture: firing into melee -5');
  assert.equal(atk(actor(['Precise Shot']), R, { firingIntoMelee: true }), atk(actor([]), R, {}), 'Precise Shot removes the -5');
}
// Heavy Hitter (Unknown Regions p.26): context.attackMarginDividedBy5 is supplied by no code, so the margin damage never applies (ECG-018 C).
{
  const VW = { ...P.ranged({ weaponGroup: 'vehicle weapon' }), name: 'Laser Cannon' };
  assert.equal(dmg(actor(['Heavy Hitter']), VW, {}), dmg(actor([]), VW, {}), 'Heavy Hitter: no margin input => no extra damage (gap, not certification)');
}
// Sniper (Core p.88): runtime middleware (sniper-runtime-patches.js) offsets the soft-cover bonus on ranged attacks. Registered here in a
// test process only, to show the offset arithmetic and its single-source requirement (ECG-018 part B).
{
  const { registerSniperRuntimePatches } = await import('/systems/foundryvtt-swse/scripts/engine/feats/sniper-runtime-patches.js');
  registerSniperRuntimePatches();
  assert.equal(atk(actor(['Sniper']), R, { softCover: true }), atk(actor([]), R, { softCover: true }) + 5, 'Sniper: +5 attack offset with soft cover (defense +5 must come from options.coverBonus)');
  assert.equal(atk(actor(['Sniper']), R, {}), atk(actor([]), R, {}), 'Sniper: no soft cover => nothing');
  assert.equal(atk(actor(['Sniper']), M, { softCover: true }), atk(actor([]), M, { softCover: true }), 'Sniper: ranged only');
}
// Pistoleer (Galaxy at War p.25) hold-out opening shot: +2 with a Hold-Out Blaster against a target that has not yet acted (declared;
// HP-Q1 makes the declaration authoritative; no live dialog input yet, ECG-018 part A). Duplicate-application guard: the production
// pistoleer middleware no longer adds a second +2 when the pack ATTACK_OPTION is declared; legacy copies without it keep the middleware +2.
{
  const { registerPistoleerRuntimePatches } = await import('/systems/foundryvtt-swse/scripts/engine/feats/pistoleer-runtime-patches.js');
  registerPistoleerRuntimePatches();
  const HO = { ...P.ranged({ damage: '3d4' }), name: 'Hold-Out Blaster Pistol' };
  const b = actor([]);
  assert.equal(atk(actor(['Pistoleer']), HO, { targetHasNotActed: true }), atk(b, HO, {}) + 2, 'Pistoleer hold-out vs not-yet-acted: +2 exactly once (pack option + middleware guarded)');
  assert.equal(atk(actor(['Pistoleer']), HO, {}), atk(b, HO, {}), 'target has acted / not declared => nothing');
  assert.equal(atk(actor(['Pistoleer']), R, { targetHasNotActed: true }), atk(b, R, { targetHasNotActed: true }) + atk(actor(['Pistoleer']), R, {}) - atk(b, R, {}), 'regular blaster pistol: no hold-out bonus');
  const legacy = P.packFeat('Pistoleer'); legacy.system = { ...legacy.system, abilityMeta: { ...legacy.system.abilityMeta, rules: (legacy.system.abilityMeta?.rules ?? []).filter((r) => r.type !== 'ATTACK_OPTION') } };
  const la = P.makeActor({ feats: [legacy] }); la.system.level = 6; la.system.heroicLevel = 6;
  assert.equal(atk(la, HO, { targetHasNotActed: true }), atk(b, HO, {}) + 2, 'legacy copy without the declaration: middleware +2 preserved (once)');
}
// Pistoleer weapon properties execute through the same middleware (the resolver's WEAPON_PROPERTY_OVERRIDE case reads property/key/flag,
// not the pack's addProperty/removeProperty; ECG-018 part B): Blaster Pistol is Accurate (no short-range penalty); Hold-Out unaffected.
{
  const BP = { ...P.ranged(), name: 'Blaster Pistol' }; const HO = { ...P.ranged(), name: 'Hold-Out Blaster Pistol' };
  const s = { rangeBand: 'short' };
  assert.equal(atk(actor(['Pistoleer']), BP, s), atk(actor([]), BP, s) + 2, 'Pistoleer: Blaster Pistol ignores the short-range -2 (Accurate)');
  assert.equal(atk(actor(['Pistoleer']), HO, s), atk(actor([]), HO, s), 'Pistoleer: Hold-Out is not made Accurate');
}
// Maniacal Charge (Unknown Regions p.27): the option's targetDefenseType "reflexDeniedDex" is forwarded, but attacks.js normalizeDefenseKey
// maps any unknown key to plain "reflex", so the target keeps its Dex bonus (ECG-014 part E). Forwarding evidence only.
assert.equal(mods(actor(['Maniacal Charge']), M, { ...opts('maniacalCharge'), charge: true }).targetDefenseType, 'reflexdenieddex', 'Maniacal Charge: unknown defense key forwarded (normalizes to reflex downstream)');
console.log('feat-b2c-attack-option-fields OK');
