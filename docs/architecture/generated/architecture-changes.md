# Architecture changes since the previous published snapshot

Previous source tree `7a8e31460c922590…` → `074dc3f63a64f354…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 7 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 3 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files modified

- `.github/workflows/rolling-system-validation.yml`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/INSTALL_AND_UPDATE.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/build/package-system.js`
- `tests/release-installed-packs-verifier.test.mjs`
- `tools/release/verify-installed-packs.mjs`

## Dependency edges added

- `scripts/build/package-system.js -> tools/release/verify-installed-packs.mjs [import:dynamic]`
- `tools/release/verify-installed-packs.mjs -> tools/lib/compendium-document-id.mjs [import:dynamic]`
- `tools/release/verify-installed-packs.mjs -> tools/release/pack-sources.mjs [import:dynamic]`

