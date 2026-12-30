# DRAFT — WP-23 durable multi-step transaction integrity (provisional id `TBD-WP23`)

**Status: DRAFT, revision 4 (2026-12-29): design principle approved by Doc; slot pruning provisional. Design review continues; NOT authorized for implementation. Documentation only.** No protected file changed, no implementation authorized. Authority for this draft: Doc's Wave 2 card (2026-12-28) and the FC-063 owner decision of 2026-12-26 (Option 3). Doc must (a) authorize WP-23 implementation separately, (b) assign the amendment id, and (c) approve any protected change. This is an engineering design; **it contains no rules question** and makes no change to a published rule, price, bonus or amount. Foundry behavior marked UNVERIFIED has not been run.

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
| R-9 | **Two different operations** paying the same actor concurrently never overwrite each other's credit or XP change (Doc 2026-12-28). |
| R-11 | Credits and XP edits from any origin (sheet field, GM tool, award, level-up, job) use the same path; an absolute SET is distinct from a DELTA and conflicts are surfaced, never silently overwritten (Doc 2026-12-28). |
| R-10 | An expired executor cannot keep writing effectively after takeover; recovery rests on a proven exclusion mechanism, not on a suspended client honoring a fence. |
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

## 4. Proposed design (revision 2, 2026-12-28, after Doc's review)

Doc's review found that a unique transaction claim **alone does not prevent lost credit updates**: two different valid jobs paying the same actor can both read the old balance, both write a new absolute balance, and both leave a marker, while only one increase survives. Revision 2 therefore adds a **per-recipient sequenced chain** (4.2) and makes the operation record (4.1) a coordinator on top of it. All of it depends on PX-1 (server-arbitrated unique id) and PX-2 (stale-read behavior).

**4.1 Operation record (entitlement claim).** One world-level document per entitlement, deterministic id from the entitlement key, holding the full key (compared on read, so an id collision is detected), state, per-step status, the amounts fixed at claim time (never recomputed on replay), **requester** `{userId, role, source}` (the authenticated `game.user` who asked, captured before the claim; never a caller-supplied value), executor `{userId, sessionId, epoch}` (`sessionId` distinguishes two tabs of one user) and timestamps. Every slot, fund entry and journal entry copies both identities. Creation is the exclusion event for *duplicate settlement of the same entitlement*. It does not protect the recipient's balance from a *different* operation; that is 4.2. The record is GM-restricted (NEW-6 confidentiality rules) and its home is subject to the probes.

**4.2 Recipient balance integrity: a sequenced slot chain (compare-and-set emulation).** Foundry has no compare-and-set on an actor, but PX-1 would give us one atomic primitive: creating a document with an explicit id succeeds for exactly one creator. Per recipient actor and per mutable pool (credits, XP):
1. The actor carries `seq` (an integer) written **in the same single `actor.update` as the balance**, so a client's local copy always holds a consistent `(seq, balance)` pair.
2. A writer reads `(seq = n, balance = b)` from its copy and tries to create the **slot** with id `H(actorId, pool, n+1)`. The slot is immutable and records `{txnId, entitlementKey, delta, balanceBefore = b, balanceAfter = b + delta, executor epoch}`.
3. **Only the creator of slot n+1 may apply it.** A refused create means another writer owns n+1 (or the copy is stale): re-read, retry with the next n. A stale copy can therefore only cause a refusal, never a double use of a slot, and `balanceBefore` is correct because `(seq, balance)` are one atomic pair.
4. Apply = one actor update writing `{balance: balanceAfter, seq: n+1}` (+ the step marker for the operation record). The write is idempotent: every writer of that slot writes the same values.
5. **The slot chain is the authority; the actor fields are a cache of its head.** A late writer, for example an expired executor that wakes after another GM already applied slot n+1, would write slot n's `balanceAfter` and regress the cache. That cannot lose a payout, because the chain is intact; any client that sees `actor.seq < head slot seq` (on world load, before the next write, and after each apply) **repairs** the cache to the head slot's values. A transient stale cache is possible and is bounded by the repair; this is the explicit limit of the design, not hidden.
6. A crash after creating a slot but before applying it leaves a visible **unapplied slot** (actor `seq` behind the chain). Any GM completes it from the slot's own recorded values. No payout can be lost and none can be doubled.

