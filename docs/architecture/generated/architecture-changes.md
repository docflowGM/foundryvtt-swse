# Architecture changes since the previous published snapshot

Previous source tree `e738144605c16e84…` → `81a4af9a64f0b972…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 5 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 1 / 0 |
| Dependency edges added / removed | 7 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/species-less-actor-repair/README.md`
- `docs/audits/species-less-actor-repair/eq1-species-repair-manifest.json`
- `tests/eq1-species-repair.test.mjs`

## Files modified

- `data/heroic.json`
- `data/nonheroic.json`
- `packs/heroic.db`
- `packs/nonheroic.db`
- `packs/npc.db`

## Directories added

- `docs/audits/species-less-actor-repair/`

## Dependency edges added

- `docs/audits/species-less-actor-repair/README.md -> data/heroic.json [source-string-reference]`
- `docs/audits/species-less-actor-repair/README.md -> data/nonheroic.json [source-string-reference]`
- `docs/audits/species-less-actor-repair/eq1-species-repair-manifest.json -> data/heroic.json [source-string-reference]`
- `docs/audits/species-less-actor-repair/eq1-species-repair-manifest.json -> data/nonheroic.json [source-string-reference]`
- `tests/eq1-species-repair.test.mjs -> data/heroic.json [source-string-reference]`
- `tests/eq1-species-repair.test.mjs -> data/nonheroic.json [source-string-reference]`
- `tests/eq1-species-repair.test.mjs -> docs/audits/species-less-actor-repair/eq1-species-repair-manifest.json [source-string-reference]`

