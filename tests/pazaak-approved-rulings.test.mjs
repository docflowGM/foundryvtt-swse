import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
const rules = await import('../scripts/games/games/pazaak/pazaak-rules.js');
const ai = await import('../scripts/games/games/pazaak/pazaak-ai.js');
// Owner rulings 2026-11-29: PZ-RD-005 (two Tie Breakers = draw), PZ-RD-006 (no-target Flip legal + warning),
// PZ-RD-007 (Double targets the latest MAIN-deck card), PZ-RD-008 (AI never reads the next main card).
const main = (value, id) => ({ instanceId: id, source: 'main', value, label: String(value) });
const side = (type, extra = {}) => ({ instanceId: `s_${type}`, catalogId: type, id: type, type, ...extra });

// PZ-RD-005
{
  const mk = (seatId, at) => ({ seatId, tableCards: [main(10, `${seatId}a`), main(8, `${seatId}b`)], tiebreakerUsed: true, tiebreakerPlayedAt: at, stood: true, bust: false });
  const r = rules.comparePazaakSet([mk('a', 1), mk('b', 5)]);
  assert.equal(r.tied, true); assert.equal(r.winnerSeatId, null, 'equal totals with two Tie Breakers is a draw, whichever was played later');
  const one = rules.comparePazaakSet([mk('a', 1), { ...mk('b', 5), tiebreakerUsed: false }]);
  assert.equal(one.winnerSeatId, 'a', 'a single Tie Breaker still wins a tied set');
}

// PZ-RD-006
{
  const flip = side('flip', { values: [2, 4] });
  const player = { seatId: 'a', hand: [flip], tableCards: [main(7, 'm1')], stood: false };
  const status = rules.playableSideCardStatus(player, flip, {});
  assert.equal(status.playable, true); assert.ok(status.warning, 'warns before committing a no-target Flip');
  const res = rules.applyPazaakSideCard(player, flip.instanceId, {});
  assert.equal(res.ok, true); assert.equal(res.player.hand.length, 0, 'the card is consumed');
  assert.equal(res.player.tableCards.length, 2, 'it occupies a table slot'); assert.equal(res.player.score, 7, 'no numeric effect');
  const withTarget = { ...player, tableCards: [main(2, 'm2')] };
  assert.equal(rules.playableSideCardStatus(withTarget, flip, {}).warning, undefined);
}

// PZ-RD-007
{
  const dbl = side('double');
  const plus = { instanceId: 'p1', source: 'side', value: 3, label: '+3' };
  const player = { seatId: 'a', hand: [dbl], tableCards: [main(5, 'm1'), main(4, 'm2'), plus], stood: false };
  const res = rules.applyPazaakSideCard(player, dbl.instanceId, {});
  assert.equal(res.ok, true);
  assert.equal(res.player.tableCards.find((c) => c.instanceId === 'm2').value, 8, 'the latest main card is doubled');
  assert.equal(res.player.tableCards.find((c) => c.instanceId === 'p1').value, 3, 'a later side card is not doubled');
  assert.equal(rules.playableSideCardStatus({ ...player, tableCards: [plus] }, dbl, {}).playable, false, 'no main card dealt: not playable');
}

// PZ-RD-008: decision is independent of the deck's next card; no nextMainCard path remains.
{
  const profile = ai.buildPazaakAiProfile({ fairness: 'fair', difficulty: 'hard', personality: 'methodical', forceSensitive: true, forceSensitivityChance: 1 });
  const player = { seatId: 'a', hand: [], tableCards: [main(10, 'x'), main(5, 'y')], score: 15, stood: false };
  const real = Math.random;
  try {
    const run = (next) => { Math.random = () => 0.5; return ai.PazaakAi.chooseTurn(player, profile, { nextMainCard: next }).type; };
    assert.equal(run({ value: 10 }), run({ value: -3 }), 'next main card has no influence');
  } finally { Math.random = real; }
  const choice = ai.PazaakAi.chooseTurn(player, profile, { nextMainCard: { value: 10 } });
  assert.equal(choice.forceIntuition, undefined);
}
console.log('pazaak-approved-rulings OK');