Acceptance (what Doc asked to be demonstrated): two **different** payouts to the **same** actor, started together from two clients with stale copies, end with `balance = start + delta1 + delta2` and `seq = start seq + 2`, under every interleaving the offline simulator can generate, including a stale-regression-then-repair case. PX-2C and PX-5 (section 8) test the same live.

**4.2a Operation kinds and scope (ratified by Doc, 2026-12-28).** The chain covers credits and XP **whatever the origin**: job payout, GM award, level-up/progression grant, store purchase or sale, and editable character-sheet fields. Two slot kinds, never conflated:
| Kind | Meaning | Concurrency rule |
|---|---|---|
| `DELTA` | add or subtract an amount (reward, award, spend, level-up grant, "add 1,000") | Retries on the next free slot: two concurrent deltas both apply (`b+d1+d2`). Applied exactly once per `txnId`. |
| `SET` | a GM deliberately sets an absolute value ("credits 2,000 to 1,500") | Records `expectedSeq` and `expectedBalance` (what the GM saw). If the chain has moved past `expectedSeq` when the slot is created, the create is **refused as a conflict and surfaced to the GM** ("changed since you opened it: now X"); it is never silently applied over, and never silently dropped. Needs `provenance` (acting GM, reason optional, source = sheet/GM tool). |
Rules: a sheet field that currently writes `system.credits` / `system.xp` must submit an intent to the **existing** V2 authority (`TransactionEngine` credit/XP adjustment, via ActorEngine's public API); no sheet-specific credit or XP engine is added. Authorization uses the authenticated `game.user` and the actor's real ownership/GM role; a player's unauthorized edit is **rejected before a slot is created** (player self-edits that are legitimately allowed today stay allowed under the same existing permission, unchanged by this design). Relaying a player's intent through a GM is WP-41 and is not part of this package. Cost: one small immutable world document per operation. **Slot pruning (PROVISIONAL, Doc 2026-12-29):** no destructive pruning until the live probes establish the storage and exclusion guarantees. Any later compaction must never remove a historical slot in a way that lets an already completed transaction be claimed or applied again (for example by keeping a durable tombstone or checkpoint that still occupies the slot id, or the chain head plus a verified checkpoint hash that makes re-creation of an old id detectable). The mechanism is undecided and stays so until PX-1, PX-5 and PX-6 results are reviewed. Required behavior table: add 1,000 credits = one recorded DELTA applied once; award 500 XP = one DELTA; 2,000 to 1,500 = one SET with provenance; two GMs set the same value = one wins, the other gets the conflict; unauthorized player edit = rejected.

This is a design requirement. Modifying protected ActorEngine code is **not** authorized by it.

**4.3 Idempotent steps, roll forward.** Each step's effect and its marker are one single-document update, and the step is "done" iff the target's marker says so. An authorized payout that is partly applied is **completed**, not undone. No whole-actor snapshot restore in multi-client flows (TX-07b).

**4.4 Party Fund as immutable entries (Doc: approved direction).** Each allocation, manual adjustment and reversal is its own entry document with an id derived from `(txnId, 'fund', n)`; the balance is **derived** (`opening + sum(entries)`), never written. Reversal is a new entry referencing the original; nothing is edited or deleted. No whole-array settings write remains. Because the fund is derived from unique entries it needs no slot chain; reads cost a sum (cache with invalidation on entry creation).

**4.5 Executor takeover and fencing.** The lease (reuse `equipment-executor-lease.js` and journal vocabulary; no third transport) only decides *who tries*. Exclusion after takeover comes from slot uniqueness plus the repair rule: an expired executor cannot create a slot another GM already owns, and a late apply of an old slot is harmless because the cache is repaired from the chain. Every write carries the executor epoch; a write whose epoch is older than the operation record's current epoch is treated as stale and logged. **This replaces "stop at the next fence check"**, which a client that is merely suspended cannot honor.

**4.6 Recovery vocabulary (Doc's amendment).** Three GM actions replace "complete or abandon":
- **Complete**: finish remaining steps from the recorded plan.
- **Cancel Unapplied**: permitted only when **no effect has landed** (no slot applied, no fund entry, no marker). Verified by reading the chain, not the operation record.
- **Escalate / Compensate**: when any effect landed, the operation stays flagged `NEEDS_GM`; the only way forward is Complete or a **targeted compensating entry** (a new slot or fund entry, per TE.5), never an erasure. A partially paid operation cannot simply be abandoned.

**4.7 Recovery journal.** Append-only; each entry records acting GM, time, original operation state, steps completed at that moment, mandatory reason, and resulting state. Entries are never edited or removed; a correction is a new entry.

**4.8 Completion and outputs.** **Paid**, receipts and chat output are derived from durable settlement evidence (operation record `SETTLED` and the chain slots/fund entries it names). Outputs are written idempotently by key after settlement; a failed notification is retried from the evidence and can never trigger a second payment.

**4.9 Migration (Party Fund and any retired representation).** Back up the existing balance and ledger setting first; create **one** idempotent opening-balance entry (id from the world id and the fixed label `opening`); verify entry count and derived balance equal the old balance; keep the old setting read-only as a recovery path; retire it only after verification and Doc's approval. Verified migration is a separate authorized step.

**4.10 Phasing.** (1) Targeted compensation replaces whole-actor restore in rollback paths (FC-070/037/100/135); no ActorEngine edit expected. (2) Payload-shape fixes (FC-081/084/086): **ActorEngine, protected**. (3) Slot chain, operation record, fund entries, recovery: unprotected `scripts/engine/store/**` and the Holonet service, using ActorEngine's existing public API only (verify per PR). (4) Per-actor serialization inside `ActorEngine`: **protected**; the chain may make it unnecessary for balance integrity, which PX-2 decides.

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
- **E. Single-write per-recipient claim only (Revision 1).** Rejected after Doc's review: it protects the *entitlement* but not the *balance* against a different concurrent payout.
- **F. Relative/increment writes.** Foundry offers none.

## 6b. Owner decision: multi-client correctness is the requirement (Doc, 2026-12-29)

WP-23 must remain correct under multiple authenticated clients, including two sessions belonging to one GM, concurrent player and GM mutations, and a future second GM. A single-GM table may simplify the initial user experience and automated recovery workflow, but it does not justify weakening transaction exclusion, stale-write protection or persistent recovery. Implement the smallest architecture that satisfies those guarantees; defer optional automation and compaction, not correctness. "Primary-GM-only" remains not accepted as a guarantee.

**Required in the initial implementation:** exactly-once claim and application; per-recipient serialization for credits and XP (4.2); stale absolute-write rejection (4.2a SET); authenticated permission checks before a claim; persistent operation records and deterministic recovery; protection against two tabs of one GM; protection against concurrent player and GM changes; **prevention of an expired executor applying a stale transaction (the fencing requirement stays; it must be possible to reject a stale executor even without automatic takeover)**; correct Party Fund accounting.

**Potentially deferrable, provided unfinished operations stay recoverable and unsafe writes stay prevented:** automated executor takeover, advanced recovery interfaces, historical slot compaction (already provisional).

**Probes unchanged.** PX-1 and PX-5 keep GM and GM2: a player cannot create a world document, so a GM-plus-player run would show a permission refusal, not duplicate-id arbitration, and must not be read as PX-1/PX-5 evidence. PX-2C tests both GM/GM2 and GM/player write interactions (the player case is a write-interaction test only). PX-6 (takeover/stale executor), P9 (one GM, two tabs) and PX-3 (interrupted operation) are retained. The three-outcome classification (section 8) is unchanged. No implementation authorized.

## 6c. Owner ruling: FC-063 job payouts (Doc, 2026-12-29) and acceptance criteria

**Ruling.** One application per **entitlement**, not one payment opportunity per job. A job supports three distinct operations:
| Operation | Required behavior |
|---|---|
| Original payout | Pays every authorized recipient their allocated credits and XP exactly once. |
| Supplemental payment | A GM pays a recipient the original payout omitted, without repeating earlier payments. |
| Correction | A GM records an audited adjustment (for example -500 credits) **linked to the original settlement**, without modifying or replaying it. |

**Interim state (accepted as temporary).** PR #1302 is on main (`bb449dc0`) and refuses any second payout of a job reward (`_jobRewardEntitlementSettled`, entitlement identity = job thread + type; the coarse `entitlement:credits` / `entitlement:xp`). This stays until WP-23 provides the guarantees; it is **not** the final architecture and must not be removed earlier. No second payout authority, and no repeat-payout workaround, is to be created.

**FC-063 acceptance criteria (updated; all required):**
1. Every job settlement has a durable, unique identity; each **recipient and reward type** inside it is its own tracked entitlement line.
2. Retrying a completed line does nothing (no credit, XP, fund entry, receipt or message).
3. Missing or incomplete lines stay recoverable (state visible after reload; GM can Complete, Cancel Unapplied, Escalate/Compensate per 4.6).
4. Supplemental payment and correction are separate audited operations; the original settlement history is never rewritten.
5. All credit and XP effects go through the 4.2 slot chain via `TransactionEngine`/`ActorEngine`; nothing writes `system.credits` / `system.xp` directly.
6. **A receipt or chat/XP message states a credit or XP award only if the corresponding slot is SETTLED** (never from a "success" return that did not apply it).
7. Tests exercise the real handlers and persisted state, including after reload, with two GM sessions and an interrupted Party Fund step (R-8).

**Entitlement model (design).**
- Line identity: `H(jobThreadId, 'orig', recipientActorId, rewardType)`. Each line has state `PENDING -> CLAIMED -> SETTLED` (or `NEEDS_GM`), the amount fixed at claim time and the slot id(s) that applied it. **Job Paid is derived**: every authorized line SETTLED. A job with some lines settled and others not shows **Partially paid** (a new derived state), never Paid.
- **Supplemental** (a GM action on a line that is `PENDING`/missing, i.e. no SETTLED original for that recipient and type): identity `H(jobThreadId, 'supp', recipientActorId, rewardType, operationId)` where `operationId` is minted once when the GM confirms and is durable, so a double click or retry maps to the same line. It is **refused** if an original line for that recipient and type is SETTLED, and refused for a recipient with an unresolved/unverified legacy line (below).
- **Correction**: a signed `DELTA` slot with `correctsLine` (the original line id), mandatory reason and requester/executor provenance; each correction has its own operation id and is itself exactly-once. It never edits or replays the original; the original line stays SETTLED and the job history shows the correction beside it.
- Credit and XP are separate lines per recipient; the Party Fund cut is a separate fund entry (4.4) tied to the same line, not a separate payout.

**Migration of settlements marked paid under #1302.** Existing jobs carry `rewardSettlement` (`types`, `payoutOccurrences`, `history`, `creditsPaid`, `xpPaid`) and status `paid`. Import is **non-destructive and idempotent**: old fields stay read-only. For each type, history entries that name recipients and amounts become `LEGACY_SETTLED` per-recipient lines. Where history does not identify the recipients (only job-level `types[type]` or a bare `paid` status), the type becomes one `LEGACY_UNVERIFIED_RECIPIENTS` line: it blocks any repeat original payout (as today) and blocks supplemental payment until a GM verifies, from balances and receipts, which recipients were actually paid. Verification is an audited journal entry, never an inference by code.

**The XP receipt defect (explicit correctness defect, stays open).** `applyXP(actor, amount, { idempotencyKey })` (`scripts/engine/progression/xp-engine.js:72`) returns success for a duplicate attempt, so a receipt can say XP was awarded when nothing was applied. Design requirement: the result distinguishes `applied` from `duplicate` (and failure), and receipts/messages are generated only from `applied` evidence or SETTLED slots (criterion 6). Until WP-23 lands this is recorded as an open FC-063 sub-defect, not a resolved item; whether it can be fixed earlier in a small unprotected PR is a separate decision for Doc.

**Final rulings (Doc, 2026-12-29), design only; they authorize no implementation, no protected ActorEngine change, no new payout authority and no slot-pruning work.**

**D1 Credit correction exceeding the balance: record a shortfall, never a negative balance.** Example: 1,000 credits over-awarded, 600 held. Apply -600 through the canonical authority (a `DELTA` slot), record the other 400 as an unresolved **correction shortfall**, and preserve the requested 1,000. The correction record holds `requested`, `applied`, `shortfall`. Components are individually idempotent (a retry never deducts the 600 again). The correction is **not** reported complete while a shortfall remains. The shortfall is not auto-deducted from future earnings and is not an in-universe debt; collection or waiver is a separate, explicitly authorized, audited GM operation.

**D2 XP correction: XP may fall below the current level threshold; level never decreases automatically.** Requirements: the correction stays in XP history; XP never goes negative (same requested/applied/shortfall record when it would); class levels, feats, talents, skills, HP and progression receipts are preserved; previous level-up entitlements are not reversed; an administrative warning shows when XP is below the current level's threshold; later awards use the corrected total normally, with no duplicate level-up rewards; reversing an incorrectly awarded level is a separate GM-authorized progression correction with verified rollback and dependency checks. An XP correction never triggers a rebuild. Published progression tables are unchanged. This is a system policy, not a statement of a published rule (the Core Rulebook has no administrative XP-correction procedure).

**D3 Supplemental payment scope.** A **missed-recipient** payment may only complete an entitlement already authorized in the original reward package. A person **not** in the original package is not a missed recipient: a separate GM-authorized **supplemental award** is required, with a new immutable entitlement identity linked to the original job for provenance, recording GM identity, reason, recipient, amounts and authorization, applied through the same canonical authorities, with the original package unchanged. A previous settlement is not authorization to pay anyone else. (This replaces the supplemental-line wording above where it allowed any recipient.)

**Historical payouts with incomplete recipient history.** Do not infer recipients from current balances; do not repeat the original payout; require explicit GM reconciliation supported by evidence, recorded with its provenance; never fabricate settlement records. This is the `LEGACY_UNVERIFIED_RECIPIENTS` handling above.

**UI requirement (final WP-23 UI).** A correction must be shown in exactly one of three states, never as simply "done": **Correction applied** (requested = applied, shortfall 0); **Partially applied, shortfall remaining** (shows requested, applied, shortfall); **Awaiting GM reconciliation** (historical or indeterminate evidence). The interface must not tell a GM a financial adjustment is finished while a shortfall or an unresolved reconciliation remains. Presentation only: the UI reads these states from the correction record and calculates nothing itself.

**Additional acceptance tests (added to the section 8 plan):** correction with sufficient balance; correction with shortfall (600 held, 1,000 requested: balance 0, shortfall 400, retry deducts nothing more, shows partial state); shortfall never auto-collected from a later award; XP correction below threshold keeps level and class data and warns, XP never negative; later XP award after the correction uses the corrected total with no duplicate level-up reward; new-recipient payment rejected as "missed" and accepted only as a separate supplemental authorization with its own identity and provenance; legacy job with unknown recipients blocks repeat and supplemental payouts until reconciliation is recorded.

## 6d. Correction invariants (Doc, 2026-12-29; section 6c accepted as the current design direction)

The acceptance tests in 6c are not evidence that an implementation is safe; they are the integration-ready tests an implementation must pass. D1-D3, historical reconciliation, UI state ownership and their tests are preserved. Seven invariants, each with where the design enforces it and the test that must demonstrate it:

| # | Invariant | Where enforced (design) | Required test |
|---|---|---|---|
| 1 | Concurrent corrections cannot collectively deduct more credits than are available. | The deductible amount is computed **inside the slot**, not by the caller: the slot creator reads the consistent `(seq, balance)` pair and records `applied = min(balance, remaining requested)`, `after = balance - applied`. Two concurrent corrections race for slot n+1; the loser retries at n+2 against the new balance. Available balance, applied deduction and remaining shortfall are therefore fixed in the serialized chain, never from a UI or client value. | Two corrections (600 requested each) against a 600 balance from stale copies, every interleaving: total applied = 600, balance 0, shortfalls sum correctly, never negative. |
| 2 | Retrying a partially applied correction never deducts the applied portion again. | A correction is a record with `requested`, `applied`, `shortfall`; each component slot has a durable id from `(correctionId, componentIndex)`, so a retry finds the existing slot and applies nothing. Recovery resumes only unapplied components. | Interrupt after the first component, retry from the same and from another client: deduction counted once; retry after full success is a no-op. |
| 3 | A later credit award does not automatically collect an outstanding shortfall. | The shortfall is an administrative record with no link into award slots; award `DELTA` slots never read it. Collection or waiver is a separate audited GM operation. | Award after a shortfall: balance rises by the full award; shortfall unchanged. |
| 4 | XP below a level threshold never triggers level reversal or duplicate advancement. | XP corrections are `DELTA` slots on the XP pool only (floored at zero with the same requested/applied/shortfall record); no consumer of the XP pool changes class levels. A later award uses the corrected total; level-up entitlement stays keyed to the progression receipt, so crossing a threshold again does not re-grant. | XP drop below threshold: level, class data, feats and receipts identical; award crossing the threshold again yields no duplicate level-up reward. |
| 5 | Supplemental awards require a distinct authorization and entitlement identity. | D3: new immutable identity `H(job, 'supp', recipient, type, operationId)` plus recorded authorization; never inferred from the original settlement. | Supplemental without authorization rejected; same operation id retried maps to one line; original package unchanged. |
| 6 | Receipts and UI states derive from committed transaction evidence, not optimistic client state. | Receipts, chat output, the three correction states and Job Paid/Partially paid are computed from SETTLED slots, fund entries and the operation record read from the persisted documents (re-read after write), never from a handler's return value or a local variable. | Force a failure after the handler's return but before commit: no receipt, UI shows not-applied; reload shows the same. |
| 7 | Interrupted corrections remain recoverable without replaying completed steps. | Operation record plus per-component slot ids (invariant 2); recovery vocabulary 4.6 applies (Complete / Cancel Unapplied / Escalate-Compensate); completed components are detected from slots, not from the record. | Kill the executor after each component; resume from another client; every component applied exactly once; journal shows the resume. |

**Probe addition (PX-7, two GMs, naive baseline then chain).** GM and GM2 each apply a "remove 600 credits" correction at the same instant to an actor holding 600. With the naive absolute write both clients read 600 and write 0 (appears fine), but each reports 600 applied, so the reported total is 1,200 against 600 available: this is the baseline defect. PX-7 is recorded with the three-outcome classification and is not run until the sequence reaches Part C to E.

**PX-7 acceptance criteria (Doc, 2026-12-29).** Two independently authorized corrections, each requesting removal of 600 credits from the same actor holding 600, submitted concurrently by two GMs, are **not duplicates**: both must be preserved. Expected durable outcome:
1. Combined applied deduction = 600 (never 1,200).
2. Final balance = 0 (never negative).
3. Combined outstanding shortfall = 600.
4. Both corrections remain durably recorded with **distinct identities**.
5. Each correction records its own `requested`, `applied` and `shortfall`.
6. The serialized winning order decides how much each applies (e.g. 600/0 and 0/600 shortfall 600); the test assumes nothing about which GM wins.
7. Neither correction is silently discarded, overwritten or treated as a duplicate of the other.
8. Replaying either correction (including after disconnect or takeover) applies no additional deduction.
9. Both GM clients eventually read the same authoritative settlement evidence.
10. Receipts and UI states match the persisted outcome, not optimistic local results.
Also required: reusing the **same correction operation id** is recognized as a retry (no new entitlement, no new deduction), while a different operation id with identical amounts is a new correction. Distinct identity is by operation id, never by amount, recipient or actor. Classification uses the three outcomes; passing this in a real two-GM session is the evidence, not a single-client unit test.

**PX-7 status: DESIGNED - NOT TESTED** (accepted by Doc 2026-12-29). The two-GM Foundry v13 probe is mandatory evidence. Correction ids are immutable and independent of amounts, recipients and actors, and corrections are serialized through the canonical transaction authority (the 4.2 slot chain). No further rules decision is needed for PX-7.

Status: design only. Nothing here authorizes implementation, protected ActorEngine changes or slot pruning.

## 7. Decisions and open questions

**Recorded from Doc's 2026-12-28 review (design direction, not implementation authorization; WP-23 implementation, PR #1302 release, GM-only data migration and protected-contract changes remain NOT authorized):**
1. Party Fund becomes keyed entries with a derived balance and a verified opening-balance migration: **yes** (4.4, 4.9).
2. Recovery of interrupted payouts is GM-only with a durable reason and audit trail, and a partially paid operation cannot simply be abandoned: **yes** (4.6, 4.7).
3. The four ratified confidentiality rules stand; implementation stays gated on live evidence.

**Still open:**
4. ~~Scope of the chain~~ **Ratified 2026-12-28** (all credit and XP writers, DELTA versus SET, 4.2a). **Principle approved 2026-12-29:** relative changes preserve every authorized increment/decrement exactly once; absolute changes reject stale assumptions; permissions are checked on authenticated identity before a claim; provenance records who requested and who executed. **Slot pruning: provisional** (no destructive pruning until live probes), see 4.2a.
5. Where the operation record and slots live (hidden world journal page versus another world document type): whichever PX-1 proves gives server-side uniqueness and GM-restricted visibility.
6. Probes PX-1, PX-2 (extended), PX-5 and the takeover test in one disposable-world session with a second GM.

## 8. Test plan (offline, then live)

Offline, through the **real** engine and Holonet handlers with a simulated multi-client store (two or three clients, injected latency, server-side unique-id arbitration, stale local copies, persisted state reloaded between steps): same entitlement concurrently from two executors; repeated click; executor killed after each step then resumed from another client; **two different payouts to one actor from stale copies under every enumerated interleaving (no lost update)**; a stale-regression write followed by repair; a suspended executor resuming after takeover; interrupted fund entry; Cancel Unapplied refused once any effect landed; migration idempotence (run twice, one opening entry); notification failure retried without a second payment; final credits, XP, fund, records, receipts and Paid verified after reload. Offline results do **not** establish FOUNDRY_TESTED.

Live (probe sheet Part 4): PX-1 unique id arbitration; **PX-2C** two different payouts to the same actor from two GMs using the *naive* absolute write, to measure the baseline lost update; **PX-5** the slot chain: two GMs create slot n+1 with different payloads (one winner), then a deliberate late stale apply and the repair; **PX-6** takeover: executor A claims a slot then is suspended past the lease, GM B takes over and applies, A resumes and writes, final value must be repaired and no payout lost; PX-3 disconnect; L1 strict-versus-normal per client.

**Result classification (Doc, 2026-12-29).** Every PX-1, PX-5 and PX-6 result is recorded as exactly one of:
- `EXCLUSION WORKS`: the stale or duplicate write was **prevented** (refused by the server or never effective).
- `FAILURE DETECTED AND RECOVERED`: a bad write landed and was detected and repaired by a defined, designed mechanism.
- `CORRECTNESS UNPROVEN`: anything else, including a repair done by hand in the console.
A successful manual repair is **never** evidence that stale writes were prevented. In the probes the console "repair" step only shows the recovery path is *possible*; PX-5 and PX-6 pass as `EXCLUSION WORKS` only if the stale apply itself was refused or had no effect before any repair. Gate order unchanged: Part A confidentiality first; PX-1/5/6 follow the established sequence. Not authorized and not to be started: slot pruning, transaction serialization, protected ActorEngine changes.

## 9. Status ledger

| Item | State |
|---|---|
| Requirements R-1..R-8 | MECHANIC_SPECIFIED (owner decision 2026-12-26) |
| Design section 4 (rev 4) | PROPOSED; directions 1-3 in section 7 recorded; depends on PX-1, PX-2, PX-5, PX-6 and open item 4 |
| Implementation | NOT AUTHORIZED |
| FC-063 acceptance criteria | UPDATED per Doc 2026-12-29 (6c); #1302 interim restriction stays |
| Related held work | PR #1302 FC-063 branch and `tests/wp02-job-reward-settlement.test.mjs` preserved, unmerged |
