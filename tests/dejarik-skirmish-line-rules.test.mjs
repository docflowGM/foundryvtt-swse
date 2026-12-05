import assert from 'node:assert/strict';
import { buildDejarikBoard } from '../scripts/games/games/dejarik/dejarik-board.js';
import { canAttackPiece, canMovePiece, isStraightAttackLine } from '../scripts/games/games/dejarik/dejarik-rules.js';
// DJ-RD-010 (owner-approved 2026-11-29): Skirmish ranged attacks need a valid unobstructed straight line (same ray or ring), never a bent shortest
// path; the no-immediate-backtrack restriction is a Skirmish rule for the same piece's next movement only and does not apply to Classic.
const mk = (mode, pieces) => ({ rulesMode: mode, board: buildDejarikBoard(), pieces: Object.fromEntries(pieces.map((p) => [p.id, { hp: 5, mov: 2, rng: 2, ...p }])) });
const A = (id, spaceId, extra = {}) => ({ id, ownerSeatId: 'a', spaceId, ...extra });
const B = (id, spaceId, extra = {}) => ({ id, ownerSeatId: 'b', spaceId, ...extra });
assert.equal(isStraightAttackLine('r1_q0', 'r3_q0'), true); assert.equal(isStraightAttackLine('r2_q0', 'r2_q3'), true); assert.equal(isStraightAttackLine('r1_q0', 'r2_q1'), false);

{ // straight along a ray at range 2: legal; bent (different ring and ray) at distance 2: refused with the straight-line reason
  const st = mk('holopad-skirmish', [A('x', 'r1_q0'), B('y', 'r3_q0'), B('z', 'r2_q1')]);
  assert.equal(canAttackPiece(st.pieces.x, st.pieces.y, st).ok, true, 'same-ray range 2 is allowed');
  const bent = canAttackPiece(st.pieces.x, st.pieces.z, st);
  assert.equal(bent.ok, false); assert.match(bent.error, /straight line/);
  const adjacentOrbit = mk('holopad-skirmish', [A('x', 'r2_q0'), B('y', 'r2_q1')]);
  assert.equal(canAttackPiece(adjacentOrbit.pieces.x, adjacentOrbit.pieces.y, adjacentOrbit).ok, true, 'adjacent targets are always legal');
  const orbit = mk('holopad-skirmish', [A('x', 'r2_q0'), B('y', 'r2_q2')]);
  assert.equal(canAttackPiece(orbit.pieces.x, orbit.pieces.y, orbit).ok, true, 'same-ring range 2 is a straight orbit line');
  const blocked = mk('holopad-skirmish', [A('x', 'r1_q0'), B('y', 'r3_q0'), B('w', 'r2_q0')]);
  assert.equal(canAttackPiece(blocked.pieces.x, blocked.pieces.y, blocked).ok, false, 'an occupied space on the line still blocks it');
}
{ // Classic mode does not use the Skirmish straight-line rule
  const st = mk('classic-holochess', [A('x', 'r1_q0'), B('z', 'r2_q1')]);
  const r = canAttackPiece(st.pieces.x, st.pieces.z, st);
  assert.ok(!/straight line/.test(r.error || ''), 'the Skirmish line rule is not applied to Classic');
}
{ // backtracking
  const sk = mk('holopad-skirmish', [A('x', 'r2_q0', { previousSpaceId: 'r1_q0' })]);
  assert.equal(canMovePiece(sk, sk.pieces.x, 'r1_q0').ok, false, 'Skirmish: cannot return to the space just left');
  assert.equal(canMovePiece(sk, sk.pieces.x, 'r2_q1').ok, true);
  const cl = mk('classic-holochess', [A('x', 'r2_q0', { previousSpaceId: 'r1_q0' })]);
  assert.equal(canMovePiece(cl, cl.pieces.x, 'r1_q0').ok, true, 'Classic has no backtrack restriction');
}
console.log('dejarik-skirmish-line-rules OK');
