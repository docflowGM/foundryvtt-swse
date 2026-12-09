# SWSE NPC sourcebook audit — local rolling checkpoint

**Updated:** 2026-12-09  
**Local-only continuation:** No GitHub write, no Foundry Actor mutation  
**Repository:** `docflowGM/foundryvtt-swse`  
**Last known published evidence checkpoint:** `claude/skill-engine-hard-cutover` commit `d1c042cac59c2296811caef3a3108b189c188505` (Legacy closeout, previous conversation)  
**Current working ledgers:** Clone Wars `clone_wars_bookfirst/phase1/SWSE_NPC_Clone_Wars_Source_Grant_Ledger_Tranche_01_20261209.json` (**current active book**); KOTOR `kotor_bookfirst/phase1/SWSE_NPC_KOTOR_Source_Grant_Ledger_Complete_Print_Census_20261209.json` (**closed selected printed-source tier**). Older tranche evidence is retained.

## Scope and source-census baselines

Inherited non-droid NPC population census (not yet reconciled against the four additional KOTOR printed statblocks): **559 across 12 sourcebooks** (482 heroic, 77 nonheroic). The separate droid census of 154 remains excluded. Counts are the existing source-population queue, not claims of exhaustive discovery across every printed publication. These are **book-first evidence reviews**, not V2 mechanic certification or playable Foundry Actor imports.

| Sourcebook | Existing known non-droid NPCs | Status of current work |
|---|---:|---|
| Threats of the Galaxy | 99 | All 99 originally source-captured; 48 deeper mechanics reviews remain; three Swoop Gang Member identity references blocked. Not fully certified. |
| **Legacy Era Campaign Guide** | **76** | **76/76 source-PDF selected fields and feat/talent clauses reviewed**, 2026-12-08 closeout. V2 grant legality pending. |
| **Knights of the Old Republic Campaign Guide** | **70 inherited** | **74/74 observed printed non-droid statblocks PDF-reviewed through p.219** (66 heroic, 8 nonheroic). **Four-record positive census discrepancy pending identity crosswalk**. V2 legality pending. |
| **Clone Wars Campaign Guide** | **58 provisional** | **12/58 inherited-index positions source-reviewed from printed pp.122–130; printed 58-identity census not yet crosswalked.** One Kybuck beast sidecar pending scope decision. |
| Remaining eight sourcebooks | 256 | Prior population census exists; detailed book-first source reconciliation not started here. |

### Cumulative regression status

**The numbered tranche sections following this status page are historical checkpoints; their old "next step" instructions are superseded by the final closeout appended below.**

**Latest, Clone Wars tranche 01:** Clone Wars **62/62**, KOTOR **285/285**, Legacy Era **72/72**, combined **419/419** offline tests pass. KOTOR printed-source closeout remains 74/74 observed with the +4 identity delta unresolved. Historical tranche results below are preserved and superseded by this closeout.


- Legacy Era closeout: **72/72** offline tests pass (rerun on this cumulative local overlay on 2026-12-09).
- Historical Jedi-chapter KOTOR tranche: **55/55** offline tests passed.
- **127/127 at the historical Jedi-chapter checkpoint** (not the current complete-book total). Historical first-10 KOTOR suite: 45/45, preserved in `kotor_bookfirst/checkpoints/2026-12-09-tranche01-10/`.
- The original ten KOTOR records' source identities, numeric fields, raw OCR, printed feat/talent claims, source-grant keys and canonical UUID links remain **byte-equivalent at the field level** in the expanded 16-record ledger.

## Legacy Era — previously completed, preserved here

- **76/76** selected-field PDF visual reviews, original OCR retained.
- **1,200** printed feat/talent source-grant references; **1,194** linked canonical items; **6** genuinely unresolved published talent identities (Disinformation, Shocking Revelation, Band of Brothers, Social Engineering, Squad Fighter, Master Shaper).
- Source evidence, review receipts, normalized OCR corrections, blockers, reconciliation queue, and **72 passing tests** are retained in `legacy_bookfirst_76/phase2/`.
- Legacy is not yet V2 choice, prerequisite, repeatability, entitlement, importer or Foundry-live certified.
- **Guardrail:** `legacy_bookfirst_76/phase2/reconcile_legacy_76.py` was an earlier baseline builder; rerunning it unmodified can reset the completed 76-review status. Treat the final 76 closeout ledger as authoritative.

