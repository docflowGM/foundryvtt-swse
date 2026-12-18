# SWSE NPC — V2 Feat/Talent Source-Ownership Contract

Date: 2026-12-08  
Scope: already source-verified *Threats of the Galaxy* full-statblock NPCs  
Status: **ADOPTED FOR LOCAL SOURCE EVIDENCE ONLY**; not Foundry import certification.

## Authority and representation

1. **Printed source statblock** is the authoritative statement that the character has the listed feat/talent, including its repetitions, chosen scope, and numeric annotations. No attempt is made to re-derive a canonical feat or talent's rules from NPC source text.
2. **V2 feat/talent compendiums** are the authoritative item identities and mechanics. The source grant ledger records a canonical Foundry v13 UUID, e.g. `Compendium.foundryvtt-swse.feats.Item.<id>` or `Compendium.foundryvtt-swse.talents.Item.<id>`, for every unambiguous match.
3. **Source-owned is not Foundry-owned.** `ownershipIntent: SOURCEBOOK_GRANTS_TO_NPC` records what the NPC should own; `actorOwnershipMaterialized: false` means no embedded Actor Item has yet been created. Never pass a UUID list to a game runtime and assert that abilities/effects are functioning without materialization tests.
4. **Choices are separate from the item UUID.** Weapon Proficiency's multiple printed groups become separate intended references to the same generic feat UUID, each with its own `printedSelection`. Skill Focus, Skill Training, Weapon Focus, Double/Triple Attack and scope-bearing talents likewise retain their printed choice. These are *candidate* choices, not validated `system.selectedChoice` values.
5. **Composite printed clauses** can point to multiple grants, linked by their common `printedClauseIndex`. `Armor Proficiency (light, medium)` resolves to two **different** feat pack IDs; weapon proficiencies can have multiple scopes of the same base feat ID.
6. **Multiplicity is not a rule effect.** `Force Training (3)` retains `intendedCopies: 3`, but no powers are granted by this source ledger. For numeric talent annotations such as `Demolitionist (2)`, `Attract Minion (2)` and `Lightsaber Defense (2)`, and damage ranks such as `Sneak Attack +2d6`, the exact printed modifier remains on `printedRank` pending selection-count adjudication. Do not generate extra items from those numbers without V2 repeatability verification.
7. **Duplicate-name identities fail closed.** Both `Notorious` pack records are retained as `candidateCanonicalItems`; the source grant remains `canonicalItem: null` until printed talent-tree authority identifies which one is intended. A name-only fallback must not create ownership.
8. **Source aliases are not publication rewrites.** `Point Blank Shot` and `Force Sensitive` in the book are retained while linking to the unique pack name (`Point-Blank Shot`, `Force Sensitivity`). Engineer's `Tech Specialist (SG 21)` preserves its printed SG citation and the pack's differing Web Enhancement provenance as an open issue.
9. The **previous source records are not discarded**. All earlier printed feats/talents, attacks, powers, equipment, special actions, historical OCR evidence and source IDs remain in the rolling evidence and original tranche files.

## Local data contract

- Complete ledger: `SWSE_NPC_Threats_V2_Feat_Talent_Source_Grant_Ledger_20261208.json`, one NPC per source identity, one or more grant references per printed clause.
- Rolling evidence: `SWSE_NPC_Threats_Mechanical_Evidence_Rolling.json` has new `canonicalUuids` and `v2SourceFeatTalentGrantReferences` fields on the 44 reviewed NPCs. The original `mechanicalClaims[].raw` is unchanged.
- The Heroic and Nonheroic catalogs carry *pointers* via `v2SourceFeatTalentGrantReferences` so a future importer can look up the authoritative ledger. They do not store Actor embedded Item data.
- Review queue: new source-reference fields track whether an NPC has an assigned UUID link, a blocked identity, and a pending runtime stage. Existing `runtimeItemResolutionVerified` remains `false`.
- Immutable snapshots of the thirteen audited baseline JSON files are in `checkpoint_baseline_20261208/` to support portable diff-based QA.

## On future V2 import

1. Load the ledger by `sourceStatblockId`; assert printed authority and unique keys.
2. Resolve the canonical pack document by its UUID. If `canonicalItem` is null, **stop that grant**, keep the NPC source record, and log the candidate set for review.
3. For unambiguous matches, ask the current V2 feat/talent choice authority to validate `printedSelection` against the pack record's current choice schema and class/tree constraints. A printed scope does not bypass the actual choice contract.
4. Clone/materialize the canonical document through the V2 Actor ownership authority with its source UUID preserved. Do not create name-only placeholder feats/talents.
5. Apply any confirmed *quantity* and repeatability under the V2 registry, not by simply multiplying the effect. Preserve printed attack alternatives and bonuses as reference evidence independent of automatic feature effects.
6. Verify the item appears on the Actor, is recognized as owned by prerequisites and combat, and has its printed scope/quantity; then separately certify functional effects in running Foundry.

## Explicit exclusions

No runtime mutation, no sourcebook rule changes, no GitHub branch writes, no equipment/attack/Force powers UUID grants, no V2 class recomputation, no premature runtime certification, no change to the excluded 154 droids or other sourcebooks.