# Architecture changes since the previous published snapshot

Previous source tree `39cd7450c6ff73ac…` → `6f819b2eddadc79e…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 9 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 51 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/progression-finalizer-force-power-budget.test.mjs`
- `tests/progression-force-training-soldier-entitlement.test.mjs`
- `tools/progression-offline-bench.mjs`

## Files modified

- `data/canonical/feats.json`
- `data/feat-catalog.json`
- `data/generated/canonical-prerequisite-index.json`
- `docs/audits/progression-engine-stabilization.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `packs/feats.db`
- `packs/feats.db.sha256`
- `scripts/data/authority/feat-prerequisite-authority.js`
- `tests/ability-engine-acquisition.test.mjs`

## Dependency edges added

- `docs/audits/swse-rules-decisions-pending.md -> data/generated/canonical-prerequisite-index.json [source-string-reference]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> scripts/apps/progression-framework/shell/progression-finalizer.js [import:dynamic]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> scripts/apps/progression-framework/shell/progression-finalizer.js [test-import]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> scripts/apps/progression-framework/shell/progression-session.js [import:dynamic]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> scripts/apps/progression-framework/shell/progression-session.js [test-import]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> scripts/data/classes-db.js [import:dynamic]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> scripts/data/classes-db.js [test-import]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> scripts/engine/feats/force-training-entitlement-runtime-patches.js [import:dynamic]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> scripts/engine/feats/force-training-entitlement-runtime-patches.js [test-import]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> scripts/engine/progression/content/progression-content-authority.js [import:dynamic]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> scripts/engine/progression/content/progression-content-authority.js [test-import]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> scripts/engine/progression/feats/feat-grant-entitlement-resolver.js [import:dynamic]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> scripts/engine/progression/feats/feat-grant-entitlement-resolver.js [test-import]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> scripts/engine/progression/utils/force-suite-resolution.js [import:dynamic]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> scripts/engine/progression/utils/force-suite-resolution.js [test-import]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> scripts/engine/progression/utils/snapshot-manager.js [import:dynamic]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> scripts/engine/progression/utils/snapshot-manager.js [test-import]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> tests/helpers/recon-fixture.mjs [import:dynamic]`
- `tests/progression-finalizer-force-power-budget.test.mjs -> tests/helpers/recon-fixture.mjs [test-import]`
- `tests/progression-force-training-soldier-entitlement.test.mjs -> scripts/apps/progression-framework/shell/progression-session.js [import:dynamic]`
- `tests/progression-force-training-soldier-entitlement.test.mjs -> scripts/apps/progression-framework/shell/progression-session.js [test-import]`
- `tests/progression-force-training-soldier-entitlement.test.mjs -> scripts/data/classes-db.js [import:dynamic]`
- `tests/progression-force-training-soldier-entitlement.test.mjs -> scripts/data/classes-db.js [test-import]`
- `tests/progression-force-training-soldier-entitlement.test.mjs -> scripts/engine/abilities/AbilityEngine.js [import:dynamic]`
- `tests/progression-force-training-soldier-entitlement.test.mjs -> scripts/engine/abilities/AbilityEngine.js [test-import]`
- `tests/progression-force-training-soldier-entitlement.test.mjs -> scripts/engine/feats/force-training-entitlement-runtime-patches.js [import:dynamic]`
- `tests/progression-force-training-soldier-entitlement.test.mjs -> scripts/engine/feats/force-training-entitlement-runtime-patches.js [test-import]`
- `tests/progression-force-training-soldier-entitlement.test.mjs -> scripts/engine/progression/feats/feat-grant-entitlement-resolver.js [import:dynamic]`
- `tests/progression-force-training-soldier-entitlement.test.mjs -> scripts/engine/progression/feats/feat-grant-entitlement-resolver.js [test-import]`
- `tests/progression-force-training-soldier-entitlement.test.mjs -> scripts/engine/progression/utils/force-suite-resolution.js [import:dynamic]`
- `tests/progression-force-training-soldier-entitlement.test.mjs -> scripts/engine/progression/utils/force-suite-resolution.js [test-import]`
- `tests/progression-force-training-soldier-entitlement.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/progression-force-training-soldier-entitlement.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/progression-force-training-soldier-entitlement.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/progression-force-training-soldier-entitlement.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/progression-force-training-soldier-entitlement.test.mjs -> tests/helpers/recon-fixture.mjs [import:dynamic]`
- `tests/progression-force-training-soldier-entitlement.test.mjs -> tests/helpers/recon-fixture.mjs [test-import]`
- `tools/progression-offline-bench.mjs -> scripts/apps/progression-framework/shell/progression-session.js [import:dynamic]`
- `tools/progression-offline-bench.mjs -> scripts/data/classes-db.js [import:dynamic]`
- `tools/progression-offline-bench.mjs -> scripts/engine/abilities/AbilityEngine.js [import:dynamic]`
- `tools/progression-offline-bench.mjs -> scripts/engine/feats/force-training-entitlement-runtime-patches.js [import:dynamic]`
- `tools/progression-offline-bench.mjs -> scripts/engine/progression/utils/force-suite-resolution.js [import:dynamic]`
- `tools/progression-offline-bench.mjs -> tests/helpers/foundry-shim/globals.mjs [import:dynamic]`
- `tools/progression-offline-bench.mjs -> tests/helpers/foundry-shim/register.mjs [import:dynamic]`
- `tools/progression-offline-bench.mjs -> tests/helpers/recon-fixture.mjs [import:dynamic]`

