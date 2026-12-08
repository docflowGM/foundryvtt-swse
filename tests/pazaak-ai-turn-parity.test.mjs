import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.game.user = { id: 'gm', isGM: true, name: 'GM' };
globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
// The solo AI waits a real 'thinking' delay (up to 5 s); collapse it so the loop is deterministic and fast.
const realSetTimeout = globalThis.setTimeout; globalThis.setTimeout = (fn, _ms, ...a) => realSetTimeout(fn, 0, ...a); // AI thinking delay
const { PazaakEngine } = await import('../scripts/games/games/pazaak/pazaak-engine.js');
const { GameSessionStore } = await import('../scripts/games/game-session-store.js');
const { GameNotificationService } = await import('../scripts/games/game-notification-service.js');
GameNotificationService.emitSessionUpdated = () => {};
let session = null;
GameSessionStore.getSession = () => session;
GameSessionStore.upsertSession = async (s) => { session = s; return s; };

const { getPazaakSideCardCatalog } = await import('../scripts/games/games/pazaak/pazaak-deck.js');
const catalog = getPazaakSideCardCatalog();
const ids = catalog.slice(0, 10).map((c) => c.id);
const plus = (n) => catalog.find((c) => c.type === 'plus' && Number(c.value) === n) || catalog.find((c) => Number(c.value) === n && c.type !== 'minus');
assert(plus(1) && plus(2), 'catalog has +1 and +2 side cards');
const actor = { id: 'a1', name: 'Hero', img: '' };

// Every scenario gets its OWN game: a match can end (3 set wins) inside one scenario, which must never leak into the next.
async function fresh(tableValues, hand, { drawn = true } = {}) {
  let session = null;
  GameSessionStore.getSession = () => session;
  GameSessionStore.upsertSession = async (s) => { session = s; return s; };
  const made = await PazaakEngine.createSoloAiSession({ actor, title: 't' });
  session = session || made;
  const seat = session.seats.find((s) => s.type !== 'ai' && !s.aiProfile);
  const lock = await PazaakEngine.lockSideDeck({ sessionId: session.id, seatId: seat.seatId, cardIds: ids, actor });
  assert.equal(lock?.ok, true, lock?.error);
  const g = {
    seat, sid: () => session.id, rawSession: () => session, state: () => session.gameState, me: () => session.gameState.players[seat.seatId],
    act: (action, payload = {}) => PazaakEngine.submitAction({ sessionId: session.id, seatId: seat.seatId, action, payload }),
    sets: () => session.gameState.setHistory || [],
    // the set under test: later sets can also resolve inside one call (e.g. a mandatory draw landing on 20), so never read the history tail
    n: null, thisSet() { return (session.gameState.setHistory || []).find((x) => x.setNumber === this.n); },
    myScore: (entry) => entry.scores.find((x) => x.seatId === seat.seatId)
  };
  assert.equal(g.state().phase, 'playing'); assert.equal(g.state().activeSeatId, seat.seatId, 'human acts first'); g.n = g.state().setNumber;
  g.me().tableCards = tableValues.map((value) => ({ value, source: 'main' }));
  g.me().hand = hand.map((c, i) => ({ ...c, instanceId: `t${i}` }));
  g.me().sideCardPlayedThisTurn = false; g.me().stood = false; g.me().bust = false; g.me().filledTable = false; g.me().turnDrawn = drawn;
  return g;
}



const { PazaakAi } = await import('../scripts/games/games/pazaak/pazaak-ai.js');
// ---- Pazaak AI spec Phase B: turn parity, bounded fallback, stale delayed action ----
const aiSeatOf = (g) => Object.values(g.state().players).find((p) => p.seatId !== g.seat.seatId);
const realChoose = PazaakAi.chooseTurn;
const restore = () => { PazaakAi.chooseTurn = realChoose; };

