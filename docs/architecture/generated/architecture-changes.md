# Architecture changes since the previous published snapshot

Previous source tree `078c780ba19788be…` → `610d7f540e608c4d…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 0 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 37 / 1 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/galactic-profile-final-correctness-pass.md`
- `tests/galactic-profile-final-correctness.test.mjs`
- `tests/galactic-profile-manual-equivalence.test.mjs`

## Dependency edges added

- `tests/galactic-profile-final-correctness.test.mjs -> data/canonical/weapons.json [source-string-reference]`
- `tests/galactic-profile-final-correctness.test.mjs -> scripts/apps/progression-framework/shell/progression-finalizer.js [import:dynamic]`
- `tests/galactic-profile-final-correctness.test.mjs -> scripts/apps/progression-framework/shell/progression-finalizer.js [test-import]`
- `tests/galactic-profile-final-correctness.test.mjs -> scripts/apps/progression-framework/shell/session-storage.js [import:dynamic]`
- `tests/galactic-profile-final-correctness.test.mjs -> scripts/apps/progression-framework/shell/session-storage.js [test-import]`
- `tests/galactic-profile-final-correctness.test.mjs -> scripts/engine/progression/feats/feat-grant-entitlement-resolver.js [import:dynamic]`
- `tests/galactic-profile-final-correctness.test.mjs -> scripts/engine/progression/feats/feat-grant-entitlement-resolver.js [test-import]`
- `tests/galactic-profile-final-correctness.test.mjs -> scripts/engine/progression/profile/galactic-profile-apply.js [import:dynamic]`
- `tests/galactic-profile-final-correctness.test.mjs -> scripts/engine/progression/profile/galactic-profile-apply.js [test-import]`
- `tests/galactic-profile-final-correctness.test.mjs -> scripts/engine/progression/profile/galactic-profile-compiler.js [import:dynamic]`
- `tests/galactic-profile-final-correctness.test.mjs -> scripts/engine/progression/profile/galactic-profile-compiler.js [test-import]`
- `tests/galactic-profile-final-correctness.test.mjs -> scripts/engine/progression/profile/galactic-profile-registry.js [import:dynamic]`
- `tests/galactic-profile-final-correctness.test.mjs -> scripts/engine/progression/profile/galactic-profile-registry.js [test-import]`
- `tests/galactic-profile-final-correctness.test.mjs -> scripts/engine/progression/profile/galactic-profile-service.js [import:dynamic]`
- `tests/galactic-profile-final-correctness.test.mjs -> scripts/engine/progression/profile/galactic-profile-service.js [test-import]`
- `tests/galactic-profile-final-correctness.test.mjs -> tests/helpers/galactic-profile-fixtures.mjs [import:static]`
- `tests/galactic-profile-final-correctness.test.mjs -> tests/helpers/galactic-profile-fixtures.mjs [test-import]`
- `tests/galactic-profile-final-correctness.test.mjs -> tests/helpers/pack-shim.mjs [import:static]`
- `tests/galactic-profile-final-correctness.test.mjs -> tests/helpers/pack-shim.mjs [test-import]`
- `tests/galactic-profile-final-correctness.test.mjs -> tests/helpers/session-harness.mjs [import:static]`
- `tests/galactic-profile-final-correctness.test.mjs -> tests/helpers/session-harness.mjs [test-import]`
- `tests/galactic-profile-final-correctness.test.mjs -> tools/build-galactic-profiles.mjs [import:dynamic]`
- `tests/galactic-profile-final-correctness.test.mjs -> tools/build-galactic-profiles.mjs [test-import]`
- `tests/galactic-profile-manual-equivalence.test.mjs -> scripts/apps/progression-framework/adapters/default-subtypes.js [import:dynamic]`
- `tests/galactic-profile-manual-equivalence.test.mjs -> scripts/apps/progression-framework/adapters/default-subtypes.js [test-import]`
- `tests/galactic-profile-manual-equivalence.test.mjs -> scripts/apps/progression-framework/shell/progression-finalizer.js [import:dynamic]`
- `tests/galactic-profile-manual-equivalence.test.mjs -> scripts/apps/progression-framework/shell/progression-finalizer.js [test-import]`
- `tests/galactic-profile-manual-equivalence.test.mjs -> scripts/engine/progression/profile/galactic-profile-registry.js [import:dynamic]`
- `tests/galactic-profile-manual-equivalence.test.mjs -> scripts/engine/progression/profile/galactic-profile-registry.js [test-import]`
- `tests/galactic-profile-manual-equivalence.test.mjs -> scripts/engine/progression/profile/galactic-profile-service.js [import:dynamic]`
- `tests/galactic-profile-manual-equivalence.test.mjs -> scripts/engine/progression/profile/galactic-profile-service.js [test-import]`
- `tests/galactic-profile-manual-equivalence.test.mjs -> tests/helpers/galactic-profile-fixtures.mjs [import:static]`
- `tests/galactic-profile-manual-equivalence.test.mjs -> tests/helpers/galactic-profile-fixtures.mjs [test-import]`
- `tests/galactic-profile-manual-equivalence.test.mjs -> tests/helpers/pack-shim.mjs [import:static]`
- `tests/galactic-profile-manual-equivalence.test.mjs -> tests/helpers/pack-shim.mjs [test-import]`
- `tests/galactic-profile-manual-equivalence.test.mjs -> tests/helpers/session-harness.mjs [import:static]`
- `tests/galactic-profile-manual-equivalence.test.mjs -> tests/helpers/session-harness.mjs [test-import]`

## Dependency edges removed

- `tests/weapon-production-mixed-resource-ammunition.test.mjs -> data/canonical/weapons.json [source-string-reference]`

