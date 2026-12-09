# SWSE NPC reconstruction — local checkpoint imported to GitHub

**Checkpoint date:** 2026-12-07
**Uploaded:** 2026-12-08
**Scope:** source-authored audit data, evidence, QA reports, and read-only/replay scripts from the latest local Phase 3 Tranche 04 checkpoint. 
**Archive:** `SWSE_NPC_Mechanical_Phase_3_Tranche_04_20261207_source_data.tar.gz`
**Archive SHA-256:** `f1cd49c89b46dac20d454c2e22d0ac9131dbf51d08f4a12f30087f6b40b1a0f5`
**Original full local ZIP SHA-256:** `0493a983e9a5bbb46ef5e82398c47aeeb4f52ac7d8c38e71353f61a71ecc1bce`

This tar.gz contains **125 text/data/script files**, including the two rolling NPC catalogs, sourcebook evidence, review queues, crosswalks, independent QA and audit reports, and historical records. See `manifest.json` for the per-file checksums and original relative paths. Extract the archive at an isolated working directory; the names in it are archive-relative and are not intended to replace the repository's existing production code.

**Sourcebook page images omitted from Git:** The local full checkpoint also includes 32 rendered copyrighted sourcebook-page image assets. Those page images are excluded from this repository commit. Evidence records contain page citations for checking against the user's own sourcebook copies.

**Audit status:** 559 active non-droid source identities (482 Heroic, 77 Nonheroic); 154 excluded droid identities. All 559 had selected numerical fields checked against print. *Threats of the Galaxy* has 22 explicit full-statblock print transcriptions out of 99 known NPCs. The remaining 77 Threats statblocks are not yet certified at this tier. Other sourcebooks also have outstanding full-mechanics review. Known census may still be incomplete.

**Certification boundary:** This is a source audit checkpoint, **not** a Foundry V13/V2 import, automatic Item grant, compendium mutation, or runtime certification. Exact printed feats, talents, and attack variants are retained for later V2 identity and execution testing. Do not auto-bind duplicate-name talents such as `Notorious`, or infer unprinted prerequisite choices.

**Special blocks:** KOTOR Republic Army Recon Commando has unresolved printed `Untrained 3` levels; Clone Trooper Battalion requires its special ground-unit handling. Neither is approved for ordinary humanoid NPC Actor import.

**Repository impact:** Documents and audit artifacts only. No SWSE system engine, compendium packs, actors, or runtime source files changed in this commit.
