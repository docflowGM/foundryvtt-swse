# Core Rulebook 26 NPC reconstruction — Gates 08–15

**Audit artifact archive. No production Actors, compendiums, or runtime files have been modified by this commit.**

Scope: the 26 non-droid NPCs printed in the *Star Wars Saga Edition Core Rulebook*. The published book determines what an NPC owns; shared V2 authorities calculate derived statistics. Printed statblock disagreements are evidence for diagnosis, not a reason for artificial bonuses.

## Reconstructed audit status (2026-12-17)

| Area | Result |
|---|---|
| Core NPC identities | 26/26 reconciled |
| Physical inventory claims | 64 weapons, 12 armor, 55 equipment claims |
| Feat/talent acquisition intents | 387 |
| Immediate feature blockers from Gate 14 | 10 |
| Force Training acquisition instances | 14 |
| Printed Force power instances | 60; matched to named catalog records |
| Linguist instances | 5 |
| Additional Linguist language slots | 17 |
| BAB comparisons | 24 matches; 2 discrepancies |
| Actual V2 Actor certifications | **0/26** |

The Gate 15 report and machine-readable outputs contain the detailed caveats. Name aliases, unspecified Crime Lord languages, atypical Force power IDs, and earlier ownership blockers remain tracked rather than guessed.

## Contents

- `gate08` through `gate15`: all source artifacts, input ledgers, builders, manifests, tests, reports and outputs extracted from the historical Gate ZIP packages and Gate 15 deliverable.
- `SWSE_Core26_Fresh_Conversation_Handoff_20261216.md`: original handoff, including pinned history and continuing requirements.
- `core26-gates08-15-source-bundle.tar.xz`: an additional self-contained compressed copy of all these files, including the handoff.

The original sourcebook PDFs and TXT corpus are intentionally **not** copied to GitHub.

## Test notes

- Gate 08: `cd gate08 && python tests/test_inventory_gate08.py` — 24 passed.
- Gate 09: its historical tests expect Gate 08 source inputs in its local `data/` directory. Stage `gate08/data/CORE26_COMBAT_OWNERSHIP_PLAN.json` and `gate08/data/CORE26_CANONICAL_PHYSICAL_INVENTORY_PLAN.json` into `gate09/data/` before running `python tests/test_inventory_gate08.py` and `python tests/test_inventory_gate09.py` — 24 + 9 passed in that staging arrangement.
- Gate 11: `cd gate11 && python test_gate11.py` — 7 assertions passed.
- Gate 14: `cd gate14 && python tests/test_gate14.py` — 22 passed.
- Gate 15: `cd gate15 && python tests/test_gate15.py` — 30 passed.

These are **offline/source tests**, not Foundry runtime certification. Do not load the staging intentions into production compendiums without a separate, reviewed implementation gate.

## Baselines and reproducibility

- Historical pinned source repository commit: `aee4ed9d8f36b4bac50b32bc1e876a86a66df44a`. This is **not** current HEAD.
- Repository baseline used for this audit publication: `b7b3d6c67510a9553a8d292256fcce7be1406f07` on `main`, observed 2026-12-17.
- Compressed archive SHA-256: `dcaabade937d9b4a04311188cc9ffa1a05c5b992e2f1b66318d94eaa2b015e6b`.

This publication makes the completed research durable in Git. Runtime integration and certification remain separate work.
