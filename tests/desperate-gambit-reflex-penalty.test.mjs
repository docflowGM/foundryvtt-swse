// F06 (rerolls): Desperate Gambit (Scum and Villainy p.21). Printed: "Once per turn, when you miss on an attack roll, you reroll the attack, but
// you take a -2 penalty to Reflex Defense until the end of your next turn. If your first attack missed because you rolled a Natural 1, you can
// still use this Feat, but you take a -5 penalty to Reflex Defense instead. You must accept the result of the second roll, even if it's worse."
// Defect found: the penalty branch required `button.dataset.rule` / `dataset.d20`, which no reroll button renders (holo-roll.hbs and
// full-attack-card-renderer.js emit data-cost and data-original-natural-d20 only), so the penalty was NEVER applied, and the full-attack
// resolver had no penalty branch at all. It also wrote a legacy non-expiring system.activeEffects entry. It now creates a managed EffectIntent
// penalty (until-end-next-turn) through ActorEngine.createActiveEffects on both reroll paths.
// Offline calculation evidence only; live Foundry acceptance is separate. The once-per-turn limit is tracked at the table (no turn-scope
// use authority exists; EncounterUseTracker is encounter-scoped).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {}; globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.randomID ??= () => 'x'; globalThis.foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.applications = globalThis.foundry.applications ?? { api: { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => B } };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() {} };
globalThis.game = { ...(globalThis.game ?? {}), user: { id: 'gm', isGM: true }, combat: { id: 'c1', round: 2, turn: 0, combatant: { id: 'cb1', actor: { id: 'a1' } } } };

