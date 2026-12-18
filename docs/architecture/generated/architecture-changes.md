# Architecture changes since the previous published snapshot

Previous source tree `0daeb6680b7b3fa6…` → `5ea1ab7907ebb8ad…`

| Change | Count |
|---|---:|
| Files added | 162 |
| Files removed | 0 |
| Files modified | 1 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 30 / 0 |
| Dependency edges added / removed | 69 / 15 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `docs/audits/core26-npc-reconstruction/README.md`
- `docs/audits/core26-npc-reconstruction/SWSE_Core26_Fresh_Conversation_Handoff_20261216.md`
- `docs/audits/core26-npc-reconstruction/core26-gates08-15-source-bundle.tar.xz`
- `docs/audits/core26-npc-reconstruction/gate08/CORE26_GATE08_REPORT.md`
- `docs/audits/core26-npc-reconstruction/gate08/GATE08_TEST_RESULTS.txt`
- `docs/audits/core26-npc-reconstruction/gate08/README_CORE26_GATE08.md`
- `docs/audits/core26-npc-reconstruction/gate08/SHA256_FILES.json`
- `docs/audits/core26-npc-reconstruction/gate08/data/CORE26_CANONICAL_PHYSICAL_INVENTORY_PLAN.json`
- `docs/audits/core26-npc-reconstruction/gate08/data/CORE26_COMBAT_OWNERSHIP_GATE08_SUMMARY.json`
- `docs/audits/core26-npc-reconstruction/gate08/data/CORE26_COMBAT_OWNERSHIP_MATRIX.csv`
- `docs/audits/core26-npc-reconstruction/gate08/data/CORE26_COMBAT_OWNERSHIP_PLAN.json`
- `docs/audits/core26-npc-reconstruction/gate08/tests/test_inventory_gate08.py`
- `docs/audits/core26-npc-reconstruction/gate08/tools/build_core26_combat_ownership_plan.py`
- `docs/audits/core26-npc-reconstruction/gate08/tools/create_gate08_report.py`
- `docs/audits/core26-npc-reconstruction/gate08/tools/stage_core26_canonical_inventory.mjs`
- `docs/audits/core26-npc-reconstruction/gate09/CORE26_GATE09_REPORT.md`
- `docs/audits/core26-npc-reconstruction/gate09/GATE09_SHA256_FILES.json`
- `docs/audits/core26-npc-reconstruction/gate09/GATE09_TEST_RESULTS.txt`
- `docs/audits/core26-npc-reconstruction/gate09/README_CORE26_GATE09.md`
- `docs/audits/core26-npc-reconstruction/gate09/data/CORE26_COMBAT_OWNERSHIP_GATE09_PLAN.json`
- `docs/audits/core26-npc-reconstruction/gate09/data/CORE26_GATE09_SUMMARY.json`
- `docs/audits/core26-npc-reconstruction/gate09/tests/test_inventory_gate08.py`
- `docs/audits/core26-npc-reconstruction/gate09/tests/test_inventory_gate09.py`
- `docs/audits/core26-npc-reconstruction/gate09/tools/build_core26_gate09_plan.py`
- `docs/audits/core26-npc-reconstruction/gate09/tools/stage_core26_canonical_inventory.mjs`
- `docs/audits/core26-npc-reconstruction/gate10/CORE26_GATE10_CALCULATION_AUTHORITY.md`
- `docs/audits/core26-npc-reconstruction/gate10/tests/core26-calculated-authority.test.mjs`
- `docs/audits/core26-npc-reconstruction/gate10/tools/core26-calculated-authority.mjs`
- `docs/audits/core26-npc-reconstruction/gate11/CORE26_GATE11_BAB_OWNERSHIP_MATRIX.json`
- `docs/audits/core26-npc-reconstruction/gate11/CORE26_GATE11_MATRIX.csv`
- `docs/audits/core26-npc-reconstruction/gate11/CORE26_GATE11_REPORT.md`
- `docs/audits/core26-npc-reconstruction/gate11/build_gate11.py`
- `docs/audits/core26-npc-reconstruction/gate11/test_gate11.py`
- `docs/audits/core26-npc-reconstruction/gate12/CORE26_GATE12_OWNERSHIP_QUEUE.csv`
- `docs/audits/core26-npc-reconstruction/gate12/CORE26_GATE12_OWNERSHIP_QUEUE.json`
- `docs/audits/core26-npc-reconstruction/gate12/CORE26_GATE12_REPORT.md`
- `docs/audits/core26-npc-reconstruction/gate12/build_gate12.py`
- `docs/audits/core26-npc-reconstruction/gate13/core26_gate13/CORE26_GATE13_FEATURE_IDENTITY.json`
- `docs/audits/core26-npc-reconstruction/gate13/core26_gate13/CORE26_GATE13_REPORT.md`
- `docs/audits/core26-npc-reconstruction/gate14/CORE26_GATE14_REPORT.md`
- `docs/audits/core26-npc-reconstruction/gate14/INTEGRITY.json`
- `docs/audits/core26-npc-reconstruction/gate14/README_CORE26_GATE14.md`
- `docs/audits/core26-npc-reconstruction/gate14/data/CORE26_COMBAT_OWNERSHIP_GATE09_PLAN.json`
- `docs/audits/core26-npc-reconstruction/gate14/data/core26_printed_grant_clauses.tsv`
- `docs/audits/core26-npc-reconstruction/gate14/data/pinned_canonical_feature_ids.tsv`
- `docs/audits/core26-npc-reconstruction/gate14/input/CORE26_GATE12_OWNERSHIP_QUEUE.json`
- `docs/audits/core26-npc-reconstruction/gate14/output/CORE26_GATE14_CHOICE_REPEAT_MATRIX.csv`
- `docs/audits/core26-npc-reconstruction/gate14/output/CORE26_GATE14_FEATURE_OWNERSHIP_INTENTS.json`
- `docs/audits/core26-npc-reconstruction/gate14/output/CORE26_GATE14_MASTER_OWNERSHIP_STATUS.csv`
- `docs/audits/core26-npc-reconstruction/gate14/output/CORE26_GATE14_MASTER_OWNERSHIP_STATUS.json`
- `docs/audits/core26-npc-reconstruction/gate14/output/CORE26_GATE14_METADATA_REVIEW.json`
- `docs/audits/core26-npc-reconstruction/gate14/output/CORE26_GATE14_NPC_READINESS.csv`
- `docs/audits/core26-npc-reconstruction/gate14/test-results.txt`
- `docs/audits/core26-npc-reconstruction/gate14/tests/test_gate14.py`
- `docs/audits/core26-npc-reconstruction/gate14/tools/build_gate14.py`
- `docs/audits/core26-npc-reconstruction/gate14/tools/build_gate14_master.py`
- `docs/audits/core26-npc-reconstruction/gate15/CORE26_GATE15_REPORT.md`
- `docs/audits/core26-npc-reconstruction/gate15/README_GATE15.md`
- `docs/audits/core26-npc-reconstruction/gate15/SHA256SUMS.txt`
- `docs/audits/core26-npc-reconstruction/gate15/build-results.json`
- … 102 more

