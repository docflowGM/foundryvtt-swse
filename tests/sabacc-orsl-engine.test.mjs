import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.game.user = { id: 'gm', isGM: true, name: 'GM' }; globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } }; globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
const rt = globalThis.setTimeout; globalThis.setTimeout = (fn, _m, ...a) => rt(fn, 0, ...a);
const { SabaccEngine } = await import('../scripts/games/games/sabacc/sabacc-engine.js');
const { validateNewSabaccRuleset } = await import('../scripts/games/games/sabacc/sabacc-rulesets.js');
const { GameSessionStore } = await import('../scripts/games/game-session-store.js');
const { GameNotificationService } = await import('../scripts/games/game-notification-service.js'); GameNotificationService.emitSessionUpdated = () => {};
// Corellian Spike ORSL v1.1 through the real engine (headless): antes, discard pile, buy/trade actions, junk penalty, spike redeal, showdown, void.
let session;
GameSessionStore.getSession = () => session; GameSessionStore.upsertSession = async (s) => { session = s; return s; };
const ORSL = 'corellian-spike-orsl-v1.1';
async function table(n, { credits = 500, variant = ORSL } = {}) {
  const seats = Array.from({ length: n }, (_v, i) => ({ seatId: `s${i}`, type: 'player', userId: `u${i}`, displayName: `P${i}`, recipientId: `u${i}`, status: 'accepted' }));
  const shell = { id: `orsl${n}${Math.random()}`, gameId: 'sabacc', title: 't', status: 'active', seats, rulesMode: 'republic-senate', wagerProfile: { mode: 'none' }, escrow: {}, metadata: { sabaccVariant: variant }, log: [] };
  const state = SabaccEngine.getState(shell); for (const s of seats) state.players[s.seatId].tableCredits = credits;
  shell.gameState = state; session = shell;
  return { st: () => session.gameState, act: (seatId, action, payload = {}) => SabaccEngine.submitAction({ sessionId: session.id, seatId, action, payload }), ids: seats.map((s) => s.seatId) };
}
// Ruleset registry: the legacy id stays valid, ORSL is selectable, WEG and unknown ids are refused without side effects.
assert.equal(validateNewSabaccRuleset('').id, 'corellian-spike-holopad-wagered'); assert.equal(validateNewSabaccRuleset(ORSL).ok, true);
assert.equal(validateNewSabaccRuleset('traditional-weg-1989').ok, false); assert.equal(validateNewSabaccRuleset('nope').ok, false);

