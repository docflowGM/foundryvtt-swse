# Wave 20 / Agent 18 - FC-029 Force power application integrity

Status: INVESTIGATION and design proposal. No production file changed. Evidence labels: S = source inspection, E = executed offline repro (`agent18-fc029-repro.mjs`, same folder). Nothing here is FOUNDRY_TESTED.
Base: main 39fc9f50. Finding status on main: **OPEN** (reconciliation ledger: "unchanged since audit; same spend-then-apply order").

## 1. Exact code path (S)

1. Sheet -> `ForceExecutor.executeForcePower` (`scripts/engine/force/force-executor.js:214`), which wraps `_executeForcePowerBase` in registered middleware. `phase6-force-damage` (`phase6-force-direct-damage.js:167`) is the only damage middleware (Force Lightning, Force Slam).
2. Base, in this order (force-executor.js):
   - ~L283-330: RollCore rolls Use the Force. If the player chose "use Force Point", `ForcePointSpendCoordinator` calls `ActorEngine.spendForcePoints` BEFORE the roll (coordinator L128-130). Receipt is not finalized by the executor (see section 5).
   - L378: `ActorEngine.updateEmbeddedDocuments(actor,'Item',[{system.discarded:true}])` - the power is marked spent. Caster's own item, so this write succeeds for the player.
   - L385: `TemptationOfTheDarkSide.consumeAfterUse` (power is deleted on use).
   - L388-433: only now are effects applied (`ForcePowerMaintenance.begin` / `ForcePowerEffectsEngine.applyPowerEffect`, whose `ActorEngine.createActiveEffects(recipient...)` at force-power-effects-engine.js:97 targets `options.recipient`, possibly another actor). Its catch (L112-115) swallows the error and returns `[]`.
3. Back in the middleware (phase6:187-189) `resolveForceLightning` / `resolveForceSlam` call `DamageSystem.applyPacketToActor(target, packet)` (phase6:134, :159) -> `target.applyDamage` -> `ActorEngine.applyDamage`. A non-owner client's `actor.update` is refused by Foundry (no relay exists; FC-003/WP-41). `DamageSystem.applyPacketToActor` (`scripts/combat/damage-system.js:97-101`, PROTECTED) catches it, shows "Failed to apply damage." and returns `null`.
4. Nothing checks that `null`. `resolveForceLightning` returns `{success:true, ..., application:null}`; the middleware returns `{...result, outcome:'damage', damageOutcome}`. Slam does the same per target and also writes Prone via `applyProne` -> `ActorEngine.createActiveEffects(target)` (refused the same way, uncaught -> reaches the middleware catch, which flips `success:false` after the power was already discarded).

Executed repro (E): refused target, Force Lightning check 25 -> `{"success":true,"application":null,"uiErrors":["Failed to apply damage."]}`. So the chat/outcome layer reports success while nothing landed.

