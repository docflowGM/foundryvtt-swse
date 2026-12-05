#!/usr/bin/env node
/**
 * Seeded Pazaak AI benchmark (OFFLINE HARNESS, not the Foundry runtime).
 *
 * Plays complete matches (first to three sets, four-card side hands dealt once, a fresh 40-card main deck per set, one side card per turn,
 * compulsory draw, auto-stand on 20 / filled table) between two AI profiles using the PRODUCTION rule functions (applyPazaakSideCard,
 * comparePazaakSet) and the PRODUCTION AI facade. The turn loop is a faithful model of the engine's documented turn structure, not the engine itself.
 * Every random draw comes from one seeded stream, so a (seed, pairing) result is reproducible. Sides are swapped on alternate matches.
 *
 *   node tools/pazaak-ai-benchmark.mjs [matches=200] [seed=1]
 */
import { registerFoundryPathLoader } from '../tests/helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../tests/helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
const deck = await import('../scripts/games/games/pazaak/pazaak-deck.js');
const rules = await import('../scripts/games/games/pazaak/pazaak-rules.js');
const { PazaakAi } = await import('../scripts/games/games/pazaak/pazaak-ai.js');
const { mulberry32, PAZAAK_POLICY_TIERS } = await import('../scripts/games/games/pazaak/pazaak-ai-policy.js');
// Experiments only: PAZAAK_BENCH_TIER='medium:rollouts=96,oppStandAt=18' overrides a tier for this process (the shipped table is untouched).
for (const spec of String(process.env.PAZAAK_BENCH_TIER || '').split(';').filter(Boolean)) { const [name, kv] = spec.split(':'); for (const pair of kv.split(',')) { const [k, v] = pair.split('='); PAZAAK_POLICY_TIERS[name][k] = Number(v); } }
const ONLY = process.env.PAZAAK_BENCH_ONLY || '';

const MATCHES = Number(process.argv[2]) || 200; const SEED = Number(process.argv[3]) || 1;
const realRandom = Math.random;
const clone = (v) => JSON.parse(JSON.stringify(v));
const STATS = { policy: { plays: 0, busts: 0, turns: 0, sets: 0, standsAt: {} }, legacy: { plays: 0, busts: 0, turns: 0, sets: 0, standsAt: {} } };

function playMatch(profiles, seed, firstSeat) {
  Math.random = mulberry32(seed);
  const ids = ['A', 'B'];
  const sideDeck = deck.buildDefaultPazaakSideDeckIds('balanced');
  const players = Object.fromEntries(ids.map((id) => [id, { seatId: id, hand: process.env.PAZAAK_BENCH_NOHAND ? [] : deck.buildOpeningHand(sideDeck), tableCards: [], setsWon: 0, stood: false, bust: false, filledTable: false, sideCardPlayedThisTurn: false, tiebreakerUsed: false }]));
  const state = { players, setNumber: 0, mainDeck: [], setHistory: [] };
  let first = firstSeat; let guard = 0;
  while (ids.every((id) => players[id].setsWon < deck.PAZAAK_SETS_TO_WIN) && guard < 60) {
    guard += 1; state.setNumber += 1; state.mainDeck = deck.buildPazaakMainDeck();
    for (const id of ids) Object.assign(players[id], { tableCards: [], stood: false, bust: false, filledTable: false, sideCardPlayedThisTurn: false, tiebreakerUsed: false });
    let turn = first; let spins = 0;
    while (!ids.every((id) => players[id].stood || players[id].bust) && spins < 80) {
      spins += 1; const p = players[turn];
      if (!p.stood && !p.bust) takeTurn(p, state, profiles[turn]);
      const other = ids.find((id) => id !== turn); turn = (players[other].stood || players[other].bust) ? turn : other;
    }
    const result = rules.comparePazaakSet(ids.map((id) => players[id]));
    state.setHistory.push({ scores: ids.map((id) => ({ seatId: id, score: rules.scorePazaakPlayer(players[id]), bust: players[id].bust })) });
    if (result.winnerSeatId) players[result.winnerSeatId].setsWon += 1;
    first = ids.find((id) => id !== first);
  }
  const winner = ids.find((id) => players[id].setsWon >= deck.PAZAAK_SETS_TO_WIN) || null;
  Math.random = realRandom;
  return { winner, sets: ids.map((id) => players[id].setsWon) };
}

