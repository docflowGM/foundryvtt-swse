# Architecture changes since the previous published snapshot

Previous source tree `7b43172b3c6e2b1d…` → `3ac532a752444f01…`

| Change | Count |
|---|---:|
| Files added | 12 |
| Files removed | 0 |
| Files modified | 5 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 1 / 0 |
| Dependency edges added / removed | 32 / 0 |
| Doctor findings new / resolved | 4 / 1 |

## Files added

- `docs/audits/l1-strict-mode-investigation.md`
- `docs/audits/proposed-amendment-wp03-fc001-damage-receipt.md`
- `docs/audits/proposed-amendment-wp23-transaction-integrity.md`
- `docs/audits/wp23-ratchet-baseline-proposal.md`
- `docs/audits/wp23-slice1-live-test.md`
- `scripts/engine/store/settlement/foundry-adapters.js`
- `scripts/engine/store/settlement/settlement-service.js`
- `scripts/engine/store/settlement/slot-chain.js`
- `tests/helpers/wp23-sim-world.mjs`
- `tests/wp23-journal-write-allowlist.test.mjs`
- `tests/wp23-settlement-chain.test.mjs`
- `tests/wp23-settlement-gate.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-ledger.json`
- `data/audits/architecture-census/implementation/ratchet-baseline.json`
- `docs/audits/h1-implementation-queue.md`
- `scripts/core/settings.js`
- `scripts/engine/store/transaction-engine.js`

## Directories added

- `scripts/engine/store/settlement/`

## Dependency edges added

- `docs/audits/post-1294/wave20/agent20-transaction-dependency-map.md -> docs/audits/proposed-amendment-wp23-transaction-integrity.md [source-string-reference]`
- `docs/audits/proposed-amendment-wp03-fc001-damage-receipt.md -> data/audits/phase-5c-ratchet/protected-combat-contracts.json [source-string-reference]`
- `scripts/engine/store/settlement/foundry-adapters.js -> scripts/core/document-api-v13.js [import:static]`
- `scripts/engine/store/settlement/foundry-adapters.js -> scripts/engine/store/settlement/slot-chain.js [import:static]`
- `scripts/engine/store/settlement/foundry-adapters.js -> scripts/governance/actor-engine/actor-engine.js [import:static]`
- `scripts/engine/store/settlement/settlement-service.js -> scripts/engine/equipment/equipment-executor-lease.js [import:static]`
- `scripts/engine/store/settlement/settlement-service.js -> scripts/engine/store/settlement/foundry-adapters.js [import:static]`
- `scripts/engine/store/settlement/settlement-service.js -> scripts/engine/store/settlement/slot-chain.js [import:static]`
- `scripts/engine/store/settlement/slot-chain.js -> docs/audits/proposed-amendment-wp23-transaction-integrity.md [source-string-reference]`
- `scripts/engine/store/transaction-engine.js -> scripts/engine/store/settlement/settlement-service.js [import:static]`
- `tests/wp23-journal-write-allowlist.test.mjs -> scripts/engine/store/settlement/slot-chain.js [import:static]`
- `tests/wp23-journal-write-allowlist.test.mjs -> scripts/engine/store/settlement/slot-chain.js [test-import]`
- `tests/wp23-journal-write-allowlist.test.mjs -> tests/helpers/wp23-sim-world.mjs [import:static]`
- `tests/wp23-journal-write-allowlist.test.mjs -> tests/helpers/wp23-sim-world.mjs [test-import]`
- `tests/wp23-settlement-chain.test.mjs -> scripts/engine/store/settlement/slot-chain.js [import:static]`
- `tests/wp23-settlement-chain.test.mjs -> scripts/engine/store/settlement/slot-chain.js [test-import]`
- `tests/wp23-settlement-chain.test.mjs -> tests/helpers/wp23-sim-world.mjs [import:static]`
- `tests/wp23-settlement-chain.test.mjs -> tests/helpers/wp23-sim-world.mjs [test-import]`
- `tests/wp23-settlement-gate.test.mjs -> scripts/engine/equipment/equipment-executor-lease.js [import:dynamic]`
- `tests/wp23-settlement-gate.test.mjs -> scripts/engine/equipment/equipment-executor-lease.js [test-import]`
- `tests/wp23-settlement-gate.test.mjs -> scripts/engine/store/settlement/foundry-adapters.js [import:dynamic]`
- `tests/wp23-settlement-gate.test.mjs -> scripts/engine/store/settlement/foundry-adapters.js [test-import]`
- `tests/wp23-settlement-gate.test.mjs -> scripts/engine/store/settlement/settlement-service.js [import:dynamic]`
- `tests/wp23-settlement-gate.test.mjs -> scripts/engine/store/settlement/settlement-service.js [test-import]`
- `tests/wp23-settlement-gate.test.mjs -> scripts/engine/store/transaction-engine.js [import:dynamic]`
- `tests/wp23-settlement-gate.test.mjs -> scripts/engine/store/transaction-engine.js [test-import]`
- `tests/wp23-settlement-gate.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp23-settlement-gate.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp23-settlement-gate.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp23-settlement-gate.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/wp23-settlement-gate.test.mjs -> tests/helpers/wp23-sim-world.mjs [import:dynamic]`
- `tests/wp23-settlement-gate.test.mjs -> tests/helpers/wp23-sim-world.mjs [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/equipment/equipment-executor-lease.js`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/store/settlement/foundry-adapters.js`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/store/settlement/settlement-service.js`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/store/settlement/slot-chain.js`

## Resolved Doctor findings

- `ORPHAN_CANDIDATE scripts/engine/equipment/equipment-executor-lease.js`

