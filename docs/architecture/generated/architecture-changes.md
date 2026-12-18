# Architecture changes since the previous published snapshot

Previous source tree `1310029906039b2e…` → `c052704cecb6900e…`

| Change | Count |
|---|---:|
| Files added | 6 |
| Files removed | 0 |
| Files modified | 3 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 24 / 0 |
| Doctor findings new / resolved | 2 / 4 |

## Files added

- `docs/audits/progression-engine-stabilization.md`
- `scripts/engine/progression/utils/chargen-legality-gate.js`
- `tests/chargen-legality-gate.test.mjs`
- `tests/mentor-survey-l1-alpha-release.test.mjs`
- `tests/progression-mandatory-step-lifecycle.test.mjs`
- `tests/talent-foundation-tree-data-integrity.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `docs/audits/h1-module-disposition-review.md`
- `scripts/apps/progression-framework/progression-entry.js`

## Dependency edges added

- `scripts/apps/progression-framework/progression-entry.js -> scripts/engine/progression/utils/chargen-reconciliation.js [import:static]`
- `scripts/apps/progression-framework/shell/progression-finalizer.js -> scripts/engine/progression/utils/chargen-legality-gate.js [import:dynamic]`
- `scripts/engine/progression/utils/chargen-legality-gate.js -> scripts/engine/progression/feats/chargen-feat-entitlement.js [import:static]`
- `scripts/engine/progression/utils/chargen-legality-gate.js -> scripts/engine/progression/utils/levelup-event-context.js [import:static]`
- `tests/chargen-legality-gate.test.mjs -> scripts/apps/progression-framework/shell/progression-finalizer.js [import:dynamic]`
- `tests/chargen-legality-gate.test.mjs -> scripts/apps/progression-framework/shell/progression-finalizer.js [test-import]`
- `tests/chargen-legality-gate.test.mjs -> scripts/engine/progression/utils/chargen-legality-gate.js [import:dynamic]`
- `tests/chargen-legality-gate.test.mjs -> scripts/engine/progression/utils/chargen-legality-gate.js [test-import]`
- `tests/chargen-legality-gate.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/chargen-legality-gate.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/chargen-legality-gate.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/chargen-legality-gate.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/mentor-survey-l1-alpha-release.test.mjs -> data/mentor-survey/l1.json [source-string-reference]`
- `tests/mentor-survey-l1-alpha-release.test.mjs -> data/mentor-survey/release-manifest.json [source-string-reference]`
- `tests/progression-mandatory-step-lifecycle.test.mjs -> scripts/apps/progression-framework/shell/progression-shell.js [import:dynamic]`
- `tests/progression-mandatory-step-lifecycle.test.mjs -> scripts/apps/progression-framework/shell/progression-shell.js [test-import]`
- `tests/progression-mandatory-step-lifecycle.test.mjs -> scripts/apps/progression-framework/steps/feat-step.js [import:dynamic]`
- `tests/progression-mandatory-step-lifecycle.test.mjs -> scripts/apps/progression-framework/steps/feat-step.js [test-import]`
- `tests/progression-mandatory-step-lifecycle.test.mjs -> scripts/engine/progression/feats/feat-registry.js [import:dynamic]`
- `tests/progression-mandatory-step-lifecycle.test.mjs -> scripts/engine/progression/feats/feat-registry.js [test-import]`
- `tests/progression-mandatory-step-lifecycle.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/progression-mandatory-step-lifecycle.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/progression-mandatory-step-lifecycle.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/progression-mandatory-step-lifecycle.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## New Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-l1-alpha-release.test.mjs`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/progression/utils/chargen-legality-gate.js`

## Resolved Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/progression-card-select-actions.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/progression-completion-reader.test.mjs`
- `IMPORT_OUTSIDE_GRAPH scripts/apps/progression-framework/shell/progression-finalizer.js /systems/foundryvtt-swse/scripts/engine/progression/utils/chargen-legality-gate.js`
- `ORPHAN_CANDIDATE scripts/engine/progression/utils/chargen-reconciliation.js`

