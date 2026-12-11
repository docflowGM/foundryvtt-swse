# Engine Extension Workstream: Four Narrow Proposals (EXT-7 to EXT-10) (DRAFT, docs only)

- **Status:** PROPOSALS ONLY. No engine, pack or manifest change. Each needs the owner's architectural approval, and every protected one its own Phase 5C
  amendment, before any code. No runtime wrapping or monkey-patching of any engine method is proposed anywhere in this document.
- **Authority:** owner direction of 2026-12-11 ("Next-Wave Direction"): add narrowly scoped proposals for (1) a sanctioned Second Wind post-success rider
  hook, (2) Force Point and weapon-context propagation in attack rolls, (3) the authoritative bonus-HP pool (ECG-033), (4) persistent Condition Track step
  representation. Branch `claude/project-thread-0fys08` (PR #1202). Companion to `engine-contract-extension-proposal.md` (EXT-1..6) and
  `engine-extension-implementation-plans.md`.
- **Evidence method:** code and pack reading in this repository plus the project TXT sourcebooks. Counts marked *candidate* come from text search of shipped
  records and must be confirmed against certified identities before implementation. Offline only; nothing is FOUNDRY_TESTED.
- **Rules boundary:** these proposals add capability only. Rules questions stay in `swse-rules-decisions-pending.md` and none is answered here.

## Summary

| ID | Proposal | Verdict | Protected files touched | Rules dependency | Risk |
|----|----------|---------|-------------------------|------------------|------|
| EXT-7 | Post-success Second Wind rider interface | Genuine; a precedent already exists inside the engine | Yes (`damage-condition-orchestration.js`) | None for the interface | Med |
| EXT-8 | Force Point state and weapon context on attack results | Genuine | Yes (`scripts/combat/rolls/**`) | None for the interface | Med-High |
| EXT-9 | Single bonus-HP pool (ECG-033) | Genuine, and it also fixes a latent write defect | Yes (damage resolution + orchestration) | AUD-RQ-FEA-016 for Fortifying Recovery timing only | Med |
| EXT-10 | Persistent Condition Track representation | Genuine; the current model cannot express the printed rule | Yes (orchestration, threshold engine) | AUD-RQ-TAL-001, AUD-RQ-FEA-015 stay open | High |

Suggested order: EXT-7, then EXT-8 (both unblock held feat work), EXT-9, EXT-10. All four touch protected files, so each is a separate governance PR with its
own amendment id and its own exception entries; none should be combined, to keep the manifest exceptions from conflicting.

---

## EXT-7 Sanctioned post-success Second Wind rider interface

### Problem
Forceful Recovery and Champion's Pride cannot be integrated without editing `ActorEngine.applySecondWind` or wrapping it from outside; the owner has ruled
the wrapper unacceptable. They need code that runs only after a Second Wind has been authoritatively resolved and committed.

### Blocked identities (certified) and shape of each effect
- Forceful Recovery (feat `627b92fefdc552d2`, Galaxy of Intrigue p.27): "Whenever you catch a Second Wind, choose one expended Force Power and return that
  power to your Force Power Suite." Needs a player choice among expended powers. **Partially served today:** the engine sets a `forcefulRecoveryPending` flag
  (`regainForcePowerOnUse`), the sheet shows it, and `MetaResourceFeatResolver.recoverForcefulRecoveryPower` performs the return when the player picks. The
  gap is that the return is not part of a governed, structured, transactional rider outcome, and the held F01 implementation tried to do it by wrapping.
- Champion's Pride (talent Champion, Unknown Regions p.23; one of three once-per-encounter actions): "When you use your second wind, you move +1 step on the
  condition track and remove one fear effect or mind-affecting effect in addition to the normal benefit of second wind." Needs a usage limit (once per
  encounter), a condition-track step, and a player choice of an effect to remove.
