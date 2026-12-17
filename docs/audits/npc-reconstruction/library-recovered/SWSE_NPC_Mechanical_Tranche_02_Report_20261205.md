# SWSE non-droid NPC Mechanical Phase 3 - Tranche 02 (2026-12-05)

## Scope, authority and outcome

This tranche re-reviewed the **eleven OCR-risk leads** listed in the 2026-12-05 Mechanical Readiness Census against the actual rendered pages of *Threats of the Galaxy*, printed pp. 10, 36, 37, 68, 69, 72, 74, 76, 90, 101 and 127 (PDF pages +1). The source PDF SHA-256 is `63e62aa5acca70469b22a957c4e72a0a099d57fa99f7023a915ed5f584d1d62f`.

**Eleven historical flags investigated and dispositioned; one genuinely missing talent list corrected.** Seven Nonheroic statblocks do not print a Talents line. Three CL/ability warnings were obsolete because the corrected printed numbers were already in the preceding checkpoint. Additional OCR feat-list corruption was corrected from the printed pages for these eleven reviewed records. Historical values and review flags are retained as archival evidence instead of being discarded.

* No source identities added or removed. The active ledger remains **559 non-droid NPCs**, **482 Heroic / 77 Nonheroic**, with **99 currently known Threats records** and **154 excluded droids**.
* The previous **559/559 selected-field checks** are not proof that all 559 have full mechanical certification. This tranche resolves specific source-list/flag issues only.
* No imported Actor, feat/talent effect, equipment instance, or Foundry v13 V2 runtime behavior is certified.
* No GitHub or Foundry mutations were performed.

## Eleven source-review results

| Printed NPC | Printed page | Disposition |
|---|---:|---|
| Force Adept | 10 | Printed **CL 8** already correct; cleared stale OCR CL 3 flag. Recovered proper separation of six feats, five talents and four Force powers in staged evidence. |
| Doctor | 36 | Printed **Nonheroic 3**, no Talents line. The five printed feat clauses were transcribed cleanly. |
| Emergency Crew Member | 37 | Printed **Nonheroic 4**, no Talents line. Four feat clauses transcribed. Heat Sensor sidebar is not a talent. |
| Pirate Captain | 68 | **Actual defect repaired**: six printed talents were folded into OCR Special Qualities. Restored separate list and source-backed evidence. |
| Police Officer | 69 | Printed **Nonheroic 6**, no Talents line. Five feat clauses transcribed. |
| Saboteur | 72 | Printed Strength **13** was already fixed. Rebuilt nine printed feat clauses, including damaged punctuation and skills, and corrected `viorodagger` OCR to `vibrodagger`. |
| Sector Ranger | 74 | Printed Intelligence **14** was already fixed. Restored `Martial Arts I` and normal feat punctuation in ten printed feat clauses. |
| Security Personnel | 76 | Printed **Nonheroic 6**, no Talents line. The adjacent **Security Specialist** is a different statblock with talents. Five feat clauses transcribed. |
| Soldier | 90 | Printed **Nonheroic 6**, no Talents line. Three feat clauses transcribed. |
| Trader | 101 | Printed **Nonheroic 4**, no Talents line. Four feat clauses transcribed. |
| Varactyl Handler | 127 | Printed **Utai Nonheroic 2**, no Talents line. `Animal Handler` is a Special Quality/species trait, not a Talents line. Four feat clauses transcribed. |

### Pirate Captain - six missing talents restored

The printed page 68 lists `Demand Surrender`, `Hyperdriven`, `Presence`, `Spacehound`, `Starship Raider`, and `Vehicular Evasion`. The previous `Talents: null` stage was incorrect. The printed `Vehicle Dodge +1` special quality remains distinct; do not promote it to an extra talent.

### Specific mechanical issue retained

*Saboteur*, printed p. 72, lists **Combat Reflexes** among attack options but not in its printed **Feats** list. That discrepancy is **not** a license to silently add a feat or change the published statblock. Keep it as a mechanical-legality/adjudication lead for the eventual full build-certification pass.

## Canonical repository identity crosswalk

Live read-only access checked repository `docflowGM/foundryvtt-swse` at `main` commit `25052d6c576504ba014575c14cb973bb789054cb`; the package manifest identifies the `feats` and `talents` compendium packs. The source printed feat/talent claims were separately checked against the source item's `_id` in each pack.

| Evidence | Result |
|---|---:|
| Printed feat clauses reviewed | **65** |
| Feat clauses with a unique base-pack identity | **62** |
| Compound Armor Proficiency (light, medium) feat clauses | **3**; require two existing pack items, not a fabricated combined entry |
| Printed talent clauses reviewed | **19** |
| Talent clauses with exact canonical pack identities | **19** |
| New mechanically and runtime-certified Foundry Actors | **0** |

Canonical source lookup values and proposed compendium references are in `SWSE_NPC_Mechanical_Tranche_02_Source_Risk_Reviews_20261205.json`. Source pack blob SHAs: `packs/feats.db` = `2eafb7d58521b49dd9d9a2a5558e5fafc1bc7742`; `packs/talents.db` = `17e62815f67a42d0b7dca67bca9d75328a4a7f7f`.

**Identity match != item instance certification.** In particular, Skill Focus/Skill Training/Weapon Proficiency/Weapon Focus/Double Attack/Force Training have parameters or repeat grants requiring the V2 item's actual instance-choice contract. Three armor proficiency clauses span light and medium and must refer to separate existing feats. No new feat/talent definitions or guessed UUIDs were created; pack IDs were read directly from the current repository. The local NPC `mechanicalClaims` retain `canonicalUuid: null` until instance-bound item grant authority is verified.

## Integrity and audit trail

The independent check compares this package to the previous Tranche 01 ZIP. Only three pre-existing JSON files changed: Threats rolling mechanical evidence (11 targeted records only), Threats review queue (11 targeted records only), and the phase manifest. The Heroic and Nonheroic catalogs, all 559 source keys, Threats source-reconciliation identities, all other books' evidence, and the excluded-droid ledger are byte-identical to the prior checkpoint. The old OCR mechanical arrays and old risk flags survive under archival fields. QA results are in `SWSE_NPC_Mechanical_Tranche_02_Independent_QA_20261205.json`.

## Recommended next stage

1. Continue full printed mechanical transcription of remaining non-droid NPC records, prioritizing multi-column contamination, duplicate names, and unusual class/race mechanics.
2. Build a read-only V2 **instance-choice contract** audit for parameterized feats/talents; reference canonical pack entries only when choice/stacking semantics can be honored without guessing.
3. Audit attack variants, equipment objects and conditional defenses against canonical V2 mechanics and run offline import-contract tests before any Foundry Actor import.
4. Complete independent book-wide scans for duplicate-name/unindexed statblocks; the two printed Black Sun Vigos show that prior census completeness was not established.
5. Keep Republic Army Recon Commando `Untrained 3` and Clone Trooper Battalion ground-unit import blocked pending specialized decisions.

**Checkpoint is local evidence only; not committed to GitHub.**