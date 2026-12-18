# P0 — Incomplete chargen could enter level-up (repair record)

Branch `claude/chargen-completion-guard`. Evidence: offline Node only; **FOUNDRY_TESTED: no.** The runtime check available here is the
repo's Foundry shim; `system.json` declares minimum 13 / verified 14 / maximum 14, so the reporter's Foundry 14.361 + SWSE 4.3.0 is inside
the declared range, but no Foundry 14 runtime was exercised.

## Root cause (verified in source)
Four independent surfaces decided "chargen is complete" with `Number(level) > 0` (sheet context, Level Up button handler) or with
level/name/class presence (`progression-entry._isChargenIncomplete`). A Level 1 actor mid-chargen therefore reached the `progression`
(level-up) surface. `ShellHost.setSurface('progression')`, `ShellSurfaceRegistry`, `LevelupShell.open`, `ProgressionShell.open` and
`ProgressionFinalizer.finalize` had no completion check, so the UI was the only boundary. In addition the finalizer writes the
completion receipt as `flags.foundryvtt-swse.progression.chargen.completed` (an object) and `...completedAt`, while the sheet read
`flags.foundryvtt-swse.chargen.completed === true`, a shape the finalizer never writes — which is why the `level > 0` fallback existed.

## Central resolver — `scripts/engine/progression/utils/chargen-completion.js`
Pure (no Foundry imports). Evidence precedence for *completion*: (1) `system.progression.chargenComplete === true`;
(2) `flags.foundryvtt-swse.progression.chargen.completed.completed === true` or `...chargen.completedAt`; (3) GM attestation
`flags...progression.chargenReconciliation.attested`; (4) legacy markers (`flags...chargen.completed`, `system.swse.chargenComplete`).
Never evidence: level, class item, name, ability scores, or a level-up receipt.
States: `complete` (evidence + consistent ledger), `incomplete` (→ chargen), `legacy-unverified` (no marker, but a consistent
multi-level ledger or a pre-marker session parked at Summary → may advance, **never stamped**), `conflict` (evidence/level contradicts the
class-level ledger, or no marker with disagreeing records → refused, GM review), `exempt` (NPC/vehicle: own authorities).
Ledger check: class-item levels, `system.level` and `system.progression.classLevels` must agree.
Level 1 with no marker is treated as unfinished chargen (it is exactly what an unfinished chargen looks like).

## Enforcement points
| Entry | Change |
|---|---|
| Sheet button/label (`character-like-sheet.js`, `header-block.hbs`) | label and route from `resolveProgressionAction`: Chargen / Continue Character Creation / Level Up / Review Character Record |
| `launchProgression` / `_isChargenIncomplete` | resolver for characters and droids; conflict refuses with a GM-review notice |
| `ShellHost.setSurface` (all sheet shortcuts: attributes, class, species, background, Home/Training, commands, API) | incomplete → redirected to `chargen` keeping the requested step; conflict → refused |
| `ShellSurfaceRegistry._buildProgressionSurfaceVm` | independent guard for restored/directly-set surfaces |
| `LevelupShell.open`, `ProgressionShell.open('levelup')` | `assertLevelUpEligible` |
| `ProgressionFinalizer.finalize` (levelup) | gate **before** prompts, plan compilation and any ActorEngine mutation; returns `{success:false, committed:false, chargenIncomplete:true, code}` |
Approved distinct workflows pass: follower, `reconcile` (repair), `freeAdd`, reconciliation sessions, NPC authorities, droid statblock guard.

## Affected-actor forensics (`NsbuP2T9X6CHKyom`)
**The export file was not available to this session** (not in the repo or container). `tests/fixtures/actor-NsbuP2T9X6CHKyom.reconstructed.json`
is built from the reported facts only and is labelled as such; replace it with the verbatim export, unmodified. From those facts: level 2
vs one Noble class level (ledger conflict), no completion marker, a chargen session parked at `profile-archetype`, and a level-up receipt +
certification that cannot be trusted as chargen evidence. Level and class-level are inconsistent, so the record is classified `conflict`,
and the guard refuses further level-up for it. Not yet established (needs the real export): whether the displayed Level 2 is a wrong actor
level, a missing class-level increment, or a partial level-up commit; whether HP 10→14 / Force Points 6 came from the level-up plan; and why the
starting-feat catalog options were waived. Certification-correctness follow-up: a level-up certified for an actor with no chargen evidence is
now unreachable through the finalizer; existing certifications on affected actors should be treated as untrusted until reconciled.

## Proposed GM repair procedure (nothing is changed automatically)
1. GM exports the actor (keep the original). 2. Compare `system.level`, class item levels and `system.progression.classLevels`/history.
3. Decide the intended truth with the player (back to Level 1 mid-chargen, or a genuinely Level 2 character). 4. Repair the ledger/items by
hand through an approved ActorEngine/Reconciliation flow — do not just edit the level and do not delete items blindly (granted talent/feat,
HP and Force Points need reviewing). 5. When records agree: a character that really finished chargen is attested with
`attestChargenComplete(actor, { reason })` (GM only, writes one flag, never touches level/items); an unfinished one re-enters chargen.
**Decisions needing owner approval:** whether legacy Level 1 actors without a marker should be bulk-attested; whether affected actors are
rolled back or regularized; whether the reconciliation entry point gets a UI.
