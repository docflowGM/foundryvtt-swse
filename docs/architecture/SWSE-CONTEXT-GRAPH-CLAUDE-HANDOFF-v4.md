# Claude Handoff — Install and Run SWSE Architecture Context Graph v4 + Repository Skeleton

## Assignment

Repo: `docflowGM/foundryvtt-swse`. Platform: Foundry VTT v13 and canonical SWSE V2 framework.

I have prepared a **complete v4 changed-files package** adding a self-refreshing **repository skeleton / full file census** to the existing Architecture Context Graph and Code Health Doctor. Read `tools/architecture-context/README.md` and `docs/architecture/SWSE-CONTEXT-GRAPH-SKELETON.md` in full. **Do the implementation and test work now; you are not being asked to design a new graph system.**

**Goal:** A persistent-on-disk, automatically refreshed physical map of every present Git-tracked and nonignored-untracked file, with paths, directory counts, extensions, sizes, domain hints from the existing architecture census, and a comparison with the preceding snapshot. Minimize token consumption by consulting a compact summary or targeted subtree instead of loading the entire skeleton.

## Installation

1. Verify the actual current branch, HEAD, working tree and existing `tools/architecture-context/` files. Do not assume the previous `main` hash remains current.
2. Extract the supplied **v4 complete package** at the repository root, preserving relative paths. If v3 is already present, the v4 **patch-only** ZIP is also available and preferable; do not apply both.
3. These files are developer tools/docs/tests only. No Foundry runtime source should change. Do **not** overwrite `tools/architecture-census/build-census.mjs`, pinned `data/audits/architecture-census` historical records, `docs/architecture/ARCHITECTURE.md`, `CLAUDE.md`, or domain contracts.
4. If the package differs from local code because someone edited the graph after v3, inspect and reconcile the changes rather than force-overwriting them.

## Run the actual current repository skeleton

From repo root, in PowerShell:

```powershell
node --check tools/architecture-context/cli.mjs
node --check tools/architecture-context/skeleton.mjs
node --test tests/architecture-context.test.mjs tests/architecture-context-doctor.test.mjs tests/architecture-context-skeleton.test.mjs

# Rebuild the full graph, Code Health Doctor inputs, and skeleton from THIS checkout.
node tools/architecture-context/cli.mjs build

# Print compact mall map.
node tools/architecture-context/cli.mjs skeleton

# Print engine department map without flooding model context.
node tools/architecture-context/cli.mjs skeleton --scope scripts/engine --depth 4

# Verify complete machine-readable file inventory in external temp directory.
node tools/architecture-context/cli.mjs skeleton --format json --out "$env:TEMP\swse-skeleton.json"
node tools/architecture-context/cli.mjs skeleton --format csv --out "$env:TEMP\swse-skeleton.csv"

# Show changes from previous skeleton build (first build has no predecessor).
node tools/architecture-context/cli.mjs skeleton --format diff

# Run the existing code health report and a task-context query.
node tools/architecture-context/cli.mjs doctor
node tools/architecture-context/cli.mjs query --query "weapon drag and drop" --max-tokens 1800
```

## Verify refresh behavior

- Record first build counts: total files, directories, tracked files, nonignored untracked files, bytes, most populated domains; inspect generated Markdown, JSON, CSV, and diff artifacts in the external cache reported by the CLI.
- Query again with no changes; confirm the cache metadata timestamp stays unchanged.
- On an **isolated disposable review branch or fixture**, add/edit/rename/remove a harmless test file. Query skeleton again; verify auto-refresh and accurate added/removed/modified/possible-move classifications. Do **not** create test changes on production `main` or delete real code for testing.
- Verify ignored files remain excluded, untracked nonignored files appear but have no invented domain, and symlink/submodule safety checks are honored.
- Ensure ordinary `query`, `impact`, `doctor`, `skeleton` do not edit runtime code or pinned history. `repair --apply-safe` remains a separate explicit action with its prior safety gates.
- Run existing architectural CI/checks as appropriate. A passing fixture test does not certify Foundry runtime behavior.

## Report and Git workflow

Report:
1. Branch, full HEAD, working-tree state, list of installed files and commit/push status.
2. Current real SWSE file and directory counts, top-level folder breakdown, new/untracked count, and source of domain labels.
3. Confirm that output is a **physical directory map**, distinct from V2 source-of-truth mechanics, and that the historical census was not overwritten.
4. First-build benchmark, warm-cache benchmark, and fresh-after-edit benchmark if the checkout permits.
5. Results of all three test suites, syntax checks, and any existing repo validator; list baseline failures separately.
6. Exact output paths for five auto-generated cache artifacts and an example engine-only tree.
7. Any identified limitations and a short proposed future improvement list, **without implementing unrelated repairs**.

Commit and push the **developer-tool files only** on an isolated branch as a draft PR after the tests pass. Do not merge without owner review. Do not edit the game systems or migrate any rules.

## Short instruction for future Claude sessions

> Before investigating a subsystem, run `node tools/architecture-context/cli.mjs query --query "<task>" --max-tokens 1800`. For folder orientation use `node tools/architecture-context/cli.mjs skeleton --scope <directory>`. The graph and skeleton refresh themselves on next use when Git or files change. Use `doctor` for architectural health and check V2 contracts before editing. Never load the 9,000+ file full inventory into context unless the task explicitly requires it; never treat an orphan candidate as safe to delete without runtime verification.

## Analogy for the project owner

The entire repo is a LEGO mall. Each engine is a store. Each JS module, template or data file is a department, counter, or piece of inventory inside that store. The **skeleton** is the mall's up-to-date floor plan and tenant directory (location only). The **graph** is the map of hallways, service tunnels, supply deliveries and control wiring among departments. The **doctor** is building inspection: broken pipes, dead-end corridors, mismatched door connectors, and suspicious vacant spaces. The **V2 contracts** are the building code. The **actual source code and tests** determine how a department operates. None of these maps can replace standing inside the store and checking its real equipment before renovation.
