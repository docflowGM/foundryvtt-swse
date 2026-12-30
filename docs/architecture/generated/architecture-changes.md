# Architecture changes since the previous published snapshot

Previous source tree `3427b7588a148f16…` → `ab08e28b67c1010f…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 9 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 4 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/wp23-journal-write-allowlist.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/module-disposition-ledger.json`
- `docs/audits/h1-implementation-queue.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/wp23-ratchet-baseline-proposal.md`
- `docs/audits/wp23-slice1-live-test.md`
- `scripts/engine/store/settlement/foundry-adapters.js`
- `scripts/engine/store/settlement/slot-chain.js`
- `tests/wp23-settlement-chain.test.mjs`

## Dependency edges added

- `tests/wp23-journal-write-allowlist.test.mjs -> scripts/engine/store/settlement/slot-chain.js [import:static]`
- `tests/wp23-journal-write-allowlist.test.mjs -> scripts/engine/store/settlement/slot-chain.js [test-import]`
- `tests/wp23-journal-write-allowlist.test.mjs -> tests/helpers/wp23-sim-world.mjs [import:static]`
- `tests/wp23-journal-write-allowlist.test.mjs -> tests/helpers/wp23-sim-world.mjs [test-import]`

