# SWSE V2 — Architecture Context Graph Doctor (v3)

**Tooling only; no Foundry production code changes.** This extends the already existing `tools/architecture-context/` retrieval tools and the canonical `tools/architecture-census/build-census.mjs` index. It does **not** create another game-engine authority or rewrite the baseline architecture audit.

## What is detected

| Kind | Evidence | Action policy |
|---|---|---|
| `BROKEN_IMPORT` | Unresolved literal import specifier in existing census or scanned source | High priority if a reachable runtime entrypoint. Review actual module and imports before editing. |
| `IMPORT_CASE_MISMATCH` | Possible target path differs in case | Manual review. Avoid cross-platform false positives. |
| `IMPORT_EXPORT_MISMATCH` | `classification: CONFIRMED_STATIC`. The importing module requests a binding that an acorn-parsed target (and its export-star chain) does not provide. JSON modules count as default-export only. | **Review-only.** Static proof that linking would fail if the module loads; not proof the module is ever loaded. |
| `IMPORT_EXPORT_UNVERIFIED` | `classification: UNVERIFIED`. The relationship could not be proven present or absent: named import from a JSON module, unresolved export-star source, incomplete export table, or a file that did not parse as an ES module / acorn unavailable (lexical fallback). | Info only. Never a confirmed mismatch. |
| `ESM_EXTENSIONLESS` | Relative literal import resolves uniquely to a `.js` or `.mjs` module, but omits its extension | May support opt-in extension-only repair on a clean feature branch. |
| `ORPHAN_CANDIDATE` | Runtime module missing a traced reachable import path, test-only reference, or similar | **Never automatically delete.** Reachability is not runtime proof. |
| `UNUSED_EXPORT_CANDIDATE` | Existing census detected exports without static importers | **Never automatically delete.** Public macros/reflection/dynamic callers may use the export. |
| `IMPORT_CYCLE` | Static strongly connected component in the existing census | Architectural inspection lead, not proof of broken runtime. |
| `DYNAMIC_IMPORT_UNRESOLVED` | Dynamic computed import not statically resolved | Informational; not automatically an error. |

The doctor reads current static census artifacts **and** source files from your checkout. It labels source-level export checks as provisional to avoid confusing a lexical scan with a full compiler.

## Installation

Extract the v3 changed-files ZIP over the installed v1 + v2 context graph in the SWSE repository root:

```powershell
cd "C:\Users\Owner\Documents\GitHub\foundryvtt-swse"
```

For first-time installation, extract the **complete v3 bundle** instead.

## Commands

**Get a readable audit (automatically rebuilds a stale index):**

```powershell
node tools/architecture-context/cli.mjs doctor
```

**Export every finding as machine-readable JSON (outside the repository):**

```powershell
node tools/architecture-context/cli.mjs doctor --format json --out "$env:TEMP\swse-architecture-doctor.json"
```

**Review specific issues or source paths:**

```powershell
node tools/architecture-context/cli.mjs doctor --kind BROKEN_IMPORT
node tools/architecture-context/cli.mjs doctor --kind IMPORT_EXPORT_MISMATCH
node tools/architecture-context/cli.mjs doctor --kind ORPHAN_CANDIDATE --max-findings 100
node tools/architecture-context/cli.mjs doctor --file scripts/engine/inventory/InventoryEngine.js
```

**Create a repair plan, without editing anything:**

```powershell
node tools/architecture-context/cli.mjs repair
```

**Opt in to deterministic extension-only repairs (not the other categories):**

```powershell
# Create a NEW feature branch and ensure 'git status' is completely clean first.
node tools/architecture-context/cli.mjs repair --apply-safe

git diff --check
git diff
node --test tests/architecture-context*.test.mjs
```

`--apply-safe` enforces a clean Git tree, non-main/non-master branch, current verified census and exact source offsets. It only appends the unique existing `.js`/`.mjs` extension to a literal relative import; no symbol changes. It validates the resulting source as ESM and runs `git diff --check`. If validation fails it restores the original source text. It does **not** commit, push, merge, delete, or alter permissions or rules. The next query automatically refreshes the index after its edits.

**Optional CI gate, only when ready to enforce high-confidence runtime broken imports:**

```powershell
node tools/architecture-context/cli.mjs doctor --fail-on high
```

This exits nonzero for a high-severity runtime broken-import finding backed by the existing census. **Do not introduce this as a mandatory PR gate before first reviewing current false positives and accepted exceptions.** Check the actual runtime route and generated import behavior. (No workflow file is changed by this package.)

## What remains human-approved

Do **not** automatically delete anything classified as orphaned or unused, rename imports to the "closest" symbol, split an import cycle, or remove a barrel export. These operations can break Foundry hooks, string references, compendium/manifest paths, macro APIs, and dynamic ApplicationV2 loading that a static census cannot see.

Suggested future approval workflow: export JSON -> group findings by affected subsystem -> examine actual source and runtime reachability -> propose minimal diffs -> run targeted tests and Foundry runtime checks -> submit reviewed PR. A separate agent may orchestrate this workflow **only within explicit user-approved boundaries**. Index results are leads, not certification.

## Diagnostics and refresh boundaries

- `doctor` and read-only `repair` invoke v2 refresh-on-use before scanning.
- Missing current index triggers the existing census generator into a temporary directory outside the repository.
- Historical snapshots (`--baseline --allow-stale`) are for navigation and review only, never repairs.
- No network, external graph database, MCP server, new dependencies or new rules authority is required by this tool.
- Full repo integration depends on running the existing census generator locally. Passing fixture tests does not mean the current SWSE checkout was runtime tested.

## Acceptance tests

```powershell
node --test tests/architecture-context.test.mjs tests/architecture-context-doctor.test.mjs
```

The v3 test matrix covers orphan candidates, broken relative imports, query-suffix import false positives, named export mismatch leads, cycles, unused exports, read-only behavior, safe extension repairs, branch/dirty-tree safeguards, stale-index refusal, and rollback after ESM syntax-check failure.

## Parser

Import/export analysis uses acorn, resolved like the architecture census (`$NODE_TOOLS`, repo root, `/opt/node-tools`). If acorn is missing or a file fails to parse, the old lexical scanner is used and every mismatch is downgraded to `IMPORT_EXPORT_UNVERIFIED`. Set `SWSE_CONTEXT_DISABLE_ACORN=1` to force that mode.
