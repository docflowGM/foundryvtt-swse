# NPC reconstruction: full evidence index

**Purpose:** Let Claude ingest all currently GitHub-accessible non-droid NPC reconstruction work before proposing a clean rebuild of the NPC compendiums. **The production compendiums are not authorized for mutation by this index.**

## Entry point

Read [`CLAUDE_START_HERE.md`](CLAUDE_START_HERE.md) and follow its imperative instructions. The machine-readable archive-member catalog is [`NPC_AGGREGATION_CATALOG.json`](NPC_AGGREGATION_CATALOG.json).

## All currently preserved source sets

| Evidence set | Git location | What it contains | Boundary |
|---|---|---|---|
| Phase 0–3 / Tranche 04 | `checkpoints/2026-12-07-phase3-tranche04/` | 125 archived text/data/scripts, initial 559-record census, source review queues and QA | Historical selected-field source audit |
| Legacy Era | `checkpoints/2026-12-08-legacy-era-source-closeout/` | 37 archived files, 76/76 print-reviewed identities, feat/talent clause records, 6 unresolved talent links | Source audit, not runtime |
| Multi-book rolling archive / Threats 48 | `checkpoints/2026-12-11-threats-48-deep-source-pass/` | 322 manifest-listed archive members across Core, Clone Wars, Force Unleashed, Galaxy at War, Galaxy of Intrigue, Jedi Academy, KOTOR, Legacy, Rebellion, Scum, Threats and Unknown Regions | Historical sources overlap; do not double-count |
| Threats 99 reconciliation | `checkpoints/2026-12-11-threats-99-v2-preflight/` | 99 identities, readiness matrix, unresolved 32-source queue, 14 matching candidates, 6 same-name level conflicts | No V2 Actor certification |
| Core Rulebook 26 | `../core26-npc-reconstruction/` | Gates 08–15, **75-file prior push**, 26-NPC ownership and Force/language manifests, tests and handoff | No real Actors imported |
| Recovered local reports and ledgers | `library-recovered/` | **70 readable historical documents** from earlier local work: Core Gate 05, 26-Actor fixtures, offline backcheck, Phase 0–3 reports, 559 census inputs, sourcebook audits and identity ledgers | Library text export, not byte-identical raw ZIPs |

**Access note:** Original PDFs and OCR corpus remain with the user's project, not this Git repository. Some historic local ZIP artifacts could not be exported as raw bytes. Their names and resulting gaps are documented below; do not claim those archives are present.

## Key counts and unresolved gates

- Historical non-droid census: **559** (482 Heroic, 77 Nonheroic), plus **154 droid identities explicitly excluded from the non-droid pipeline** and owned by the separate droid refactor. Historical counts are not proof of final pack population.
- Legacy Era: 76/76 selected source-grant source reviews; 6 printed talent identities unresolved.
- Threats: 99 known source identities; historical 44 and new 48 detailed subsets overlap, yielding **67 distinct** with expanded evidence, **32** lacking that tier; 14 template matching candidates and 6 same-name level conflicts.
- Core: 26/26 source identities; 387 feat/talent ownership intents (274 feats / 113 talents); 64 physical weapons, 12 armor, 55 equipment claims; 14 Force Training feat instances / 60 power instances; 5 Linguist feats / 17 additional language slots.
- Core unresolved: 10 immediate Gate 14 ownership blockers, 11 Gate 15 occurrence-level reviews (aliases, unnamed languages, atypical ID), and Vader / Grievous printed BAB discrepancies. **Zero real V2 Actor runtime certifications**.

## Canonical technical contracts

1. Published NPC statblock owns the class levels, abilities, feat/talent choices and repeated acquisitions, skills, weapons, armor, equipment, Force-power uses, languages and special exceptions. Preserve printed source disagreement with evidence rather than silently repairing it.
2. Derived numbers are calculated by the *shared* V2 authorities used for player characters. Do not fabricate modifiers to match print or develop an independent NPC combat calculation pipeline.
3. One physical weapon corresponds to one owned weapon Item. Multiple attack options are not duplicate Items; unattested selections are not invented.
4. Entity identity and item UUID must be source-proven and runtime-hydratable; a name match alone is not certification. Preserve every same-name variant and duplicate-identification conflict.
5. Droids remain in their independently governed audit/refactor lane; do not import them into the non-droid 559 cohort to reach an arbitrary total.
6. Only rebuild non-production staging ledgers/manifests now; final compendium mutation and Foundry V13 acceptance require separate review/authorization.

## Missing exact raw historical artifacts

The following *priority* ZIPs were located in the project's file Library, but raw-byte materialization failed and therefore **the ZIPs themselves have not been uploaded**. See [`NPC_LIBRARY_ZIP_DISCOVERY.json`](NPC_LIBRARY_ZIP_DISCOVERY.json) for the wider historical ZIP filename/size discovery census:

- `SWSE_Core_26_NPC_V2_Offline_Certification_Checkpoint_01_20261211.zip`
- `SWSE_Core_26_NPC_V2_Offline_Certification_Checkpoint_02_DELTA_20261211.zip`
- `SWSE_Core_26_NPC_V2_Offline_Certification_Checkpoint_03_DELTA_20261211.zip`
- `SWSE_Core_26_NPC_V2_Offline_Certification_Checkpoint_04_DELTA_20261211.zip`
- `SWSE_Core_26_NPC_V2_Comprehensive_Offline_Backcheck_Delta_20261211.zip`
- `SWSE_Core26_V2_Choice_Minions_Integration_Gate05_20261211.zip`
- `SWSE_NPC_Mechanical_Phase_3_Tranche_05_20261208.zip`
- `SWSE_NPC_Threats_V2_UUID_Grant_Adaptation_Complete_20261208.zip`

Library text recovery succeeded for the Core Gate 05 report, Core 26 acceptance fixtures, earlier Core mechanical certification ledger, Core comprehensive backcheck report, and numerous historical NPC/sourcebook ledgers and QA reports. Their exported content resides in `library-recovered/`. There is also an older large Threats V2 feat/talent source-grant ledger whose Library read failed; treat it as a distinct unresolved raw-byte recovery and check whether committed book-first sources already supply equivalent evidence.

## Claude deliverables

First write a **reproducible compendium-wide source/pack crosswalk** and a **per-NPC evidence-tier / readiness matrix**; reconcile all overlapping archives by printed source identity, sourcebook/page and edition, not just display name. Publish conflict, unresolved ownership, unresolved same-name identity, missing-source, and missing-code-authority ledgers. Crosswalk the actual current heroic/nonheroic/npc packs and NPC importer/adapter/derived systems against the audited material. Do not rewrite production packs in this first step.

Read the mandatory repository policy in `CLAUDE.md`, including Architecture Context Graph v4 and orphan preservation, before changing any code.