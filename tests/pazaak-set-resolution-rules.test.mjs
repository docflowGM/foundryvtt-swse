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


// ---- Set-resolution rules (printed rules: a finalized bust loses the set; nine cards without busting win the set; the side deck is frozen once locked) ----
// A finalized bust ends the set at once: the opponent wins without taking further turns.
{
  const g = await fresh([10, 10], [plus(2)]);
  const opp = Object.values(g.state().players).find((p) => p.seatId !== g.seat.seatId);
  opp.tableCards = [{ value: 5, source: 'main' }]; opp.stood = false; opp.bust = false; opp.filledTable = false; opp.turnDrawn = false; opp.lockedScore = null; opp.turnPhase = 'waiting';
  const before = g.sets().length;
  const r = await g.act('play-side-card', { cardInstanceId: 't0', choice: { sign: 'plus', value: 2 } });
  assert.equal(r.ok, true, r.error);
  const entry = g.thisSet();
  assert(g.sets().length > before, 'the set resolved');
  assert.equal(entry.winnerSeatId, opp.seatId, 'the opponent of the busted player wins');
  assert.equal(entry.scores.find((x) => x.seatId === opp.seatId).score, 5, 'the opponent took no further cards after the bust');
  assert.equal(entry.tied, false);
}
// Ninth card landing on exactly 20: the board is full, so the set is won immediately (the nine-card rule), not merely stood.
{
  const g = await fresh([3, 2, 2, 2, 2, 2, 3, 3], [plus(1)]); // 19 over eight cards
  const before = g.sets().length;
  const r = await g.act('play-side-card', { cardInstanceId: 't0', choice: { sign: 'plus', value: 1 } });
  assert.equal(r.ok, true, r.error);
  assert(g.sets().length > before, 'the set resolved');
  const entry = g.thisSet();
  assert.equal(entry.winnerSeatId, g.seat.seatId); assert.match(entry.reason, /nine/i);
  assert.equal(g.myScore(entry).score, 20); assert.equal(g.myScore(entry).filledTable, true);
}
// Nine cards below 20: the recorded score is the real total, not an invented 20.
{
  const g = await fresh([1, 1, 1, 1, 1, 1, 2, 2], [plus(2)]); // 10 over eight cards, ninth +2 = 12
  const before = g.sets().length;
  const r = await g.act('play-side-card', { cardInstanceId: 't0', choice: { sign: 'plus', value: 2 } });
  assert.equal(r.ok, true, r.error);
  assert(g.sets().length > before, 'the set resolved');
  const entry = g.thisSet();
  assert.equal(entry.winnerSeatId, g.seat.seatId);
  assert.equal(g.myScore(entry).score, 12, 'the board total is recorded as 12, not 20');
  assert.match(entry.reason, /nine/i);
}
// The side deck is frozen once locked: a second lock cannot restart or reshape a match in play.
{
  const g = await fresh([3], [plus(1)]);
  const setNumber = g.state().setNumber; const handBefore = JSON.stringify(g.me().hand); const deckBefore = JSON.stringify(g.me().sideDeckIds);
  const other = catalog.slice(1, 11).map((c) => c.id);
  const again = await PazaakEngine.lockSideDeck({ sessionId: g.sid(), seatId: g.seat.seatId, cardIds: other, actor });
  assert.equal(again.ok, false, 'a locked side deck cannot be locked again');
  assert.match(String(again.error), /locked|frozen|already|setup/i);
  assert.equal(g.state().setNumber, setNumber, 'no set was restarted'); assert.equal(JSON.stringify(g.me().hand), handBefore);
  assert.equal(JSON.stringify(g.me().sideDeckIds), deckBefore, 'the submitted side deck is unchanged');
}
console.log('pazaak set-resolution rules: ok');
