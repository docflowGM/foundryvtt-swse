# Core 26 — Gate 13: printed feature identity triage

**Scope:** Resolve the five unmatched source talent labels from the prior Core 26 ledger against the pinned Core talent compendium. This is an identity and metadata audit, **not** certification of owned Items or executable V2 actors.

**Pinned commit:** `aee4ed9d8f36b4bac50b32bc1e876a86a66df44a`  
**Pinned `packs/talents.db` blob:** `02df9d0d169076136229f1478ecd0ae673471052`

## Findings

| NPC | Printed reference | Current identity disposition |
|---|---|---|
| Padmé Amidala | Wanted Alive | **Undefined published talent reference.** Repository's prior `tools/census-talent-source-discovery.mjs` explicitly classifies it `PRINTED_REFERENCE_WITHOUT_RULE_DEFINITION`. Preserve printed claim, do not fabricate rules. |
| Yoda | Multiattack Proficiency (lightsabers x2) | Existing Core talent `317400e9ea2b66c7`, repeated twice. |
| Emperor Palpatine | Multiattack Proficiency (lightsabers x2) | Same Core talent, repeated twice. |
| Boba Fett | Multiattack Proficiency (rifles) | Existing Core talent `5ec84c7e500601e4`, not the separate Legacy Era record. |
| Crime Lord | Minion | **Likely** shorthand for published `Attract Minion` (`2b31cb2ea7ad64b9`). The printed Core Mastermind talent is Attract Minion; verify the NPC statblock's intended relationship before treating this as certified. |

## New metadata defect candidate

The pinned Core **Multiattack Proficiency (rifles)** Item has `system.abilityMeta.mechanicsMode = "choice_required"` and `requiresSelectedChoice = true`, despite its published fixed rifle scope and repeatable -2 multiattack-penalty effect. Its sister lightsaber Item has `mechanicsMode = "repeatable_multiattack_penalty_reduction"`, `repeatable = true`, `rankValue = 2`, and `weaponGroups = ["lightsabers"]`. This is an **inconsistent metadata contract**, not yet a proven runtime bug. Audit all scoped Multiattack records and their V2 consumers before mutation.

The pinned **Attract Minion** Item describes the minion level as `heroic level - 2`, while the Core TXT's Mastermind definition states **three-quarters of character level, rounded down**. This confirms a canonical data mismatch and reinforces the prior guarded patch plan. Do not silently fix one pack copy while leaving dependent minion creation rules contradictory.

## Acceptance changes

1. Reduce the unresolved **identity lookup** queue from five names to one undefined published rule, plus one shorthand confirmation. The three Multiattack occurrences map to two existing Core talent identities (one repeated twice for two NPCs).
2. Preserve both instances of lightsaber Multiattack Proficiency for Yoda and Palpatine, without creating distinct canonical definitions for each rank.
3. Treat Boba's rifle talent as scoped to rifles, not as a blank user-selectable weapon choice.
4. Preserve `Wanted Alive` as an explicit unresolved printed feature, not a fake V2 Item.
5. Do not mark any of the 26 NPCs ownership-certified from identity mapping alone.

## Next engineering gate

Integrate Gate 06 choice/grant material with Gate 09 inventory and test canonical owned Item hydration; resolve repeat counts and feat scope storage. Then compare offline calculated BAB, defenses, skills and attack options to independently determined RAW. Live Foundry runtime testing remains deferred.

**No GitHub, compendium, or Actor mutations performed.**
