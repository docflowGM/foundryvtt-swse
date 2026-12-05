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
    seat, sid: () => session.id, state: () => session.gameState, me: () => session.gameState.players[seat.seatId],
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



// ---- Owner rulings PZ-RD-001 / PZ-RD-002: no opening pre-deal, no high-card contest; solo human starts, PvP random; starters alternate every set ----
const eventsOf = (g, type) => (g.state().eventLog || []).filter((e) => e.type === type);
const aiSeatId = (g) => Object.values(g.state().players).find((p) => p.seatId !== g.seat.seatId).seatId;

// 1. Solo set 1: the human starts and has exactly ONE main card; the opponent has none yet; nothing else was pre-dealt.
{
  const made = await PazaakEngine.createSoloAiSession({ actor, title: 't' });
  let sess = made; GameSessionStore.getSession = () => sess; GameSessionStore.upsertSession = async (x) => { sess = x; return x; };
  const seat = sess.seats.find((s) => s.type !== 'ai' && !s.aiProfile);
  const lock = await PazaakEngine.lockSideDeck({ sessionId: sess.id, seatId: seat.seatId, cardIds: ids, actor });
  assert.equal(lock?.ok, true, lock?.error);
  const st = sess.gameState; const human = st.players[seat.seatId]; const ai = Object.values(st.players).find((p) => p.seatId !== seat.seatId);
  assert.equal(st.setNumber, 1); assert.equal(st.activeSeatId, seat.seatId, 'the human starts a solo game');
  assert.equal(human.tableCards.length, 1, 'the starter receives exactly one main card (the automatic draw)');
  assert.equal(ai.tableCards.length, 0, 'the opponent is not pre-dealt a card');
  assert.equal(st.mainDeck.length, 39, 'one card left the 40-card deck');
  const types = new Set(st.eventLog.map((e) => e.type));
  for (const gone of ['opening-main-card', 'opening-high-card']) assert(!types.has(gone), `${gone} no longer exists`);
  assert(types.has('starter-chosen') && types.has('set-started') && types.has('draw-main-card'));
  assert.equal(st.eventLog.filter((e) => e.type === 'draw-main-card').length, 1, 'exactly one draw in total');
  assert.doesNotMatch(st.message, /opening cards/i);
}

// 2. The second player's first card arrives when THEIR turn begins (one draw), and every card dealt is accounted for on a table.
{
  const g = await fresh([3], [plus(1)], { drawn: true });
  const ai = Object.values(g.state().players).find((p) => p.seatId !== g.seat.seatId);
  ai.tableCards = []; ai.stood = false; ai.bust = false; ai.lockedScore = null; ai.turnPhase = 'waiting';
  const drawsBefore = (g.state().eventLog || []).filter((e) => e.type === 'draw-main-card' && e.seatId === ai.seatId).length;
  const r = await g.act('end-turn');
  assert.equal(r.ok, true, r.error);
  const aiDraws = (g.state().eventLog || []).filter((e) => e.type === 'draw-main-card' && e.seatId === ai.seatId).length - drawsBefore;
  assert(aiDraws >= 1, 'the opponent drew when its turn began');
  assert.equal(((g.state().eventLog || []).filter((e) => e.type === 'opening-main-card')).length, 0);
}

// 3. Starters alternate regardless of the previous winner: set 1 human starts and WINS -> set 2 is started by the opponent (the old rule let the winner start).
{
  const g = await fresh([3], [plus(2)]);
  const foe = aiSeatId(g); const opp = g.state().players[foe];
  opp.tableCards = [{ value: 10, source: 'main' }, { value: 10, source: 'main' }, { value: 5, source: 'main' }]; opp.bust = true; opp.stood = false; opp.lockedScore = null;
  const r = await g.act('stand');
  assert.equal(r.ok, true, r.error);
  const won = g.thisSet(); assert.equal(won.winnerSeatId, g.seat.seatId, 'the human won set 1');
  assert.equal(g.state().setHistory.find((x) => x.setNumber === g.n).winnerSeatId, g.seat.seatId);
  const started2 = eventsOf(g, 'set-started').find((e) => e.setNumber === g.n + 1);
  assert.equal(started2.seatId, foe, 'the previous winner does NOT start the next set; the opponent does');
  assert.match(g.state().eventLog.find((e) => e.type === 'set-won')?.message ?? '', /starts the next set|wins set/);
  // 3b. set 2 (opponent started) is won by the opponent -> set 3 is started by the HUMAN (alternation, not winner-starts)
  const me = g.me(); me.tableCards = [{ value: 10, source: 'main' }, { value: 10, source: 'main' }]; me.hand = [{ ...plus(2), instanceId: 'x1' }];
  me.sideCardPlayedThisTurn = false; me.stood = false; me.bust = false; me.filledTable = false; me.lockedScore = null; me.turnDrawn = true;
  g.state().activeSeatId = g.seat.seatId;
  const oppNow = g.state().players[foe]; oppNow.tableCards = [{ value: 5, source: 'main' }]; oppNow.bust = false; oppNow.stood = false; oppNow.lockedScore = null;
  const setNow = g.state().setNumber;
  const r2 = await g.act('play-side-card', { cardInstanceId: 'x1', choice: { sign: 'plus', value: 2 } });
  assert.equal(r2.ok, true, r2.error);
  const set2 = g.state().setHistory.find((x) => x.setNumber === setNow);
  assert.equal(set2.winnerSeatId, foe, 'the opponent won set 2');
  const started3 = eventsOf(g, 'set-started').find((e) => e.setNumber === setNow + 1);
  assert.equal(started3.seatId, g.seat.seatId, 'set 3 is started by the human although the opponent won set 2');
}

