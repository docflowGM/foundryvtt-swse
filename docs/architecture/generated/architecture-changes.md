# Architecture changes since the previous published snapshot

Previous source tree `1117d9e3bbfd1e9a…` → `6304fcc01e8908b1…`

| Change | Count |
|---|---:|
| Files added | 9 |
| Files removed | 0 |
| Files modified | 5 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 1 / 0 |
| Dependency edges added / removed | 14 / 0 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `docs/audits/post-1294/alpha-install-and-fingerprint-2026-12-30.md`
- `docs/audits/post-1294/alpha-readiness-146-status-2026-12-30.md`
- `docs/audits/post-1294/alpha-release-5.0.1-plan-2026-12-30.md`
- `docs/audits/post-1294/alpha-release-5.0.1-system-json.patch`
- `docs/audits/post-1294/alpha-release-asset-upload-checklist.md`
- `docs/audits/post-1294/alpha-smoke-test-5.0.1-2026-12-30.md`
- `scripts/engine/store/requests/gm-request-route.js`
- `tests/fc025-gm-request-adapters.test.mjs`
- `tests/fc025-gm-request-route.test.mjs`

## Files modified

- `scripts/apps/progression-framework/steps/near-human-builder.js`
- `scripts/apps/progression-framework/steps/species-step.js`
- `styles/progression-framework/steps/near-human-builder.css`
- `templates/apps/progression-framework/steps/near-human-work-surface.hbs`
- `tests/wp34a-near-human-portrait.test.mjs`

## Directories added

- `scripts/engine/store/requests/`

## Dependency edges added

- `docs/audits/post-1294/alpha-install-and-fingerprint-2026-12-30.md -> docs/INSTALL_AND_UPDATE.md [source-string-reference]`
- `docs/audits/post-1294/alpha-install-and-fingerprint-2026-12-30.md -> packs/beasts.db [source-string-reference]`
- `docs/audits/post-1294/alpha-readiness-146-status-2026-12-30.md -> docs/audits/post-1294/droid-size-followup-fc028-fc144.md [source-string-reference]`
- `scripts/engine/store/requests/gm-request-route.js -> scripts/engine/equipment/intent-fingerprint.js [import:static]`
- `tests/fc025-gm-request-adapters.test.mjs -> scripts/engine/store/requests/gm-request-route.js [import:dynamic]`
- `tests/fc025-gm-request-adapters.test.mjs -> scripts/engine/store/requests/gm-request-route.js [test-import]`
- `tests/fc025-gm-request-adapters.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/fc025-gm-request-adapters.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/fc025-gm-request-route.test.mjs -> scripts/engine/equipment/equipment-player-request-route.js [import:dynamic]`
- `tests/fc025-gm-request-route.test.mjs -> scripts/engine/equipment/equipment-player-request-route.js [test-import]`
- `tests/fc025-gm-request-route.test.mjs -> scripts/engine/store/requests/gm-request-route.js [import:dynamic]`
- `tests/fc025-gm-request-route.test.mjs -> scripts/engine/store/requests/gm-request-route.js [test-import]`
- `tests/fc025-gm-request-route.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/fc025-gm-request-route.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## New Doctor findings

- `ORPHAN_CANDIDATE scripts/engine/store/requests/gm-request-route.js`

