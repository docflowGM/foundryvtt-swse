# Source corrections: Starship Tactics and Make a Break for It (2026-12-11)

Owner authorization: Doc, 2026-12-11 (explicit canonical source corrections; no further PDF upload required). Data-only change; no engine, protected contract or runtime code touched.

## Starship Tactics (feat) — Starships of the Galaxy, printed page 20

| Item | Before | After |
|---|---|---|
| Source attribution | Production already generated as Starships of the Galaxy p.20 (legacy capture said p.30; the canonical primaryPublication overrides it at generation) | Unchanged: Starships of the Galaxy p.20, verified by test |
| Permanent Wisdom increase | Omitted | Restored in Special: "If your Wisdom modifier permanently increases, you immediately gain a number of Starship Maneuvers equal to the number of Starship Tactics Feats you have taken." |
| Gunnery Specialist restriction | Present in Special (misplaced; it belongs to Gunnery Specialist, Clone Wars Campaign Guide p.31) | Removed from Starship Tactics text |
| Maneuver selection, repeatable feat, 1 + Wisdom (minimum 1), prerequisites | As printed | Preserved |

Edited authority: `data/canonical/feats.json` (identity `376d805d1b73f7e6`, `production.legacySystemCapture` description and special). Regenerated with `node tools/build-feat-production.mjs`: `packs/feats.db`, `packs/feats.db.sha256`, `data/feat-catalog.json`. Identity, id, slug and provenance unchanged.

Not changed: Gunnery Specialist's own record and its hook in `starship-vehicle-feat-normalization-hooks.js`. The precise scope of Gunnery Specialist's maneuver restriction remains open under AUD-RQ-EEW-002. This is text only; the Starship Maneuvers engine was not modified, and the permanent-Wisdom-increase grant is displayed, not newly automated (engine behavior remains a separate matter).

## Make a Break for It (talent) — Scum and Villainy, printed page 16

The printed benefit uses a swift action. The combat action card declared `actionType: "move"`. Corrected to `"swift"` through forward amendment **TCA-04** (`data/audits/talent-certification/amendments.json`) applied to `packs/talents.db` line 131; amendment verifier and sha chain updated. Only `abilityMeta.combatActions[0].actionType` changed; cost, manual-resolution flag, resources, text and prerequisites are unchanged. The card remains manual resolution (no automated action consumption was added). The action economy UI reads `actionType` from the card, so it now presents the swift classification.

## Tests and validation
- `tests/source-corrections-starship-tactics-make-a-break.test.mjs` (new)
- `tests/talent-certification-amendments.test.mjs` (amended record count 6 to 7)
- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json` and `docs/audits/feat-mechanical-matrix.md` regenerated (the new test names Starship Tactics)
- Status: OFFLINE_VERIFIED; LIVE_TEST_PENDING.
