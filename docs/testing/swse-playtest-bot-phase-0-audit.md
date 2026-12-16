# SWSE V2 Automated Playtest Bot — Phase 0 Evidence Audit and Architecture Design

**Status:** Phase 0 deliverable, ready for owner review. **No harness code has been written. No production file has been changed.**
**Covers:** Unified Directive v2 (Mode A chargen 50 · Mode B level-up 200 base + 75 deep) and **Addendum 01** (Fast Mode / UI Mode, QA Console, shared scenarios, sheet and app inspectors).
**Audited at:** `47257a6e32d3ba04267757cd00a6c1ce8634cf3f` (default-branch HEAD, 2026-12-16), branch `claude/quirky-edison-j11np9`.

Every claim cites a file and line at that SHA. Anything not provable statically is marked **[runtime-unconfirmed]** and becomes a Phase B pilot check. This document makes **no rules decisions**. Owner decisions (§14) are engineering and scope choices only.

---

## 1. Summary

1. **Both workflows can be automated with zero production changes.** Chargen and level-up have real, reachable entry routes: `launchNewProgression()` and `launchProgression(actor)` (`progression-entry.js:205`, `:244`). Both shells end in one finalization gateway. That gateway materializes the world actor, flushes the session and applies the plan through ActorEngine and TransactionEngine (`progression-shell.js:4094` → `progression-actor-persistence.js:113` → `progression-finalizer.js:373`).
2. **A non-rendered ("headless") Fast Mode is not possible without production changes, and building one would test a path no player uses.** The steps are coupled to the rendered DOM:
   - the summary step's `syncFromDom` runs inside the finalize gateway (`progression-shell.js:4115–4122`);
   - the attribute step has no `data-action` controls, only step-local listeners (`attribute-step.js:1247–1426`);
   - skills, languages, talents and summary read `shell.element`.

   **So Fast Mode renders the real shell and drives it in-client by calling the same handlers a click reaches.** UI Mode drives the same rendered shell from an external Playwright browser with real pointer and keyboard input. Fast Mode earns `FOUNDRY_TESTED`. Only UI Mode earns `UI_TESTED`.
3. **Fast Mode cannot skip screens; it can skip only human-paced interaction.** Every active step is still entered, rendered, committed and exited through the shell, because the shell lifecycle (checkpointing, applicability recompute, `onStepExit` commits, `syncFromDom`) lives in the navigation path. Fast Mode's speed comes from no pointer simulation, no visibility or scroll checks, no animation waits and no screenshots, while keeping every production boundary (§5.2).
4. **Determinism.** Foundry dice (credits, level-up HP) are seedable test-side through `CONFIG.Dice.randomUniform`. **Attribute rolled methods use `Math.random`** (`attribute-step.js:66,73,521`), so they cannot be seeded or replayed. Point-buy is recommended for both modes (O-3).
5. **Tagging (Addendum §9) is doable through an existing governed gate:** `ActorEngine.updateActorFlags(actor, 'foundryvtt-swse', key, value, { recalc: false })` (`actor-engine.js:2091`; `recalc:false` per `tests/actor-engine-flag-governance.test.mjs`). The key is a new flag schema, so it needs approval (O-2). Deletion authority is three-factor: tag + run ledger + production-stamped `system.progression.completedSessionId` (`progression-finalizer.js:1887`).
6. **UI Mode needs a running Foundry v13 server reachable by Playwright, and a GM login.** This container has Playwright and Chromium but **no Foundry install or licence**. Phases B–C live runs therefore need the owner's world, or a reachable one (O-7). The in-game QA Console can launch Fast Mode, but it **cannot** control an external browser. It can display UI Mode results only by importing the runner's result files, unless an authenticated bridge is separately approved (O-10).
7. **Five suspected production risks** the harness asserts against (§10; none fixed): an unnamed actor re-enters chargen at level-up; a zero-candidate or catalog-failure feat step passes validation; level-up's legacy step fallback; silent Next refusals; feat shortfall treated only as a "caution".

---

## 2. Entrypoint map

### 2.1 Chargen

