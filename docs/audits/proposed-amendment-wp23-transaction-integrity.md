# DRAFT — WP-23 durable multi-step transaction integrity (provisional id `TBD-WP23`)

**Status: DRAFT. Documentation only (2026-12-28), main `88d59372`.** No protected file changed, no implementation authorized. Authority for this draft: Doc's Wave 2 card (2026-12-28) and the FC-063 owner decision of 2026-12-26 (Option 3). Doc must (a) authorize WP-23 implementation separately, (b) assign the amendment id, and (c) approve any protected change. This is an engineering design; **it contains no rules question** and makes no change to a published rule, price, bonus or amount. Foundry behavior marked UNVERIFIED has not been run.

## 1. Problem

Foundry has no multi-document transaction, no compare-and-set and no cross-client lock (`docs/architecture/v2-contracts/TE-settlement-guarantees.md`). Today's guards are per browser: `TransactionEngine._mutationLocks` is an in-memory `Set` (`transaction-engine.js:51`), the Holonet in-flight claim is in memory, `executeCreditAdjustment` writes an absolute balance after a read of the local actor copy, and Holonet threads and the Party Fund are whole-array or absolute **world-setting** writes (`holonet-messenger-service.js:213`, `:5163`, `:5191`, `:5273`). The equipment executor lease says of itself that it "does not provide exactly-once execution across clients" (`equipment-executor-lease.js` header). Whole-actor snapshot restore can revert unrelated concurrent changes (TX-07b).

