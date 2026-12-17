# KOTOR Campaign Guide — Non-droid NPC printed-source review closeout

**Checkpoint:** 2026-12-09 (local evidence only)

## Scope / release status

**Complete for the selected printed-PDF source-evidence tier**: all **74 non-droid NPC statblocks observed in the scanned KOTOR Campaign Guide** now have provenance, raw OCR source windows, visually reviewed printed selected fields, printed feat/talent clauses and source-grant references. **This is NOT an approved V2 mechanical build, a playable Actor pack, or a completed canonical-compendium search.** No GitHub commits or Foundry Actor writes occurred in this continuation.

The inherited 2026-12-07 source census expected **70 KOTOR non-droid NPC records** (62 heroic, 8 nonheroic). The printed scan review located **74** source statblocks (66 heroic, 8 nonheroic). **Four heroic record identities require reconciliation against the original 70-record source-identity corpus.** The 74/74 figure means 74 observed printed NPC statblocks reviewed, *not* 74 confirmed identities in the older 70-record index and *not* 74 V2-certified Actors. Retain all 74 until that reconciliation is complete; do not arbitrarily delete or rename four.

## Cumulative census

| Measure | Value |
|---|---:|
| Inherited KOTOR source queue | 70 |
| Observed printed non-droid statblocks | **74** |
| Reviewed at selected-field/feat/talent PDF tier | **74** |
| Printed records pending that review tier | **0** |
| Heroic / Nonheroic printed entries | 66 / 8 |
| Printed feat clauses | 671 |
| Printed talent clauses | 417 |
| Expanded feat source-grant refs | 824 |
| Expanded talent source-grant refs | 417 |
| **All source-grant refs** | **1,241** |
| Provisional Core canonical identity UUID links | 993 |
| Full KOTOR/Core lookup refs not yet adjudicated | **248** |
| Repeat/rank-count candidates requiring V2 attention | 28 |
| V2 mechanically certified grant refs | **0** |
| Embedded Foundry Actor feat/talent items created | **0** |

The 993 linked UUIDs are identity evidence reused from the existing Core index, **not proof of prerequisite legality, choices, grant entitlement, runtime effect application, or valid actor embed ownership**. A null canonical item on one of 248 references means **not yet checked against full compendia**, not proven missing.

## Final two sections added this pass

| # | Printed entry | Printed page |
|---:|---|---:|
| 48 | Mandalorian Crusader | 192 |
| 49 | Mandalorian Neo-Crusader Soldier | 193 |
| 50 | Mandalorian Neo-Crusader Rally Master | 193 |
| 51 | Mandalorian Neo-Crusader Marshal | 194 |
| 52 | Mandalorian Neo-Crusader Shock Trooper | 194 |
| 53 | Bendak Starkiller | 195 |
| 54 | Demagol | 196 |
| 55 | Rohlan Dyre | 197 |
| 56 | Cassus Fett | 198 |
| 57 | Mandalore the Indomitable | 199 |
| 58 | Mandalore the Ultimate | 200 |
| 59 | Canderous Ordo | 201 |
| 60 | Lord Arkoh Adasca (Mandalorian Wars) | 210 |
| 61 | Brianna, the Last Handmaiden (upon joining the Exile) | 210–211 |
| 62 | Calo Nord | 211 |
| 63 | Marn "The Gryph" Hierogryph | 212 |
| 64 | Jarael | 214 |
| 65 | Mira (Dark Wars) | 214 |
| 66 | Mission Vao (in Taris Undercity) | 215 |
| 67 | Dob and Del Moomo | 216 |
| 68 | Zaalbar (Jedi Civil War) | 217 |
| 69 | Czerka Associate | 217 |
| 70 | Czerka Scientist | 218 |
| 71 | GenoHaradan Assassin | 218 |
| 72 | Krath Adept | 218 |
| 73 | Krath Commander | 219 |
| 74 | Krath Warrior | 219 |

12 Mandalorian statblocks + 15 Allies/Opponents statblocks were newly reviewed. The previous 47 NPC records, **all 805 prior expanded grant references**, canonical links, record keys, choice flags and raw OCR remain exactly preserved.

### Exclusions

GO-TO (p.212), HK-47 (p.213), T3-M4 (p.216) and other droid source statblocks are **not** in this non-droid census. Do not turn the ship, Basilisk war droid vehicle or illustration captions into NPCs. Droids are subject to their own separate population/reconciliation project. There are no non-droid NPC statblocks after the Krath Warrior on printed p.219 in the reviewed end-of-book portion.

## Mechanically sensitive printed claims (do not normalize into V2 grants yet)

