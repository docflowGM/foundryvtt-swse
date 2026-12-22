# SWSE Playtest Bot — runbook and Phase A implementation report

Status: **Phase A approved. Phase B Fast Mode tooling built (live port, runner, QA Console, import), offline-tested with fakes only, never run in Foundry yet. The D-10 fix ([docflowGM/foundryvtt-swse#1229](https://github.com/docflowGM/foundryvtt-swse/pull/1229)) is merged into `main` (`1ba138b7`); live finalization opens once the test world serves that commit. Probe mode (no Confirm, no writes) is available either way.**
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
| Guards | `core/guards.mjs` | GM + typed confirmation of the world id; optional test-world allowlist (enforced only when `test-worlds.local.json` exists, owner direction 2026-12-17); house-rule profile comparison (any difference refuses; an `UNCAPTURED` profile refuses everything). Never writes settings. |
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
| **D-10** | `progression-shell.js:4164` passes `sessionId: this.element?.dataset.sessionId \|\| 'unknown'`; nothing sets that attribute, so every shell finalization stamps `completedSessionId: 'unknown'`, skips the duplicate-finalization guard, and shares one provenance id across sessions. **Offline probe:** a repeatable talent re-selected in a later session is silently dropped (`tools/playtest-bot/probes/d10-repeatable-grant-probe.mjs`). Full analysis and the proposed (unapplied) fix: [`swse-playtest-bot-d10-session-id-investigation.md`](swse-playtest-bot-d10-session-id-investigation.md). | Shell passes the canonical `progressionSession.sessionId`; finalizer refuses a missing/placeholder id. | ProgressionShell / ProgressionFinalizer | **High — blocks live finalization** |
| **D-11** | Found by the offline level-up chain (B-002: a level-2 Jedi without Armor Proficiency (Light) was offered and took Armor Proficiency (Medium), whose prerequisite in the pack and in `data/canonical/feats.json` is Armor Proficiency (Light)). Root cause (static + offline probe): `PrerequisiteChecker._checkArmorProficiencyCondition` gathers every owned feat name and every class starting-feat name as a possible armor-proficiency label, and `_normalizeArmorProficiencyTarget` matches bare substrings (`/light/`, `/medium/`, `/heavy/`). "Weapon Proficiency (Lightsabers)" (every Jedi) and "Lightning Reflexes" read as light-armor proficiency; "Weapon Proficiency (Heavy Weapons)" reads as heavy, which satisfies the whole Light → Medium → Heavy chain. Reproduce: `node tools/playtest-bot/probes/d11-armor-proficiency-probe.mjs`. | Only labels that are armor-proficiency labels (e.g. "Armor Proficiency (Light)", `system.armorProficiencies` entries, class armor grants) count, matched as whole words. Proposed, not applied. | PrerequisiteChecker / AbilityEngine | Medium — wrong feats offered as legal (FAIL_ELIGIBILITY class) |
| **D-12** | Two production sources disagree on Scout starting feats: `PROGRESSION_RULES` (`progression-data.js`) lists Armor Proficiency (Light) and not Shake It Off; `ClassAutoGrants` (`class-autogrants.js`) lists Shake It Off* and not Armor Proficiency (Light). The other base classes agree. The grant follows ClassAutoGrants while `PrerequisiteChecker` reads both, so a Scout is light-armor proficient for prerequisites but never owns the feat (offline: B-035, D-065 took Armor Proficiency (Medium) in Scout bonus-feat slots). | One source for class starting feats; its Scout content per the owner's ruling **PT-RQ-004**. | Progression data / class auto-grants | Medium |
| **D-9** | `FeatChoiceResolver.getWeaponProficiencyChoices` reads `_registry` synchronously; the registry loads lazily (first choice dialog). Before it loads, a "Weapon Proficiency (Simple Weapons)" prerequisite is not recognized: Returning Bug and Improvised Weapon Mastery are hidden for a Scout on a cold start and offered after any feat-choice dialog has run (reproduce with `--cold-registry`). | Legality must not depend on load order: load the registry before evaluation or evaluate asynchronously. Live impact (whether a sheet render warms it first) is a Phase B check. | FeatChoiceResolver / prerequisite path | Medium |

Observations, not defects: the plan validator warns that several system fields are set to objects (`system.class`, `system.speciesRules`, …) on every build; the suggestion engine logs ~500 console errors per offline scenario because it tries to create a temporary actor (offline-only; no effect on choices).

## 6. Owner decisions pending (new in Phase A)

- **PT-RQ-001** — starting-credit dice for Jedi, Scoundrel and Scout (register entry appended).
- **PT-RQ-002** — conditional `*` class starting feats: ruled 2026-12-22 (conditional); D-7 fixed offline on `fix/conditional-starting-feat-grants`.
- **Oracle source verification** — check `tools/playtest-bot/oracle/sources/core-heroic-classes.source.json` against the printed Core Rulebook, fill in page numbers, set `sourceVerified: true`. Until then no claim counts as `INDEPENDENT_SOURCE_BACKED`.
- Whether D-7, D-8 and D-9 should be fixed (separate, reviewed production PRs; not part of this harness).
- **PT-RQ-003** — do prerequisites apply to the multiclass starting-feat choice (B-011, B-128 took Armor Proficiency (Medium) without Light there)?
- **PT-RQ-004** — Scout starting feats: which production list matches the printed entry (D-12)?
- **D-11 correction** (armor-proficiency label matching) — proposal in the defect queue; needs a separate production PR if approved.
- **D-10 correction** — approved 2026-12-16 (P1–P3); implemented in [docflowGM/foundryvtt-swse#1229](https://github.com/docflowGM/foundryvtt-swse/pull/1229), awaiting review/merge. Blocks live finalization until served.

## 7. Phase B — Fast Mode live tooling (built; not yet run in Foundry)

| Piece | File | Purpose |
|---|---|---|
| Live environment | `tools/playtest-bot/live/live-env.mjs` | Per-run, removable instrumentation in the GM client: dialogs answered through their own rendered controls (`renderApplicationV2` hook), notification / console / page-error capture, seeded `CONFIG.Dice.randomUniform` per scenario. Never patches production modules or `Math.random`. |
| Live port | `live/live-shell.mjs` | Same API as the offline port, on the real rendered shell: launch via `launchNewProgression({actorType:'character'})`; shell-map actions through the shell's own awaited handler; step-delegated actions by clicking the rendered control (missing control = `FAIL_UI_CONTROL_MISSING`); waits until the shell is idle (no processing, no scheduled auto-advance, render scheduler idle, no open dialog); never presses Next on the last applicable step; Confirm through `confirm-step`. Every route is counted. |
| Host | `live/foundry-host.mjs` | The only file touching `game`. Reads environment (Foundry version/build, SWSE version, served git commit, modules), allowlist, profile and `HouseRuleService.getAll()`. Writes only the tag (`ActorEngine.updateActorFlags`, `recalc:false`) and proven-owned cleanup deletes. D-10 contract check. |
| Runner | `live/live-runner.mjs` | Guards → catalog → per scenario: driver → preflight → ledger `FINALIZE_REQUESTED` → Confirm → `FINALIZE_RESULT` → persisted-actor evidence → preview-vs-persisted cross-checks → oracle → sheet reopen → snapshot → `VERIFIED` → tag → `TAGGED`. Probe vs finalize modes, stop-after-current, reload verification, recovery scan, cleanup, export. Ledger and results in the GM browser's `localStorage`. |
| Verification | `live/live-verify.mjs` | Pure helpers: preview-vs-persisted claims (`CROSS_CHECK_ONLY`), normalized snapshot and reload comparison. |
| QA Console | `live/qa-console.mjs` | GM-only test ApplicationV2, opened from a macro; not registered in production. Run / stop / reproduce / rerun failures / verify after reload / export / recovery / cleanup / capture profile; suite availability table (unbuilt suites shown as NOT_IMPLEMENTED). |
| Import | `report/import-run.mjs` | Validates an exported bundle (catalog fingerprint, every slot present once, no wrong-layer or probe certification) and renders it with the shared reporter (O-10). |
| Evidence probe | `probes/d10-repeatable-grant-probe.mjs` | Read-only reproduction of D-10's lost repeatable grant. |
| Tests | `tests/playtest-bot-live-runner.test.mjs` | 17 tests with a fake host/port: refusals (allowlist, GM, confirmation, UNCAPTURED / differing profile, D-10 gate), ledger-before-Confirm, tag-after-verify, fixed denominators, probe never certifies, failed finalize retained, placeholder stamp → FAIL + safety stop, cleanup ownership, crash-window quarantine, stop-after-current, reload verification, export/import round trip and rejection, browser-safe import graph. |

**What these tests do not prove:** that the real shell, dialogs and sheet behave as the port expects. That is `FOUNDRY_TESTED` evidence from the owner's world. `live-env.mjs` dialog answering and `live-shell.mjs` DOM interaction have no offline execution coverage (syntax and import graph only).

### Owner runbook

1. The Foundry data folder must serve this checkout as `systems/foundryvtt-swse` (development clone or link), so `/systems/foundryvtt-swse/tools/...` loads. Release packages exclude `tools/`. Use `main` at or after `1ba138b7` (D-10 fix) for finalize mode.
2. Open a **disposable** world with the SWSE system (for example "SWSE Playtest", id `swse-playtest`). **Never run the bot in a campaign world.**
3. As GM, type **`/testbot`** in chat (or run the macro `const { openPlaytestConsole } = await import('/systems/foundryvtt-swse/tools/playtest-bot/live/qa-console.mjs'); openPlaytestConsole();`). The console opens ready to run:
   - the world field is pre-filled with the current world;
   - the house rules are scanned (`HouseRuleService.getAll()`): with no committed profile, that scan is the baseline for runs from this console; settings that differ from the system defaults are listed and recorded in every report; a rule changed during a run stops it (press **Rescan house rules** after an intended change);
   - the environment is checked and the log says **Ready** or exactly what is missing.
4. Press **Run** (5 characters, **probe**: walks every step, preflight, no Confirm, no world writes). Export and send the result.
5. **finalize** mode with 5 characters → **Run level-up: base** on that run → reload the world (F5) → `/testbot` → **Verify after reload** → **Export results**.
6. Render on any machine: `node tools/playtest-bot/report/import-run.mjs <file>.run.json`.
7. Optional: **Save scanned rules as a shared baseline file** downloads the scan; committing it as `tools/playtest-bot/profiles/baseline-fresh-world.profile.json` makes every world compare against that committed baseline instead (it takes precedence). Optional allowlist: `test-worlds.local.json` restricts runs to the worlds it lists.
8. Cleanup is `none` by default; failures are always retained; only actors the run provably created are ever deleted.

### Level-up driver (Mode B)

| Piece | File | Purpose |
|---|---|---|
| Driver | `drivers/levelup-driver.mjs` | Same step loop as chargen (`runProgressionScenario`), level-up adapters, separate suite and gate. |
| Adapters | `drivers/levelup-adapters.mjs` | Class by catalog intent among classes production offers **unlocked**: continue an owned class, or (multiclass slot) a new heroic base class the actor does not have — never locked, never prestige (O-9); unreachable intent → `COVERAGE_UNREACHED` (BLOCKED), never substituted. Level-4/8/… ability increases through the attribute step's own +1 controls and lock. HP through the shell's `roll-hp` when production requires resolution (never "use maximum"). Surveys not answered. Feats, talents, skills, languages, Force reuse the chargen adapters. |
| Oracle | `oracle/levelup-oracle.mjs` | Production-independent, per transition: exactly one level gained; class levels sum to the character level; class change matches the intent; HP rose; every prior item kept; no duplicate class item (CROSS_CHECK_ONLY). BAB, defenses, HP-by-hit-die, feat/talent cadence and ability-increase levels are listed as NOT_VERIFIED until a level-progression table is transcribed and owner-verified. |
| Offline chains | `offline/levelup-chain.mjs`, `run-offline.mjs --levelup` | Real LevelupShell steps on the **production mannequin projection** of the previous level (the session's real compiled plan applied in memory by production's own applier; `template.json` item defaults installed as Foundry provides them). OFFLINE_TESTED only — never the Mode B gate. Single-slot replay re-runs only that actor's chain (`--replay run.json --scenario B-019`). |
| Live | `live/live-shell.mjs` (`launch: {kind:'levelup', actor}`), `live/live-runner.mjs` `runLevelup()` | `launchProgression(actor)` with the sheet closed → standalone `LevelupShell` (routing asserted: mode `levelup`). Continues a finalize-mode chargen run (same ledger and slots): per slot, level check → session → ledger `FINALIZE_REQUESTED` → Confirm → result → level-up preview-vs-persisted (level, HP, added items present, no duplicate grants, item count) → oracle → sheet reopen → snapshot → re-tag. A failed transition blocks only that actor's remaining chain; committed slots are never finalized twice on resume; reload verification uses each actor's latest snapshot. QA Console: **Run level-up: base** / **deep**. |
| Tests | `tests/playtest-bot-levelup.test.mjs`, `tests/playtest-bot-live-runner.test.mjs` | Class pools, oracle detection of wrong transitions, preview checks, offline chain + replay; live runner: continuation, ledger order, ownership after level-ups, chain blocking, resume, refusals, reload verification. |

**What offline level-up does not prove:** persistence, the real finalize lifecycle and the inline (sheet-hosted) route. The mannequin projection is production's preview, not the persisted actor.

**Coverage gap exposed by D-11:** neither oracle checks feat/talent prerequisites independently; D-11 was found by reviewing level-up picks, not by an automatic assertion. A source-backed prerequisite oracle (transcribed, owner-verified) is a follow-up.

### Phase B remaining

1. Serve `main` at or after `1ba138b7` (D-10 fix, merged) in the test world.
2. Owner: disposable world (allowlist optional); baseline profile capture; five-character **probe**, then **finalize** pilot with reload verification and benchmark.
3. Level-up pilot: **Run level-up: base** on the five-character pilot run (20 transitions), reload, verify, export.
4. Then the 50-character chargen gate and the 200 + 75 level-up gates.

## 8. Known limitations of the offline layer

- No materialization, ActorEngine apply, certification, credit settlement, reload or duplicate-finalization refusal: those are Fast Mode evidence.
- The `intro` step is skipped offline (presentation only).
- Derived values (BAB, defenses, damage threshold) are not checked offline; `evidenceFromActor` reads them in Phase B.
- UX-only button dialogs are answered by a fixed documented policy ("stay" on the Force Sensitivity return-to-skills prompt).
- Attribute methods: point-buy only (O-3); fixed arrays are a planned extension.
- Harness tests must not spell out real feat names: `tools/architecture-census/feat-mechanical-matrix.mjs` counts any top-level `tests/*.mjs` that contains a feat name as test evidence for that feat. Fixture feat names are read from the oracle source table or are neutral placeholders (`tests/playtest-bot-oracle.test.mjs`).