| Stage | Production route | Evidence |
|---|---|---|
| Launch | `launchNewProgression({actorType:'character'})` builds a **transient** actor (`new Actor(…, {parent:null})`, name `"New Character"`, level 0), then `launchProgression` | `progression-entry.js:172–234` |
| Route | `_isChargenIncomplete`: level 0, empty name or `"New Character"`, or no class → chargen | `progression-entry.js:113–154`, `:324` |
| Shell | `ChargenShell.open`; rollout guard `RolloutSettings.shouldUseUnifiedProgressionByDefault()` returns `null` if disabled | `chargen-shell.js:109–133` |
| Init | `open` → `_attemptSessionRecovery` → `_initializeSteps` → `_initializeFirstStep` → `render` | `progression-shell.js:188–232` |
| Session | `new ProgressionSession({actor,mode,subtype})`; `sessionId = mode-actorId-Date.now()` (volatile) | `progression-shell.js:265–271`; `progression-session.js:71` |
| Active steps | `ActiveStepComputer.computeActiveSteps`: registry order → applicability → subtype adapter → final last. **Errors return `[]`** | `active-step-computer.js:69–147` |
| Commit | `_commitNormalized(shell,key,value)` → `progressionSession.commitSelection` (+ `buildIntent` mirror) | `step-plugin-base.js:538–561` |
| Item commit | `commit-item` → `_onCommitItem` → `plugin.onItemCommitted(itemId, shell)` | `progression-shell.js:128`, `:4525–4565` |
| Next | `next-step` → `_onNextStep`: `getBlockingIssues` → `onStepExit` → checkpoint → next *applicable* step. **A refusal is only a notification** | `progression-shell.js:123`, `:3980–4033` |
| Confirm | `confirm-step` or Next on the last step → `_onFinalizeProgression` | `progression-shell.js:125`, `:4075–4086` |
| Finalize | `syncFromDom` + `validate` → `runFinalizationWithDraftLifecycle` {materialize once → flush → `finalize`}; discards its own actor only on a known non-commit | `progression-shell.js:4094–4232`; `progression-actor-persistence.js:46–158` |
| Finalizer | transient guard → idempotency (`completedSessionId`) → readiness → adapter → doc type → compile → validate plan → **`validateFinalProgressionPrerequisites` fail-closed** → ActorEngine apply (reports `rollbackOutcome`) → certify → `settleProgressionCredits` | `progression-finalizer.js:373–557` |
| Dry run | `ProgressionFinalizer.dryRun` → `{success, plan, validation}`; `success` ≠ `validation.isValid` | `progression-finalizer.js:309–370` |
| Readiness | chargen requires only class + attributes + resolved credits | `progression-finalizer.js:1016–1029` |

### 2.2 Level-up

| Stage | Production route | Evidence |
|---|---|---|
| Launch | `launchProgression(actor)` on a persisted actor | `progression-entry.js:244` |
| Route | Same check. **A persisted actor still named `"New Character"` routes to chargen** (D-1) | `progression-entry.js:132` |
| Shell | `LevelupShell.open`, same rollout guard | `levelup-shell.js:32–55` |
| Active steps | `computeActiveSteps(actor,'levelup',…)`, `intro` removed. Maintenance/single-step options inject or isolate steps. **Zero descriptors → legacy `LEVELUP_CANONICAL_STEPS`** | `levelup-shell.js:111–180`, `:299`, `:315` |
| Nodes | `class`, `base-class-survey`, `prestige-survey`, `attribute` (increase work only), `skills` (entitlement only), feats, talents, `languages`, Force nodes, `share-talent`, `medical-secrets`, `starship-maneuvers`, `levelup-review` | `progression-node-definitions.js:90–870` |
| Class | `ClassStep` + `evaluateClassEligibility`; prestige shown with locked states | `class-step.js:22`, `:73–113`, `:262` |
| HP | `HPGeneratorEngine.resolveMethod({newLevel,hpGeneration,maxHPLevels})`; roll → `RollEngine.safeRoll('1d<HD>')` | `summary-step.js:903–939`, `:985–995` |
| Prophet | Force Disciple: `SWSEDialogV2.wait` **inside `finalize`**, before compile | `progression-finalizer.js:415–427`; `prophet-vision-decision.js:40–51` |
| Readiness | HP resolved, increases match manifest, multiclass starting feat, `validateLevelUpRequiredSelections` | `progression-finalizer.js:1031–1063`; `levelup-finalization-audit.js:225` |
| Audit | `auditLevelUpActorAfterFinalization`; failure → `{success:false, committed:true}` (applied, audit disagrees) | `progression-finalizer.js:503–525`; `levelup-finalization-audit.js:326` |
| Manifest | `buildLevelUpEntitlementManifest` → `flags.foundryvtt-swse.levelUpEntitlementManifest` | `levelup-entitlement-manifest.js:358` |

A level-up PASS requires `success === true`. `committed:true` with `success:false` is a FAIL on an actor that **was** mutated: it must not be retried, and its downstream transitions become `BLOCKED` (upstream).

---

## 3. Per-step interaction surfaces (chargen, `subtype:'actor'`)

Order (`chargen-shell.js:6–13`): intro → species → attribute → class → l1-survey → background → skills → general-feat / class-feat → general-talent / class-talent → languages → [Force nodes] → [starship-maneuvers] → summary.

