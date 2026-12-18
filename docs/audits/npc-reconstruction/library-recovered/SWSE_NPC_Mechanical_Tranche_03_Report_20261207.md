# SWSE NPC Mechanical Phase 3 - Tranche 03 (2026-12-07)

## Scope and source authority

This pass finishes the **full printed statblock-source transcription** for the eight NPCs recovered in the earlier *Threats of the Galaxy* index/census reconciliation. Those records already existed in the 559-record non-droid catalog with their identity, CL, class split and selected numerical fields visually checked, but their feat/talent/power/attack/equipment source arrays had been left empty pending a complete source review.

All eight printed statblocks were checked against the supplied original scanned PDF (`SAGA EDITION - Threats of the Galaxy.pdf`; SHA-256 `63e62aa5acca70469b22a957c4e72a0a099d57fa99f7023a915ed5f584d1d62f`). Source-page PNGs are retained in `source_review/threats_p*.png`. The TXT was used to accelerate lookup, **not** as sole authority. There are no invented feat IDs, no new mechanical rule definitions, and no imported Actors.

**Population unchanged:** 559 non-droid NPCs: 482 Heroic, 77 Nonheroic. *Threats of the Galaxy* has 99 known NPC source identities. All 154 droid NPCs remain excluded and owned by the separate droid workstream. Book-wide unindexed statblock exhaustiveness remains uncertified.

## Records reviewed

| NPC | Printed page | Heroic/Nonheroic source | Feat clauses | Talent clauses | Force-power clauses | Attack variants | Equipment clauses |
|---|---:|---|---:|---:|---:|---:|---:|
| Bureaucrat | 21 | Nonheroic 3 | 5 | 0 | 0 | 2 | 5 |
| The Reborn | 29 | Nonheroic 6 | 5 | 0 | 1 | 1 | 2 |
| Dark Jedi Master | 30 | Jedi 9 / Jedi Knight 5 / Jedi Master 3 | 11 | 10 | 9 | 2 | 3 |
| Jedi Duelist | 44 | Jedi 7 / Jedi Knight 6 | 9 | 7 | 7 | 4 | 2 |
| Mercenary Scout | 55 | Nonheroic 3 / Scout 2 | 5 | 1 | 0 | 3 | 9 |
| Sith Lord | 82 | Noble 7 / Sith Apprentice 8 / Sith Lord 4 | 8 | 10 | 10 | 3 | 2 |
| Spy | 96 | Scoundrel 2 / Scout 5 | 8 | 4 | 0 | 2 | 2 |
| Swoop Gang Leader | 98 | Scoundrel 7 | 7 | 3 | 0 | 4 | 3 |
| **Total** | | **8** | **58** | **35** | **27** | **21** | **28** |

The structured source file also records skills, printed attack options, special actions, qualities, languages, Force Techniques and Secrets where printed, the page column, numerical stats, and upper-statblock Force/Dark Side/initiative/senses notes. All printed multi-attack alternatives remain distinguishable. Absence of a printed talent line is recorded as `[]`, not as a missing data warning.

### Source-specific adjudications

- **Bureaucrat:** Nonheroic 3 with five printed feat clauses but no Talents line.
- **The Reborn:** Nonheroic 6 with Force Sensitivity, Force Training, and `battle strike (2)`; no talents printed. Do not silently assign Jedi levels.
- **Dark Jedi Master:** The adjacent `New Dark Side Talent: Drain Knowledge` sidebar is a *new talent definition*, not a talent owned by this NPC. His actual printed talent line contains ten entries.
- **Jedi Duelist:** The two-weapon-entry Double Attack alternative is preserved as a multi-strike printed variant, not collapsed into one attack.
- **Mercenary Scout:** Nonheroic 3 / Scout 2 remains a Heroic-category NPC. The sporting blaster rifle's targeting scope and combat jumpsuit armor remain named equipment instances requiring V2 resolution.
- **Sith Lord:** Published CL 18 with 19 class levels; both values remain printed-source facts, not a data normalization error. Triple Attack has three printed strikes; defensive Lightsaber Defense 34 is conditional.
- **Spy:** Distinct generic Spy source identity; do not merge with the adjacent printed Bothan Spy.
- **Swoop Gang Leader:** Modified Raptor speeder bike is a possession/vehicle reference, not an NPC whose own laser cannon should be inserted into the wielder's personal attack list.

