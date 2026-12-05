# ECG-003 species-bonus consumer audit (evidence only; no behavior change)

Owner ruling 2026-12-05: add `species` as a typed modifier category through the general architectural workstream. Before integration, audit
every species-bonus consumer for double application or wrong stacking. Produced by the Phase 5C feat workstream from static reads of
`scripts/` and `packs/` and from offline probes on the real engines (`tests/feat-m1c-passive-defense-family.test.mjs`, plus the probe
commands summarized below). Nothing here adjudicates the stacking rule. That belongs to the general workstream, following the owner's
statement that same-descriptor bonuses normally do not stack, with dodge and qualifying circumstance bonuses as exceptions.

## Consumers that apply species bonuses today

| # | Consumer | What it reads | How it combines | Typed? |
|---|---|---|---|---|
| 1 | `DefenseCalculator._collectSpeciesDefenseBonus` (defense-calculator.js) | One of three sources, in order: actor fields (`defenses.<d>.speciesBonus` / `species` / `misc.auto.species`, `speciesTraitBonuses`, `speciesCombatBonuses`); or species-item trait rules `defenseModifier`; or a prose fallback | Summed into the separate `speciesBonus` term of each defense. The first non-zero source wins and the later sources are skipped | No. A rule's `bonusType: species` is ignored |
| 2 | `ModifierEngine._getSpeciesModifiers` (ModifierEngine.js) | Species `skillBonuses` | Emitted as `ModifierType.UNTYPED` with `source: species`, so they stack with everything | No (source only) |
| 3 | ModifierEngine passive pool, via PassiveAdapter (PASSIVE/MODIFIER feats) | Thick Skin's `defense.fortitude` modifier, shipped `untyped` | Aggregated by type, so as untyped it stacks | No (`species` is not a ModifierType) |
| 4 | DefenseCalculator PASSIVE/STATE reader (`_sumPassiveStateDefenseModifiers`) | Scion of Dorin's `defense.fortitude` modifier (`type: "species"`, predicates `defense.fortitude`, `hazard.natural`) | **Raw sum, with no stacking by type at all.** Gated by `isModifierAllowedInContext` and the state predicates | No (type ignored by this reader) |

## Data carrying a species descriptor
- `packs/species.db`: 161 records. Trait `defenseModifier` rules: Reflex 14, Will 4, Fortitude 3 (Feeorin +2, Kaminoan +2, Nikto +2, each
  `bonusType: species`). 46 species records mention "species bonus" in text.
- `packs/feats.db`: Thick Skin (+2 Fortitude, `untyped`, Trandoshan prerequisite) and Scion of Dorin (+5 Fortitude vs natural hazards,
  `type: "species"`).
- Records mentioning "species bonus" in other packs (not reviewed in this batch): beasts 1, npc 1, special-abilities 2.

## Verified behavior (offline)
- **Thick Skin:** Fortitude +2, unconditional, once. The Trandoshan species (its prerequisite) has no species Fortitude bonus, so no overlap
  arises in legal play today.
- **Scion of Dorin (owner-confirmed rule: +5 only against natural hazards):**
  - Static sheet (empty context): Fortitude unchanged.
  - Context `{naturalHazard: true}` alone: unchanged (the `defense.fortitude` predicate needs `defenseType: 'fortitude'`).
  - Context `{naturalHazard: true, defenseType: 'fortitude'}`: +5.
  - **Not a permanent +5.**
  - Whether live hazard resolutions actually pass `defenseType: 'fortitude'` together with a hazard token is a runtime question
    (FOUNDRY_TEST_REQUIRED).

## Integration risks for the general workstream (no decision taken here)
1. **Three species channels that never compare to each other.** Consumer 1 (species traits), consumer 3 (feat, ModifierEngine) and
   consumer 4 (feat, state reader) are added independently. Adding a `species` ModifierType changes only consumer 3, unless consumers 1 and
   4 are routed through the same typed aggregation. Example: a Nikto (+2 species Fortitude via consumer 1) holding a species-bonus feat
   via consumer 3 would still get both.
2. **The state reader ignores type.** Any typed stacking rule for `species` has no effect on PASSIVE/STATE records unless that reader
   applies it.
3. **Skill species bonuses are emitted untyped (consumer 2).** If species skill bonuses are meant to be `species`-typed, that is the same
   decision.
4. **Scion of Dorin ships the non-vocabulary `type: "species"`.** Once the type exists it becomes valid. Layer B rejects it until then.
5. **First-non-zero-wins in consumer 1.** Actor-field species bonuses suppress item trait rules (and vice versa) by precedence, not by
   stacking. That deliberately prevents double counting between the two copies of the same trait and must be preserved.
