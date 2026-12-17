# SWSE V2 — Context Graph Usage and Architecture Handoff

**Type:** Developer-only index/query tool. **Status:** Functional implementation delivered as changed-files patch; Node fixture tests passed. **Not validated against a full local repository checkout or Foundry world in the packaging environment.**

## Why it exists

Reduce repetitive, broad repository browsing during SWSE Foundry v13 V2 work, while preserving the principle that mechanical facts and mutation authorities have one canonical source. Code context retrieval is **navigation**, not a new authority.

Existing trusted inputs: `tools/architecture-census/build-census.mjs`, `data/audits/architecture-census/`, `docs/architecture/ARCHITECTURE.md`, `docs/architecture/v2-contracts/`, and `CLAUDE.md`.

**The pinned `f734b4d3` architecture census is historical** and must not be presented as a fresh description of current `main`. The context utility generates a fresh `--current` census in the temporary directory and checks the current Git commit and worktree fingerprint on every query.

## Commands to run from the SWSE repo root

```powershell
node tools/architecture-context/cli.mjs build
node tools/architecture-context/cli.mjs query --query "drag and drop weapon to hand" --max-tokens 2000
node tools/architecture-context/cli.mjs impact --file scripts/engine/inventory/InventoryEngine.js
node tools/architecture-context/cli.mjs diagram --query "equipment hand slot" --out "$env:TEMP\swse-graph.mmd"
node --test tests/architecture-context.test.mjs
```

See `tools/architecture-context/README.md` for all options, expected output, and restrictions.

## Agent handoff rule

> Before a substantial SWSE code task, refresh or verify the graph index and run a small task-specific query. Follow its paths to the **real current source** and read any relevant V2 contract. For updates to a canonical authority, also run an impact query. Do not assume static imports, literal UI attributes, or name matches prove runtime execution or legality. Do not modify rules based on graph inference. Keep the context report small rather than pasting a full graph or all source files into the prompt.

## Why this is not added automatically to `CLAUDE.md`

`CLAUDE.md` contains standing owner rulings and is not modified by this patch. After verifying the tool in the owner's local clone, the owner may add the above short instruction to their root `CLAUDE.md` or preferred agent runbook. No existing project rules are superseded.

## Independent acceptance checks after extraction

1. `node --test tests/architecture-context.test.mjs` passes in the user's local Node environment.
2. `build` returns a current commit hash and census inventory, without touching pinned audit files or production code.
3. `stats` reports fresh index and a count of imported graph edges.
4. Query for equipment retrieves equipment workspace/inventory/governance leads and links the B-EQP contract. If it does not, tune **retrieval ranking** only, not production code.
5. `impact` on a real canonical engine shows plausible consumers and tests, with accurate confidence warnings.
6. `query --action selector:data-eqw-place` returns literal template/handler candidates if the current source contains them.
7. Change one tracked source file and confirm the subsequent query reports a stale index; `--refresh` restores a fresh state.
8. Confirm `--format json` gives machine-readable output even with `--refresh`.
9. Verify output size and retrieval quality empirically for progression, equipment, and Holopad tasks before adding hooks or new database infrastructure.

**No PR, merge, or production mutation has been performed by this handoff.**


## v2 — automatic refresh-on-use (2026-12-17)

The CLI now performs the equivalent of `build --current` automatically whenever a normal `query`, `impact`, `diagram`, or `stats` request finds a missing/stale external cache. Git HEAD, staged changes and actual bytes for modified/untracked working-tree paths participate in freshness checking; the same path can be edited repeatedly without accidentally reusing a stale graph. It also refuses to certify a build if repository contents change during generation.

- `node tools/architecture-context/cli.mjs query --query "weapon hand equip"` now auto-indexes on first use and after changes.
- `--refresh` always forces a rebuild, even with a fresh index.
- `--no-auto-refresh` restores fail-closed behavior without building, for repeatable snapshot debugging.
- `--baseline` and `--census-dir` deliberately **do not** auto-update.
- No daemon, scheduled process, Git hook or production system changes are needed. This is **lazy refresh**, triggered on next use, **not** continuous watching.
- This implementation was tested in offline fixtures; the full SWSE Git checkout requires on-machine validation.

The existing architecture-census generator remains the sole authority for architecture facts. The context graph remains a retrieval index, not a runtime-certification source.

## v3 addendum — Architecture Doctor and optional safe import corrections

The repository context graph now includes `tools/architecture-context/doctor.mjs`, `repair.mjs`, a `doctor` and `repair` command in `cli.mjs`, a dedicated `tests/architecture-context-doctor.test.mjs`, and the separate documentation at `docs/architecture/SWSE-CONTEXT-GRAPH-DOCTOR.md`.

- Before working on multi-module changes, run `node tools/architecture-context/cli.mjs doctor` if import/export health or orphaned code is relevant to the task.
- Use `doctor --format json` to produce a machine-readable, prioritized worklist. This list is **not an authorization to delete or rewrite**.
- On a clean isolated branch, optional `repair --apply-safe` corrects only uniquely resolvable extensionless ESM imports. There is **no autonomous orphan deletion** or named-export rewriting. No code modification without this explicit opt-in.
- The graph refreshes automatically on use when source changes; after safe repairs, the next read triggers refresh.
- All new findings are static, unverified leads unless separately verified through source inspection and runtime tests. Preserve existing V2 authority and rules boundaries.
- Do not add PR gates blindly: first audit any high-priority diagnostic findings and baseline false positives.

## v4 addendum — Self-updating repository skeleton

The graph now also generates a **Git-based file/folder skeleton** through `tools/architecture-context/skeleton.mjs` and the `skeleton` CLI command. It uses the **same refresh-on-use cache and Git fingerprint** as the query engine, so any subsequent query or skeleton request after a change refreshes the complete file list and directory tree. It adds five cache artifacts (full JSON/CSV/Markdown and prior-snapshot delta JSON/Markdown). This is inventory only, separate from the existing historical architecture census. See `SWSE-CONTEXT-GRAPH-SKELETON.md` and `SWSE-CONTEXT-GRAPH-CLAUDE-HANDOFF-v4.md`. Do not invent reachability or mechanically delete orphans based on this physical map.
