# Phase 5C amendment proposal 02 — damage-die rerolls and conditional defenses (for owner review, 2026-12-11)

**Status:** PROPOSAL ONLY. Nothing here is applied; no protected file, manifest, golden or governance file is changed by this document. It prepares the
two protected-contract initiatives the owner approved in principle on 2026-12-11 (damage-die rerolls; ECG-025 parts A–D), kept as separately testable
changes that enter through the Phase 5C governance path (exceptions with `approvalRef`/`approvedBy`, failure-first tests, golden-update records if a
frozen invariant changes, owner review, `phase-5c-ratchet-baseline-update` label applied only by the owner). Feat and talent integration changes stay in
ordinary PRs. ECG-014 parts B–E are **not** part of this proposal (their contracts need separate designs and owner review).

Rules authority for the shared capabilities is the certified canonical text (owner addendum 2026-12-11); the feats and talents named below are the
consumers each change must serve once, not per-feature handlers.

## Part 1 — Damage-die reroll executor

**Printed consumers (certified text):** Assured Attack (Rebellion Era CG p.28): when you deal damage and roll multiple damage dice, reroll the lowest
damage die and keep the second result, even if worse. Sport Hunter's "reroll results of 1" already runs as a Foundry dice modifier built into the formula
(`rerollWeaponDiceResults`, combat-roll-math.js:1245) and must stay unchanged; talent consumers are identified later from the F08 rows.

**Why a new capability:** the existing path rerolls by *value* inside the formula. "Reroll the lowest die, keep the second" is a *post-roll selection*
over the individual dice, which a formula modifier cannot express.

**Design (one executor, declaration-driven, no per-feat handler):**
1. Declaration vocabulary (already on the feat record): `damageRerolls[]` `{ type: 'DAMAGE_DIE_REROLL', trigger, target: 'lowestDie', outcome: 'keepSecond' }`. `outcome`
   values reuse the existing reroll vocabulary (`keepSecond`, `keepBetter`). Assured Attack's data was corrected to `keepSecond` in PR #1198.
2. Executor `rerollDamageDice(roll, { declarations, eligibleTerms, trigger })`: operates on the individual Die results of the *weapon* dice terms only
   (never talent/Force Point/rider dice unless the declaration scopes them), selects the qualifying die by the declared `target`, rerolls that one die through
   `RollEngine` (RollCore), and replaces its result. The original dice and results are preserved on the roll (`swseDamageDiceOriginal`) and shown on the card.
   Applies at most once per roll (idempotence marker on the roll). Typed damage modifiers and totals are recomputed from the rerolled dice by the existing
   composition; nothing is re-added.
3. Trigger `successfulAttack` is a **declared/verified context input** (the workflow context already carries the attack outcome); no canvas is required.
4. Single call site in `rollDamage` immediately after `RollEngine.safeRoll(formula)`.

**Exact file scope (protected):** `scripts/combat/rolls/damage.js` (one call), a new executor module under `scripts/engine/combat/` (new protected path
files need manifest entries), `scripts/engine/combat/combat-roll-math.js` only if the dice-term identification helper must be exported. Governance: manifest
exceptions for the changed/added files; no new middleware registration and no static reassignment onto the protected classes.

**Failure-first tests:** (a) Assured Attack with `3d6` rolling 1,4,6 keeps 4,6 plus the reroll even when the reroll is lower; (b) a single-die weapon is not
rerolled ("multiple damage dice"); (c) a miss/no `successfulAttack` does nothing; (d) applied once per roll (re-entry and chat re-render do not reroll);
(e) Sport Hunter's value reroll is unchanged; (f) critical multiplier, extra dice and typed modifiers resolve exactly as before apart from the rerolled die;
(g) card shows original and replacement. Golden impact: none expected (the executor is inert without a declaration); the 34 preserved invariants must pass
unchanged.

**Feats/talents served after approval:** Assured Attack. Any other damage-die reroll declarations are added through the same vocabulary.

## Part 2 — ECG-025 shared conditional defense mechanism (parts A–D)

