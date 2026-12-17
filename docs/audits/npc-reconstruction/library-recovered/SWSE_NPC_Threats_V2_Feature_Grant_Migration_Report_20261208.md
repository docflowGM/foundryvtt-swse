# Threats of the Galaxy NPC Reconstruction — Feat/Talent UUID Adaptation

**Date:** December 8, 2026  
**Mode:** Local-only retrospective data adaptation of previously built NPCs.  
**Primary rule authority:** Printed *Threats of the Galaxy* statblock fields already visually checked in Phase 3 Tranches 01, 03, 04, 05 and 06.  
**Current V2 pack authority:** GitHub `docflowGM/foundryvtt-swse` at `main` commit `560490975e8e71635d80c7b4492155d57f97bf89`. Verified feat blob `86914179da7acd4641c314612508cb05e0941557`; talent blob `a912f37e3611e65426cd337d60bd562c4f1545c8`.  
**Runtime mutation:** None.

## Result

| Measure | Result |
|---|---:|
| Previously full-statblock transcribed Threats NPCs covered | **44 / 44** |
| Unmodified known Threats NPC population | 99 |
| Unmodified global non-droid NPC population | 559 |
| Printed feat clauses preserved | **352** |
| Printed talent clauses preserved | **211** |
| Feat grant references after separating printed composite clauses | **429** |
| Talent grant references | **211** |
| Total expanded grant references | **640** |
| Canonical pack-identity references linked | **637** |
| Exact UUID identities deliberately blocked | **3** |
| Embedded Actor Items created or runtime-certified | **0** |

## Migration method

- Reused previous printed source evidence as the *owner declaration* for each feat/talent. No redundant feat/talent rules-text audit was performed.
- Reused read-only GitHub compendium crosswalks from Tranches 03–06. Completed the older Tranche 01 identity gaps against current repository pack documents, retaining canonical v13 `Compendium.foundryvtt-swse.<pack>.Item.<id>` reference shape.
- Added `canonicalUuids` and a local source grant lookup to the mechanical claims/evidence; populated pointer metadata in the Heroic/Nonheroic catalogs and added queue tracking. **This is an identity reference, not an embedded Item**.
- Preserved every original printed feature clause, progression class level, numeric stat, attack variant, Force-power list, equipment list, historical OCR provenance and global source identity.
- Sourcebook-provided composite group feat lines expand only into *candidate* grant references. Actual V2 choice storage and runtime feature functionality are still a later test.

## Exceptions held for resolution

1. **Notorious** is genuinely duplicated in the talent pack (`Infamy` and `Bounty Hunter`). Black Sun Vigo (Rodian), Crime Lord, and Hutt Crime Lord preserve both candidate UUIDs; none was arbitrarily chosen. Their other feats/talents have source-linked references.
2. **Scoped Weapon Specialization / Greater Weapon Focus / Greater Weapon Specialization** occur in both generic and pre-scoped talent pack representations. Existing per-tranche pack selections are retained with a visible `generic_and_scoped_talent_variants_may_compete...` flag, pending tree and choice authority. Do not materialize both versions.
3. **Repeated talent annotations:** Elite Commando `Demolitionist (2)`, Black Sun Vigo (Rodian) `Attract Minion (2)`, and Jerec `Lightsaber Defense (2)` retain their printed counts without automatically creating extra copies. Likewise, printed `Sneak Attack +1d6/+2d6` is not assumed to equal embedded item copies.
4. **Compound skill scope:** Dark Side Adept's `Skill Training (Knowledge (galactic lore), Persuasion)` is retained as two scoped source intents, with class/choice legality unresolved.
5. **Tech Specialist provenance:** Engineer's printed `(SG 21)` reference is retained separately from the unique pack feat's Web Enhancement source metadata.
6. **Printed aliases:** `Point Blank Shot`/`Point-Blank Shot`, `Force Sensitive`/`Force Sensitivity` are linked to unique pack identities but preserve the exact printed phrase.

## Regression and certification boundaries

The portable independent QA script reports **3,449 passing assertions**, comparing all affected records to bundled immutable baseline snapshots. It establishes that the same 44 source identities and 559 active catalog records are preserved; source mechanics are unchanged; only intended rows acquired additive UUID-grant references; droids and other sourcebooks were not altered; and no Actor or GitHub operation was performed.

The working full-statblock source count remains **44/99 known Threats NPCs**, with **55 outstanding for deeper transcription**. The original 559/559 selected-field PDF pass remains complete for the known corpus, not book-wide exhaustiveness. All post-transcription V2 scope handling, embedded Item ownership, prerequisites, effects, item action execution and running-Foundry certification remain unfinished.

## Deliverables

- `SWSE_NPC_Threats_V2_Feat_Talent_Source_Grant_Ledger_20261208.json`
- `SWSE_NPC_Threats_V2_Feature_Grant_Contract_20261208.md`
- `SWSE_NPC_Threats_V2_Feat_Talent_Grant_Independent_QA_20261208.json`
- `verify_npc_feat_talent_uuid_grants_20261208.py`
- `one_time_audit_scripts/migrate_printed_feat_talent_uuid_grants.py`
- Updated Heroic and Nonheroic catalogs, rolling Threats evidence, review queue, and five full-statblock source tranche files.
- `checkpoint_baseline_20261208/` with baseline JSON snapshots for portable validation.

**No GitHub commit/push. No Foundry Actor mutations.**