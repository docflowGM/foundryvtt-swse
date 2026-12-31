# Architecture changes since the previous published snapshot

Previous source tree `8f902660ec9f5163…` → `faf5fd9f688369c8…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 2 |
| Files modified | 0 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 0 / 12 |
| Doctor findings new / resolved | 0 / 1 |

## Files removed

- `scripts/ui/combat/flanking-protection-candidates.js`
- `tests/flanking-protection-candidates.test.mjs`

## Dependency edges removed

- `scripts/ui/combat/flanking-protection-candidates.js -> scripts/engine/execution/rules/rule-enum.js [import:static]`
- `scripts/ui/combat/flanking-protection-candidates.js -> scripts/engine/resolution/resolution-context.js [import:static]`
- `tests/flanking-protection-candidates.test.mjs -> scripts/engine/execution/rules/rule-collector.js [import:dynamic]`
- `tests/flanking-protection-candidates.test.mjs -> scripts/engine/execution/rules/rule-collector.js [test-import]`
- `tests/flanking-protection-candidates.test.mjs -> scripts/engine/execution/rules/rule-enum.js [import:dynamic]`
- `tests/flanking-protection-candidates.test.mjs -> scripts/engine/execution/rules/rule-enum.js [test-import]`
- `tests/flanking-protection-candidates.test.mjs -> scripts/ui/combat/flanking-protection-candidates.js [import:dynamic]`
- `tests/flanking-protection-candidates.test.mjs -> scripts/ui/combat/flanking-protection-candidates.js [test-import]`
- `tests/flanking-protection-candidates.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/flanking-protection-candidates.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/flanking-protection-candidates.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/flanking-protection-candidates.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Resolved Doctor findings

- `ORPHAN_CANDIDATE scripts/ui/combat/flanking-protection-candidates.js`

