# Command System and Dice Console — closeout and merge-readiness record

Scope: the Command System and Dice Console workstream only. **This is not a merge decision for PR #1190**, which spans 283 commits and 1424 files across several systems and needs its own deliberate review. PR #1190 stays open and unmerged. Nothing here is FOUNDRY_TESTED.

## Completion matrix (derived from registered handlers; see `command-implementation-matrix.md`)

| Deliverable | State | Evidence | Not covered |
|---|---|---|---|
| 150-command registry (50 player / 100 GM) | IMPLEMENTED, OFFLINE_TESTED | `command-registry-catalog.test.mjs` | — |
| Operational commands | 13 AVAILABLE + 2 LAUNCHER; 135 NOT_YET_AVAILABLE with blockers | generated matrix + `command-doc-availability-current.test.mjs` | Live Foundry |
| Parser, target resolver, permissions, dispatcher, help | IMPLEMENTED, OFFLINE_TESTED | `command-parser-dispatch`, `command-readonly-handlers`, `command-roll-*`, `command-levelup`, `command-registration` tests | Live Foundry |
| `@party` | resolves from `GMPartyRosterService`; fails closed; roster module is statically reachable from `index.js` | `command-party-roster.test.mjs` | no bulk GM mutation is bound, so mutation target-type validation has nothing to guard yet |
| Dice Console advanced formulas | IMPLEMENTED, OFFLINE_TESTED | `dice-formula`, `custom-roll-engine-challenge` tests | Live Foundry |
| Dice Challenge | IMPLEMENTED, OFFLINE_TESTED | `dice-challenge-session`, `custom-roll-engine-challenge` tests | durable recovery of an unpublished round |
| Mechanical launchers | Initiative, Skill, Ability exposed | `dice-console-mechanical-launch`, `initiative-with-dialog`, `dice-console-ui-contract` tests | attack, Force, defense, vehicle (below) |
| Card presentation fixes | label-driven category removed; dropped dice shown | `custom-roll-card-presentation.test.mjs` | live rendering |

## Deferred and known limits (explicit, not hidden)

| Item | Why it is deferred | Priority |
|---|---|---|
| Attack / full-attack launcher | canonical entry is `_runCanonicalAttackWithPreroll` on the sheet instance with ammo preflight and combat action economy; exposing it means duplicating or refactoring a runtime-risky path | P3 |
| Force power launcher | `promptForcePowerRollOptions` + `ForceExecutor` driven by the sheet's power card; no actor-level entry | P3 |
| Defense launcher | defenses are derived values; no roll workflow exists | P3 |
| Vehicle / starship launcher | vehicle rolls are bound to the vehicle sheet | P3 |
| Roll-flash animation | no flash exists in the chat presentation (nothing to converge); a new feature, not in this closeout | P3 |
| Dice Challenge durable recovery | an unpublished round has no chat card, so it is lost on reload; no retry-publish exists | P2 |
| Live Foundry acceptance | cannot be run from this environment; checklist in `command-dice-foundry-acceptance.md` | P2 |
| Natural-1 failure styling on non-attack d20 rolls | rules-presentation question, `AUD-ROLL-PRES-001`, `DEFERRED_RULES_REVIEW`, awaiting the project owner | P2 |
| Sheet ability-roll button shows no pre-roll dialog by default | belongs to the universal pre-roll audit; the command forces the dialog on | P2 |
| Roll commands omit the sheet's roll-companion popup | the companion needs sheet context the command does not have; the card itself is identical | P2 |
| 135 unbound commands | each needs its own verified authority path; credit commands need TransactionEngine tests | P3 |
| `scripts/chat/chat-commands.js` (legacy, unreferenced) | retire once the registry covers its commands (H1 ledger item) | P3 |

## Focused integration review (read-only unless a defect was found)

| Check | Result |
|---|---|
| Registry load order | `register-commands.js` / `command-target-resolver.js` statically import none of the modules that bind into them at load time (progression-entry, enhanced-rolls, combat-executor, gm-party-roster-service, sidebar control). Guarded by `command-registration.test.mjs`; removes the startup-crash risk of a registry import cycle. |
| Mechanical authority | Roll commands and launchers call the existing canonical workflows (`rollSkill`, `SWSERoll.rollAbility`, `CombatExecutor.executeInitiative`, `launchProgression`); no new calculator, ledger or actor writer was added. |
| Permissions | Early GM check, then target resolution, then owner/GM check on every resolved actor, before any handler; launchers re-check ownership. A GM may act on any actor. |
| Data mutation | No bound command writes actor data or credits itself; mutation happens only inside the existing roll/progression authorities (including their own Force Point spend). Currency commands remain unbound. |
| Conflicting legacy | `chat-commands.js` is imported nowhere and registers nothing; the only other `chatMessage` hook (layout debug) is unrelated. The Foundry core `/r`, `/roll`, `/gmroll` and similar are never claimed (tested). |
| Sheet initiative refactor | the sheet and `/swse initiative` now share `CombatExecutor.executeInitiativeWithDialog`; the take-10 branch and options passed to `executeInitiative` are unchanged. |
| `rollSkillWithConfig` | previously opened the dialog but never rolled (its `onRoll` was never read); it had no callers. It now rolls once on confirm. |
| Defects found | None open at P0 or P1 in this workstream. |

## Merge-readiness statement

- **Command System / Dice Console:** ready for closeout on offline evidence, pending live Foundry acceptance.
- **PR #1190 as a whole:** GitHub reports it mergeable and clean, and all four CI suites pass on the pushed head, but the PR spans many systems. CI and mergeability do not authorize a merge; a deliberate whole-PR review and the owner's authorization are required. The owner-gated S-1 files in the primary checkout are untouched.
