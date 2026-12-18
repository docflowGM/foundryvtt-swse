# SWSE NPC sourcebook audit — Clone Wars Jedi tranche 02

**Date:** 2026-12-09  
**Printed source authority:** *The Clone Wars Campaign Guide*, pp. 130–136, inspected as magnified page images. Original OCR is retained as a secondary, error-prone evidence layer.  
**Scope:** Non-droid NPC identity, selected statblock fields and printed feat/talent clauses only. **No V2 mechanical, prerequisite, entitlement, or Foundry Actor certification.**  
**Repository:** Local rolling files only; no GitHub writes or Actor mutations.

## Reviewed nine additional Jedi

| # | Character | Entry page | Statblock pages | CL | HP | BAB | Feat clauses | Talent clauses | Grant references | Core links |
|---:|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 13 | Kit Fisto | 130 | 130–131 | 13 | 122 | +13 | 8 | 8 | 17 | 15 |
| 14 | Nahdar Vebb | 131 | 131 | 8 | 73 | +7 | 7 | 5 | 13 | 12 |
| 15 | Ki-Adi-Mundi | 131 | 132 | 13 | 122 | +13 | 10 | 8 | 19 | 19 |
| 16 | K'Kruhk | 133 | 133 | 13 | 122 | +13 | 9 | 8 | 18 | 17 |
| 17 | Plo Koon | 133 | 133 | 15 | 122 | +15 | 9 | 9 | 19 | 16 |
| 18 | An'ya Kuro (The Dark Woman) | 134 | 134 | 16 | 134 | +16 | 11 | 8 | 20 | 18 |
| 19 | Aayla Secura | 134 | 135 | 11 | 96 | +11 | 10 | 6 | 17 | 14 |
| 20 | Saesee Tiin | 135 | 136 | 16 | 144 | +16 | 10 | 8 | 19 | 18 |
| 21 | Quinlan Vos | 136 | 136 | 12 | 114 | +12 | 9 | 7 | 17 | 15 |

Each record preserves CL, HP, threshold, Reflex/flat-footed Reflex/Fortitude/Will, BAB, six abilities, class line, source pages, complete printed feat/talent clauses, an exact SHA-256-guarded OCR window, and per-reference canonical identity candidates/blocked choice fields.

## Cumulative progress

- **21/58** Clone Wars NPCs now reviewed at the selected PDF-source tier (**37 remaining** against the inherited, still-provisional 58-record sourcebook count).
- **173** printed feat clauses and **125** talent clauses; **190** expanded feat references and **125** talent references, totaling **315** source-grant records.
- **285** linked only via the previously PDF-audited **partial Core identity index**; **30** require full Core/Clone Wars pack lookup (**not confirmed absent**).
- **18** repeat/count candidates retained but not adjudicated or automatically materialized.
- **0** V2-certified grants and **0** imported/modified Foundry Actors.
- Additions contain 159 new source-grant references; **all preceding 12 NPC records and 156 grants retained exactly**.

## Source-fidelity findings

