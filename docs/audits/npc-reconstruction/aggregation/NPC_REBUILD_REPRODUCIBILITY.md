# NPC rebuild — reproducibility (Phase A)

Evidence baseline: `origin/audit/npc-core26-gates08-15` @ `6673c896cfdf132434ae581ea3c06395631570cb`, merged into this branch on top of `origin/main` @ `7e0257752175111774abecbf886f4e44310e4cc4`.

```bash
node tools/npc-rebuild/build-source-to-pack-census.mjs --scratch <scratch-dir>          # regenerate
node tools/npc-rebuild/build-source-to-pack-census.mjs --scratch <scratch-dir> --check  # fail on drift
node --test tests/npc-source-to-pack-census.test.mjs
```

- Archives are extracted only into `--scratch`; nothing is written to `packs/` or `data/`.
- Archive SHA-256 is checked against `NPC_AGGREGATION_CATALOG.json`. The rolling (Threats-48) archive has **no archive-level hash recorded anywhere in Git**; it is verified member-by-member against its own `ROLLING_PACKAGE_MANIFEST_THREATS48_20261211.json` (322 files; the 323rd extracted file is not manifest-listed and is reported in `memberCheck.extractedNotInManifest`).
- Output is deterministic (sorted keys, no timestamps).
- Source identity = `bookId|pPrintedPage|slug(name)[|variantSpecies][|tlTextLine]`, independent of array order. Positional IDs (`heroic-${index}`) used by `NPCTemplateDataLoader` are not source identities.
- Source population = tranche04 `SWSE_NPC_Heroic_Rolling.json` + `SWSE_NPC_Nonheroic_Rolling.json` (559). Later ledgers are joined for evidence tier only; superseded snapshots are retained as refs, not discarded.
