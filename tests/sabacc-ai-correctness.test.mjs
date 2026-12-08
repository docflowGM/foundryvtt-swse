import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
const { SabaccAi, handQualityScore, legalSabaccActions } = await import('../scripts/games/games/sabacc/sabacc-ai.js');
const { buildSabaccDeck } = await import('../scripts/games/games/sabacc/sabacc-deck.js');
const { evaluateSabaccHand, compareSabaccEvaluations } = await import('../scripts/games/games/sabacc/sabacc-rules.js');

// Sabacc AI P0 correctness (SAB-AI-001..006, 011) against the legacy house profile. These are engine/AI defects with established intent
// (the comparator's order, tied pots split evenly, a physical deck, engine-validated actions); no rules are decided here.
function seeded(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const deck = buildSabaccDeck();
const byValue = (v, suit) => deck.find((c) => Number(c.value) === v && (!suit || c.suit === suit && c.type !== 'sylop'));
const hand = (...vals) => { const used = new Set(); return vals.map((v) => { const c = deck.find((d) => Number(d.value) === v && !used.has(d.id) && d.type !== 'sylop'); used.add(c.id); return c; }); };

// T01/T04: bounded utility never reverses the comparator at tier boundaries.
{
  const zero = evaluateSabaccHand(hand(7, -7)), plusOne = evaluateSabaccHand(hand(5, -4)), minusOne = evaluateSabaccHand(hand(4, -5));
  assert.equal(zero.total, 0); assert.equal(plusOne.total, 1);
  assert.ok(compareSabaccEvaluations(zero, plusOne) > 0);
  assert.ok(handQualityScore(zero) > handQualityScore(plusOne), 'exact zero must outrank an ordinary +1');
  assert.ok(handQualityScore(plusOne) > handQualityScore(minusOne), '+1 outranks -1 at equal distance');
  const far = evaluateSabaccHand(hand(10, 9));
  assert.ok(handQualityScore(plusOne) > handQualityScore(far));
  // exhaustive pairs from the real deck: utility order agrees with the comparator whenever the comparator's first-tier or distance differs.
  const rnd = seeded(7); const hands = [];
  for (let i = 0; i < 300; i += 1) { const pool = [...deck]; const n = 2 + Math.floor(rnd() * 4); const h = []; for (let k = 0; k < n; k += 1) h.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]); hands.push(evaluateSabaccHand(h)); }
  for (const a of hands) for (const b of hands.slice(0, 60)) {
    const sameTier = a.specialWinner === b.specialWinner;
    if (!sameTier || (!a.specialWinner && a.distance !== b.distance)) {
      const cmp = compareSabaccEvaluations(a, b); const q = Math.sign(handQualityScore(a) - handQualityScore(b));
      assert.equal(q, Math.sign(cmp) , `utility reversed comparator: ${a.label} vs ${b.label}`);
    }
  }
}

// T06/T07/T08: tie attribution through the real comparator (a fully known final table, so outcomes are exact).
const { compareSabaccHands } = await import('../scripts/games/games/sabacc/sabacc-rules.js');
const { sabaccPayoutShare } = await import('../scripts/games/games/sabacc/sabacc-ai.js');
const share = (own, ...opps) => sabaccPayoutShare(compareSabaccHands([{ seatId: 'me', cards: own }, ...opps.map((h, i) => ({ seatId: `o${i}`, cards: h }))]), 'me');
assert.equal(share(hand(5, -3), hand(6, -6), hand(6, -6)), 0, 'opponent-only tie pays the AI nothing');
assert.ok(Math.abs(share(hand(6, -6), hand(6, -6), hand(6, -6)) - 1 / 3) < 1e-9, 'three-way tie pays 1/3');
assert.ok(Math.abs(share(hand(6, -6), hand(6, -6), hand(5, -3)) - 1 / 2) < 1e-9, 'two-way tie pays 1/2');
assert.equal(share(hand(8, -8), hand(5, -3), hand(4, -1)), 1, 'sole win pays 1');