1. **Kit Fisto (pp. 130–131):** His statblock begins in p.130's right column and ends in p.131's left column. The feats/talents are printed on p.131, and each expanded grant records that exact page. His **DR 2** is separately retained, not treated as an extra talent.
2. **Nahdar Vebb (p.131):** His talents/feats spill to the top of the right column. OCR reads `Force Training (21)`; the image prints **Force Training (2)**. `vital transfer (2)` is in Force Powers, not feat ranks.
3. **Ki-Adi-Mundi (p.132):** Narrative starts p.131, but his mechanical statblock starts p.132. OCR corrupts his name and multiclass slashes; the printed **Jedi 7/Jedi Knight 5/Jedi Master 1** is preserved.
4. **K'Kruhk (p.133):** The printed base Fortitude is **27**, with **32 against cold**, while his printed **damage threshold is 32**. These three values are not silently normalized to the same number.
5. **Plo Koon (p.133):** The printed double-attack melee line is **+15/+15**, not OCR `+78/+15`. His Force secrets/techniques and antiox equipment are outside feat/talent ownership.
6. **An'ya Kuro (p.134):** `Lightsaber Defense (2)` is one printed talent clause and one pending grant candidate. No duplicate embedded item is created. `Martial Arts I` corrects OCR's vertical bar. Dark Side 2 is separately retained.
7. **Aayla Secura (p.135):** Narrative starts p.134. The printed **Double Attack** feat omits a weapon-choice scope; the ledger leaves it unspecified. **Dual Weapon Mastery I** corrects OCR `|`. Source only; V2 choice legality remains blocked.
8. **Saesee Tiin (p.136):** His printed **+1 natural armor** and `limited precognition` remain separate from feat/talent entries. `Lightsaber Defense (2)` is one pending entitlement claim; base Reflex is **32**, flat-footed **30**.
9. **Quinlan Vos (p.136):** Printed **Force Training (3)** corrects OCR `Farce Training`; **Triple Crit (lightsabers)** retains its weapon scope. The lightsaber's printed critical multiplier is not used to fabricate a confirmed effect. Dark Side 7 and Force powers are separate data.

## Canonical scope and authority boundaries

- `sourceGrantKey` is an **audit identity**, not an Actor embedded Item `_id`.
- An existing Core UUID is only a **provisional item identity link**, not proof of owning a legal feat/talent or receiving a calculated effect.
- Null canonical items remain `NOT_YET_LOOKED_UP...`, not `MISSING`.
- Parenthesized ranks such as Force Training (3), Lightsaber Defense (2) must be adjudicated by V2 repeat, scoped choice, prerequisite, and entitlement authority before Actor item materialization.
- Original PDF/TXT sourcebooks are not packed into the local ZIP. Use `SWSE_NPC_SOURCE_DIR` to point tests at the source files.

## Authoritative and supporting files

- **Newest cumulative ledger:** `clone_wars_bookfirst/phase1/SWSE_NPC_Clone_Wars_Source_Grant_Ledger_Tranche_02_20261209.json`.
- Prior **immutable** ledger: `clone_wars_bookfirst/phase1/SWSE_NPC_Clone_Wars_Source_Grant_Ledger_Tranche_01_20261209.json`.
- Builder for additive tranche: `clone_wars_bookfirst/phase1/build_clone_wars_tranche02.py` (does not rerun or alter tranche01).
- PDF review receipts: `clone_wars_bookfirst/phase1/clone_wars_21_pdf_visual_receipts_20261209.json`.
- Full pending lookup queue: `clone_wars_bookfirst/phase1/clone_wars_21_lookup_queue_20261209.json`.
- Selected-field CSV: `clone_wars_bookfirst/phase1/clone_wars_21_census_20261209.csv`.
- Regression suite: `clone_wars_bookfirst/phase1/test_clone_wars_tranche02.py` (in addition to tranche01 tests).
- The Kybuck beast source sidecar remains separate and unchanged.

## Offline regression results

- Legacy Era: **72/72 PASS**.
- KOTOR: **285/285 PASS**.
- Clone Wars (tranche01 + tranche02): **123/123 PASS**.
- **Cumulative: 480/480 PASS**. These tests verify local audit identity and source data integrity, not Foundry gameplay mechanics.

## Where to resume

The Jedi character section ends at **Quinlan Vos on printed p.136**. Pages **137–139** contain Jedi vehicles and starships, not organic NPCs. Chapter X, **The Republic**, starts at p.140; printed p.148 contains **ARC Trooper** and **Clone Assassin** statblocks. For the next batch, inspect Republic troop statblocks in PDF order from that point, retaining variant names and source pages. The inherited **58 NPC** sourcebook count still requires a complete identity crosswalk before book completion, with **Kybuck** explicitly unresolved as a beast-census policy question.

**Do not upload to GitHub until explicitly instructed.**