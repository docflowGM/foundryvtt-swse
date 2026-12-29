// Phase 5C batch 4 — Second Wind feat family through the REAL authority chain:
//   MetaResourceFeatResolver.getSecondWindRules (reads abilityMeta.resourceRules.secondWind from the shipped pack records)
//   -> ActorEngine.applySecondWind (damage-condition-orchestration.applySecondWindImpl) -> SecondWindRules (eligibility, uses, healing,
//   condition recovery). ActorEngine.updateActor is recorded, not executed. Printed rules: data/canonical/feats.json canonicalRulesShape.
// second-wind-rider-runtime-patches.js and second-wind-feat-normalization-hooks.js are NOT registered in production (no call site), so
// they are deliberately not loaded here.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import * as P from './helpers/feat-v2-probes.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() { return true; } };
// The REAL ActorEngine is loaded by file URL (the /systems/ path maps to the shim's fake engine, as in actor-engine-edge-recover-economy).
const { ActorEngine } = await import(new URL('../scripts/governance/actor-engine/actor-engine.js', import.meta.url).href);
const { MetaResourceFeatResolver: M } = await import('/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js');

const writes = [];
ActorEngine.updateActor = async (actor, data) => { writes.push(JSON.parse(JSON.stringify(data))); return actor; };
ActorEngine.updateActorFlags = async (actor, scope, key, value) => { actor.flags[scope] = { ...(actor.flags[scope] ?? {}), [key]: JSON.parse(JSON.stringify(value)) }; };
const COMBAT = { id: 'c1', started: true, combatants: [] };
const mk = (feats, { hp = 20, max = 60, con = 14, ct = 0, uses = 1, flags = {}, swift = true, inCombat = false } = {}) => {
  const items = feats.map((n, i) => ({ id: `f${i}`, type: 'feat', name: n, system: P.packFeat(n).system }));
  items.get = (id) => items.find((x) => x.id === id);
  const a = { id: 'a1', name: 'A', type: 'character', items, flags: { 'foundryvtt-swse': { ...flags } },
    system: { heroicLevel: 6, level: 6, hp: { value: hp, max }, secondWind: { uses }, conditionTrack: { current: ct },
      derived: { attributes: { con: { total: con, mod: Math.floor((con - 10) / 2) } } }, defenses: { fortitude: { classBonus: 0 } } },
    getFlag: (s, k) => a.flags['foundryvtt-swse'][k], setFlag: async (s, k, v) => { a.flags['foundryvtt-swse'][k] = v; }, unsetFlag: async (s, k) => { delete a.flags['foundryvtt-swse'][k]; } };
  // FC-085 (P5C-RATCHET-AMEND-27): the in-combat swift action comes from the V2 action-economy tracker flag (not a combatant resource), and Second Wind
  // is taken on the character's own turn, so the actor is the current combatant.
  a.flags['foundryvtt-swse'].actionEconomy = { combatId: 'c1', turnState: { remaining: { standard: swift ? 1 : 0, move: swift ? 1 : 0, swift: swift ? 1 : 0 }, degraded: { standard: 0, move: 0, swift: 0 }, fullRoundUsed: false, history: [] } };
  const me = { id: 'k1', actor: a };
  globalThis.game = { ...(globalThis.game ?? {}), user: { isGM: false }, combat: inCombat ? { ...COMBAT, combatants: [me], combatant: me } : null };
  return a;
};
const sw = async (feats, o = {}, opts = {}) => { writes.length = 0; const a = mk(feats, o); const r = await ActorEngine.applySecondWind(a, opts); return { r, w: writes[0] ?? null, a }; };

