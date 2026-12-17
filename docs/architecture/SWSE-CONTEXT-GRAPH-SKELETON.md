# SWSE Repository Skeleton — automatic file and folder census (v4)

**Scope:** Developer-only repository inventory. **Does not modify Foundry runtime, mechanics, or the canonical architecture census.** This feature extends the existing `tools/architecture-context/cli.mjs` v3 query / doctor / repair package.

## Why a skeleton exists when we already have an architecture census

The SWSE repository already has:
- `tools/architecture-census/build-census.mjs --current` — deep static code inventory, dependencies, registrations and state-write leads;
- `data/audits/architecture-census/` — **pinned historic** audit evidence, not a perpetually updated production-state snapshot;
- `docs/architecture/ARCHITECTURE.md` and `v2-contracts/` — **governing written architecture**;
- `docs/repo-structure.md` — a **manually written orientation document**, not a guaranteed up-to-date full file list.

The **skeleton** is the missing quick physical map: it lists **every present Git-tracked file and nonignored untracked file**, its relative path, parent directory, extension, basic file type, byte size, and any corresponding existing-census domain/role/reachability hints. Directories are derived from those files with file counts and size totals. It never claims runtime reachability from a filename alone.

No second parser, code-mechanics authority, or Python environment is needed. The existing `build-census.mjs` remains the single source for architectural classifications; the skeleton owns only physical file/directory enumeration.

## Install

Use the complete v4 ZIP for a fresh install, or the v4 changed-files patch if v3 is already installed. Extract the file paths at your repository root (`docflowGM/foundryvtt-swse`). Install no additional packages beyond the Node/Git dependencies of the existing census.

The new code is in `tools/architecture-context/skeleton.mjs`, integrated with `tools/architecture-context/cli.mjs`. All outputs are generated **outside Git by default** in the same OS-temp cache as the graph.

## Run the skeleton

```powershell
# From the SWSE repository root. Automatically refreshes graph and skeleton if needed.
node tools/architecture-context/cli.mjs skeleton

# Show just a subdirectory, its structure, and its immediate counts.
node tools/architecture-context/cli.mjs skeleton --scope scripts/engine --depth 4

# Directory tree only (show individual file names if desired).
node tools/architecture-context/cli.mjs skeleton --format tree --depth 5 --include-files

# Complete, every-file machine-readable JSON or CSV (save OUTSIDE the repository).
node tools/architecture-context/cli.mjs skeleton --format json --out "$env:TEMP\swse-repo-skeleton.json"
node tools/architecture-context/cli.mjs skeleton --format csv --out "$env:TEMP\swse-repo-skeleton.csv"

# Full Markdown inventory of all files and full relative paths.
node tools/architecture-context/cli.mjs skeleton --format full-md --out "$env:TEMP\swse-repo-skeleton.md"

# Changes since the last *rebuild*: added/removed/modified and possible same-content moves.
node tools/architecture-context/cli.mjs skeleton --format diff

# Force full census and skeleton regeneration.
node tools/architecture-context/cli.mjs build

# Guardrail: refuse stale cached data rather than rebuilding automatically.
node tools/architecture-context/cli.mjs skeleton --no-auto-refresh
```

## Automatically produced files

Every full graph refresh creates these **five** inventory artifacts in the external cache:

| File | Contents |
|---|---|
| `repo-skeleton.json` | Every present file, its exact path, size, Git status flags, optional domain and role; every derived directory and summary counts. |
| `repo-skeleton.csv` | Flat per-file export for Excel, diffing, scripts, or filtering. |
| `repo-skeleton.md` | Complete Markdown file table plus summarized directory tree. |
| `repo-skeleton-changes.json` | Machine-readable comparison to the previous cached snapshot. |
| `repo-skeleton-changes.md` | Human-readable adds, removals, modifications, and likely same-content moves. |

`cli.mjs skeleton` **prints a compact summary by default**, with the cache path to these complete reports. This avoids dumping 9,000+ file paths into Claude's context every time. To print individual filenames, use `--format tree --include-files`, to retrieve all rows use `--format json/csv/full-md`, and to see just a department use `--scope`.

### Refresh semantics

`query`, `impact`, `diagram`, `stats`, `doctor`, `repair`, `skeleton`, and `build` share the **same cache and freshness check**. On the next invocation after an edit, pull, branch switch, stage, commit, rename, or new nonignored file, the existing census rebuilds and the skeleton is recreated alongside it. Unchanged runs reuse the cache. This is **refresh-on-use**, not a background watcher, scheduled job, GitHub Action, or daemon.

At build time the tool checks Git HEAD and working-tree contents both before and after collecting facts. It refuses to mark a mixed snapshot fresh if the checkout changed during the build.

### Scope and limitations

- Counts **Git-tracked** files plus **nonignored untracked** working-tree files (including newly created, not-yet-staged files). No `.git` internals or ignored build products. It does not descend into Git submodules or symlink targets; symlinks appear as symlinks.
- Directories are inferred from files; **empty untracked directories** do not exist in Git's index and are not listed.
- `git ls-files` can carry tracked deleted paths, but an absent file is omitted from the *current* snapshot and appears under **Removed** in the diff instead.
- Files present but newly untracked have **no architectural census classification** until Git tracks them and the existing census indexes them. They still appear in the skeleton.
- File moves are **candidate renames only**: exactly one added and one removed path with the same content identity. Identical files with ambiguous matches are left as add/remove, not falsely called moves.
- Diffs compare two **successive graph builds** on a single external cache. They are not an exhaustive Git history report, and the first build has no prior snapshot. Export historical reports before refreshing again if their history matters.
- File size, location and static reachability do **not** prove a file is executed, safe to remove, canonical, or mechanically correct.
- File modifications detected by Git use the existing stage blob ID or working-tree content hash; content transformations such as working-tree line-ending filters can produce conservative false-positive modifications. Treat diffs as navigation leads.
- No production files, pinned architecture audits or `docs/repo-structure.md` are updated automatically. To persist a copy inside the repository, explicitly export with `--out` and then review/commit it; such exports will intentionally mark your working tree dirty and cause a refresh on next graph use. Prefer `$env:TEMP` for normal operation.
- `skeleton` rejects `--baseline`, explicit `--census-dir`, and `--allow-stale`; a physical filesystem inventory is always based on a **verified current checkout**.

## Test and verification

```powershell
node --check tools/architecture-context/cli.mjs
node --check tools/architecture-context/skeleton.mjs
node --test tests/architecture-context.test.mjs tests/architecture-context-doctor.test.mjs tests/architecture-context-skeleton.test.mjs
```

The supplied v4 package was validated against **temporary Git fixture repositories**, including real git status, adding/removing/renaming files, untracked and ignored files, and CLI auto-refresh. A full cold build against the production SWSE Git checkout must be run by Claude/local development to establish real-world performance and accuracy. The packaging environment did not contain your full repository.

## Claude workflow

Start each substantive development task with one **compact** graph query; use `skeleton --scope` only if you need folder orientation; use `doctor` before structural cleanups. Do **not** give the whole full-md/JSON skeleton to Claude by default—the goal is to **spend fewer context tokens**. Find the relevant store/department from the skeleton, then consult the graph for wiring, then read just the source and contracts that matter.

Recommended source order: `CLAUDE.md` and controlling V2 contract > current implementation and tests > graph evidence > directory skeleton. Never reverse this authority order.

**Privacy note:** Nonignored untracked paths may contain filenames you do not intend to publish. The skeleton stores only names/metadata and content identity hashes (not file content), but review any exported JSON/CSV/Markdown before sharing or committing it.