**Printed consumers (certified text, per the gap register):** Wary Defender and Resolute Stance (timed bonus after Fighting Defensively), Moving Target (+1 dodge
after moving 3+ squares), Unwavering Resolve (+5 insight to Will against Deception/Persuasion), Dodge and Mobility (+1 dodge against a designated opponent; +5 dodge
against movement-provoked attacks of opportunity; lost with the Dexterity bonus), Slippery Maneuver (Dodge against two opponents), Bothan Will and Warrior Heritage
(contextual defense, part D). Talents with conditional defense riders are classified from the F09 rows and attach through the same mechanism.

**Design (one typed mechanism; no per-feat defense calculation):**
1. **Timed defensive modifiers (part A):** a defender-side timed modifier carried by the existing effect lifecycle (EffectIntent/ActiveEffect-backed, expiry
   "until the start of your next turn"), read by `DefenseCalculator`/`ModifierEngine` with the correct type (dodge, competence, morale, insight) so typed stacking
   and the flat-footed/Dexterity-denial rules apply. Triggers (Fight Defensively taken, distance moved, no attacks made) are **declared** by the player/GM; the
   engine creates and expires the modifier.
2. **Check-specific bonuses (part B):** a conditional defense bonus keyed by the incoming check kind, read at every automated comparison (including
   `SithLordTemptationService`), with the same declaration for table-compared checks.
3. **Designated-opponent and provoked-attack dodge (part C):** a defender-side record of the designated opponent (pattern: Familiar Foe's observer record in
   `class-target-observation.js`) and a declared "provoked by movement" attack flag; the attack-time defense (`resolveTargetContext`/`getTargetDefense`)
   evaluates the defender's conditional passive Reflex modifiers through `PassiveState` with that context. The Dodge/Mobility pack modifiers are retyped from
   `untyped` to `dodge` (the typing defect recorded in the gap register) in the same change.
4. **Contextual suppliers (part D):** the production context supplier for Bothan Will and Warrior Heritage uses the same declared-context input.
5. No token, canvas geometry or combat-tracker requirement: every situational fact has a declarable input with a recorded source (verified, player-declared,
   GM-confirmed).

**Exact file scope (protected):** `scripts/combat/rolls/attacks.js`, `scripts/engine/abilities/passive/passive-state.js`,
`scripts/engine/effects/modifiers/ModifierEngine.js`, `scripts/actors/derived/defense-calculator.js`, `scripts/engine/combat/defense-avoidance-runtime-patches.js`
(the caller side of the existing riders), plus the protected `SithLordTemptationService` comparison. Unprotected: feat/talent declarations and the declare-context UI.
Order inside the initiative: A, then B, then C (largest, the only part that touches the hit-determination path), then D.

**Failure-first tests:** timed bonus appears in the final Reflex/Fortitude/Will comparison once and expires; typed stacking (two dodge bonuses stack, competence does
not stack with competence); flat-footed/Dexterity denial strips only dodge; Dodge applies only against the designated opponent; Mobility only against movement-provoked
attacks of opportunity; Unwavering Resolve applies only to Deception/Persuasion; no double application when a declared context and a verified one coexist; static sheet
Reflex unchanged. Golden impact: Reflex/hit-determination invariants may change only where the printed rule differs; any such change needs a `goldenUpdates` record
with source and failure-first test. The 34 invariants must otherwise pass unchanged.

## Not in this proposal
- ECG-014 parts B–E (timed relational effects, forced movement, chained actions, damage-outcome changes): separate contract designs for owner review.
- ECG-033 bonus hit points and AUD-RQ-FEA-016 (timing): separate owner decision.
- Any rules ruling. Where the certified text is silent (for example persistent-condition semantics, AUD-RQ-TAL-001) nothing here decides it.

## What approval would change
Approval of Part 1 and Part 2 authorizes the protected-file work named above through the governance path, in separate PRs, part by part. It does not certify any feat or
talent by itself; each is certified afterwards by its own declaration, tests and review entry.
