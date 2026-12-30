# Architecture changes since the previous published snapshot

Previous source tree `5404c0370e3f7656…` → `39846647a59e631e…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 11 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 1 / 0 |
| Dependency edges added / removed | 16 / 0 |
| Doctor findings new / resolved | 2 / 0 |

## Files added

- `scripts/engine/requests/gm-queue-write.js`
- `tests/fc025-attribute-override-honest-queue.test.mjs`
- `tests/fc025-player-queue-refused-honest.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `docs/audits/h1-module-disposition-review.md`
- `scripts/apps/progression-framework/steps/attribute-step.js`
- `scripts/apps/store/resale-ui.js`
- `scripts/apps/store/store-checkout.js`
- `scripts/engine/store/resale-service.js`
- `scripts/engine/store/store-droid-construction.js`
- `scripts/engine/vehicles/vehicle-ammunition-purchase-service.js`
- `tests/fc063-legacy-payout-containment.test.mjs`
- `tests/store-v2-droid-construction.test.mjs`
- `tests/vehicle-universal-phase4e-p51-party-fund-ammunition.test.mjs`

## Directories added

- `scripts/engine/requests/`

## Dependency edges added

- `scripts/apps/store/store-checkout.js -> scripts/engine/requests/gm-queue-write.js [import:static]`
- `scripts/engine/store/resale-service.js -> scripts/engine/requests/gm-queue-write.js [import:static]`
- `scripts/engine/store/store-droid-construction.js -> scripts/engine/requests/gm-queue-write.js [import:static]`
- `scripts/engine/vehicles/vehicle-ammunition-purchase-service.js -> scripts/engine/requests/gm-queue-write.js [import:static]`
- `tests/fc025-attribute-override-honest-queue.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/fc025-attribute-override-honest-queue.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/fc025-player-queue-refused-honest.test.mjs -> scripts/apps/store/store-checkout.js [import:dynamic]`
- `tests/fc025-player-queue-refused-honest.test.mjs -> scripts/apps/store/store-checkout.js [test-import]`
- `tests/fc025-player-queue-refused-honest.test.mjs -> scripts/engine/requests/gm-queue-write.js [import:dynamic]`
- `tests/fc025-player-queue-refused-honest.test.mjs -> scripts/engine/requests/gm-queue-write.js [test-import]`
- `tests/fc025-player-queue-refused-honest.test.mjs -> scripts/engine/store/resale-service.js [import:dynamic]`
- `tests/fc025-player-queue-refused-honest.test.mjs -> scripts/engine/store/resale-service.js [test-import]`
- `tests/fc025-player-queue-refused-honest.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/fc025-player-queue-refused-honest.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/fc025-player-queue-refused-honest.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/fc025-player-queue-refused-honest.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## New Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/fc025-attribute-override-honest-queue.test.mjs`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/requests/gm-queue-write.js`