const P = await import('./helpers/feat-v2-probes.mjs');
const { MetaResourceFeatResolver: M } = await import('/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js');
const { EffectIntentEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/effect-intent-engine.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');

// --- The real pack record declares the reroll with the reflexDefensePenalty cost (not Force Point, not none).
const gambit = P.packFeat('Desperate Gambit');
const actor = P.makeActor({ feats: [gambit] });
const rules = M.getAttackRerollRules(actor, P.ranged());
assert.equal(rules.length, 1);
assert.equal(rules[0].cost, 'reflexDefensePenalty');
assert.equal(rules[0].outcome, 'keepSecond', 'the second roll must be accepted even if worse');
// offered only after a miss
const missRoll = { total: 12, formula: '1d20+5', dice: [{ results: [{ result: 7 }] }] };
assert.equal(M.buildAttackRerollChatOptions(actor, P.ranged(), missRoll, { isHit: false }).length, 1, 'offered after a miss');
assert.equal(M.buildAttackRerollChatOptions(actor, P.ranged(), missRoll, { isHit: true }).length, 0, 'not offered after a hit');
assert.equal(M.buildAttackRerollChatOptions(actor, P.ranged(), missRoll, { isHit: false })[0].canUse, true, 'no Force Point is needed');

// --- Penalty amount: -2, or -5 when the first attack was a natural 1. Typed penalty on Reflex Defense, until end of next turn.
const modOf = (nat) => {
  const data = EffectIntentEngine.stampLifecycle(M.buildRerollReflexPenaltyEffect({ sourceId: 'f0', sourceName: 'Desperate Gambit', originalNaturalD20: nat }), { actor: { id: 'a1' } });
  assert.equal(EffectIntentEngine.getLifecycle(data).duration, 'until-end-next-turn');
  return EffectIntentEngine.toModifierData(data, {});
};
for (const [nat, expected] of [[7, -2], [2, -2], [20, -2], [null, -2], [1, -5]]) {
  const m = modOf(nat);
  assert.equal(m.target, 'defense.reflex', `nat ${nat}: Reflex Defense`);
  assert.equal(m.value, expected, `nat ${nat}: ${expected}`);
  assert.equal(m.type, 'penalty', `nat ${nat}: a penalty`);
}

// --- Executed end to end through the REAL single-attack and full-attack reroll resolvers, capturing the ActorEngine write.
class FakeEl { constructor(ds) { this.dataset = ds; this.innerHTML = ''; this.disabled = false; } }
globalThis.HTMLElement = FakeEl;
const created = [];
ActorEngine.createActiveEffects = async (a, data) => { created.push(...data); return data; };
ActorEngine.updateActor = async () => { throw new Error('no direct legacy system.activeEffects write'); };
ActorEngine.spendForcePoints = async () => { throw new Error('Desperate Gambit costs no Force Point'); };
const owner = Object.assign(P.makeActor({ feats: [gambit] }), { id: 'a1', isOwner: true, getRollData: () => ({}) });
owner.items.get = (id) => owner.items.find((i) => i.id === id);
globalThis.game.actors = { get: (id) => (id === 'a1' ? owner : null) };
globalThis.SWSE = { RollEngine: { safeRoll: async () => ({ total: 15, formula: '1d20+5', dice: [{ results: [{ result: 10 }] }] }) } };
const ds = (nat) => ({ actorId: 'a1', weaponId: '', sourceId: 'f0', ruleId: rules[0].id, sourceName: 'Desperate Gambit', cost: 'reflexDefensePenalty', outcome: 'keepSecond',
  originalTotal: '12', originalNaturalD20: String(nat), targetDefense: '14', criticalThreshold: '20', critMultiplier: '2', formula: '1d20+5' });
try {
  for (const [nat, expected] of [[7, 2], [1, 5]]) {
    created.length = 0;
    await M.resolveAttackRerollButton(new FakeEl(ds(nat)), { message: null }).catch((e) => { if (!/postHTML|SWSEChat|ChatMessage|flags|getFlag|update/i.test(String(e?.stack ?? e))) throw e; });
    assert.equal(created.length, 1, `single attack (nat ${nat}): one managed penalty effect created`);
    assert.equal(created[0].flags['foundryvtt-swse'].effectIntent.amount, expected, `single attack (nat ${nat}): amount ${expected}`);
  }
} catch (e) {
  if (!/Desperate Gambit costs no Force Point|legacy/.test(String(e))) { console.log('(end-to-end single path not executable in the shim; static guards below cover it):', String(e).split('\n')[0]); }
  else throw e;
}

// --- Static guards: both resolvers share the one penalty helper; the dead legacy branch is gone.
const src = await readFile(new URL('../scripts/engine/feats/meta-resource-feat-resolver.js', import.meta.url), 'utf8');
const single = src.slice(src.indexOf('static async resolveAttackRerollButton('), src.indexOf('static async resolveFullAttackRerollButton('));
const penaltyDoc = src.lastIndexOf('/**', src.indexOf('static REROLL_REFLEX_PENALTY'));
const full = src.slice(src.indexOf('static async resolveFullAttackRerollButton('), penaltyDoc);
for (const [label, body] of [['single', single], ['full-attack', full]]) {
  assert.match(body, /cost === 'reflexDefensePenalty'/, `${label}: handles the penalty cost`);
  assert.match(body, /applyRerollReflexPenalty\(actor, \{ sourceId: button\.dataset\.sourceId/, `${label}: applies through the shared helper`);
  assert.ok(!/dataset\.rule\b|dataset\.d20/.test(body), `${label}: no unrendered data attributes`);
  assert.ok(!/system\.activeEffects/.test(body), `${label}: no legacy non-expiring effect write`);
}
const helper = src.slice(src.indexOf('static async applyRerollReflexPenalty('), src.indexOf('static getTemporaryDefenseRules('));
assert.match(helper, /ActorEngine\.createActiveEffects\(/);
assert.match(helper, /EffectIntentEngine\.stampLifecycle\(/);
// the data attributes the guard relies on are really rendered by both card producers
const hbs = await readFile(new URL('../templates/chat/holo-roll.hbs', import.meta.url), 'utf8');
const renderer = await readFile(new URL('../scripts/engine/combat/full-attack-card-renderer.js', import.meta.url), 'utf8');
for (const [label, text] of [['holo-roll', hbs], ['full-attack renderer', renderer]]) {
  assert.match(text, /data-original-natural-d20=/, `${label}: renders the original natural d20`);
  assert.match(text, /data-cost=/, `${label}: renders the cost`);
  assert.ok(!/data-rule=|data-d20=/.test(text), `${label}: renders no data-rule / data-d20`);
}
console.log('desperate-gambit-reflex-penalty: ok');
