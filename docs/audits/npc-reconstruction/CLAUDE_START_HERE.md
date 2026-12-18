# CLAUDE — BEGIN THE FULL NPC COMPENDIUM AGGREGATION

**Explicit owner directive (2026-12-17):** Start aggregating *all* preserved NPC reconstruction evidence now so the existing NPC compendiums can ultimately be rebuilt cleanly with canonical SWSE ownership and shared V2 mechanics.

## Immediate command to Claude

> **Claude: begin the SWSE NPC compendium-wide evidence aggregation immediately.** Check out `audit/npc-core26-gates08-15`. Read this file, `docs/audits/npc-reconstruction/README.md`, `NPC_AGGREGATION_CATALOG.json`, all five evidence groups listed below and the current `CLAUDE.md`. Extract archived evidence in separate scratch directories. Build one reconciled identity/ownership/provenance ledger across every sourcebook and the current NPC compendiums, retaining historical snapshots, conflicts and missing artifacts. Start by committing the **read-only aggregation inventory, gaps and blocker matrix** to a separate working branch, not by mutating production compendiums. Reuse existing V2 authority; do not invent game rules or overwrite sourcebook ownership. Continue through tractable source reconciliation tasks; report only actual verified progress.**

## Setup (run in repo checkout)

```bash
git fetch origin
git switch audit/npc-core26-gates08-15
node tools/architecture-context/cli.mjs query --query "NPC reconstruction compendium heroic nonheroic actor import item grants source authority" --max-tokens 1800
node tools/architecture-context/cli.mjs skeleton --scope scripts/actors/npc
```

Verify the branch head and current runtime authority at execution time; historical audit pins are *not* the current HEAD. Read the other relevant actor/importer/feat/force/language source files; the architecture graph provides leads, never proof of actual behavior. Refresh the graph after code changes, per `CLAUDE.md`.

## Source inputs, in chronological evidence order

1. **Phase 0–3 baseline:** `docs/audits/npc-reconstruction/checkpoints/2026-12-07-phase3-tranche04/` (`.tar.gz`, manifest and README); 125 artifact members.
2. **Legacy Era:** `docs/audits/npc-reconstruction/checkpoints/2026-12-08-legacy-era-source-closeout/` (`.tar.xz`, README); 37 archive members.
3. **Multi-book accumulated history:** `docs/audits/npc-reconstruction/checkpoints/2026-12-11-threats-48-deep-source-pass/` (`.tar.xz`, 322-member JSON manifest); covers sourcebook reviews and historical rolling state.
4. **Threats reconciled 99:** `docs/audits/npc-reconstruction/checkpoints/2026-12-11-threats-99-v2-preflight/` (loose JSON/CSV/Markdown and verification script). Compare the 44 + 48 overlap: 67 unique expanded evidence identities; do not assume 99 audited at the same tier.
5. **Core Rulebook 26 latest:** `docs/audits/core26-npc-reconstruction/` (`gate08` through `gate15`, each with builders/manifest/tests and a `.tar.xz` self-contained package). Treat Gate15 source/name reconciliation as latest in this stream, not actual Actor hydration.
6. **Recovered older local text:** `docs/audits/npc-reconstruction/library-recovered/` — prior Core Gate05 report and actor fixtures, comprehensive backcheck and local Phase0–3 and book-first mechanics; compare to archives by provenance, do not overwrite.

Use separate scratch paths. For example:

```bash
mkdir -p /tmp/swse-npc-aggregate/{tranche04,legacy76,rolling322,core26}
tar -xzf docs/audits/npc-reconstruction/checkpoints/2026-12-07-phase3-tranche04/SWSE_NPC_Mechanical_Phase_3_Tranche_04_20261207_source_data.tar.gz -C /tmp/swse-npc-aggregate/tranche04
tar -xJf docs/audits/npc-reconstruction/checkpoints/2026-12-08-legacy-era-source-closeout/SWSE_NPC_Sourcebook_Audit_Through_Legacy_76_20261208.tar.xz -C /tmp/swse-npc-aggregate/legacy76
tar -xJf docs/audits/npc-reconstruction/checkpoints/2026-12-11-threats-48-deep-source-pass/SWSE_NPC_Rolling_Threats_48_Deep_Source_Checkpoint_20261211.tar.xz -C /tmp/swse-npc-aggregate/rolling322
tar -xJf docs/audits/core26-npc-reconstruction/core26-gates08-15-source-bundle.tar.xz -C /tmp/swse-npc-aggregate/core26
```

