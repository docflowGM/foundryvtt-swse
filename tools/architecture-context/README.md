# SWSE V2 — Architecture Context Graph (v3: indexing + diagnostics)

This is a **working task-context retrieval utility** built on the SWSE repository's **existing** architecture census. It does not replace the V2 contracts, rules registries, progression engines, or code itself. The result is a compact list of source files, dependency paths, likely tests, authority documents, and UI action candidates for a specific development request.

**No production Foundry files, game rules, macros, or settings are modified by ordinary queries or audits.** The new opt-in `repair --apply-safe` may change only qualifying local import specifier suffixes, never rules or runtime permissions. There are no new npm/MCP dependencies. Runtime inputs are local files and git. The existing architecture-census generator continues to own the indexing of imports, source metadata, and state-write sites.

## 0. New in v3 — Code Health Doctor

The graph now exposes **orphan candidates, broken imports, possible missing exports, dependency cycles, unused export candidates, unresolved dynamic imports, and unique extensionless ESM imports** without needing to read the full source tree manually.

```powershell
node tools/architecture-context/cli.mjs doctor
node tools/architecture-context/cli.mjs doctor --kind BROKEN_IMPORT
node tools/architecture-context/cli.mjs doctor --kind ORPHAN_CANDIDATE
node tools/architecture-context/cli.mjs doctor --format json --out "$env:TEMP\swse-doctor.json"
node tools/architecture-context/cli.mjs repair           # preview only
```

On a **clean non-main review branch only**, an explicit `repair --apply-safe` permits **unique literal `.js` / `.mjs` extension-appends only**, with syntax checks and rollback on failure. No automated deletion, export renaming, or runtime/actor mutation is ever performed. `doctor` itself is always read-only; normal v2 automatic graph refresh still runs first. See [`docs/architecture/SWSE-CONTEXT-GRAPH-DOCTOR.md`](../../docs/architecture/SWSE-CONTEXT-GRAPH-DOCTOR.md) for precise commands, risks, and the optional CI gate.

**Static-code orphan candidates must not be treated as dead code without live route verification.** Exports can be used by macros, scripts, string paths, and dynamic Foundry registrations that static import graphs miss.

## Installation in your local repository

Extract the provided changed-files ZIP **into the root** of:

```powershell
cd "C:\Users\Owner\Documents\GitHub\foundryvtt-swse"
```

The ZIP contains only files under `tools/architecture-context/`, `tests/`, and this documentation. It does not contain a copy of the full repository.

Required: Node.js (the version used by this Foundry system) and Git. Install the repository's normal development dependencies if its existing census generator needs them. The context query itself uses **only Node standard library APIs**.

## 1. Automatic index updates (v2)

**No manual build is required.** By default, every `query`, `impact`, `diagram`, and `stats` command checks the current Git HEAD and actual changed-file contents against its cached census. If the index is missing or stale, it **rebuilds itself before answering**:

```powershell
node tools/architecture-context/cli.mjs query --query "drag and drop a weapon into a hand"
node tools/architecture-context/cli.mjs impact --file scripts/engine/inventory/InventoryEngine.js
```

This is **refresh-on-use**, not a continuously running background process: changes are picked up on the **next query**. A clean cache is reused without rerunning the expensive full census. Switching branches, pulling a commit, editing a tracked file multiple times without committing, or staging changes will cause the next query to rebuild. The check includes untracked files and staged index changes; however, the existing census indexes **Git-tracked paths**, so newly added source should be `git add`ed before expecting it to appear as a first-class node.

The index stays in an external temporary directory; nothing in the SWSE runtime or pinned historic census is edited. If files change **during** an index build, it refuses to label a mixed snapshot fresh.

To force a rebuild at any time:

```powershell
node tools/architecture-context/cli.mjs build
node tools/architecture-context/cli.mjs query --query "equipment" --refresh
```

For reproducible CI/debug runs, disable automatic rebuilding and fail closed instead:

```powershell
node tools/architecture-context/cli.mjs query --query "equipment" --no-auto-refresh
```

An explicit `--census-dir` or the historical `--baseline` is **never** auto-rebuilt; use `--allow-stale` only when you knowingly want historical reference.

The first cold build may take time because it uses the existing full census; subsequent unchanged queries reuse the cache. **The graph does not update itself while idle**, only on the next CLI request. No file watcher, Windows task scheduler, Git hook, network service, or repository modification is necessary.

## 2. Build a fresh snapshot manually (optional)

```powershell
node tools/architecture-context/cli.mjs build
```

This invokes the repository's existing `build-census.mjs --current` generator and adds a small heuristic UI-action index. Its output and metadata go into a separate folder under your operating system's **temporary directory**. It **does not overwrite** the pinned historic `data/audits/architecture-census/` baseline. The tool rejects a build cache path inside the repo.

