# Architecture changes since the previous published snapshot

Previous source tree `33c042cc82276fc4…` → `5404c0370e3f7656…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 2 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 12 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/fc063-shortest-live-test.md`
- `tests/fc063-legacy-payout-containment.test.mjs`

## Files modified

- `docs/audits/wp23-foundry-checklist.md`
- `scripts/holonet/subsystems/holonet-messenger-service.js`

## Dependency edges added

- `tests/fc063-legacy-payout-containment.test.mjs -> scripts/engine/store/transaction-engine.js [import:dynamic]`
- `tests/fc063-legacy-payout-containment.test.mjs -> scripts/engine/store/transaction-engine.js [test-import]`
- `tests/fc063-legacy-payout-containment.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/fc063-legacy-payout-containment.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/fc063-legacy-payout-containment.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [import:dynamic]`
- `tests/fc063-legacy-payout-containment.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [test-import]`
- `tests/fc063-legacy-payout-containment.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [import:dynamic]`
- `tests/fc063-legacy-payout-containment.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [test-import]`
- `tests/fc063-legacy-payout-containment.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/fc063-legacy-payout-containment.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/fc063-legacy-payout-containment.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/fc063-legacy-payout-containment.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