Findings that depend on this package: FC-063 (duplicate job payout; held PR #1302, evidence in `wp23-fc063-concurrency-requirements.md`), FC-070, 037, 100, 081, 084, 135, 086, 095, 102, 106 (Group A), and later WP-24, WP-41 (relayed intents) and WP-21 refund paths.

## 2. Required guarantees (from Doc's FC-063 decision; not weakened here)

| ID | Requirement |
|---|---|
| R-1 | An **entitlement** (for a job: thread id + reward type) is settled **at most once** across two GM clients, two tabs, repeated clicks, disconnects, executor change, interruption, reconnect/retry and Party Fund distribution. |
| R-2 | One recoverable unit covers: character credits, XP, Party Fund allocation, settlement record, receipts/chat output, and Job **Paid** status. No step may report success while another required step is missing. |
| R-3 | Exclusion must **not** rest on client locks, primary-GM selection, deterministic keys alone, or a read-check-write sequence. |
| R-4 | An interrupted or failed operation has an explicit, durable, **recoverable** state visible after reload. Never silently "failed" or "paid". |
| R-5 | Duplicate suppression covers every side effect (fund cut, receipts, messages), not just the actor credit. |
| R-6 | Built on the existing `TransactionEngine` and `ActorEngine` authorities. **No second transaction authority, ledger or transport.** |
| R-7 | Behavior must not depend on the executing client's enforcement level (`strict` vs `normal`, see `l1-strict-mode-investigation.md`) or on which GM executes. |
| R-8 | Validation: the same entitlement requested concurrently from independent GM sessions, including an interrupted Party Fund transfer; final balances, XP, settlement records and job status verified **after reload**, through the real handlers. |

## 3. What Foundry does and does not give us (basis for the options)

Established from existing project evidence and source:
- A single document `update` is applied by the server as one write; two fields of one document change together. **Cross-document atomicity does not exist.**
- Credits and XP are absolute writes on one actor each; a ledger/marker flag can ride in the **same** `actor.update` as the balance change, so "balance changed" and "marker recorded" cannot diverge for that actor.
- World-setting arrays are read-modify-written whole; concurrent appends can lose entries.

UNVERIFIED (each needs a live probe before any design depending on it is approved):
- **PX-1** Does `Document.create` with an explicit existing `_id` from two GM clients at once give exactly one winner, with the loser receiving a server-side duplicate error (not a client-cache check)? This is the only candidate for a server-arbitrated mutual exclusion that is not a lock.
- **PX-2** After client A's actor update resolves, how soon does client B's local copy reflect it, and does B's `update` made from a stale read overwrite or merge? (Establishes the real lost-update window.)
- **PX-3** What happens to an in-flight multi-step operation when the executing GM disconnects (which steps persisted)?
- **PX-4** The strict/normal behavior matrix of L1.

## 4. Proposed design (one coherent proposal; alternatives in section 6)

**4.1 Durable operation record (the "claim").** One world-level document per entitlement, created by the executing GM with a deterministic id derived from the entitlement key, holding: full entitlement key (compared on read, so an id collision is detected), state, per-step status, amounts fixed at claim time (never recomputed on replay), executor `{userId, sessionId, epoch}`, timestamps. Creation is the exclusion event: exactly one creator wins (**depends on PX-1**). It is *not* a settings array. The record's document type and home (hidden journal page, dedicated flagged world document, or other) is an open design point; it must be GM-restricted per the NEW-6 confidentiality ruling.

**4.2 State machine.** `CLAIMED → STEP_n_APPLIED … → SETTLED`, with `INDETERMINATE` and `NEEDS_GM` as explicit stalled states. Each step is **idempotent by construction**: its effect and its own step marker are written in the **same single-document update** on the target (credits delta + `txnId:step` marker on the actor; likewise XP). A step is "done" if the target's marker says so, never because the executor remembers it. This makes resume safe from any client.

**4.3 Roll forward, not rollback.** An authorized payout that is partly applied is **completed**, not undone. No whole-actor snapshot restore in multi-client flows (TX-07b). Compensation exists only for explicit refund semantics, targeted per TE.5 (read-compare-restore of the exact fields changed).

**4.4 Party Fund and records leave absolute settings writes.** The fund balance becomes derived from per-allocation entries keyed by `txnId` (set-like, order-independent, deduplicated by key) instead of an absolute `setPartyFundBalance`. Thread records and receipts become **outputs of SETTLED**, written idempotently by key after settlement; **Paid** is set only when the operation record reads `SETTLED`. Migration of the existing fund balance/ledger to the new shape is a separate approved step (opening-balance entry). This is the largest piece and is the part Doc should confirm first.

**4.5 Resume and executor handoff.** Any GM may resume an operation whose executor lease has expired (reuse `equipment-executor-lease.js` and the journal vocabulary; do not add a third transport). The lease only chooses *who tries*; correctness comes from 4.1–4.2, so a takeover race is harmless (the loser finds the claim and markers and re-reads). Resume on world load and on a GM panel "Resolve" action; `INDETERMINATE` requires an explicit GM choice (complete or abandon with a reason), recorded.

**4.6 Phasing (matches Doc's chain and keeps ActorEngine last).**
1. Targeted compensation replaces whole-actor restore in rollback paths (FC-070/037/100/135). No ActorEngine edit expected.
2. Payload-shape fixes (FC-081/084/086) — **ActorEngine, protected**.
3. Operation record + idempotent steps + Party Fund shape (this design) — unprotected files under `scripts/engine/store/**` and the Holonet service (neither is in `protectedFiles` or a glob in `protected-combat-contracts.json`; **verify per PR**).
4. Per-actor mutation serialization inside `ActorEngine` — **protected** (`scripts/governance/actor-engine/**`). Only if PX-2 shows stale-read overwrites that step markers cannot already neutralize.

Step 3 can deliver R-1..R-8 for payouts **without** touching a protected file *if* it uses only ActorEngine's existing public API. Protected amendment is then needed only for phases 2 and 4.

## 5. Protected-contract analysis

| Touch | Protected? | Note |
|---|---|---|
| `scripts/engine/store/**`, `holonet-messenger-service.js`, new operation-record module | not in `protectedFiles`/globs (checked 2026-12-28) | confirm per PR; CODEOWNERS and `governanceFiles` still apply |
| `scripts/governance/actor-engine/**`, class `ActorEngine` | **yes** (glob and class) | phases 2 and 4 only; exact-content exception, label by Doc, failure-first tests |
| `MutationInterceptor` / snapshot service | not listed | read-only here; strict mode stays as is |

No protected file is modified by this draft. Preserve AMEND-18/19 patches and the feat/talent freeze: WP-23 edits ActorEngine and will enlarge their rebase.

## 6. Alternatives considered (not recommended unless PX-1 fails)

- **A. Primary-GM routing only.** Reduces exposure; takeover race and Party Fund inconsistency remain. Rejected as a guarantee by Doc; acceptable only as an optimization.
- **B. Whole-array settings with a version counter.** Needs compare-and-set Foundry does not provide.
- **C. Authenticated GM-intent relay (WP-41) as the exclusion.** Still needs an exactly-once executor; WP-41 depends on WP-23, not the reverse.
- **D. If PX-1 fails (no server-side duplicate-id rejection):** use a **per-actor** operation marker written inside the same update as the credit (the only atomic primitive left), designate one actor document as the entitlement's anchor (the Party Fund holder or a dedicated GM-owned world actor), and accept that exclusion is then bounded by PX-2's window. This weakens R-3 and **must come back to Doc** before it is built.

## 7. Open questions for Doc

1. Approve moving the Party Fund from an absolute settings balance to keyed entries (4.4), with an opening-balance migration?
2. Where may the operation record live (hidden world journal page versus a dedicated world document type)? Engineering default: whichever PX-1 proves gives server-side uniqueness.
3. `INDETERMINATE` resolution: GM-only "complete or abandon" with a recorded reason. Confirm this is the intended recovery authority.
4. Authorize the live probes PX-1..PX-4 (with L1 and the NEW-6/WP-41 probes P5/P6/P8) in the same disposable-world session; PX-1 decides section 4 versus 6D.

## 8. Test plan (offline, then live)

Offline, through the **real** engine and Holonet handlers with a simulated multi-client store (two clients, injected latency, server-side unique-id arbitration, persisted state reloaded between steps): concurrent same-entitlement from two executors; repeated click on one client; executor killed after each step in turn then resumed from the other client; interrupted Party Fund leg; stale-read client; legacy state present; final credits, XP, fund, records, receipts and Paid verified after a simulated reload; no duplicated receipt or chat message. Offline results do **not** establish FOUNDRY_TESTED; PX-1..PX-4 and a two-client live run are separate evidence.

## 9. Status ledger

| Item | State |
|---|---|
| Requirements R-1..R-8 | MECHANIC_SPECIFIED (owner decision 2026-12-26) |
| Design section 4 | PROPOSED, depends on PX-1 and Doc's answers |
| Implementation | NOT AUTHORIZED |
| Related held work | PR #1302 FC-063 branch and `tests/wp02-job-reward-settlement.test.mjs` preserved, unmerged |