## KOTOR — historical first 16-source tranche

**PDF:** `SAGA EDITION - Knights of the Old Republic Campaign Guide.pdf`  
**Source PDF SHA-256:** `fd6a61b0ca0d5d8aeec722d033a6652cb23c932f119d4298f523394f96efa419`  
**OCR:** `Knights of the Old Republic Campaign Guide_djvu.txt`  
**OCR SHA-256:** `5f5dbde873d6f221165b516101d8f9c3fd126607f0c31e8beb0f983f9240f163`  
**Printed pagination:** printed page N is PDF zero-based page index N, one-based page N+1.

### All 16 PDF-checked Jedi chapter records

| # | Printed source NPC | Page | CL | HP |
|---:|---|---:|---:|---:|
| 1 | Gray Jedi | 131 | 5 | 53 |
| 2 | Jedi Covenanter | 131 | 7 | 60 |
| 3 | Jedi Shadow | 132 | 10 | 78 |
| 4 | Jedi Battlemaster | 133 | 12 | 89 |
| 5 | Jedi Watchman | 134 | 14 | 123 |
| 6 | Ulic Qel-Droma (Redeemed) | 135 | 17 | 178 |
| 7 | Zayne Carrick (as of the Padawan Massacre) | 136 | 7 | 75 |
| 8 | Lucien Draay | 136 | 15 | 121 |
| 9 | Bastila Shan (Jedi Civil War) | 137 | 17 | 127 |
| 10 | Jolee Bindo (Jedi Civil War) | 138 | 11 | 85 |
| 11 | Juhani (Jedi Civil War) | 139 | 8 | 81 |
| 12 | Vandar Tokare (Dark Wars) | 139 | 17 | 133 |
| 13 | The Jedi Exile (Dark Wars) | 140 | 15 | 113 |
| 14 | Visas Marr (Dark Wars) | 141 | 9 | 79 |
| 15 | Atris (Dark Wars) | 142 | 15 | 115 |
| 16 | Celeste Morne | 142 | 12 | 87 |

Each record includes printed class line, CL, HP, threshold, Reflex, flat-footed, Fortitude, Will, BAB, six ability scores, feat/talent clauses, stable source-grant keys, OCR line offsets and checksums, and PDF review receipt. Raw OCR is retained unmodified; curated printed clauses derive from visual inspection of the actual PDF, not automatic OCR substitution.

### Grant census (for these 16 only)

| Measure | Current count |
|---|---:|
| Printed feat clauses | **154** |
| Printed talent clauses | **108** |
| Expanded feat source-grant refs | **179** |
| Expanded talent source-grant refs | **108** |
| **Total source-grant refs** | **287** |
| Provisional links reused from existing Core compendium identity index | **223** |
| Remaining full canonical lookup tasks | **64** |
| Printed repeat-count/rank candidates | **16** |
| Materialized Actor feat/talent items | **0** |
| V2 mechanically certified grants | **0** |

**Caution on missing links:** The 64 unlinked references are **NOT** 64 proven absent compendium records. This tranche reused a partial, already verified Core identity index; the full *KOTOR* and Core compendium/definition audit remains to be done. Null records are intentionally status `NOT_YET_LOOKED_UP_IN_FULL_KOTOR_AND_CORE_COMPENDIA`.

### Printed-source issues and required decisions

