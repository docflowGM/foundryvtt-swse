# P5C-RATCHET-AMEND-26: damage-application receipt only when damage landed (FC-001, P0) -- APPROVED 2026-12-29 (Option 1, legacy fail-closed)

Agent 17, wave 20. Finalizes the existing draft `proposed-amendment-wp03-fc001-damage-receipt.md` (PR 1314 branch `claude/project-thread-vvavhd`; byte-identical to `/mnt/project-files/post-1294/amendments/DRAFT-amendment-FC-001-damage-receipt.md`). This replaces that draft; it is not a competing amendment. **Status: approved by the project owner (Doc) on 2026-12-29: id `P5C-RATCHET-AMEND-26` assigned, Option 1, legacy receipts fail closed. Implemented in `scripts/ui/chat/chat-interaction-bridge.js` (the only protected file changed).** Sections 0 to 6 are the original proposal text; the implementation-time addition is section 3.8 and test cases 8 to 10 (marked ADDED).

Evidence labels: source inspection of main `39fc9f50`; executed offline test (the pending file below, run against the real bridge on main). No FOUNDRY_TESTED claim.

## 0. Amendment id

Highest governance id on main: `P5C-RATCHET-AMEND-25` (`protected-combat-contracts.json`, SWSEInitiative exception). Proposals 22 and 24 are filed in `docs/audits/`; 23 and 25 are in the manifest. No `AMEND-26` or higher appears on main or on the PR 1314 branch (the WP-23 draft there uses the placeholder `TBD-WP23`). **Id `P5C-RATCHET-AMEND-26` assigned by the owner at approval (2026-12-29).** WP-23 and this amendment both need an id, so whichever Doc approves first takes 26 and the other 27.

Existing exception chain for the file: `scripts/ui/chat/chat-interaction-bridge.js` sha256 `76b83633bd72be6e6250f0b40201814718fad5c7d7d81b3e972d1a78bb07cf9e`, approvalRef `P5C-RATCHET-AMEND-01`. Verified unchanged on main. The new exception entry carries `previousApprovalRef: P5C-RATCHET-AMEND-01`.

## 1. Finding status: OPEN on main

`handleApplyDamageButton` (bridge, about lines 400 to 416) ignores the return of `DamageSystem.applyPacketToActor` / `applyPacketToSelected` and calls `recordDamageApplicationReceipt` unconditionally. `applyPacketToActor` returns `null` for a missing actor, a disallowed or zero amount, and any caught error (it catches its own throws). A refused apply therefore writes a receipt and locks the message for everyone. The selected-token path keys the whole message `<weapon>:selected`, so one receipt covers every token ever selected.

Executed offline (pending test, real bridge, `DamageSystem.applyPacketToActor` stubbed): on main 5 of the 11 cases FAIL (the others pass: success, thrown apply, failed flag write, and the legacy fail-closed no-damage cases). This confirms the defect. Detail in section 5.

## 2. Scope

An engineering correction to an idempotency guard. It changes no published rule, damage calculation, stacking rule or action cost. No rules ruling is requested.