// Baseline (Core): heal max(1/4 max HP, Con score); only at or below half HP; once per encounter; swift action.
{
  const { r, w } = await sw([]);
  assert.equal(r.success, true); assert.equal(r.healed, 15, 'baseline: max(60/4=15, Con 14) = 15');
  assert.equal(w['system.conditionTrack.current'], undefined, 'baseline: no condition recovery');
  assert.equal((await sw([], { hp: 31 })).r.success, false, 'baseline: refused above half HP');
  assert.equal((await sw([], { inCombat: true, flags: { secondWindEncounterUsed: 'c1' } })).r.success, false, 'baseline: once per encounter');
  assert.equal((await sw([], { inCombat: true, swift: false })).r.success, false, 'baseline: needs a swift action in combat');
}
// Fast Surge (REGC p.29): catch a second wind as a free action instead of a swift action.
{
  assert.equal(M.getSecondWindRules(mk(['Fast Surge'])).freeAction, true);
  assert.equal((await sw(['Fast Surge'], { inCombat: true, swift: false })).r.success, true, 'Fast Surge: no swift action required');
}
// Vitality Surge (REGC p.30): may catch a second wind above one-half maximum HP.
{
  const { r } = await sw(['Vitality Surge'], { hp: 45 });
  assert.equal(r.success, true, 'Vitality Surge: allowed above half HP'); assert.equal(r.healed, 15);
  assert.equal((await sw(['Vitality Surge'], { hp: 50 })).r.newHP, 60, 'healing still capped at max HP (50 + 15 -> 60)');
}
// Unstoppable Combatant (REGC p.30): more than one second wind per encounter.
{
  assert.equal((await sw(['Unstoppable Combatant'], { inCombat: true, flags: { secondWindEncounterUsed: 'c1' } })).r.success, true, 'Unstoppable Combatant: second use in the same encounter');
}
// Recovering Surge (REGC p.30): +1 step on the condition track whenever you catch a second wind.
{
  assert.equal((await sw(['Recovering Surge'], { ct: 2 })).w['system.conditionTrack.current'], 1, 'Recovering Surge: CT 2 -> 1');
  assert.equal((await sw(['Recovering Surge'], { ct: 0 })).w['system.conditionTrack.current'], 0, 'Recovering Surge: never below the top of the track');
  assert.equal((await sw([], { ct: 2 })).w['system.conditionTrack.current'], undefined, 'without the feat: no condition change');
}
// Resurgent Vitality (REGC p.35): additional HP equal to twice the Constitution bonus, minimum 2.
{
  assert.equal((await sw(['Resurgent Vitality'], { con: 16 })).r.healed, 16 + 6, 'Con 16 (+3): max(15, 16) + 6 = 22');
  assert.equal((await sw(['Resurgent Vitality'], { con: 10 })).r.healed, 15 + 2, 'Con 10 (+0): minimum +2');
  assert.equal((await sw(['Resurgent Vitality'], { con: 8 })).r.healed, 15 + 2, 'Con 8 (-1): minimum +2 (no penalty)');
}
// Forceful Recovery (GoI p.27): whenever you catch a second wind, return one expended Force power to your suite (player chooses).
{
  const { r, a } = await sw(['Forceful Recovery']);
  assert.equal(r.success, true);
  assert.ok(a.flags['foundryvtt-swse'].forcefulRecoveryPending, 'Forceful Recovery: a pending recovery is recorded for the Force tab');
  assert.equal(M.getForcefulRecoveryPending(a).source, 'Forceful Recovery');
  assert.equal((await sw([])).a.flags['foundryvtt-swse'].forcefulRecoveryPending, undefined, 'no pending recovery without the feat');
}
// Resurgence (S&V p.24): the rules resolver grants a bonus move action (detailed Benefit, not the table's swift action); the write targets
// system.actions.moveAction, which no action-economy reader consumes (pinned; the move action itself is table-tracked).
{
  assert.equal(M.getSecondWindRules(mk(['Resurgence'])).grantMoveActionOnUse, true);
  const { r, w } = await sw(['Resurgence']);
  assert.equal(r.grantedMoveAction, true); assert.equal(w['system.actions.moveAction'], 1, 'Resurgence: write pinned (unread field)');
}
// Impetuous Move (S&V p.23): optional half healing + half-speed move. Pinned: no caller can pass the selection, so full healing applies.
{
  assert.equal(M.getSecondWindRules(mk(['Impetuous Move'])).halfHealingForMovement, true);
  assert.equal((await sw(['Impetuous Move'], {}, { impetuousMove: true })).r.healed, 7, 'with the selection: half healing (15 -> 7)');
  assert.equal((await sw(['Impetuous Move'])).r.healed, 15, 'without the selection (every production caller): full healing');
}
// Regenerative Healing (REGC p.34). Pinned: immediate healing is NOT suppressed, and the delayed-healing flag has no consumer.
{
  const { r, a } = await sw(['Regenerative Healing']);
  assert.equal(r.healed, 15, 'pinned: immediate healing still applied');
  assert.equal(a.flags['foundryvtt-swse'].delayedSecondWindHealing.amountPerTurn, 5, 'pinned: delayed-healing flag recorded (no consumer)');
}
console.log('feat-b4-second-wind-family OK');