You can specify your local repo explicitly from any working directory:

```powershell
node tools/architecture-context/cli.mjs build --repo "C:\Users\Owner\Documents\GitHub\foundryvtt-swse"
```

The build records the checked-out commit and full working-tree status fingerprint. If you modify tracked or untracked files after the build, subsequent normal queries rebuild automatically before answering. Use `--no-auto-refresh` to retain strict refusal instead.

## 3. Query the code graph before starting a task

### Equipment

```powershell
node tools/architecture-context/cli.mjs query --query "drag and drop an owned weapon into a hand slot" --max-tokens 2000 --mermaid
```

### Character creation vs level-up

```powershell
node tools/architecture-context/cli.mjs query --query "level up progression session finalization and duplicate grants" --max-tokens 2500
```

### Vehicle crew

```powershell
node tools/architecture-context/cli.mjs query --query "vehicle crew station assignment pilot gunner actions permission" --max-tokens 2500
```

### Holopad controls

```powershell
node tools/architecture-context/cli.mjs query --query "Holopad sheet minimize window button double click" --max-tokens 1800
```

### UI action / equipment selector

```powershell
node tools/architecture-context/cli.mjs query --action draw-weapon
node tools/architecture-context/cli.mjs query --action selector:data-eqw-place
```

`--action` uses literal template attributes and probable JS handlers. It only finds matches detectable by straightforward source scanning; there may be dynamically computed routes it does not identify. Its edges are explicitly marked **heuristic/static**.

### On-demand rebuild after changes

```powershell
node tools/architecture-context/cli.mjs query --query "equipment" --refresh
```

## 4. Change-impact query

```powershell
node tools/architecture-context/cli.mjs impact --file scripts/engine/inventory/InventoryEngine.js --depth 2
```

Shows transitive reverse importers and likely test callers (up to a capped depth), current-state mutation-site leads if recorded, and the relevant canonical authority document. It **does not** prove a downstream consumer is executed or needs changing.

## 5. Generate diagrams, JSON or saved task context

```powershell
node tools/architecture-context/cli.mjs diagram --query "weapon equipment inventory" --out "$env:TEMP\swse-equipment-graph.mmd"
node tools/architecture-context/cli.mjs query --query "weapon equipment inventory" --format json --out "$env:TEMP\swse-equipment-context.json"
node tools/architecture-context/cli.mjs query --query "weapon equipment inventory" --max-tokens 1800 --out "$env:TEMP\swse-equipment-brief.md"
```

Paste the resulting Markdown brief into Claude or ChatGPT when starting a task, or let a local coding agent run these commands itself. A Mermaid viewer can display the `.mmd` file as a diagram.

**Important:** Save generated reports outside the repository (such as `$env:TEMP`), otherwise their untracked files will correctly invalidate the working-tree fingerprint.

## 6. Check the index

```powershell
node tools/architecture-context/cli.mjs stats
node --test tests/architecture-context.test.mjs
```

If an index was generated before you changed code, normal commands automatically rebuild it; `--no-auto-refresh` makes them fail with an explicit freshness warning instead. For historical examination only, use:

```powershell
node tools/architecture-context/cli.mjs query --baseline --allow-stale --query "equipment"
```

**Never treat a historical index as current implementation authority.** The currently checked-out source, V2 contract documents and owner decisions remain controlling.

## 7. Intended agent workflow

1. Read the small root `CLAUDE.md` / architectural entry point **as normally required**.
2. Run one task-focused `query` (the index self-refreshes on first use or after changes).
3. Inspect the current index SHA/freshness and run targeted `impact` queries as needed; start with a task-focused `query` with a context budget of 1,500–2,500 approximate tokens.
4. Read the returned **canonical contracts first** and the shortlisted source files second.
5. If changing an existing engine, run `impact --file ...` to find potential downstream consumers and tests.
6. Inspect the actual current code, constraints, and behavior before proposing or applying edits.
7. Run the actual tests and live Foundry validation where required. **Do not certify from graph results.**

Suggested small instruction for Claude (optional, do not replace existing `CLAUDE.md`):

> For any multi-file implementation task, run the current SWSE architecture-context query first. Read the relevant V2 contracts and ranked source files; do not load whole directories reflexively. Before changing an authority or mutation path, run `impact` on the target files. The graph is static evidence, not authority or proof of runtime behavior. Refresh when the working tree changes.

## 8. What it indexes

Reuses the existing `tools/architecture-census/build-census.mjs` output:

