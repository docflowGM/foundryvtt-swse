# SWSE NPC V2 — Threats Notorious identity adjudication

**Date:** 2026-12-08  
**Scope:** Source-evidence-only correction for the three previously blocked `Notorious` talent identity links in the 44-NPC Threats ledger.  
**Source baseline:** `SWSE_NPC_Threats_V2_Feat_Talent_Source_Grant_Ledger_20261208(2).json`  
**Repository authority:** `docflowGM/foundryvtt-swse`, `main`, commit `560490975e8e71635d80c7b4492155d57f97bf89`. **No GitHub write or Foundry mutation.**

## Identity disposition

**Result: all three source-printed Notorious entries map to Core | Infamy | Notorious** — canonical talent item `Compendium.foundryvtt-swse.talents.Item.09744041cdcc9e22`. This is not the distinct Core | Bounty Hunter | Notorious item `Compendium.foundryvtt-swse.talents.Item.c67cbd59abd1cc53`. The two talents have equivalent printed benefit text but are separate tree-scoped identities.

| Threats NPC | Printed page | Printed progression | Resolved tree | UUID suffix |
|---|---:|---|---|---|
| Crime Lord | 25 | Noble 7 / Scoundrel 2 / Crime Lord 3 | Infamy (Crime Lord) | `09744041cdcc9e22` |
| Black Sun Vigo (Rodian) | 26 | Soldier 6 / Scoundrel 1 / Crime Lord 7 | Infamy (Crime Lord) | `09744041cdcc9e22` |
| Hutt Crime Lord | 27 | Noble 5 / Scoundrel 2 / Crime Lord 4 | Infamy (Crime Lord) | `09744041cdcc9e22` |

**Evidence:** Threats source TXT class/statblock passages at ~2336–2375, 2465–2535, 2632–2666; Core Rulebook TXT distinguishes Bounty Hunter tree `Notorious` at ~19632–19662 from Infamy `Notorious` at ~19921–19950. The already committed `docs/audits/talent-phase-3d-identity-adjudication.md`, §1, independently establishes both IDs and explicitly lists Crime Lord actors, including the Rodian Vigo and Hutt Crime Lord, under Infamy. The uploaded Threats PDF's SHA-256 matches the original source ledger's `sourcePdfSHA256` (`63e62aa5acca70469b22a957c4e72a0a099d57fa99f7023a915ed5f584d1d62f`).

### Changed fields (only the three target talent grants)

- `canonicalItem`: `null` → the Infamy UUID/item ID.
- `candidateCanonicalItems`: two unresolved alternatives → `[]` after deterministic adjudication.
- `linkStatus`: `AMBIGUOUS_UUID_DO_NOT_MATERIALIZE` → `UUID_LINKED_FOR_LATER_MATERIALIZATION`.
- `openIssues`: remove `two_notorious_talents_require_tree_authority` only.
- Per-NPC `summary` and top-level `totals`: increment linked references by 3, decrement identity-blocked references by 3.

The baseline candidate lists, raw text, all other grants, all flags and original identity evidence are preserved in the original file. This edit does **not** change `foundryEmbeddedItemCreated: false` or `v2ChoiceAndRuntimeCertified: false`.

## Post-change totals

| Measure | Before | After |
|---|---:|---:|
| Full-statblock Threats NPCs | 44 | **44** |
| Printed feat clauses | 352 | **352** |
| Printed talent clauses | 211 | **211** |
| Expanded feat grant refs | 429 | **429** |
| Expanded talent grant refs | 211 | **211** |
| Total refs | 640 | **640** |
| Canonical UUID-linked refs | 637 | **640** |
| Blocked **identity** links | 3 | **0** |
| Embedded Actor Items created in this work | 0 | **0** |
| Runtime-certified grants in this work | 0 | **0** |

Independent baseline-to-output / readback verifier: **8,718 passing assertion evaluations** over two complete passes, including all 44 source identities, all 640 grant records, unchanged source/statblock data, and unchanged runtime-certification flags. This was a new targeted QA pass, not a rerun of the original historical 3,449-assertion suite.

## Critical importer boundary confirmed against `main`

`scripts/engine/import/npc-template-importer-engine.js` currently builds lightweight imported feat/talent reference Items in `_createFeatItem` and `_createTalentItem`, with `playModeReference: true`. A feat's structured choice may be copied from a name, but **the inspected importer does not clone source-identified canonical compendium feat/talent documents by UUID**. In contrast, existing V2 NPC progression work already uses `ProgressionFinalizer`/`ActorEngine`, with the statblock-vs-progression guard. Treat reference-item creation and real ability ownership as distinct features; do not promote the ledger to runtime certification.

### Remaining stage gates (NOT resolved by 640/640 UUID links)

- **241 choice-bearing references** require actual V2 choice validation (`233` feat, `8` talent). Most frequent: Weapon Proficiency `112`, Skill Training `48`, Skill Focus `44`, Weapon Focus `16`, Double Attack `9`, Weapon Specialization `6`, and others. Counts are references, not necessarily distinct choices or failures.
- **10 ambiguous generic-vs-scoped talent representations** across six NPCs remain flagged. Confirm tree and choice authority before deciding which representation is materialized; never create both.
- **13 printed Force Training repetitions** require correct copy/selection and granted Force-power handling. Their printed counts must not be confused with power lists.
- **3 printed numeric talent counts** (`Demolitionist`, `Attract Minion`, `Lightsaber Defense`) plus **4 Sneak Attack damage-rank statements** need separate repeatability/rank resolution, not blind item duplication.
- **1 compound Skill Training clause** expands into two scoped intents, with legality unsettled; **1 Tech Specialist provenance** conflict and **17 printed alias links** are preserved as evidence (not an invitation to rewrite source text).
- **Crime Lord p.25 skill-line discrepancy:** printed Persuasion line says an Intimidate reroll must take the second result, while Core Infamy Notorious permits keeping the better result. **Do not silently overwrite the printed skill line or declare effect reconciliation certified**; adjudicate that interaction during importer/runtime acceptance.
- **55 additional known Threats NPCs** still need full-statblock transcription (`44/99` complete). The historical selected-field pass of 559 known non-droid NPCs is separate and does not certify all their full mechanics.

## Next V2 refactor pass

1. **Read-only choice + repeatability preflight:** for every source grant, resolve the canonical UUID in the current V2 pack; route scope through `FeatChoiceResolver` and the equivalent talent authority; classify each as `VALIDATED`, `SOURCE_ONLY`, or `BLOCKED` with exact reason. Reject name-only ambiguity, unexpected invalid selection, and UUID/blob drift.
2. **Transactional statblock materialization:** extend the existing NPC template importer, not a parallel NPC engine. Clone each validated canonical item, persist source UUID and printed scope/rank/quantity provenance, use existing `ActorEngine` operations and rollback; refuse partial success. Preserve the `statblock` calculation mode and do not recompute printed attacks/defenses from class levels.
3. **Effect double-counting policy and tests:** assert that importing a feat/talent does not double-apply a printed attack bonus, while actual owned actions/passive permissions work. Test statblock mode and progression-mode conversion separately.
4. **Additional source capture:** continue the remaining 55 Threats full-statblocks before claiming Threats coverage, then extend to other books and separately handle droids.
5. **Foundry v13 acceptance:** new NPC, imported NPC, statblock Play Mode, progression conversion/revert, selected choices, repeating feats, attack/defense interaction, and no duplicate ownership. Offline tests are not live Foundry certification.

**Boundary:** This pass makes three canonical item identities deterministic. It is not an actor import, a rules-text rewrite, or a production code change.