| Node | Player control | Candidate source | Dialogs / prompts | Plan (both modes) |
|---|---|---|---|---|
| `intro` | `skip-intro` / `continue` | — | `galactic-profile` prefills | Standard path only. Galactic Profile is never used for randomized suites |
| `species` | `commit-item`; `select-species-variant`; `select-species-ability-choice` | Rendered rows + availability | RD-001: multi-publication species **require** an explicit publication (`species-step.js:258–266`, `:795`); Near-Human builder | Seeded species → seeded offered publication (never defaulted) → seeded ability choice. Near-Human excluded (O-5) |
| `attribute` | **Step-local listeners** `[data-method]`, `[data-array-type]`, `[data-delta]`, `[data-ability]`, `[data-attr-auto-assign]` | Pool `livingPointBuyPool → pointBuyPool → 25` (`attribute-step.js:128–133`) | species-fixed override | Point-buy; seeded allocation **spending exactly the full pool** (no assumption about underspend legality); no override |
| `class` | `commit-item` | Rendered rows; `evaluateClassEligibility` | — | Assigned by quota |
| `l1-survey` | msurvey controls | `validate()` always valid (`mentor-survey-step.js:201`) | — | Advance and record. **[runtime-unconfirmed: no entitlement side-effects]** |
| `background` | `commit-item`; `BackgroundChoiceDialog` | Active only if `ChargenRules.backgroundsEnabled()` | choice and custom-planet dialogs | Seeded offered option; never custom |
| `skills` | `skill-train` / `skill-untrain` | Rendered trainable list, remaining picks | — | Seeded unique picks to 0 remaining |
| feats | `commit-item` | Rendered available feats, cross-checked read-only with `step._legalFeats` | `FeatChoiceDialog.prompt` (`feat-step.js:2203`); `SWSEDialogV2.wait` (`:2354`) | Seeded pick → seeded offered sub-choice; re-read after each commit (`feat-step.js:2141–2159`) |
| talents | `enter-tree` → `commit-item` / `focus-talent` → `exit-tree` | Rendered accessible trees → rendered selectable nodes | `FeatChoiceDialog.prompt` (`talent-step.js:3208`) | Seeded accessible tree → seeded selectable talent |
| `languages` | `select-language`; `add-custom-language` | Rendered options, remaining slots | `CustomLanguageDialog` | Seeded offered languages; never custom |
| Force nodes | `commit-item` | Only when entitled | — | Driven only when active; step list re-read after feat commits |
| `summary` | name input; `roll-credits` / `use-max-credits` / `use-average-credits`; `confirm-step` | `creditsState`, `issuesSummary` | `enter-store` / `skip-store` | Seeded unique name (always, see D-1); credits via the button the profile offers, dice seeded; store skipped |

**Candidate policy (engineering):** the **rendered** option set is primary, because it is what a player can choose. Step internal state (`_legalFeats`, `_noChoicesAvailable`, …) is read read-only as a cross-check, isolated in one adapter file per step so refactor drift is contained and visible. Any disagreement is recorded as eligibility evidence. In UI Mode, the rendered set is also compared against the production prerequisite evaluator (Addendum §3).

---

## 4. Existing coverage inventory

| Area | Existing evidence | Covers | Gap |
|---|---|---|---|
| Session | `tests/helpers/session-harness.mjs` (real `ProgressionSession`) | commit/merge/schema | — |
| Real data | `tests/helpers/pack-shim.mjs` (`game.packs` over `packs/*.db`) | Registries under Node | — |
| Plan compile | `galactic-profile-end-to-end.test.mjs` (real session → real `_compileMutationPlan`) | No duplicate grants, wallet | Randomized step-driven discovery; persistence |
| Feat step | `feat-step-chain-refresh.test.mjs` | Refresh wiring (legality stubbed) | Real `_getLegalFeats` on real packs |
| Talents | `talent-progression-harness.mjs`, `talent-progression-policy.test.mjs` | Cadence + tree pool | Graph-stage picks |
| Finalizer safety | `progression-finalize-idempotent-session`, `…-lifecycle-failure-injection`, `…-settlement-failure-injection`, `finalization-prerequisite-validator-fail-closed` | Idempotency, discard, settlement, fail-closed | — (negative-control references) |
| Level-up | `ability-increase-*`, `hp-house-rule-authority`, `mentor-survey-multiclass*`/`prestige*`, `class-bab-canonical-progression`, `command-levelup` | Manifest pieces, HP policy, BAB | **Nothing drives `LevelupShell` through a level** |
| Live / UI | `post-merge-foundry-runtime-acceptance-plan.md` §5 (manual) | Manual checklist | **All Fast and UI live coverage** |

---

## 5. Architecture: shared core, two modes, two drivers

### 5.1 Layering

