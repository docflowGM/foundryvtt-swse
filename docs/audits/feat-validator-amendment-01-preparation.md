# Amendment 01 (A1–A3) — preparation package

**Status: PREPARED ONLY. Nothing here is applied.** `tools/phase-5c-ratchet/feat-contract-validator.mjs` and the append-only
`executable-feat-declarations.json` are protected; the owner has approved *planning and preparation* of A1–A3, not edits to
those files. Prepared registry entries live in `data/audits/phase-5c-ratchet/amendment-01-prepared-entries.json` (read by nothing).

## A1 — `skill.forcePointDie` (4 feats)
Feats: Sharp Senses, Master Tracker, Nature Specialist, Imperceptible Liar.
- **Consumer (verified):** `SkillFeatResolver.getForcePointDieUpgrade` (`scripts/engine/skills/skill-feat-resolver.js`), called from
  `scripts/rolls/skills.js`. Reads `abilityMeta.rules[]` where `compactKey(rule.type) === 'skillforcepointdieupgrade'`, then
  `_ruleMatchesSkill` and `_ruleContextGatesMatch`; value = max `dieUpgradeSteps`.
- **Validator hunk (proposed):** add to `skillContracts`
  `'skill.forcePointDie': { carrier: 'rules', ruleType: 'SKILL_FORCE_POINT_DIE_UPGRADE', fields: ['type','dieUpgradeSteps', ...fieldsOf(skillSrc,['_ruleMatchesSkill']), 'requiresContext'] }`
  mirroring the existing `skill.teamBonus` entry (same carrier, derived field set). Fields come from the reader source, not hand-listed.
- **Failure-first test:** a registry entry for each feat must fail `--check` before the contract exists ("unknown contract") and pass after.
- **Existing evidence:** `tests/skill-force-point-die-upgrade.test.mjs`.
- **Impact:** up to +4 complete (each has a single effect).

## A2 — better-of-two-abilities defense (3 feats)
Feats: Force of Personality, Predictive Defense, Resilient Strength.
- **Consumer (verified):** `collectDefenseAbilityRule` → `resolveDefenseAbility` in `scripts/actors/derived/defense-calculator.js`.
  Reads `abilityMeta.defenseAbilityRules[]` with `type === 'USE_BETTER_ABILITY'`, `defense`, `abilities[]`.
- **Validator hunk (proposed):** a new contract family `defense.betterAbility` (carrier `defenseAbilityRules`, ruleType
  `USE_BETTER_ABILITY`, fields `type`, `defense`, `abilities`), derived from `collectDefenseAbilityRule`'s `rule.*` reads.
- **Existing evidence:** `tests/defense-best-ability-feats.test.mjs`.
- **Impact:** up to +3 (subject to no other open effect per feat).

## A3 — armor proficiency (3 feats) — correction to the proposal
Feats: Armor Proficiency (Light / Medium / Heavy).
- **Consumer (verified, supersedes earlier wording):** the canonical `abilityMeta.grants` entry (`category: PROFICIENCY`,
  `proficiencyType: armor`, `proficiencies: [category]`) is read by `UnlockAdapter` into `_unlockGrants.proficiencies.armor`, then by
  `collectActorArmorProficiencies`. `abilityMeta.proficiencyGrants` is a legacy duplicate normalised only when `grants` is absent.
- **Validator hunk (proposed):** `proficiency.armor` with carrier `grants`, selector `{proficiencies:[cat], proficiencyType:'armor'}`.
- **Data/registration work required with it:** retire the duplicate `proficiencyGrants` carrier (review marks it DATA_MIGRATION_REQUIRED)
  and reconcile `collectActorArmorProficiencies`'s redundant feat-name haystack path.
- **Impact:** +3 only when BOTH the `grants` effect (ECG-029) and the `proficiencyGrants` migration are resolved.

## Compatibility
Existing 96 registry entries are unaffected (new contract keys only; no existing key or field set changes). Derived field sets stay
derived from reader source, so a reader change that drops a field fails the validator exactly as for existing contracts.

## Failure-first tests
Written at approval time into the rolling runner path (not committed now, to avoid a red suite): for each prepared entry assert
(1) `checkRegistry` reports "unknown contract" before the amendment, (2) passes after, (3) a declaration with an unread field fails.

## Not changed by this package
No runtime code, no protected file, no completion count.
