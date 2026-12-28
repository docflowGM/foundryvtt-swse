# DRAFT protected-contract amendment (WP-03): damage-application receipt only when damage landed (FC-001)

**Status: DRAFT (reconciled 2026-12-28 against main `88d59372`; no second draft was created). Documentation only. Accepted by Doc (2026-12-25) as the basis for formal review, not for implementation; the id stays provisional until the governance sequence confirms the next free amendment number.** No protected production file has been changed, no branch or PR created, and nothing here is approved. Doc authorized *drafting* on 2026-12-25 and requires **separate approval before implementation**. The amendment id is assigned by Doc (neutral label `TBD-FC001`; the highest id recorded on main is AMEND-25, and proposals 22 to 24 are already filed).

This is an engineering correction of a defect in an idempotency guard. It does **not** change a published rule, a damage calculation, a stacking rule or an action cost, so no rules ruling is requested.

## 1. Defect (audit FC-001, P0, reproduced in the audit's emulator; source re-read on main `c3ceef3b`, re-verified on `88d59372`)

`handleApplyDamageButton` in `scripts/ui/chat/chat-interaction-bridge.js` (lines 401 to 416 on main `88d59372`; unchanged since the first draft):

```
if (target) { damageResult = await DamageSystem.applyPacketToActor(target, packet); }
else        { await DamageSystem.applyPacketToSelected(packet); }
await recordDamageApplicationReceipt(message, receiptKey, {...});   // unconditional
```

