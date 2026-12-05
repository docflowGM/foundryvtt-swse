import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.game.user = { id: 'gm', isGM: true };
globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
const { chooseDejarikAiTeam } = await import('../scripts/games/games/dejarik/dejarik-ai.js');
const { DEJARIK_PIECES, getDejarikPiece } = await import('../scripts/games/games/dejarik/dejarik-pieces.js');
const { DejarikEngine } = await import('../scripts/games/games/dejarik/dejarik-engine.js');
const { GameSessionStore } = await import('../scripts/games/game-session-store.js');
const { GameNotificationService } = await import('../scripts/games/game-notification-service.js'); GameNotificationService.emitSessionUpdated = () => {};
// DJ-RD-007 (owner-approved 2026-11-29): the solo Skirmish AI builds a legal, plausible team rather than a random one.
function seeded(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const ids = DEJARIK_PIECES.map((p) => p.id); const mine = ids.slice(0, 4);
for (const difficulty of ['easy', 'medium', 'hard', 'pro', 'grandmaster']) {
  for (let seed = 1; seed <= 20; seed += 1) {
    const team = chooseDejarikAiTeam({ allowed: ids, avoid: mine, opponentTeam: mine, difficulty, rng: seeded(seed) });
    assert.equal(team.length, 4); assert.equal(new Set(team).size, 4, 'no duplicate creature'); assert.ok(team.every((id) => ids.includes(id)), 'only allowed creatures');
    assert.ok(team.every((id) => !mine.includes(id)), 'the AI does not copy the player\'s creatures when alternatives exist');
  }
}
// Higher tiers build balanced teams (a ranged piece, a durable one and a fast one); Hard/Pro/Grandmaster do so on every seed.
const balanced = (team) => { const d = team.map(getDejarikPiece); return d.some((p) => p.rng >= 2) && d.some((p) => p.hp >= 7) && d.some((p) => p.mov >= 3); };
for (const difficulty of ['hard', 'pro', 'grandmaster']) for (let seed = 1; seed <= 20; seed += 1) assert.ok(balanced(chooseDejarikAiTeam({ allowed: ids, avoid: mine, opponentTeam: mine, difficulty, rng: seeded(seed) })), `${difficulty} seed ${seed} is balanced`);
// Restricted catalogue: exactly the allowed set; too few creatures means no team (the engine reports the error instead of inventing one).
assert.equal(chooseDejarikAiTeam({ allowed: ids.slice(0, 5), avoid: ids.slice(0, 2), difficulty: 'hard', rng: seeded(1) }).length, 4);
assert.equal(chooseDejarikAiTeam({ allowed: ids.slice(0, 3), difficulty: 'hard' }).length, 0);
// Varied across seeds at Medium (replayability), deterministic for a seed.
const m = new Set(Array.from({ length: 30 }, (_v, i) => chooseDejarikAiTeam({ allowed: ids, avoid: mine, opponentTeam: mine, difficulty: 'medium', rng: seeded(i + 1) }).slice().sort().join()));
assert.ok(m.size > 1, 'Medium teams vary'); assert.deepEqual(chooseDejarikAiTeam({ allowed: ids, avoid: mine, difficulty: 'pro', rng: seeded(9) }), chooseDejarikAiTeam({ allowed: ids, avoid: mine, difficulty: 'pro', rng: seeded(9) }));
// Through the real engine: deploying against a solo AI seat gives the AI a legal four-creature team disjoint from the player's.
let session = { id: 's1', gameId: 'dejarik', seats: [{ seatId: 'p', type: 'player', displayName: 'P', recipientId: 'u1' }, { seatId: 'a', type: 'ai', displayName: 'AI', aiProfile: 'hard' }], log: [] };
GameSessionStore.getSession = () => session; GameSessionStore.upsertSession = async (s) => { session = s; return s; };
for (const id of mine) await DejarikEngine.submitAction({ sessionId: 's1', seatId: 'p', action: 'select-monster', payload: { monsterId: id } });
const r = await DejarikEngine.submitAction({ sessionId: 's1', seatId: 'p', action: 'deploy-team' }); assert.equal(r.ok, true, r.error);
const aiPieces = Object.values(session.gameState.pieces).filter((p) => p.ownerSeatId === 'a').map((p) => p.creatureId);
assert.equal(aiPieces.length, 4); assert.equal(new Set(aiPieces).size, 4); assert.ok(aiPieces.every((id) => !mine.includes(id)));
console.log('dejarik-ai-team-draft OK');
