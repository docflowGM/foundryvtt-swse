# Skill Engine V2 — hard cutover record and failure ledger

Branch: `claude/skill-engine-hard-cutover` (isolated integration branch; not merged until the completion criteria below pass).

## 1. Owner authorization (2026-12-08)

Owner directive "SWSE V2 Skill Engine — HARD CUTOVER AUTHORIZED", recorded verbatim in substance:

- The legacy Skill Engine is no longer an operational requirement during the replacement. There are no active players, campaigns or worlds
  requiring backward compatibility; no historical-world migration is required.
- Authorized changes include derived skill calculations, skill roll execution, training and permission gates, modifier collection and
  stacking, skill feat/talent interaction, sheet and application consumers, and obsolete skill handlers. This is an explicit owner-approved
  architectural replacement of protected files.
- Boundary retained: the shared `ModifierEngine`, `RollCore` and `DerivedCalculator` are V2 authorities that other systems rely on. They are
  improved where needed, never dismantled. Combat, Force power and other domain mechanics keep their own authorities.
- No compatibility adapters, parallel calculations, dual execution or permanent shims. Exactly one authoritative skill-resolution path.
- Intermediate commits on this branch may fail. Tests are never weakened or silently changed to hide a failure; every failure is recorded
  below as expected transitional breakage, confirmed implementation defect, incorrect legacy expectation, or unrelated regression.
- Governance: the architecture workstream records the authorization and reconciles the architecture ratchet and the Phase 5C
  protected-contract manifest. This branch does not rebaseline either itself.
- Rules authority is unchanged (CLAUDE.md): ambiguous mechanics are deferred to the register, not decided here.

