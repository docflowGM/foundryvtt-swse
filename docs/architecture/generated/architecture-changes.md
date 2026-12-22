# Architecture changes since the previous published snapshot

Previous source tree `11b371cdf087fd01…` → `e3a2ddc933f73806…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 7 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 7 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files modified

- `scripts/apps/progression-framework/shell/active-step-computer.js`
- `scripts/apps/progression-framework/shell/progression-finalizer.js`
- `scripts/apps/progression-framework/steps/feat-step.js`
- `scripts/engine/progression/feats/feat-choice-resolver.js`
- `scripts/engine/progression/feats/feat-shape.js`
- `scripts/engine/progression/utils/levelup-finalization-audit.js`
- `scripts/engine/progression/validation/finalization-prerequisite-validator.js`

## Dependency edges added

- `scripts/apps/progression-framework/shell/active-step-computer.js -> scripts/engine/progression/feats/feat-shape.js [import:static]`
- `scripts/apps/progression-framework/shell/progression-finalizer.js -> scripts/engine/progression/feats/feat-shape.js [import:static]`
- `scripts/engine/progression/feats/feat-choice-resolver.js -> scripts/engine/progression/feats/feat-shape.js [import:static]`
- `scripts/engine/progression/feats/feat-choice-resolver.js -> scripts/engine/progression/utils/class-resolution.js [import:static]`
- `scripts/engine/progression/feats/feat-choice-resolver.js -> scripts/engine/skills/SkillRules.js [import:static]`
- `scripts/engine/progression/utils/levelup-finalization-audit.js -> scripts/engine/progression/feats/feat-shape.js [import:static]`
- `scripts/engine/progression/validation/finalization-prerequisite-validator.js -> scripts/engine/progression/feats/feat-shape.js [import:static]`