**Option 1 only.** Only `scripts/ui/chat/chat-interaction-bridge.js` changes. `scripts/combat/damage-system.js` is not touched (no exception exists for it; it stays that way). Option 2 (changing `applyPacketToSelected`'s return shape) is withdrawn from this amendment. `applyPacketToSelected` has one production caller (the bridge), so after the change the method stays but has no production caller. Retiring it is a separate matter, not part of this amendment.

## 3. Exact amendment text

"In `chat-interaction-bridge.js`, `handleApplyDamageButton` is amended as follows. Nothing else in the file changes.

**3.1 Definition of applied.** An application to an actor counts as applied only when `DamageSystem.applyPacketToActor(actor, packet)` resolves to a non-null object whose `success` is not `false`. A `null` result, a thrown error or a `success: false` result is a failed application. A fully absorbed hit (`applied === 0` with `success: true`) counts as applied, because the write completed.

**3.2 Receipts are success-only.** A receipt is written for an actor only after that actor's application is applied under 3.1. A failed or refused application never creates a receipt, so the user or the GM can retry it. A successful application keeps its receipt, so it stays protected from replay. Receipt flag name and shape (`flags.foundryvtt-swse.damageApplications`, `{ key, targetId, amount, appliedAt }`) are unchanged. The receipt write stays best-effort: a failed flag write never undoes applied damage.

**3.3 Targeted path.** Key format `<weapon>:<targetId>` and the duplicate check are unchanged. The receipt is written only when the result satisfies 3.1.

**3.4 Selected-token path.** The bridge no longer calls `applyPacketToSelected`. It captures `canvas.tokens.controlled` once, before applying anything, and then:
1. If no token is controlled: warn, apply nothing, write nothing.
2. Resolves each token to its actor and the actor's `uuid`. This is the real identity: a linked token's actor has uuid `Actor.<id>`, and an unlinked token's synthetic actor has uuid `Scene.<s>.Token.<t>.Actor.<a>`. `actor.id` is never used as the key, because every unlinked token of one base actor shares that id.
3. Deduplicates by that uuid **before applying any damage**. Several controlled tokens that resolve to the same uuid (linked tokens of one actor) yield one application. Unlinked tokens have distinct uuids and are each applied.
4. Skips every uuid that already has a receipt `<weapon>:selected:<uuid>` for this message.
5. Calls `DamageSystem.applyPacketToActor` once per remaining actor (still through any wrapper such as `grapple-expanded-runtime-patches`). Each application is isolated: one failure does not stop or undo the others.
6. Writes one receipt per applied actor, key `<weapon>:selected:<uuid>`, and none for failed actors. Partial success therefore preserves every successful application and its replay protection, and a retry touches only the actors that have no receipt.
7. Reports failed actors to the user by name.

**3.5 Legacy receipts fail closed.** A receipt keyed `<weapon>:selected` (no uuid suffix) predates this amendment. It does not record which tokens were selected, which were damaged, or whether any were. The amendment does **not** claim to reconstruct that set and does **not** treat the legacy receipt as having covered the currently selected tokens. If a selected-token click finds a legacy receipt for the weapon on that message, the bridge applies nothing, writes nothing, and warns that damage from this message was recorded by an older version and that the GM must reconcile it manually (adjust HP by hand if needed). No selective retry is offered for such a message. Legacy flags are not rewritten. Targeted-path legacy receipts use the unchanged key format and keep working.

**3.6 Targeted-key limitation (unchanged, recorded).** The targeted path resolves its target from `data-target` through `actorFromId`, which yields an actor id, not a uuid. Its key stays `<weapon>:<targetId>`. Unlinked tokens of one base actor are therefore not distinguished on the targeted path. This is pre-existing and is not changed here, because changing the key would orphan existing receipts. If the owner wants uuid keys there, that is a separate amendment with its own migration rule.

**3.8 Receipt-persistence failure after damage landed (ADDED at approval by the owner, 2026-12-29).** Damage is applied first and the receipt is written second; the two writes are not atomic. If an application is applied under 3.1 but the receipt cannot be persisted, the bridge keeps the damage (it is never undone) and warns explicitly that damage may already have applied and that the GM must check current HP and reconcile before retrying the button. The amendment makes **no exactly-once claim** for this window: a retry after such a failure can apply the damage a second time. Applies to the targeted and the selected-token path (the selected-token warning names the affected actors). Special effects still run after a landed application. **Correction at owner review (2026-12-29):** a chat message that has no `setFlag` method is also a failed save. The earlier code used optional chaining, which skipped the write silently and still reported success; it now returns failure so the same warning is raised (test cases 11 and 11b).

**3.7 Unchanged.** Superseded-message and stale-row guards, packet building, amounts, canonical special effects (which already run only after the apply), and the best-effort receipt write."

## 4. FC-029 and FC-003: what this amendment does and does not do

- **Does not refund a spent Force power, and does not guarantee delivery to an unowned target.** FC-029 (a player's damaging Force power is spent but the target takes nothing) has a different cause. The Force power's resource is spent before this handler runs, and a player's write to an actor they do not own is refused (FC-003). After this amendment a refused apply no longer locks the message and the click can be retried, **but the spent power stays spent and the player's retry fails the same way.**
- **Not delivered here:** an authenticated GM-intent route that applies damage to an unowned actor (WP-41, not authorized), and spend-after-apply ordering or refund for Force powers (FC-029). The FC-029 spend path lives outside this file (the power-use runtime and the actor mutation owner).
- **Left to Agent 18 / WP-41:** the FC-029 resource-spend ordering or refund treatment, and the GM-intent delivery route. This amendment must not be described as fixing FC-029 or FC-003 in the PR, the ledger or the report; it is only a prerequisite that stops the message lock-out and lets a GM complete the damage afterwards. A GM can click Apply Damage after a player's refused click; before this amendment the receipt blocked that.

## 5. Reconciled behavioral test plan

Executable file: originally `docs/audits/post-1294/wave20/pending-tests/fc001-damage-receipt.pending.mjs`. It was enabled as `tests/fc001-damage-receipt.test.mjs` (picked up by `tools/run-rolling-tests.mjs`). Run:
`node --import ./tests/helpers/foundry-shim/preload.mjs tests/fc001-damage-receipt.test.mjs`
It imports the real bridge and the real `buildDamagePacket`, drives the real `handleApplyDamageButton` through `ChatInteractionBridge.bind`, and stubs only `DamageSystem.applyPacketToActor` (to control success, `null` and throw per actor uuid), the message flag store and the canvas. Enable after approval by moving it to `tests/fc001-damage-receipt.test.mjs`; every case must pass with the implementation.

| # | Case | On main (executed) |
|---|---|---|
| 1 | Targeted: `null` result writes no receipt; retry applies once and writes one | FAIL (receipt `w1:B` written) |
| 2 | Targeted: thrown apply writes no receipt | PASS |
| 3 | Success: one receipt; second click refused, no re-damage | PASS |
| 4 | Selected, 3 tokens, one fails: receipts for the two successes only; retry damages only the failed actor | FAIL (single `w1:selected`) |
| 5 | Selected, no token: warning, no receipt, no apply | FAIL (`w1:selected` written) |
| 6 | Receipt write fails after a successful apply: damage stays applied | PASS |
| 7 | Legacy `<weapon>:selected` receipt on a message: apply nothing, add nothing, warning tells the GM to reconcile | FAIL (message wording only; no damage is applied on main either) |
| 7a-i | Two linked tokens of actor `Actor.A`: one application, one receipt, no double-apply on retry (dedup before applying) | FAIL (applied twice) |
| 7a-ii | Three unlinked tokens of one base actor (same `id`, distinct uuids): each damaged once, three receipts, retry applies nothing | FAIL (one shared receipt) |
| 7b | Partial failure (Y, Z fail) with new-format receipts, retry: only Y and Z are damaged, X is not | FAIL |
| 7b-corrected | **Corrected.** Legacy receipt present on a message with three selected tokens: nobody is damaged, no selective retry (the recipient set cannot be established; the GM reconciles) | PASS (already fails closed, with the old wording) |

Result on main: 5 passed, 6 failed of 11. After implementation all 11 pass.

ADDED cases (implementation time, `tests/fc001-damage-receipt.test.mjs`): 8 (targeted) and 8b (selected): receipt write fails after damage landed, the warning says damage may already have applied and must be reconciled before retrying and never claims exactly-once; 9: a `success: false` result writes no receipt; 10: a fully absorbed hit counts as applied. The suite is 15 cases; on main's bridge 10 of 15 fail. The static `tests/phase4-damage-application-receipt.test.mjs` stays green and is superseded for behavior by these cases; it should be updated in the implementation PR if its regexes no longer match the restructured handler.

**Correction to the draft's Test 7b.** The draft's 7b said that after a partial failure plus a legacy receipt "only the missing actors are damaged". That promised a selective retry that the data cannot support, because a legacy receipt does not say which tokens were damaged. It is replaced by the two cases above: selective retry only with new-format per-uuid receipts, fail closed with a legacy receipt.

**Not covered offline (live items):** that v13 returns the uuid shapes above for `token.actor.uuid` (the test stubs them; one live check needed); whether a player's `setFlag` on another user's chat message succeeds (Group B live item 1); the notification order across tokens.

## 6. Invariants and governance

- `combat-invariant-goldens.json` and the protected-file interface inventory: expected unaffected (no calculation or exported signature changes). **Not run by me; the ratchet checker must confirm.**
- No new `register*Middleware`, no reassignment onto a protected class, no change to `damage-system.js`.
- Protected-boundary check for this deliverable: only two new files under `docs/audits/post-1294/wave20/` were added; no manifest path is touched.
- Steps (owner-controlled): Doc assigns the id and approves implementation; implementation PR contains the new bridge and the manifest exception `{ path, sha256 of the exact new content, approvalRef, approvedBy }` with `previousApprovalRef: P5C-RATCHET-AMEND-01`; label `phase-5c-ratchet-baseline-update`; code-owner review; ratchet, feat-contract and rolling suites plus `check-architecture-boundaries` pass; not merged automatically.

## 7. Decision proposals for Doc

1. Approve the id `P5C-RATCHET-AMEND-26` (or assign another).
2. Approve implementation of Option 1 only, with the legacy fail-closed rule in 3.5.
3. Confirm that the GM reconciliation for legacy-receipted messages is manual (no tool to clear a legacy receipt is built).
4. Confirm that the targeted-path key stays id-based (3.6).
5. Route the FC-029 resource-spend ordering and the GM-intent route to Agent 18 / WP-41; this amendment claims neither.