- **Mandalorian Rally Master p.193:** book prints Reflex 19, flat-footed 20; do not silently repair this anomalous combination.
- **Mandalorian Neo-Crusader Soldier p.193:** the printed Nonheroic 4 class line has CL 1; avoid recomputing printed CL from class level.
- **Demagol p.196:** printed Sneak Attack (+2d6) is a magnitude, not a command to embed two talent items.
- **Cassus Fett p.198:** `Coordinate (3)` and `Deployment Tactics +2` are printed magnitudes. `share talent` is a separate special quality, not additional owned talents.
- **Mandalore the Indomitable p.199:** final printed weapon clause is **Weapon Familiarity**, not Weapon Proficiency; source identity is not inferred from similar names.
- **Mandalore the Ultimate p.200:** `Shift Defenses I` and `Shift Defenses II` are distinct. The printed sharing of `Assault Tactics` and `Shift Defenses II` is *not* another owned grant.
- **Brianna p.210–211:** page-span provenance retained; don't conflate entry page with later statblock continuation.
- **Calo Nord p.211:** DR 10 against ion damage comes from shields; not a general damage reduction grant.
- **Mira p.214** and **Mission Vao p.215:** conditional Reflex modifiers with Critical Strike/Sniper Shot are separate from base defense.
- **Dob and Del Moomo p.216:** one shared printed statblock depicts **two separate people**; `Demolitionist (Del only)` and `Stunning Strike (Dob only)` remain actor-scoped. Never create one Actor representing both without an explicit split/ownership design.
- **KOTOR 'Armored Defenses'** plural and **Core 'Armored Defense'** singular are not automatically the same talent.
- Printed Force powers, techniques, secrets, species traits, equipment and special qualities remain outside feat/talent ownership. No V2 effects may be double-applied on already statblock-owned totals.

## Data and evidence files

**Authoritative cumulative source-evidence ledger**: `kotor_bookfirst/phase1/SWSE_NPC_KOTOR_Source_Grant_Ledger_Complete_Print_Census_20261209.json`.

Additional source artifact paths relative to the cumulative ZIP root:

- `kotor_bookfirst/phase1/kotor_complete_pdf_visual_receipts_20261209.json` — cumulative selected-tier review receipts.
- `kotor_bookfirst/phase1/kotor_complete_print_census_20261209.csv` — all observed printed records.
- `kotor_bookfirst/phase1/kotor_complete_lookup_queue_20261209.json` — unresolved full identity lookups, not missing verdicts.
- `kotor_bookfirst/phase1/kotor_population_census_reconciliation_20261209.json` — 70-vs-74 difference and 27 new printed identities.
- `kotor_bookfirst/phase1/finish_kotor_sourcebook.py` — reproducible source ledger builder; preserve printed-page observations and immutable prior 47-record checkpoint.
- `kotor_bookfirst/phase1/test_kotor_complete.py` — 60 regression tests for new printed records and preservation of old records.
- `SWSE_NPC_ROLLING_20261209.md` — rolling chronological handoff; top status is current, later old tranche descriptions are historical.

Scanned commercial PDFs and sourcebook OCR corpus are **not bundled** with this portable ZIP. To rerun the source-dependent tests, provide the original files in `SWSE_NPC_SOURCE_DIR` with their documented names and checksums.

## Regression and integrity

As of this checkpoint, **357/357 offline tests passed**: KOTOR 285/285 plus Legacy Era 72/72. The KOTOR suite includes preservation of the previous 47 records and every prior source-grant link. No game runtime was started, and there is **no Foundry-live test**.

```sh
cd kotor_bookfirst/phase1
SWSE_NPC_SOURCE_DIR=/path/to/original/sourcebooks python -m unittest -q test_kotor_jedi_chapter.py test_kotor_sith_personnel.py test_kotor_named_sith.py test_kotor_republic.py test_kotor_complete.py
cd ../../legacy_bookfirst_76/phase2
SWSE_NPC_SOURCE_DIR=/path/to/original/sourcebooks python -m unittest -q test_legacy_76.py test_legacy_76_closeout.py
```

**Source checksums:** KOTOR PDF `fd6a61b0ca0d5d8aeec722d033a6652cb23c932f119d4298f523394f96efa419`; OCR TXT `5f5dbde873d6f221165b516101d8f9c3fd126607f0c31e8beb0f983f9240f163`.

## Remaining KOTOR acceptance work

1. Compare all 74 printed `sourceStatblockId` records against the **original 70-record canonical census source identities**, identify the exact four-record delta, and certify/explain any shared-statblock or duplicate-variant identity. The 559-book queue is not updated until this crosswalk is finished.
2. Perform exhaustive full KOTOR+Core compendium identity lookup for 248 pending references; source-certified tree and provenance disambiguation required before assigning UUIDs. Null does not mean not in the published system.
3. Check 28 repeat/rank candidates, all feat choice scopes, multi-scope expansions, print entitlement, legal class progression and prerequisites through V2 canonical authorities.
4. Design a statblock-preserving, fail-closed NPC import path that never double-applies baked-in HP, skills, attack, defenses, condition modifiers or feat/talent bonuses; prove it via offline tests, then Foundry v13 live acceptance.
5. Preserve all historic previous book evidence and Legacy 76/76 closeout. **Do not rerun old tranche builders over the new final ledger.**

**Source-review disposition:** KOTOR *printed-PDF selected fields and feat/talent claims* **complete for all 74 observed non-droid statblocks**; original 70-identity census **OPEN**, mechanical certification **OPEN**.