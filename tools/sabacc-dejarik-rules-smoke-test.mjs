import assert from 'node:assert/strict';
import { buildSabaccDeck } from '../scripts/games/games/sabacc/sabacc-deck.js';
import { compareSabaccHands, evaluateSabaccHand } from '../scripts/games/games/sabacc/sabacc-rules.js';

// ---- Sabacc: variant-aware smoke baseline (SAB-TEST-001) ----
// Production builds the Corellian Spike-style 62-card zero-target deck under the LEGACY house profile `corellian-spike-holopad-wagered`.
// This test used to assert the traditional 76-card +23 game, which belongs to a different (West End Games 1989) variant that is not
// implemented; it is not a production defect that the deck has 62 cards. The classifications below CHARACTERIZE the legacy house profile
// (they are not a claim that its hand hierarchy matches the Outer Rim Sabacc League v1.1 chart, see SAB-RD-001/002/003).
const deck = buildSabaccDeck();
assert.equal(deck.length, 62, 'the Corellian Spike-style deck has 62 cards');
assert.equal(new Set(deck.map(card => card.id)).size, 62, 'every physical card has a unique id');
const counts = {};
for (const card of deck) counts[card.value] = (counts[card.value] || 0) + 1;
for (let value = 1; value <= 10; value += 1) {
  assert.equal(counts[value], 3, `three copies of +${value}`);
  assert.equal(counts[-value], 3, `three copies of -${value}`);
}
assert.equal(counts[0], 2, 'two Sylops (value 0)');
assert.equal(deck.filter(card => card.type === 'sylop').length, 2);
assert.deepEqual([...new Set(deck.filter(card => card.type === 'number').map(card => card.suit))].sort(), ['circles', 'squares', 'triangles'], 'three suits');

const sylop = { value: 0, type: 'sylop' };
const idiotArray = evaluateSabaccHand([sylop, { value: 2, type: 'number' }, { value: 3, type: 'number' }]);
assert.equal(idiotArray.handType, 'idiots-array', 'legacy profile recognizes Sylop + 2 + 3');
assert.equal(idiotArray.specialWinner, true);
assert.equal(evaluateSabaccHand([sylop, { ...sylop }]).handType, 'pure-sabacc', 'two Sylops are Pure Sabacc');
assert.equal(evaluateSabaccHand([{ value: 5, type: 'number' }, { value: -5, type: 'number' }]).handType, 'sabacc', 'an exact-zero hand is a Sabacc');
assert.equal(evaluateSabaccHand([{ value: 24 }]).bombedOut, false, 'the zero-target game has no +23 bomb-out');
assert.equal(compareSabaccHands([
  { seatId: 'near', cards: [{ value: 1 }, { value: -1 }] },
  { seatId: 'far', cards: [{ value: 4 }, { value: -2 }] }
]).winnerSeatId, 'near', 'an exact zero beats a hand that is further from zero');

// The Dejarik board/rules smoke coverage that used to live here is maintained, runnable and up to date in tests/dejarik-board-rules-smoke.test.mjs.

console.log('Sabacc (legacy house profile) rules smoke test passed.');
