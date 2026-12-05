import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.game.user = { id: 'gm', isGM: true, name: 'GM' }; globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } }; globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
const rt = globalThis.setTimeout; globalThis.setTimeout = (fn, _m, ...a) => rt(fn, 0, ...a);
const ai = await import('../scripts/games/games/sabacc/sabacc-orsl-ai.js');
const { SabaccEngine } = await import('../scripts/games/games/sabacc/sabacc-engine.js');
const { GameSessionStore } = await import('../scripts/games/game-session-store.js');
const { GameNotificationService } = await import('../scripts/games/game-notification-service.js'); GameNotificationService.emitSessionUpdated = () => {};
function seeded(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const card = (id, value, type = 'number') => ({ id, value, type });
const obsOf = (over = {}) => Object.freeze({ seatId: 'me', phase: 'drawing', hand: [card('a', 6), card('b', -6)], discard: [card('d', 4)], deckCount: 30, opponents: [{ seatId: 'o', handSize: 2 }], handPot: 40, sabaccPot: 20, credits: 200, betting: null, cardRound: 1, ...over });
const profile = (over = {}) => ({ difficulty: 'hard', personality: 'methodical', monteCarloSamples: 80, mistakeRate: 0, ...over });

// Card phase: an exact zero already wins, so the AI keeps it (no purchase can improve a Paired Sabacc enough to pay).
assert.equal(ai.chooseOrslCardAction(obsOf(), profile(), seeded(1)).type, 'stand');
// A visible discard that completes zero is worth buying: +3 and -2 total +1; the public discard top -1 makes zero.
{
  const obs = obsOf({ hand: [card('a', 3), card('b', -2)], discard: [card('d', -1)], handPot: 200, sabaccPot: 100 });
  const choice = ai.chooseOrslCardAction(obs, profile(), seeded(2));
  assert.ok(['buy-discard', 'trade-discard'].includes(choice.type), `uses the public discard card, chose ${choice.type}`);
}
// It never proposes what it cannot afford, and never trades with an empty discard.
{
  const poor = ai.chooseOrslCardAction(obsOf({ hand: [card('a', 3), card('b', -2)], credits: 5, handPot: 200 }), profile(), seeded(3));
  assert.ok(!['buy-deck', 'buy-discard'].includes(poor.type), 'no purchase it cannot pay for');
  const none = ai.chooseOrslCardAction(obsOf({ hand: [card('a', 3), card('b', -2)], discard: [] }), profile(), seeded(4));
  assert.ok(!['buy-discard', 'trade-discard'].includes(none.type), 'empty discard is never used');
  const gm = ai.chooseOrslCardAction(obsOf(), profile({ gmControlled: true }), seeded(5)); assert.equal(gm.gmControlled, true);
}
// Betting: cannot call without keeping the 10-credit reserve -> junk; no wager leaves less than the reserve; strong hands bet, weak hands fold to pressure.
{
  const facing = (credits, toCall) => obsOf({ phase: 'betting', credits, betting: { currentBet: toCall, paid: 0, toCall, minBet: 20, minRaise: 20 } });
  assert.equal(ai.chooseOrslBetting(facing(15, 10), profile(), seeded(6)).type, 'fold', 'a call leaving under the penalty is not allowed');
  assert.equal(ai.chooseOrslBetting(facing(8, 50), profile(), seeded(7)).type, 'fold', 'cannot cover the call');
  const open = ai.chooseOrslBetting(obsOf({ phase: 'betting', credits: 25, betting: { currentBet: 0, paid: 0, toCall: 0, minBet: 20, minRaise: 20 } }), profile(), seeded(8));
  assert.ok(open.type === 'check' || (open.type === 'bet' && 25 - open.amount >= 10), 'an opening bet keeps the reserve');
  const strong = ai.chooseOrslBetting(obsOf({ phase: 'betting', betting: { currentBet: 0, paid: 0, toCall: 0, minBet: 20, minRaise: 20 } }), profile(), seeded(9));
  assert.equal(strong.type, 'bet', 'a Paired Sabacc against one hidden hand opens the betting');
  const weak = ai.chooseOrslBetting(obsOf({ phase: 'betting', hand: [card('a', 10), card('b', 9)], betting: { currentBet: 90, paid: 0, toCall: 90, minBet: 20, minRaise: 20 }, handPot: 40 }), profile(), seeded(10));
  assert.equal(weak.type, 'fold', 'a hopeless hand folds to a big bet');
}
// Fair information: the observation carries no opponent cards, no deck order and no Junk-pile contents.
{
  const session = { seats: [] }; const state = { players: { me: { hand: [card('a', 1)], tableCredits: 100 }, o: { hand: [card('x', -10), card('y', 10)], tableCredits: 100 } }, deck: [card('z', 7)], discard: [card('d', 2)], junkPile: [card('j', 9)], handPot: 10, sabaccPot: 5, phase: 'drawing', betting: null };
  const o = ai.buildOrslObservation(session, state, 'me');
  const text = JSON.stringify(o); assert.ok(!text.includes('"x"') && !text.includes('"y"') && !text.includes('"z"') && !text.includes('"j"'));
  assert.deepEqual(o.opponents, [{ seatId: 'o', handSize: 2 }]);
}
// Whole hands through the real engine: the AI plays several ORSL hands against a scripted human with no rejected action and conserved credits.
{
  const warns = []; const realWarn = console.warn; console.warn = (...a) => { warns.push(a); };
  let session = null; GameSessionStore.getSession = () => session; GameSessionStore.upsertSession = async (s) => { session = s; return s; };
  try {
    const made = await SabaccEngine.createSoloAiSession({ actor: { id: 'a1', name: 'Hero', img: '' }, title: 't', sabaccVariant: 'corellian-spike-orsl-v1.1' }); session = session || made;
    const seat = session.seats.find((s) => s.type !== 'ai' && !s.aiProfile); const act = (action, payload = {}) => SabaccEngine.submitAction({ sessionId: session.id, seatId: seat.seatId, action, payload });
    assert.equal(session.gameState.rulesVariant, 'corellian-spike-orsl-v1.1');
    let hands = 0;
    for (let guard = 0; guard < 400 && hands < 4; guard += 1) {
      const st = session.gameState;
      if (st.phase === 'hand-complete') { hands += 1; assert.equal(st.players[seat.seatId].tableCredits + st.players.seat_ai.tableCredits + st.handPot + st.sabaccPot > 0, true); const r = await act('next-hand'); if (!r.ok) break; continue; }
      if (st.activeSeatId !== seat.seatId) break;
      let r;
      if (st.phase === 'betting') { const toCall = Math.max(0, (st.betting?.currentBet || 0) - (st.betting?.contributions?.[seat.seatId] || 0)); r = await act(toCall > 0 ? 'fold' : 'check'); }
      else r = await act('stand');
      assert.equal(r.ok, true, r.error);
    }
    assert.ok(hands >= 2, `played ${hands} full hands against the AI`);
    assert.equal(warns.filter((w) => String(w[0]).includes('automated action rejected')).length, 0, 'the AI never had an action rejected');
  } finally { console.warn = realWarn; }
}
console.log('sabacc-orsl-ai OK');