1. **Vandar Tokare p.139:** The book visibly prints Reflex **34**, flat-footed **21**. That difference is mechanically suspicious but this is an immutable printed-source capture. Do not silently correct either value; resolve in later mechanical adjudication.
2. **The Jedi Exile p.140:** `share talent (Battle Analysis)` is a special quality, **not a second source-owned Battle Analysis talent**. The ledger preserves exactly one printed talent claim and stores the shared-action quality separately.
3. **Celeste Morne p.142:** `Sentinel Strike (2)` is retained as one printed repeat/rank candidate. Do not automatically turn the `(2)` into two embedded items or double its mechanical effects. The other repeat candidates are principally `Force Training (2/3)`.
4. **OCR anomalies:** Jedi Watchman's p.134 two-column OCR interleaves unrelated narrative. The printed feat/talent lists were directly inspected. Other normalized examples include `Dual Weapon Mastery I/II/III`, `Martial Arts I`, Ulic's `Djem So` (OCR `Diem So`), and malformed Juhani/Jolee headings. Original OCR and correction notes are retained.
5. **Printed named scopes:** Distinguish `Weapon Proficiency (lightsabers, pistols, ...)` as separate printed scope candidates. `Armor Proficiency (light, medium)` on the Jedi Exile maps to two known Core static variants. All scoped choices remain V2-uncertified.
6. **Species/special abilities:** Visas Marr's `Force sight` and `intuitive initiative` are kept separate from feat/talent ownership; do not automatically materialize duplicate class or species mechanics.

### Historical next tranche — Chapter X: The Sith (completed later)

Continue in printed page order at Sith personnel (around pp.148–150) and then named Sith starting around p.153. Review the next NPCs by the same process, not by OCR order alone. **Do not count page 143's Jedi Covenant shuttle** as a non-droid NPC; it is a starship.

For each new NPC, retain exact printed identity and page (if the statblock crosses pages, store entry-page and statblock-page separately), visually verify selected numeric fields and all feat/talent clauses, preserve raw OCR, expand named scope choices without materializing Actors, reuse only source-certified canonical identity references, and keep unresolved identities fail-closed.

### Reproduction

The compressed local checkpoint contains previous initial census and Legacy source data, all current KOTOR receipts, source-grant ledger, blocked lookup queue, and test scripts. Original copyrighted rulebook PDFs/text are not bundled. To run tests after extracting, point the source directory to the user's original local rulebook files:

```bash
cd legacy_bookfirst_76/phase2
SWSE_NPC_SOURCE_DIR=/path/to/sourcebooks python -m unittest -q test_legacy_76.py test_legacy_76_closeout.py

cd ../../kotor_bookfirst/phase1
SWSE_NPC_SOURCE_DIR=/path/to/sourcebooks python -m unittest -q test_kotor_jedi_chapter.py
```

Do not rerun earlier Legacy baseline reconciliation scripts to rebuild the closed-out ledger. Do not infer that a linked UUID is an already embedded or mechanically functional Actor item.

**Historical state at the initial Jedi tranche:** Legacy 76/76 source-tier closed; KOTOR 16/70 in the inherited 70-record queue. Superseded by the 74-observed KOTOR print closeout at the top and bottom of this document.

---

## 2026-12-09 continuation — KOTOR Sith personnel, tranche 03

**Source-tier progress: KOTOR 26/70; 44 remaining.** New PDF-verified personnel: Sith Trooper, Sith Pilot, Sith Commando (p.148), Sith Officer and Sith Student (p.149), Sith Assassin (p.150), Bladeborn and Sith Mage (p.151), Shadow Hand and Dark Lord of the Sith (p.152).

**Authoritative cumulative KOTOR ledger:** `kotor_bookfirst/phase1/SWSE_NPC_KOTOR_Source_Grant_Ledger_Tranche_03_20261209.json`. The previous Tranche_02 (16 NPCs) remains as an immutable reference. **Prior 16 records, including all source-grant keys and canonical UUID references, are preserved exactly in Tranche_03.** Detailed source receipts and guardrails: `kotor_bookfirst/phase1/KOTOR_SITH_PERSONNEL_TRANCHE_03_REVIEW_20261209.md` and `kotor_26_pdf_visual_receipts_20261209.json`.

### New cumulative counters

- **418** source-grant references (273 feats, 145 talents), from **228 printed feat clauses + 145 printed talent clauses**.
- **334** provisional existing Core item links; **84** refs require a full KOTOR/Core compendium lookup (none proven missing).
- **19** printed repeat/rank candidates; no certified mechanical grants or imported NPC Actor items.
- Pure Nonheroic Sith Trooper, Sith Pilot, Sith Commando have no printed talents. Sith Officer is **mixed**: Nonheroic 6 / Noble 3 / Officer 1, not an all-Nonheroic class track.
- Two-column OCR interleaving on pp.151–152 explicitly recorded; the raw text remains untouched while printed values were visually checked.
- Sith Mage's *Exotic Weapon Proficiency (Sith war sword)* reuses a Core feat UUID **only as an identity candidate**, preserving the unresolved named-weapon scope.
- Shadow Hand's Force Technique and Dark Lord's Force Secret/Force Techniques are **not feats or talents**; saved outside the grant list. Dark Lord's printed **Reflex 23 with Flurry** is preserved separately from base Reflex 28 and flat-footed 27.
- **187/187 offline tests pass**: Legacy Era 72 + KOTOR 115. No GitHub or Actor writes this pass.

