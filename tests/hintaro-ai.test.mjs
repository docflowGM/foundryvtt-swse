import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.game.user = { id: 'gm', isGM: true, name: 'GM' }; globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } }; globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
const rt = globalThis.setTimeout; globalThis.setTimeout = (fn, _m, ...a) => rt(fn, 0, ...a);
const ai = await import('../scripts/games/games/hintaro/hintaro-ai.js');
const { HintaroEngine } = await import('../scripts/games/games/hintaro/hintaro-engine.js');
const { GameSessionStore } = await import('../scripts/games/game-session-store.js');
const { GameNotificationService } = await import('../scripts/games/game-notification-service.js'); GameNotificationService.emitSessionUpdated = () => {};
const T = 'tukar', K = 'kulro';
const seeded = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const obs = ({ self, opp = [], credits = 500, phase = 'betting', betting = { currentBet: 0, paid: 0, minBet: 10, minRaise: 10, stage: 'open-table' }, pot = 20, ante = 10 }) => ({
  version: 1, phase, round: 1, ante, pot, isHintaron: false,
  betting: betting ? { ...betting, toCall: Math.max(0, betting.currentBet - betting.paid) } : null,
  self: { seatId: 's', dice: self, tableCredits: credits, rerolled: false, kept: false },
  opponents: opp.map((dice, i) => ({ seatId: `o${i}`, dice, tableCredits: 500, rerolled: true, kept: false }))
});
const prof = (difficulty, personality = 'methodical', extra = {}) => ({ difficulty, personality, fairness: 'fair', mistakeRate: 0, gmControlled: false, ...extra });
const STRONG = [[K, K], [K, K]]; const BLANKS = [[], []]; const TOPRANK = [[T, T], [K, K]];

// ---- fairness: the observation is a frozen whitelist; the special die and any secret never appear ----
{
  const state = { phase: 'betting', round: 2, ante: 10, pot: 30, hintaronSeatId: 'a', hintaroDie: { hin: 1, taro: 0, label: 'SECRET_SPECIAL_DIE' }, rng: 'SECRET_RNG', players: {
    a: { dice: [[T], [K]], symbols: [T, K], tableCredits: 100, secretNote: 'SECRET_A' }, b: { dice: [[T, T], []], symbols: [T, T], tableCredits: 80, hiddenPlan: 'SECRET_B' }, c: { dice: [[]], dropped: true, tableCredits: 5 } }, betting: { currentBet: 10, minBet: 10, minRaise: 10, contributions: { a: 0 }, stage: 'open-table' } };
  const o = ai.buildHintaroObservation({}, state, 'a');
  const text = JSON.stringify(o);
  for (const secret of ['SECRET_SPECIAL_DIE', 'SECRET_RNG', 'SECRET_A', 'SECRET_B', 'hintaroDie']) assert(!text.includes(secret), `no ${secret} in the observation`);
  assert.equal(o.opponents.length, 1, 'dropped seats are not opponents'); assert.deepEqual(o.opponents[0].dice, [[T, T], []], 'other seats\' dice are public');
  assert.equal(o.betting.toCall, 10); assert(Object.isFrozen(o) && Object.isFrozen(o.self) && Object.isFrozen(o.opponents[0].dice[0]), 'deeply frozen');
  assert.throws(() => { 'use strict'; o.self.tableCredits = 999; }, TypeError);
}

// ---- legal actions mirror the engine's limits (no all-in) ----
{
  const types = (o) => ai.legalHintaroBettingActions(o).map((a) => a.type);
  assert.deepEqual(types(obs({ self: STRONG, credits: 30, betting: { currentBet: 100, paid: 0, minBet: 10, minRaise: 10, stage: 'open-table' } })), ['drop'], 'cannot afford the call: only Drop');
  assert.deepEqual(types(obs({ self: STRONG, credits: 500, betting: { currentBet: 100, paid: 0, minBet: 10, minRaise: 10, stage: 'open-table' } })), ['drop', 'call-bet', 'raise']);
  assert.deepEqual(types(obs({ self: STRONG, credits: 500, betting: { currentBet: 100, paid: 0, minBet: 10, minRaise: 10, stage: 'final-meet' } })), ['drop', 'call-bet'], 'a raised bet must be met or dropped');
  assert.deepEqual(types(obs({ self: STRONG, credits: 5, betting: { currentBet: 0, paid: 0, minBet: 10, minRaise: 10, stage: 'open-table' } })), ['check'], 'cannot afford the minimum bet');
  assert.deepEqual(types(obs({ self: STRONG, phase: 'reroll', betting: null })), []);
}