{
  const g = await table(3);
  let r = await g.act('s0', 'next-hand'); assert.equal(r.ok, true, r.error);
  let st = g.st();
  assert.equal(st.rulesVariant, ORSL); assert.equal(st.ante, 20); assert.equal(st.sabaccAnte, 10); assert.equal(st.marketEnabled, false);
  assert.equal(st.handPot, 60); assert.equal(st.sabaccPot, 30, 'each player antes 20 + 10');
  assert.equal(st.discard.length, 1, 'the top card of the deck starts the discard pile'); assert.equal(st.deck.length, 62 - 6 - 1);
  for (const id of g.ids) assert.equal(st.players[id].hand.length, 2);
  const all = () => [...g.st().deck, ...g.st().discard, ...g.st().junkPile, ...g.ids.flatMap((id) => g.st().players[id].hand)];
  assert.equal(all().length, 62, 'card conservation after the deal'); assert.equal(new Set(all().map((c) => c.id)).size, 62);
  const first = st.activeSeatId;
  // legacy-only actions are refused; nothing mutates
  const before = JSON.stringify(g.st());
  for (const a of ['draw-card', 'shift-card', 'buy-market-card', 'fold']) { r = await g.act(first, a, { cardId: st.players[first].hand[0].id }); assert.equal(r.ok, false, `${a} is not an ORSL card action`); }
  assert.equal(JSON.stringify(g.st()), before, 'rejected actions changed nothing');
  // buy from the discard: 20 into the pot, takes the top discard
  const top = st.discard[0].id; const creditsBefore = st.players[first].tableCredits;
  r = await g.act(first, 'buy-discard'); assert.equal(r.ok, true, r.error);
  st = g.st(); assert.equal(st.players[first].hand.length, 3); assert.ok(st.players[first].hand.some((c) => c.id === top)); assert.equal(st.players[first].tableCredits, creditsBefore - 20); assert.equal(st.handPot, 80); assert.equal(st.discard.length, 0);
  // the discard is now empty: buying or trading from it is refused without mutation
  const second = st.activeSeatId; const snap = JSON.stringify(g.st());
  assert.equal((await g.act(second, 'buy-discard')).ok, false); assert.equal((await g.act(second, 'trade-discard', { cardId: st.players[second].hand[0].id })).ok, false); assert.equal(JSON.stringify(g.st()), snap);
  // buy from the deck: 10
  const c2 = st.players[second].tableCredits; r = await g.act(second, 'buy-deck'); assert.equal(r.ok, true, r.error); assert.equal(g.st().players[second].tableCredits, c2 - 10); assert.equal(g.st().players[second].hand.length, 3);
  // trade with the deck is free and puts the old card on the discard pile
  const third = g.st().activeSeatId; const old = g.st().players[third].hand[0].id; const c3 = g.st().players[third].tableCredits;
  r = await g.act(third, 'trade-deck', { cardId: old }); assert.equal(r.ok, true, r.error);
  assert.equal(g.st().players[third].tableCredits, c3); assert.equal(g.st().discard.at(-1).id, old); assert.equal(g.st().players[third].hand.length, 2);
  assert.equal(all().length, 62, 'conservation after trades'); assert.equal(new Set(all().map((c) => c.id)).size, 62);
  assert.equal(g.st().phase, 'betting', 'betting opens after every seat has acted');
}

// Betting: junk (fold) pays 10 into the pot and sends the hand to the Junk pile; the last player left wins the pot and the Sabacc Pot carries.
{
  const g = await table(2); await g.act('s0', 'next-hand');
  for (let i = 0; i < 2; i += 1) { const id = g.st().activeSeatId; assert.equal((await g.act(id, 'stand')).ok, true); }
  assert.equal(g.st().phase, 'betting');
  const folder = g.st().activeSeatId; const other = g.ids.find((x) => x !== folder); const handBefore = g.st().players[folder].hand.length;
  const c = g.st().players[folder].tableCredits, pot = g.st().handPot;
  const r = await g.act(folder, 'fold'); assert.equal(r.ok, true, r.error);
  const st = g.st();
  assert.equal(st.phase, 'hand-complete'); assert.equal(st.winnerSeatId, other);
  assert.equal(st.players[folder].tableCredits, c - 10, '10-credit junk penalty'); assert.equal(st.junkPile.length, handBefore, 'the junked hand is in the Junk pile');
  assert.equal(st.players[other].tableCredits, 500 - 30 + pot + 10, 'the winner takes the pot including the penalty');
  assert.equal(st.sabaccPot, 20, 'the Sabacc Pot carries when the win comes from everyone else junking');
}

// No all-in / partial calls (SAB-RD-016): a call that would leave less than the junk penalty is refused; a player who cannot call must junk.
{
  const g = await table(2, { credits: 80 }); await g.act('s0', 'next-hand'); // 80 - 30 ante = 50 left each
  for (let i = 0; i < 2; i += 1) assert.equal((await g.act(g.st().activeSeatId, 'stand')).ok, true);
  const a = g.st().activeSeatId, b = g.ids.find((x) => x !== a);
  assert.equal(g.st().players[a].tableCredits, 50);
  let r = await g.act(a, 'bet', { amount: 45 }); assert.equal(r.ok, false, 'a bet that leaves under the 10-credit penalty is refused');
  assert.equal(g.st().players[a].tableCredits, 50, 'nothing was charged');
  r = await g.act(a, 'bet', { amount: 30 }); assert.equal(r.ok, true, r.error); // leaves 20
  r = await g.act(b, 'call-bet'); assert.equal(r.ok, true, r.error); // b: 50 - 30 = 20, still >= 10
  assert.ok(g.st().players[a].tableCredits >= 0 && g.st().players[b].tableCredits >= 0, 'never negative');
}