### Continuation guardrails

Use the **Tranche_03** ledger for all further KOTOR NPC additions. Do not rerun older builders to overwrite the latest ledger. Confirm the original source PDF and OCR checksums, compare printed pages visually, retain the original OCR and link/choice statuses, and avoid creating Actor items or claiming mechanical certification. Next: the named Sith source statblocks beginning **Exar Kun, printed p.153**. After completing the KOTOR 70/70 source-tier reviews, perform full V2 identity/choice/prerequisite adjudication separately.

---

## 2026-12-09 continuation — KOTOR named characters, tranche 04

**PDF source-review checkpoint: 35/70; 35 remaining.** Visually checked nine new characters across printed pp.153-161: Exar Kun, High Lady Brezwalt III, Darth Revan, Darth Malak, Darth Bandon, Saul Karath, Darth Traya, Darth Sion and Darth Nihilus. This closes out the named Sith/statblock subsection; printed p.161 then shifts to starships, followed by droids, both out of non-droid NPC scope.

**New authoritative ledger:** `kotor_bookfirst/phase1/SWSE_NPC_KOTOR_Source_Grant_Ledger_Tranche_04_20261209.json`. Exact PDF visual receipts: `kotor_bookfirst/phase1/kotor_35_pdf_visual_receipts_20261209.json`. Detailed findings: `kotor_bookfirst/phase1/KOTOR_NAMED_SITH_TRANCHE_04_REVIEW_20261209.md`. **All previous 26 KOTOR records are preserved exactly**, including 418 previously linked/unlinked source-grant references. The first two ledgers and printed receipts remain as immutable historical checkpoints.

### New cumulative measures

- **626 expanded feat/talent source-grant references**: 387 feats, 239 talents, from 322 feat clauses and 239 talent clauses.
- **499 provisional Core UUID links**, 127 refs needing the full Core/KOTOR compendium lookup (**not** proven missing).
- **27 printed repeat/rank candidates**. None is certified for V2 mechanical entitlement or Actor materialization.
- Exar Kun and Darth Traya have alternate Reflex values with Flurry. High Lady Brezwalt III has its own alternate Flurry defense; none overwrites the base number.
- Darth Bandon, Darth Traya and Darth Nihilus have two-page statblocks; the source ledger records entry page, statblock page and statblock-end page separately. Darth Traya's artwork caption is not a second NPC.
- Printed **Armored Defenses** (plural) for Malak, Bandon, Karath and Nihilus remains distinct from the prelinked Core **Armored Defense** until formal source adjudication.
- Saul Karath's `share talent` is a printed special quality, **not** repeated talents to embed. `Dark Side Aberration` for Nihilus is not a class. Force Techniques, Secrets and Powers remain separate from feat/talent ownership.
- **252/252 source-audit offline tests pass**, KOTOR 180/180 + Legacy 72/72. No Foundry live validation, GitHub write, or Actor mutation.

### Next step

Skip the starship and droid entries after p.161. Continue with the **Republic chapter** non-droid personnel (the printed `Republic Navy Admiral` entry is after the opening of that chapter; verify its exact page against the PDF before adding a ledger record). Then proceed with other named Republic NPCs. Do not rebuild from the earlier builders; append to the Tranche_04 ledger.

---

## 2026-12-09 continuation — KOTOR Republic chapter, tranche 05

**Current source-tier progress: KOTOR 47/70; 23 remaining.** Visually checked all twelve Republic personnel and personality statblocks against printed PDF pp.172–179, from Republic Navy Admiral through Atton Rand. This batch comprises the three Navy ranks, Army Brigadier, Army Officer, two Trooper variants, Army Recon Commando, Bao-Dur, Senator Haydel Goravvus, Carth Onasi, and Atton Rand.

