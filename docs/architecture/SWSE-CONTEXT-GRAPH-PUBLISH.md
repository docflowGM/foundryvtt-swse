# Architecture Context Graph — Published Snapshot

Two outputs, one authority (the existing architecture census):

| Output | Where | Purpose |
|---|---|---|
| Working graph | OS temp cache outside the repo; refreshed automatically on use | Fast day-to-day investigation (`query`, `impact`, `skeleton`, `doctor`) |
| Published snapshot | `docs/architecture/generated/` (committed) | Permanent, diffable record of the tracked source tree for future sessions and audits |

## Commands

```bash
node tools/architecture-context/cli.mjs publish                    # refresh working graph if needed, write the snapshot, verify it
node tools/architecture-context/cli.mjs publish --check            # read-only: stale / corrupt / missing / inconsistent? exits 3 on problems
node tools/architecture-context/cli.mjs publish --check --rebuild  # also regenerate from a fresh graph and require byte equivalence
```

`publish` never commits, pushes, repairs or deletes anything. Publish after source changes have settled, then commit the snapshot with the work (not once per trivial edit).

## Identity and self-invalidation

- The manifest's `source.treeDigest` hashes the tracked blobs (index, overlaid with working-file bytes), **excluding `docs/architecture/generated/`**. It is independent of commit SHA, so a publication commit does not make the snapshot stale. `source.commit` is informational.
- The generated directory is excluded from the census generator (`SELF_PREFIXES`), the skeleton scan and the freshness fingerprint, so publishing cannot invalidate the working graph or itself.
- `generatorDigest` covers `tools/architecture-census/*` and `tools/architecture-context/*`. A change there reports `STALE_GENERATOR`.
- `publish --check` problem kinds: `MISSING_MANIFEST`, `CORRUPT_MANIFEST`, `MISSING_ARTIFACT`, `CORRUPT_ARTIFACT` (hash/JSON), `INCONSISTENT_COUNTS`, `SKELETON_TREE_MISMATCH`, `STALE_SOURCE` (names the changed areas), `STALE_GENERATOR`, `REBUILD_MISMATCH`.
- Artifacts contain no timestamps or HEAD hashes; republishing an unchanged tree writes nothing.

## Content

Tracked files only (untracked files are counted in the manifest, never listed). The graph JSON is lossless: a node table plus `[from,to,kind]` index triples, with `kindClasses` marking string references and UI-action candidates as leads, not verified calls. The Doctor file preserves every finding, classification, severity and review status.

## Invalidation rules for the working cache

Rebuild when HEAD, the staged index, any changed/untracked working file (excluding the generated directory), or the census output commit differs from the cache metadata, or the repository changes while building (a mixed snapshot is never certified). Any such change reruns the census generator in full; see the stabilization plan for why per-file incremental analysis was not added.
