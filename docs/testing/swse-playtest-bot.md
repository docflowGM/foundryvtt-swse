# SWSE Playtest Bot — runbook and Phase A implementation report

Status: **Phase A (shared foundation + deterministic offline pilot) implemented on draft PR #1228. Awaiting owner review. Phase B (live Foundry) not started.**
Architecture and owner decisions: [`swse-playtest-bot-phase-0-audit.md`](swse-playtest-bot-phase-0-audit.md) (approved with O-1 to O-10 clarifications).

Everything here is test tooling under `tools/playtest-bot/` and `tests/playtest-bot-*.test.mjs`. **No production file, canonical data, architectural contract, house rule or CI release gate was changed.** The release packager already excludes `tools/` and `docs/`.

---

## 1. What Phase A delivers

| Piece | File | Purpose |
|---|---|---|
| Seeded randomness | `tools/playtest-bot/core/prng.mjs` | xmur3 + sfc32 PRNG, cyrb53 hash, `deriveSeed`, canonical JSON. 32-bit integer arithmetic only, so Node, the Foundry client and Playwright's browser agree. Never `Math.random`, time or object order. |
| Picker | `core/picker.mjs` | Sorts/dedupes the legal pool production offered, then picks with weight `1/(1+timesCovered)`. Never adds, removes or reorders legality. Empty pool → `NO_LEGAL_CANDIDATES`. |
| Scenario format | `core/scenario.mjs` | `swse-playtest-scenario-v1`, statuses (PASS / FAIL / BLOCKED / NOT_IMPLEMENTED / DEFERRED_RULES_REVIEW / SKIPPED) with detailed reasons, certifications (OFFLINE_TESTED / FOUNDRY_TESTED / UI_TESTED: each grantable only by its own layer, only on PASS), O-3 and O-5 exclusions. |
| Catalog | `core/catalog.mjs` | Fixed slots from `(runSeed, count)` only. For 50: chargen 50 (10 per class), levelup-base 200 (30 same-class + 20 multiclass actors, O-9), levelup-deep 75 (10 actors to L10, 5 of them to L15). Prestige positive coverage, Near-Human, custom entries and rolled attributes are listed as visible coverage targets (`UNREACHED` / `EXCLUDED_UNTESTED`). |
| Trace | `core/trace.mjs` | Every decision: step, slot, full candidate id list, pool fingerprint, chosen id, observed effect. Replay compares pools and flags drift. |
| Ledger | `core/ledger.mjs` | Append-only journal written before each world write; three-factor ownership (tag + ledger + `completedSessionId`); crash-window actors become `QUARANTINED_UNTAGGED`; `canDelete` only ever allows `OWNED_TAGGED` actors under an explicit policy. |
| Guards | `core/guards.mjs` | Test-world allowlist + GM + operator confirmation; house-rule profile comparison (any difference refuses; an `UNCAPTURED` profile refuses everything). Never writes settings. |
| Baseline profile | `profiles/baseline-fresh-world.profile.json` | `UNCAPTURED` placeholder (O-4). Captured once in Phase B from a fresh v13 world. |
| Offline environment | `offline/offline-env.mjs` | Loads the real session, step computer and plugins under Node with the repo's sanctioned shims. Stubs only the Foundry surface (dialogs answered by the seeded responder; dice via the repo's `TestRoll` over a seeded, counted `Math.random`; notifications and console errors captured). |
| Offline shell port | `offline/offline-shell.mjs` | Hosts real step plugins; mirrors only `_onNextStep` order, `_recomputeActiveStepsIfNeeded` and the shell's plugin delegation. `DOM_CONTROLS` names the two afterRender-bound controls (point-buy ±, summary name) and the selectors the live/UI ports must use. `preflight()` runs `dryRun` + plan validation + the R1 prerequisite re-check — the phases `finalize()` runs before any mutation. |
| Chargen driver | `drivers/chargen-driver.mjs`, `drivers/chargen-adapters.mjs` | Port-agnostic. Adapters read the legal pools the step shows (step data, details panel, dialog options) and commit through the same entry points the UI uses. A commit with no observable effect is `FAIL_ELIGIBILITY`; a refused Next is `FAIL_DEAD_END` with production's own text. No retries with different picks. |
| Oracle | `oracle/chargen-oracle.mjs`, `oracle/evidence.mjs`, `oracle/sources/core-heroic-classes.source.json` | Independent expectations (imports nothing from production; enforced by a test). Source table transcribed for owner verification (`sourceVerified: false`). |
| Reporter | `report/reporter.mjs` | `run.json`, `report.md`, `junit.xml`, `traces/<id>.json`. Denominators come from the catalog, never from results. |
| Runner | `offline/run-offline.mjs` | CLI for runs and single-scenario replay. |
| Negative controls | `offline/negative-controls.mjs` | NC-1 illegal feat refused at the step; NC-2 illegal feat injected into a finished build is blocked by the R1 re-check. |
| Tests | `tests/playtest-bot-core.test.mjs`, `tests/playtest-bot-oracle.test.mjs`, `tests/playtest-bot-offline-pilot.test.mjs` | Picked up by `tools/run-rolling-tests.mjs`. |

