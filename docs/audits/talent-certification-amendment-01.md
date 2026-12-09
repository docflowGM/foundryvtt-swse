# Talent Certification Amendment 01 (TCA-01)

**Authority:** project owner, 2026-12-08. Option A, controlled forward recertification of `packs/talents.db` (Skill Engine V2 hard
cutover, PR #1193). Acute Senses' scope follows the owner ruling on SKL-CUT-RD-003.

## Principle

The talent certification ladder (Phase 3B ... Phase 12 final) remains valid evidence of what was certified at that time. Current production
data is certified against its current rules contract. No historical hash, baseline or audit finding was regenerated or rewritten.

## Mechanism

| Concern | Artifact |
|---|---|
| Historical evidence | `data/audits/talent-certification/talents.phase12-certified.db.gz`: the Phase 12 final certified pack, byte for byte (D-4 canonical flag scope, deterministic gzip). Its certified legacy view is git blob `17e62815…`, the Phase 12 final `postState.talents`. |
| Historical verifiers | `tools/lib/talent-certification-evidence.mjs`, installed by the certified view (`tools/lib/certified-talent-pack-view.mjs`). Every repository read of `packs/talents.db` by a historical verifier returns the archived certified bytes. This is evidence binding, not conversion: nothing is derived from or reversed out of the live file. Scratch-directory fixtures are not bound. Live-file checks use `fs.__swseOriginalReadFileSync`. |
| Production certification | `data/audits/talent-certification/amendments.json` (append-only chain) plus `tools/verify-talent-certification-amendments.mjs`. The live pack must equal the archived base plus exactly the declared amendments, record by record and key by key, with a pinned resulting sha256. Undeclared or missing changes fail. |
| Tests | `tests/talent-certification-amendments.test.mjs`. `tests/talent-feat-phase3-final-adjudication.test.mjs` (production boundary) now certifies the talent pack through the amendment chain instead of byte equality with `main`. |

Future corrections to certified talent records are new entries (TCA-02, ...), never edits to existing entries.

## TCA-01 records

| Talent | Source | Previous (dormant, unread) | Current (read by `SkillFeatResolver`) |
|---|---|---|---|
| Expert Rider | Unknown Regions p.22 | `skillRules` SKILL_REROLL `ride`, `mustKeepReroll` | `skillRerolls`: Ride, `keepSecond` (must accept) |
| Acute Senses | Core Rulebook p.49 | `skillRules` SKILL_REROLL `perception` + `useComputer` (enemy-ship sensors context) | `skillRerolls`: Perception, `keepSecond`. Use Computer is not granted (SKL-CUT-RD-003). |
| Jury-Rigger | Core Rulebook p.50 | `skillRules` SKILL_REROLL `mechanics`, context `juryRig` | `skillRerolls`: Mechanics, `applicationIncludes ["jury"]`, `keepSecond` |
| Hyperspace Savant | KOTOR Campaign Guide p.29 | `skillRules` SKILL_SUBSTITUTION Use Computer to Pilot, `requiresRole` | `skillUseSubstitutions`: Use Computer to Pilot, applications Astrogate / Sensor, declared context `pilotOfVehicle` |

The source text for each record is quoted in `amendments.json`. The previous declarations were read only by the never-registered
`SkillFeatRuleResolver`, which was defective: it ignored `mustKeepReroll`, and it parsed a string `context` character by character. None of
these benefits had ever executed.
