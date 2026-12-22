# Architecture changes since the previous published snapshot

Previous source tree `11b371cdf087fd01…` → `28b292c07a874e46…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 5 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 4 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files modified

- `scripts/apps/progression-framework/shell/mutation/feat-talent-plan-builder.js`
- `scripts/apps/progression-framework/steps/feat-step.js`
- `scripts/engine/feats/legacy-weapon-proficiency-alias.js`
- `scripts/engine/progression/content/progression-content-authority.js`
- `scripts/engine/progression/utils/levelup-entitlement-manifest.js`

## Dependency edges added

- `scripts/apps/progression-framework/steps/feat-step.js -> scripts/engine/progression/content/progression-content-authority.js [import:static]`
- `scripts/engine/progression/utils/levelup-entitlement-manifest.js -> scripts/engine/feats/legacy-weapon-proficiency-alias.js [import:static]`
- `scripts/engine/progression/utils/levelup-entitlement-manifest.js -> scripts/items/weapon-runtime/proficiency-resolver.js [import:static]`
- `scripts/engine/progression/utils/levelup-entitlement-manifest.js -> scripts/utils/logger.js [import:static]`