function takeTurn(p, state, profile) {
  const st = STATS[profile.legacy || profile.difficulty === 'easy' ? 'legacy' : 'policy']; st.turns += 1;
  p.sideCardPlayedThisTurn = false;
  if (p.tableCards.length < deck.PAZAAK_TABLE_LIMIT) { const d = deck.drawMainCard(state.mainDeck); state.mainDeck = d.mainDeck; p.tableCards.push(d.card); }
  for (let step = 0; step < 4; step += 1) {
    const score = rules.scorePazaakPlayer(p);
    if (rules.hasFilledPazaakTable(p) || score === deck.PAZAAK_TARGET) { p.stood = true; if (rules.hasFilledPazaakTable(p)) p.filledTable = true; return; }
    const choice = PazaakAi.chooseTurn(p, profile, { state, session: { id: 'bench' } });
    if (choice.type === 'play-side-card' && !p.sideCardPlayedThisTurn) {
      const res = rules.applyPazaakSideCard(p, choice.cardInstanceId, choice.choice || {});
      if (res.ok) { st.plays += 1; Object.assign(p, res.player, { seatId: p.seatId }); continue; }
    }
    if (choice.type === 'stand' && rules.scorePazaakPlayer(p) <= deck.PAZAAK_TARGET) { p.stood = true; const sc = rules.scorePazaakPlayer(p); st.standsAt[sc] = (st.standsAt[sc] || 0) + 1; return; }
    { const sc = rules.scorePazaakPlayer(p); if (sc <= deck.PAZAAK_TARGET) { st.endsAt = st.endsAt || {}; st.endsAt[sc] = (st.endsAt[sc] || 0) + 1; } }
    break; // end turn
  }
  if (rules.scorePazaakPlayer(p) > deck.PAZAAK_TARGET) { p.bust = true; st.busts += 1; }
}

function pair(label, a, b) {
  if (ONLY && !label.includes(ONLY)) return null;
  let wins = 0, losses = 0, draws = 0;
  for (let m = 0; m < MATCHES; m += 1) {
    const aIsA = m % 2 === 0; const profiles = aIsA ? { A: a, B: b } : { A: b, B: a };
    const r = playMatch(profiles, SEED * 100003 + m, m % 4 < 2 ? 'A' : 'B');
    const aSeat = aIsA ? 'A' : 'B';
    if (r.winner === aSeat) wins += 1; else if (r.winner) losses += 1; else draws += 1;
  }
  const n = wins + losses; const p = n ? wins / n : 0.5; const se = n ? Math.sqrt(p * (1 - p) / n) : 0;
  console.log(`${label.padEnd(38)} ${(p * 100).toFixed(1).padStart(5)}% +/- ${(196 * se).toFixed(1).padStart(4)} (W ${wins} L ${losses} D ${draws})`);
  return { label, wins, losses, draws, rate: p, ci: 1.96 * se };
}

const P = (difficulty, personality = 'methodical', extra = {}) => ({ difficulty, personality, fairness: 'fair', ...extra });
// "legacy" = the pre-policy threshold heuristic: Easy always keeps it, and the harness can force it by hiding table state via the 'legacy' flag.
const realChoose = PazaakAi.chooseTurn.bind(PazaakAi);
PazaakAi.chooseTurn = (player, profile, ctx = {}) => profile?.legacy ? realChoose(player, profile, { ...ctx, state: undefined }) : realChoose(player, profile, ctx);

console.log(`Pazaak AI benchmark: ${MATCHES} matches per pairing, seed ${SEED}, sides swapped every match (A's win rate)`);
const rows = [];
rows.push(pair('Medium policy vs Medium legacy', P('medium'), P('medium', 'methodical', { legacy: true })));
rows.push(pair('Hard policy vs Hard legacy', P('hard'), P('hard', 'methodical', { legacy: true })));
rows.push(pair('Grandmaster policy vs Grandmaster legacy', P('grandmaster'), P('grandmaster', 'methodical', { legacy: true })));
rows.push(pair('Medium policy vs Easy', P('medium'), P('easy')));
rows.push(pair('Hard policy vs Medium policy', P('hard'), P('medium')));
rows.push(pair('Grandmaster policy vs Hard policy', P('grandmaster'), P('hard')));
rows.push(pair('Grandmaster policy vs Easy', P('grandmaster'), P('easy')));
if (process.env.PAZAAK_BENCH_STATS) console.log(JSON.stringify(STATS));
if (process.env.PAZAAK_BENCH_JSON) console.log(JSON.stringify(rows));