## Files modified

- `tools/architecture-census/build-census.mjs`

## Directories added

- `docs/audits/core26-npc-reconstruction/`
- `docs/audits/core26-npc-reconstruction/gate08/`
- `docs/audits/core26-npc-reconstruction/gate08/data/`
- `docs/audits/core26-npc-reconstruction/gate08/tests/`
- `docs/audits/core26-npc-reconstruction/gate08/tools/`
- `docs/audits/core26-npc-reconstruction/gate09/`
- `docs/audits/core26-npc-reconstruction/gate09/data/`
- `docs/audits/core26-npc-reconstruction/gate09/tests/`
- `docs/audits/core26-npc-reconstruction/gate09/tools/`
- `docs/audits/core26-npc-reconstruction/gate10/`
- `docs/audits/core26-npc-reconstruction/gate10/tests/`
- `docs/audits/core26-npc-reconstruction/gate10/tools/`
- `docs/audits/core26-npc-reconstruction/gate11/`
- `docs/audits/core26-npc-reconstruction/gate12/`
- `docs/audits/core26-npc-reconstruction/gate13/`
- `docs/audits/core26-npc-reconstruction/gate13/core26_gate13/`
- `docs/audits/core26-npc-reconstruction/gate14/`
- `docs/audits/core26-npc-reconstruction/gate14/data/`
- `docs/audits/core26-npc-reconstruction/gate14/input/`
- `docs/audits/core26-npc-reconstruction/gate14/output/`
- `docs/audits/core26-npc-reconstruction/gate14/tests/`
- `docs/audits/core26-npc-reconstruction/gate14/tools/`
- `docs/audits/core26-npc-reconstruction/gate15/`
- `docs/audits/core26-npc-reconstruction/gate15/data/`
- `docs/audits/core26-npc-reconstruction/gate15/output/`
- `docs/audits/core26-npc-reconstruction/gate15/tests/`
- `docs/audits/core26-npc-reconstruction/gate15/tools/`
- `docs/audits/npc-reconstruction/aggregation/`
- `docs/audits/npc-reconstruction/library-recovered/`
- `tools/npc-rebuild/`

