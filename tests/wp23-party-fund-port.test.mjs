import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import { makeWorld } from './helpers/wp23-sim-world.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
const { applyOperation, STATUS } = await import('/systems/foundryvtt-swse/scripts/engine/store/settlement/slot-chain.js');
const { foundryPartyFundPort, foundryActorPort, PARTY_FUND_ID } = await import('/systems/foundryvtt-swse/scripts/engine/store/settlement/foundry-adapters.js');

// WP-23 slice 3b: the Party Fund rides the SAME chain (ordinary slot records through the existing journal writes); the balance is derived from them and two settings are only the cache.
let n = 0; const ok = (m) => console.log(`  [${++n}] ${m} OK`);
const who = { requester: { userId: 'u', role: 'GM', source: 't' }, executor: { userId: 'u', sessionId: 's' } };
const mkSettings = (balance = 500) => { const v = { holonetPartyFundBalance: balance }; const writes = [];
  return { v, writes, api: { get: (s, k) => v[k], set: async (s, k, val) => { writes.push(k); v[k] = JSON.parse(JSON.stringify(val)); } } }; };
const op = (id, amount, kind = 'DELTA') => ({ actorId: PARTY_FUND_ID, pool: 'credits', operationId: id, kind, amount, ...who });

// 1. two payouts, retry and a second client: balance derived, no repeat; the opening balance is the existing setting
{
  const st = mkSettings(500); const w = makeWorld({ seed: 21, actors: {} });
  const portFor = foundryActorPort({ getActor: () => { throw new Error('no actor'); }, partyFund: foundryPartyFundPort({ settings: () => st.api }) });
  const g1 = w.client('g1'); const ctx = () => g1.ctx({ port: portFor });
  assert.equal((await applyOperation(ctx(), op('job:T1:fund', 300))).status, STATUS.APPLIED);
  assert.equal(st.v.holonetPartyFundBalance, 800); assert.deepEqual(st.v['wp23-party-fund-cache'].seq, 1);
  assert.equal((await applyOperation(ctx(), op('job:T1:fund', 300))).status, STATUS.DUPLICATE);
  assert.equal(st.v.holonetPartyFundBalance, 800, 'retry never pays the fund twice');
  const r = await applyOperation(ctx(), op('job:T2:fund', 200));
  assert.equal(r.before, 800); assert.equal(r.after, 1000);
  const slots = [...w.server.docs.values()].filter((d) => d.type === 'slot');
  assert.equal(slots.length, 2); assert.ok(slots.every((s) => s.actorId === PARTY_FUND_ID && s.requester.userId === 'u'));
  ok('Party Fund entries are ordinary slot records; the opening balance is the existing setting; retries are no-ops');
}
// 2. crash between the two setting writes: the retry rewrites the same absolute value, never double-applies
{
  const st = mkSettings(100); const w = makeWorld({ seed: 22, actors: {} });
  let crashed = false; const flaky = { ...st.api, set: async (s, k, val) => { if (k === 'wp23-party-fund-cache' && !crashed) { crashed = true; throw new Error('crash'); } return st.api.set(s, k, val); } };
  const portFor = foundryActorPort({ getActor: () => { throw new Error('no actor'); }, partyFund: foundryPartyFundPort({ settings: () => flaky }) });
  const g1 = w.client('g1'); const ctx = () => g1.ctx({ port: portFor });
  await assert.rejects(() => applyOperation(ctx(), op('fund-1', 50)));
  assert.equal(st.v.holonetPartyFundBalance, 150, 'balance written first');
  const again = await applyOperation(ctx(), op('fund-1', 50));
  assert.notEqual(again.status, STATUS.REJECTED);
  assert.equal(st.v.holonetPartyFundBalance, 150, 'the retry did not add the amount a second time');
  assert.equal(st.v['wp23-party-fund-cache'].seq, 1);
  ok('a crash between the balance and cache writes is recovered without repeating the credit');
}
// 3. only the credits pool exists
{
  const portFor = foundryActorPort({ getActor: () => null, partyFund: foundryPartyFundPort({ settings: () => mkSettings().api }) });
  assert.throws(() => portFor(PARTY_FUND_ID, 'xp'), /credits pool/);
  ok('the Party Fund has no XP pool');
}
console.log(`wp23-party-fund-port: ${n} checks passed (offline)`);
