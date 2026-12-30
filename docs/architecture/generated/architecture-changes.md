# Architecture changes since the previous published snapshot

Previous source tree `92ee83193bce6c7c…` → `3eb78c6d9b4bb940…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 7 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 8 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/wp23-unblocked-droid-removal-merge.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/engine/customization/droid-customization-engine.js`
- `tests/customization-bay-foundation-contract.test.mjs`
- `tests/droid-customization-postcondition.test.mjs`
- `tests/helpers/foundry-shim/fakes/actor-engine.fake.mjs`
- `tools/check-droid-installation-write-authority.mjs`

## Dependency edges added

- `tests/wp23-unblocked-droid-removal-merge.test.mjs -> scripts/engine/customization/droid-customization-engine.js [import:dynamic]`
- `tests/wp23-unblocked-droid-removal-merge.test.mjs -> scripts/engine/customization/droid-customization-engine.js [test-import]`
- `tests/wp23-unblocked-droid-removal-merge.test.mjs -> tests/helpers/foundry-shim/fakes/actor-engine.fake.mjs [import:dynamic]`
- `tests/wp23-unblocked-droid-removal-merge.test.mjs -> tests/helpers/foundry-shim/fakes/actor-engine.fake.mjs [test-import]`
- `tests/wp23-unblocked-droid-removal-merge.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp23-unblocked-droid-removal-merge.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp23-unblocked-droid-removal-merge.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp23-unblocked-droid-removal-merge.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