// 1. AI-T02: the AI plays a side card and then STANDS in the same turn: it keeps the turn after the card, draws nothing extra, and Stand commits.
{
  const g = await fresh([3], []); const ai = aiSeatOf(g);
  ai.hand = [{ ...plus(2), instanceId: 'ai_plus2' }]; ai.tableCards = []; ai.stood = false; ai.bust = false; ai.lockedScore = null; ai.turnPhase = 'waiting';
  const calls = []; const seen = [];
  PazaakAi.chooseTurn = (player, profile, context) => {
    const st = context.state; const me = st.players[ai.seatId];
    calls.push(calls.length === 0 ? 'first' : 'second');
    seen.push({ active: st.activeSeatId, played: me.sideCardPlayedThisTurn, cards: me.tableCards.length, hand: me.hand.length });
    if (calls.length === 1) { me.tableCards = [{ value: 10, source: 'main' }, { value: 7, source: 'main' }]; return { type: 'play-side-card', cardInstanceId: 'ai_plus2', choice: { sign: 'plus', value: 2 } }; }
    return { type: 'stand' };
  };
  try {
    const r = await g.act('end-turn'); assert.equal(r.ok, true, r.error);
    assert.equal(calls.length >= 2, true, 'the AI was asked for a second decision after its side card');
    assert.equal(seen[1].active, ai.seatId, 'the AI still holds the turn after playing a side card'); assert.equal(seen[1].played, true);
    assert.equal(seen[1].cards, 3, 'the side card is on the table and NO extra main card was drawn between the two decisions'); assert.equal(seen[1].hand, 0, 'the card was consumed once');
    const stands = (g.state().eventLog || []).filter((e) => e.type === 'stand' && e.seatId === ai.seatId);
    assert.equal(stands.length >= 1, true, 'the AI stood after its side card');
    assert.equal((g.state().eventLog || []).filter((e) => e.type === 'end-turn' && e.seatId === ai.seatId && /ended the turn/.test(e.message)).length, 0, 'no automatic end of turn after the side card');
  } finally { restore(); }
}

// 2. AI-T04: a second side card is refused; nothing is consumed and the loop falls back to End Turn (no spin, no second card).
{
  const g = await fresh([3], []); const ai = aiSeatOf(g);
  ai.hand = [{ ...plus(2), instanceId: 'ai_a' }, { ...plus(1), instanceId: 'ai_b' }]; ai.tableCards = []; ai.stood = false; ai.bust = false; ai.lockedScore = null; ai.turnPhase = 'waiting';
  let n = 0;
  PazaakAi.chooseTurn = (player, profile, context) => {
    const me = context.state.players[ai.seatId]; n += 1;
    if (n === 1) { me.tableCards = [{ value: 5, source: 'main' }]; return { type: 'play-side-card', cardInstanceId: 'ai_a', choice: { sign: 'plus', value: 2 } }; }
    if (n === 2) return { type: 'play-side-card', cardInstanceId: 'ai_b', choice: { sign: 'plus', value: 1 } }; // illegal: the one side card is spent
    return { type: 'end-turn' };
  };
  try {
    const r = await g.act('end-turn'); assert.equal(r.ok, true, r.error);
    const kept = (g.state().players[ai.seatId].hand || []).map((c) => c.instanceId);
    assert(kept.includes('ai_b'), 'the second card was NOT consumed');
    assert(!(g.state().players[ai.seatId].tableCards || []).some((c) => c.instanceId === 'ai_b'), 'the second card never reached the table');
    assert((g.state().eventLog || []).some((e) => e.type === 'ai-fallback'), 'the rejection is recorded (GM-only)');
    assert(n < 10, `the loop did not spin (${n} decisions)`);
  } finally { restore(); }
}

// 3. AI-I01/I02: the table changes while the AI is thinking -> the delayed action is dropped, never committed.
{
  const g = await fresh([3], []); const ai = aiSeatOf(g);
  ai.hand = [{ ...plus(2), instanceId: 'ai_x' }]; ai.tableCards = []; ai.stood = false; ai.bust = false; ai.lockedScore = null; ai.turnPhase = 'waiting';
  let decided = 0; PazaakAi.chooseTurn = () => { decided += 1; return { type: 'end-turn' }; };
  const realTimeout = globalThis.setTimeout;
  // while the AI "thinks", the host cancels the table
  globalThis.setTimeout = (fn, ms, ...a) => { if (!g.cancelledDuringDelay) { g.cancelledDuringDelay = true; const s = g.rawSession(); s.status = 'cancelled'; s.gameState = { ...s.gameState, phase: 'cancelled' }; } return realTimeout(fn, 0, ...a); };
  try {
    const r = await g.act('end-turn'); assert.equal(r.ok, true, r.error);
    assert.equal(decided, 0, 'the stale AI decision was never made or committed');
    assert.equal(g.rawSession().status, 'cancelled', 'the cancelled state was not overwritten by the delayed AI');
  } finally { restore(); globalThis.setTimeout = realTimeout; }
}

// 4. The AI's post-side-card decision (pure): the SAME threshold rule as before (stand at or above its stand threshold, otherwise end the turn); no new strategy.
{
  const at = (score) => ({ tableCards: [{ value: score, source: 'main' }], hand: [], sideCardPlayedThisTurn: true });
  const high = realChoose(at(19), 'easy'); assert.equal(high.type, 'stand', 'a total at or above the stand threshold is stood on'); assert.equal(high.afterSideCard, true);
  for (const d of ['easy', 'medium', 'hard', 'pro', 'grandmaster']) assert.equal(realChoose(at(9), d).type, 'end-turn', `${d}: a low total ends the turn after the side card`);
}
console.log('pazaak ai turn parity: ok');
