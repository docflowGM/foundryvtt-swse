# SWSE NPC — Force Unleashed Imperial personnel tranche 01 (23 source records)

**Local checkpoint:** 2026-12-09  
**Authority:** *The Force Unleashed Campaign Guide*, source PDF visually reviewed printed pages **171-183**; corresponding supplied OCR TXT used only as fast searchable and provenance evidence. The original PDF and OCR TXT are not distributed in the rolling archive.  
**Status:** 23/50 from inherited census; remaining 27 are **not yet source-reviewed**. This is selected-field and feat/talent clause review, not a mechanically valid Foundry NPC import.

## Reviewed Imperial personnel

| # | NPC | Printed page(s) | CL | HP | Category |
|---:|---|---:|---:|---:|---|
| 1 | AT-AT Pilot | 171 | 2 | 15 | nonheroic |
| 2 | AT-ST Pilot | 172 | 2 | 15 | nonheroic |
| 3 | Death Star Trooper | 172 | 2 | 13 | heroic |
| 4 | Elite Death Star Trooper | 173 | 6 | 35 | heroic |
| 5 | Imperial Army Trooper | 173 | 1 | 8 | nonheroic |
| 6 | Imperial Navy Trooper | 173 | 1 | 8 | nonheroic |
| 7 | Imperial Field Medic | 173 | 5 | 41 | heroic |
| 8 | Royal Guard | 174 | 10 | 75 | heroic |
| 9 | Imperial Sovereign Protector | 174 | 14 | 105 | heroic |
| 10 | Imperial Shadow Guard | 175 | 12 | 86 | heroic |
| 11 | 501st Legion Stormtrooper | 176 | 6 | 41 | heroic |
| 12 | Clone Trooper Veteran | 176 | 3 | 27 | nonheroic |
| 13 | Spaarti-Cloned Stormtrooper | 177 | 1 | 10 | nonheroic |
| 14 | Phase Zero Dark Trooper | 177 | 3 | 29 | nonheroic |
| 15 | Coruscant Guard | 178 | 5 | 32 | heroic |
| 16 | EVO Trooper | 178-179 | 7 | 43 | heroic |
| 17 | Jumptrooper | 180 | 7 | 51 | heroic |
| 18 | Imperial Radiation Zone Trooper (Radtrooper) | 180 | 4 | 34 | heroic |
| 19 | Stormtrooper Commander | 180-181 | 6 | 35 | heroic |
| 20 | CompForce Assault Trooper | 181 | 3 | 38 | nonheroic |
| 21 | Imperial Security Bureau Agent | 181 | 4 | 27 | heroic |
| 22 | Imperial Security Bureau Officer | 182 | 9 | 60 | heroic |
| 23 | Emperor's Hand | 182-183 | 15 | 112 | heroic |

## Evidence totals and validation

- Source characters: **23** (15 heroic/advanced or mixed-class, 8 pure Nonheroic).
- Printed feat clauses: **160**; printed talent clauses: **52**.
- Expanded grant references: **225** (173 feat refs, 52 talent refs).
- **181** provisional Core-item UUID links reused from Legacy identity reference; **44** unresolved Core/Force Unleashed lookup tasks, NOT confirmed missing canonical items.
- Force Training (2) on Emperor's Hand is a repeat/stack entitlement candidate, NOT automatic owned copies.
- Each identity retains original OCR source context, raw checksum, printed page span, CL/HP/threshold/Reflex/flat-footed/Fortitude/Will/BAB/ability scores, feat/talent clauses, expanded stable grant keys, PDF source receipt and unresolved lookup status.
- **170/170** new Force Unleashed source-evidence checks PASS. Combined five-book regression: **1,168/1,168** (Legacy Era 72, KOTOR 285, Clone Wars 306, Scum 335, Force Unleashed 170). No Foundry execution tests are implied.
- 23 source records are preserved in this book ledger; all prior 52 Scum closeout identities and earlier three books remain in the local rolling archive without rewriting earlier data.

## Mechanics-sensitive source findings

1. **Printed two-column interleaving:** Royal Guard (left) and Imperial Sovereign Protector (right) share p174, but have their own complete numeric fields. 501st Legion Stormtrooper (left) and Clone Trooper Veteran (right) similarly share p176. Avoid merging rows from OCR text reading order.
2. **Pure Nonheroic versus mixed classes:** Imperial Field Medic is Nonheroic 7/medic 3 and should not be counted as pure Nonheroic. Other pure Nonheroic source entries remain preserved as printed. Challenge Level does not determine class advancement.
3. **Cyborg is not automatically droid:** Phase Zero Dark Trooper is a printed organic cyborg. Damage reduction and cybernetics must not be silently converted to feat/talent grants.
4. **Environmental armor/conditional defense:** Radtrooper base Fortitude is 19, **25 only against radiation**. EVO environmental protection and Jumptrooper jetpack are separate conditional or gear effects. Armor bonuses and alternate defenses must not overwrite intrinsic base fields.
5. **Distributed talents:** Stormtrooper Commander has a **share talent (Indomitable)** feature. That feature does not mean a second copy of Indomitable is owned by the NPC.
6. **Force powers and techniques:** Imperial Shadow Guard and Emperor's Hand have Force powers and/or techniques in their statblocks; these are not ordinary feat/talent clauses. Emperor's Hand's Force Training (2) needs V2 repeat-count adjudication.
7. **Printed identities and labels:** "EVO Trooper" appears under an editorial Imperial EVO Stormtrooper heading; canonical source statblock name retained as "EVO Trooper". Printed Roman numeral variants for Sovereign Protector repaired visually.
8. **Special qualities and item ownership:** Clone madness, radiation protection, DR, Targeted Suspect, and Imperial gear and consumables remain non-grant annotations pending V2 feature modeling.

## Authoritative local files

- `force_unleashed_bookfirst/phase1/SWSE_NPC_Force_Unleashed_Source_Grant_Ledger_Imperial_Tranche_01_23_20261209.json`
- `force_unleashed_bookfirst/phase1/force_unleashed_23_pdf_visual_receipts_20261209.json`
- `force_unleashed_bookfirst/phase1/force_unleashed_23_unresolved_lookup_queue_20261209.json`
- `force_unleashed_bookfirst/phase1/force_unleashed_23_census_20261209.csv`
- `force_unleashed_bookfirst/phase1/build_force_unleashed_imperial_tranche01.py`
- `force_unleashed_bookfirst/phase1/test_force_unleashed_imperial_tranche01.py`
- `force_unleashed_bookfirst/phase1/run_all_local_regressions_force23.py`
- `force_unleashed_bookfirst/phase1/force_unleashed_23_cumulative_offline_qa_results_20261209.txt`

## Next pass

Continue Imperial chapter **after printed page 183**; discover the next distinct non-droid source identities including named Imperial officers and Inquisitors. Avoid droids, beasts, vehicles and ship statblocks. Do not import using provisional Core links. Do not rewrite existing 23 source records while expanding. Keep KOTOR +4 and Clone Wars -1 census discrepancies unresolved, Scum's 52-count match only numeric, original-registry source-key crosswalk still needed. **No GitHub upload unless user authorizes.**

**Unperformed checks:** Full Core/Force Unleashed pack UUID resolution, published prerequisites and entitlement ranking, choice scopes, item rule execution, stat derivation and runtime, stable Actor ownership, Foundry VTT v13 V2 live testing, and inherited book identity roster crosswalk.