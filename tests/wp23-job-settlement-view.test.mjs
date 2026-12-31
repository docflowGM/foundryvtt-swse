import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };

// WP-23 job template wiring: the job board shows the persisted settlement state (read-only display; no writes, no calculation). OFFLINE only.
const { buildSettlementDisplay } = await import('/systems/foundryvtt-swse/scripts/ui/shell/gm/GMJobBoardSurfaceService.js');
const { HolonetStorage } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-storage.js');
let n = 0; const ok = (m) => console.log(`  [${++n}] ${m} OK`);
const rec = (o) => ({ type: 'op', operationId: o.id, kind: o.kind, state: o.state, actorId: o.actor, result: o.result ?? null, linksTo: o.linksTo ?? { jobId: 'T1' } });
const journal = [
  rec({ id: 'c1', kind: 'CORRECTION', state: 'SETTLED', actor: 'A', result: { requested: -1500, applied: -1000, shortfall: 500 } }),
  rec({ id: 'c2', kind: 'CORRECTION', state: 'SETTLED', actor: 'B', result: { requested: -100, applied: -100, shortfall: 0 } }),
  rec({ id: 'c3', kind: 'CORRECTION', state: 'CLAIMED', actor: 'A' }),
  { ...rec({ id: 'x1', kind: 'CORRECTION', state: 'SETTLED', actor: 'L', result: { requested: -5000, applied: -5000, shortfall: 0 } }), pool: 'xp' },
  { ...rec({ id: 'x2', kind: 'CORRECTION', state: 'SETTLED', actor: 'H', result: { requested: -10, applied: -10, shortfall: 0 } }), pool: 'xp' },
  rec({ id: 's1', kind: 'DELTA', state: 'SETTLED', actor: 'B', linksTo: { jobId: 'T1', kind: 'supplemental' } }),
  rec({ id: 'other', kind: 'CORRECTION', state: 'SETTLED', actor: 'A', result: { shortfall: 0 }, linksTo: { jobId: 'OTHER' } })
].map(r => ({ flags: { 'foundryvtt-swse': { settlement: r } } }));
globalThis.game = { user: { isGM: true }, journal: { contents: journal }, actors: { get: (id) => ({ A: { name: 'Ana' }, B: { name: 'Bo' }, L: { name: 'Lo', system: { xp: { total: 1500 } }, items: [{ type: 'class', system: { level: 3 } }] }, H: { name: 'Hi', system: { xp: { total: 1500 } }, items: [{ type: 'class', system: { level: 2 } }] } }[id]) } };
HolonetStorage.getThread = async () => ({ id: 'T1', metadata: { job: { rewardSettlement: { history: [{ type: 'credits', amount: 1000, perActorAmount: 500, partyFundCut: 0, at: '2026-12-30T20:01:00Z', recipientActorIds: ['A', 'B'] }, { type: 'xp', amount: 300, recipientActorIds: ['A'] }], reconciliation: [{ id: 'r1', type: 'credits', recipientActorIds: ['A', 'B'] }] } } } });

const v = await buildSettlementDisplay('T1');
assert.equal(v.visible, true);
assert.deepEqual(v.corrections.slice(0, 3).map(c => c.stateLabel), ['Partially applied with shortfall', 'Correction applied', 'Awaiting GM reconciliation']);
assert.equal(v.corrections[0].recipientName, 'Ana'); assert.equal(v.corrections[0].shortfall, 500); assert.equal(v.corrections[0].hasShortfall, true);
assert.equal(v.corrections.length, 5, 'only this job'); ok('three correction states shown from persisted records, other jobs excluded');
assert.equal(v.supplementals[0].recipientName, 'Bo'); assert.match(v.supplementals[0].stateLabel, /applied/); ok('supplemental shown');
assert.equal(v.reconciliation[0].recipientNames, 'Ana, Bo'); ok('legacy reconciliation shown');
assert.deepEqual(v.paid.map(p => p.text), ['1,000 credits (500 each) → Ana, Bo', '300 XP → Ana']); assert.equal(v.paid[0].when, '2026-12-30 20:01'); ok('already-paid lines come from the recorded settlement history');
const lo = v.corrections.find(c => c.recipientName === 'Lo'), hi = v.corrections.find(c => c.recipientName === 'Hi');
assert.match(lo.xpWarning, /1,500 XP, below the 3,000 XP threshold.*level was not changed/); assert.equal(hi.xpWarning, null);
assert.equal(v.corrections[0].xpWarning, null, 'credit corrections never warn'); ok('XP below the current level threshold shows an admin warning; at or above, and credits, show none');
assert.equal(globalThis.game.actors.get('L').items[0].system.level, 3, 'level untouched (display only)');

globalThis.game.user.isGM = false;
HolonetStorage.getThread = async () => ({ id: 'T1', metadata: { job: {} } });
assert.equal((await buildSettlementDisplay('T1')).visible, false); ok('non-GM sees nothing');
globalThis.game.user.isGM = true; globalThis.game.journal.contents = [];
assert.equal((await buildSettlementDisplay('T1')).visible, false); ok('no records (gate never used) renders nothing');
HolonetStorage.getThread = async () => { throw new Error('boom'); };
assert.equal((await buildSettlementDisplay('T1')).visible, false); ok('read failure hides the block, never breaks the board');

const hbs = fs.readFileSync('templates/apps/gm-datapad/surfaces/jobs/kanban-and-detail.hbs', 'utf8');
assert.match(hbs, /jobBoard\.selectedJob\.settlementView\.visible/); assert.match(hbs, /settlementView\.corrections/); ok('template reads the display model');
console.log(`wp23-job-settlement-view: ${n} checks passed`);