## Dependency edges added

- `docs/audits/core26-npc-reconstruction/SWSE_Core26_Fresh_Conversation_Handoff_20261216.md -> data/feat-choice-options.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/SWSE_Core26_Fresh_Conversation_Handoff_20261216.md -> data/force-powers.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/SWSE_Core26_Fresh_Conversation_Handoff_20261216.md -> packs/armor.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/SWSE_Core26_Fresh_Conversation_Handoff_20261216.md -> packs/equipment.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/SWSE_Core26_Fresh_Conversation_Handoff_20261216.md -> packs/feats.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/SWSE_Core26_Fresh_Conversation_Handoff_20261216.md -> packs/forcepowers.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/SWSE_Core26_Fresh_Conversation_Handoff_20261216.md -> packs/heroic.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/SWSE_Core26_Fresh_Conversation_Handoff_20261216.md -> packs/nonheroic.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/SWSE_Core26_Fresh_Conversation_Handoff_20261216.md -> packs/weapons.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate09/CORE26_GATE09_REPORT.md -> packs/equipment.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate10/tests/core26-calculated-authority.test.mjs -> docs/audits/core26-npc-reconstruction/gate10/tools/core26-calculated-authority.mjs [import:static]`
- `docs/audits/core26-npc-reconstruction/gate14/CORE26_GATE14_REPORT.md -> data/feat-choice-options.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate14/CORE26_GATE14_REPORT.md -> packs/feats.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/CORE26_GATE15_REPORT.md -> data/force-powers.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/CORE26_GATE15_REPORT.md -> data/languages.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/CORE26_GATE15_REPORT.md -> packs/feats.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/CORE26_GATE15_REPORT.md -> packs/forcepowers.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/CORE26_GATE15_REPORT.md -> packs/languages.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/data/core26_gate15_verified_catalog_index.json -> data/force-powers.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/data/core26_gate15_verified_catalog_index.json -> data/languages.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/data/core26_gate15_verified_catalog_index.json -> packs/forcepowers.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/data/core26_gate15_verified_catalog_index.json -> packs/languages.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_BLOCKER_LEDGER.json -> data/force-powers.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_BLOCKER_LEDGER.json -> data/languages.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_BLOCKER_LEDGER.json -> packs/forcepowers.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_BLOCKER_LEDGER.json -> packs/languages.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_FORCE_ENTITLEMENTS.json -> data/force-powers.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_FORCE_ENTITLEMENTS.json -> data/languages.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_FORCE_ENTITLEMENTS.json -> packs/forcepowers.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_FORCE_ENTITLEMENTS.json -> packs/languages.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_FORCE_INSTANCES.json -> data/force-powers.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_FORCE_INSTANCES.json -> data/languages.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_FORCE_INSTANCES.json -> packs/forcepowers.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_FORCE_INSTANCES.json -> packs/languages.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_LANGUAGE_ENTITLEMENTS.json -> data/force-powers.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_LANGUAGE_ENTITLEMENTS.json -> data/languages.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_LANGUAGE_ENTITLEMENTS.json -> packs/forcepowers.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_LANGUAGE_ENTITLEMENTS.json -> packs/languages.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_MASTER_QUEUE.json -> data/force-powers.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_MASTER_QUEUE.json -> data/languages.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_MASTER_QUEUE.json -> packs/forcepowers.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_MASTER_QUEUE.json -> packs/languages.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_REPO_DRIFT.json -> data/force-powers.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_REPO_DRIFT.json -> data/languages.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_REPO_DRIFT.json -> packs/forcepowers.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/output/CORE26_GATE15_REPO_DRIFT.json -> packs/languages.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/tests/test_gate15.py -> packs/forcepowers.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/tests/test_gate15.py -> packs/languages.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/tools/build_gate15.py -> data/force-powers.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/tools/build_gate15.py -> data/languages.json [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/tools/build_gate15.py -> packs/forcepowers.db [source-string-reference]`
- `docs/audits/core26-npc-reconstruction/gate15/tools/build_gate15.py -> packs/languages.db [source-string-reference]`
- `docs/audits/npc-reconstruction/CLAUDE_START_HERE.md -> docs/audits/npc-reconstruction/README.md [source-string-reference]`
- `docs/audits/npc-reconstruction/CLAUDE_START_HERE.md -> packs/heroic.db [source-string-reference]`
- `docs/audits/npc-reconstruction/aggregation/NPC_BLOCKER_AND_RULES_DECISION_LEDGER.md -> docs/audits/swse-rules-decisions-pending.md [source-string-reference]`
- `docs/audits/npc-reconstruction/library-recovered/CORE26_GATE09_REPORT.md -> packs/equipment.db [source-string-reference]`
- `docs/audits/npc-reconstruction/library-recovered/CORE26_GATE14_REPORT.md -> data/feat-choice-options.json [source-string-reference]`
- `docs/audits/npc-reconstruction/library-recovered/SWSE_NPC_559_Population_Ranking_and_Legacy_Tranche_01_Handoff_20261208.md -> data/audits/talent-phase-3e-discovery-census.json [source-string-reference]`
- `docs/audits/npc-reconstruction/library-recovered/SWSE_NPC_Canonical_Cutover_Rolling_Audit_v01.md -> data/heroic.json [source-string-reference]`
- `docs/audits/npc-reconstruction/library-recovered/SWSE_NPC_Canonical_Cutover_Rolling_Audit_v01.md -> data/nonheroic-templates.json [source-string-reference]`
- … 9 more

