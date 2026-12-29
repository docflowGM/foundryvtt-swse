# P5C-RATCHET-AMEND-31: droid size in the chat bridge never produces invented damage (FC-028 / FC-144, droid draft B)

Owner approval: Doc, 2026-12-29 ("DROID DRAFT B — APPROVED TO IMPLEMENT ... build it after PR #1333, using a separate amendment and manifest exception. Preserve fixed published damage and source-backed GM size overrides."). Code-owner review, the `phase-5c-ratchet-baseline-update` label and the merge approval are separate and stay with Doc. Not folded into AMEND-26 to 29. Evidence: source inspection and executed offline tests. No FOUNDRY_TESTED claim.

## 1. Scope
One protected file: `scripts/ui/chat/chat-interaction-bridge.js`. Exception chain: AMEND-01 -> AMEND-26 (sha `516d6227…`) -> AMEND-31. This branch is stacked on PR #1333 (the AMEND-26 content); the manifest entry records `previousSha256` and `previousApprovalRef: P5C-RATCHET-AMEND-26`, so it can only merge after #1333.

## 2. Finding (verified, failing-first)
Droid parts used from chat (self-destruct, miniaturized self-destruct) are built as virtual weapons by `buildVirtualDroidPartWeapon(actor, itemId)`.
1. `actorSize` fell back to `'medium'` for an actor with no recorded size.
2. **Root cause found while proving this:** `hydrateDroidPart({id:'self-destruct-system'})` canonicalises the id with `slug()`, which strips the word "system", so the id becomes `self-destruct` and never matches the overlay entry `self-destruct-system` that holds the printed `damageBySize` table. The part therefore hydrated with no `weaponProfile`, the profile was `{}`, and the builder fell through to `profile.damage ?? '1d6'`. So **every** droid, sized or not, rolled an invented 1d6 for self-destruct from chat. (The sheet path is unaffected: it passes the profile itself.)
Executed on the pre-change bridge: 6 of 6 new cases fail (unresolved, blank, Medium, Large, Diminutive miniaturized, Fine all roll `1d6`).

## 3. Change (all in the one file)
- `actorSize` returns `firstKnownDroidSize(system.size, droidSystems.size, droidSize)`; no default.
- The profile falls back to the printed rule overlay (`getDroidPartRuleOverlay()[ruleId].weaponProfile`) when hydration produced none.
- For a size-scaled profile, damage comes only from `getSelfDestructDamage(size)`. If there is none (size unknown, or no printed value for that size, e.g. Fine standard), no weapon is built, the Size Unresolved notice is shown, and nothing is rolled.
- `handleApplyDamageButton`: a droid-part id that built no weapon returns before a damage packet is built, so nothing is applied.
- Fixed published damage (parts with a printed `damage`) is unchanged. AMEND-26 receipt behavior is untouched.

## 4. Tests (production handler, `tests/droid-size-amend-b-chat-bridge.test.mjs`)
Drives the real `.swse-roll-damage-btn` handler with `SWSERoll.rollDamage` captured: unresolved and blank size roll nothing and show the notice; Medium rolls 6d6; a GM-set Large rolls 8d6; miniaturized Diminutive rolls 4d6; Fine standard rolls nothing. Also `tests/fc001-damage-receipt.test.mjs` 17/17 unchanged.

## 5. Consumers affected
Chat damage-roll and damage-apply buttons for droid parts. No other module imports `actorSize` or `buildVirtualDroidPartWeapon` (module-local).

## 6. Governance
New exception entry (path, exact sha256, approvalRef AMEND-31, approvedBy, previousSha256, previousApprovalRef). Governance edits require the label `phase-5c-ratchet-baseline-update` (owner-applied) and code-owner review. Merge only after #1333.

## 7. Not changed
`droid-part-schema.js` was not touched: the overlay-only definitions (self-destruct and miniaturized) still do not appear in `getAllDroidPartDefinitions` because of the same `slug()` behavior. That is a separate unprotected finding (recorded below); this amendment works around it inside the bridge only.
