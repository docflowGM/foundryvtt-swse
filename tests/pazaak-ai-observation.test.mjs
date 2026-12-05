import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
const { buildPazaakObservation, legalPazaakCandidates, publicMainCardCounts } = await import('../scripts/games/games/pazaak/pazaak-ai-observation.js');
// Pazaak AI Phase C (owner batch approval 2026-11-30): the redacted observation is the only thing strategy sees; legality comes from the production rules.
const main = (id, v) => ({ instanceId: id, catalogId: `main-${v}`, source: 'main', type: 'main', value: v, baseValue: v });
const side = (id, catalogId, type, extra = {}) => ({ instanceId: id, catalogId, type, ...extra });
const SECRET_HAND = [side('SECRET-HAND-1', 'plus-3', 'plus', { value: 3 }), side('SECRET-HAND-2', 'minus-6', 'minus', { value: 6 })];
const state = () => ({ setNumber: 2, mainDeck: [main('SECRET-NEXT-CARD', 9), main('SECRET-DECK-2', 4)], players: {
  ai: { seatId: 'ai', tableCards: [main('a1', 8), main('a2', 7)], hand: [side('h1', 'plus-2', 'plus', { value: 2 }), side('h2', 'plus-minus-1-2', 'plusMinusRange', { values: [1, 2] })], setsWon: 1, stood: false },
  me: { seatId: 'me', tableCards: [main('o1', 10), main('o2', 3)], hand: SECRET_HAND, setsWon: 0, stood: true } } });
const obs = buildPazaakObservation({ id: 's1' }, state(), 'ai');
// Redaction: no secret sentinel anywhere in the serialized snapshot; the opponent exposes only a hand COUNT.
const text = JSON.stringify(obs);
for (const s of ['SECRET-HAND-1', 'SECRET-HAND-2', 'SECRET-NEXT-CARD', 'SECRET-DECK-2', 'plus-3', 'minus-6']) assert.ok(!text.includes(s), `the snapshot leaks ${s}`);
assert.equal(obs.opponent.handCount, 2); assert.equal('hand' in obs.opponent, false); assert.equal('mainDeck' in obs, false);
assert.ok(Object.isFrozen(obs) && Object.isFrozen(obs.self) && Object.isFrozen(obs.self.board[0]) && Object.isFrozen(obs.mainCounts), 'deeply frozen');
assert.throws(() => { 'use strict'; obs.self.score = 99; }, TypeError);
// Swapping the secret hand and the draw pile changes nothing the strategy can see.
const swapped = state(); swapped.mainDeck = [main('X', 1)]; swapped.players.me.hand = [side('Z', 'double', 'double'), side('Y', 'flip-2-4', 'flip')]; // same size: only the COUNT is public
assert.deepEqual(buildPazaakObservation({ id: 's1' }, swapped, 'ai'), obs, 'identical public state -> identical observation');
// Public card counting from the visible boards only (four of each value in a fresh deck).
assert.equal(obs.mainCounts[8], 3); assert.equal(obs.mainCounts[7], 3); assert.equal(obs.mainCounts[10], 3); assert.equal(obs.mainCounts[3], 3); assert.equal(obs.mainCounts[1], 4);
assert.equal(Object.values(obs.mainCounts).reduce((a, b) => a + b, 0), 36);
assert.equal(publicMainCardCounts([[{ source: 'side', catalogId: 'plus-3' }]])[3], 4, 'side cards do not reduce main counts');
assert.equal(buildPazaakObservation({}, { players: {} }, 'nobody'), null);
// Legal candidates: stand, end-turn, and the production-legal side-card variants; one side card per turn; none when terminal.
const c = legalPazaakCandidates(obs);
assert.deepEqual(c.filter((x) => x.type !== 'play-side-card').map((x) => x.type), ['stand', 'end-turn']);
const plays = c.filter((x) => x.type === 'play-side-card');
assert.equal(plays.length, 1 + 4, '+2 has one variant; the +/-1/2 card has four'); assert.ok(plays.every((p) => p.score <= 40 && Number.isFinite(p.score)));
assert.equal(plays.find((p) => p.cardInstanceId === 'h1').score, 17);
const spent = buildPazaakObservation({}, { ...state(), players: { ...state().players, ai: { ...state().players.ai, sideCardPlayedThisTurn: true } } }, 'ai');
assert.deepEqual(legalPazaakCandidates(spent).map((x) => x.type), ['stand', 'end-turn'], 'no second side card');
for (const flag of ['stood', 'bust', 'filledTable']) { const t = state(); t.players.ai[flag] = true; assert.deepEqual(legalPazaakCandidates(buildPazaakObservation({}, t, 'ai')), [], `no candidates when ${flag}`); }
const over = state(); over.players.ai.tableCards = [main('a1', 10), main('a2', 9), main('a3', 5)];
assert.ok(!legalPazaakCandidates(buildPazaakObservation({}, over, 'ai')).some((x) => x.type === 'stand'), 'cannot stand on a bust total');
console.log('pazaak-ai-observation OK');
