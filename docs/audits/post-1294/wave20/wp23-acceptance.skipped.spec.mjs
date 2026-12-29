// WP-23 acceptance specs (Agent 20). DESCRIPTIONS ONLY: every case is skipped and has no body.
// Lives outside tests/ on purpose so tools/run-rolling-tests.mjs (tests/*.test.mjs) never runs it.
// Enable by moving into tests/ as *.test.mjs after Doc authorizes WP-23 and the named probe is recorded. See agent20-transaction-dependency-map.md section 5.
import { describe, it } from 'node:test';

const todo = { skip: 'WP-23 not authorized; awaiting live probe' };
describe('WP-23 acceptance (skipped until probes)', () => {
  it('AT-01 PX-1: same entitlement from two executors/tabs/repeat click settles once, all side effects once', todo);
  it('AT-02 PX-2C: two different DELTA payouts, stale copies, all interleavings: start+d1+d2, seq+2', todo);
  it('AT-03 PX-5: stale regression then repair converges; repair recorded', todo);
  it('AT-04 SET with stale expectedSeq refused and surfaced; unauthorized player edit rejected pre-slot', todo);
  it('AT-05 concurrent XP DELTA on system.xp.total; level-up hook once per applied slot, not on repair', todo);
  it('AT-06 PX-3: executor killed after each step of purchase/sale/Workbench/droid/ship; resume from other client', todo);
  it('AT-07 failure after charge with unrelated concurrent change: targeted compensation, unrelated change survives', todo);
  it('AT-08 job-payout rollback does not erase a concurrent Party Fund contribution', todo);
  it('AT-09 150 fund entries none dropped; migration idempotent (one opening entry)', todo);
  it('AT-10 duplicate claim with Party Fund on: fund cut once; interrupted transfer completes once', todo);
  it('AT-11 Cancel Unapplied refused after any effect; Escalate writes new entry; journal append-only with sessionId', todo);
  it('AT-12 PX-6: suspended executor resumes after takeover; no payout lost', todo);
  it('AT-13 PX-4: AT-01/AT-02 under strict and normal enforcement', todo);
  it('AT-14 R-8: concurrent entitlement from two GM sessions incl. interrupted fund transfer verified after reload', todo);
  it('AT-15 spend-gating readers during stale-cache window follow ruling D-3', todo);
});