## V2 feat and talent base-pack crosswalk

Read-only GitHub connector checks against `docflowGM/foundryvtt-swse` at `main` commit `25052d6c576504ba014575c14cb973bb789054cb` verified base-pack documents in `packs/feats.db` (blob SHA `2eafb7d58521b49dd9d9a2a5558e5fafc1bc7742`) and `packs/talents.db` (blob SHA `17e62815f67a42d0b7dca67bca9d75328a4a7f7f`).

| Source-claim identity crosswalk | Result |
|---|---:|
| Printed feat clauses | 58 |
| Printed talent clauses | 35 |
| Clauses matching a canonical base-pack document | 93 |
| Distinct base feat pack documents | 23 |
| Distinct base talent pack documents | 26 |
| V2 choice/instance grants certified | 0 |
| New Foundry Actor imports tested | 0 |

The printed `Point Blank Shot` is linked to the actual hyphenated base-pack name `Point-Blank Shot`; `Sneak Attack +2d6` matches the base talent `Sneak Attack` but its rank/effect must be bound separately. `Multiattack Proficiency (lightsabers)` matches the *exact weapon-category-specific* canonical talent pack document rather than an invented generic template. `Force Training (3/4)`, `Skill Training (skill)`, `Skill Focus (skill)`, `Double Attack (lightsabers)`, and weapon proficiency clauses still require the V2 instance-choice contract. **All NPC `canonicalUuid` fields remain null** until binding and runtime legality are verified.

Detailed per-claim pack evidence is preserved in `SWSE_NPC_Threats_Tranche_03_Pack_Identity_Crosswalk_20261207.json`.

## Mutation and independent validation

Source evidence was updated only in `SWSE_NPC_Threats_Mechanical_Evidence_Rolling.json` (the eight intended rows), plus the matching eight review-queue rows, the phase manifest, and rolling Markdown notes. The previous OCR-staged values are preserved under `previousStagedMechanicalEvidence` for all eight. The full source transcription is independently materialized in `SWSE_NPC_Threats_Full_Statblock_Source_Tranche_03_20261207.json`.

The read-only regression check compared this package against `SWSE_NPC_Mechanical_Phase_3_Tranche_02_20261205.zip`. **All 32 checks passed.** These verify no unrelated source rows changed, no other book's mechanical evidence changed, all 559 non-droid catalog identities are preserved, source/page and canonical IDs are traceable, no droid ledger change occurred, and no false runtime certification was issued. QA is saved in `SWSE_NPC_Mechanical_Tranche_03_Independent_QA_20261207.json`.

## Remaining work and recommended next tranche

1. Continue full printed source transcriptions of known *Threats* NPCs with still-OCR-staged mechanical claims, prioritizing pages 24-28 and 31-35 for column contamination, multi-attack rows, and Force abilities. Previous printed-field checking is not full mechanical certification.
2. Read the Foundry V2 feat/talent instance choice authority and verify repeatable feats, parameters, and talent rank semantics before creating owned Item instances.
3. Resolve weapon/armor/equipment refs to canonical item instances, and validate conditional attack modes, damage, resources and effects. Leave V2 execution certification blocked until tested.
4. Scan sourcebooks for unindexed/duplicate-name statblocks and adjudicate them separately; the two Black Sun Vigos remain a demonstrated census pitfall.
5. Keep KOTOR Republic Army Recon Commando's printed `Untrained 3` and the Clone Trooper Battalion nonordinary ground-unit import blocked. Do not infer Nonheroic levels or ordinary Actor behavior.

**Full mechanical certification is still open. No GitHub commits, pack writes, or Foundry Actor mutations occurred.** This is a durable local-source working checkpoint.