The level-up driver is deliberately **not** in Phase A: Mode B must run through the real `LevelupShell` in a world (directive §5A). All 200 + 75 level-up slots are present in every report as `NOT_IMPLEMENTED` (or `BLOCKED_UPSTREAM` when their chargen actor did not pass).

## 2. Runbook (offline)

```bash
node tools/playtest-bot/offline/run-offline.mjs --seed 20261216 --count 5
```

```bash
node tools/playtest-bot/offline/run-offline.mjs --seed 20261216 --count 50 --out tools/playtest-bot/.runs/my-run
```

```bash
node tools/playtest-bot/offline/run-offline.mjs --replay tools/playtest-bot/.runs/my-run/run.json --scenario A-017
```

```bash
node tools/playtest-bot/offline/negative-controls.mjs
```

```bash
node --test tests/playtest-bot-core.test.mjs tests/playtest-bot-oracle.test.mjs tests/playtest-bot-offline-pilot.test.mjs
```

- Output goes to `tools/playtest-bot/.runs/<runId>/` (git-ignored) unless `--out` is given.
- `--cold-registry` starts every scenario with the feat-choice registry cleared, which reproduces defect D-9. The default (`preloaded`) is recorded in `run.json`.
- Replay exits non-zero and reports `BLOCKED / REPLAY_POOL_DRIFT` when a candidate pool differs from the recording (production data changed). It never re-randomizes.
- Interpreting a scenario: `status` + `reason` + `detail`; `failedStep`; `trace` (every pool and pick); `oracle.claims` (expected, actual, coverage, citation); `environmentEvidence` (dialogs answered, notifications, console error kinds, unseeded random calls).

## 3. How determinism and replay work

- Per-scenario seed = `deriveSeed(runSeed, scenarioId)`; level-up seeds add `L<level>`.
- A run executes the chargen slots in order with one coverage state (diversity). Each scenario stores the coverage snapshot it started from (`coverageSnapshot`), so replaying one scenario needs only its recipe, never the 49 others (owner safeguard 1).
- Every scenario also starts from an explicit feat-choice-registry state (D-9), because production legality otherwise depends on whether an earlier dialog ran.
- Evidence: two full 5-character runs produce byte-identical traces, and each of the five replays alone with an identical trace (`tests/playtest-bot-offline-pilot.test.mjs`).

## 4. Phase A results (offline only — `OFFLINE_TESTED`, never `FOUNDRY_TESTED`)

Seed `20261216`, at `b896bc52` plus the uncommitted harness:

| Run | Chargen PASS | Notes |
|---|---|---|
| 5-character pilot (one per class) | **5 / 5** | All pass the offline finalization preflight; deterministic; replayable. ~9 s. |
| 50-character catalog (extra evidence, not a Phase A gate) | **49 / 50** | A-048 Scoundrel `FAIL_ELIGIBILITY` (defect D-8). 48 species, 44 backgrounds, 44 distinct chosen feats, 40 talent trees. ~75 s. Example: [`examples/offline-chargen-50-seed-20261216.report.md`](examples/offline-chargen-50-seed-20261216.report.md). |
| Negative controls | **2 / 2** | NC-1: Force Training not offered and the commit changed nothing. NC-2: blocked by "Missing prerequisite: Requires feat: Force Sensitivity". |

Oracle coverage on the 49 passing builds: 784 claims; 294 cross-checks passed; 490 are `NOT_VERIFIED` because the source table is not yet owner-verified. **Zero claims count as independently verified yet.** That is the honest state until the owner checks the source table against the printed book.

### Unverified-oracle disagreements (50-run)

These are neither passes nor confirmed defects; each needs the owner.

| Claim | Classes | Count | Register |
|---|---|---:|---|
| `credits.formula` / `credits.roll-in-range` (production 3d4 for all classes; transcription 1d4 Jedi, 2d4 Scoundrel, 1d4 Scout) | Jedi, Scoundrel, Scout | 29 / 24 | PT-RQ-001 |
| `feats.starting-class-feats` — Linguist / Shake It Off absent (production treats `*` feats as prerequisite-conditional) | Noble, Scout | 10 / 10 | PT-RQ-002 |
| `feats.starting-class-feats` — Noghri Soldier without Pistols/Rifles proficiency (species suppresses class proficiencies) | Soldier | 1 | species data; no new question |
| `feats.chosen-count` — two chosen feats for species with no entry in the oracle's species table | all | 4 | extend the source table (owner) |

