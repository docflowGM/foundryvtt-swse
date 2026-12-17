# SWSE NPC sourcebook population ranking and Legacy Era tranche 01

**Date:** 2026-12-08  
**Reference repository:** `docflowGM/foundryvtt-swse`, `main` at `560490975e8e71635d80c7b4492155d57f97bf89`  
**Sourcebook census:** immutable audit checkpoint `7a148f214fdcfcd1472bb24af3aa803534253f77`, two non-droid source catalogs inside `SWSE_NPC_Mechanical_Phase_3_Tranche_04_20261207_source_data.tar.gz`  
**Scope:** non-droid NPCs only. **154 droids excluded; live Foundry certification deferred by user.** No GitHub writes or Foundry Actor edits.

## Sourcebook population (descending)

| Rank | Book | NPCs | Heroic | Nonheroic |
|---:|---|---:|---:|---:|
| 1 | Threats of the Galaxy | 99 | 89 | 10 |
| 2 | Legacy Era Campaign Guide | 76 | 67 | 9 |
| 3 | Knights of the Old Republic Campaign Guide | 70 | 62 | 8 |
| 4 | Clone Wars Campaign Guide | 58 | 53 | 5 |
| 5 | Scum and Villainy | 52 | 50 | 2 |
| 6 | Force Unleashed Campaign Guide | 50 | 32 | 18 |
| 7 | Rebellion Era Campaign Guide | 39 | 33 | 6 |
| 8 | Jedi Academy Training Manual | 37 | 36 | 1 |
| 9 | Star Wars Roleplaying Game: Saga Edition Core Rulebook | 26 | 19 | 7 |
| 10 | Galaxy of Intrigue | 26 | 20 | 6 |
| 11 | The Unknown Regions | 15 | 13 | 2 |
| 12 | Galaxy at War | 11 | 8 | 3 |
| | **Total** | **559** | **482** | **77** |

This ranks the known Phase 0/1 source census, not a claim that every printed NPC in existence was discovered. Books without source entries in the census are not in the table. The archive reports all 559 selected-field checks previously completed, not full mechanical certification.

## Work order

1. *Threats of the Galaxy*: 99/99 known source records and raw statblock captures were completed in the preceding package, with 48 requiring additional complete PDF mechanics review and three Swoop Gang Member feature identity references blocked.
2. *Legacy Era Campaign Guide*: **first 10/76** source statblocks printed pp.128-133 have PDF-heading, printed numeric field and feat/talent clause reviews in this package. 66 NPCs remain to process at the same tier.
3. *Knights of the Old Republic*: 70 NPCs, next by population; continue through the descending list.

## Legacy Era tranche 01 outcomes

| Measure | Value |
|---|---:|
| Printed statblocks inspected | **10** |
| Printed feat + talent clauses | **95** |
| Source-owned expanded feature references | **121** |
| Canonical UUIDs linked | **119** |
| Canonical UUID identity blocks | **2** |
| Core Rulebook feature references | **118** |
| Legacy Era feature references | **1** (Zero Range) |
| V2 choice certification / Actor materialization | **0** |

### Reviewed NPCs

| # | NPC | Printed page | CL | Grant refs | Blocked |
|---:|---|---:|---:|---:|---:|
| 1 | Galactic Alliance Core Fleet Elite Commando | 128 | 10 | 19 | 0 |
| 2 | Galactic Alliance Core Fleet Covert Agent | 128 | 5 | 12 | 2 |
| 3 | Galactic Alliance Army Officer | 129 | 11 | 18 | 0 |
| 4 | Galactic Alliance Army Trooper | 130 | 2 | 7 | 0 |
| 5 | Galactic Alliance Navy Captain | 130 | 10 | 17 | 0 |
| 6 | Alliance Navy Junior Officer | 131 | 6 | 13 | 0 |
| 7 | Galactic Alliance Navy Crew | 132 | 2 | 6 | 0 |
| 8 | Galactic Alliance Navy Gunner | 132 | 5 | 11 | 0 |
| 9 | Galactic Alliance Pilot | 132 | 5 | 12 | 0 |
| 10 | Mon Calamari Resistance Member | 133 | 2 | 6 | 0 |

### Two missing talent identities

The printed **Galactic Alliance Core Fleet Covert Agent** statblock on p.128 explicitly names **Disinformation** and **Shocking Revelation** under Talents and Special Actions. Neither has an exact matching document in the current 1,187-document talent compendium. This audit therefore records those talents as **source claims with null canonical UUIDs**.

*Shocking Revelation* is already recognized by `data/audits/talent-phase-3e-discovery-census.json` as `PRINTED_REFERENCE_WITHOUT_RULE_DEFINITION`. No replacement mechanic is invented. The printed page is not itself sufficient to certify a functional rule implementation. Further source adjudication or explicit design decision is required.

### Other evidence and guardrails

- The Navy Gunner retains distinct blaster-pistol, heavy-weapon and Deadeye damage variants; no placeholder damage equation or unprinted weapon is synthesized.
- The Army Officer's `share talent` and Navy Captain's `share talent` special qualities do not become extra owned talent copies.
- Scoped feats (Skill Focus, Skill Training, Weapon Focus, Weapon Proficiency) and scoped Soldier talents (Devastating/Penetrating Attack) retain one unique source-grant key per printed selection; all remain subject to the V2 choice resolver.
- The Army Trooper's printed `Weapon Focus (blaster rifles)` is retained verbatim, with actual choice legality pending V2 choice-registry validation.
- The Mon Calamari's printed species quality `Breathe Underwater` stays separate from the character's granted feat/talent ownership to avoid doubling species mechanics.
- OCR misreads such as `Martial Arts |` and sourcebook superscript markers are kept in raw text, with the printed-PDF feat identities recorded correctly in structured fields.
- The current import engine's flat statblock mode must not double-apply baked-in attack, defense, HP or skill bonuses from newly owned items.
- None of the 119 linked UUIDs is an owned/functional Actor item. Full prerequisite, repeatability and runtime tests remain separate stages.

## Validation and delivery

The separate `test_legacy_tranche01.py` suite performs **25 static tests** covering source windows, PDF checksum, CL and numerical fields, source ID uniqueness, scope expansion, UUID formatting, identity blockers, and no false runtime/Actor claims. A test pass does not establish full Foundry integration.

Files are local only. The sourcebook page PNGs were used for visual verification but deliberately excluded from the portable ZIP; the user already has the reference PDF.