// ---- probability engine ----
{
  const same = [[T], [T]]; // identical hands: the shared special die can never separate them
  const e = ai.evaluateHintaroPosition(obs({ self: same, opp: [same] }), { rerollIndex: -1, opponents: 'keep', budget: 100 });
  assert.equal(e.pWin, 0, 'identical hands never win under a shared cancellation'); assert.equal(e.pLoss, 0); assert.equal(e.scenarios, 6); assert.equal(e.exact, true);
  assert(Math.abs(e.pWin + e.pTie + e.pLoss + e.pCarry - 1) < 1e-12, 'outcomes partition the space');
  const strong = ai.evaluateHintaroPosition(obs({ self: STRONG, opp: [BLANKS] }), { rerollIndex: -1, opponents: 'keep', budget: 100 });
  assert(Math.abs(strong.pWin - 4 / 6) < 1e-12, 'Quad Kulro survives a blank or a Hin (4 of 6 special faces); a Taro leaves no winner'); assert(Math.abs(strong.pCarry - 2 / 6) < 1e-12);
  const reroll = ai.evaluateHintaroPosition(obs({ self: same, opp: [BLANKS] }), { rerollIndex: 0, opponents: 'keep', budget: 1000 });
  assert.equal(reroll.scenarios, 36, 'six regular faces x six special faces');
  const s1 = ai.evaluateHintaroPosition(obs({ self: same, opp: [same] }), { rerollIndex: 0, opponents: 'keep', budget: 10, rng: seeded(7) });
  const s2 = ai.evaluateHintaroPosition(obs({ self: same, opp: [same] }), { rerollIndex: 0, opponents: 'keep', budget: 10, rng: seeded(7) });
  assert.equal(s1.exact, false); assert.equal(s1.scenarios, 10); assert.deepEqual(s1, s2, 'sampling is reproducible from the injected random source');
}

// ---- reroll choice ----
{
  const o = obs({ self: [[T, T], [K]], opp: [[[T, T], []]], phase: 'reroll', betting: null });
  const d = ai.chooseHintaroReroll(o, prof('grandmaster'), seeded(1));
  assert.equal(d.type, 'reroll-die', 'T,T,K cannot win; rerolling the lone Kulro die gives a real chance');
  const brute = [-1, 0, 1].map((i) => ({ i, v: ai.evaluateHintaroPosition(o, { rerollIndex: i, opponents: 'best-reroll', budget: 60000 }).share })).sort((a, b) => b.v - a.v)[0].i;
  assert.equal(d.dieIndex, brute, 'the chosen die is the argmax of expected pot share');
  assert.equal(ai.chooseHintaroReroll(obs({ self: STRONG, opp: [BLANKS], phase: 'reroll', betting: null }), prof('pro'), seeded(1)).type, 'keep-roll', 'a made hand (Quad Kulro survives two thirds of the special faces) is kept');
  // T,T,K,K only survives a blank special face, so rerolling toward K,K,K,K is better: the AI notices what a rank-only view cannot
  assert.equal(ai.chooseHintaroReroll(obs({ self: TOPRANK, opp: [BLANKS], phase: 'reroll', betting: null }), prof('pro'), seeded(1)).type, 'reroll-die');
  assert.deepEqual(ai.chooseHintaroReroll(o, prof('hard'), seeded(3)), ai.chooseHintaroReroll(o, prof('hard'), seeded(3)), 'same observation + seed -> same decision');
  assert.equal(ai.chooseHintaroReroll(o, prof('hard', 'methodical', { gmControlled: true }), seeded(1)).type, 'yield-to-gm');
}

