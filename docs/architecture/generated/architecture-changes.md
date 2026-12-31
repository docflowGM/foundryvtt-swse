# Architecture changes since the previous published snapshot

Previous source tree `a0bb5f9a0b9fc161…` → `cbeb5389e0112116…`

| Change | Count |
|---|---:|
| Files added | 11 |
| Files removed | 0 |
| Files modified | 4 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 1 / 0 |
| Dependency edges added / removed | 26 / 0 |
| Doctor findings new / resolved | 2 / 0 |

## Files added

- `docs/audits/post-1294/alpha-install-and-fingerprint-2026-12-30.md`
- `docs/audits/post-1294/alpha-readiness-146-status-2026-12-30.md`
- `docs/audits/post-1294/alpha-release-5.0.1-plan-2026-12-30.md`
- `docs/audits/post-1294/alpha-release-5.0.1-system-json.patch`
- `docs/audits/post-1294/alpha-release-asset-upload-checklist.md`
- `docs/audits/post-1294/alpha-smoke-test-5.0.1-2026-12-30.md`
- `scripts/engine/store/requests/gm-request-route.js`
- `scripts/ui/combat/flanking-protection-candidates.js`
- `tests/fc025-gm-request-adapters.test.mjs`
- `tests/fc025-gm-request-route.test.mjs`
- `tests/flanking-protection-candidates.test.mjs`

## Files modified

- `docs/audits/functional-coverage/functional-registry.json`
- `scripts/engine/execution/rules/rule-definitions.js`
- `scripts/engine/execution/rules/rule-enum.js`
- `styles/sheets/v2-concept-sheet.css`

## Directories added

- `scripts/engine/store/requests/`

## Dependency edges added

- `docs/audits/post-1294/alpha-install-and-fingerprint-2026-12-30.md -> docs/INSTALL_AND_UPDATE.md [source-string-reference]`
- `docs/audits/post-1294/alpha-install-and-fingerprint-2026-12-30.md -> packs/beasts.db [source-string-reference]`
- `docs/audits/post-1294/alpha-readiness-146-status-2026-12-30.md -> docs/audits/post-1294/droid-size-followup-fc028-fc144.md [source-string-reference]`
- `scripts/engine/store/requests/gm-request-route.js -> scripts/engine/equipment/intent-fingerprint.js [import:static]`
- `scripts/ui/combat/flanking-protection-candidates.js -> scripts/engine/execution/rules/rule-enum.js [import:static]`
- `scripts/ui/combat/flanking-protection-candidates.js -> scripts/engine/resolution/resolution-context.js [import:static]`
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

- `ORPHAN_CANDIDATE scripts/engine/store/requests/gm-request-route.js`
- `ORPHAN_CANDIDATE scripts/ui/combat/flanking-protection-candidates.js`

