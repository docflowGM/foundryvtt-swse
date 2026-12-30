# Architecture changes since the previous published snapshot

Previous source tree `906417a0fcacc5d6…` → `3427b7588a148f16…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 6 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 3 / 0 |
| Doctor findings new / resolved | 1 / 1 |

## Files added

- `docs/audits/wp23-ratchet-baseline-proposal.md`

## Files modified

- `data/audits/architecture-census/implementation/ratchet-baseline.json`
- `scripts/core/settings.js`
- `scripts/engine/store/settlement/foundry-adapters.js`
- `scripts/engine/store/settlement/settlement-service.js`
- `scripts/engine/store/settlement/slot-chain.js`
- `tests/wp23-settlement-gate.test.mjs`

## Dependency edges added

- `scripts/engine/store/settlement/settlement-service.js -> scripts/engine/equipment/equipment-executor-lease.js [import:static]`
- `tests/wp23-settlement-gate.test.mjs -> scripts/engine/equipment/equipment-executor-lease.js [import:dynamic]`
- `tests/wp23-settlement-gate.test.mjs -> scripts/engine/equipment/equipment-executor-lease.js [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/equipment/equipment-executor-lease.js`

## Resolved Doctor findings

- `ORPHAN_CANDIDATE scripts/engine/equipment/equipment-executor-lease.js`