## Dependency edges removed

- `docs/audits/cybernetic-surgery-policy.md -> packs/feats.db [source-string-reference]`
- `docs/audits/feat-bucket-taxonomy-skeleton.md -> packs/feats.db [source-string-reference]`
- `docs/audits/feat-choice-integrity-current-state.md -> packs/feats.db [source-string-reference]`
- `docs/audits/generated/nonheroic-damage-profile-candidates.md -> packs/nonheroic.db [source-string-reference]`
- `docs/audits/item-weapons-phase-2d-force-unleashed-standalone-authority.md -> packs/weapons.db [source-string-reference]`
- `docs/audits/progression-evidence-foundry-v13-acceptance.md -> docs/audits/swse-rules-decisions-pending.md [source-string-reference]`
- `tests/inborn-resilience-defense.test.mjs -> data/feat-choice-options.json [source-string-reference]`
- `tests/phase-5c-canonical-production-negative.test.mjs -> data/feat-choice-options.json [source-string-reference]`
- `tests/talent-phase-3d-review-extras.test.mjs -> packs/heroic.db [source-string-reference]`
- `tests/talent-phase-3e4-repair.test.mjs -> packs/heroic.db [source-string-reference]`
- `tests/talent-phase-3f-normalization.test.mjs -> packs/heroic.db [source-string-reference]`
- `tools/audit-feat-inventory.mjs -> data/feat-choice-options.json [source-string-reference]`
- `tools/populate-force-powers.js -> packs/forcepowers.db [source-string-reference]`
- `tools/validation/validate-content-completeness.mjs -> packs/forcepowers.db [source-string-reference]`
- `tools/validation/validate-content-completeness.mjs.tmp -> packs/forcepowers.db [source-string-reference]`

## New Doctor findings

- `IMPORT_OUTSIDE_GRAPH tests/architecture-census-scope.test.mjs ../tools/architecture-census/scope.mjs`

