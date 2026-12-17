# Architecture changes since the previous published snapshot

Previous source tree `f5cfb48d0c718a46…` → `97ffd3cf0748d6d6…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 1 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 2 / 0 |
| Doctor findings new / resolved | 9 / 9 |

## Files added

- `tests/architecture-context-doctor-import-classification.test.mjs`

## Files modified

- `tools/architecture-context/doctor.mjs`

## Dependency edges added

- `tests/architecture-context-doctor-import-classification.test.mjs -> tools/architecture-context/doctor.mjs [import:static]`
- `tests/architecture-context-doctor-import-classification.test.mjs -> tools/architecture-context/doctor.mjs [test-import]`

## New Doctor findings

- `ARCHIVED_EVIDENCE_IMPORT docs/audits/galactic-profiles-v3-audit-scripts/droid-install-projection.mjs ../scripts/domain/droids/droid-initial-installation-service.js`
- `ARCHIVED_EVIDENCE_IMPORT docs/audits/galactic-profiles-v3-audit-scripts/droid-install-projection.mjs ./helpers/foundry-shim/globals.mjs`
- `ARCHIVED_EVIDENCE_IMPORT docs/audits/galactic-profiles-v3-audit-scripts/droid-install-projection.mjs ./helpers/foundry-shim/register.mjs`
- `ARCHIVED_EVIDENCE_IMPORT docs/audits/transaction-integrity/repro/repro-tx11-follower-contract.mjs /systems/foundryvtt-swse/scripts/apps/progression-framework/adapters/follower-mutation-transaction.js`
- `IMPORT_OUTSIDE_GRAPH tests/architecture-layer-ratchet.test.mjs ../tools/architecture-census/layers.mjs`
- `IMPORT_OUTSIDE_GRAPH tests/feat-mechanical-matrix-current.test.mjs ../tools/architecture-census/feat-mechanical-matrix.mjs`
- `IMPORT_OUTSIDE_GRAPH tests/feat-rules-coverage-model.test.mjs ../tools/architecture-census/feat-mechanical-matrix.mjs`
- `IMPORT_OUTSIDE_GRAPH tests/flag-namespace-canonical.test.mjs ../tools/architecture-census/flag-namespace.mjs`
- `INTENTIONAL_SPEC_IMPORT tests/contract-gap-specs/ext10-persistent-conditions.spec.mjs /systems/foundryvtt-swse/scripts/engine/conditions/persistent-conditions.js`

## Resolved Doctor findings

- `BROKEN_IMPORT docs/audits/galactic-profiles-v3-audit-scripts/droid-install-projection.mjs ../scripts/domain/droids/droid-initial-installation-service.js`
- `BROKEN_IMPORT docs/audits/galactic-profiles-v3-audit-scripts/droid-install-projection.mjs ./helpers/foundry-shim/globals.mjs`
- `BROKEN_IMPORT docs/audits/galactic-profiles-v3-audit-scripts/droid-install-projection.mjs ./helpers/foundry-shim/register.mjs`
- `BROKEN_IMPORT docs/audits/transaction-integrity/repro/repro-tx11-follower-contract.mjs /systems/foundryvtt-swse/scripts/apps/progression-framework/adapters/follower-mutation-transaction.js`
- `BROKEN_IMPORT tests/architecture-layer-ratchet.test.mjs ../tools/architecture-census/layers.mjs`
- `BROKEN_IMPORT tests/contract-gap-specs/ext10-persistent-conditions.spec.mjs /systems/foundryvtt-swse/scripts/engine/conditions/persistent-conditions.js`
- `BROKEN_IMPORT tests/feat-mechanical-matrix-current.test.mjs ../tools/architecture-census/feat-mechanical-matrix.mjs`
- `BROKEN_IMPORT tests/feat-rules-coverage-model.test.mjs ../tools/architecture-census/feat-mechanical-matrix.mjs`
- `BROKEN_IMPORT tests/flag-namespace-canonical.test.mjs ../tools/architecture-census/flag-namespace.mjs`