Dependencies integrated: Skill Engine B1/B1b/B1c contracts and the R0 census (this branch's base, `28e247fbb`), and the Phase 5C feat
workstream (`feature/phase-5c-mechanical-convergence`, PR #1191, merged at `281008bda`; the append-only register kept both sides).

## 2. Implementation sequence and status

| Step | Scope | Status |
|---|---|---|
| 1a | Shared stacking authority: Core p.241 / AUD-RQ-SKL-004 in `ModifierTypes` / `ModifierUtils` (K.8) | done |
| 1b | Skill total as one typed contribution list (DerivedCalculator static entries + roll-time entries, one resolution) | in progress |
| 2 | One permission authority (training, considered-trained, skill use, Take 10/20) | pending |
| 3 | One skill-check entry point over RollCore (final result, rerolls, Force Points, dispatch) | pending |
| 4 | Convert R0 consumers | pending |
| 5 | Delete legacy skill paths | pending |
| 6 | Repository-owned data | pending |
| E | Post-cutover Phase E: player-facing skill experience (below) | after steps 1-6 |

**Basic Skill tab and Skill Uses functionality is part of the cutover itself** (steps 3-4: the tab shows the authoritative total and rolls
through the one entry point; every executable Skill Use calls the one pipeline). Phase E is the later exhaustive integration,
verification and UX pass.

### Phase E — Skill tab, Skill Uses and player experience (owner directive, 2026-12-08)

The V2 Skill Engine is the sole mechanical authority; the Skill tab and Skill Uses interfaces are direct consumers of it.

- **E1 Skill tab** (character and applicable NPC sheets): the authoritative V2 total; training and Skill Focus; applied and suppressed
  modifiers; species, feat, talent, equipment and condition effects; the canonical roll entry point; the seven independently trained
  Knowledge disciplines; an accurate breakdown; never a recalculated total of its own.
- **E2 Skill Uses**: reconcile the existing registries (`engine/skills/extra-skill-use-registry.js`, `utils/extra-skill-use-registry.js`,
  `data/extraskilluses.json` 140 entries, `packs/extraskilluses.db` 138 entries; see A.3 of the Stage A document) into one registry based on
  published rules and errata. Each application defines canonical skill and application identity, trained-only and other prerequisites,
  action economy, DC or opposed check, Take 10/20 availability, required equipment/conditions/resources, feat/talent/species exceptions, and
  results with their domain owners. Executable uses call the V2 pipeline; informational or GM-adjudicated uses are labeled as such. Rules
  questions found while reconciling go to the register, not into code.
- **E3 UX refinement**: clear totals, meaningful modifier explanations, organized Skill Uses, contextual availability, readable roll
  dialogs, useful feedback when an action is unavailable; no rules duplicated in templates or sheet controllers.
- **E4 Live verification**: Foundry v13 end-to-end tests with representative characters; the Skill tab, Skill Uses, feats, talents,
  equipment, rerolls, Skill Challenges and chat messages all show the same authoritative results; permitted and prohibited actions.

**Phase E acceptance:** sheet totals match V2 calculations; every intended Skill Use is registered and reachable; no Skill Use bypasses the
pipeline; player-facing permissions reflect canonical rules; roll dialogs, final chat results and sheet displays agree; no duplicate skill
calculation or legacy execution path remains; Foundry v13 functional and UX regression tests pass.

### Step 1a (shared stacking authority)

- `STACKING_RULES`: `armor` and `equipment` best only (were silently summed: no entry); `restriction` lowest only (cap selection); `penalty`
  stacks (was most-severe per source); `circumstance` uses the new `stackUnlessSameCircumstance` (was best per source).
- `ModifierUtils.resolveStacking`: duplicate application of one contribution is removed first (`contributionKey` = sourceId + ruleId +
  target + application + instance; entries without `ruleId` never merge; a conflicting duplicate keeps the first and warns). Named-bonus
  selection is by signed value, never `Math.abs`. A circumstance modifier without a `circumstance` id is its own circumstance (it is never
  grouped by `sourceId`, which the ruling rejects); new SkillEffect declarations must name the circumstance.
- `createModifier` carries the optional identity fields (`ruleId`, `application`, `instance`, `circumstance`).
- The skill ledger reuses `ModifierUtils.contributionKey` (one identity function) and forwards application and instance.
- Player-facing stacking help (`effect-intent-engine.js`) and the combat suppression reason (`combat-roll-math.js`) now state the ruling.
- Specs S4 and S8 are met and moved into the rolling suite.

## 3. Failure ledger

| Test / check | Classification | Detail | Resolution |
|---|---|---|---|
| `phase-5c-ratchet-protected-contracts` | Expected transitional breakage | Protected files changed under the owner authorization (`ModifierTypes.js`, `ModifierUtils.js`, `combat-roll-math.js`, `effect-intent-engine.js`) | Architecture workstream reconciles the manifest (do not rebaseline here) |
| Architecture ratchet (CI step 07) | Expected transitional breakage | Same as before the cutover (four contract modules, 183 > 179) plus whatever this branch adds | Architecture workstream exception / reconciliation |
| `attack-bonus-math-integrity` (same-source circumstance) | Incorrect legacy expectation | Locked "two circumstance bonuses from one source: best only", contrary to AUD-RQ-SKL-004 | Expectation corrected: one circumstance twice counts once (+3); two circumstances from one source stack (+5) |
| `damage-modifier-ssot` (penalty labels) | Incorrect legacy expectation (labels only) | Assertion text named `stackUnlessSameSource`; the asserted totals are unchanged | Labels corrected; values unchanged |
| `skill-engine-b1-contract` (bonus types) | Incorrect legacy expectation | `restriction` became a `STACKING_RULES` key; the test's own title says caps are not bonuses | `restriction` added to the refused list |
| `skill-engine-b1b-interaction` (fixture parity) | Unrelated regression (dependency merge) | #1191 moved Wary Sentries into a `TEAM_FEAT_SKILL_BONUS` rule (`wary-sentries-team-skill-bonus`) | Fixture rule id and parity check follow the record |
| `skill-engine-b2-ledger-integration` (applications) | Confirmed implementation defect | The ledger did not forward `application` / `instance`, so the shared dedupe merged distinct applications | Fixed in the ledger |
| `skill-engine-r0-caller-census` | Expected transitional breakage | Line numbers moved with the #1191 merge | Census regenerated |
| `skill-engine-stage-a-specs-are-failure-first` | Expected (by design) | S4 and S8 now pass | Moved into the rolling suite |

## 4. Completion criteria (owner list)

One calculation authority; one permission authority; one execution path; all intended consumers on it; typed declarations for feats,
talents, species and equipment; Skill Challenges and rerolls on final outcomes; legacy calculators, handlers and adapters removed;
repository data compatible; full regression and GitHub CI green; Foundry v13 runtime verification.
