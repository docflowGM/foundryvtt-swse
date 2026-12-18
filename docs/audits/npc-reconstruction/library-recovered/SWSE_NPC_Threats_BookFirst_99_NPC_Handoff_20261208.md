# SWSE NPC — Threats of the Galaxy 99/99 Source Census and V2 UUID Identity Handoff

**Date:** December 8, 2026  
**Repository snapshot:** `docflowGM/foundryvtt-swse`, `main` `560490975e8e71635d80c7b4492155d57f97bf89`  
**Mode:** Local source-only, no GitHub mutation, no Foundry actor mutation. **Droids excluded.** Live Foundry certification intentionally deferred until the end of the NPC project.

## Result and strict status distinction

| Workstream | Result | Certification scope |
|---|---:|---|
| Known non-droid NPC roster identities for *Threats* | **99 / 99 (100%)** | Census complete for this **known 99-character cohort**; excludes droids, ships, and separate creature templates. |
| Previously deep-transcribed NPCs preserved | **51 / 51** | Existing grant record objects verified identical, no loss or changes. |
| Newly captured raw OCR statblocks | **48 / 48** | Complete retained searchable statblock capture plus PDF name, heading, and page-image review. **Not line-by-line PDF mechanical certification**. |
| Printed feat clauses, 99 records | **818** | Source clauses, including original OCR anomalies, preserved. |
| Printed talent clauses, 99 records | **470** | As above. |
| Expanded feat intended ownership refs | **1018** | Source intent; group-scoped feats separated. |
| Expanded talent intended ownership refs | **471** | Source intent; ranks/multiplicity preserved but not applied. |
| Canonical feat/talent UUIDs linked | **1486 / 1489 (99.80%)** | **Identity only**, not valid actor item creation or effects. |
| UUID identity references deliberately blocked | **3** | All three group scopes arise from **one** unadjudicated printed clause. |
| Newly captured records needing full PDF statblock field verification | **48** | **Not yet done**; prevent inaccurate full-mechanics-complete claim. |
| Actor Items materialized / runtime certified in this pass | **0 / 0** | Explicitly out of scope. |
| New static regression tests | **18 passed** | Local source consistency checks, not Foundry integration. |

**What '100%' means here:** 99/99 known non-droid character source identities and raw source captures accounted for. It does **not** mean 99/99 mechanically adjudicated, choice-validated, imported, or Foundry-certified.

## Book-first provenance audit

Book-first rule: **Core Rulebook first, then *Threats of the Galaxy***, preserve printed third-book citations and refuse arbitrary name-only matches. Compendium metadata was queried from live `main` on December 8, 2026, and the prior 51-record audit retained verbatim.

| Canonical compendium source | Linked refs across 99 |
|---|---:|
| *Saga Edition Core Rulebook* | **1472** |
| *Threats of the Galaxy* | **11** |
| Other publications, retained as exceptions | **3** |
| **Total linked** | **1486** |

**1483 / 1486 linked refs (99.80%)** belong to Core or the NPC's own sourcebook. The three external refs are Engineer and Technician **Tech Specialist** (printed `SG 21`, V2 pack source Web Enhancement) plus Mercenary Soldier **Combined Fire** (current pack provenance *Starships of the Galaxy*). These are evidence-controlled exceptions, not justification for a crossbook name sweep.

## Sourcebook-specific checks and exceptions

1. **Force Adept:** searchable TXT claims CL 3 / p11; rendered printed page 10 states **CL 8**. Original OCR retained in evidence; source-facing CL and printed page corrected.
2. **Varactyl Handler:** character found in creature chapter, rendered printed **p127**, not originally estimated p124. It belongs to the non-droid character cohort, not the droid corpus.
3. **Bossk:** `CL 12` occurs after attack lines in OCR. Recovered pre-CL defenses, hit points, weapon alternatives and base attack from the intact raw text. Full PDF field certification remains pending.
4. **Jango Fett:** `Notorious` linked to Core **Bounty Hunter** tree UUID `c67cbd59abd1cc53`, distinct from the Crime Lord / Infamy `09744041cdcc9e22` record used for the earlier *Threats* Crime Lord NPCs.
5. **Darth Maul:** `Stolen Form (Jar’Kai, Juyo, Niman)` preserved as one printed talent claim with three listed form selections; V2 choice legality and repeatability unverified. `Force Training (2)` preserves repeat count, not auto-applied powers.
6. **Swoop Gang Member p99:** the **printed PDF itself** says `Weapon Training (advanced melee weapons, pistols, simple weapons)` (the OCR misreads *pistols* as *pistals*). Current Core compendium instead has **Weapon Proficiency**. The three proposed scope grants stay **identity-blocked** under one source claim, with a candidate URI but no speculative import.
7. **Duplicate talents:** Core `Armor Mastery`, Core `Keep It Together`, Core `Multiattack Proficiency (rifles)` chosen by tree/book context, not same-name later-book variants.
8. **Exotic/compound feat clauses:** split printed weapon-proficiency, armor-proficiency, and grouped Skill Training scopes into separate source intents; no duplicate live effects. Printed ranks (`Sneak Attack +Xd6`, repeated Force Training and Multiattack Proficiency) remain separate from item-copy implementation.
9. **New compendium book-native references:** `A Few Maneuvers`, `Suppression Fire`, `Hard Target`, and `Stolen Form` are matched to *Threats* IDs, not to approximate Core or outside-book names.

