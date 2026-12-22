# Architecture changes since the previous published snapshot

Previous source tree `28b292c07a874e46…` → `5a05fee39fa43997…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 3 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 6 / 1 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/multiclass-scoped-starting-feats.test.mjs`

## Files modified

- `scripts/engine/feats/legacy-weapon-proficiency-alias.js`
- `scripts/engine/progression/utils/levelup-entitlement-manifest.js`
- `tests/prg-mannequin-parity-stage-c.test.mjs`

## Dependency edges added

- `tests/multiclass-scoped-starting-feats.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/multiclass-scoped-starting-feats.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/multiclass-scoped-starting-feats.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/multiclass-scoped-starting-feats.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/multiclass-scoped-starting-feats.test.mjs -> tests/helpers/pack-shim.mjs [import:static]`
- `tests/multiclass-scoped-starting-feats.test.mjs -> tests/helpers/pack-shim.mjs [test-import]`

## Dependency edges removed

- `scripts/engine/progression/utils/levelup-entitlement-manifest.js -> scripts/items/weapon-runtime/proficiency-resolver.js [import:static]`

