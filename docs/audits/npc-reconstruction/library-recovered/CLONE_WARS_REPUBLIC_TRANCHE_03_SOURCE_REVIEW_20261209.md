# SWSE NPC — Clone Wars Republic tranche 03: PDF-selected-field source review

**Checkpoint:** December 9, 2026  
**Source:** *The Clone Wars Campaign Guide*, printed pp. 148–157; PDF zero-based page index equals printed page.  
**Audit tier:** exact printed NPC identity, selected statblock numbers, feat and talent lines; **NOT** V2 mechanical legality, Actor ownership, or importer integration.  
**Local-only:** No GitHub writes, Foundry Actor or compendium changes.

## Closeout status

The **17 newly reviewed organic NPC statblocks** extend the cumulative Clone Wars ledger from 21 to **38/58 provisional census entries**. The 21 existing records and their 315 source-grant references are unchanged. The complete printed 58-record crosswalk has not been performed; 20 remaining is relative to the *inherited* provisional count, not an exhaustive sourcebook certification.

| # | Printed NPC | Printed statblock page(s) | CL | HP | Feat clauses | Talent clauses | Expanded refs |
|---:|---|---:|---:|---:|---:|---:|---:|
| 22 | ARC Trooper | 148 | 8 | 51 | 8 | 4 | 15 |
| 23 | Clone Assassin | 148 | 8 | 63 | 9 | 4 | 15 |
| 24 | Clone Blaze Trooper | 149 | 5 | 43 | 6 | 2 | 12 |
| 25 | Clone Commando | 150 | 8 | 62 | 7 | 2 | 12 |
| 26 | Clone Jet Trooper | 150–151 | 4 | 34 | 6 | 1 | 10 |
| 27 | Clone Naval Officer | 151 | 3 | 19 | 7 | 1 | 9 |
| 28 | Clone Pilot | 151 | 4 | 22 | 7 | 1 | 9 |
| 29 | Clone Fighter Pilot | 152 | 6 | 31 | 8 | 2 | 11 |
| 30 | Clone Scout Trooper | 153 | 2 | 21 | 5 | 0 | 7 |
| 31 | Clone Shadow Trooper | 153 | 7 | 39 | 8 | 4 | 15 |
| 32 | Clone Shocktrooper | 153 | 1 | 14 | 4 | 0 | 6 |
| 33 | Clone Subtrooper | 154 | 2 | 21 | 5 | 0 | 7 |
| 34 | Galactic Marine | 154 | 6 | 45 | 8 | 2 | 14 |
| 35 | Senate Commando | 155 | 5 | 68 | 8 | 2 | 13 |
| 36 | Admiral Wullf Yularen | 156 | 4 | 33 | 6 | 2 | 10 |
| 37 | ARC Trooper Alpha-17 | 156–157 | 10 | 64 | 8 | 5 | 16 |
| 38 | Captain Argyus | 157 | 9 | 94 | 10 | 5 | 18 |

**New grant references:** 199; **cumulative:** 514 = 352 feat + 162 talent refs (from 293 feat and 162 talent printed clauses). **Provisional existing Core UUID links:** 476 (previously 285). **Full Clone Wars/Core compendium lookups pending:** 38 (previously 30). Null means unlooked-up, not proven missing. All V2 grant choice/entitlement/prerequisite validation remains open.

## Printed-source corrections and mechanics separation