// ---- betting ----
{
  const facing = (pot, credits = 1000) => obs({ self: [[T], [K]], opp: [TOPRANK], credits, pot, betting: { currentBet: 20, paid: 0, minBet: 10, minRaise: 10, stage: 'open-table' } });
  // pot odds: the same dice and the same 20 to call -- a worthwhile call with a big pot, a drop with an empty one
  assert.equal(ai.chooseHintaroBetting(facing(100000), prof('hard'), seeded(1)).type, 'call-bet');
  assert.equal(ai.chooseHintaroBetting(facing(0), prof('hard'), seeded(1)).type, 'drop');
  assert.equal(ai.chooseHintaroBetting(facing(100000), prof('medium'), seeded(1)).type, 'call-bet', 'Medium also uses pot odds');
  // unaffordable: never an action the seat cannot pay; never a stall
  for (const level of ['easy', 'medium', 'hard', 'pro', 'grandmaster']) {
    const d = ai.chooseHintaroBetting(obs({ self: STRONG, opp: [BLANKS], credits: 30, betting: { currentBet: 100, paid: 0, minBet: 10, minRaise: 10, stage: 'open-table' } }), prof(level), seeded(1));
    assert.equal(d.type, 'drop', `${level}: cannot afford the call`);
  }
  // strong hand facing a bet: Hard+ presses with a raise (aggressive, random source low); a cautious Easy does not raise
  const press = obs({ self: STRONG, opp: [BLANKS], credits: 500, pot: 30, betting: { currentBet: 10, paid: 0, minBet: 10, minRaise: 10, stage: 'open-table' } });
  const raised = ai.chooseHintaroBetting(press, prof('hard', 'aggressive'), () => 0); assert.equal(raised.type, 'raise'); assert(raised.amount >= 10 && raised.amount <= 480);
  assert.equal(ai.chooseHintaroBetting(press, prof('hard', 'cautious'), () => 0).type, 'call-bet', 'a cautious seat has no raise propensity');
  assert.notEqual(ai.chooseHintaroBetting(press, prof('easy', 'aggressive'), () => 0).type, 'raise', 'Easy never raises');
  // open table: value bet with a strong hand, check with nothing
  const open = (self, opp) => obs({ self, opp: [opp], credits: 500, pot: 20 });
  assert.equal(ai.chooseHintaroBetting(open(STRONG, BLANKS), prof('hard'), () => 0.99).type, 'bet');
  // bluffing: bounded, seeded, personality-gated, never for Easy; never in a spot the seat cannot afford
  const weakOpen = open(BLANKS, TOPRANK);
  assert.equal(ai.chooseHintaroBetting(weakOpen, prof('hard', 'deceptive'), () => 0).reason, 'bluff');
  assert.equal(ai.chooseHintaroBetting(weakOpen, prof('hard', 'deceptive'), () => 0.99).type, 'check', 'no bluff when the random source says no');
  assert.notEqual(ai.chooseHintaroBetting(weakOpen, prof('hard', 'cautious'), () => 0).reason, 'bluff', 'a cautious seat never bluffs');
  assert.notEqual(ai.chooseHintaroBetting(weakOpen, prof('easy', 'deceptive'), () => 0).reason, 'bluff', 'Easy never bluffs');
  assert.notEqual(ai.chooseHintaroBetting(obs({ self: BLANKS, opp: [TOPRANK], credits: 50, pot: 20 }), prof('hard', 'deceptive'), () => 0).reason, 'bluff', 'a bluff is at most a tenth of the bankroll');
  // bluff frequency follows the personality rate (reproducible)
  let bluffs = 0; const rng = seeded(11); for (let i = 0; i < 2000; i += 1) if (ai.chooseHintaroBetting(weakOpen, prof('hard', 'deceptive'), rng).reason === 'bluff') bluffs += 1;
  assert(bluffs / 2000 > 0.09 && bluffs / 2000 < 0.15, `deceptive bluff rate ~12% (${bluffs / 20}%)`);
  // GM-controlled: never acts
  assert.equal(ai.chooseHintaroBetting(press, prof('grandmaster', 'methodical', { gmControlled: true }), seeded(1)).type, 'yield-to-gm');
  // mistakes only come from the shared mistakeRate and never throw away a strong spot on Medium+
  let mistakes = 0; const r2 = seeded(5); for (let i = 0; i < 400; i += 1) if (ai.chooseHintaroBetting(press, prof('hard', 'methodical', { mistakeRate: 0.45 }), r2).reason === 'mistake') mistakes += 1;
  assert.equal(mistakes, 0, 'a strong hand is never thrown away by a random mistake');
}

