import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// ECG-025 part A (P5C-RATCHET-AMEND-06): timed defense bonuses. Printed rules: Wary Defender (Clone Wars CG p.32), Resolute Stance (Galaxy of
// Intrigue p.28), Moving Target (Rebellion Era CG p.29). The applier turns a declared circumstance into the existing lifecycle-stamped EffectIntent;
// ModifierEngine stacks it by type; DefenseCalculator must strip the dodge share when flat-footed.
registerFoundryPathLoader();
installFoundryShimGlobals();

const { DefenseCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/defense-calculator.js');
const { ModifierEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const T = await import('/systems/foundryvtt-swse/scripts/engine/feats/timed-defense-bonuses.js');

const cdb = (targets, value, bonusType, flag, duration) => ({ type: 'CONDITIONAL_DEFENSE_BONUS', targets, value, bonusType, requiresContextFlags: [flag], ...(duration ? { duration } : {}) });
const feat = (id, name, list) => ({ id, name, type: 'feat', system: { abilityMeta: { conditionalDefenseBonuses: list } } });
const WARY = feat('f1', 'Wary Defender', [cdb(['defense.fortitude', 'defense.will'], 2, 'competence', 'fightingDefensively', 'untilStartOfNextTurn')]);
const RESOLUTE = feat('f2', 'Resolute Stance', [cdb(['defense.will'], 2, 'morale', 'fightingDefensively', 'untilStartOfNextTurn'), cdb(['defense.will'], 5, 'morale', 'fightingDefensivelyNoAttacks', 'untilStartOfNextTurn')]);
const MOVING = feat('f3', 'Moving Target', [cdb(['defense.reflex'], 1, 'dodge', 'movedAtLeast3SquaresThisTurn', 'untilStartOfNextTurn')]);

let seq = 0;
function actor(items = [], effects = []) {
  return { id: `a${++seq}`, type: 'character', items, effects, system: { attributes: { dex: { base: 20 }, wis: { base: 10 } }, abilities: {}, defenses: {}, conditionTrack: { current: 0 } } };
}
const created = [];
ActorEngine.createActiveEffects = async (a, data) => { for (const d of data) { const e = { ...d, id: `e${++seq}x` }; created.push(e); a.effects.push(e); } return data; };
const asUser = async (isGM, fn) => { globalThis.game = globalThis.game ?? {}; const prev = globalThis.game.user; globalThis.game.user = { id: 'u1', isGM }; try { return await fn(); } finally { globalThis.game.user = prev; } };
const total = async (a, key) => { const m = await ModifierEngine.aggregateAll(a); return { m, d: await DefenseCalculator.calculate(a, [], { adjustments: { ref: m['defense.reflex'], fort: m['defense.fortitude'], will: m['defense.will'] } }, {}) }; };

// 1. Wary Defender: +2 competence Fort and Will, two effects, source recorded, expires at the owner's next turn start.
{
  const a = actor([WARY]);
  const r = await T.applyTimedDefenseBonuses(a, 'fightingDefensively', { source: 'verified' });
  assert.equal(r.applied.length, 2);
  const intent = created[0].flags['foundryvtt-swse'].effectIntent;
  assert.equal(intent.duration, 'until-start-next-turn');
  assert.equal(intent.bonusType, 'competence');
  assert.equal(created[0].flags['foundryvtt-swse'].timedDefense.source, 'verified');
  const { d } = await total(a);
  assert.equal(d.fortitude.total, 12 + 0, 'fort 10 + con 0 + 2 competence');
  assert.equal(d.will.total, 12, 'will 10 + 2 competence');
  // idempotent: a verified and a declared context for the same circumstance cannot double up
  const again = await T.applyTimedDefenseBonuses(a, 'fightingDefensively', { source: 'player-declared' });
  assert.equal(again.applied.length, 0);
  assert.equal(again.skipped.length, 2);
  assert.equal(created.length, 2);
}

// 2. Typed stacking: competence from another source does not stack with Wary Defender's competence.
{
  created.length = 0;
  const a = actor([WARY]);
  a.effects.push({ id: 'x', name: 'other', disabled: false, flags: { 'foundryvtt-swse': { effectIntent: { category: 'defense', target: 'will', operation: 'increase', amount: 3, bonusType: 'competence', application: 'always', scope: 'self', transfer: true } } } });
  await T.applyTimedDefenseBonuses(a, 'fightingDefensively', { source: 'verified' });
  const { d } = await total(a);
  assert.equal(d.will.total, 13, 'only the higher competence (+3) applies');
}

// 3. Resolute Stance (owner ruling ECG-025A-001): +2 morale with the Fight Defensively action (until the start of the next turn), the conditional +5
//    supersedes it (same type, never +7), and an interrupted no-attacks condition retracts the +5 so no invalid +5 stays active.
{
  created.length = 0;
  const a = actor([RESOLUTE]);
  const first = await T.applyTimedDefenseBonuses(a, 'fightingDefensively', { source: 'verified' });
  assert.equal(first.applied.length, 1);
  assert.equal(created[0].flags['foundryvtt-swse'].effectIntent.duration, 'until-start-next-turn', '+2 uses the stance lifecycle');
  assert.equal((await total(a)).d.will.total, 12, '+2 morale to Will');
  const r = await T.applyTimedDefenseBonuses(a, 'fightingDefensivelyNoAttacks', { source: 'player-declared' });
  assert.equal(r.applied.length, 1);
  assert.equal((await total(a)).d.will.total, 15, '+5 supersedes +2 (same type): 15, never 17');
  // attacking afterwards breaks the no-attacks condition: the +5 is retracted, the +2 remains
  ActorEngine.deleteActiveEffects = async (act, ids) => { act.effects = act.effects.filter((e) => !ids.includes(e.id)); };
  await T.handleAttackResolved({ attacker: a });
  assert.equal(a.effects.length, 1, 'only the +2 remains');
  assert.equal((await total(a)).d.will.total, 12, 'back to +2 after the +5 is retracted');
  await T.handleAttackResolved({ attacker: a });
  assert.equal(a.effects.length, 1, 'idempotent');
}

// 4. Moving Target: +1 dodge Reflex; flat-footed loses the dodge bonus with the Dexterity bonus (failure-first: flat-footed was 11 before the fix).
{
  created.length = 0;
  const a = actor([MOVING]);
  await asUser(true, () => T.applyTimedDefenseBonuses(a, 'movedAtLeast3SquaresThisTurn', { source: 'gm-confirmed' }));
  const { d } = await total(a);
  assert.equal(d.reflex.total, 16, '10 + dex 5 + 1 dodge');
  assert.equal(d.flatFooted.total, 10, 'flat-footed loses Dex bonus AND the dodge bonus');
}

// 4b. gm-confirmed needs a real GM, read from the authenticated game context: a caller-supplied isGM option (spoof) is ignored in both directions.
{
  created.length = 0;
  const denied = await asUser(false, () => T.applyTimedDefenseBonuses(actor([MOVING]), 'movedAtLeast3SquaresThisTurn', { source: 'gm-confirmed' }));
  assert.equal(denied.reason, 'gm-authority-required');
  assert.equal(created.length, 0);
  const spoofed = await asUser(false, () => T.applyTimedDefenseBonuses(actor([MOVING]), 'movedAtLeast3SquaresThisTurn', { source: 'gm-confirmed', isGM: true }));
  assert.equal(spoofed.reason, 'gm-authority-required', 'a spoofed isGM:true option does not grant GM authority to a non-GM user');
  assert.equal(created.length, 0, 'the spoofed call creates no effect');
  assert.equal((await asUser(true, () => T.applyTimedDefenseBonuses(actor([MOVING]), 'movedAtLeast3SquaresThisTurn', { source: 'gm-confirmed', isGM: false }))).applied.length, 1, 'a real GM is not downgraded by an isGM:false option');
}

// 5. Rejections: unknown source, no actor, disabled feat, wrong circumstance.
{
  created.length = 0;
  assert.equal((await T.applyTimedDefenseBonuses(actor([WARY]), 'fightingDefensively', { source: 'guess' })).applied.length, 0);
  assert.equal((await T.applyTimedDefenseBonuses(null, 'fightingDefensively')).applied.length, 0);
  const off = { ...WARY, system: { ...WARY.system, disabled: true } };
  assert.equal((await T.applyTimedDefenseBonuses(actor([off]), 'fightingDefensively')).applied.length, 0);
  assert.equal((await T.applyTimedDefenseBonuses(actor([WARY]), 'movedAtLeast3SquaresThisTurn')).applied.length, 0);
  assert.equal(created.length, 0);
}

// 6. Stance hook: only the verified Fight Defensively stance effect created by this user triggers it.
{
  created.length = 0;
  globalThis.game.user = { id: 'u1' };
  const a = actor([WARY]); a.documentName = 'Actor';
  await T.handleStanceEffectCreated({ parent: a, flags: { 'foundryvtt-swse': { combatAction: 'total-defense' } } }, {}, 'u1');
  await T.handleStanceEffectCreated({ parent: a, flags: { 'foundryvtt-swse': { combatAction: 'fighting-defensively' } } }, {}, 'other');
  assert.equal(created.length, 0);
  await T.handleStanceEffectCreated({ parent: a, flags: { 'foundryvtt-swse': { combatAction: 'fighting-defensively' } } }, {}, 'u1');
  assert.equal(created.length, 2);
  assert.equal(created[0].flags['foundryvtt-swse'].timedDefense.source, 'verified');
}
console.log('ecg-025a timed defense bonuses OK');