## 5. Production defect queue (found by the harness; **nothing was changed**)

D-1 to D-5 are in the Phase 0 report §10. New in Phase A:

| ID | Evidence (offline) | Expected | Owner | Severity |
|---|---|---|---|---|
| **D-6** | `talent-step.js` graph node state treats an exception during prerequisite evaluation as `legal: true` (static reading, Phase 0). | Fail closed, as `validateFinalProgressionPrerequisites` does. | Talent step / AbilityEngine | Medium |
| **D-7** | A-002 Noble, Bith, Int 16 (base 14 + 2): the language step reports "Linguist was found and counted" and grants a Linguist bonus language, but the compiled plan contains **no Linguist feat**. | Under either reading of PT-RQ-002 an Int 16 Noble qualifies, so the feat should be granted, or the language bonus should not be. | Class grant ledger / finalizer plan compile | Medium |
| **D-8** | A-048 (and the Phase 0 probe): Adaptable Talent is offered as available in the L1 general-feat step; its required choice resolves through `getOwnedTalentChoices`, which is empty before the talent step, so the dialog has zero options and the commit silently cancels (no notification). | Either do not offer it when no option exists, or resolve options as the feat text describes (whether "talents you could take" vs "talents you own" is a rules reading → owner). | Feat step / FeatChoiceResolver | Medium |
| **D-9** | `FeatChoiceResolver.getWeaponProficiencyChoices` reads `_registry` synchronously; the registry loads lazily (first choice dialog). Before it loads, a "Weapon Proficiency (Simple Weapons)" prerequisite is not recognized: Returning Bug and Improvised Weapon Mastery are hidden for a Scout on a cold start and offered after any feat-choice dialog has run (reproduce with `--cold-registry`). | Legality must not depend on load order: load the registry before evaluation or evaluate asynchronously. Live impact (whether a sheet render warms it first) is a Phase B check. | FeatChoiceResolver / prerequisite path | Medium |

Observations, not defects: the plan validator warns that several system fields are set to objects (`system.class`, `system.speciesRules`, …) on every build; the suggestion engine logs ~500 console errors per offline scenario because it tries to create a temporary actor (offline-only; no effect on choices).

## 6. Owner decisions pending (new in Phase A)

- **PT-RQ-001** — starting-credit dice for Jedi, Scoundrel and Scout (register entry appended).
- **PT-RQ-002** — conditional `*` class starting feats (register entry appended).
- **Oracle source verification** — check `tools/playtest-bot/oracle/sources/core-heroic-classes.source.json` against the printed Core Rulebook, fill in page numbers, set `sourceVerified: true`. Until then no claim counts as `INDEPENDENT_SOURCE_BACKED`.
- Whether D-7, D-8 and D-9 should be fixed (separate, reviewed production PRs; not part of this harness).

## 7. Phase B entry checklist (not started)

1. Owner approves Phase A.
2. Owner provides the dedicated v13 test world (O-7) and its world id for the allowlist.
3. Capture `baseline-fresh-world.profile.json` from `HouseRuleService.getAll()` in that fresh world (O-4); record the Foundry build (O-8).
4. Build the Fast Mode live port with the same port API as `offline-shell.mjs`, driving the real `ProgressionShell` (O-1), using the ledger before every write and `ActorEngine.updateActorFlags` for the provenance tag (O-2).
5. Five-character live pilot, then benchmark (safeguard 6), then the level-up driver through `LevelupShell` (five-actor L1→5 pilot first).

## 8. Known limitations of the offline layer

- No materialization, ActorEngine apply, certification, credit settlement, reload or duplicate-finalization refusal: those are Fast Mode evidence.
- The `intro` step is skipped offline (presentation only).
- Derived values (BAB, defenses, damage threshold) are not checked offline; `evidenceFromActor` reads them in Phase B.
- UX-only button dialogs are answered by a fixed documented policy ("stay" on the Force Sensitivity return-to-skills prompt).
- Attribute methods: point-buy only (O-3); fixed arrays are a planned extension.
- Harness tests must not spell out real feat names: `tools/architecture-census/feat-mechanical-matrix.mjs` counts any top-level `tests/*.mjs` that contains a feat name as test evidence for that feat. Fixture feat names are read from the oracle source table or are neutral placeholders (`tests/playtest-bot-oracle.test.mjs`).