Resources consumed before the effect: (a) the power (`discarded:true`), (b) the Force Point for the bonus die when chosen (committed receipt in the caster's ledger), (c) any action debit done by callers. All three are caster-owned writes, so they succeed while the target write fails; that asymmetry is the defect.

## 2. Boundary with Agent 17 / FC-001 (S)

The FC-001 draft amendment (DRAFT-amendment-FC-001-damage-receipt.md) fixes only the chat Apply Damage receipt in `chat-interaction-bridge.js`; it states it "does not make the player's apply succeed". The Force path never touches that handler (it calls `DamageSystem` directly), so FC-001's fix neither refunds a power nor delivers to an unowned target. The two share one primitive: "applied" = `applyPacketToActor` result non-null and `success !== false`. Recommend FC-029 reuse exactly that definition, not a second one.

## 3. Protected-boundary map

Not protected (changeable by an unprotected PR): `force-executor.js`, `phase6-force-direct-damage.js`, `force-power-effects-engine.js`, `contracted-force-point.js`, `force-point-settlement.js` (manifest grep: 0 hits each).
Protected: `scripts/combat/damage-system.js` (needed only if its null-on-failure contract should change; it need not), all of `governance/actor-engine/**` (ledger rollback/finalize exist already and need no change).

## 4. Proposed ONE canonical outcome: "deliverability before spend; verified delivery or declared manual hand-off; never a silent loss"

Uses existing authorities only; no relay, no WP-41 dependency.

A. Preflight, before RollCore/FP spend/`discarded` (in the phase6 middleware, before `previous(...)`, and equivalently in the executor for target-bearing effects): classify each foreign target as DELIVERABLE when `target.isOwner`/`canUserModify(game.user,'update')` is true for the acting user (GM always), else NOT_DELIVERABLE. No gameplay rule involved.

B. DELIVERABLE: current flow, plus verification. Treat `application` null / `success:false` / thrown prone write as FAILED delivery, not success (shared "applied" definition with FC-001). On FAILED delivery after spend (target ownership changed, unexpected throw) reconcile with the existing transactional pattern already used by `runContractedForcePoint` (contracted-force-point.js: spend -> effect -> finalize, or exact `rollbackForcePointSpend` and action rollback): `rollbackForcePointSpend` on the committed bonus-die receipt and `discarded:false` on the caster's own item, and report "not applied, resources returned". Per-target for Slam: roll back only if no target received anything; partial delivery is reported per target and settled as used (see Q2).

C. NOT_DELIVERABLE: do not attempt the write. Resolve through the existing MANUAL_RESOLUTION outcome (`manualDamageOutcome`, phase6:99): the check is rolled and the power is used as the table would use it, the card states formula, damage type and target, and says plainly that damage was NOT applied and the GM applies it (hybrid-tabletop policy; "no false automation"). Alternatively (Q1 option 2) block before any spend with an explicit message. Either way the target is never written from a non-owner client.

Why one outcome: spend and effect are reconciled by the same rule in every case: a resource stays consumed only when the effect landed or was explicitly handed to manual resolution; otherwise it is returned through the ledger/receipt authorities. The relay (WP-41) later turns case C into delivered-by-GM without changing this contract.

## 5. Unverified points (must be confirmed before implementing)

- Whether RollCore's bonus-die receipt is still `committed` and reachable from the executor after the roll (coordinator returns `spendReceipt`; executor does not read it, S). If finalized elsewhere, rollback of the die is unavailable and Q2 option applies.
- Live: does `actor.isOwner`/`canUserModify` match Foundry's real refusal for players on unlinked token actors (FOUNDRY_TESTED needed; live test plan row 29).
- Unlinked-token target identity (same uuid caveat as FC-001 draft item 0).

## 6. Test plan (failing-first, executes production handlers)

1. Refused target: `executeForcePower` via middleware with a non-owned stub target: today power discarded, success true (assert the defect, expected to fail after the fix).
2. After fix, NOT_DELIVERABLE: no `discarded` write, no FP spend (or a manual outcome with explicit `applied:false`), zero target writes.
3. DELIVERABLE failure after spend: ledger rolled back, `discarded:false`, outcome `applied:false`.
4. Slam with mixed owned/unowned targets: per-target result; no double damage on retry.
5. Regression: owned/GM target path unchanged; `phase6-force-direct-damage.test.mjs` stays green.

## 7. Decision questions for Doc

Q1 (needed for any implementation). For a player using a damaging Force power on a target they cannot modify (no relay yet): (1) roll and use the power, and hand damage to the GM as a declared manual outcome (power stays spent); or (2) block the use before any spend with a clear message until WP-41 exists; or (3) retain the current behavior. Engineering recommendation: 1, matches the hybrid manual-resolution policy; this is an owner choice because it fixes what a failed delivery costs a player.
Q2. When delivery fails AFTER the roll (rare, DELIVERABLE case), may the engine refund the power and the Force Point (exact ledger rollback), or must a used power stay spent? This is operational, not a printed rule, but it decides who bears a technical failure.
Q3. May FC-029 land as its own unprotected PR (executor + phase6 middleware only), ahead of FC-001's protected amendment, using the shared "applied" definition?

## 8. Proposed register entry (for the integrator; the register file was not edited here)

Domain: engine transaction (not a published rule). Feature: Force power use against a non-owned target. Source: none (engineering). Confirmed: power and FP are consumed before the target write. Unresolved: Q1/Q2 above. Impact: FRC-use J-34 stays BROKEN_TRANSACTION. Status DEFERRED pending owner decision; authority: project owner.
