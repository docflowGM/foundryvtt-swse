# Checkpoint 02 — Official errata, grant identity completion, and BAB table reconciliation

**Date:** December 11, 2026. **Mode:** local/read-only verification against Core pages and the frozen PR #1200 tree at commit `aee4ed9d8f36b4bac50b32bc1e876a86a66df44a`. **GitHub/Foundry writes:** none.

## Gate changes from Checkpoint 01

| Gate | At checkpoint 01 | After checkpoint 02 | What this proves |
|---|---:|---:|---|
| Printed NPC census | 26 | 26 | Same source identities and original immutable source ledger |
| Feat/talent reference rows | 313 | **315 errata-effective** | Official errata adds Luke's Elusive Dogfighter talent and Clone Trooper's Coordinated Attack feat. Other replacements preserve count. |
| Refs mapped to exact current pack Item IDs | 308/313 | **315/315** | Pack identity only, not execution or legal grant |
| Unmapped names | 5 | **0** | All five diagnosed as alias, scoped-name, or errata corrections |
| BAB source/class-table reconciliations | 7 pure-NH numerical fixtures | **25/26 across all class lines** | Only Grievous remains mismatched, with no silent correction |
| NPCs with explicit official statblock errata | Not modeled | **12** | Separate authoritative errata overlay; fan correction sheet excluded |
| Offline full V2 Actor certifications | 0/26 | **0/26** | No actor grant/derived-data run has happened |
| Foundry v13 certifications | 0/26 | **0/26** | No live actor mutation or test |

### The five former identity blockers

| NPC | Printed reference | Canonical identity at pinned pack SHA | Core definition |
|---|---|---|---|
| Padmé | Wanted Alive | **Inspire Confidence** — `4d8882a28da30454` | Noble Inspiration tree, p.44; **official errata replaces print talent** |
| Yoda | Multiattack Proficiency (lightsabers x2) | **Multiattack Proficiency (lightsabers)** — `317400e9ea2b66c7`, selection count **2** | Duelist tree, p.218 |
| Palpatine | Multiattack Proficiency (lightsabers x2) | **Multiattack Proficiency (lightsabers)** — `317400e9ea2b66c7`, selection count **2** | Duelist tree, p.218 |
| Boba Fett | Multiattack Proficiency (rifles) | **Multiattack Proficiency (rifles)** — `5ec84c7e500601e4` | Weapon Master tree, p.212. Distinct from Legacy Era same-name identity `ecb678c47bb2cb43`. |
| Crime Lord | Minion | **Attract Minion** — `2b31cb2ea7ad64b9` | Mastermind tree, p.210; printed NPC abbreviates its name |

**No new talent should be created for these five entries.** For Multiattack Proficiency, the parenthetical weapon group is part of the canonical **talent name**, not a generic talent selected-choice parameter. The two lightsaber instances are repeated selections of one Core talent identity; ownership/multiplicity storage needs V2 testing.

## Critical canonical mechanical conflict

The checked Core **Attract Minion** talent (`2b31cb2ea7ad64b9`) has a pack benefit that computes minion Nonheroic levels using **heroic level minus two**, minimum one. The **Core p.210 printed talent** instead uses **three-quarters of character level, rounded down**. This is a substantive conflict between canonical content and the current operational Item. Do **not** treat the current benefit or follower/minion runtime as mechanically source-certified. Correct the existing authority rather than inventing another talent or resolver after downstream impact review.

## Official errata is now a mandatory source layer

The Wizards of the Coast October 2008 Core errata includes corrections to 12 of these 26 non-droid statblocks: **Darth Vader, Padmé, Luke, Han, Chewbacca, Yoda, Boba Fett, General Grievous, Clone Trooper, ARC Trooper, Bounty Hunter, and Dark Side Marauder**. See `CORE_26_OFFICIAL_ERRATA_SOURCE_OVERLAY_20261211.json` for explicit affected fields, including defenses, skills, attacks, traits, and feat/talent additions/replacements. The printed-source ledger remains intact; errata-effective views are separate.

