import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
const { buildPazaakObservation } = await import('../scripts/games/games/pazaak/pazaak-ai-observation.js');
const { choosePazaakAction, mulberry32 } = await import('../scripts/games/games/pazaak/pazaak-ai-policy.js');
const { PazaakAi } = await import('../scripts/games/games/pazaak/pazaak-ai.js');
// Pazaak AI Phase D (owner batch approval 2026-11-30): opponent- and match-aware decisions from the redacted observation, golden states from the spec.
let n = 0;
const main = (v) => ({ instanceId: `m${n += 1}`, catalogId: `main-${v}`, source: 'main', type: 'main', value: v, baseValue: v });
const board = (...vals) => vals.map(main);
const card = (catalogId, type, extra = {}) => ({ instanceId: `h${n += 1}`, catalogId, type, ...extra });
const table = ({ me, opp, myHand = [], oppHandCount = 2, oppStood = false, mySets = 0, oppSets = 0 }) => ({ setNumber: 1, mainDeck: [], players: {
  ai: { seatId: 'ai', tableCards: board(...me), hand: myHand, setsWon: mySets, stood: false },
  host: { seatId: 'host', tableCards: board(...opp), hand: Array.from({ length: oppHandCount }, () => card('plus-1', 'plus', { value: 1 })), setsWon: oppSets, stood: oppStood } } });
const decide = (state, profile = { difficulty: 'hard' }, seed = 7) => choosePazaakAction(buildPazaakObservation({ id: 's' }, state, 'ai'), profile, { rng: mulberry32(seed) });
const typeOf = (state, profile, seed) => decide(state, profile, seed).action.type;

// Spec 2.1 / 7.2 golden states.
assert.equal(typeOf(table({ me: [10, 9], opp: [10, 8], oppStood: true })), 'stand', '19 vs a stood 18: stand');
assert.equal(decide(table({ me: [10, 9], opp: [10, 8], oppStood: true })).diagnostics.reasonCode, 'STAND_LOCKS_WIN');
assert.equal(typeOf(table({ me: [10, 8], opp: [10, 10], oppStood: true })), 'end-turn', '18 vs a stood 20 with no hand: standing cannot win, so continue');
assert.equal(typeOf(table({ me: [10, 9], opp: [4], oppStood: false })), 'stand', '19 against an opponent still drawing: stand (90% bust to draw)');
assert.equal(typeOf(table({ me: [2, 1], opp: [10, 7], oppStood: true })), 'end-turn', '3 against a stood 17: standing cannot win, keep drawing');
// A fallible tier may slip only to a near-equal second choice: even at mistakeRate 1 it never ends its turn on 19 against a drawing opponent.
for (let seed = 1; seed <= 25; seed += 1) assert.equal(typeOf(table({ me: [10, 9], opp: [4], oppStood: false }), { difficulty: 'medium', mistakeRate: 1 }, seed), 'stand', 'no throw-away blunders');
{ // 21 after the automatic draw with a -3: repair (spec 7.2), then the next call decides Stand vs End Turn
  const t = table({ me: [10, 6, 5], opp: [10, 3], myHand: [card('minus-3', 'minus', { value: 3 })] });
  const a = decide(t).action; assert.equal(a.type, 'play-side-card'); assert.equal(a.repairBustRisk, true);
  const t2 = table({ me: [10, 6, 5], opp: [10, 3] }); assert.deepEqual(decide(t2).action, { type: 'end-turn', forcedBust: true }, 'no repair available: the bust is accepted');
}
{ // a legal +2 to 19 against a stood 19 only ties; it is not treated as a win, and a plain stand at 17 loses
  const t = table({ me: [10, 7], opp: [10, 9], oppStood: true, myHand: [card('plus-2', 'plus', { value: 2 })] });
  const a = decide(t).action; assert.equal(a.type, 'play-side-card', 'spending the +2 beats a certain loss');
}
{ // after its one side card the AI may Stand in the same turn (turn parity) and cannot play another
  const t = table({ me: [10, 7, 2], opp: [10, 8], oppStood: true, myHand: [card('plus-1', 'plus', { value: 1 })] }); t.players.ai.sideCardPlayedThisTurn = true;
  const a = decide(t).action; assert.ok(['stand', 'end-turn'].includes(a.type)); assert.equal(a.type, 'stand'); assert.equal(a.afterSideCard, true);
}
// Determinism: same observation + seed -> same choice; independent of everything hidden.
const base = table({ me: [8, 8], opp: [10, 6], myHand: [card('plus-2', 'plus', { value: 2 })] });
assert.deepEqual(decide(base, { difficulty: 'pro' }, 11), decide(base, { difficulty: 'pro' }, 11));
const hiddenSwap = JSON.parse(JSON.stringify(base)); hiddenSwap.mainDeck = [main(10), main(1)]; hiddenSwap.players.host.hand = [card('double', 'double'), card('flip-2-4', 'flip')];
assert.deepEqual(decide(hiddenSwap, { difficulty: 'pro' }, 11), decide(base, { difficulty: 'pro' }, 11), 'changing the opponent hand identities and the deck order changes nothing');
// Hard+ never throws away a guaranteed win, even with a 100% mistake rate; the fair/house labels do not change that.
for (const difficulty of ['hard', 'pro', 'grandmaster']) for (let seed = 1; seed <= 20; seed += 1) assert.equal(typeOf(table({ me: [10, 9], opp: [10, 7], oppStood: true }), { difficulty, mistakeRate: 1 }, seed), 'stand');
// Higher budgets keep the same answer on clear positions and always return a legal action.
for (const difficulty of ['medium', 'hard', 'pro', 'grandmaster']) for (let seed = 1; seed <= 15; seed += 1) {
  const r = decide(base, { difficulty }, seed); assert.ok(['stand', 'end-turn', 'play-side-card'].includes(r.action.type)); assert.ok(r.diagnostics.rollouts > 0);
}
// Facade: Medium+ with table state uses the policy; Easy and state-less callers keep the legacy heuristic.
const live = table({ me: [10, 9], opp: [10, 8], oppStood: true });
const viaFacade = PazaakAi.chooseTurn(live.players.ai, { difficulty: 'hard', personality: 'methodical' }, { state: live, session: { id: 's' }, rng: mulberry32(3) });
assert.equal(viaFacade.type, 'stand'); assert.equal(viaFacade.ai.engine, 'pazaak-policy');
assert.equal(PazaakAi.chooseTurn(live.players.ai, { difficulty: 'easy', personality: 'methodical' }, { state: live, session: { id: 's' } }).ai, undefined, 'Easy keeps the heuristic');
// The legacy heuristic rolls Math.random() for its deliberate-mistake chance; pin it so this assertion is deterministic (it flaked ~2.5% of runs in CI).
{ const realRandom = Math.random; Math.random = () => 0.999;
  try { assert.equal(PazaakAi.chooseTurn({ tableCards: board(10, 9), hand: [] }, { difficulty: 'hard', personality: 'methodical' }, {}).type, 'stand', 'no table state: heuristic still works'); }
  finally { Math.random = realRandom; } }
assert.deepEqual(PazaakAi.chooseTurn(live.players.ai, { difficulty: 'hard', fairness: 'gmControlled' }, { state: live }), { type: 'end-turn', gmControlled: true });
console.log('pazaak-ai-policy OK');