```
                        shared core  (tools/playtest-bot/core)
   scenario schema · seed/PRNG · coverage-guided picker · trace · run ledger
   house-rule profile guard · world guard · oracle (source-cited) · reporter
                 │                                        │
      ┌──────────┴───────────┐                ┌───────────┴──────────┐
      │  FAST MODE (in-client)│                │  UI MODE (external)   │
      │  GM macro / QA Console│                │  Playwright → Chromium│
      │  → foundry/fast/*     │                │  → logged-in GM client│
      └──────────┬───────────┘                └───────────┬──────────┘
        ChargenDriver  LevelupDriver            ChargenDriver  LevelupDriver
        (step adapters: handler dispatch)       (page objects: real clicks/keys)
                 └──────────────┬──────────────────────────┘
          real rendered ChargenShell / LevelupShell → real Confirm
          → runFinalizationWithDraftLifecycle → ProgressionFinalizer → ActorEngine/TransactionEngine
                                │
          PersistenceReader (collection read · sheet reopen · batched world reload)
          → IndependentOracle → Reporter (mode-tagged; FOUNDRY_TESTED / UI_TESTED)
```

There are **four drivers in total** (chargen and level-up × Fast and UI). They share the scenario format, the picker, the oracle and the reporter, but each driver has its own acceptance gate. The chargen and level-up results never merge into one pass rate.

### 5.2 Fast Mode: which interfaces it uses

| Need | Interface | Category |
|---|---|---|
| Start chargen | `launchNewProgression` (exported) | **Production, used as is** |
| Start level-up | `launchProgression(actor)` (exported) | Production, used as is |
| Read step list / current step | `shell.steps`, `shell.currentStepIndex`, `shell.stepPlugins` | Production instance state, read only |
| Commit an item | `shell.options.actions['commit-item']` path, or `.click()` on the rendered `[data-action=commit-item][data-item-id]` element | **Test-only adapter** over the shell's own action handler |
| Attribute controls | `.click()` / input events on the rendered elements (the only entry the step has) | Test-only adapter, DOM dispatch |
| Next / Back / Confirm | the rendered `next-step` / `previous-step` / `confirm-step` controls | Test-only adapter |
| Dialogs | `Hooks.on('renderApplicationV2')` → identify the dialog → seeded pick from its rendered options → its own submit control | Test-only adapter (DialogResponder) |
| Observed effect | `progressionSession.getSelectionRevision()` (`progression-session.js:289`), `currentStepIndex`, dialog close | Production, read only |
| Preflight | `ProgressionFinalizer.dryRun` (public static, read only) | Production, preflight evidence only |
| Seeded dice | `CONFIG.Dice.randomUniform`, swapped per roll window and restored in `finally` | Foundry config, test world only **[runtime-unconfirmed: confirm `RollEngine.safeRoll` honours it]** |
| Tag | `ActorEngine.updateActorFlags(…,{recalc:false})` after verification | Production governed gate (O-2) |

**Fast Mode deliberately does not:**
- call `ProgressionFinalizer.finalize` directly;
- build sessions with `commitSelection`;
- call `_onFinalizeProgression` or other private shell methods directly;
- skip steps or patch production modules.

The **only** private state it touches is the read-only cross-check fields in §3.

**Limitation (not bypassed):** Fast Mode must wait for real renders. Any step that schedules auto-advance (`getAutoAdvanceConfig`, e.g. feats with a 700 ms delay, `feat-step.js:2664–2672`) is handled by waiting for the shell's own navigation, never by cancelling it. A non-rendered Fast Mode would need a production seam: a DOM-free commit API on each step plus a DOM-free summary sync. That is listed as optional future change P-1. It is not proposed now.

### 5.3 UI Mode: how it interacts with Foundry

- An **external Playwright runner** (`tools/playtest-bot/ui/`) launches Chromium, opens the test world's join page, logs in as the GM test user (credentials from local env vars, never committed), and waits for `game.ready`.
- It interacts only through **page objects keyed by the shell's public `data-action` and data attributes** (e.g. `[data-action="commit-item"][data-item-id="…"]`). It uses Playwright's actionability checks for visibility, enabled state, stability and receiving events, plus real `click`, `fill` and `keyboard`.
- **Read-only state probes are allowed** via `page.evaluate`: for example, reading the rendered candidate list's data attributes, or `game.actors.get(id)` for the persistence verifier. Every page object uses a code-review lint rule (§12) that forbids `page.evaluate` calls that invoke actions, commits or finalization.
- UI assertions from Addendum §3:
  - control visibility and enabled state;
  - ineligible rows not committable (click → no revision change);
  - dialogs appear and complete;
  - Back/Next preserves selections (revision and selected IDs unchanged);
  - focus and scroll (`document.activeElement`, scroll offsets) around re-renders;
  - no duplicate windows (`foundry.applications.instances` count per class);
  - summary text matches the committed session;
  - finalization notification;
  - the sheet reflects the persisted actor.

  The runner also captures screenshots on failure (optionally before and after each step), `console` and `pageerror` events, and failed network requests.
