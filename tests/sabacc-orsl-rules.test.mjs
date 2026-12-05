import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
const R = await import('../scripts/games/games/sabacc/sabacc-orsl-rules.js');
// ORSL v1.1 p.5 hand chart and p.2 settlement under owner rulings SAB-RD-009..016 (docs/games/sabacc-orsl-v1.1-rules-matrix.md).
// 'S' is a Sylop (value 0); everything else is a signed number card.
let n = 0;
const C = (...vals) => vals.map((v) => (v === 'S' ? { id: `c${n += 1}`, value: 0, type: 'sylop' } : { id: `c${n += 1}`, value: v, type: 'number' }));
const ev = (...v) => R.evaluateOrslHand(C(...v));
const type = (...v) => ev(...v).handType;
const beats = (a, b) => R.compareOrslEvaluations(R.evaluateOrslHand(C(...a)), R.evaluateOrslHand(C(...b))) > 0;
const ties = (a, b) => R.compareOrslEvaluations(R.evaluateOrslHand(C(...a)), R.evaluateOrslHand(C(...b))) === 0;

// Recognition: each named hand exactly as printed (inverse where the chart says "or inverse").
const chain = [
  ['pure-sabacc', ['S', 'S']], ['full-sabacc', [-10, -10, 'S', 10, 10]], ['fleet', [-3, -3, 'S', 3, 3]], ['dual-power-coupling', [-5, -2, 'S', 2, 5]],
  ['idiots-array', ['S', 2, 3]], ['prime-sabacc', [-10, 'S', 10]], ['yee-haa', ['S', 4, -4]], ['rhylet', [2, 2, 2, -3, -3]],
  ['straight-rhoon', [4, 6, -2, -3, -5]], ['straight-staves', [7, -8, -9, 10]], ['squadron', [3, 3, -3, -3]], ['gee-whiz', [1, 2, 3, 4, -10]],
  ['straight-khyron', [1, 4, -2, -3]], ['straight-trill', [1, 2, -3]], ['rule-of-two', [2, -2, 5, -5]], ['sabacc-paired', [4, -4]]
];
for (const [id, cards] of chain) assert.equal(type(...cards), id, `${id} recognised`);
assert.equal(type(-2, -2, -2, 3, 3), 'rhylet', 'Rhylet inverse'); assert.equal(type(-7, 8, 9, -10), 'straight-staves', 'Staves inverse');
assert.equal(type(-1, -2, -3, -4, 10), 'gee-whiz', 'Gee Whiz inverse'); assert.equal(type(-1, -2, 3), 'straight-trill', 'Trill inverse');
assert.equal(type(4, 3, -7), 'sabacc', 'unnamed zero hand is a plain Sabacc'); assert.equal(type(3, -2), 'nulrhek');
// SAB-RD-009: printed order is descending rank; every named hand beats the next, the last beats an unnamed Sabacc, which beats any Nulrhek.
const ladder = [...chain.map(([, cards]) => cards), [4, 3, -7], [3, -2]];
for (let i = 0; i < ladder.length - 1; i += 1) assert.ok(beats(ladder[i], ladder[i + 1]), `rank ${i} beats rank ${i + 1}`);
// Idiots' Array outranks zero hands below it yet totals +5.
assert.equal(ev('S', 2, 3).total, 5); assert.ok(beats(['S', 2, 3], ['S', 4, -4]));

// Printed tiebreaks ("lowest X wins").
assert.ok(beats([-2, -2, 'S', 2, 2], [-3, -3, 'S', 3, 3]), 'Fleet: lowest X');
assert.ok(beats([-3, -2, 'S', 2, 3], [-5, -2, 'S', 2, 5]) && beats([-5, -1, 'S', 1, 5], [-4, -2, 'S', 2, 4]), 'Dual Power Coupling: lowest X, then lowest Y (X = inner pair)');
assert.ok(beats(['S', 2, -2], ['S', 4, -4]), 'Yee-Haa: lowest X');
assert.ok(beats([2, 2, 2, -3, -3], [4, 4, 4, -6, -6]), 'Rhylet: lowest X');
assert.ok(beats([4, 6, -2, -3, -5], [7, 8, -4, -5, -6]), 'Straight Rhoon: lowest V');
assert.ok(beats([1, 4, -2, -3], [3, 6, -4, -5]), 'Straight Khyron: lowest W');
assert.ok(beats([2, -2, 3, -3], [2, -2, 5, -5]) && beats([2, -2, 9, -9], [3, -3, 4, -4]), 'Rule of Two: lowest X then lowest Y');
assert.ok(beats([2, -2], [4, -4]), 'Sabacc (Paired): lowest X');

