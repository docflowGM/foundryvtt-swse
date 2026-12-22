# Shakedown backlog — final disposition for PR #1254 (updated 2026-12-22)

Statuses:
- **FIXED:** implemented, with automated verification.
- **LIVE ACCEPTANCE REQUIRED:** implemented; real Foundry execution not yet verified.
- **OWNER DECISION REQUIRED:** a ruling or approval is missing.
- **DEFERRED:** documented for a later workstream; owner acknowledgement needed.

Nothing is FIXED merely because it is documented.

| # | Item | Status | Evidence / remaining action |
|---|---|---|---|
| 1 | **Store: slug document ids** (War Sword) | **OWNER DECISION REQUIRED** + **LIVE ACCEPTANCE REQUIRED** — merge-relevant | Fault isolation and fail-closed purchasing are FIXED (store-catalog tests). The root cause is strongly indicated but not live-confirmed: 1,229 non-16-character ids in 33 packs (`docs/audits/store-compendium-identity-investigation-2026-12-22.md`). Next: run the §4 console check (v13 and v14). If confirmed, approve the §5 migration as its own workstream. Until then most Store stock is expected to be unpurchasable live. |
| 2 | **Movement / encumbrance** (SPD-RD-001..004) | **FIXED** + **LIVE ACCEPTANCE REQUIRED** | AMEND-24 recorded; SPD-LIM-001 closed. `tests/spd-rd-001-movement-encumbrance.test.mjs` (12). |
| 2a | SPD-LIM-002: droid locomotion not modelled as movement modes | **DEFERRED** (engineering) | A flying-locomotion droid's speed isn't recognised as a fly speed, so the heavy-load flight ban is not enforced for it. Hover droids already match the ruling. Owner acknowledgement needed. |
| 3 | **Credit-settlement concurrency** ("Credit adjustment already in progress") | **FIXED** + **LIVE ACCEPTANCE REQUIRED** | Single-flight per grant; the render hook skips in-flight grants. `progression-credit-settlement` #11, against the real TransactionEngine: paid once, record COMPLETED, no warning; repeated requests make no second payment or ledger entry; distinct grants are both paid. |
| 4a | Suggestions: BuildIntent ignored the pending class and attributes | **FIXED** | `tests/suggestion-pending-context.test.mjs` #1 |
| 4b | Suggestions: cache hash blind to the pending class (`classId`) and attributes (`abilityIncreases`) | **FIXED** | same file, #2 |
| 4c | Suggestions: CandidatePoolBuilder re-filtered the legal pool against the bare actor | **FIXED** | same file, #3 (the feat step declares its pool pre-validated) |
| 4d | Suggestions: "No allowed trees for talent slot class" | **FIXED** | same file, #4 (reproduces the symptom, then the fix) |
| 4e | Suggestions: `IdentityEngine.initialize()` never called ("primitive registries not initialized") | **OWNER DECISION REQUIRED** | Wiring it activates observed-behaviour bias in feat/talent ranking and offers multiclass/prestige survey Q2, which is intentionally not offered today. A behaviour change in owner-approved surfaces, not a narrow fix. |
| 4f | Suggestions: live ranking quality (Yarek: Scoundrel, Dex 14 / Cha 18) | **LIVE ACCEPTANCE REQUIRED** | Offline tests prove the context reaches the engine; ranking quality needs a live look. |
| 5 | **Dark Side explicit maximum** | **OWNER DECISION REQUIRED** | Mechanics unchanged: a positive `system.darkSide.max` is honoured as an intentional override. No runtime path writes one. Options: keep, or add a GM-visible "override active" marker. |
| 6 | **Dark Side score above maximum** | **OWNER DECISION REQUIRED** | Not clamped: earned points are never silently removed. The tracker reports the overflow. A rules ruling is needed. |
| 7 | **Live Foundry acceptance (v13 primary, v14 secondary)** | **LIVE ACCEPTANCE REQUIRED** | `docs/audits/pr-1254-live-acceptance-checklist.md` |
| 8 | **Repository protection for `main`** | **OWNER DECISION REQUIRED** (settings) | `main` has no branch protection or ruleset. The documented sole-maintainer mode needs `rolling-system-validation` required and up to date, merge restricted to the owner, no bypass, and no force pushes or deletions. Only the owner can change repository settings. |

## Shakedown integration, 2026-12-22 (follow-up to the table above)

- Row 1: approved and done for the sources (1,229 ids, 33 packs). Existing worlds are not migrated; that needs its own plan and approval.
- An owned weapon that is not ready is now refused before the sheet spends its Standard action. Droid part attacks, routed vehicle weapons and the attack gate itself are unchanged.

| Open item | Status |
|---|---|
| `WPN-RNG-001` (DH-23 range), `BG-RQ-001` (background Knowledge) | Ruled 2026-12-22, see the rules register |
| `BG-RQ-002` (Academic +2 on untrained Knowledge checks) | Ruled 2026-12-22, see the rules register |
| Changing a finished character's background left the old background's flat bonus, event ability and labels on the character; homeworld languages were never saved | Reproduced and fixed offline; remaining risks in `background-replacement-reconciliation.md` |
| Galactic Profiles apply a background without asking for its class-skill pick | **DEFERRED** (engineering, seen in code, not yet reproduced) |
| `WPN-RNG-LIM-001`, `WPN-MOD-LIM-001`, `ABIL-DECL-LIM-001`, `REACT-ABIL-LIM-001` (rules register) | **OWNER DECISION REQUIRED** (protected-file amendments) |
| Archetype affinity in suggestions: `system.details.class` is never written, template archetype names match no id, `PrestigeLayerRegistry` is never initialized | **OWNER DECISION REQUIRED** (changes recommendation scoring) |
| Existing characters: missing Skill Training benefit (GM macro, reports by default), unreadable equipment journals (GM tool) | **OWNER DECISION REQUIRED** per character |
| Elder's Knowledge, Riflemaster, Sport Hunter, Dreadful Countenance, Unleashed: prerequisite text not fully enforced | **DEFERRED** (engineering) |
| Removed Foundry 14 roll option in protected files: `SWSEInitiative.js` (approved, #1262, waiting for its label), `enhanced-rolls.js`, `recurring-damage-engine.js`, `rolls/skills.js` (not yet approved) | **OWNER DECISION REQUIRED** |
