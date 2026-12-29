# Agent 20: WP-23 transaction dependency map (read-only preparation)

Scope: FC-037, FC-070, FC-095, FC-102, FC-106 and WP-23 (draft PR #1314, branch `claude/project-thread-vvavhd`, `docs/audits/proposed-amendment-wp23-transaction-integrity.md` revision 4, read at commit 5976b289; not edited, not duplicated). Inputs reconciled: `wp23-fc063-concurrency-requirements.md`, `wp23-probe-additions.md`, `docs/architecture/v2-contracts/TE-settlement-guarantees.md`. Evidence labels: SRC = source inspection on main 39fc9f50; NOT RUN = nothing executed. No implementation, serialization, slot pruning, locking mechanism or protected-file change is made or proposed for authorization here. Standing guarantee (Doc 2026-12-29): correctness holds for multiple clients, two tabs of one GM, concurrent player and GM edits and a future second GM; nothing below proposes dropping any of them.

## 1. Finding status on main (SRC)

| FC | Ledger | Status on main | Evidence |
|---|---|---|---|
| FC-095 two writes to one actor, one lost | OPEN | OPEN | `ActorEngine` serializes only Force Point and Destiny queues (`scripts/governance/actor-engine/point-ledgers.js:18,36`, WeakMap, per-client). Credits and XP are absolute writes after a read of the local copy: `credit-settlements.js` (`creditsBefore` then `system.credits = creditsBefore + amount`), `xp-engine.js applyXP` (`system.xp.total = currentTotal + xp`), `progression-event-processor.js _applyCreditsUpdate`, `equipment-engine.js addCredits/setCredits`. |
| FC-070 undo of failed transaction does not restore actor | BLOCKED | Not re-derived here; WP-23 phase 1 (targeted compensation instead of whole-actor restore). Existing recovery is `restoreVerified` -> `SnapshotManager.restoreSnapshot` (`transaction-recovery.js:86`), whole-actor. | Credit adjustment already refuses without a snapshot and reports `rollbackFailed/indeterminate` (credit-settlements.js:122-195); the localhost and payload-shape causes (FC-081/084) are separate and protected (ActorEngine). |
| FC-037 multi-step change fails, undo fails too | BLOCKED | Same root as FC-070; depends on phase 1. | as above |
| FC-102 client lost mid purchase | BLOCKED | No durable "in progress" record exists; only per-client `_mutationLocks` (transaction-engine.js:51) and an actor-ledger reconciliation flag. | `markLedgerReconciliationRequired` covers detected post-commit divergence only, not an interrupted client. |
| FC-106 client lost during sale / Workbench / droid / ship install | BLOCKED | Same; asset sale has verified-revert logic (asset-settlements.js) that needs the client alive. | `executeAssetSaleTransaction` header describes owner recovery established BEFORE writes; nothing survives the executing client dying. |

Additional hazards found on main while mapping (not in the ledger text; candidates for the WP-23 acceptance set):
- H-A. `HolonetMessengerService._executeAtomicJobRewardSettlement` (holonet-messenger-service.js:1562-1600) rollback writes the **absolute** Party Fund balance and ledger captured at start (`setPartyFundBalance(partyFundSnapshot.balance)`, `setPartyFundLedger(...)`) and restores whole-actor trade snapshots. A concurrent legitimate fund change or actor change made during the failure window is reverted. This is the TX-07b hazard applied to the fund, and it also means a rollback by one client can erase another client's contribution.
- H-B. `appendPartyFundLedger` (line 219) read-modify-writes the whole array and truncates to 100 entries (`slice(-100)`): concurrent appends can lose entries, and **history is silently dropped past 100**. This conflicts with the "entries never removed" rule and must be handled in the 4.9 migration (the opening-balance entry cannot be verified against a truncated ledger; verification must use the balance setting plus entry count, and Doc must accept that pre-migration history is already incomplete).
- H-C. Party Fund writes precede the credit call in `_gmAtomicJobCreditPayout` (5192-5206) and `_gmDistributeJobCredits` (5275); the idempotency key covers only the actor credit (FC-063 input confirmed). `_payoutOccurrenceSettled/_markPayoutOccurrenceSettled` (5111,5116) is a thread-record flag in the same whole-array thread setting, so it is also not exclusion.
- H-D. XP has no idempotency key or marker on main (`applyXP` returns without a ledger entry); the FC-063 note about an optional key marker refers to held PR #1302. XP is written to `system.xp.total`; the slot chain's XP pool must name that exact path. Credits are `system.credits` (a number; force-alchemy code tolerates an object shape, which the chain must either refuse or normalize explicitly; do not guess).
- H-E. Credit/XP writers that bypass TransactionEngine today (each must become an intent to the existing authority per 4.2a, or stays an uncovered writer and weakens R-9/R-11): `progression-event-processor.js` (`_applyCreditsUpdate`), `equipment-engine.js` (`setCredits/addCredits`), `progression-economy-plan-builder.js` (425, 526-533, set operations inside a larger progression plan), `progression-finalizer.js` (131, field allow-list), NPC and character sheets (`npc-actor-sheet.js:420`, `character-like-sheet.js:478`; the NPC sheet already routes GM edits via `applyGovernedCreditEdit`), `xp-calculator.js:170`, `GMWorkspaceSurfaceController.js:323`, `holonet-messenger-service.js:5363`.

## 2. Reconciliation against WP-23 rev 4 and the two requirement files

| Requirement (source) | Rev 4 coverage | Gap or note |
|---|---|---|
| R-1 at most once per entitlement (FC-063 req 1) | 4.1 operation record keyed by entitlement | Depends on PX-1. |
| R-2 / req 2 one recoverable unit incl. Party Fund, receipts, Paid | 4.3, 4.4, 4.8 | Roll-forward. Receipts and Paid derive from evidence; today they are written after `atomic.success` and keyed only by the thread flag (H-C). |
| R-3 no client locks / deterministic key alone | 4.2 slot uniqueness | Entire exclusion rests on PX-1; alternative D weakens R-3 and must return to Doc. |
| R-4 / req 5 visible interrupted state | 4.6, 4.7 | Needs a home for the operation record (open item 5) before any consumer is written. |
| R-5 / req 6 duplicate suppression covers receipts, fund, messages | 4.4, 4.8 | Duplicate acquisition of a claim must short-circuit every side effect, including `_publishReceiptMessage` and `_publishSystemMessage`. |
| R-7 enforcement-level independence | L1 investigation, PX-4 | Not covered by FC-095; listed so tests run in both modes. |
| R-9 / R-11 different operations, DELTA vs SET | 4.2, 4.2a | Writers in H-E not yet enumerated in rev 4; this map supplies the list. |
| R-10 expired executor cannot write effectively | 4.5 + 6b | **Gap to flag:** rev 4 repair rule means a stale executor's write can land and be repaired afterwards; Doc's classification (PX-5/PX-6) calls that FAILURE DETECTED AND RECOVERED, not EXCLUSION WORKS. Between landing and repair other clients read a regressed balance and may compute a DELTA on it, but slot chaining uses the slot's own `balanceBefore`, so the chain stays correct. Anything that reads `actor.system.credits` directly in that window (purchase affordability, sheet display, `LedgerService.getCurrentCredits`) sees a stale value. The dependency map therefore requires every credit reader that gates a spend to read the chain head, or accept the bounded window explicitly (decision proposal D-3). |
| 4.4 Party Fund entries | derived balance | Reading cost affects every `getPartyFundBalance()` caller (sync function today). Making it derived forces an async or cached read; list callers before changing. |
| 4.9 migration | opening entry | See H-B. |
| Equipment lease header | "does not provide exactly-once" | Reuse only for *who tries*; confirmed unused at startup (player request route disabled). |
| Probe additions | PX-2C, PX-5, PX-6 | Aligned; note PX-2C's naive-write baseline is exactly what `applyXP`/credit adjustments do today. |

## 3. Implementation dependency map (order is a dependency order, not an authorization)

Gate G0: Doc authorizes WP-23 implementation, assigns the id, approves protected changes. Gate G1: live probes.

| Step | Depends on | Blocked by probe | Protected? | Delivers | Consumers to migrate |
|---|---|---|---|---|---|
| S0 Probe results recorded as EXCLUSION WORKS / FAILURE DETECTED AND RECOVERED / CORRECTNESS UNPROVEN (PX-1, PX-5, PX-6), PX-2/2C, PX-3, PX-4, P9 | G0 not needed to run probes | - | no | Decides S2 design, open item 5, the PX-1-fails alternative D | - |
| S1 Targeted compensation replaces whole-actor restore (FC-070/037/100/135) | none | none (can be designed now) | no ActorEngine edit expected; verify per file | `restoreVerified` callers in credit-settlements, mutation-settlement, rollback-settlement, asset-settlements, credit-grant-settlement, holonet `_restoreTradeSnapshots` and H-A | Party Fund rollback must become a compensating entry (needs S4) |
| S2 Operation record + slot store (home chosen by PX-1) | S0 PX-1 | yes | `scripts/engine/store/**` and a new module: not protected (per rev 4; re-verify against manifest at PR time) | claim, per-recipient chain, repair rule | all of S3 |
| S3 Intent API for credits/XP (DELTA, SET with expectedSeq) on `TransactionEngine` using ActorEngine public API only | S2 | yes | `ActorEngine.updateActor` payload shape fixes (FC-081/084/086) are protected; chain itself is not | one path for every H-E writer | each writer in H-E; XP gets its own entry point (today none in TransactionEngine) |
| S4 Party Fund entries and derived balance, migration (4.4, 4.9) | S2 (entry ids), Doc approval of migration, H-B decision | partly (PX-1 for unique ids) | no | removes H-A, H-B, H-C | `getPartyFundBalance` callers, `_gmAtomicJobCreditPayout`, `_gmDistributeJobCredits`, contribution/charge/payout at 5860-6000, rollback at 1586 |
| S5 Job settlement as one operation (FC-063; PR #1302 stays held, its Paid-after-record logic is reused) | S2, S3, S4 | yes | no | receipts, system message, Paid derived from evidence | holonet job payout paths |
| S6 Interrupted-operation recovery and GM actions (Complete, Cancel Unapplied, Escalate/Compensate) + journal | S2, S4, S5 | PX-3 | no | FC-102, FC-106 acceptance | store purchase, sale, Workbench, droid and ship install flows must register their steps in an operation record before the first write |
| S7 Executor fencing: epoch on every write, stale-write rejection | S2; lease module reuse | PX-6 | no | R-10; takeover automation may be deferred, rejection of a stale executor may not (Doc 6b) | lease consumers |
| S8 Per-actor serialization inside ActorEngine | PX-2, PX-2C show whether the chain makes it unnecessary | yes | **yes** (actor-engine glob and class) | optional | not authorized; document amendment only if S3 proves insufficient |

Not started and not to start: slot pruning/compaction, serialization, ActorEngine edits, any lock.

## 4. Decision proposals for Doc (no recommendation on rules; none of these is a rules question)

D-1. Party Fund history past 100 entries is already truncated on main (H-B). Confirm the migration's opening-balance entry is derived from the balance setting and that the old ledger is retained read-only as best-effort history.
D-2. Confirm that every writer in H-E must route through the S3 intent API in the initial implementation (R-11), including the progression-plan builder, which writes credits inside a multi-field plan; this may require a protected ActorEngine plan change and so needs separate approval.
D-3. R-10 vs the repair design: confirm that a bounded stale-cache window (repaired, classified FAILURE DETECTED AND RECOVERED) is acceptable, or require spend-gating readers to read the chain head.
D-4. XP representation: confirm `system.xp.total` is the single XP pool and whether level-up side effects (`swseXPLevelGained` hook fired by `applyXP`) run once per applied slot only, never on repair.

## 5. Acceptance tests to enable after live probes

Companion skipped spec: `tests/pending-defects/wave20/wp23-acceptance.skipped.spec.mjs` (under `tests/pending-defects/` (not a top-level `*.test.mjs`), so `tools/run-rolling-tests.mjs`, which runs `tests/*.test.mjs`, never picks it up). All are offline, run the real handlers against a simulated multi-client store, and reload persisted state between steps. They are descriptions only today. Enabling order is gated by the probe each names. An offline pass is never FOUNDRY_TESTED.

AT-01 (PX-1) Same entitlement, two executors, two tabs of one GM, repeated click: exactly one claim; fund, credit, receipts, system message, Paid each once.
AT-02 (PX-2C/R-9) Two different DELTA payouts to one actor from stale copies, every interleaving: `balance = start + d1 + d2`, `seq = start + 2`.
AT-03 (PX-5) Stale regression then repair; classification asserted: repair path invoked and recorded, cache equals head after repair.
AT-04 (R-11) SET with stale `expectedSeq` is refused and surfaced; two GMs setting the same value yield one winner and one conflict; unauthorized player edit rejected before a slot exists; allowed player self-edit unchanged.
AT-05 XP DELTA twice concurrently on `system.xp.total`; level-up hook fires once per applied slot, not on repair.
AT-06 (FC-102/106, PX-3) Executor killed after each step of purchase, sale, Workbench upgrade, droid and ship install; resumed from another client: no credit lost, none doubled, item/asset state consistent, operation visible after reload as recoverable.
AT-07 (FC-070/037) Failure injected after the charge with a concurrent unrelated actor change: compensation is targeted; the unrelated change survives; no whole-actor restore.
AT-08 (H-A) Job-payout failure while another client contributes to the Party Fund: the contribution survives rollback.
AT-09 (H-B) 150 fund entries: none dropped; derived balance equals opening plus sum; migration run twice yields one opening entry.
AT-10 (R-5/H-C) Duplicate claim with Party Fund enabled: fund cut applied once, interrupted fund transfer completes once on recovery.
AT-11 Cancel Unapplied refused after any effect landed (verified from the chain, not the record); Escalate/Compensate writes a new entry; journal append-only with requester and executor identities including `sessionId`.
AT-12 (R-10, PX-6) Suspended executor resumes after takeover: stale write rejected or repaired per classification; no payout lost.
AT-13 (R-7/PX-4) AT-01 and AT-02 pass with executor in `strict` and `normal` enforcement.
AT-14 (R-8) Concurrent job entitlement from two independent GM sessions including interrupted fund transfer: balances, XP, settlement records and job status correct after reload through real handlers.
AT-15 Spend-gating readers (store affordability) during a stale-cache window follow the D-3 ruling.

## 6. Protected-boundary check

This work changes only files under `docs/audits/post-1294/wave20/`. No protected manifest entry is touched. Steps S3 (payload shape) and S8 are the only identified protected dependencies; both are documented, not attempted.