- Full tracked-file inventory and source symbols from `registry/*.json`.
- Import and re-export links from `import-graph.json`.
- Template string-reference leads where recorded in registry metadata.
- Test associations and import-based test evidence.
- Runtime reachability classifications (**not** absolute proof of dead code).
- Possible document mutation call sites from `state-writers.json` (heuristic receiver classification).
- Registrations (hooks, sheets, sockets) from `registrations.json`, available for future query presentation.
- Additional string-matched UI template actions/selectors from `ui-action-leads.json`, generated in the temporary index.
- Curated **links** to authoritative domain contracts under `docs/architecture/v2-contracts/` (the contracts themselves remain authoritative).

The UI-action index uses two forms of source evidence: `data-action="literal"` and namespaced attributes such as `data-eqw-place`, plus matching literal switch/case, equality or selector expressions in JS. An action-name match can be coincidental. Missing matches do not prove that no handler exists.

## 8. Limits and safety

- **Static graph, not a runtime execution graph.** Dynamic imports, Foundry hooks, anonymous delegates, computed template names and reflection may not be fully traced.
- **Not a second V2 rules engine.** No mechanical data or owner ruling is inferred.
- **No automatic correctness proof.** Affected-file sets are candidates, not guaranteed blast radii.
- **Not full-text semantic search.** It ranks paths, source symbols, domains and graph neighbors. Search relevance is heuristic. Use exact `--file` or `--action` when broad results are insufficient.
- **Context budget is approximate** (conservative character allowance); it is not an Anthropic/OpenAI model tokenizer.
- **Current index is required.** By default the tool fails closed if commit or working-tree fingerprint differs, avoiding silently stale architectural advice.
- **No network or GitHub writes.** The tool is local and read-only except the external temporary cache and optional exported report.
- **No live Foundry tests.** Passing this tool's Node tests certifies the tool's behavior on fixture data, not live SWSE UI/game behavior.

## 9. Source of truth and change scope

This is an **additive development tool**. It neither modifies the original architecture census nor changes `CLAUDE.md`, runtime `index.js`, `system.json`, actor schemas, equipment/progression engines or V2 contracts. Merge it separately from the Playtest Bot, UI microcopy, equipment authorization, and Holopad window controls.

## 8. New in v4 — Self-refreshing repository Skeleton / full file census

The v4 `skeleton` command replaces the need for a manually run Python file-list script. It is a **physical directory and file census**, distinct from the architectural import graph. It records every present tracked and nonignored untracked file and derives all parent directories, basic file details, domain hints, and snapshot-to-snapshot changes. It does not overwrite pinned architectural baseline evidence.

```powershell
# Compact summary and directory tree (default output, safe for Claude context)
node tools/architecture-context/cli.mjs skeleton

# Explore one folder like a department in a mall
node tools/architecture-context/cli.mjs skeleton --scope scripts/engine --depth 4

# Full inventories (always save OUTSIDE the working repository for regular use)
node tools/architecture-context/cli.mjs skeleton --format json --out "$env:TEMP\swse-repo-skeleton.json"
node tools/architecture-context/cli.mjs skeleton --format csv --out "$env:TEMP\swse-repo-skeleton.csv"
node tools/architecture-context/cli.mjs skeleton --format full-md --out "$env:TEMP\swse-repo-skeleton.md"

# Render filenames as a folder tree (can get large)
node tools/architecture-context/cli.mjs skeleton --format tree --depth 4 --include-files

# Current vs preceding rebuilt snapshot
node tools/architecture-context/cli.mjs skeleton --format diff
```

Each refresh of the graph also generates **five files in the external graph cache**: `repo-skeleton.json`, `.csv`, `.md`, and `repo-skeleton-changes.json` / `.md`. Run `skeleton` with no options to see their actual cache paths. Normal graph queries refresh the skeleton as well; an unchanged cache is reused. No daemon or background watcher is needed.

**Boundaries:** Git-tracked + nonignored untracked files only; ignored caches, .git internals, and empty directories are excluded. Symlinks are not followed. `--scope` limits Markdown/tree views, not the stored complete inventory. The `--format diff` report compares successive index builds, not complete Git history. Move detection is only an identical-content **candidate**; it never triggers deletion. No live Foundry behavior is inferred from a filename. Outputting a skeleton into the repo with `--out` is an explicit user choice that dirties Git and triggers refresh; use `$env:TEMP` by default.

For exact output schemas, caveats, verification and Claude handoff, see:
- [`docs/architecture/SWSE-CONTEXT-GRAPH-SKELETON.md`](../../docs/architecture/SWSE-CONTEXT-GRAPH-SKELETON.md)
- [`docs/architecture/SWSE-CONTEXT-GRAPH-CLAUDE-HANDOFF-v4.md`](../../docs/architecture/SWSE-CONTEXT-GRAPH-CLAUDE-HANDOFF-v4.md)

**Privacy:** Nonignored untracked filenames appear in the skeleton. Inspect any exported inventory before publishing it; contents are not copied into the skeleton.
