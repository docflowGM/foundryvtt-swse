# Threats of the Galaxy - Reconciled NPC Source Inventory and V2 Matching Handoff

**Local evidence checkpoint:** 2026-12-11. **Repository branch inspected:** `claude/phase5c-ecg025a-timed-defenses`; **head:** `016b0cff0568a898be39edb7ef9d0f7e6dc6a8c4` (PR #1200).

**Purpose:** reconcile historical sourcebooks and prior source-grant ledgers; identify a precise V2 mechanical-matching queue. This packet does not claim Foundry Actor or V2 mechanical certification and makes no GitHub or production Actor changes.

## 1. Verified historical reconciliation

| Measure | Count |
|---|---:|
| Printed non-droid NPC roster | **99** |
| Heroic composition / nonheroic-only composition | **89 / 10** |
| December 8 full-statblock/source-grant ledger | **44** |
| December 11 deep OCR + PDF-survey source ledger | **48** |
| Exact printed-identity intersection of those ledgers | **25** |
| Unique identities with expanded evidence across those ledgers | **67** |
| Remaining identities without either expanded evidence tier | **32** |
| New December 11 entries with source-audit issue flags | **21** |
| Historical 44 with blocked Notorious duplicate talent identity | **3** |
| V2 Actor/runtime certified | **0** |

**Correction:** The prior 70/99 claim used the 22-transcription December 7 checkpoint and assumed that the new 48 did not overlap those identities. The later December 8 ledger actually establishes 44 prior full-statblock transcriptions, and 25 of those appear in the new 48. Therefore `44 + 48 - 25 = 67`, not 70 or 92. This was verified by record ID, including the two separate Black Sun Vigo variants.

The complete class-bearing non-droid roster contains 98 character statblocks in Chapter I plus the **Utai Varactyl Handler, printed p.127**, in the Creatures chapter. Exclude three adjacent vehicles in the character pages, beasts, and the separate droid roster. This reconciles exactly to the historical 99 (89 heroic / 10 nonheroic-only).

### Distinct source-evidence tiers

| Tier | Count | Basis |
|---|---:|---|
| Historical + December 11 | 25 | Both ledger identities; **not** automatically two separate NPCs |
| Historical only | 19 | December 8 feat/talent UUID-link ledger, full-statblock reviewed at that time |
| December 11 only | 23 | OCR statblock windows, page survey, flags, attacks/feat/talent candidates |
| Census + OCR only | 32 | Known earlier selected-field evidence; not a full printed-clause verification in either expanded ledger |

## 2. Existing Foundry template inventory - matched against current branch

The current loader reads `data/heroic.json` (405 entries; blob `712560817942deb494176179bece711325f29b7e`) and `data/nonheroic.json` (434 entries; blob `ed0b0baf04f9e3ea232df421238047e6c9176691`). The sourcebook roster was compared to **both** files, independently of their filenames.

| Match assessment | NPCs | Certified to be the same source statblock? |
|---|---:|---|
| Unique exact-name match, equal total character level | **79** | **No**; only a strong preliminary candidate |
| Unique exact-name match, different total level | **6** | **No**; block auto-link |
| No exact-name match | **14** | **No**; investigate aliases or missing content |

**Observed classification problem:** 64 of the 89 printed heroic identities have an exact-name candidate stored inside `data/nonheroic.json`. This is a file/semantics mismatch, not proof they are nonheroic characters. One such record, Twi'lek Saboteur, currently has no recorded class levels, despite a six-level printed source profile. `nonheroic.json` must never determine heroic/nonheroic behavior by file location alone. Source class composition is authoritative for the classification; actual live Actor history is separate.

The 79 matching-level candidates are not certified source matches. The existing data have name collisions across sourcebooks and OCR-contaminated class keys (examples: `Medium Soldier`, `Medium Human Noble`); an importer must bind a source identity using source/page/statblock plus class/feat/talent evidence, never name alone.

### Six exact-name but different-level candidates

| Printed NPC | Source level candidate | Existing template level | Current file[index] |
|---|---:|---:|---|
| Assassin | 10 | 4 | `data/nonheroic.json[13]` |
| Bounty Hunter | 12 | 10 | `data/nonheroic.json[33]` |
| Crime Lord | 12 | 8 | `data/nonheroic.json[88]` |
| Jedi Battlemaster | 15 | 12 | `data/nonheroic.json[221]` |
| Twi'lek Saboteur | 6 | 0 | `data/nonheroic.json[408]` |
| Sith Apprentice | 13 | 10 | `data/nonheroic.json[343]` |

The source levels in this table come from the printed class-line OCR with known OCR omissions corrected for Bossk, Jango Fett, Jedi Master and Lumiya. These six differences are **conflicts to investigate**, not automatic evidence of bugs in current template records (which may represent different sourcebooks).

### Fourteen without exact-name candidates

- **Black Sun Vigo (Rodian)**, p. 26. Black Sun Vigo (nonheroic.json index 28, one template cannot prove both Rodian/Bith variants)
- **Black Sun Vigo (Bith)**, p. 26. Black Sun Vigo (nonheroic.json index 28, one template cannot prove both Rodian/Bith variants)
- **Emergency Crew Member**, p. 37. Emergency Crew (nonheroic.json index 132, same total level 4 but name differs)
- **Master of Teras Kasi**, p. 53. Search alternate diacritics/spelling; no exact existing template name
- **Mercenary Soldier**, p. 55. Generic Soldier is not an identity match; do not bind
- **Mercenary Scout**, p. 55. No exact candidate; requires printed/source-specific identity match
- **Mercenary Heavy Infantry**, p. 56. No exact candidate; requires printed/source-specific identity match
- **Mercenary Captain**, p. 58. No exact candidate; requires printed/source-specific identity match
- **Officer**, p. 60. Several named Officers from different publications; do not bind by suffix
- **Intelligence Officer**, p. 61. No exact candidate; requires printed/source-specific identity match
- **Pilot**, p. 63. Multiple named pilot templates; do not bind generic Pilot by suffix
- **Ace Pilot**, p. 64. No exact candidate; requires printed/source-specific identity match
- **Elite Pilot**, p. 65. No exact candidate; requires printed/source-specific identity match
- **Clone Commander CC-2224 Cody**, p. 93. Clone Commander (nonheroic.json index 50, level 9 vs printed 12; not approved)

## 3. The 32 remaining detailed-source reviews

These have at least an OCR class line and earlier selected-field census basis, but no expanded record in the two explicitly reconciled ledgers. Treat their page numbers as book TOC/OCR candidates unless visually checked. Nine pages received selective PDF spot checks in this pass, not complete feature certification.

| # | NPC | Printed page | Composition | Existing-template status |
|---:|---|---:|---|---|
| 1 | Force Adept | 10 | heroic | same name + level (candidate) |
| 2 | Dathomiri Witch | 10 | heroic | same name + level (candidate) |
| 3 | Tribal Shaman | 11 | heroic | same name + level (candidate) |
| 4 | Assassin | 12 | heroic | same name, level conflict |
| 5 | Bodyguard | 14 | heroic | same name + level (candidate) |
| 6 | Captain Typho | 14 | heroic | same name + level (candidate) |
| 7 | Bounty Hunter | 16 | heroic | same name, level conflict |
| 8 | Aurra Sing | 16 | heroic | same name + level (candidate) |
| 9 | Bossk | 17 | heroic | same name + level (candidate) |
| 10 | Jango Fett | 19 | heroic | same name + level (candidate) |
| 11 | Brute | 20 | nonheroic | same name + level (candidate) |
| 12 | Commando | 22 | heroic | same name + level (candidate) |
| 13 | Darth Maul | 81 | heroic | same name + level (candidate) |
| 14 | Fallen Jedi Sith Lord | 82 | heroic | same name + level (candidate) |
| 15 | Lumiya, Dark Lady of the Sith | 83 | heroic | same name + level (candidate) |
| 16 | Darth Bane | 84 | heroic | same name + level (candidate) |
| 17 | Slicer | 86 | heroic | same name + level (candidate) |
| 18 | Zakarisz Ghent | 87 | heroic | same name + level (candidate) |
| 19 | Smuggler | 88 | heroic | same name + level (candidate) |
| 20 | Talon Karrde | 89 | heroic | same name + level (candidate) |
| 21 | Soldier | 90 | nonheroic | same name + level (candidate) |
| 22 | SpecForce Heavy Weapons Specialist | 91 | heroic | same name + level (candidate) |
| 23 | Soldier Commander | 92 | heroic | same name + level (candidate) |
| 24 | Clone Commander CC-2224 Cody | 93 | heroic | no exact name |
| 25 | Elite Soldier | 94 | heroic | same name + level (candidate) |
| 26 | SpecForce Elite Soldier | 95 | heroic | same name + level (candidate) |
| 27 | Bothan Spy | 97 | heroic | same name + level (candidate) |
| 28 | Technician | 100 | heroic | same name + level (candidate) |
| 29 | Trader | 101 | nonheroic | same name + level (candidate) |
| 30 | Elite Warrior | 102 | heroic | same name + level (candidate) |
| 31 | Mandalorian Supercommando | 103 | heroic | same name + level (candidate) |
| 32 | Varactyl Handler | 127 | nonheroic | same name + level (candidate) |

### Selective original-PDF spot checks

| NPC | Printed p. | Source correction / checked field |
|---|---:|---|
| Force Adept | 10 | **CL 8**; OCR incorrectly says CL 3; class line Soldier 7 / Force Adept 1 |
| Bodyguard | 14 | Printed CL 6 and mixed Soldier 5 / Nonheroic 3 confirmed |
| Commando | 22 | Printed CL 6 and Soldier 4 / Nonheroic 8 confirmed |
| The Reborn | 29 | Printed **CL 2**, Nonheroic 6; OCR corrupts class as `nonneroic` and omits heading CL |
| Darth Maul | 81 | Printed statblock and CL 15 on p81; vehicle Bloodfin printed separately |
| SpecForce Heavy Weapons Specialist | 91 | Printed p91, CL 5; differs from narrative index start p90 |
| Clone Commander CC-2224 Cody | 93 | Printed p93, CL 12; source statblock distinct from title/narrative start p92 |
| Mandalorian Supercommando | 103 | Printed p103, CL 16; title in contents begins p102 |
| Varactyl Handler | 127 | Printed CL 1; class is Utai Nonheroic 2; belongs in non-droid NPC roster |

Images were rendered and inspected locally from the supplied book; original page images are deliberately not shipped with this audit archive. These checks substantiate those individual statements, not all numeric or feat/talent entries on those pages.

## 4. Source grants and blockers: what is and is not complete

**Historical 44 (December 8):** 352 printed feat clauses and 211 talent clauses expand to 640 candidate feature references (429 feat + 211 talent); 637 were linked to item UUIDs at an **older `main` commit**, and 3 `Notorious` talent references remain unbound for Black Sun Vigo (Rodian), Crime Lord, and Hutt Crime Lord. Those links are references, not actual owned Actor Items. They must be revalidated against the current branch and exact talent-tree authority.

**New 48 (December 11):** 356 feat clauses, 193 talent clauses and 124 attack-row candidates were captured. Of the 48 records, 21 carry at least one source/choice anomaly. The 549 feat/talent clauses are source claims, not legal-scoped grants or runtime behaviors. **Do not sum the 44 and 48 feat/talent totals as unique book counts**, because 25 NPCs overlap.

### December 11 source issue register (21 NPCs)

| NPC | Printed page | Issue categories requiring adjudication |
|---|---:|---|
| Doctor | 36 | OCR_calls_Doctor_Dector, talent_clause_not_reliably_extracted_from_OCR_or_none_printed |
| Emergency Crew Member | 37 | talent_clause_not_reliably_extracted_from_OCR_or_none_printed |
| Jedi Knight | 42 | repeat_rank_or_bonus_dice_requires_V2_instance_choice_validation |
| Jedi Refugee | 43 | repeat_rank_or_bonus_dice_requires_V2_instance_choice_validation |
| Jedi Duelist | 44 | Force_Training_3_repetition_not_auto_granted, multiattack_variants_preserve_options, printed_CL_separated_from_character_heading_in_OCR, repeat_rank_or_bonus_dice_requires_V2_instance_choice_validation |
| Jedi Master | 46 | repeat_rank_or_bonus_dice_requires_V2_instance_choice_validation |
| Jedi Sage Master | 47 | repeat_rank_or_bonus_dice_requires_V2_instance_choice_validation |
| Jedi Sentinel Master | 49 | repeat_rank_or_bonus_dice_requires_V2_instance_choice_validation |
| Jensaarai Defender | 51 | repeat_rank_or_bonus_dice_requires_V2_instance_choice_validation |
| Master of Teras Kasi | 53 | repeat_rank_or_bonus_dice_requires_V2_instance_choice_validation |
| Mercenary Scout | 55 | OCR_omitted_printed_hp_and_threshold_corrected_from_PDF, printed_CL_separated_from_character_heading_in_OCR |
| Mercenary Captain | 58 | repeat_rank_or_bonus_dice_requires_V2_instance_choice_validation |
| Mystic | 59 | repeat_rank_or_bonus_dice_requires_V2_instance_choice_validation |
| Pirate | 66 | repeat_rank_or_bonus_dice_requires_V2_instance_choice_validation |
| Privateer | 67 | conditional_defense_requires_separate_V2_policy |
| Pirate Captain | 68 | conditional_defense_requires_separate_V2_policy, talent_clause_not_reliably_extracted_from_OCR_or_none_printed |
| Police Officer | 69 | talent_clause_not_reliably_extracted_from_OCR_or_none_printed |
| Security Personnel | 76 | talent_clause_not_reliably_extracted_from_OCR_or_none_printed |
| Sith Apprentice | 80 | repeat_rank_or_bonus_dice_requires_V2_instance_choice_validation |
| Swoop Gang Leader | 98 | martial_arts_I_OCR_pipe_must_be_verified, repeat_rank_or_bonus_dice_requires_V2_instance_choice_validation, separate_speeder_bike_not_personal_attack |
| Swoop Gang Member | 99 | PRINTED_SOURCE_WORDING_WEAPON_TRAINING_NOT_CANONICAL_PROFICIENCY, canonical_feat_identity_requires_adjudication, no_automatic_feat_swap_or_compendium_uuid_without_rules_authority, printed_weapon_training_wording_cannot_be_auto_corrected_to_weapon_proficiency, vehicle_statblock_nebulon_q_is_separate |

Blockers that must fail closed: **Swoop Gang Member** p99 prints `Weapon Training` rather than a canonical Weapon Proficiency identity; **Notorious** has two talent-tree identities; scoped `Weapon Specialization` and related family variants can collide with pre-scoped pack records; repeated `Force Training (3)` or talent/damage ranks cannot be blindly multiplied into owned items. A printed rapid-shot/dual-attack row is an attack option, not necessarily a separate weapon or talent grant. Separate adjacent swoop-speeder statblocks from NPC gear/attacks.

## 5. Current V2 integration: verified seams and constraints

Checked on PR #1200 head `016b0cff`:

| Existing authority | File / seam | Verified behavior or risk |
|---|---|---|
| Template data | `data/heroic.json`; `data/nonheroic.json` | 839 entries combined; category and OCR class keys need source-aware reconciliation |
| Template loader | `scripts/core/npc-template-data-loader.js` | Loads templates from two JSON arrays; indexes are positional, not stable identities |
| NPC source import | `scripts/engine/import/npc-template-importer-engine.js` | `_buildActorFromStatblock` creates statblock-owned Actor. `_createFeatItem`, `_createTalentItem`, `_createForcePowerItem`, `_createGearItem` create readable **reference** items. The feat helper copies choice metadata selectively, not a certified canonical Item instance |
| Mutation boundary | `scripts/governance/actor-engine/actor-engine.js` | Importer uses `ActorEngine.createEmbeddedDocuments`; preserve this rather than inventing alternate direct mutations |
| Calculation authority | `scripts/actors/npc/npc-mode-adapter.js` | `resolveNpcCalculationMode` recognizes `statblock / progression / follower`, and statblock progression is guarded |
| Exact feat identity | `data/canonical/feats.json`, `scripts/registries/feat-registry.js` | Must compare source grant identity, scoped choice, repeat permission, and current UUID |
| Exact talent identity | `data/canonical/talents.json`, `scripts/registries/talent-registry.js` | Require same-name tree disambiguation; `Notorious` remains blocked until tree proven |
| Weapon/equipment identity | `data/canonical/weapons.json`, `armor.json`, `equipment.json` | Source statblock attack profiles are distinct from owned equipment and conditional effects |
| Force power identity | `data/force-powers.json` and current Force execution seams | Power selection/repeats need exact grant/usage models, not text-name placeholders |

**Core architectural rule:** A printed NPC is a `statblock`-authority entity until an explicit, separately audited progression conversion occurs. Preserve printed numbers as an immutable benchmark; imported canonical Items may define actions/choices/conditions, but their automatic effects must not silently re-add printed bonuses. Avoid a second NPC feature engine; reuse existing V2 authorities and `ActorEngine` for all mutations.

## 6. Proposed V2 mechanical matching contract

For every source NPC, the next pass should produce a **mechanical binding manifest**, not runtime Actor mutation:

```json
{
  "sourceId": "exact_canonical_book_page_statblock_id",
  "name": "Printed display name",
  "printedPage": "confirmed_page",
  "profile": {
    "kind": "heroic_or_nonheroic",
    "calculationMode": "statblock"
  },
  "classHistory": [
    {
      "classKey": "canonical_class_key",
      "level": 1,
      "evidence": "printed_class_line"
    }
  ],
  "printedSnapshot": {
    "hp": null,
    "defenses": {
      "reflex": null,
      "fortitude": null,
      "will": null,
      "flatFooted": null
    },
    "bab": null,
    "damageThreshold": null
  },
  "featureGrants": [
    {
      "printedClause": "source text",
      "kind": "feat_or_talent",
      "canonicalUuid": null,
      "talentTreeKey": null,
      "selectedChoice": null,
      "intendedCopies": 1,
      "resolution": "blocked_or_verified"
    }
  ],
  "attackProfiles": [
    {
      "sourceRow": "printed attack variant",
      "weaponIdentity": null,
      "mode": "base_or_modified",
      "condition": null
    }
  ],
  "equipmentRefs": [
    {
      "sourceEntry": "printed gear",
      "canonicalIdentity": null,
      "activation": "advisory_until_verified"
    }
  ],
  "blocked": true,
  "blockReasons": [
    "unresolved_identity_or_legality"
  ],
  "testState": {
    "sourceMatch": false,
    "v2ChoiceLegality": false,
    "derivedParity": false,
    "actorDryRun": false
  }
}
```

That schema is an audit **proposal**, not a new runtime authority. The committed production schema and existing V2 choice state should govern final field names. The manifest should record exact current compendium identity, printed choices, rank/repeats and the printed-vs-derived difference separately. A source-authorized statblock exception is not automatically a legal player progression build.

## 7. Mechanical certification gates (recommended order)

1. **Source closeout:** resolve the 32 OCR-only entries to full source-evidence tier; verify alternate page headings, class history, all feats/talents, equipment, Force powers and attack options on the actual PDFs. Reconcile the 21 December 11 flagged entries, preserving any true printed anomalies.
2. **Template identity crosswalk:** inspect and certify the 79 name+level candidates by source page/stats, adjudicate the 6 level conflicts and 14 missing names. Preserve Black Sun Vigo as two separate printed source IDs; do not equate name similarity with canonical identity.
3. **Canonical grant resolution:** refresh historical 637/640 links against CURRENT pack documents; process all 99 by source identity; resolve exact feat/talent tree, selection scope, repeat count, species/class entitlements, prerequisites and Force access. Block unknown features rather than synthesize them.
4. **Source-calculation policy:** establish a single V2 mapping for printed HP, threshold, defenses, BAB, abilities and skills; define when canonical effects act as metadata vs when they apply without double calculation. Separate situational printed defenses from permanent baselines.
5. **Attack and equipment resolution:** link source attack rows to canonical weapon Items and their valid modes, damage dice and conditional action profiles. Treat a separate vehicle, squad or beast as an Actor reference / special case, never an additional humanoid feat.
6. **Dry-run Actor contract:** construct an immutable Actor creation payload, run pure validators, and confirm no blocked choice produces an Item. Only after all source and legality gates pass should implementation use the existing ActorEngine import/mutation path; live Foundry tests come after merge.

## 8. Required regression tests

- Population invariant: **99 unique non-droid NPCs**, **89 heroic / 10 nonheroic-only**; Varactyl Handler included; droids/beasts/vehicle statblocks excluded.
- Cross-ledger invariant: historical **44**, December 11 **48**, intersection **25**, union **67**, expanded-tier gap **32**; no double counting of their printed feat/talent totals.
- Template preflight: exactly **85 name matches** (79 level agree, 6 conflict) and **14 no exact name** at pinned commit. No automatic resolution for 14 names; both Black Sun Vigo species variants remain separate.
- Canonical identity invariants: no UUID invented; duplicate-name talent (`Notorious`) and p99 `Weapon Training` remain blocked; printed class scopes, repeated feat counts and conditional choices are not inferred from names.
- Numeric source parity tests for HP, all three defenses, flat-footed values, threshold, BAB, class-level sum, skills and Force pool in both statblock mode and conversion test scenarios.
- Regression: equipped Items/weapon mods cannot double-apply bonuses already present in printed statblock; conditional vs static defenses remain separate; repeated attacks are selectable options, not duplicate owned weapon Instances.
- Create/import failure must not leave a partially constructed Actor; progression guard must not permit level-up without authorized snapshot-backed conversion; canonical Item tests must demonstrate real behavior, not reference-only labels.

## 9. Artifact locations and provenance

**This read-only local package** contains a complete 99-row CSV, expanded JSON with source OCR context and evidence flags, the two supplemental 32/14/6 queues, reproducible scripts, integrity manifest and a unit-test verification report. No copyrighted PDF scans are included.

Source history:
- Historical December 8 44-record grant ledger: `SWSE_NPC_Threats_V2_Feat_Talent_Source_Grant_Ledger_20261208.json` (personal Library; previous main commit `560490975e8e71635d80c7b4492155d57f97bf89`).
- December 11 48-record ledger: `docs/audits/npc-reconstruction/checkpoints/2026-12-11-threats-48-deep-source-pass/THREATS_48_DEEP_REVIEW_LEDGER_20261211.json` on PR #1200.
- Existing template snapshot: `data/heroic.json`, `data/nonheroic.json` at `016b0cff0568a898be39edb7ef9d0f7e6dc6a8c4`.
- Printed authority: uploaded *Threats of the Galaxy* PDF (SHA-256 `63e62aa5acca70469b22a957c4e72a0a099d57fa99f7023a915ed5f584d1d62f`), OCR TXT (SHA-256 `bb702c6c232a04b540553633a176d6228c05b9f5a5c0ad43c6cab0fa43a69ac6`).

**No repo write or Actor mutation was made.** Source grants, template matching and V2 runtime certification are separate statuses in the ledger.