- Candidates that look like riders but are **not** all post-success (classify first): Aggressive Surge (Rebellion Era CG p.26; once per encounter, a Charge as
  a free action when a Second Wind is caught: an action grant plus a usage limit); Stay in the Fight (Rebel Recruiter, Rebellion Era CG p.41: lets a target
  catch a Second Wind as a reaction: an action-cost change, not a rider). Force Recovery (Core p.101; extra 1d6 per Force Point) and Hard Target (reaction
  instead of swift) change the *healing amount* or the *action cost*, which are **pre-commit** modifiers, already the job of the existing declarative reader.
  These must not be forced through the new interface.

### What exists (do not duplicate)
`applySecondWindImpl` already reads declarative rules through `MetaResourceFeatResolver.getSecondWindRules` (`extraHealing`, `conditionRecoverySteps`,
`grantMoveActionOnUse`, `regainForcePowerOnUse`, `delayedHealing`, ...). Those are **pre-commit and in-commit** inputs and stay as they are. What is missing is a
place for effects that need the *result* of a successful, committed use.

### Smallest extension
1. After the successful `engine.updateActor(actor, improvements)` (and after the use is recorded), `applySecondWindImpl` calls one function,
   `runSecondWindRiders(engine, actor, outcome)`, with a **frozen** outcome `{ healed, newHP, usesRemaining, conditionImproved, combatId, options }`.
2. Riders are **registered executors** (a small registry module in the feat-side tree, loaded with the feat modules), keyed by the rider's declared type from
   the item's `resourceRules.secondWind` (`type: 'RIDER'`, `riderId`, `oncePer`, `choice`). The engine knows only the registry interface, never a feat.
3. Each executor returns a **structured outcome**: `{ riderId, status: 'applied'|'declined'|'pending-choice'|'refused'|'failed', detail, receipt }`. The engine
   appends the list as `result.riders`. A rider that needs a choice returns `pending-choice` with the options; the sheet/UI resumes it through a second call
   on the same registry (no re-running Second Wind), which is how Forceful Recovery's existing pending flag becomes a governed outcome.
4. **Failure semantics:** Second Wind is already committed, so it is **never rolled back by a rider**. A rider's own writes go through `ActorEngine` and are
   atomic per rider (all or nothing, using the existing receipt/settle pattern from the Force Point rescue). A failed rider reports `failed` and leaves a
   retryable pending state; it cannot cause Second Wind to run twice.
5. **Usage limits** use the existing `EncounterUseTracker` keyed `secondwind-rider:<riderId>`; checked read-only before offering, marked only on `applied`.
6. **No bypass:** riders cannot change eligibility, uses, the half-HP requirement or the encounter cap; those are decided before the commit, exactly as today.
   Normal Second Wind restrictions remain in force unless a published ability overrides them (owner direction).

### Protected files and ratchet
`scripts/governance/actor-engine/damage-condition-orchestration.js` (glob `scripts/governance/actor-engine/**`): one added call and import. The registry and
executors live outside protected globs. Needs a Phase 5C amendment (next unused `P5C-RATCHET-AMEND-` number), an exception entry with exact sha256, and the
label applied only by the owner. A new middleware registration or static reassignment is **not** used.

### Tests (failure-first)
Rider runs after success and not after a blocked or failed Second Wind; frozen outcome cannot be mutated by a rider; rider throws: Second Wind result unchanged,
`result.riders` shows `failed`; once-per-encounter rider not offered twice and not consumed by a `declined`; choice flow resumes without a second Second Wind
use; two riders on one use do not interfere; Second Wind uses and encounter flag unchanged by any rider; existing declarative rules byte-identical; Layer C
goldens unchanged.

