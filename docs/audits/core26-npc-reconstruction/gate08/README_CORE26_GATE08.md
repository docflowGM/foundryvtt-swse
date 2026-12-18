# SWSE Core Rulebook NPCs - Gate 08 physical inventory only

**Pinned repository**: `docflowGM/foundryvtt-swse`, PR #1200 commit `aee4ed9d8f36b4bac50b32bc1e876a86a66df44a`.

**Scope**: 26 Core Rulebook NPC Actor templates. Canonical physical weapon, armor and equipment ownership. Keep existing feats/talents, Force and classes untouched in this stage. No feat/talent/combat execution audit.

**Non-negotiable policy**: one physical weapon = one canonical owned weapon Item. Double Attack, Triple Attack, Rapid Shot, Rapid Strike and similar options come from the owned feat and combat engine; NEVER materialize another weapon or serialize printed attack variants to simulate those options. Virtual unarmed is not an owned Item; only authenticated species-granted natural weapons can remain.

**Included artifacts**:
- `data/CORE26_COMBAT_OWNERSHIP_PLAN.json`: exact source-to-canonical owned inventory plan and unresolved exceptions.
- `data/CORE26_CANONICAL_PHYSICAL_INVENTORY_PLAN.json`: immutable predecessor plan snapshot kept for reproducible delta.
- `data/CORE26_COMBAT_OWNERSHIP_MATRIX.csv`: 26 rows of intended ownership and exceptions.
- `data/CORE26_COMBAT_OWNERSHIP_GATE08_SUMMARY.json`: machine-readable gate summary.
- `tools/build_core26_combat_ownership_plan.py`: deterministic transformation of predecessor source plan, verifies the two missile-quantity resolutions.
- `tools/stage_core26_canonical_inventory.mjs`: guarded read-only-input canonical pack staging (requires verified local pinned checkout).
- `tools/create_gate08_report.py`: deterministic report/matrix generator.
- `tests/test_inventory_gate08.py`: offline synthetic regression fixtures, including no attack-variant Items.
- `CORE26_GATE08_REPORT.md`, `GATE08_TEST_RESULTS.txt`, and the SHA256 manifest.

**Tests**:

```bash
python -m unittest -v tests/test_inventory_gate08.py
```

**Dry-run on exact pinned local repo (when available)**:

```bash
node tools/stage_core26_canonical_inventory.mjs --repo /path/to/pinned/local/repo --dry-run
```

**Stage only into a separate directory (NOT the checked-out repo)**:

```bash
node tools/stage_core26_canonical_inventory.mjs --repo /path/to/pinned/local/repo --output /path/outside/repo/core26-staged
```

Do **not** use `--fixture` on a real repository: it bypasses pinned Git blob hash guards and exists only for isolated test fixtures. The stager refuses output inside the source repo, and does not push/commit/mutate it. All 26 staged Actor records stay in their original `heroic.db` or `nonheroic.db` pack. The tool reports `STAGED_FOR_REVIEW_NOT_APPROVED` while Luke's flight suit and Grievous' armor remain unresolved.

This is a changed-files-only gate package; neither production compendium files nor source images/PDFs are bundled. The prior Gate 06 feat/talent/class/Force item materialization must be separately integrated before claiming all 26 NPCs have V2 ownership parity.