- **UI limitations, recorded rather than worked around:**
  - attribute drag-and-drop (`pointerdown` sources, `attribute-step.js:1371`) is tested with real pointer moves, with the click alternative (`:1426`) as a separately reported variant;
  - the talent graph is SVG; nodes are selected by their data attributes, never by coordinates;
  - the intro splash animation must finish or be skipped through its own `skip-intro` control;
  - any control reachable only by hover, or only after a timing window, is reported `BLOCKED` with evidence rather than forced.

### 5.4 Status vocabulary (Addendum §8 mapped to Directive §10)

| Report status | Directive reason codes it carries |
|---|---|
| `PASS` | — |
| `FAIL` | `FAIL_ELIGIBILITY`, `FAIL_DEAD_END` (incl. `NO_LEGAL_CANDIDATES`), `FAIL_FINALIZATION`, `FAIL_MECHANICS`, `FAIL_PERSISTENCE`, `FAIL_UI` |
| `BLOCKED` | `BLOCKED_ENVIRONMENT`, `BLOCKED_UPSTREAM`, `CONTENT_BLOCKED`, `HUMAN_DECISION_REQUIRED`, `REPLAY_POOL_DRIFT` |
| `DEFERRED_RULES_REVIEW` | register decision ID |
| `NOT_IMPLEMENTED` | suite/mode not built (shown in the console, never green) |
| `SKIPPED` | `COVERAGE_EXCLUDED` (e.g. Near-Human), operator deselection |

Certification dimensions are kept separate: `OFFLINE_TESTED` (Node), `FOUNDRY_TESTED` (Fast or UI, real world), `UI_TESTED` (UI Mode only).

---

## 6. Shared scenario format (`swse-playtest-scenario-v1`)

One file per scenario. Both modes consume the same file. A trace is the scenario plus what actually happened.

```jsonc
{
  "schema": "swse-playtest-scenario-v1",
  "scenarioId": "A-017",
  "suite": "chargen",                       // chargen | levelup
  "seeds": { "run": "20261216", "scenario": "0x9a3f…", "prng": "sfc32+xmur3@1" },
  "intent": {                                 // what the generator was asked for (quotas), never a pre-chosen build
    "startingClass": "Scoundrel",
    "attributeMethod": "point-buy",
    "levelPlan": [ { "toLevel": 2, "classIntent": "same" }, { "toLevel": 3, "classIntent": "multiclass" } ]
  },
  "environment": { "gitSha": "…", "systemVersion": "4.3.0", "foundryBuild": "…", "houseRuleProfile": "core-default@1", "houseRules": { "…": "…" } },
  "decisions": [                              // appended during the run; the replay recipe
    { "seq": 1, "step": "species", "kind": "item",
      "candidates": { "ids": ["…sorted…"], "hash": "sha256:…", "source": "rendered", "crossCheck": "match" },
      "selected": "…id…", "label": "Twi'lek", "revisionBefore": 3, "revisionAfter": 4 },
    { "seq": 2, "step": "species", "kind": "publication", "candidates": { "ids": ["…"] }, "selected": "…" },
    { "seq": 9, "step": "general-feat", "kind": "dialog", "dialog": "FeatChoiceDialog", "candidates": { "ids": ["…"] }, "selected": "…" }
  ],
  "expected": { "oracle": [ { "claim": "trainedSkillCount", "value": 6, "coverage": "INDEPENDENT_SOURCE_BACKED", "cite": { "book": "…", "page": 0 } } ] },
  "outcome": { "status": "PASS", "reason": null, "mode": "FAST", "certification": ["FOUNDRY_TESTED"], "actorId": "…", "sessionIds": ["…"], "durationMs": 0 }
}
```

- **Replay:** re-run the decisions in order. Before each pick, the current candidate hash is compared with the recorded one. On mismatch the result is **`BLOCKED / REPLAY_POOL_DRIFT`**, with a diff of added and removed IDs. The harness never substitutes a new random pick. A separate "re-roll from seed" mode exists and is labelled as a new scenario.
- **Mode B:** a level-up scenario references its chargen scenario and replays it, plus prior-level decisions, from the level-one fixture. Reproducing A-023 at L4→L5 does not need the other 49 actors.
- **Coverage-guided picking:** within each legal pool the picker weights against already-covered identities (species, feats, trees, sub-choices) using a deterministic counter, so the same `run` seed gives the same coverage. Weighting only reorders legal candidates; illegal ones are never offered.
- **Rerun failures:** load the failing scenario IDs from a previous `run.json` and replay those only.

---

## 7. Determinism

