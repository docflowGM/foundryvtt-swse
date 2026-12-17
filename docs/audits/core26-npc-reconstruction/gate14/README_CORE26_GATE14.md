# Gate 14 — read-only Core 26 acquisition/choice ownership package

This package contains an exact 26-identity, 387-entry feature acquisition *projection* and a consolidated Gate 12 + Gate 14 work queue. It is **not** an import-ready compendium migration.

## Usage

From the package root, run:

```bash
python tools/build_gate14.py --out output
python tools/build_gate14_master.py --out output
python -m unittest discover -s tests -p 'test*.py' -v
```

If a checkout at **exact pinned blobs** is available, verify that the canonical feat/talent/choice registry data is unchanged and clone its full real Items into a separate output folder:

```bash
python tools/build_gate14.py --repo /path/to/foundryvtt-swse --out /path/outside-repo/core26-gate14
```

The script fails closed if a source catalog blob or the choice registry differs; there are no silent newer-version fallbacks. Do not point the output folder inside the repository. The projected items still carry unresolved ownership blockers and must not be imported as finished actors.

## Key files

- `CORE26_GATE14_REPORT.md`: interpretation, blockers, source citations and next actions.
- `data/core26_printed_grant_clauses.tsv`: 26 Core source feat/talent line records, compact transcribed read model.
- `data/pinned_canonical_feature_ids.tsv`: 103 source-aware pinned canonical identity choices.
- `data/CORE26_COMBAT_OWNERSHIP_GATE09_PLAN.json`: earlier original physical inventory evidence, copied unchanged.
- `input/CORE26_GATE12_OWNERSHIP_QUEUE.json`: earlier 26-Actor inventory/BAB work queue, copied unchanged.
- `tools/build_gate14.py`: deterministic offline acquisition expansion and canonical Item cloner.
- `tools/build_gate14_master.py`: integrated physical/feature work queue join.
- `output/CORE26_GATE14_FEATURE_OWNERSHIP_INTENTS.json`: full 26-Actor feature acquisition plans; all incomplete.
- `output/CORE26_GATE14_CHOICE_REPEAT_MATRIX.csv`: 387 sortable feature instances.
- `output/CORE26_GATE14_NPC_READINESS.csv`: concise 26-Actor readiness and blockers.
- `output/CORE26_GATE14_MASTER_OWNERSHIP_STATUS.json` and `.csv`: joined Gate 12 physical and Gate 14 feature statuses.
- `output/CORE26_GATE14_METADATA_REVIEW.json`: catalog metadata discrepancies, no mutations.
- `tests/test_gate14.py`: offline invariant tests.

All snapshot IDs and hashes refer to `aee4ed9d8f36b4bac50b32bc1e876a86a66df44a`. No GitHub mutation, compendium write or Foundry runtime certification performed.
