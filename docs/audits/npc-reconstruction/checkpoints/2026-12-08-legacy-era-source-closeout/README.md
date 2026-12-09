# NPC sourcebook audit checkpoint — Legacy Era closeout (2026-12-08)

**Branch:** `claude/skill-engine-hard-cutover`  
**Scope:** Evidence-only NPC sourcebook audit checkpoint, **no runtime/Actor implementation**.
**Prior checkpoint:** `../2026-12-07-phase3-tranche04/` (retained unchanged).

## Contents

`SWSE_NPC_Sourcebook_Audit_Through_Legacy_76_20261208.tar.xz` contains **37 files** under two roots:

- `initial_tranche/`: 559 non-droid NPC sourcebook population ranking, the first 10 Legacy Era source-grant identities, initial audit/QAs and scripts.
- `legacy_bookfirst_76/`: the 76/76 Legacy Era source-grant ledger, 66 supplemental OCR captures, source/compendium index, PDF visual receipts for the distributed 76 reviews, repaired normalized feat/talent clauses, census, offline tests, V2 preflight blockers and phase-specific handoffs.

This archive is the **full cumulative book-first evidence set**, not only the ten changed files in the final source-review ZIP. All prior NPC reconstruction code/audits in the target repository remain untouched.

## Certified scope and limits

- **76/76** non-droid Legacy Era sourcebook NPCs captured and visually reviewed at the **selected-statblock-fields + feat/talent clauses** tier.
- **1,200** expanded printed source-grant references: 820 feat, 380 talent; **1,194** existing canonical compendium links and **six unresolved talent identities**, preserved as `canonicalItem: null`.
- **72/72** offline source audit regression tests pass against the local original sourcebook (PDF and text; not checked into GitHub).
- Raw OCR, source-grant identity keys, compendium UUID links, and repeat counts are preserved.
- Unresolved V2 audit queue: 475 scoped-choice references, 38 entitlement references and 16 repeat candidates; categories may overlap.
- **No** V2 grant legality certification, gameplay importer integration, Foundry v13 live acceptance or Actor mutations are claimed.
- Imported statblocks must remain statblock-owned and avoid double-applying calculation or grant effects. Investigate `scripts/actors/npc/npc-mode-adapter.js` and `scripts/engine/import/npc-template-importer-engine.js` before wiring grants.

## Six unlinked printed talent claims

| NPC | Talent |
|---|---|
| Galactic Alliance Core Fleet Covert Agent | Disinformation |
| Galactic Alliance Core Fleet Covert Agent | Shocking Revelation |
| Emperor Roan Fel | Band of Brothers |
| Queen Jool | Social Engineering |
| Wheel Thug | Squad Fighter |
| Nei Rin | Master Shaper |

Do **not** invent new compendium records or map these to similar names without source and identity adjudication.

## Reproduce

```bash
tar -xJf SWSE_NPC_Sourcebook_Audit_Through_Legacy_76_20261208.tar.xz
cd legacy_bookfirst_76/phase2
SWSE_NPC_SOURCE_DIR=/path/to/sourcebooks python -m unittest -q test_legacy_76.py test_legacy_76_closeout.py
```

`SWSE_NPC_SOURCE_DIR` should contain the original `Star Wars Saga Edition - Legacy Era Campaign Guide.pdf` and `Legacy Era Campaign Guide_djvu.txt`. The PDFs and published sourcebook corpus are **not embedded** in this audit archive.

## Integrity

- Archive SHA-256: `a705e0e5d2bfe2c3c9500ddc5f0672395094c2ae14d541bf2c51de1e1ac29a64`
- Archive Git blob SHA-1: `cc587b74bb34fb403704b726b065475b21009d57`
- Original Legacy Era source PDF SHA-256: `344d172e21daa7fdb3e0b032671e6833122f95d1175cf943bb1bb4a8110c561d`
- Verified 2026-12-08: 72 Python unit tests passing.

**Next:** V2 choice/repeat/entitlement/prerequisite certification and fail-closed sourcebook Actor import; in parallel the next sourcebook is KOTOR (70 non-droid NPCs).