**New authoritative cumulative ledger:** `kotor_bookfirst/phase1/SWSE_NPC_KOTOR_Source_Grant_Ledger_Tranche_05_20261209.json`. Supporting receipts `kotor_47_pdf_visual_receipts_20261209.json`, lookup queue `kotor_tranche05_lookup_queue_20261209.json`, and full findings `KOTOR_REPUBLIC_TRANCHE_05_REVIEW_20261209.md`. Previous 35 records and 626 source-grant references, 499 links, and original OCR source evidence are unchanged.

### Cumulative figures

- **805** source-grant references: **515 feats and 290 talents**, from 426 printed feat clauses and 290 talent clauses.
- **649** provisional linked Core UUIDs; **156** records awaiting full canonical KOTOR/Core compendium lookup. Null does **not** mean missing.
- **27** printed repeat/count candidates, none certified for mechanical grants or Actor embedding.
- Offline regression suite **297/297 PASS**: KOTOR 225 + Legacy 72. No GitHub or Actor modifications.

### Decision-sensitive printed-source findings

- Republic Army Recon Commando p.175 literally prints **`untrained 3/scout 7`**; **do not repair** that into Nonheroic class history without formal source adjudication. Printed Stealth +16 is OCR +76.
- Two Republic Troopers are pure Nonheroic without printed talents. Republic Army Trooper p.175 has printed CL 1 but OCR `a`.
- Republic Army Brigadier and Atton Rand have printed **Armored Defenses** plural. Neither may be automatically equated to Core Armored Defense.
- Navy and Army mixed-class officers remain heroic by class history despite their Nonheroic entry levels. `share talent` and `command cover` special qualities are never duplicate owned grants.
- Bao-Dur's cybernetic arm Shield Breaker and remote droid possession remain special/equipment mechanics, not feat/talent source grants. His Flurry-based conditional **attack** is not a defense.
- Senator **Goravvus** is the printed spelling; OCR `Gorawvus` left unchanged in the raw source. Carth Onasi's printed Dual Weapon Mastery I corrects OCR `|`; narrative Commander Carth is not a second NPC.
- Atton Rand's printed conditional Sniper Shot defense **15** is preserved separately without replacing base Ref 20 or flat-footed 17.

### Next batch and guardrails

Start in **Chapter XII: The Mandalorians** and verify the next non-droid personnel and named character statblocks by printed PDF page, not OCR positional assumptions. Retain the same two-layer RAW OCR + PDF-transcribed proof, source-grant keys, scoped choice placeholders, UUID provenance and V2 fail-closed blockers. All 23 remaining KOTOR sources still need selected-tier review. Do not run previous tranche builders against the current authoritative ledger. The current rolling ZIP and manifest supersede earlier rolling ZIPs for local work; historical ledgers remain in the ZIP for provenance.

---

## 2026-12-09 — KOTOR COMPLETE printed-source tier; open source identity census discrepancy

**Final book scan:** **74/74 observed printed non-droid NPC statblocks** reviewed at selected-field and feat/talent clause PDF-source tier, including final Mandalorian and Allies/Opponents entries through Krath Warrior (printed p.219). **Inherited KOTOR population registry expected 70**; **four additional heroic printed statblock records** require an identity-by-identity crosswalk to determine which original 70 index entries are missing, duplicated or defined differently. Do not silently modify the 559-book census. Do not delete four records or promote the provisional 74 observation into a reconciled canonical population count.

**New authoritative cumulative ledger:** `kotor_bookfirst/phase1/SWSE_NPC_KOTOR_Source_Grant_Ledger_Complete_Print_Census_20261209.json`. **New detailed closeout:** `kotor_bookfirst/phase1/KOTOR_COMPLETE_PRINT_SOURCE_REVIEW_20261209.md`. PDF receipts `kotor_complete_pdf_visual_receipts_20261209.json`, print census `kotor_complete_print_census_20261209.csv`, lookup queue `kotor_complete_lookup_queue_20261209.json`, census delta `kotor_population_census_reconciliation_20261209.json`.