Verify SHA-256 values against `NPC_AGGREGATION_CATALOG.json` and each source README wherever available; assert member names and counts against source manifests; fail closed if an archive is missing or corrupt. **Do not extract into production source/pack directories.**

## Step A — exhaustive census and provenance

Inventory *every* current NPC compendium pack, `packs/heroic.db`, `packs/nonheroic.db`, `packs/npc.db`, corresponding JSON templates and any other NPC-related actors/registries. Do not assume that 559 equals the exact final pack count. Assign sourcebook, printed page, source identity, class split, race/species, version, variants and current pack identity. Explicitly account for excluded droids and beasts via separate ledgers.

Normalize audit vocabulary only, not published ownership. Distinguish historic sourcebook discovery, selected-fields PDF survey, full statblock transcription, feat/talent clause certification, identity crosswalk, V2 item hydration, synthetic simulation, Foundry runtime execution. Never promote an NPC based on a lower-tier receipt.

## Step B — ownership/mechanics integration

Join the 322-member rolling archive, 125-member Phase3 archive, Legacy 76, Threats 99, recovered local records and Core Gates 08–15 on immutable source identity plus publication/page, retaining all variants and superseded history. Use canonical V2 item authorities to certify every planned owned feat/talent/weapon/armor/equipment/attachment/power/language; preserve repeated selections and ambiguity. Record unresolved and printed-inconsistent cases without inventing answers. Compare published and independent RAW expected numbers to actual shared V2 calculations; never force values through fake modifiers.

Review `scripts/actors/npc/npc-mode-adapter.js`, `scripts/engine/import/npc-template-importer-engine.js`, ActorEngine and DerivedCalculator, the ProgressionEngine grant paths, canonical item/UUID packs, Force Suite and language engines. Do not build another NPC-specific feat, combat, skill or economy authority.

## Step C — commit first results for owner review

Create a dedicated aggregation working branch based on `audit/npc-core26-gates08-15` and write into `docs/audits/npc-reconstruction/aggregation/`:

- `ALL_NPC_SOURCE_TO_PACK_CENSUS.json` and `.csv`, including sourcebook/page/identity, candidate packs and exact evidence tier;
- `NPC_OWNED_ITEM_AND_MECHANICS_MATRIX.json` indexed by source identity and specific repeated selection instance;
- `NPC_CROSS_SOURCE_COLLISIONS_AND_BLOCKERS.md`, preserving disputed aliases, missing items, repeat/choice grants, source errors, exceptions and missing ZIP recoveries;
- `NPC_V2_REBUILD_GATES.md`, ordered steps from isolated staging Actor assembly and offline regression to final Foundry acceptance and gated compendium cutover;
- `NPC_AGGREGATION_REPRODUCIBILITY.md`, tested scripts, SHA checks, historical snapshot precedence and exact GitHub commit refs.

Run existing tests and any new **read-only** aggregation validation; capture commands and counts. Commit/push audit output on the dedicated branch. Do not edit production packs/Actors or claim Foundry runtime certification. Present the source census, overlap resolution and blockers to owner before the compendium reconstruction implementation gate.

## Explicit known risk registers

- Core 26: 10 immediate Gate14 feature blockers, 11 Gate15 occurrence-level review rows; 2 printed BAB discrepancies; no V2 Actor hydration.
- Legacy: 6 unlinked printed talent claims, unresolved scoped choices/entitlements/repeats.
- Threats: 32 expanded source gaps, 14 identity-match candidates, six source/working-template level conflicts; duplicate `Notorious` provenance must not be name-only matched.
- Older raw Library ZIPs named in the catalog are not in Git; their text reports have been recovered where available. Search committed archive members and prior Git history for equivalent evidence, and explicitly report what remains missing rather than manufacturing claims.
- Historical `SWSE_NPC_Mixed_Nonheroic_Heroic_Rolling.json` is superseded; a single heroic level classifies a **non-droid** character as Heroic while preserving Nonheroic levels as actual class steps. Never reactivate a third mixed-category SSOT.

**Begin with aggregation and source/pack reconciliation; do not defer that stage pending authorization to alter production files.**