- PRNG `sfc32`, seeded from an `xmur3` hash of `"run:scenarioId"`. Level-up sub-seeds use `"run:scenarioId:L<to>:<position>"`. The implementation is in-repo and dependency-free, so Node and browser give identical results.
- Candidates are sorted by compendium `_id`, then name, before sampling.
- Foundry dice: scoped `CONFIG.Dice.randomUniform` swap during credit and HP roll windows only, restored in `finally`.
- **Not seedable:** attribute rolled methods (`Math.random`). Patching the global `Math.random` is rejected as too broad. See O-3 / D-4.
- Excluded from replay equality: document IDs, `sessionId` (`progression-session.js:71`), timestamps, `Math.random` internal IDs (`ability-acknowledgment-service.js:25`, `pending-entitlement-service.js:50`), mentor quips (`species-step.js:1185`).

## 8. Independent oracle

- Hand-authored fixtures under `tests/playtest-bot/oracle/`, each value cited by `{book, page}` or a register ID. Candidate values: class HP numbers and dice, BAB, class defense bonuses, trained-skill formula, class skills, starting feats, starting credit formula, talent cadence, ability-increase levels.
- Seed material, with citations transcribed (not imported): `docs/audits/class-mechanics-step-2-bab.md`, `class-mechanics-step-3-hit-dice-defenses.md`, `class-phase-6c-starting-feats-bonus-feats-feature-unlocks.md` and its ledger JSON.
- **The oracle may never import** producer modules: the manifest builder, `DerivedCalculator`, registries, finalizer, or `packs/*.db`. A static test enforces this.
- Coverage labels: `INDEPENDENT_SOURCE_BACKED` / `CROSS_CHECK_ONLY` (e.g. preview vs persisted) / `NOT_VERIFIED`. Only the first counts toward the independent total. An unsettled rule becomes `NOT_VERIFIED` plus a register entry, never a guess. **No register entries were needed in Phase 0.**

## 9. Safety

- **World guard:** `game.world.id` must be in an owner-configured allowlist, and `game.user.isGM` must be true. Otherwise every mutation path refuses. UI Mode logs in as a dedicated test GM user.
- **House-rule guard:** read the rollout mode, backgrounds enabled, point-buy pool, credit mode and max-credits flag, `hpGeneration` and `maxHPLevels`. **Refuse on mismatch** with the declared profile. Settings are never written.
- **Tagging (Addendum §9):** after the post-finalize verification snapshot, write `flags.foundryvtt-swse.playtest = {runId, scenarioId, fixtureId, mode}` via `ActorEngine.updateActorFlags(..., {recalc:false})`. It is written after the snapshot so the tag can never influence the values that were checked. Actors kept after an indeterminate finalize are tagged too, because they are in the ledger.
- **Deletion:** only when **all three** hold: tag present, actor ID in this run's ledger, `completedSessionId` (or certification history **[runtime-unconfirmed]**) matches a ledger session. Default `cleanup=none`; failures are always retained. Name prefixes are never used.
- **Concurrency:** one live finalization at a time. Reloads are batched (one world reload per batch of N actors, then all N are re-verified). Waits use lifecycle signals with bounded timeouts.
- **Crash recovery:** reconcile the ledger against `completedSessionId` before resuming. A committed session is never re-run.
- **No production UI:** the QA Console is a test-only ApplicationV2 opened from a macro. No sidebar, sheet or settings-menu entry is added. Packaging: the release packager excludes `tools/` and `docs/` (`scripts/build/package-system.js:6–7`, `PACKAGE_EXCLUDE_DIRS` in `tools/release/pack-sources.mjs`), so the harness exists only in development checkouts and never ships to players. The console and drivers still refuse outside allowlisted worlds.

---

## 10. Defect queue (suspected; not fixed; owner review)

