# Feat validator amendment proposal 01 — for owner review (2026-12-10)

**Status:** PROPOSAL ONLY. Nothing here is applied. The protected feat-contract validator, `executable-feat-declarations.json` (append-only) and
`protected-combat-contracts.json` are unchanged. Approval of a section authorizes only that section, and approving a contract type does **not**
mark any feat complete by itself: each feat is certified afterwards by its own appended declaration, test and convergence-review entry.

Evidence sources: `docs/audits/phase-5c-engine-contract-gaps.md` (ECG entries cited per row), the named offline tests, and
`data/audits/phase-5c-ratchet/feat-convergence-review.json`. No live Foundry validation has been done for any row.

## Section A — Validator-only additions (consumer and tests already exist)

If approved, the stated feats can be certified with no runtime change. "Completes feat?" says whether approval plus its declaration would finish the
feat's complete applicable rule, based on the current convergence review.

| # | New contract type (carrier / rule type) | Feats | Real consumer | Test evidence | Completes feat? |
|---|---|---|---|---|---|
| A1 | `skill.forcePointDie` (`rules` / `SKILL_FORCE_POINT_DIE_UPGRADE`; fields `skillKeys`, `dieUpgradeSteps`, `requiresContext`) — ECG-027 | Sharp Senses, Master Tracker, Nature Specialist, Imperceptible Liar | `SkillFeatResolver.getForcePointDieUpgrade` → RollCore → `ForcePointsService.upgradeDieSize` | `tests/skill-force-point-die-upgrade.test.mjs` | Yes, if no other effect is open on each feat (to be confirmed per feat when declared) |
| A2 | `defense.betterAbility` (`defenseAbilityRules` / `USE_BETTER_ABILITY`; fields `defense`, `abilities`) — ECG-028 | Force of Personality, Predictive Defense, Resilient Strength | `DefenseCalculator` via `collectDefenseAbilityRule` | `tests/defense-best-ability-feats.test.mjs` | Yes, same condition |
| A3 | `proficiency.armor` — carrier `abilityMeta.grants` (`category: PROFICIENCY`, `proficiencyType: armor`, `proficiencies: [category]`) read by `UnlockAdapter` into `_unlockGrants.proficiencies.armor`, then `collectActorArmorProficiencies` (**corrected 2026-12-10: the earlier `proficiencyGrants` / `ARMOR_PROFICIENCY` wording was stale; `proficiencyGrants` is a legacy duplicate carrier to retire**) — ECG-029 | Armor Proficiency (Light), (Medium), (Heavy) | `UnlockAdapter`, `collectActorArmorProficiencies`, `resolveArmorUsageEffects`, `DefenseCalculator` | `tests/armor-proficiency-feats.test.mjs` (today proves the feat-NAME path only; `grants`-path parity and duplicate-carrier removal are unproven, so A3 is PREPARATION ONLY — see feat-validator-amendment-01-preparation.md) | Only after both effects (`grants`, `proficiencyGrants` migration) resolve |
| A4 | `skill.aidAnotherBonus` (declared `aidedByAlly` input; +2, or +4 for these four feats) — ECG-011 skill part | Technical Experts, Slicer Team, Tireless Squad, Wilderness Specialists (Aid Another +4 skill bonus only) | `SkillFeatResolver.buildAidAnotherBonuses` | `tests/skill-team-aid-another.test.mjs` | **Not alone.** Their only open effect is `teamworkRules` (ECG-011), but three things must hold first: the contract type, a player-facing `aidedByAlly` input on the roll prompt (interface need, not built), and the multiple-aider stacking ruling AUD-RQ-SKL-004. These four feats have **no** movement clauses |
| A5 | `skill.take10Exception` (Take 10 permission exception) | Quick Skill (Take 10 when rushed) | `SkillEnforcementEngine` permission gate | Quick Skill test from the skill-use batch | Partly: its once-per-encounter and half-time Take 20 clauses are table-resolved and need their five-standards record |
| A6 | *Moved to Section A-gov below: a governance mechanism, not a mechanical contract type* | | | | |

## Section A-gov — Append-only supersession mechanism (separate governance review)

| Item | Detail |
|---|---|
| Mechanism | A forward amendment lets a later entry supersede certified scope text without erasing it, as `P5C-RATCHET-AMEND-02` did for other data |
| Feats affected | Flawless Pilot, Forest Stalker, Hunter's Instincts, Perfect Intuition, Perfect Swimmer |
| Real consumer / tests | `SkillFeatResolver.getRerollOutcomeUpgradeSource`, `SpeciesRerollHandler.offerReroll`; `tests/species-reroll-outcome-upgrade.test.mjs` |
| Why separate | It changes how append-only certification history is amended, which is an audit-trail decision independent of any mechanical contract type |
| Completes feats? | Yes for these five once the stale "not upgraded yet" scope text is superseded and the history is preserved |