// SAB-RD-010 / SAB-RD-011: general ranking where no tiebreak is printed or the named tiebreak is level.
assert.ok(beats([1, 2, 3, -6], [4, 3, -7]), 'Sabacc: most cards');
assert.ok(beats([5, 3, -8], [6, 1, -7]), 'Sabacc: highest + sum (sum of positive cards)');
assert.ok(beats([5, 2, -7], [4, 3, -7]), 'Sabacc: highest + card');
// Nulrhek: closest to zero; a positive total beats a negative one at equal distance; then most cards.
assert.ok(beats([3, -2], [-3, 1]), '+1 beats -2'); assert.ok(beats([3, -2], [-3, 2]), '+1 beats -1 at equal distance');
assert.ok(beats([3, 1, -3], [3, -2]), 'Nulrhek: most cards at the same total');
// 'highest + num.' (HOUSE RULE, SAB-RD-011): equal distance, sign and card count, more positive cards wins.
assert.ok(beats([3, 2, -4], [6, -3, -2]), 'house rule: greater NUMBER of positive cards');
// then 'highest + card'.
assert.ok(beats([4, 1, -4], [3, 2, -4]), 'then the highest positive card');

// Sabacc Pot eligibility (SAB-RD-014).
assert.equal(ev('S', 2, 3).claimsSabaccPot, false, "Idiots' Array cannot claim the Sabacc Pot");
assert.equal(ev(4, -4).claimsSabaccPot, true); assert.equal(ev(3, -2).claimsSabaccPot, false);

// Blind draw (SAB-RD-012): highest signed card wins, repeating on a tie while cards remain; the cards leave the deck.
{
  const d = C(3, -2);
  let r = R.resolveBlindDraw(['a', 'b'], d); assert.deepEqual(r.winners, ['a']); assert.equal(r.remaining.length, 0);
  r = R.resolveBlindDraw(['a', 'b'], C(3, 3, 5, 1)); assert.deepEqual(r.winners, ['a'], 'a tie draws again'); assert.equal(r.drawn.length, 2);
  r = R.resolveBlindDraw(['a', 'b'], C(2, 2)); assert.deepEqual(r.winners, ['a', 'b']); assert.equal(r.exhausted, true, 'no cards left: unresolved, so the pot is split');
  r = R.resolveBlindDraw(['a', 'b', 'c'], C(1, 4, 4, 2, 9)); assert.deepEqual(r.winners, ['c'], 'b and c tie at 4 and redraw: 2 vs 9');
}
// Odd credits go in dealer-relative order.
assert.deepEqual(R.splitPotByOrder(101, ['a', 'b'], ['b', 'a']), { b: 51, a: 50 });
assert.deepEqual(R.splitPotByOrder(100, ['a', 'b', 'c'], ['a', 'b', 'c']), { a: 34, b: 33, c: 33 });

// Showdown settlement: pots, Sabacc Pot carry, tie by blind draw, conservation of credits.
{
  const entries = (a, b) => [{ seatId: 'a', cards: C(...a) }, { seatId: 'b', cards: C(...b) }];
  let s = R.settleOrslShowdown({ entries: entries([4, -4], [3, -2]), pot: 100, sabaccPot: 40, deck: C(1, 2) });
  assert.deepEqual(s.winners, ['a']); assert.equal(s.potShares.a, 100); assert.equal(s.sabaccShares.a, 40); assert.equal(s.sabaccCarried, 0);
  s = R.settleOrslShowdown({ entries: entries(['S', 2, 3], [3, -2]), pot: 100, sabaccPot: 40, deck: C(1, 2) });
  assert.deepEqual(s.winners, ['a']); assert.equal(s.potShares.a, 100); assert.deepEqual(s.sabaccShares, {}); assert.equal(s.sabaccCarried, 40, "Idiots' Array wins the Pot but not the Sabacc Pot");
  s = R.settleOrslShowdown({ entries: entries([3, -2], [-3, 2]), pot: 100, sabaccPot: 40, deck: C(1, 2) });
  assert.deepEqual(s.winners, ['a']); assert.equal(s.sabaccCarried, 40, 'a Nulrhek never wins the Sabacc Pot');
  s = R.settleOrslShowdown({ entries: entries([4, -4], [4, -4]), pot: 101, sabaccPot: 40, deck: C(-1, 5, 7) });
  assert.equal(s.blindDraw, true); assert.deepEqual(s.winners, ['b'], 'blind draw -1 vs 5');
  assert.equal(s.potShares.b, 101); assert.equal(s.sabaccShares.b, 40); assert.equal(s.deck.length, 1, 'the drawn cards left the deck');
  s = R.settleOrslShowdown({ entries: entries([4, -4], [4, -4]), pot: 101, sabaccPot: 41, deck: [] });
  assert.deepEqual(Object.keys(s.potShares).sort(), ['a', 'b']); assert.equal(s.potShares.a + s.potShares.b, 101); assert.equal(s.sabaccShares.a + s.sabaccShares.b, 41, 'unresolved tie splits both pots');
}
console.log('sabacc-orsl-rules OK');
