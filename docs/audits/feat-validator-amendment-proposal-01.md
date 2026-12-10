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
| A3 | `proficiency.armor` (`proficiencyGrants` / `ARMOR_PROFICIENCY`; field `armorCategory`) — ECG-029 | Armor Proficiency (Light), (Medium), (Heavy) | `collectActorArmorProficiencies`, `resolveArmorUsageEffects`, `DefenseCalculator` | `tests/armor-proficiency-feats.test.mjs` | Yes, same condition |
| A4 | `skill.aidAnotherBonus` (declared `aidedByAlly` input; +2, or +4 for four feats) — ECG-011 skill part | Technical Experts, Slicer Team, Tireless Squad, Wilderness Specialists (skill bonus only) | `SkillFeatResolver.buildAidAnotherBonuses` | `tests/skill-team-aid-another.test.mjs` | **Not alone.** The movement clauses (Section D, item 4) and, for some, other effects are still open |
| A5 | `skill.take10Exception` (Take 10 permission exception) | Quick Skill (Take 10 when rushed) | `SkillEnforcementEngine` permission gate | Quick Skill test from the skill-use batch | Partly: its once-per-encounter and half-time Take 20 clauses are table-resolved and need their five-standards record |
| A6 | Forward supersession of certified scope text (as `P5C-RATCHET-AMEND-02` did) | Flawless Pilot, Forest Stalker, Hunter's Instincts, Perfect Intuition, Perfect Swimmer | `SkillFeatResolver.getRerollOutcomeUpgradeSource`, `SpeciesRerollHandler.offerReroll` | `tests/species-reroll-outcome-upgrade.test.mjs` | Yes, once the stale "not upgraded yet" scope text is superseded without erasing it |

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
  A3 3, A6 5, plus the partial effects of A4/A5. Actual completions are recalculated from evidence after each declaration is appended, not assumed.
- Section B is data work that follows the owner's go-ahead on the data change; Section C and D change no count until separately approved.
