# Architecture changes since the previous published snapshot

Previous source tree `56e8ac611f854695…` → `1c2031d603fa491a…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 5 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 2 / 1 |
| Doctor findings new / resolved | 1 / 0 |

## Files modified

- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `scripts/engine/abilities/ability-execution-coordinator.js`
- `scripts/engine/abilities/passive/published-rule-passive-adapter.js`
- `tests/flanking-prevention-published-creatures.test.mjs`

## Dependency edges added

- `tests/flanking-prevention-published-creatures.test.mjs -> scripts/engine/abilities/ability-execution-coordinator.js [import:dynamic]`
- `tests/flanking-prevention-published-creatures.test.mjs -> scripts/engine/abilities/ability-execution-coordinator.js [test-import]`

## Dependency edges removed

- `scripts/engine/abilities/passive/published-rule-passive-adapter.js -> scripts/engine/execution/rules/rule-definitions.js [import:static]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/abilities/passive/published-rule-passive-adapter.js`

