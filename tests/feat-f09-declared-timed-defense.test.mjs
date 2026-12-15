// F09 (defense family) -- declared-context timed defense bonuses through the ECG-025 part A applier (scripts/engine/feats/timed-defense-bonuses.js).
// Printed rules (certified canonicalRulesShape in data/canonical/feats.json):
//   Increased Resistance (Rebellion Era CG p.34): after an attack or skill check against your Fortitude Defense fails to equal or exceed it, +2 circumstance Fortitude until the start of your next turn.
//   Bothan Will (Rebellion Era CG p.31): the same for Will Defense (+2 circumstance, until the start of your next turn).
//   Brilliant Defense (Galaxy of Intrigue p.25): once per encounter, as a reaction, add your Intelligence modifier to Reflex Defense until the start of your next turn.
//   Indomitable Personality (Galaxy of Intrigue p.28): once per encounter, as a reaction, add your Charisma modifier to Will Defense until the end of your next turn.
// Category: DECLARED_CONTEXT. The player/GM declares the circumstance (failed check, reaction used); the engine applies the typed number once, expires it on the
// owner's turn lifecycle and spends the encounter use. Reads the canonical declarations directly (packs are regenerated centrally).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader();
installFoundryShimGlobals();

const { DefenseCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/defense-calculator.js');
const { ModifierEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { EffectIntentEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/effect-intent-engine.js');
const T = await import('/systems/foundryvtt-swse/scripts/engine/feats/timed-defense-bonuses.js');

const canon = JSON.parse(fs.readFileSync('data/canonical/feats.json', 'utf8')).identities;
const meta = (name) => canon.find((i) => i.displayName === name).production.legacySystemCapture.abilityMeta;
const featItem = (id, name) => ({ id, name, type: 'feat', system: { abilityMeta: meta(name) } });

// declarations carry the printed numbers
const decl = (name) => meta(name).conditionalDefenseBonuses;
assert.deepEqual(decl('Increased Resistance').map((e) => [e.targets, e.value, e.bonusType, e.duration]), [[['defense.fortitude'], 2, 'circumstance', 'untilStartOfNextTurn']]);
assert.deepEqual(decl('Bothan Will').map((e) => [e.targets, e.value, e.bonusType, e.duration]), [[['defense.will'], 2, 'circumstance', 'untilStartOfNextTurn']]);
assert.deepEqual(decl('Brilliant Defense').map((e) => [e.targets, e.valueFromAbility, e.duration, e.oncePer]), [[['defense.reflex'], 'int', 'untilStartOfNextTurn', 'encounter']]);
assert.deepEqual(decl('Indomitable Personality').map((e) => [e.targets, e.valueFromAbility, e.duration, e.oncePer]), [[['defense.will'], 'cha', 'untilEndOfNextTurn', 'encounter']]);

let seq = 0;
const flagStore = new Map();
function actor(items = [], { int = 10, cha = 10, dex = 10 } = {}) {
  const a = { id: `a${++seq}`, type: 'character', items, effects: [], flags: {},
    system: { attributes: { dex: { base: dex }, int: { base: int }, cha: { base: cha }, wis: { base: 10 } }, abilities: {}, defenses: {}, conditionTrack: { current: 0 } } };
  a.getFlag = (s, k) => flagStore.get(`${a.id}:${s}:${k}`);
  a.setFlag = async (s, k, v) => { flagStore.set(`${a.id}:${s}:${k}`, v); return a; };
  return a;
}
const created = [];
ActorEngine.createActiveEffects = async (a, data) => { for (const d of data) { const e = { ...d, id: `e${++seq}x` }; created.push(e); a.effects.push(e); } return data; };
const defs = async (a) => { const m = await ModifierEngine.aggregateAll(a); return DefenseCalculator.calculate(a, [], { adjustments: { ref: m['defense.reflex'], fort: m['defense.fortitude'], will: m['defense.will'] } }, {}); };
globalThis.game = { ...(globalThis.game ?? {}), combat: { started: true, id: 'c1', round: 1, turn: 0 }, user: { isGM: false, id: 'u1' } };

// 1. Increased Resistance: nothing before the declaration, +2 circumstance Fortitude after it, once, only Fortitude, source recorded.
{
  const a = actor([featItem('i1', 'Increased Resistance')]);
  const base = await defs(a);
  assert.equal((await T.applyTimedDefenseBonuses(a, 'attackOrCheckFailedAgainstWill')).applied.length, 0, 'a different circumstance triggers nothing');
  const r = await T.applyTimedDefenseBonuses(a, 'attackOrCheckFailedAgainstFortitude', { source: 'player-declared' });
  assert.equal(r.applied.length, 1);
  const e = created.at(-1).flags['foundryvtt-swse'];
  assert.equal(e.effectIntent.duration, 'until-start-next-turn');
  assert.equal(e.effectIntent.bonusType, 'circumstance');
  assert.equal(e.timedDefense.source, 'player-declared');
  const d = await defs(a);
  assert.equal(d.fortitude.total - base.fortitude.total, 2);
  assert.equal(d.will.total, base.will.total); assert.equal(d.reflex.total, base.reflex.total);
  const again = await T.applyTimedDefenseBonuses(a, 'attackOrCheckFailedAgainstFortitude', { source: 'verified' });
  assert.equal(again.applied.length, 0, 'a second declaration does not stack'); assert.equal(again.skipped[0].reason, 'already-active');
  assert.equal((await defs(a)).fortitude.total - base.fortitude.total, 2);
  // gm-confirmed needs real GM authority
  const b = actor([featItem('i2', 'Increased Resistance')]);
  assert.equal((await T.applyTimedDefenseBonuses(b, 'attackOrCheckFailedAgainstFortitude', { source: 'gm-confirmed' })).reason, 'gm-authority-required');
  { const prev = globalThis.game.user; globalThis.game.user = { id: 'gm1', isGM: true };
    try { assert.equal((await T.applyTimedDefenseBonuses(b, 'attackOrCheckFailedAgainstFortitude', { source: 'gm-confirmed' })).applied.length, 1); } finally { globalThis.game.user = prev; } }
  // without the feat nothing exists to apply
  assert.equal((await T.applyTimedDefenseBonuses(actor([]), 'attackOrCheckFailedAgainstFortitude')).applied.length, 0);
}

// 2. Bothan Will: +2 circumstance Will until the start of the next turn.
{
  const a = actor([featItem('b1', 'Bothan Will')]);
  const base = await defs(a);
  assert.equal((await T.applyTimedDefenseBonuses(a, 'attackOrCheckFailedAgainstWill')).applied.length, 1);
  assert.equal((await defs(a)).will.total - base.will.total, 2);
  // typed stacking itself is the shared ModifierEngine authority (covered by tests/ecg-025a-timed-defense-bonuses.test.mjs); nothing here stacks by hand
}

// 3. Brilliant Defense: + Intelligence modifier to Reflex, once per encounter, a non-positive modifier adds nothing and does not spend the use.
{
  const zero = actor([featItem('d0', 'Brilliant Defense')], { int: 10 });
  const rz = await T.applyTimedDefenseBonuses(zero, 'reactionBrilliantDefense');
  assert.equal(rz.applied.length, 0, 'Int modifier 0: nothing to add');
  const a = actor([featItem('d1', 'Brilliant Defense')], { int: 16 });
  const base = await defs(a);
  const r = await T.applyTimedDefenseBonuses(a, 'reactionBrilliantDefense', { source: 'player-declared' });
  assert.equal(r.applied.length, 1);
  assert.equal(r.applied[0].value, 3, 'Int 16 -> +3');
  assert.equal((await defs(a)).reflex.total - base.reflex.total, 3);
  assert.equal((await defs(a)).will.total, base.will.total);
  // second encounter use is refused even after the first effect has expired
  a.effects.length = 0;
  const second = await T.applyTimedDefenseBonuses(a, 'reactionBrilliantDefense');
  assert.equal(second.applied.length, 0); assert.equal(second.skipped[0].reason, 'encounter-use-spent');
  // a new encounter restores it
  globalThis.game.combat = { started: true, id: 'c2', round: 1, turn: 0 };
  assert.equal((await T.applyTimedDefenseBonuses(a, 'reactionBrilliantDefense')).applied.length, 1, 'new encounter: available again');
  globalThis.game.combat = { started: true, id: 'c1', round: 1, turn: 0 };
}

// 4. Indomitable Personality: + Charisma modifier to Will, expires at the END of the owner's next turn (owner-turn lifecycle, phase end), once per encounter.
{
  const a = actor([featItem('p1', 'Indomitable Personality')], { cha: 14 });
  const base = await defs(a);
  const r = await T.applyTimedDefenseBonuses(a, 'reactionIndomitablePersonality');
  assert.equal(r.applied[0].value, 2);
  assert.equal((await defs(a)).will.total - base.will.total, 2);
  const eff = created.at(-1).flags['foundryvtt-swse'];
  assert.equal(eff.effectIntent.duration, 'until-end-next-turn');
  const life = EffectIntentEngine.getLifecycle(created.at(-1));
  assert.equal(life.turnOwnerActorId, a.id, 'timed by the owner\'s own turn slot');
  assert.equal(life.phase, 'end', 'lasts through the owner\'s next turn rather than expiring when it begins');
  // Brilliant Defense stays start-of-next-turn (no owner-turn override)
  const b = actor([featItem('d2', 'Brilliant Defense')], { int: 14 });
  await T.applyTimedDefenseBonuses(b, 'reactionBrilliantDefense');
  assert.equal(EffectIntentEngine.getLifecycle(created.at(-1)).phase, undefined);
  assert.equal((await T.applyTimedDefenseBonuses(actor([featItem('p2', 'Indomitable Personality')], { cha: 6 }), 'reactionIndomitablePersonality')).applied.length, 0, 'negative Cha modifier adds nothing');
}

// 5. The ability-modifier reader (pure)
assert.equal(T.readAbilityModifier(actor([], { int: 18 }), 'int'), 4);
assert.equal(T.readAbilityModifier({ system: { derived: { attributes: { cha: { mod: 5 } } } } }, 'cha'), 5);
assert.equal(T.readAbilityModifier(actor([]), 'luck'), null);
console.log('feat-f09-declared-timed-defense OK');
