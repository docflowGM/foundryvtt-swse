# Architecture changes since the previous published snapshot

Previous source tree `7293cc0597aa864c…` → `a3ea85444db5cfb0…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 2 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 12 / 0 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `scripts/ui/combat/flanking-protection-candidates.js`
- `tests/flanking-protection-candidates.test.mjs`

## Files modified

- `scripts/engine/execution/rules/rule-definitions.js`
- `scripts/engine/execution/rules/rule-enum.js`

## Dependency edges added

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

## New Doctor findings

- `ORPHAN_CANDIDATE scripts/ui/combat/flanking-protection-candidates.js`