// 4. A tied set still counts: the starter alternates after it.
{
  const g = await fresh([10, 8], []);
  const foe = aiSeatId(g); const opp = g.state().players[foe];
  opp.tableCards = [{ value: 10, source: 'main' }, { value: 8, source: 'main' }]; opp.stood = true; opp.bust = false; opp.lockedScore = 18; opp.turnPhase = 'stood';
  const r = await g.act('stand');
  assert.equal(r.ok, true, r.error);
  assert.equal(g.thisSet().tied, true, 'the set tied at 18');
  assert.equal(eventsOf(g, 'set-started').find((e) => e.setNumber === g.n + 1).seatId, foe, 'the tie advanced the starter to the other seat');
}

// 5. PvP: the set-1 starter is chosen at random with equal probability; no high-card contest; one draw for the starter only.
async function pvpGame() {
  const a1 = { id: 'a1', name: 'One', img: '' }; const a2 = { id: 'a2', name: 'Two', img: '' };
  const seats = [{ seatId: 'seat_p1', type: 'player', userId: 'u1', actorId: 'a1', displayName: 'One', status: 'accepted' }, { seatId: 'seat_p2', type: 'player', userId: 'u2', actorId: 'a2', displayName: 'Two', status: 'accepted' }];
  const shell = { id: `game_pvp_${Math.random().toString(36).slice(2, 8)}`, gameId: 'pazaak', title: 'pvp', status: 'active', seats, rulesMode: 'republic-senate', wagerProfile: { mode: 'none' }, escrow: {}, metadata: {}, log: [] };
  shell.gameState = PazaakEngine.getState(shell);
  let sess = shell; GameSessionStore.getSession = () => sess; GameSessionStore.upsertSession = async (x) => { sess = x; return x; };
  for (const [seatId, a] of [['seat_p1', a1], ['seat_p2', a2]]) { const l = await PazaakEngine.lockSideDeck({ sessionId: sess.id, seatId, cardIds: ids, actor: a }); assert.equal(l?.ok, true, l?.error); }
  return sess.gameState;
}
const realRandom = Math.random;
try {
  Math.random = () => 0.1; let st = await pvpGame();
  assert.equal(st.firstSeatId, 'seat_p1'); assert.equal(st.activeSeatId, 'seat_p1');
  assert.equal(st.players.seat_p1.tableCards.length, 1, 'the starter drew one card'); assert.equal(st.players.seat_p2.tableCards.length, 0, 'the other seat has none yet');
  assert(!st.eventLog.some((e) => /^opening-/.test(e.type)), 'no opening high-card contest or pre-deal in PvP');
  Math.random = () => 0.9; st = await pvpGame();
  assert.equal(st.firstSeatId, 'seat_p2'); assert.equal(st.activeSeatId, 'seat_p2'); assert.equal(st.players.seat_p2.tableCards.length, 1);
} finally { Math.random = realRandom; }
{
  let firstWins = 0; const N = 600;
  for (let i = 0; i < N; i += 1) { const st = await pvpGame(); if (st.firstSeatId === 'seat_p1') firstWins += 1; }
  const p = firstWins / N; assert(p > 0.40 && p < 0.60, `PvP starter is ~50/50 (first seat started ${(p * 100).toFixed(1)}% of ${N})`);
}
console.log('pazaak opening sequence: ok');