## Remaining source certification work, isolated by stage

- **48 new NPCs**: full per-field printed PDF visual verification is still required. The attached raw evidence is complete **as searchable OCR**, but 30 NPC records contain OCR punctuation/bracket anomalies; there are 12 with Roman numeral normalization and 12 with glyph normalizations. These transformations affect only lookup copies; raw text remains unchanged.
- **One published-name ambiguity (three group scopes)**: adjudicate Swoop Gang Member's `Weapon Training` against published Core/Threats mechanics. A probable typo is not proof of identity.
- **V2 choice and repeatability**: the 48 new NPCs alone contain **303** references to choice-meta-equipped canonical documents. Requirements range from immediate scoped skill/weapon choices to deferred Force Training/Linguist grants; do not treat UUID presence as complete acquisition.
- **V2 materialization**: after source mechanics are settled, reuse current central V2 choice authorities and `ActorEngine` to clone compendium-owned feats/talents. Preserve statblock calculation mode and avoid double application of already printed attack/skill/defense bonuses. Perform offline regression tests first; live Foundry certification is deferred as requested.

## Source capture detail: all 48 newly recorded entries

| Printed p. | Character | CL | Feat clauses | Talent clauses | Source parser caution flags |
|---:|---|---:|---:|---:|---|
| 10 | Force Adept | 8 | 6 | 5 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY; OCR_CL_3_CORRECTED_PDF_CL_8; OCR_INLINE_FEATS_HEADING_SEPARATED |
| 18 | Bossk | 12 | 10 | 7 | BOSSK_PRE_CL_FIELDS_RECOVERED_FROM_FULL_OCR; CL_FOLLOWS_ATTACK_BLOCK_RETAIN_FULL_BOSSK_OCR; OCR_BRACKET_OR_PUNCTUATION_ANOMALY; OCR_ROMAN_NUMERAL_NORMALIZATION |
| 19 | Jango Fett | 15 | 13 | 10 | OCR_GLYPH_NORMALIZATION_FOR_CANONICAL_LOOKUP; OCR_ROMAN_NUMERAL_NORMALIZATION |
| 20 | Brute | 1 | 3 | 0 | None flagged |
| 22 | Commando | 6 | 7 | 2 | None flagged |
| 60 | Officer | 8 | 8 | 4 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY |
| 61 | Intelligence Officer | 10 | 9 | 6 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY; OCR_GLYPH_NORMALIZATION_FOR_CANONICAL_LOOKUP; OCR_ROMAN_NUMERAL_NORMALIZATION |
| 62 | Outlaw Tech | 4 | 6 | 2 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY; OCR_GLYPH_NORMALIZATION_FOR_CANONICAL_LOOKUP |
| 63 | Pilot | 5 | 8 | 2 | None flagged |
| 64 | Ace Pilot | 14 | 9 | 8 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY |
| 65 | Elite Pilot | 10 | 9 | 6 | OCR_GLYPH_NORMALIZATION_FOR_CANONICAL_LOOKUP |
| 66 | Pirate | 6 | 7 | 2 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY; OCR_COMPOUND_SCOPE_FRAGMENT_REJOINED_IN_DERIVED_LIST |
| 67 | Privateer | 9 | 9 | 4 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY; OCR_COMPOUND_SCOPE_FRAGMENT_REJOINED_IN_DERIVED_LIST |
| 68 | Pirate Captain | 11 | 10 | 6 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY |
| 69 | Police Officer | 2 | 5 | 0 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY |
| 70 | Politician, Veteran | 11 | 12 | 5 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY |
| 71 | Bail Organa | 9 | 11 | 5 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY |
| 72 | Saboteur | 8 | 9 | 3 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY |
| 73 | Twi'lek Saboteur | 6 | 8 | 3 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY |
| 74 | Sector Ranger | 7 | 10 | 5 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY; OCR_ROMAN_NUMERAL_NORMALIZATION |
| 75 | Special Enforcement Officer | 13 | 11 | 7 | OCR_ROMAN_NUMERAL_NORMALIZATION |
| 76 | Security Personnel | 2 | 5 | 0 | OCR_GLYPH_NORMALIZATION_FOR_CANONICAL_LOOKUP |
| 76 | Security Specialist | 5 | 6 | 2 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY |
| 77 | Royal Handmaiden | 6 | 8 | 4 | OCR_GLYPH_NORMALIZATION_FOR_CANONICAL_LOOKUP; OCR_ROMAN_NUMERAL_NORMALIZATION |
| 78 | Ship Captain | 13 | 11 | 8 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY |
| 79 | Ship Gunner | 7 | 8 | 4 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY; OCR_COMPOUND_SCOPE_FRAGMENT_REJOINED_IN_DERIVED_LIST; OCR_GLYPH_NORMALIZATION_FOR_CANONICAL_LOOKUP |
| 80 | Sith Apprentice | 13 | 9 | 7 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY |
| 81 | Darth Maul | 15 | 10 | 6 | OCR_COMPOUND_SCOPE_FRAGMENT_REJOINED_IN_DERIVED_LIST; OCR_GLYPH_NORMALIZATION_FOR_CANONICAL_LOOKUP; OCR_ROMAN_NUMERAL_NORMALIZATION |
| 83 | Fallen Jedi Sith Lord | 18 | 10 | 10 | OCR_ROMAN_NUMERAL_NORMALIZATION |
| 84 | Lumiya, Dark Lady of the Sith | 19 | 12 | 12 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY; OCR_GLYPH_NORMALIZATION_FOR_CANONICAL_LOOKUP |
| 85 | Darth Bane | 20 | 12 | 12 | None flagged |
| 86 | Slicer | 5 | 6 | 3 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY |
| 87 | Zakarisz Ghent | 10 | 12 | 5 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY |
| 88 | Smuggler | 7 | 9 | 4 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY |
| 89 | Talon Karrde | 12 | 11 | 9 | OCR_GLYPH_NORMALIZATION_FOR_CANONICAL_LOOKUP; OCR_ROMAN_NUMERAL_NORMALIZATION |
| 90 | Soldier | 2 | 3 | 0 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY |
| 91 | SpecForce Heavy Weapons Specialist | 5 | 6 | 2 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY |
| 92 | Soldier Commander | 6 | 7 | 3 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY |
| 93 | Clone Commander CC-2224 “Cody” | 12 | 11 | 7 | None flagged |
| 94 | Elite Soldier | 10 | 9 | 6 | OCR_ROMAN_NUMERAL_NORMALIZATION |
| 95 | SpecForce Elite Soldier | 13 | 12 | 7 | OCR_GLYPH_NORMALIZATION_FOR_CANONICAL_LOOKUP |
| 97 | Bothan Spy | 8 | 10 | 4 | OCR_GLYPH_NORMALIZATION_FOR_CANONICAL_LOOKUP |
| 99 | Swoop Gang Member | 2 | 4 | 1 | None flagged |
| 100 | Technician | 1 | 5 | 1 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY |
| 101 | Trader | 1 | 4 | 0 | None flagged |
| 102 | Elite Warrior | 15 | 10 | 6 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY; OCR_ROMAN_NUMERAL_NORMALIZATION |
| 103 | Mandalorian Supercommando | 16 | 10 | 9 | OCR_BRACKET_OR_PUNCTUATION_ANOMALY; OCR_ROMAN_NUMERAL_NORMALIZATION |
| 127 | Varactyl Handler | 1 | 4 | 0 | OCR_ANCHOR_PAGE_ESTIMATE_124_CORRECTED_TO_PRINTED_PAGE_127; OCR_BRACKET_OR_PUNCTUATION_ANOMALY |

