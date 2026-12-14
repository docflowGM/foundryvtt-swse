# EXT-7 — Second Wind rider interface: reader audit and contract (2026-12-14)

Status: OFFLINE_VERIFIED at most; LIVE_TEST_PENDING. No feat or talent is certified or migrated by this change.

## Declaration readers audited (duplicate-application check)
| Reader | Role | Finding |
|---|---|---|
| `MetaResourceFeatResolver.getSecondWindRules` (`CONDITION_RECOVERY_ON_USE`, `EXTRA_HEALING`, `ACTION_COST`, `REGAIN_FORCE_POWER_ON_USE`, ...) | Pre-commit declarative authority, read by `applySecondWindImpl` | Only live producer of `conditionRecoverySteps`; its steps are summed with the `secondWindImproved` house rule by `SecondWindRules.calculateConditionRecovery` and written once in the commit batch. Stays the home of Force Recovery (extra 1d6) and Hard Target (action cost). |
| `second-wind-rider-runtime-patches.js` | Wrapper of `ActorEngine.applySecondWind`, `getSecondWindRules`, `SecondWindRules.calculateHealingAmount` | **Not registered anywhere in production** (no call site; confirmed by `tests/feat-b4-second-wind-family.test.mjs` header). Its static patch assignments remain in the frozen ratchet inventory. It is not loaded, extended or relied on; a rider that also declared `CONDITION_RECOVERY_ON_USE` would double-apply, so a rider must not duplicate a declarative rule. Retirement of the file is a separate cleanup (needs the ratchet inventory amendment). |
| `forcefulRecoveryPending` flag | Existing pending/selection for Forceful Recovery | Preserved unchanged: set in the commit path, consumed by `recoverForcefulRecoveryPower`. It is not a rider and is never granted twice by this change. |

## Contract implemented
- Stable `executionId` per successful Second Wind; deep-frozen outcome of the values actually committed (HP before/after, Condition Track before/after, uses).
- `conditionImproved` / `newCondition` now come from the committed Condition Track write; a feat or house-rule step that could not move the track (already at the top) is no longer reported as improvement.
- Riders: neutral registry, idempotent per (executionId, riderId, canonical source identity), receipts in the actor flag `secondWindRiderLedger` (last 5 executions, written through `ActorEngine.updateActorFlags`, no recalculation). Guarantee (review fix, 2026-12-14): a `claimed` receipt is persisted before `execute()`; if it cannot be written the rider does not run, and if the final receipt is lost the claim blocks a repeat (reported as `receiptPersisted: false`). Calls for one actor are serialized through a per-actor promise queue (the same pattern as the ActorEngine point ledgers) so simultaneous submissions cannot both pass the receipt check; this is in-process only and gives no cross-client exactly-once guarantee. A rider that throws is `failed` and retryable, so `execute()` must not leave partial effects when it throws.
- Condition Track outcome (review fix, 2026-12-14): the before value is snapshotted before `updateActor`, because in Foundry the write mutates the document. Covered by `tests/ext7b-second-wind-ct-snapshot-and-receipts.test.mjs` with a mutating write mock.
- Optional riders require an explicit player selection (`resolveSecondWindRider`); they report `pending-choice` and nothing is applied or consumed before the choice. A once-per-encounter limit belongs to the executor and is marked only on `applied`.
- A rider failure is reported in `result.riders` as `failed` (retryable) and never changes `success`, healing or uses.
- Riders cannot change eligibility, uses, healing, the encounter cap or the half-HP rule.

## Not done (separate work)
Forceful Recovery and Champion's Pride executors (feat-side, held), retiring the unregistered wrapper file, Aggressive Surge / Stay in the Fight classification.