## Section B — Data or registration correction required before certification

These feats work today but would be certified against an inert or stale declaration. Correct the data first, with parity tests; only then add
the contract type.

| Feat(s) | Gap | Required correction |
|---|---|---|
| Quick Draw (ECG-030) | The pack `actionRules` DRAW_OR_HOLSTER_AS_SWIFT is inert; the live rule is an `ACTION_SPEED_MUTATION` written by the registered `createItem` hook | Declare the real rule in the pack, prove parity, then retire the hook; then add `action.speedMutation` |
| Double Attack, Triple Attack (ECG-031) | Stale `combatActionCardNotes` text (says sequencing is not automated); the canonical prerequisite line omits "proficient with the chosen weapon" (`PREREQUISITE_LINE_ERROR`) | Correct the card text; reconcile the prerequisite from the canonical record; then add `attack.multiAttackPackage` |

## Section C — Protected runtime integration (separate approval and regression testing; approval would NOT complete these)

| Feat(s) | Gap | Protected file or contract |
|---|---|---|
| Instinctive Attack (ECG-032) | Reroll is a separate Force Point spend with no Force Point die; no proficiency or droid gate | `scripts/combat/rolls/enhanced-rolls.js` |
| Dodge, Mobility, Moving Target, Resolute Stance, Slippery Maneuver, Unwavering Resolve, Wary Defender; Conditioning's Fortitude clause; Instinctive Defense (ECG-025 A–D) | Contextual and timed defense bonuses have no production context supplier, so they never reach live totals | Defense authority (`derived-calculator.js` passes no context); timed-effect expiry |
| Medical Team | The +4 hit points has no executor (no Treat Injury healing authority) | New executor through `ActorEngine` / the healing authority; owner approval of the resolution |
| Extra Second Wind (ECG-006) | Ruling already on file, implementation blocked | `SecondWindRules` |

## Section D — Rules decisions still deferred (`DEFERRED_RULES_REVIEW`; no interpretation recommended)

1. AUD-RQ-FEA-015 — Shake It Off: whether the Recover action's persistent-condition prohibition and consecutive-round spending apply.
2. AUD-RQ-SKL-004 — whether several Aid Another bonuses stack.
3. AUD-RQ-SKL-005 — the printed Stealth movement-penalty value (Covert Operatives); the source text is illegible offline.
4. Designation of four team-feat movement clauses (Ascension Specialists, Aquatic Specialists, Unhindered Approach, Nimble Team) as MANUAL_RESOLUTION
   (proposal in ECG gaps file; no movement engine is proposed).

## Not in this proposal

Talent implementation (not started, per owner direction). Channel Rage: its Will Defense bonus was already connected in commits `04715a757` and
`d34590908`; it stays PARTIAL for the reasons in its convergence-review entry and is not part of this amendment.

## What approval would change

- Approving Section A (A1–A3, A6 and the Take 10/Aid Another types) is the batch with the largest potential count change. Candidate feats: A1 4, A2 3,
  A3 3, A-gov 5, and A4/A5 only after their conditions above are met. Actual completions are recalculated from evidence after each declaration is appended, not assumed.
- Section B is data work that follows the owner's go-ahead on the data change; Section C and D change no count until separately approved.

## Approval matrix

| Protected change | Affected feats | Expected completion impact | Regression requirements |
|---|---|---|---|
| A1 `skill.forcePointDie` type | Sharp Senses, Master Tracker, Nature Specialist, Imperceptible Liar | Up to 4, per-feat check of other open effects | protected-contract check, feat-contract validator, `skill-force-point-die-upgrade` test, rolling suite |
| A2 `defense.betterAbility` type | Force of Personality, Predictive Defense, Resilient Strength | Up to 3 | same, plus `defense-best-ability-feats` test |
| A3 `proficiency.armor` type | Armor Proficiency (Light/Medium/Heavy) | Up to 3 | same, plus `armor-proficiency-feats` test |
| A4 Aid Another type (+ input, AUD-RQ-SKL-004) | Technical Experts, Slicer Team, Tireless Squad, Wilderness Specialists | 0 until the input exists and the stacking ruling is made | `skill-team-aid-another` test, ruling record |
| A5 Take 10 exception type | Quick Skill | 0 until its table-resolved clauses are certified | Skill enforcement tests |
| A-gov supersession mechanism | Five keep-better reroll feats | Up to 5 | audit-trail check that original entries are preserved; `species-reroll-outcome-upgrade` test |
| B (data, no protected change) | Quick Draw, Double Attack, Triple Attack | 0 until their contract types (action speed, multi-attack) are approved | parity tests, `build-canonical-feats --check` |
| C (held) | Instinctive Attack, conditional-defense family, Medical Team, Extra Second Wind | none until separately approved | per-change failure-first tests plus full rolling suite |
| D (deferred) | rulings and movement-clause designation | none | owner ruling recorded in the register |
