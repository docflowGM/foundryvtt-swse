# Architecture changes since the previous published snapshot

Previous source tree `5ea1ab7907ebb8ad…` → `c575ff2b8bedd461…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 5 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 6 / 1 |
| Doctor findings new / resolved | 1 / 7 |

## Files added

- `tests/mentor-archetype-connection-integrity.test.mjs`

## Files modified

- `docs/audits/architecture-remediation-tracker.md`
- `scripts/engine/mentor/index.js`
- `scripts/engine/mentor/mentor-decision-logger.js`
- `scripts/engine/suggestion/ArchetypeAffinityEngine.js`
- `scripts/mentor/mentor-reflective-dialog.js`

## Dependency edges added

- `scripts/engine/mentor/index.js -> docs/audits/architecture-remediation-tracker.md [source-string-reference]`
- `scripts/engine/mentor/mentor-decision-logger.js -> docs/audits/architecture-remediation-tracker.md [source-string-reference]`
- `tests/mentor-archetype-connection-integrity.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/mentor-archetype-connection-integrity.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/mentor-archetype-connection-integrity.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/mentor-archetype-connection-integrity.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `scripts/engine/mentor/index.js -> scripts/engine/mentor/mentor-decision-logger.js [import:reexport]`

## New Doctor findings

- `IMPORT_EXPORT_MISMATCH scripts/engine/mentor/mentor-decision-logger.js:20 calculateIntensity`

## Resolved Doctor findings

- `IMPORT_EXPORT_MISMATCH scripts/engine/mentor/index.js:19 INTENSITY_LEVEL_LIST`
- `IMPORT_EXPORT_MISMATCH scripts/engine/mentor/index.js:19 calculateIntensity`
- `IMPORT_EXPORT_MISMATCH scripts/engine/mentor/index.js:19 filterValidFactors`
- `IMPORT_EXPORT_MISMATCH scripts/engine/mentor/index.js:19 isValidAtom`
- `IMPORT_EXPORT_MISMATCH scripts/engine/mentor/mentor-decision-logger.js:17 calculateIntensity`
- `IMPORT_EXPORT_MISMATCH scripts/engine/suggestion/ArchetypeSuggestionIntegration.js:14 flattenArchetypes`
- `IMPORT_EXPORT_MISMATCH scripts/mentor/mentor-reflective-dialog.js:6 SWSEFormApplicationV2`

