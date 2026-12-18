# Core 26 Gate 09 — changed-files patch

This ZIP contains only **new or changed files**, relative to the Gate 08 package. It is **not** a standalone replacement for the complete SWSE repository or the preceding Gate 08 data plan.

## Prerequisite

Apply the uploaded Gate 08 package first; its `data/CORE26_COMBAT_OWNERSHIP_PLAN.json` is intentionally reused unchanged by Gate 09's deterministic builder.

Pinned Git reference: `aee4ed9d8f36b4bac50b32bc1e876a86a66df44a`.

## Build and verify

From repository root:

```powershell
python tools/build_core26_gate09_plan.py
python -m unittest discover -s tests -p "test_inventory_gate08.py" -v
python -m unittest discover -s tests -p "test_inventory_gate09.py" -v
```

Strict SHA dry run against a local checkout at the pinned commit:

```powershell
node tools/stage_core26_canonical_inventory.mjs --repo "C:\Users\Owner\Documents\GitHub\foundryvtt-swse" --manifest "data/CORE26_COMBAT_OWNERSHIP_GATE09_PLAN.json" --dry-run
```

Stage to a **separate output outside the repository**, not to `packs/`:

```powershell
node tools/stage_core26_canonical_inventory.mjs --repo "C:\Users\Owner\Documents\GitHub\foundryvtt-swse" --manifest "data/CORE26_COMBAT_OWNERSHIP_GATE09_PLAN.json" --output "C:\Users\Owner\Documents\core26-stage-gate09"
```

`--fixture` is allowed **only** on isolated synthetic test fixtures, never real repository input.

## Not yet ready for production compendium import

- Luke's ordinary Flight Suit is correctly owned, but the pinned canonical Item still lacks its published +1 Fortitude metadata.
- Grievous's seven categories of cyborg systems need V2 installed-component construction, including unique +8 armor.
- Eight source-authentic mounted attachments are relationship *intents*, not completed installations.
- Feat/talent/class/Force item rematerialization from Gate 06 has not been merged.
- No Foundry live runtime testing is represented.

The stager will correctly mark the output `STAGED_FOR_REVIEW_NOT_APPROVED` until these are closed. It never edits the input repository or auto-commits.