- `DamageSystem.applyPacketToActor` (`scripts/combat/damage-system.js`: the `catch` that returns `null` is at about lines 97 to 103; the no-token `null` comes from `_getSelectedTokens`, lines 27 to 34, via `applyPacketToSelected` at line 105) catches its own errors and returns `null` when the target is missing, when no damage is allowed, or when the write throws. The bridge ignores that value.
- `DamageSystem.applyPacketToSelected` returns `null` (no token selected) or an array with one entry per token (`null` for a failed token). The bridge ignores it, and its receipt key is `<weapon>:selected` for the whole message, so one receipt covers every token ever selected for that attack.
- A refused or failed apply therefore writes the receipt, and the next click (including the GM's) is refused as a duplicate: "Damage from this attack has already been applied to this target."
- Compounds with FC-003 (Group B): a player who clicks Apply Damage on an actor they do not own gets a refused write, a receipt, and a locked message. This amendment removes the lock but does not make the player's apply succeed. That needs the authenticated GM-intent route (WP-41), which is not authorized.
- The existing test `tests/phase4-damage-application-receipt.test.mjs` checks statement order in the source text only. It cannot detect this defect (audit RC-6).

## 2. Protected files affected

| File | Why protected | Existing exception | Change |
|---|---|---|---|
| `scripts/ui/chat/chat-interaction-bridge.js` | named protected glob and in `protectedFiles` | yes, AMEND-01 (sha256 `76b83633...`, species reroll button retirement) | Required. Receipt written only after a confirmed apply; per-actor receipt keys on the selected-token path |
| `scripts/combat/damage-system.js` | glob `scripts/combat/**`, in `protectedFiles`, no exception | none | **Preferably not changed** (option 1 below) |

Governance files are not edited by the implementation itself. The exception entry for the new content hash goes in `data/audits/phase-5c-ratchet/protected-combat-contracts.json` through the label and owner-review path in the ratchet document.

## 3. Proposed change

Return-value contract that already exists and is relied upon unchanged:
- `applyPacketToActor` returns the `actor.applyDamage` result object on success. `SWSEActorBase.applyDamage` returns `{ success: true, applied, newHP, resolution, destroyed }`, or `{ success:false, ... }` only for an invalid amount. A refused write throws and becomes `null`.
- "Applied" is therefore defined as: result is non-null and `result.success !== false`.

**Option 1 (preferred, one protected file).** All changes in `chat-interaction-bridge.js`; `damage-system.js` untouched.
0. **Reconciliation 2026-12-28 (key identity).** The per-actor key must not be `actor.id`. For an unlinked token `token.actor` is a synthetic actor whose `id` equals the base actor id, so three unlinked tokens of one base actor would share a key and the second and third receipts would block each other. Key on `actor.uuid` (linked token: `Actor.<id>`; unlinked token: `Scene.<s>.Token.<t>.Actor.<a>`). Linked tokens that reference one actor then collapse to one key, which satisfies Doc's 7a (damage once, receipt once). **UNVERIFIED live:** that v13 returns this uuid shape for `token.actor.uuid`; it needs one live check or an offline stub that documents the assumption.
1. Targeted path: write the receipt only when the result satisfies the definition above. A `null` result writes nothing, so a retry (by the same user or the GM) is possible.
2. Selected-token path: the bridge captures the controlled tokens before applying, calls `DamageSystem.applyPacketToActor` once per token (these calls still pass through any wrapper such as `grapple-expanded-runtime-patches`), writes one receipt per token whose result satisfies the definition, with key `<weapon>:selected:<actorUuid>` (see item 0). If no token is controlled, warn and write nothing.
3. Check and retry: the duplicate check uses the same per-actor key, so a retry after a partial failure applies only to the actors that did not receive damage.
4. History: receipts already written with the legacy key `<weapon>:selected` on existing messages are still honored (treated as having applied to all tokens that were selected then). No rewriting of existing flags.
5. Unchanged: receipt flag name and shape (`flags.foundryvtt-swse.damageApplications`, `{ key, targetId, amount, appliedAt }`), the targeted-key format `<weapon>:<targetId>`, superseded-message and stale-row guards, packet building, amounts, special effects, the best-effort receipt write (a failed flag write must never undo applied damage).

**Option 2 (not recommended).** Change `DamageSystem.applyPacketToSelected` to return `{ actorId, result }` entries. This edits a second protected file and alters a return shape that two feat runtime patches and several callers may depend on. Listed only for completeness.

## 4. Failure-first tests (behavioral, run the real handler with stubbed Foundry globals; not source-text checks)

1. `applyPacketToActor` resolves `null` (refused write): no receipt is written; a second click with a working apply succeeds and writes exactly one receipt.
2. `applyPacketToActor` throws inside the wrapper: same result.
3. Success writes exactly one receipt; a second click is refused with the existing warning and applies nothing.
4. Three selected tokens, one of which fails: receipts for the two successes only; the retry applies damage only to the failed token; the two successes are not damaged twice.
5. No token selected: warning, no receipt, no apply.
6. A failed receipt write after a successful apply still leaves the damage applied (existing convention).
7. A message carrying a legacy `<weapon>:selected` receipt still blocks re-application.
7a. (Doc) Several controlled tokens that reference the same actor (linked tokens; keyed by `actor.uuid`, plus a case with three UNLINKED tokens of one base actor that must each be damaged and receipted separately): the actor is damaged once per intended application and receipted once per actor id, not once per token, and a retry does not double-apply.
7b. (Doc) Partial application failure across three or more tokens, then a legacy receipt on the same message, then a retry: only the missing actors are damaged.
8. The existing static test stays green and is superseded for behavior by the tests above.

## 5. Invariants preserved (to be demonstrated by the ratchet run)

- `combat-invariant-goldens.json` and the protected-file interface inventory: expected unaffected because no calculation or exported signature changes. This must be confirmed by running the checker; I have not run it.
- No new `register*Middleware`, no new reassignment onto a protected class.
- Duplicate damage protection is preserved for every case where damage actually landed.

## 6. Governance steps required (all owner-controlled)

1. Doc assigns the amendment id and approves implementation separately.
2. Implementation PR contains the new `chat-interaction-bridge.js` and the manifest exception `{ path, sha256 of the exact new content, approvalRef, approvedBy }`, with `previousApprovalRef: P5C-RATCHET-AMEND-01`.
3. The PR is labelled `phase-5c-ratchet-baseline-update` by Doc, reviewed by the code owner, and passes the ratchet, feat-contract and rolling suites plus `check-architecture-boundaries`.
4. Not merged automatically.

## 7. Risks and open points

- Calling `applyPacketToActor` per selected token changes the order of notifications (each token reports separately, as it does today inside `applyPacketToSelected`).
- A message flag write by a user who does not own the message may be refused for players; this stays best-effort. Live check: does a player's `setFlag` on another user's chat message succeed? (Group B live item 1.) If it fails for players, a GM's click still records correctly.
- **Resolved 2026-12-28:** `recordDamageApplication` in `scripts/engine/combat/full-attack-message-state.js` has no production caller on main (only tests and a comment in `meta-resource-feat-resolver.js`). It is out of scope for this amendment. `DamageSystem.applyPacketToSelected` has exactly one production caller, the bridge at line 414, so replacing that call does not leave an orphaned consumer; the method itself stays (Option 1 does not edit `damage-system.js`).
- The bridge file SHA-256 on main is still `76b83633...` (the AMEND-01 exception), so the exception chain is intact. `damage-system.js` has no exception; Option 1 keeps it that way.
- Whether `applied === 0` (fully absorbed damage) should count as applied: by the definition above it does (the write completed). Flagged only so the reviewer sees it.

## 8. Not decided here

Nothing in this draft is a rules decision. It does not address FC-003 (who may apply damage to an unowned actor), WP-41 (GM-intent route) or WP-26 (action recording).