### Held work
The held F01 implementation (Forceful Recovery, Champion's Pride) is reference material only and is not integrated in its current form.

---

## EXT-8 Force Point state and weapon context on attack results

### Problem
Two facts are lost between the attack roll and the code that acts on it afterward (rerolls, reaction buttons, damage):
1. **Force Point state.** The attack flow rolls the Force Point die (`beginForcePointUse`, `fpBonus`) and spends it at commitment, but the posted attack
   message flags carry only `attackRoll`, `weaponId` and `attackRerollOptions`. Nothing records "this attack used a Force Point" or its die result.
2. **Weapon context.** Reroll and follow-up code resolves the weapon with `actor.items.get(button.dataset.weaponId)`. That returns null for any weapon not
   owned by the actor: vehicle-mounted weapons, natural or virtual weapons, borrowed weapons.

### Blocked identities
- Instinctive Attack (feat, Unknown Regions p.27; ECG-032): the reroll must be offered only when the attack used a Force Point, must not spend a second one,
  keeps the better result, and applies the same Force Point die once. Also gated on proficiency with the weapon used and not a droid.
- Weapon-context dependents (candidates, to confirm): Gunnery Specialist (`70962165bed8e5ed`, Clone Wars CG p.31; the #1201 F15 fix recognised vehicle-
  mounted weapons for the reroll but only for the proficiency side), any reroll or follow-up rule gated on "the weapon used" for non-owned weapons.

### What exists
`beginForcePointUse` returns a transaction (`createForcePointTransaction`: commit, announce) and `fpBonus` is already placed on the roll context and the result
object. `getAttackRerollRules(actor, weapon, {naturalD20})` and `resolveFullAttackRerollButton` consume weapon and roll data. The data is produced; it is not
persisted or propagated.

### Smallest extension
1. Persist on the attack message flags a small, versioned descriptor: `forcePoint: { used, bonus, committed }` and
   `weaponContext: { weaponId, weaponUuid, ownerActorUuid, kind: 'owned'|'vehicle'|'natural'|'virtual' }`. Written where `attackRerollOptions` is written
   today (`enhanced-rolls.js`), from values already computed. No new roll, no new spend.
2. Carry the same descriptor on the reroll button dataset and resolve the weapon through one shared resolver (`resolveAttackWeapon(actor, descriptor)`), which
   uses `fromUuid`-style lookup for non-owned kinds and falls back to `actor.items.get` for `owned`. Fail closed (no reroll offered) when the weapon cannot be
   resolved.
3. Reroll rules may declare `requires: ['attackUsedForcePoint']`; `getAttackRerollRules` reads the persisted state, not the live actor, so a Force Point
   spent later cannot retroactively qualify an attack.
4. The reroll consumes no extra Force Point when the rule is declared `reusesForcePoint`; the existing better-of result logic applies the persisted die once.

### Protected files and ratchet
`scripts/combat/rolls/**` is protected (glob `scripts/combat/**`); the descriptor write is a change to `enhanced-rolls.js`. The consumer side
(`meta-resource-feat-resolver.js`) is feat-side and not protected. Needs its own Phase 5C amendment and exception entries; failure-first spec belongs in
`tests/contract-gap-specs/` with the usual guard.

### Tests (failure-first)
Attack with a Force Point shows `forcePoint.used` and the die; without, `used: false`; Instinctive Attack offered only when used; no second spend; better result
kept and the die applied once; weapon not owned by the actor (vehicle weapon) still resolves; unresolvable weapon offers nothing; a Force Point spent after the
attack does not qualify it; the persisted flags do not change existing message rendering; Layer C goldens unchanged.

### Rules note
Instinctive Attack's printed words ("reroll the attack and take the better result. Apply the results of the die from the Force Point to the better result") are
implemented literally by this interface; no interpretation is added. Whether the droid exclusion is printed as a prerequisite ("living character (not a droid)")
is already recorded in ECG-032.

---

## EXT-9 Single authoritative bonus-HP pool (ECG-033)

### Problem (verified in the ECG-033 trace and re-read here)
Two carriers exist: `system.hp.temp` (absorbs damage, written by Vital Encouragement, Consular's Vitality and Power of Hatred, non-stacking by max) and
`system.hp.bonus` (a **maximum-HP ledger input**, not a pool). `DamageResolutionEngine` also reads a `bonusHitPoints` modifier domain with no producer, and
`damage-condition-orchestration` then writes `system.hp.bonus = resolution.bonusHpAfter` unconditionally, where `bonusHpAfter` initializes to 0. A character
whose `hp.bonus` feeds the max-HP ledger therefore has it zeroed by damage (latent defect, probe-verified in the ECG-033 record). Nothing clears bonus HP at
encounter end. Four feats have no grant executor.

### Blocked identities
Pitiless Warrior, Fortifying Recovery (timing: AUD-RQ-FEA-016), Vehicular Surge, Wroshyr Rage (summary-only text); existing talent grants already use `hp.temp`
without expiry. The printed rule: damage removes bonus HP first, leftovers expire at the end of the encounter, bonus HP do not stack.

### Smallest extension (the ECG-033 proposal, made concrete)
1. **`system.hp.temp` is the only bonus-HP pool.** `system.hp.bonus` stays solely the max-HP ledger input.
2. **One grant helper on `ActorEngine`:** `grantBonusHitPoints(actor, { amount, sourceId, sourceName, encounterId })`. Non-stacking by `Math.max`, records the
   source and the encounter id in a flag, writes only through `updateActor`. Existing talent actions are re-pointed to it (feat/talent-side change, separate commit).
3. **Expiry:** `handleCombatEnd` (the existing `deleteCombat` hook) clears pools whose recorded `encounterId` matches the deleted combat. A pool granted outside
   combat has no expiry from this hook and is cleared by the GM or the granting feature (declared context under the hybrid policy).
4. **Defect fixes in the same amendment (they are the same files and the same change):** remove the `bonusHitPoints` modifier-domain branch from
   `DamageResolutionEngine`, and remove the unconditional `system.hp.bonus` write from the orchestration.
5. **Pitiless Warrior's trigger** ("on reducing a target to 0 HP") needs either a declared "I reduced a target to 0 HP" input or a notification from the damage
   path. The existing `swse.damageApplied` hook is a notification for the damaged actor; a source-side notification would be an additive field on that payload
   (`sourceActor`, `reducedToZero`). Proposed as optional and separable; Pitiless Warrior can use a declared input until it lands.

### Protected files and ratchet
`damage-resolution-engine.js` and `damage-condition-orchestration.js` (both protected), `actor-engine.js` (protected via the glob). One amendment, exception
entries for each changed file, Layer C goldens expected unchanged (the removed branch always yielded 0; verify with the golden run, and if any golden shifts,
treat it as an owner-reviewed source-backed correction, not a silent update).

### Tests (failure-first)
Bonus HP absorbs before HP and after shield rating and damage reduction; non-stacking (max); damage no longer rewrites `hp.bonus`; max-HP ledger unchanged by
damage (the probe case); expiry at the end of the granting encounter; a grant outside combat persists; two sources keep the larger; sheet display unchanged;
existing three talents still work through the helper.

---

## EXT-10 Persistent Condition Track representation

### Problem
Printed rule (Core, "Persistent Conditions"): persistent conditions are **individual**, each with its own removal requirement; with several, **all** must be
satisfied before the character can move up the track by recovery or rest; they do not stop other means of moving up the track (for example a successful
Constitution check to regain consciousness); while persistent, the recover action is unavailable and natural healing does not occur.
The V2 model is one boolean `system.conditionTrack.persistent` (set by `ConditionEngine.setPersistent`, read by `recoverConditionStepImpl`, the recover
button logic, effects, Rage) plus a numeric `persistentSteps` that serves a **different** purpose (the `persistentDTPenalty` houserule cap in the threshold
engine). Neither can say how many persistent conditions are active, where each came from, or what removes each.

### Blocked identities and questions
- Indomitable (talent `b8aaf500d3069938`, Core p.52): "does not remove any persistent conditions" (AUD-RQ-TAL-001 asks what that means for the +5 steps; **that
  rules question stays open**; this proposal only makes it expressible).
- Shake It Off (Core p.88, AUD-RQ-FEA-015) and every recover-action rule that must refuse while persistent.
- Poison and disease sources (the printed examples of persistent conditions: Core pp.148-149; Wookiee rage -1 persistent step; exhaustion/sleep checks
  that "move -1 persistent step along the condition track") and Poison Resistance work queued in #1201 (AUD-RQ-FEA-019 concerns CT movement, which interacts).
- Resist Enervation, Dark Preservation, Soft Reset (CT lifecycle items in the K.2 handoff): they need to know which steps are persistent.

### What exists
`persistent` (boolean) and `persistentSteps` (count, houserule), mutated only through `ActorEngine` (`setConditionPersistentImpl`,
`incrementPersistentConditionStepsImpl`). Both are protected paths.

### Smallest extension
1. Add a **ledger** `system.conditionTrack.persistentConditions: [{ id, sourceId, sourceName, steps, removal: {kind, text}, createdAt }]`. `removal.kind` is a
   closed set the owner approves (`rest8h`, `treatment`, `duration`, `manual`); `text` is the printed requirement for display.
2. `persistent` becomes **derived** (`ledger.length > 0`), kept as a stored mirror for backward compatibility during the migration window, written only by the
   ledger mutators. `persistentSteps` is **untouched** (houserule meaning preserved) and documented as a distinct concept.
3. Mutators on `ActorEngine`: `addPersistentCondition`, `removePersistentCondition(id)`, both through `updateActor`, idempotent per `id`. Recover and rest logic
   reads the ledger: allowed only when it is empty (matches "must satisfy the requirements for removing all of these persistent conditions").
4. **Migration:** an existing `persistent: true` with an empty ledger is read as one `legacy` entry, so no actor changes meaning; no data rewrite is required
   to ship, and a later migration can convert on first write.
5. Effects that move the track by "other means" (Indomitable, Second Wind's step, Constitution checks) are not blocked by the ledger, exactly as printed. Whether
   Indomitable's +5 steps are partly refused is **not** decided here.

### Protected files and ratchet
`damage-condition-orchestration.js`, `ConditionEngine.js`, `ConditionTrackRules.js` (all protected), `threshold-engine.js` (protected, only a read-site change if the
houserule must consult the ledger; it should not). One amendment; this is the highest-risk of the four because five read-sites use the boolean
(`ConditionEngine`, `recoverConditionStepImpl`, `damage-resolution-engine`, `rage-engine`, the GM recovery service) and the sheet. Treat the read-sites as a
checklist in the amendment.

### Tests (failure-first)
No ledger entries: recover works as today; one entry blocks recover and natural healing; two entries need both removed; removal of one leaves `persistent` true;
legacy `persistent: true` behaves as one entry; `persistentSteps` and the houserule cap unchanged; Second Wind or Indomitable step movement not blocked by the
ledger (printed "other means"); idempotent add; Rage end adds its printed persistent step through the ledger; sheet and GM recovery service show the ledger.

---

## Cross-cutting requirements
- Each proposal lands as its own governance PR with a failure-first spec in `tests/contract-gap-specs/`, moved into the rolling suite when the change lands.
- Run the rolling suite, the architecture ratchet and the protected-contract check; Layer C goldens unchanged unless an owner-approved correction says otherwise.
- Generated artifacts only through their generators; no hand edits.
- Feat-side consumers (rider executors, Instinctive Attack, bonus-HP feats, Indomitable) are separate commits in the rolling PR, **after** the engine PR is
  approved and integrated. The swarm does not edit these engines.
- Status vocabulary: OFFLINE_VERIFIED / LIVE_TEST_PENDING. Live Foundry testing stays deferred.

## Owner decisions requested
1. Approve, amend or reject each of EXT-7..EXT-10 as a design.
2. EXT-7: confirm that pre-commit modifiers (Force Recovery, Hard Target) stay on the existing declarative reader and only post-success effects use the new interface.
3. EXT-9: confirm `system.hp.temp` as the single bonus-HP pool, including the removal of the two dead or harmful code paths.
4. EXT-10: approve the closed set of `removal.kind` values, or ask for the rules text first.
5. Authorize the amendment ids; sequence the four so manifest exception entries do not collide with EXT-3 and EXT-5.
