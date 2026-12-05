import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.game.user = { id: 'gm', isGM: true, name: 'GM' };
globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
const rt = globalThis.setTimeout; globalThis.setTimeout = (fn, _m, ...a) => rt(fn, 0, ...a);
const { HintaroEngine } = await import('../scripts/games/games/hintaro/hintaro-engine.js');
const { GameSessionStore } = await import('../scripts/games/game-session-store.js');
const { GameNotificationService } = await import('../scripts/games/game-notification-service.js');
GameNotificationService.emitSessionUpdated = () => {};
// HIN-RD-005 (owner-approved 2026-11-29): no all-in / partial calls exist, so there are no side pots to settle. A player who cannot cover a
// wager cannot call it; the call is refused without charging anything, and the player may still drop. Balances never go negative.
let found = 0;
for (let game = 0; game < 30 && !found; game += 1) {
  let session = null; GameSessionStore.getSession = () => session; GameSessionStore.upsertSession = async (s) => { session = s; return s; };
  const made = await HintaroEngine.createSoloAiSession({ actor: { id: 'a1', name: 'Hero', img: '' }, title: 't' }); session = session || made;
  const seat = session.seats.find((s) => s.type !== 'ai' && !s.aiProfile);
  const act = (action, payload = {}) => HintaroEngine.submitAction({ sessionId: session.id, seatId: seat.seatId, action, payload });
  const st = session.gameState;
  const toCall = Math.max(0, (st.betting?.currentBet || 0) - (st.betting?.contributions?.[seat.seatId] || 0));
  if (st.phase !== 'betting' || st.activeSeatId !== seat.seatId || toCall <= 0) continue;
  found += 1;
  st.players[seat.seatId].tableCredits = toCall - 1;
  const snapshot = JSON.stringify(session.gameState);
  const r = await act('call-bet');
  assert.equal(r.ok, false, 'a call the player cannot cover is refused');
  assert.equal(JSON.stringify(session.gameState), snapshot, 'nothing was charged or moved');
  assert.equal(session.gameState.players[seat.seatId].tableCredits, toCall - 1);
  const d = await act('drop'); assert.equal(d.ok, true, d.error);
  for (const p of Object.values(session.gameState.players)) assert.ok(p.tableCredits >= 0, 'no negative balance');
}
assert.ok(found > 0, 'reached a state where the human faces a bet');
console.log('hintaro-no-partial-call OK');
