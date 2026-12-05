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



import { readFileSync } from 'node:fs';
const { drawMainCard, PazaakDeckExhaustedError, buildPazaakMainDeck } = await import('../scripts/games/games/pazaak/pazaak-deck.js');

// ---- PZ-RD-009 (owner ruling): an empty main deck is an invalid state, reported explicitly; never silently replaced ----
// 1. The pure draw: an empty pile throws; a non-empty pile draws the top card without mutating its input.
assert.throws(() => drawMainCard([]), (e) => e instanceof PazaakDeckExhaustedError && e.code === 'PAZAAK_DECK_EXHAUSTED');
assert.throws(() => drawMainCard(undefined), PazaakDeckExhaustedError);
{ const pile = buildPazaakMainDeck(); const before = pile.length; const r = drawMainCard(pile); assert.equal(pile.length, before, 'input untouched'); assert.equal(r.mainDeck.length, before - 1); assert.equal(r.card, pile[0]); }
// 2. Source contract: nothing builds a replacement deck outside the start of a set.
const engineSrc = readFileSync('scripts/games/games/pazaak/pazaak-engine.js', 'utf8'); const deckSrc = readFileSync('scripts/games/games/pazaak/pazaak-deck.js', 'utf8');
assert.equal((engineSrc.match(/buildPazaakMainDeck\(\)/g) || []).length, 1, 'the engine builds a deck only at the start of a set');
assert.doesNotMatch(deckSrc, /\?\?\s*buildPazaakMainDeck\(\)\.shift\(\)/, 'drawMainCard no longer falls back to a fresh deck');
// 3. Through the engine: an exhausted pile at the opponent's draw is an explicit failure and the STORED session is untouched.
{
  const g = await fresh([3], []);
  const stored = () => JSON.stringify(g.state());
  g.state().mainDeck = [];
  const before = stored();
  const r = await g.act('end-turn'); // the opponent's turn begins and must draw
  assert.equal(r.ok, false); assert.equal(r.code, 'PAZAAK_DECK_EXHAUSTED'); assert.match(r.error, /main deck is empty/i);
  assert.equal(typeof r.context.setNumber, 'number'); assert(r.context.tableCounts, 'diagnostic context is included');
  assert.equal(stored(), before, 'nothing was persisted, regenerated or discarded');
  assert.equal(g.state().mainDeck.length, 0, 'no replacement deck');
}
// 4. Diagnostic for the "state inconsistency" investigation: through real play the deck and the main cards on the tables always total 40.
{
  const made = await PazaakEngine.createSoloAiSession({ actor, title: 'inv' });
  let sess = made; GameSessionStore.getSession = () => sess; GameSessionStore.upsertSession = async (x) => { sess = x; return x; };
  const seat = sess.seats.find((s) => s.type !== 'ai' && !s.aiProfile);
  const lock = await PazaakEngine.lockSideDeck({ sessionId: sess.id, seatId: seat.seatId, cardIds: ids, actor }); assert.equal(lock?.ok, true, lock?.error);
  let checked = 0;
  for (let i = 0; i < 30 && sess.gameState.phase === 'playing'; i += 1) {
    const st = sess.gameState; const setN = st.setNumber;
    const onTables = Object.values(st.players).reduce((n, p) => n + (p.tableCards || []).filter((c) => c.source === 'main').length, 0);
    assert.equal(st.mainDeck.length + onTables, 40, `deck (${st.mainDeck.length}) + main cards on tables (${onTables}) = 40 in set ${setN}`); checked += 1;
    if (st.activeSeatId !== seat.seatId) break;
    const r = await PazaakEngine.submitAction({ sessionId: sess.id, seatId: seat.seatId, action: i % 3 === 2 ? 'stand' : 'end-turn' });
    if (!r.ok) break;
  }
  assert(checked >= 2, 'the invariant was checked across several turns');
}
console.log('pazaak deck exhaustion: ok');