// T10/T11/T12: sampled worlds are card-conserving and exclude the public market. Fair mode: opponents' real hands are never read.
{
  const realRandom = Math.random; Math.random = seeded(11);
  try {
    const own = hand(3, -2); const market = [{ id: 'm1', cost: 5, card: byValue(10) }, { id: 'm2', cost: 5, card: byValue(-10) }];
    const state = { players: { me: { seatId: 'me', hand: own }, a: { seatId: 'a', hand: hand(1, 1), folded: false }, b: { seatId: 'b', hand: hand(2, 2), folded: false } }, market, discard: [], handPot: 40, sabaccPot: 0 };
    // Swapping the opponents' private cards must not change a fair estimate for the same seed.
    const f = (s) => { Math.random = seeded(99); return SabaccAi.estimateCallWinRate({ hand: own, state: s, player: s.players.me, profile: { fairness: 'fair', difficulty: 'hard' }, samples: 60 }); };
    const swapped = { ...state, players: { ...state.players, a: { seatId: 'a', hand: hand(-10, 9), folded: false }, b: { seatId: 'b', hand: hand(10, 10), folded: false } } };
    assert.equal(f(state), f(swapped), 'fair estimate is invariant to opponents\' private cards');
    // Same seed + deck order changes: the estimator never sees state.deck in fair mode.
    assert.equal(f({ ...state, deck: [...deck].reverse() }), f({ ...state, deck: [...deck] }));
  } finally { Math.random = realRandom; }
}

// T15/T16/T19: legality mirrors the engine's gates.
{
  const card = byValue(4); const slot = { id: 'm1', cost: 50, card };
  const player = { seatId: 'me', hand: hand(5, -1), tableCredits: 10 };
  const types = (state) => legalSabaccActions(player, state, { difficulty: 'hard' }).map((a) => a.type);
  assert.ok(!types({ marketEnabled: true, market: [slot] }).includes('buy-market-card'), 'unaffordable market slot is never proposed');
  assert.ok(!types({ marketEnabled: true, market: [slot] }).includes('trade-market-card'));
  assert.ok(!types({ marketEnabled: false, market: [{ ...slot, cost: 1 }] }).includes('buy-market-card'), 'disabled house market proposes nothing');
  assert.ok(types({ marketEnabled: true, market: [{ ...slot, cost: 5 }] }).includes('buy-market-card'));
  const five = { seatId: 'me', hand: hand(1, 1, 2, 2, 3), tableCredits: 100 };
  assert.ok(!legalSabaccActions(five, { marketEnabled: true, market: [{ ...slot, cost: 1 }] }, { difficulty: 'hard' }).some((a) => ['draw-card', 'buy-market-card'].includes(a.type)), 'max hand: no additional draw');
}

// T21: GM-controlled seat makes no autonomous card decision.
{
  const r = SabaccAi.chooseAction({ player: { seatId: 'me', hand: hand(5, -1) }, state: { players: {}, market: [] }, aiProfile: { fairness: 'gmControlled', difficulty: 'hard' } });
  assert.equal(r.gmControlled, true);
}

// T33: no random Force-sensitive utility: the same decision for forceSensitive on/off with the same seed.
{
  const run = (force) => { Math.random = seeded(5); return SabaccAi.chooseAction({ player: { seatId: 'me', hand: hand(5, 3), tableCredits: 100 }, state: { players: { me: { seatId: 'me' }, o: { seatId: 'o', hand: hand(1, 1), folded: false } }, market: [], handPot: 30, sabaccPot: 0 }, // A fixed sample count and an effectively unlimited time budget: the Monte Carlo loop is otherwise bounded by wall-clock time, so a slow CI runner
    // completes a different number of samples per call and a close decision can flip between two otherwise identical runs.
    aiProfile: { fairness: 'fair', difficulty: 'hard', personality: 'methodical', forceSensitive: force, monteCarloSamples: 24, monteCarloTimeBudgetMs: 600000 } }).type; };
  const real = Math.random; try { assert.equal(run(true), run(false)); } finally { Math.random = real; }
}
// SAB-AI-010: no fairness label reads hidden information or biases draws; every mode gives the same fair decision for one seed.
{
  const own = hand(3, -2);
  const mk = (oppHand, deckOrder) => ({ players: { me: { seatId: 'me', hand: own }, a: { seatId: 'a', hand: oppHand, folded: false } }, market: [], discard: [], deck: deckOrder, handPot: 40, sabaccPot: 0 });
  const real = Math.random;
  try {
    const est = (fairness, s) => { Math.random = seeded(21); return SabaccAi.estimateCallWinRate({ hand: own, state: s, player: s.players.me, profile: { fairness, difficulty: 'grandmaster', houseEdge: fairness === 'houseEdge' || fairness === 'cheating', canUseHiddenInfo: fairness === 'cheating', canPeekRandomness: fairness === 'cheating', cheating: fairness === 'cheating' }, samples: 80 }); };
    const base = est('fair', mk(hand(1, 1), [...deck]));
    for (const f of ['cinematic', 'houseEdge', 'cheating']) {
      assert.equal(est(f, mk(hand(-10, 9), [...deck].reverse())), base, `${f} estimate equals the fair estimate regardless of hidden hands or deck order`);
    }
  } finally { Math.random = real; }
}
console.log('sabacc-ai-correctness OK');