**Global rules changes that affect legality:** Prestige prerequisites reading *Minimum Heroic Level* become **Minimum Level**; Nonheroic gains Ride as a class skill; Jedi gains Jump and Mechanics as class skills; official clarification changes the interpretation of generic talent class-level references. These must be applied before certifying progression or class/skill prerequisites.

**Provenance distinction:** The `All Books_djvu.txt` bundle also contains a separate *Core Rulebook Stat Block Errata*, dated November 11, 2008. Its own introduction acknowledges official **and unofficial** corrections and personal editorial choices. Those fan proposals are **not** promoted to canonical facts. Authoritative official errata consulted: `https://www.swse.xphilesrealm.com/Errata/SWRGP-Errata.pdf` (Wizards of the Coast archive mirror, originally linked from Wizards's errata site).

## BAB preflight across all 26

Using each printed class line, Core class BAB tables, prior Scout/Rebel transcription corrections, and Vader's official correction yields **25/26 reconciled class-table BABs**. **General Grievous** remains discrepant: Soldier 8 (8) + Elite Trooper 3 (3) + Officer 3 (3) gives **+14**, while his Core p.271 source statblock lists **+13**. Official Core errata revises his Reflex Defense and a melee variant, but **not BAB**. Preserve printed BAB in statblock authority; mark class-progression/source conflict. Do not retroactively rebuild damage/attack variants or fabricate an extra class-level exception without adjudication.

The older seven Nonheroic numerical fixtures still pass *at their printed-fields tier*. Their full errata-aware skill/feat/weapon execution is **not** certified. Clone Trooper, in particular, needs its newly errata-added Coordinated Attack feat and Perception +9 included when the V2 Actor is tested.

## V2 architecture observations

At pinned GitHub commit, `scripts/engine/import/npc-template-importer-engine.js` currently creates **synthetic talent Items** (`_createTalentItem` around line 659) and constructs synthetic feat Items from raw names (`_createFeatItem` around line 615); it is not proof of creating exact canonical owned compendium items. Simply changing the crosswalk does **not** repair that path, repeated talents, scoped feat choices, or runtime effect execution. Preserve `statblock` numerical authority so armor/Toughness/threshold bonuses are not applied twice.

**Next gate:** resolve Grievous's BAB conflict under printed-statblock exception policy; adjudicate the Attract Minion benefit; work through all 26 **errata-effective** defenses, HP, trained skills, attacks and equipment; then verify class-order/feat/talent acquisition, repeated choices, Force data, V2 Actor materialization and finally Foundry v13.

---

# Core Rulebook — NPC V2 mechanical certification rolling checkpoint

**Date:** 2026-12-11  
**Mode:** Local audit and offline mechanical preflight; no GitHub, compendium, runtime or Actor mutation.  
**Source:** `Star Wars Saga Edition.pdf` (SHA-256 `509c4a701a83cebf00ba91574eec88d60d1ea96d4849d22d2c5f1f176bc32fd9`), printed pp. 277–284 for starting fixtures; historical 26-record source ledger retained unmodified.  
**Repository snapshot:** `docflowGM/foundryvtt-swse`, PR #1200, commit `aee4ed9d8f36b4bac50b32bc1e876a86a66df44a`. Operational feat/talent pack snapshots are recorded by blob SHA in the accompanying ledger.  
**Certification boundary:** 0/26 offline V2 Actor mechanical certifications; 0/26 live Foundry certifications. This checkpoint tests prerequisites, source numerics and current canonical identity references, not executable V2 Actor grants.

## Current progress

| Measurement | Established result |
|---|---:|
| Known Core non-droid NPC identities | 26 |
| Source-selected-fields ledger records | 26 |
| Heroic or mixed-class | 19 |
| Pure nonheroic | 7 |
| Source-intended feat/talent grant references | 313 (203 feat / 110 talent) |
| Current pack candidates selected by unique name or supported tree/publication disambiguation | 308 / 313 |
| Current pack missing exact identity | 5 / 313 |
| Previously provisionally linked grant IDs still present among current candidates | 264 / 264 |
| Previously unlinked claims now mapped to a current candidate ID | 44 / 49 |
| Primary-source record corrections | 2 NPCs (Scout Trooper, Rebel Trooper) |
| Nonheroic numeric/feat-budget fixtures checked | 7 / 7 |
| Offline V2 Actor certifications | 0 / 26 |

**Important:** An exact current compendium ID is *identity preflight*, not a validated entitlement, selection, embedded owned Item, runtime effect, or proven import. In particular, a composite printed `Weapon Proficiency` grant row may require multiple separately scoped selected choices. Do not materialize the crosswalk as-is.

## Source corrections discovered in the first mechanical pass

The earlier Core sourcebook checkpoint described all 26 statblocks as PDF-verified at the selected-fields tier. Inspecting the actual page images exposes mistakes in two entries. The immutable prior source ledger is not edited; the corrected values appear only in this checkpoint's audit projection.

**Scout Trooper, printed pp.279–280 (two-column continuation)**

- Printed **BAB +4**, earlier ledger **+3**.
- Printed abilities **Str 10, Dex 13, Con 12, Int 10, Wis 11, Cha 8**; earlier ledger reused **Str 12, Dex 11, Con 11, Int 10, Wis 10, Cha 10**.
- Printed feats include **Vehicular Combat**, not the earlier ledger's **Weapon Focus (blaster rifles)**. The corrected selection also affects the attack roll interpretation and prereq requirements.
- Printed Pilot +9 is compatible with Pilot training at Nonheroic 6: half-level +3, Dex +1, trained +5. It supports but does not yet constitute V2 structured choice certification.

**Rebel Trooper, printed p.280**

- Printed **Nonheroic 3**, whereas the earlier ledger says **Nonheroic 4**.
- Printed **BAB +2**, which matches the actual Nonheroic 3 entry in the Core p.278 class table.

All original source hashes, identities, and raw OCR windows are preserved. The source-correction sidecar records original and revised fields with exact printed page references.

## Mechanical preflight: pure Nonheroic baseline

Core printed p.277 states Nonheroic class levels do not increase character defenses. Printed p.278 gives the Nonheroic BAB table, three initial class feats, and the class skill rules. The seven local numeric fixtures reconcile the following printed statistics **without using Foundry's live derived-data engine**:

| NPC | NH levels | Printed BAB | Reconciled Ref / Fort / Will | Attack sample | Additional observation |
|---|---:|---:|---|---|---|
| Stormtrooper | 4 | +3 | 16 / 12 / 10 | Blaster rifle +4 = BAB +3, Dex +0, Focus +1 | Armor +6; Fort equipment +2 |
| Scout Trooper | 6 | +4 | 15 / 11 / 10 | Blaster pistol +5 = BAB +4, Dex +1 | Corrected ability scores; Vehicular Combat present |
| Heavy Stormtrooper | 8 | +6 | 16 / 12 / 9 | Unarmed +8 = BAB +6, Str +2 | Braced and unbraced autofire require distinct action context |
| Rebel Trooper | 3 | +2 | 13 / 11 / 10 | Blaster pistol +4 = BAB +2, Dex +1, Focus +1 | Corrected class level |
| Elite Rebel Trooper | 6 | +4 | 13 / 11 / 10 | Blaster pistol +6 = BAB +4, Dex +1, Focus +1 | Damage Threshold 16 includes Improved Damage Threshold +5 |
| Clone Trooper | 6 | +4 | 17 / 13 / 9 | Blaster rifle +5 = BAB +4, Dex +1 | Armor Fort +2; no duplicate armor effects |
| Thug | 2 | +1 | 10 / 11 / 9 | Vibro-ax +2 = BAB +1, Str +1 | Printed Cleave lacks listed prerequisite Power Attack |

The fixtures additionally match flat-footed Reflex and damage threshold for all seven. Expanded printed feat candidates fit the Nonheroic starting/general/Human bonus feat budget (with Human's bonus potentially used for a trained skill). HP totals remain statblock-owned; their exact historical hit-die rolls are not reconstructable and are **not** V2 recomputed.

### Printed prerequisite exception: Thug

The Thug (p.284) prints **Cleave**, **Toughness** and three Weapon Proficiency group selections, with Cleave marked as the Human bonus feat or trained skill. Core feat rules list **Strength 13 and Power Attack** as Cleave prerequisites. The Thug has Strength 13 but its printed feats do not list Power Attack. This is a **published-statblock vs. progression-legality discrepancy**, not a justification to invent an extra Power Attack feat. Preserve the printed Cleave behavior under statblock authority and flag `PRINTED_CLEAVE_MISSING_POWER_ATTACK` for the V2 legality policy.

## Five unresolved current pack identities

The full 313-row grant-name preflight found five printed talent references without a current exact-name talent Item in the checked `packs/talents.db` snapshot:

| Published NPC | Source page | Printed feature |
|---|---:|---|
| Senator Padmé Amidala (Episode III) | 263 | Wanted Alive |
| Yoda (Episode III) | 268 | Multiattack Proficiency (lightsabers x2) |
| Emperor Palpatine (Episode III) | 269 | Multiattack Proficiency (lightsabers x2) |
| Boba Fett (Episode IV) | 270 | Multiattack Proficiency (rifles) |
| Crime Lord | 283 | Minion |

These are not yet classified as *missing rules* or given replacement IDs. The next pass must determine, from the Core PDF and the existing V2 class/talent authorities, whether each printed reference is a genuine talent, prestige class ability, class feature, or current pack omission. Until then, these grants fail closed.

Two duplicate-name matches have stronger source-specific evidence: **Notorious** on Boba Fett uses the Bounty Hunter tree candidate rather than the Crime Lord/Infamy tree, and **Keep It Together** on Han Solo uses the Core source candidate rather than the separate Scum and Villainy record. These remain identity preflight only; their prerequisites/effects are not certified.

## V2 execution boundaries and next gates

- Use the existing NPC calculation-mode resolver to preserve `statblock` authority for printed HP, defenses, attacks, skills and thresholds. Class levels can be evidence about build legality without turning an imported NPC into progression mode.
- The current `npc-template-importer-engine.js` assembles synthetic feat and talent reference Items, not fully certified canonical owned Items. Its feat `system.selectedChoice` parenthetical parsing does not itself prove compliance with V2's canonical choice storage/effects contracts. Do not feed the grant list into this importer and declare success.
- One generic `Weapon Proficiency` canonical ID with three printed groups must be represented as three selection intents, without inventing three new canonical feat definitions. The same caution applies to `Skill Training (Deception, Pilot)`, `Force Training (3)` and scoped weapon talents.
- Avoid reapplying armor, feats, conditional modifiers, or Toughness to an already-final printed statblock number. For example, Elite Rebel Trooper's printed Threshold 16 already includes Improved Damage Threshold.
- First complete the printed-source numerical and skill/attack reconciliation for the 19 heroic/mixed NPCs; triage the five unresolved feature identities. Then validate class acquisition, prereqs, repeatable choices, equipment and action variants. Finally run an isolated V2 Actor construction/derived-data simulation and **separately** a Foundry v13 runtime acceptance test.

## Offline artifacts

- `CORE_26_V2_MECHANICAL_CERTIFICATION_ROLLING_20261211.json`: per-source-ID status, printed stats after only explicit corrections, incomplete gates.
- `CORE_26_V2_GRANT_IDENTITY_CROSSWALK_20261211.json`: 313 source grant rows, current name-to-ID proof, scopes, unresolved identities, source/Actor separation.
- `CORE_26_SOURCE_CORRECTIONS_20261211.json`: primary PDF correction sidecars.
- `CORE_26_NONHEROIC_NUMERIC_FIXTURES_20261211.json`: seven Nonheroic numerical decompositions and fixture definitions.
- `CORE_26_V2_IDENTITY_BLOCKERS_20261211.json`: five unresolved source talent identity rows.
- `CORE_26_V2_READINESS_MATRIX_20261211.csv`: 26-row sortable progress table.
- `build_core_v2_checkpoint.py` and `test_core_npc_v2_offline.py`: locally reproducible builder and offline assertions against the user's supplied primary PDF/OCR/source ledger.

**Status: all seven pure Nonheroic numeric fixtures pass; zero full V2 mechanical certifications.** All GitHub and Foundry state unchanged by this new local checkpoint.