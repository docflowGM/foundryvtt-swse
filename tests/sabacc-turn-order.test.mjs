import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.game.user = { id: 'gm', isGM: true, name: 'GM' }; globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } }; globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
const rt = globalThis.setTimeout; globalThis.setTimeout = (fn, _m, ...a) => rt(fn, 0, ...a);
const { SabaccEngine } = await import('../scripts/games/games/sabacc/sabacc-engine.js');
const { GameSessionStore } = await import('../scripts/games/game-session-store.js');
const { GameNotificationService } = await import('../scripts/games/game-notification-service.js'); GameNotificationService.emitSessionUpdated = () => {};
// Variant-independent turn-flow defects from the Sabacc audit (SAB-CODE-001/002/004). Tables of 2-6 human seats through the real engine.
let session;
GameSessionStore.getSession = () => session; GameSessionStore.upsertSession = async (s) => { session = s; return s; };
async function table(n, { credits = null } = {}) {
  const seats = Array.from({ length: n }, (_v, i) => ({ seatId: `s${i}`, type: 'player', userId: `u${i}`, displayName: `P${i}`, recipientId: `u${i}`, status: 'accepted' }));
  const shell = { id: `sab${n}`, gameId: 'sabacc', title: 't', status: 'active', seats, rulesMode: 'republic-senate', wagerProfile: { mode: 'none' }, escrow: {}, metadata: {}, log: [] };
  const state = SabaccEngine.getState(shell); if (credits) for (const [id, c] of Object.entries(credits)) state.players[id].tableCredits = c;
  shell.gameState = state; session = shell;
  return { seats, st: () => session.gameState, act: (seatId, action, payload = {}) => SabaccEngine.submitAction({ sessionId: session.id, seatId, action, payload }), ids: seats.map((s) => s.seatId) };
}
const standEvents = (g, round) => (g.st().eventLog || []).filter((e) => e.type === 'stand');