- **ARC Trooper p.148 and ARC Trooper Alpha-17 pp.156–157:** These are distinct generic and named statblocks with separate stable source keys. OCR reads the generic trooper's CL as `B` instead of printed 8. Alpha-17's printed **Will 18** corrects OCR **48**. His feats and talents are on p.157, with a statblock beginning p.156. Each has separate printed armor and damage-reduction values.
- **Clone Assassin p.148:** Printed Roman numeral feats are **Dual Weapon Mastery I and II**, **Martial Arts I and II**. Do not turn delay damage, DR 1, or the two-wrist-blade attack configuration into additional owned talents or feats.
- **Clone Blaze Trooper p.149:** **DR 5 against fire only** is a conditional resistance, not unconditional DR 5. Speed 4 and fly 4 are tracked as movement, not grant entitlements. Flamethrower weapon specialization, exotic proficiency, and feat choices retain their printed scopes pending V2 validation.
- **Clone Commando p.150:** The generic source statblock owns **Armored Defense** and **Shoulder to Shoulder**, together with its seven printed base feat clauses. Its additional phrases “and see below” are **not** extra talent/feat names. The printed **five Special Training configurations** (Command, Demolitions/Technical, Field Medicine, Heavy Weapons, Infiltration) are captured in `clone_wars_commando_special_training_variants_20261209.json`. These alternatives must **not** be combined into one generic Actor. Three variant options print an alternate **Ref 24, flat-footed 21**; base is **Ref 21, flat-footed 18**. The printed **Shoulder to Shoulder (6 hp)** and **DR 2** are outside base grant identity and cannot be applied twice.
- **Clone Jet Trooper pp.150–151:** The statblock starts p.150; the remaining feat/talent lines are on p.151 and their expanded grant provenance cites p.151. The EMP grenade launcher is an attack/equipment configuration, not another feat.
- **Clone Naval Officer p.151:** **Threshold 11**, not OCR 17. Its exact class line remains **Nonheroic 6/Noble 1**; CL 3 must not be confused with class levels. Printed grouped Skill Focus/Skill Training scopes are choices requiring V2 verification.
- **Clone Pilot p.151 and Clone Fighter Pilot p.152:** The fighter pilot has **vehicle dodge +1** separately from base **Ref 23**; do not materialize always-on defense from the situational modifier. `Vehicular Combat` and `Vehicular Evasion` are different grant kinds.
- **Clone Scout Trooper p.153:** The printed **Dex 13** corrects OCR Dex 12. The Scout, Shocktrooper and Subtrooper are **pure Nonheroic** and have no printed talents; this is distinct from the mixed-class clone specialist entries.
- **Clone Shadow Trooper p.153:** Its Initiative, Perception and Gather Information reroll text, and the conditional disguised-as-different-species Deception modifier, belong to outcomes/conditional modifiers, not repeat-owned feats or talents. Retain its mixed **Nonheroic 6/Soldier 1/Scout 3/Bounty Hunter 1** track.
- **Galactic Marine p.154:** Printed **Str 12** with **14 in spacetrooper armor**; base ability and equipment-dependent variant are separate. Printed **Tough as Nails** is an owned talent, not another automatically added HP roll.
- **Senate Commando pp.154–155:** Narrative begins p.154, statblock p.155. The printed **hp 68** is missing from OCR. Its `Draw Fire` and `Harm's Way` actions correspond to printed talents but are not separate ownership claims.
- **Admiral Wullf Yularen pp.155–156:** Narrative/portrait on p.155, mechanics on p.156. Printed **Str 10** corrects OCR Str 0. Noble 4 is the class, not Nonheroic 4.
- **Captain Argyus p.157:** Printed **BAB +9** corrects OCR +3. `Triple Crit (blaster rifle)` retains its exact printed rifle choice, and the listed blaster rifle critical multiplier is not an extra owned feat.

## Authoritative files and invariants

- **Current cumulative ledger:** `clone_wars_bookfirst/phase1/SWSE_NPC_Clone_Wars_Source_Grant_Ledger_Tranche_03_20261209.json`
- **Immutable prior ledger:** `clone_wars_bookfirst/phase1/SWSE_NPC_Clone_Wars_Source_Grant_Ledger_Tranche_02_20261209.json` — SHA-256 `58e22c0dc541d363dfa1eb5d621896e002fc46d1fc447c965626bb7475c93dcf`.
- **PDF visual receipts:** `clone_wars_bookfirst/phase1/clone_wars_38_pdf_visual_receipts_20261209.json` (all 21 prior receipts preserved).
- **Source-identity lookup queue:** `clone_wars_bookfirst/phase1/clone_wars_38_lookup_queue_20261209.json`.
- **Print census:** `clone_wars_bookfirst/phase1/clone_wars_38_census_20261209.csv`.
- **Clone Commando alternatives:** `clone_wars_bookfirst/phase1/clone_wars_commando_special_training_variants_20261209.json`.
- **Builder:** `clone_wars_bookfirst/phase1/build_clone_wars_tranche03.py`; **tests:** `test_clone_wars_tranche03.py`, plus immutable tranche01/02 suites.
- **Printed source PDF SHA-256:** `3c1f085b17f5c9e7288dcd1e1141279a61fc914ce7acb9229f6f3d1aa02219e6`; **OCR TXT SHA-256:** `f6862e9650f89b158d14dd6bafc9db733c561dd2d35bfe9c133f00bdf6b93277`. PDFs/TXTs are external sourcebooks and **are not** included in the ZIP.

The source-grant keys are auditing identities, not embedded Foundry Item IDs. Provisional Core links are item identity candidates only, not a claim of legal selection, rank entitlement, effect calculations, or importer functionality. Preserving printed base numbers must not cause V2's statblock-mode Actor to double-apply feat/talent modifiers or conditional gear effects.

## Regression and next continuation

**Offline regression: 564/564 passing**, comprised of Legacy Era **72**, KOTOR **285**, Clone Wars **207**. These tests check source snapshot integrity, provenance, identity, and fail-closed flags, not gameplay legality. Prior 21 Clone Wars source records and their 315 grant references are deep-equal to Tranche_02; all previously archived files except the rolling Markdown and package manifest must remain byte-identical.

**Next:** Continue the named Republic figures, beginning with **Commander Rex (printed p.158)**, then **Mas Amedda (p.159)** and **Sly Moore (p.160)**. After p.160 the Republic droid section begins and must be excluded from the non-droid ledger. Continue following sourcebook chapters in printed order. Reconcile the inherited 58 Clone Wars identities rather than assuming this is the exhaustive print census; keep the Kybuck beast sidecar and KOTOR +4 discrepancy open. **No GitHub push until explicitly authorized.**