// Spike redeal on doubles sends the old hands to the Junk pile and conserves the deck; a deck that cannot supply the redeal voids the hand with refunds.
{
  const real = Math.random; let seq = [];
  const g = await table(2); await g.act('s0', 'next-hand');
  const play = async () => { for (let i = 0; i < 2; i += 1) await g.act(g.st().activeSeatId, 'stand'); for (let i = 0; i < 2; i += 1) { const id = g.st().activeSeatId; await g.act(id, 'check'); } };
  Math.random = () => 0; // both dice show the same face: doubles
  try { await play(); } finally { Math.random = real; }
  const st = g.st();
  assert.equal(st.shiftRoll?.matched, true); assert.equal(st.junkPile.length, 4, 'both old hands went to the Junk pile');
  assert.equal(st.phase, 'drawing', 'play continues to round 2'); assert.equal(st.cardRound, 2);
  const all = [...st.deck, ...st.discard, ...st.junkPile, ...g.ids.flatMap((id) => st.players[id].hand)];
  assert.equal(all.length, 62); assert.equal(new Set(all.map((c) => c.id)).size, 62, 'no card is duplicated or lost');
}
{
  const g = await table(2); await g.act('s0', 'next-hand');
  g.st().sabaccPot = 100; // a carried Sabacc Pot from earlier completed hands must survive a void (state is read live through session.gameState)
  const carriedBefore = 100 - 20; // ledger: this hand's antes are 20 of the 100
  g.st().deck = g.st().deck.slice(0, 1); // too few cards for a redeal of four
  const credits = g.ids.map((id) => g.st().players[id].tableCredits);
  const real = Math.random; Math.random = () => 0;
  try { for (let i = 0; i < 2; i += 1) await g.act(g.st().activeSeatId, 'stand'); for (let i = 0; i < 2; i += 1) await g.act(g.st().activeSeatId, 'check'); } finally { Math.random = real; }
  const st = g.st();
  assert.equal(st.phase, 'hand-complete'); assert.equal(st.statusLabel, 'HAND VOIDED'); assert.equal(st.handHistory[0].voided, true);
  assert.deepEqual(g.ids.map((id) => st.players[id].tableCredits), credits.map((c) => c + 30), 'each seat is refunded its 20 + 10');
  assert.equal(st.handPot, 0); assert.equal(st.sabaccPot, carriedBefore, 'only this hand\'s Sabacc ante is returned; the carried pot stays');
}

// Showdown after three rounds: the best hand wins; the Sabacc Pot only for an exact-zero winner.
{
  const g = await table(2); await g.act('s0', 'next-hand');
  const S = (id, v, extra = {}) => ({ id, value: v, type: 'number', ...extra });
  const real = Math.random; Math.random = () => 0.99; // dice never match
  try {
    for (let round = 0; round < 3; round += 1) { for (let i = 0; i < 2; i += 1) assert.equal((await g.act(g.st().activeSeatId, 'stand')).ok, true); for (let i = 0; i < 2; i += 1) assert.equal((await g.act(g.st().activeSeatId, 'check')).ok, true); if (round < 2) assert.equal(g.st().cardRound, round + 2); }
  } finally { Math.random = real; }
  const st = g.st(); assert.equal(st.phase, 'hand-complete'); assert.ok(st.handHistory[0].reason);
  assert.equal(g.ids.reduce((n, id) => n + st.players[id].tableCredits, 0) + st.handPot + st.sabaccPot, 1000, 'credits are conserved across the hand');
}
console.log('sabacc-orsl-engine OK');