## Files and verification

- `SWSE_NPC_Threats_V2_Source_Grant_Ledger_99_NPCs_BookFirst_20261208.json`: all **99 NPCs**, all printed feature clauses and intended V2 UUID claims, including blocked scopes and status annotations.
- `SWSE_NPC_Threats_Full_Statblock_Source_Tranche_08_Remainder_20261208.json`: all **48** new OCR-preserved source statblocks and field candidates, printed-page visual heading QA.
- `SWSE_NPC_Threats_99_Source_Census_20261208.json`: sortable 99-NPC crosswalk of source identity, page, and grant summary.
- `SWSE_NPC_Threats_99_BookFirst_Review_Queue_20261208.json`: blocked source identities and choice/rank review candidates.
- `reconcile_threats_99_bookfirst.py`, `normalize_remaining_48_features.py`, `build_threats_remaining_48_sources.py`, `test_threats_99_bookfirst.py`: repeatable local generation and tests.
- `regression_results_99.txt`: **18/18 passing** source-ledger static regressions. Existing 51 record objects compared by exact JSON value.

**Source PDF SHA256:** `63e62aa5acca70469b22a957c4e72a0a099d57fa99f7023a915ed5f584d1d62f`. The user-supplied PDF is not included in the ZIP.

**Certification claim: roster-level 99/99; identity-level 1486/1489; mechanical PDF and V2 acquisition certification outstanding.**