// ---- engine integration: no stall, GM control honoured in betting, every tier/personality plays whole rounds ----
const actor = { id: 'a1', name: 'Hero', img: '' };
async function solo(aiProfile = null) {
  let session = null; GameSessionStore.getSession = () => session; GameSessionStore.upsertSession = async (s) => { session = s; return s; };
  const made = await HintaroEngine.createSoloAiSession({ actor, title: 't' }); session = session || made;
  const seat = session.seats.find((s) => s.type !== 'ai' && !s.aiProfile); const aiSeat = session.seats.find((s) => s.type === 'ai' || s.aiProfile);
  if (aiProfile) { aiSeat.aiProfile = { ...(aiSeat.aiProfile || {}), ...aiProfile }; session.seats = session.seats.map((s) => (s.seatId === aiSeat.seatId ? aiSeat : s)); }
  return { get session() { return session; }, seat, aiSeat, st: () => session.gameState, act: (action, payload = {}) => HintaroEngine.submitAction({ sessionId: session.id, seatId: seat.seatId, action, payload }) };
}
// Put the table in a known betting state: the human to act, no live bet, both seats flush.
function resetBetting(g) {
  const st = g.st(); st.phase = 'betting'; st.pot = 20; st.activeSeatId = g.seat.seatId;
  st.betting = { currentBet: 0, minBet: 10, minRaise: 10, actedSeatIds: [], contributions: {}, lastAggressorSeatId: null, stage: 'open-table', hintaronDecisionOffered: false };
  for (const p of Object.values(st.players)) { p.dropped = false; p.tableCredits = 490; p.rerolled = false; p.kept = false; }
}
{ // the unaffordable-call stall: the AI holds 3 credits and faces a 20 bet
  const g = await solo(); resetBetting(g); const foe = g.st().players[g.aiSeat.seatId];
  foe.tableCredits = 3; foe.dice = [[T], [T]]; foe.symbols = [T, T];
  const r = await g.act('bet', { amount: 20 }); assert.equal(r.ok, true, r.error);
  assert.notEqual(`${g.st().phase}:${g.st().activeSeatId}`, `betting:${g.aiSeat.seatId}`, 'the table is not left waiting on the automated seat');
  assert.equal(g.st().players[g.aiSeat.seatId].dropped, true, 'the AI dropped instead of stalling');
}
{ // GM-controlled: the AI never bets for itself
  const g = await solo({ fairness: 'gmControlled', gmControlled: true }); resetBetting(g); const foe = g.st().players[g.aiSeat.seatId];
  const r = await g.act('bet', { amount: 20 }); assert.equal(r.ok, true, r.error);
  assert.equal(g.st().phase, 'betting'); assert.equal(g.st().activeSeatId, g.aiSeat.seatId, 'the GM-controlled seat is left to the GM');
  assert.equal(g.st().players[g.aiSeat.seatId].dropped, false, 'the AI did not drop for itself'); assert.equal(g.st().players[g.aiSeat.seatId].tableCredits, 490, 'the AI did not call for itself');
  assert.equal(g.st().betting.currentBet, 20); assert.equal(g.st().pot, 40, 'only the human bet moved credits');
}
{ // every difficulty x personality plays whole rounds through the real engine
  const levels = ['easy', 'medium', 'hard', 'pro', 'grandmaster']; const people = ['cautious', 'aggressive', 'reckless', 'methodical', 'opportunist', 'showboat', 'grinder', 'desperate', 'deceptive', 'forceTouched'];
  let rounds = 0;
  for (const difficulty of levels) for (const personality of people) {
    const g = await solo({ difficulty, personality, fairness: 'fair' });
    for (let round = 0; round < 2; round += 1) {
      if (['ready', 'round-complete'].includes(g.st().phase)) { const n = await g.act('next-round'); if (!n.ok) break; }
      for (let step = 0; step < 40 && !['round-complete', 'complete'].includes(g.st().phase); step += 1) {
        const st = g.st(); if (st.activeSeatId !== g.seat.seatId) break;
        let r;
        if (st.phase === 'betting') { const toCall = Math.max(0, (st.betting?.currentBet || 0) - (st.betting?.contributions?.[g.seat.seatId] || 0)); r = await g.act(toCall > 0 ? 'call-bet' : 'check'); } else r = await g.act('keep-roll');
        assert.equal(r.ok, true, `${difficulty}/${personality}: ${r.error}`);
      }
      assert(['round-complete', 'complete'].includes(g.st().phase), `${difficulty}/${personality}: the round finished (no stall)`); rounds += 1;
    }
  }
  assert.equal(rounds, 100);
}
console.log('hintaro ai: ok');