**Cumulative KOTOR grant counts:** 671 feat clauses, 417 talent clauses; 824 expanded feat references plus 417 talent references = **1,241**. **993** provisional existing Core identity links; **248** outstanding full Core/KOTOR compendium lookup tasks (**not proven missing**); **28** repeat/rank candidates. **0** mechanically V2-certified grants; **0** Actor items created. All **47 prior KOTOR records and 805 grants preserved exactly**.

**Regression:** KOTOR **285/285**, Legacy Era **72/72**, total **357/357 PASS**. No GitHub or Foundry Actor writes. The original scanned PDF/text sources are not included in the portable ZIP; use `SWSE_NPC_SOURCE_DIR` for local reproduction.

**Required next tasks:** (1) identity crosswalk of 74 observed printed KOTOR records to original 70 index (explicitly adjudicate shared Dob/Del Moomo source block and variants); (2) full compendium UUID reconciliation; (3) V2 choice, repeat, entitlement, prerequisite and statblock override/double-application validation; (4) then begin next book-first source audit. KOTOR book print review is closed only at this evidence tier.

---

## 2026-12-09 continuation — Clone Wars Campaign Guide, Jedi tranche 01 (current)

The next sourcebook in the previously approved descending-population queue is **The Clone Wars Campaign Guide** with a **provisional inherited 58 non-droid NPC identity census**. This pass reviews its first twelve printed Jedi/Service Corps NPC statblocks on **pp.122–130**. The PDF index equals the printed page; original scanned sourcebook and raw OCR text are retained in the user's source directory, not inside the portable ZIP.

**Current progress:** **12/58 provisional inherited roster** (source-selected-fields tier only; no bookwide identity crosswalk). **Kybuck** p.129 is separately observed as a beast statblock, pending a census scope decision. The new ledger contains **90 feat clauses**, **58 talent clauses**, **156 expanded grant references**, **141 provisional Core UUID matches**, and **15 full Core/Clone Wars identity lookups still open**. These open matches are not confirmed missing items. **V2-certified grants: 0; Actor items created: 0.**

**Reviewed characters:** AgriCorps Worker, EduCorps Worker, ExplorCorps Worker, MedCorps Worker, Jedi Archivist, Jedi Healer, Jedi Instructor, Anakin Skywalker, Obi-Wan Kenobi, Yoda, Mace Windu, Ahsoka Tano.

**Source-sensitive guardrails:** Preserve all Service Corps workers' mixed Nonheroic 6/Jedi 1 class history regardless of CL; preserve EduCorps irregular printed feat-choice punctuation and Jedi Instructor compound Knowledge scopes; correct Anakin's PDF `Djem So` from OCR `Diem So`; keep Anakin vehicle dodge +1, Ahsoka conditional Reflex 19, and Yoda Multiattack Proficiency x2 separate from unconditional base stats or automatic duplicate items; do not turn Force Techniques, Force Secrets or species qualities into Talent line items. Kybuck is in a separate beast census sidecar rather than silently included or dropped.

**Authoritative Clone Wars sources:**

- `clone_wars_bookfirst/phase1/SWSE_NPC_Clone_Wars_Source_Grant_Ledger_Tranche_01_20261209.json`
- `clone_wars_bookfirst/phase1/CLONE_WARS_JEDI_TRANCHE_01_SOURCE_REVIEW_20261209.md`
- `clone_wars_bookfirst/phase1/clone_wars_12_pdf_visual_receipts_20261209.json`
- `clone_wars_bookfirst/phase1/clone_wars_12_lookup_queue_20261209.json`
- `clone_wars_bookfirst/phase1/clone_wars_kybuck_beast_sidecar_20261209.json`
- `clone_wars_bookfirst/phase1/test_clone_wars_tranche01.py`

**Regression after adding the next book:** Clone Wars **62/62** + KOTOR **285/285** + Legacy **72/72** = **419/419 passing**. All 95 prior cumulative KOTOR package files were byte-compared to the preexisting ZIP and unchanged before rolling Markdown/package manifest maintenance.

**Next:** Kit Fisto's statblock begins p.130 and continues p.131; continue Nahdar Vebb and Ki-Adi-Mundi, then the remaining Jedi. Reconcile the prior 58 identity census before claiming complete-book population certification. No GitHub or Foundry Actor mutation.