// R01: two seats. The first Stands; the second still gets exactly one action in the SAME card round, before betting opens.
{
  const g = await table(2); let r = await g.act('s0', 'next-hand'); assert.equal(r.ok, true, r.error);
  const dealer = g.st().dealerSeatId; const first = g.st().activeSeatId; const second = g.ids.find((id) => id !== first);
  assert.notEqual(first, dealer, 'the dealer does not act first'); assert.equal(g.st().phase, 'drawing');
  r = await g.act(first, 'stand'); assert.equal(r.ok, true, r.error);
  assert.equal(g.st().phase, 'drawing', 'betting must not open before the second seat has acted'); assert.equal(g.st().activeSeatId, second, 'the second seat is now to act');
  r = await g.act(second, 'stand'); assert.equal(r.ok, true, r.error);
  assert.equal(g.st().phase, 'betting', 'betting opens only after every eligible seat has acted');
}
// R02: three seats. The first two Stand; the third still acts.
{
  const g = await table(3); await g.act('s0', 'next-hand');
  const order = []; let guard = 0;
  while (g.st().phase === 'drawing' && guard++ < 10) { const who = g.st().activeSeatId; order.push(who); const r = await g.act(who, 'stand'); assert.equal(r.ok, true, r.error); }
  assert.equal(new Set(order).size, 3, `all three seats acted exactly once: ${order}`); assert.equal(order.length, 3); assert.equal(g.st().phase, 'betting');
}
// R03/R04/R06: every surviving seat acts once in each of the three card rounds; a fold never causes a skip; betting only after all card actions
{
  const g = await table(4); await g.act('s0', 'next-hand');
  const perRound = {};
  for (let round = 1; round <= 3; round += 1) {
    assert.equal(g.st().cardRound, round, `card round ${round}`); assert.equal(g.st().phase, 'drawing');
    const acted = []; let guard = 0;
    while (g.st().phase === 'drawing' && guard++ < 10) {
      const who = g.st().activeSeatId; acted.push(who);
      const r = await g.act(who, round === 1 && acted.length === 2 ? 'fold' : 'stand'); assert.equal(r.ok, true, r.error); // the second seat folds in round 1
    }
    perRound[round] = acted;
    const live = g.ids.filter((id) => !g.st().players[id].folded);
    assert.deepEqual([...new Set(acted)].sort(), (round === 1 ? g.ids : live).slice().sort(), `round ${round}: every eligible seat acted`); assert.equal(acted.length, new Set(acted).size, 'no seat acts twice in a round');
    assert.equal(g.st().phase, 'betting');
    let bg = 0; while (g.st().phase === 'betting' && bg++ < 10) { const who = g.st().activeSeatId; const r = await g.act(who, 'check'); assert.equal(r.ok, true, r.error); }
    if (round < 3) assert.equal(g.st().phase, 'drawing', 'the next card round follows the spike');
  }
  assert.notEqual(g.st().phase, 'drawing', 'three rounds completed'); assert.equal(Object.keys(perRound).length, 3);
  const folded = g.ids.find((id) => g.st().players[id].folded); assert(folded, 'one seat folded in round 1'); assert(!perRound[2].includes(folded) && !perRound[3].includes(folded), 'a folded seat never acts again');
}
// R07: action order starts with the seat to the dealer's left (next in seat order) for 2, 3, 4 and 6 seats; the dealer rotates each hand
for (const n of [2, 3, 4, 6]) {
  const g = await table(n); await g.act('s0', 'next-hand');
  const idx = g.ids.indexOf(g.st().dealerSeatId);
  assert.equal(g.st().activeSeatId, g.ids[(idx + 1) % n], `${n} seats: first to act is the seat after the dealer`);
  const firstDealer = g.st().dealerSeatId;
  // finish the hand: everyone stands and checks through three rounds
  let guard = 0;
  while (!['hand-complete', 'complete'].includes(g.st().phase) && guard++ < 80) { const who = g.st().activeSeatId; const act = g.st().phase === 'betting' ? 'check' : 'stand'; const r = await g.act(who, act); if (!r.ok) break; }
  assert.equal(g.st().phase, 'hand-complete', `${n} seats: the hand completed`);
  const r = await g.act('s0', 'next-hand'); assert.equal(r.ok, true, r.error);
  assert.equal(g.st().dealerSeatId, g.ids[(g.ids.indexOf(firstDealer) + 1) % n], `${n} seats: the dealer moves one seat on the next hand`);
  assert.equal(g.st().activeSeatId, g.ids[(g.ids.indexOf(g.st().dealerSeatId) + 1) % n], `${n} seats: order follows the new dealer`);
}
// E01: a seat that cannot cover the COMBINED ante is folded without any partial deduction
{
  const g = await table(3, { credits: { s0: 12 } }); const r = await g.act('s0', 'next-hand'); assert.equal(r.ok, true, r.error);
  const p = g.st().players.s0; assert.equal(p.folded, true, 'the seat that cannot cover both antes is folded');
  assert.equal(p.tableCredits, 12, 'no partial ante was taken'); assert.equal(g.st().handPot + g.st().sabaccPot, 2 * (g.st().ante + g.st().sabaccAnte), 'only the two seats that paid contributed to the pots');
}
// Solo against the AI: the dealer rotation and the corrected ordering never leave the table waiting (several whole hands)
{
  const made = await SabaccEngine.createSoloAiSession({ actor: { id: 'a1', name: 'Hero', img: '' }, title: 'solo' });
  session = session || made; const me = session.seats.find((x) => x.type !== 'ai' && !x.aiProfile).seatId;
  for (let hand = 0; hand < 4; hand += 1) {
    if (['ready', 'hand-complete'].includes(session.gameState.phase)) { const r = await SabaccEngine.submitAction({ sessionId: session.id, seatId: me, action: 'next-hand' }); assert.equal(r.ok, true, r.error); }
    let guard = 0;
    while (!['hand-complete', 'complete'].includes(session.gameState.phase) && guard++ < 60) {
      if (session.gameState.activeSeatId !== me) break;
      const gs = session.gameState; const toCall = gs.phase === 'betting' ? Math.max(0, (gs.betting?.currentBet || 0) - (gs.betting?.contributions?.[me] || 0)) : 0;
      const r = await SabaccEngine.submitAction({ sessionId: session.id, seatId: me, action: gs.phase === 'betting' ? (toCall > 0 ? 'call-bet' : 'check') : 'stand' });
      assert.equal(r.ok, true, `${gs.phase}: ${r.error}`);
    }
    assert.equal(session.gameState.phase, 'hand-complete', `solo hand ${hand + 1} completed (no stall)`);
  }
}
console.log('sabacc turn order: ok');
