import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader(); installFoundryShimGlobals();
const { buildShowdownVm } = await import('../scripts/games/games/sabacc/sabacc-view-model.js');
// S-09: the results banner names the winner, what was paid, and each remaining hand's final standing.
const session = { seats: [{ seatId: 'a', type: 'player', displayName: 'Ana', status: 'accepted' }, { seatId: 'b', type: 'player', displayName: 'Bo', status: 'accepted' }, { seatId: 'c', type: 'player', displayName: 'Cy', status: 'accepted' }] };
const seats = [{ seatId: 'a', displayName: 'Ana', statusLabel: 'Called', totalLabel: 'Pure Sabacc', isViewer: true }, { seatId: 'b', displayName: 'Bo', statusLabel: 'Called', totalLabel: '14', isViewer: false }, { seatId: 'c', displayName: 'Cy', statusLabel: 'Folded', totalLabel: '2 hidden cards', isViewer: false }];
const base = { round: 3, handHistory: [{ round: 3, potWon: 40, sabaccPotWon: 10 }], showdown: { winnerSeatId: 'a', tiedSeatIds: [], reason: 'Pure Sabacc', at: 0 } };
let vm = buildShowdownVm(session, base, seats);
assert.equal(vm.winnerLabel, 'Ana'); assert.equal(vm.hasPayout, true); assert.equal(vm.payoutLabel, 'Paid: Hand pot 40 cr · Sabacc pot 10 cr');
assert.deepEqual(vm.standings.map((s) => [s.displayName, s.totalLabel, s.isWinner]), [['Ana', 'Pure Sabacc', true], ['Bo', '14', false]], 'folded seats are not standings');
assert.equal(vm.foldedLabels, 'Cy');
// a split hand marks the tied seats and names them
vm = buildShowdownVm(session, { ...base, handHistory: [{ round: 3, potWon: 40, sabaccPotWon: 0 }], showdown: { winnerSeatId: null, tiedSeatIds: ['a', 'b'], reason: 'Tied', at: 0 } }, seats);
assert.equal(vm.winnerLabel, ''); assert.equal(vm.tiedLabels, 'Ana, Bo'); assert.deepEqual(vm.standings.map((s) => s.isTied), [true, true]); assert.equal(vm.payoutLabel, 'Paid: Hand pot 40 cr');
// a stale history entry (another round) is never reported as this hand's payout
vm = buildShowdownVm(session, { ...base, round: 4 }, seats); assert.equal(vm.hasPayout, false); assert.equal(vm.payoutLabel, '');
// template and style
const hbs = readFileSync('templates/shell/partials/games/surface-games-sabacc-table.hbs', 'utf8'); const css = readFileSync('styles/system/games-sabacc-table.css', 'utf8');
for (const frag of ['showdown.payoutLabel', 'swse-sabacc-banner__standings', 'showdown.foldedLabels', 'aria-label="Final hands"']) assert(hbs.includes(frag), frag);
assert(css.includes('.swse-sabacc-banner__standings'));
console.log('sabacc results presentation: ok');
