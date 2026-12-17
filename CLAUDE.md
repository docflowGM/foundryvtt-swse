# SWSE Foundry VTT v13 — Standing Instructions for Claude

These instructions are persistent for this repository. They record rulings by the project owner; they are not suggestions.

## SWSE Implementation Addendum — No Unauthorized Rules Decisions

**Applies to:** All SWSE Foundry VTT v13 / V2 framework development, including the species overhaul (PR #1037).

**Priority:** Mandatory. This supersedes any earlier instruction that could be read as permitting Claude to resolve ambiguous game mechanics independently.

### 1. Fundamental rule

**Claude is an implementer, not a rules adjudicator.**

Implement mechanics when their behavior is explicitly supported by an authoritative source or by an existing, previously approved project decision.

If implementation requires guessing, inventing, interpreting ambiguous wording, selecting between conflicting sources, or assuming how a mechanic should work, **stop work on that specific mechanic and defer it for review.**

Do not silently substitute a reasonable interpretation. A plausible implementation is not necessarily a canonical implementation.

### 2. What Claude may decide independently

Ordinary engineering decisions: code organization and refactoring; reusing existing V2 systems and interfaces; internal algorithms; regression and integration tests; performance work that does not change behavior; fixing technical defects where intended behavior is already established; preserving compatibility and preventing duplicate grants; implementation details that do not affect published game mechanics. These must preserve existing architectural contracts and approved rules behavior.

### 3. What Claude must not decide independently

Claude must obtain approval before:

- Resolving contradictory rules between published sourcebooks.
- Choosing which publication or errata version takes precedence when authority is unresolved.
- Inventing missing prerequisites, bonuses, penalties, damage types, action costs, durations, or usage limits.
- Deciding how an ambiguous talent, feat, species trait, Force power, or other mechanic functions.
- Converting descriptive text into an automatic mechanical benefit without supporting rules.
- Changing printed rules because an alternative seems more balanced or intuitive.
- Creating a workaround that alters game mechanics to accommodate a technical limitation.
- Changing stacking behavior, bonus types, condition-track interactions, or action economy without established authority.
- Assigning default values to missing published information.
- Treating an unresolved mechanic as fully implemented.

Do not use general Star Wars lore, another edition's rules, or personal interpretation to fill mechanical gaps.

### 4. Mandatory deferral procedure

When an unresolved rules question is discovered:

1. Isolate the affected mechanic. Do not stop unrelated implementation work.
2. Record the published sourcebook, printed page, and exact feature identity.
3. Identify what is explicitly established by the source.
4. Describe precisely what remains ambiguous, missing, or contradictory.
5. Identify the affected Foundry subsystem and why implementation is blocked.
6. Present possible interpretations only when supported by actual source evidence.
7. Mark the mechanic `DEFERRED_RULES_REVIEW`.
8. Continue implementing unrelated, unambiguous mechanics.

Do not choose a preferred interpretation unless previously authorized. A deferred feature may retain its verified description and player-facing summary, clearly distinguishable from automated functionality. It must not silently activate speculative mechanics.

### 5. Rules decision register

Maintain the append-only register `docs/audits/swse-rules-decisions-pending.md`. Every unresolved issue records: Decision ID, rules domain, feature, source (book and printed page), evidence (paraphrased), confirmed behavior, unresolved question, options (source-supported only), recommended ruling (**none unless explicitly requested**), implementation impact, status `DEFERRED_RULES_REVIEW`, decision authority (project owner), and resolution (blank until approved).

Once a ruling is provided, preserve the original question and record the decision, date, and implementing commit. Never overwrite or erase the history of a resolved question.

### 6. Separate certification statuses

Track independently: `SOURCE_VERIFIED`, `DATA_RECONCILED`, `MECHANIC_SPECIFIED`, `IMPLEMENTED`, `OFFLINE_TESTED`, `FOUNDRY_TESTED`, `DEFERRED_RULES_REVIEW`. A source-verified or data-reconciled feature is not automatically mechanically implemented.

### 7. Continue without guessing

Keep processing species and sourcebooks wherever mechanics are unambiguous. Do not hold an entire book hostage because one trait requires adjudication. Implement every independently supported feature, preserve incomplete features as explicitly deferred, report unresolved mechanics separately, and never mark a species or sourcebook as fully runtime-certified while required mechanics remain deferred. Never silently omit a missing mechanical benefit from a completion report. If a deferred mechanic is inseparable from a runtime feature, block that feature rather than ship a misleading partial version.

### 8. Reporting requirements

At the end of every implementation batch report: (1) species/features reviewed; (2) mechanics implemented from established authority; (3) mechanics deferred for rules review; (4) exact questions requiring the project owner's decision; (5) tests performed and results; (6) commits pushed and outstanding technical blockers.

Do not ask for approval on routine engineering decisions. Escalate only decisions that change or establish game rules.

### 9. Authorization boundary

Only an explicit ruling from the project owner, or an already documented and applicable project ruling, authorizes Claude to resolve an ambiguous mechanic. Silence is not approval. A previous implementation is not automatically proof of rules authority. When in doubt, preserve the source evidence, defer the mechanic, and continue with independently verifiable work.

**Final operating principle: Implement what is established. Report what is uncertain. Never invent the rules.**

---

## SWSE V2 — Hybrid Tabletop Adjudication Policy (owner direction, 2026-12-05)

**Applies to:** Phase 5C and every later V2 refactor (Skill Engine included). SWSE supports mixed digital and physical play: with or without
a canvas, tokens, combat tracker, targeted actors or automated positioning.

**Core principle:** players and GMs establish situational facts. V2 authorities execute the mechanical consequences of those facts.

Implementation categories:
1. **AUTO** — the engine has reliable inputs and calculates or executes the mechanic.
2. **DECLARED_CONTEXT** — a player or GM supplies or confirms the circumstances, then the engine calculates or executes the effect.
3. **MANUAL_RESOLUTION** — resolved at the table when reliable automatic execution is unnecessary, inappropriate or impractical. This is an
   intentional design outcome, not automatically an engine defect.

Requirements:
- Never require a canvas, token, target actor or active combat tracker merely to use a feat.
- Allow situational conditions to be declared when reliable game-state data is unavailable. Prefer optional suggestions from existing state
  over mandatory verification.
- Preserve GM authority to adjudicate exceptional situations.
- Make each condition's source explicit: verified, player-declared or GM-confirmed.
- Prevent duplicate application when automated and declared contexts coexist.
- Keep enforcing deterministic mechanics: typed stacking, numerical bonuses, damage calculations, resource costs.
- Do not build substantial geometry, timing or simulation infrastructure solely to automate situational prerequisites.

Engine gaps:
- Retain an engine gap where the engine cannot correctly execute an agreed numerical or state-changing consequence that the project intends
  to support.
- Do not retain a gap solely because Foundry cannot independently verify a circumstance the table can declare.

Certification: a mechanic implemented with declared context or intentional manual resolution can count as correctly implemented when all of
these hold:
- the printed rules are represented accurately;
- the required player/GM action is clear;
- every automated calculation is correct;
- the system does not falsely claim automated enforcement;
- offline tests cover the calculation or the declared-context handling;
- the required live Foundry tests are recorded and completed before final certification.

Intentional manual operation stays distinct from missing implementation. Never silently reclassify an unresolved defect as manual: record
the accepted workflow, its limitations and the owner authority for it.

**Objective:** a faithful SWSE rules assistant, not a mandatory simulation of the entire tabletop environment.


## SWSE V2 — Rules coverage, not automation (owner direction, 2026-12-07)

**Goal:** 100% rules coverage, not 100% automation. Success is measured by how many feats faithfully implement their published rules through an approved execution method, not by how many run custom code.

**Effect categories** (tracked per benefit, never per feat):
- **Automated:** Foundry calculates and applies the mechanic.
- **Declared context:** the player/GM establishes eligibility; Foundry calculates the consequence.
- **Manual resolution:** the player/GM performs the mechanic using the published rules.
- **Unresolved:** missing, incorrect, or lacking rules evidence.

The first three are valid implementations; only the fourth is unfinished work.

**Five standards for certifying an effect as intentionally manual.** All five are required:
1. **Canonical accuracy:** the complete published rule is verified, including limitations, conditions and errata.
2. **Explicit resolution:** a player or GM can resolve it with the available rules and ordinary tabletop procedures.
3. **No false automation:** Foundry never suggests it applied a benefit when it only displayed instructions.
4. **No conflicting code:** no runtime handler can double-apply, override or contradict the manual benefit.
5. **Recorded authority:** the audit says why manual resolution is appropriate and whether it is an approved design decision.

**Feat certification** is derived from effect-level findings and is never assigned by hand. Live Foundry validation is a separate evidence dimension.
- `COMPLETE_AUTO`: every mechanic is correctly automated and verified.
- `COMPLETE_HYBRID`: automated, declared and manual components together cover the complete rule.
- `COMPLETE_MANUAL`: no dedicated automation is required; the complete rule is resolved at the table.
- `PARTIAL`: some mechanics are accepted, others remain unresolved.
- `BLOCKED`: missing rules evidence, incorrect calculations, or required mechanical contracts.

`COMPLETE_MANUAL` counts toward the finished total.

**Do not create engine-contract gaps solely because a feat references** any of the following. They may not need dedicated automation:
- positioning, distance or line of sight that the table can adjudicate;
- encounter timing or once-per-use limits that players can track;
- additional attacks that can be resolved through normal attack procedures;
- special movement or target selection that the GM can determine;
- narrative or situational circumstances that cannot reliably be inferred from character data.

**Calculation defects remain real defects.** Examples: a typed bonus that stacks incorrectly, a penalty that never applies, or a wrong numerical benefit. These are never excused because a GM could correct them by hand.

**Simplest correct implementation:**
- use existing V2 mechanics;
- accept declared circumstances;
- certify genuinely sufficient manual resolution;
- reserve engineering for calculations, state changes and rule interactions that benefit from execution;
- document interface needs for the future UI refactor without implementing them now.

---

Related: the species source research (Phase 4-B audit) is local-only material and is not committed; see `docs/audits/swse-rules-decisions-pending.md` for open rulings.

---

## SWSE V2 — Combat + Skills feat workstream method (owner direction, 2026-12-09)

**Supersession (owner directive, 2026-12-09).** This addendum was first written for PR #1193. That PR is closed out as the Skill Engine
release; do **not** continue the feat backlog on `claude/skill-engine-hard-cutover`. The method below applies to the follow-up feat (and,
if approved, talent) workstream, started from `main` in smaller per-family PRs. Its starting point, inventory and open problems are in
`docs/handoffs/SWSE-V2-COMBAT-FEATS-TALENTS-HANDOFF.md`.

**Scope:** systematically complete the remaining Combat and Skill feats by mechanical
category, using the canonical 353-feat registry, the feat convergence matrix, source certifications and published rules. Do not restart
the audit or rebuild the registry. The inventory counts (about 323 in scope) are a baseline, not presumed completion totals. Do not expand
into the 30 deferred feats unless an in-scope implementation depends on one.

**Category order** (unless dependencies justify another):
- A. Skill feats: training/focus, considered-trained, check bonuses, substitutions, rerolls, Take 10/20/retry, Aid Another/teamwork, skill
  action economy, Force Points on skill checks, Skill Use permissions. Everything through the canonical Skill Engine.
- B. Attack and damage: attack and damage modifiers, extra dice, specialization/proficiency, criticals, range, multiple attacks, weapon
  categories, special attack options.
- C. Defense: Reflex/Fortitude/Will, DR/DT, fighting defensively, cover/concealment, defensive reactions, avoidance, condition mitigation,
  movement- or circumstance-triggered defense. Includes the shared integration for Wary Defender, Resolute Stance and Moving Target
  (ECG-025). Fix the shared integration, not one-off patches.
- D. Combat actions and action economy: action types, Charge/Withdraw, Disarm/Grapple, AoO, Ready/Delay, special attacks, action
  substitutions. Action and resource costs enforced.
- E. Movement and positioning: tactical movement, threatened squares, terrain, prone, position-dependent modifiers, mounted combat.
- F. Vehicle and starship: through the existing Vehicle, Crew, Combat and Skill authorities. Never duplicated.
- G. Cross-domain: combat/skills/Force Points/talents/species/equipment/conditions/teamwork. Verify ordering, stacking, resource costs and
  duplicate prevention.

**Within each category:**
1. Missing runtime implementations first.
2. Verified mechanical errors next.
3. Then partial implementations.
4. Then pending rules review.
5. Then regression checks of completed feats.

**Per feat:**
- (A) Establish canonical behavior from the certified source.
- (B) Identify the owning V2 authority.
- (C) Inspect declarations, consumers and tests.
- (D) Implement through canonical declarations and generic consumers. Change shared authorities only when the integration requires it.
- (E) Test eligibility, activation and rejection, numbers, stacking, costs, conditions, interactions and no double application.
- (F) Record source, effect, owner, tests and limitations.
- A feat is complete only when its complete applicable mechanic is verified. A metadata test alone never qualifies.

**Automation levels** (visible in certification):
- fully automated;
- player-declared;
- GM-adjudicated;
- manual/table-resolved.

A tooltip is not an implementation when the engine could and should enforce the mechanic.

**Continuous execution:**
- Cycle: select a family → review evidence → implement → test → focused validators → update matrix → commit → push → next family.
- Do not stop after a feat, family, commit or category, and do not ask whether to proceed.
- Blockers:
  - rules ambiguity → register it, preserve evidence, leave it unimplemented, continue;
  - major architectural change → document the proposal and alternatives, never bypass protected contracts, continue on unrelated feats;
  - test failure → fix regressions before committing, never weaken tests.
- Stop the workstream only if safe progress is genuinely impossible.

**Duplicates:** retire handlers that duplicate V2 functionality once parity is shown. Domain owners:
- ActorEngine: mutations.
- TransactionEngine: credits and purchases.
- DerivedCalculator: derived statistics.
- ProgressionEngine: advancement.
- Skill Engine: skill checks.
- Combat authorities: combat resolution.
- Vehicle authorities: vehicle and crew outcomes.

No new feat runtime.

**Tracking:** a rolling completion matrix by category, recording per feat:
- id and name;
- category;
- source;
- original and new status;
- mechanical owner;
- implementation;
- tests;
- automation level;
- remaining issues.

Status totals are mutually exclusive and each feat is counted once. Effects are never counted as complete feats.

**Regression:**
- focused tests after each family;
- the broader Combat + Skills suite at category checkpoints;
- the full rolling suite after shared-authority changes.

Preserve identities, provenance, certification history, combat invariants, Skill Engine single authority, advancement legality, equipment,
species and vehicle integration, and the existing UX.

**Checkpoints** (after each category; not requests for permission):
- reviewed, verified-complete, corrected, partial and rules-blocked counts;
- remaining count;
- files;
- tests;
- commit SHA and push status.

A consolidated report at the end of the session.

**Priority:** maximize verified, canonical, mechanically correct completion. Finish coherent families rather than scattering partial work.
Prioritize missing, incorrect and partial feats before certifying pending-review feats. Never sacrifice source accuracy, architecture or
regression coverage for speed. Never merge a workstream PR without the owner's final approval.


---

## SWSE V2 — Standing addendum: rules blockers must not stop implementation (owner direction, 2026-12-09)

**Applies to:** all remaining feat and talent implementation work.

**Log it and move on.** When a feat or talent needs a rules interpretation, an architectural decision or an explicit owner ruling, do not stop the
workstream to ask. Instead:
1. Record the blocker in the append-only register `docs/audits/swse-rules-decisions-pending.md`: canonical name and ID; sourcebook and printed page;
   the exact question; what the published rules establish; why implementation cannot safely proceed; which effects are blocked; source-supported
   interpretations (if any); any V2 authority or protected-contract dependency.
2. Mark the unresolved effect `DEFERRED_RULES_REVIEW`; keep the feat's implementation status accurate. Never classify it complete.
3. Implement any independent, unambiguous benefit of the same feat that does not assume the answer.
4. Move immediately to the next unblocked feat or family. Do not pause or repeatedly ask.
5. Report new blockers at the next checkpoint in a concise "Owner Decisions Pending" section.

**Boundaries:** never invent an interpretation, assume approval or add speculative mechanics to bypass a blocker. Do not build a new implementation
because an existing authority needs an amendment. For protected-contract changes, document the proposed amendment and continue unrelated work.
A deferred feat is a documented dependency, not a failure. Interrupt the owner only when a decision blocks the entire remaining program.

Keep two queues: **Implementation Queue** (source-supported work doable now) and **Owner Decisions Pending**.


---

## Mandatory Architecture Context Graph Workflow (owner direction, 2026-12-17)

Before beginning any coding, audit, refactor, debugging, migration or UI implementation task:

1. Verify the current repository and branch.
2. Query the graph: `node tools/architecture-context/cli.mjs query --query "<task>" --max-tokens 1800`.
3. Consult the skeleton (`... skeleton --scope <directory>`) and the published snapshot in `docs/architecture/generated/`.
4. Identify relevant dependencies, consumers and canonical V2 authorities.
5. Inspect the actual source code before making changes.

After changes:

1. Refresh the working graph (any command refreshes it automatically) and check impact paths and new structural findings (`doctor`).
2. Run applicable tests and validators.
3. Once source changes have settled, run `node tools/architecture-context/cli.mjs publish` then `publish --check`.
4. Include the generated snapshot in the development PR; no separate architecture-only commit for trivial edits.

The graph and published snapshot are navigation and diagnostic references. They do not supersede the source code, the V2 contracts, rules authorities or verified runtime behavior. Static findings are leads, never permission to modify or delete code. Orphan candidates are not proof of dead code. `publish` never commits or pushes.


---

## SWSE V2 — Architectural Realignment and Orphan Preservation Policy (owner direction, 2026-12-17)

**Scope.** The architecture remediation program is an architectural integration and structural-integrity investigation. It is not a game-mechanics audit, a test-certification campaign, feature development, a style or performance cleanup, or a file-count reduction. The central question: *are components disconnected, incorrectly connected, duplicated, or owned by the wrong V2 authority, and what brings the architecture into alignment?*

**Investigate:** disconnected functionality; broken connections (imports, exports, registrations, hooks, dynamic loaders); architectural ownership; competing implementations; legacy remnants; incomplete integration; dependency boundaries.

**Out of scope** (record in the existing backlog and continue): rules certification, exhaustive mechanical testing, feature work, cosmetic UX, broad performance work, unrelated style cleanup, deleting files to shrink the repository, repairing every unused export. Tests are supporting evidence for structural changes; use focused regression tests to prove a repaired connection or consolidated authority.

**Phases** (applied subsystem by subsystem): A — Connection Integrity; B — Canonical Ownership; C — Reconnection and Consolidation; D — Structural Validation (existing gates plus targeted regression tests).

**Use every part of the buffalo.** The orphan candidates and unused-export candidates are an investigation queue, never a deletion queue. Static unreachability is not uselessness. Preserve useful functionality, but integrate it into the correct V2 single source of truth rather than reactivating a competing authority. Recover functionality only where it belongs in the intended architecture; record unrelated opportunities separately instead of expanding the system. Retain incomplete work that has a documented purpose, and audit documents holding unresolved work. Remove obsolete or redundant code only after dependencies, the replacement and remaining responsibilities are verified, and only with owner approval. A module that works and belongs where it is is left alone.

**Per-candidate audit** (purpose, reachability, value, ownership, disposition) and the reporting format (**Code removed** and **Value recovered** reported separately) are defined in `docs/audits/architecture-remediation-tracker.md`. Reconcile against `docs/audits/h1-module-disposition-review.md`, whose dispositions are proposals, not authorization.

**Broken imports.** Before repairing one, establish whether the component is meant to be operational. Preserve historical audit artifacts and intentional failure-first specifications rather than reactivating them. The Architecture Doctor must classify findings accurately (existing-but-outside-graph, archived evidence, intentional specification, genuine broken connection) with explicit evidence or narrowly scoped rules, not broad directory exclusions that could hide future defects.

**Working method.** Consult the graph, then verify against source, Foundry loading mechanisms, V2 contracts and prior audits. Prefer coherent subsystem PRs with blast-radius analysis. No compatibility shims or duplicate authorities to preserve obsolete architecture. Route ambiguous rules questions to `docs/audits/swse-rules-decisions-pending.md`. Never merge a PR or begin destructive cleanup without the owner's explicit approval (a merge authorization applies only to the PR it names).
