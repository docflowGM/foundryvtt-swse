# Generated architecture snapshot

Written by `node tools/architecture-context/cli.mjs publish`; verified by `publish --check`. Do not edit by hand.

| File | Purpose |
|---|---|
| `repository-skeleton.md` / `.json` | Tracked-file inventory: location, size, content id, census domain |
| `repository-dependency-graph.json` | Full static dependency graph with evidence classes (`kindClasses`) |
| `repository-dependency-map.md` / `.mmd` | Subsystem overview and Mermaid diagram |
| `architecture-doctor.json` | Doctor findings (static leads, not proof; never auto-repaired) |
| `architecture-changes.md` | Differences from the previously published snapshot |
| `architecture-index-manifest.json` | Source tree digest, generator digest, totals, artifact hashes |

- The snapshot describes the tracked source tree identified by `sourceTreeDigest`, not a commit SHA, so committing it does not make it stale.
- This directory is excluded from the census, skeleton and freshness fingerprint.
- It is a navigation aid. The source code, the V2 contracts and runtime behaviour remain authoritative; findings are leads, never permission to delete code.