| ID | Suspected issue | Evidence | Confidence | Harness handling |
|---|---|---|---|---|
| D-1 | An actor finalized without a name stays `"New Character"`; `launchProgression` then routes it to **chargen**, not level-up | `summary-step.js:283` ("name is intentionally non-blocking"); `progression-entry.js:184`, `:132` | High statically, **[runtime-unconfirmed]** | Seeded names always; dedicated negative-control probe |
| D-2 | A mandatory feat slot passes with **zero picks** when `_noChoicesAvailable` (also set on catalog failure); summary only cautions on a shortfall; chargen readiness checks only class, attributes and credits | `feat-step.js:319,440,563–567,2599–2690`; `summary-step.js:297–303`; `progression-finalizer.js:1016–1029` | High statically; whether `validateFinalProgressionPrerequisites` catches counts is unconfirmed | `NO_LEGAL_CANDIDATES` → FAIL; oracle checks feat counts |
| D-3 | `LevelupShell` falls back to legacy `LEVELUP_CANONICAL_STEPS` when descriptors are empty; `computeActiveSteps` turns any exception into `[]` | `levelup-shell.js:170–173,299,315`; `active-step-computer.js:143–146` | High statically | Route assertion fails the transition if taken |
| D-4 | Attribute rolled methods use `Math.random`, bypassing `RollEngine` and Foundry dice | `attribute-step.js:66,73,521` | Certain | Point-buy only (O-3) |
| D-5 | Blocked Next/commit is notification-only, with no structured result | `progression-shell.js:3999–4002`, `:4529–4541` | By design | Observed-effect assertions |
| D-6 – D-10 | Added in Phase A / B (offline evidence; D-10 blocks live finalization) | see [`swse-playtest-bot.md` §5](swse-playtest-bot.md#5-production-defect-queue-found-by-the-harness-nothing-was-changed) | — | — |

---

## 11. Runtime cost estimates (unmeasured; replaced by the Phase B five-character benchmark)

Assumptions: about 12 active chargen steps, about 4–8 level-up steps; one real render per step; one finalize with ActorEngine apply plus credit settlement; local server.

| Workload | Fast Mode (estimate) | UI Mode (estimate) |
|---|---|---|
| 1 chargen | 10–30 s | 1–3 min |
| 1 level-up | 5–15 s | 0.5–2 min |
| Mode A, 50 chargen | 10–25 min | 1–2.5 h |
| Mode B base, 200 level-ups | 20–50 min | 2–6 h |
| Mode B deep, 75 level-ups | 8–20 min | 1–2.5 h |
| Batched reload passes | +1–3 min per batch | +1–3 min per batch |
| **Full 325-transaction suite** | **≈ 40–100 min** | **≈ 4–11 h** (realistic as a nightly run) |

The full offline rolling suite (`node tools/run-rolling-tests.mjs`) is measured in §13. No performance target is set until the pilot is benchmarked (Addendum §2).

---

## 12. Acceptance tests for the harness itself

Offline (`tests/playtest-bot/`, part of the rolling suite):
1. Seed determinism: same run seed → identical decision lists, twice, in Node; the browser-equivalence check comes in Phase C.
2. The picker never returns an ID outside the candidate set; an empty pool → `NO_LEGAL_CANDIDATES`, never null-success.
3. Replay drift: a mutated candidate pool → `REPLAY_POOL_DRIFT`, no substitution.
4. Oracle independence: static import scan forbids producer modules and `packs/`.
5. Report schema: every result has a mode, certification dimensions and seed. An offline run can never emit `FOUNDRY_TESTED`, and Fast Mode can never emit `UI_TESTED`.
6. Denominators: a run with 50 chargen scenarios reports 50 attempts and 200 level-up slots, with upstream failures counted `BLOCKED`.
7. Deletion guard: a missing tag, ledger entry or session match → refusal (unit-tested with fake actors).
8. UI lint: page objects contain no `page.evaluate` that calls commit, finalize or action handlers.

Live (Phase B/C exit):

9. Negative controls: invalid prerequisite fails closed at finalize; duplicate finalize refused with no second grant; cancel mid-chargen leaves no world actor; the D-1 probe.
10. A deliberately sabotaged scenario (forced illegal pick via a test-only fixture) surfaces as FAIL with a complete trace.

---

## 13. Baseline validation at `47257a6e` (this container, Node v22.23.5)

| Command | Exit | Time | Notes |
|---|---|---|---|
| `node --test tests/galactic-profile-compiler.test.mjs tests/galactic-profile-readiness.test.mjs` | 0 | 1 s | fail 0 |
| `node tools/report-galactic-profile-status.mjs --check` | 0 | 1 s | matrix current |
| `node tools/check-progression-integrity.mjs` | 0 | <1 s | reports 29 existing bypass findings (23 registry, 6 draft-write), informational |
| `node tools/architecture-census/check-architecture.mjs` | 0 | 158 s | ratchet OK (268 < 274) |
| `node tools/phase-5c-ratchet/protected-contracts.mjs --check` | 0 | 1 s | unchanged |
| `node tools/phase-5c-ratchet/feat-contract-validator.mjs --check` | 0 | <1 s | 106 conform |
| `node tools/check-vehicle-crew-assignment-guard.mjs --strict` | 0 | <1 s | |
| `node tools/check-reroll-supersession-guard.mjs --strict` | 0 | <1 s | |
| `node tools/check-system-manifest.mjs` | 0 | <1 s | 68 packs |
| `node tools/run-rolling-tests.mjs` | 0 | 572 s | 1198 passed, 0 failed, 0 excluded |

These are offline baselines only, not Foundry evidence.

---

## 14. Proposed files, phases and owner decisions

### 14.1 Proposed test-only layout

```
tools/playtest-bot/
  core/      scenario-schema.mjs seed.mjs picker.mjs trace.mjs ledger.mjs guards.mjs house-rule-profile.mjs
  oracle/    class-oracle.mjs chargen-assertions.mjs levelup-assertions.mjs
  report/    run-json.mjs report-md.mjs junit.mjs csv.mjs compare-runs.mjs
  offline/   run-offline.mjs                       (Phase A; OFFLINE only)
  foundry/   entry.mjs qa-console.mjs (+ .hbs)      (GM macro target; guards)
             fast/chargen-driver.mjs fast/levelup-driver.mjs fast/dialog-responder.mjs
             fast/step-adapters/<node>.mjs persistence-reader.mjs tagger.mjs
  ui/        package.json (isolated; Playwright dev-only)  playwright.config.mjs
             run-ui.mjs pages/<shell|step|sheet>.mjs chargen.spec.mjs levelup.spec.mjs
  regression.mjs
tests/playtest-bot/  *.test.mjs  oracle/class-table.fixture.json
docs/testing/        swse-playtest-bot-phase-0-audit.md (this)  swse-playtest-bot.md (runbook)
```

No root `package.json`, CI workflow, `system.json`, production script, template or style changes. The only dependency is Playwright, isolated under `tools/playtest-bot/ui/` (O-6).

### 14.2 Phases (Addendum §10 sequence, with Directive gates)

| Phase | Deliverable | Gate |
|---|---|---|
| A — Foundation | Core, scenario schema, oracle fixtures, reporter, offline pilot (5 scenarios via real session, registries, `ActiveStepComputer`, real feat and talent candidate functions, real `_compileMutationPlan`); harness tests 1–8 | `OFFLINE_TESTED` only; owner review |
| B — Fast Mode | Fast chargen and level-up drivers, QA Console (Fast only; other suites `NOT_IMPLEMENTED`). Live pilot: 5 chargen + 20 level-ups (1→5), benchmark → Mode A 50 → Mode B 200 → deep 75 | Separate chargen / level-up gates; 50/50 and 200/200 valid builds expected to PASS for game acceptance; harness milestone met when all are attempted and reported |
| C — UI Mode | Playwright runner; chargen and level-up specs on the same scenarios; then the four actor-sheet inspectors | `UI_TESTED`; separate pass rates |
| D — App Inspector | Runtime discovery (`foundry.applications.instances`, registered sheet classes, `game.swse` launchers); Store, Holonet, GM Datapad, workbenches; destructive actions only on isolated fixtures | Per-app results |
| E — Extended mechanics | Combat, inventory, Force, vehicles/crew, multiplayer (real multi-client only) | Per suite |
| F — Regression automation | Selective reruns, cross-commit compare, optional CI for offline tests (owner approval), perf tracking | — |

### 14.3 Owner decisions pending (engineering and scope only; no rules rulings requested)

| ID | Decision | Recommendation |
|---|---|---|
| O-1 | Fast Mode = **rendered** shell driven in-client through its own handlers (§5.2); a headless Fast Mode is not attempted without production seams (P-1) | Approve |
| O-2 | Tag key `flags.foundryvtt-swse.playtest` written via `ActorEngine.updateActorFlags(…,{recalc:false})` after verification (new flag schema), plus three-factor deletion | Approve |
| O-3 | Attribute method: **point-buy only** (plus fixed arrays if the profile enables them), or approve a production change making rolled methods seedable (D-4) | Point-buy now; D-4 separately |
| O-4 | House-rule profile(s) to certify against; the harness refuses on mismatch and never writes settings | Owner picks one profile per run |
| O-5 | Exclude the Near-Human builder and custom languages/planets from randomized suites (custom entry, not legal-pool selection); `SKIPPED / COVERAGE_EXCLUDED` | Exclude; later suite |
| O-6 | Allow Playwright as an isolated dev dependency under `tools/playtest-bot/ui/` (no root `package.json` exists today; precedent: `tools/release/package.json`, installed with `npm ci --prefix tools/release`) | Approve for Phase C |
| O-7 | Live-run host: this container has no Foundry. Owner runs a local v13 world with the runbook, or provides a reachable test instance plus a test-GM login for UI Mode | Owner local first |
| O-8 | Test-world Foundry version: directive says v13; `system.json` is verified on 14 | v13; record the build every run |
| O-9 | Mode B quotas (fixed before Phase B): base 30 same-class / 20 multiclass (multiclass level seeded in 2–5); prestige attempted in the deep gate only, otherwise `COVERAGE_UNREACHED` | Confirm or replace |
| O-10 | QA Console ↔ UI runner: import result files only (no bridge), or approve an authenticated localhost bridge later | Import-only for now |
| P-1 (future, not requested) | Production seam for DOM-free step commits and summary sync, enabling a faster non-rendered Fast Mode | Not now |

**Implementation Queue (on approval):** Phase A.
**Owner Decisions Pending:** O-1 to O-10. None are rules rulings, and nothing has been implemented.
