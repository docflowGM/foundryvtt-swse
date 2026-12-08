# SWSE Command System and Dice Console — Architecture, Audit and Status

Supersedes the "limited facade" scope of D-18 with the owner's approved curated Command Registry plus Dice Console. Preserves D-01..D-24 and P-1/P-3/P-4. The command layer is an input and orchestration layer only; it owns no game mechanic.

## 1. Three architectural outcomes

1. **Command Registry** (`scripts/commands/`): 150 declarative definitions, parser, target resolver, permissions, dispatcher, help. Handlers delegate to existing authorities.
2. **Dice Console**: the existing `CustomRollDialog` + `CustomRollEngine`, extended (advanced formulas, Dice Challenge). No second roller.
3. **Roll Presentation**: every SWSE-owned roll posts through `SWSEChat.postRoll` and `templates/chat/holo-roll.hbs`.

## 2. Milestone A audit — entry points (verified 2026-12-05)

| Surface | Finding |
|---|---|
| `scripts/chat/chat-commands.js` (311 lines) | `registerChatCommands()` has **no caller** and the file has no importer: it is not registered at runtime. It registers a `chatMessage` hook with a `/damage /heal /sethp /temphp /force /xp /levelup /condition /recalc /rollswse /rest /stamina` switch and mutates actors directly. Not an approved authority; its patterns must not be copied. The H1 ledger rates it `INTEGRATE` (`R-INTEGRATE-CHAT-COMMANDS`); the registry supersedes it, and it becomes a retirement candidate once the registry covers its commands. |
| Other `chatMessage` hooks | `scripts/debug/layout-debug.js` only (debug). No live command layer exists, so there is no registration collision to resolve. |
| `scripts/apps/custom-roll/custom-roll-dialog.js` | AppV2 singleton (`CustomRollDialog.open()`); collects intent only; calls `CustomRollEngine.execute`. |
| `scripts/engine/roll/custom-roll-engine.js` | `buildFormula` (die or raw formula plus modifier), `RollEngine.safeRoll`, then `SWSEChat.postRoll`; visibility via `resolveChatVisibility` (public/gm/blind/self); DC pass/fail. |
| `scripts/infrastructure/hooks/custom-roll-sidebar-control.js` | Adds a chat-sidebar header control (`fa-dice-d20`), idempotent. The launcher the new D20 icon should replace. |
| Pre-roll dialog | `showRollModifiersDialog` is used by combat, skills and talent action modules. Force Powers use `promptForcePowerRollOptions` (D-01). |
| `SWSEChat.postRoll` / `speaker` | Canonical chat output (`swse-chat.js`). |

Reserved Foundry commands that SWSE must not claim are listed in `RESERVED_NATIVE_COMMANDS` (`r`, `roll`, `gmroll`, `blindroll`, `selfroll`, `publicroll`, `w`, `whisper`, `ic`, `ooc`, `emote`, `me`, `macro`, `help`). SWSE lives under `/swse`; `/dice` is a launcher alias.

## 3. Catalog

`scripts/commands/command-definitions.js` holds all 150 definitions (50 player, 100 GM, ten GM groups of ten). `tests/command-registry-catalog.test.mjs` enforces: exact counts, unique ids and paths, existing authority modules, a documented blocker for every unavailable command, GM permission for every GM command, TransactionEngine for every credit-moving command, a declared roll-producing set, alias safety, and "no command claims AVAILABLE without a handler".

<!-- availability-counts: AVAILABLE=13 LAUNCHER=2 NOT_YET_AVAILABLE=135 -->
**Availability today** (guarded by `tests/command-doc-availability-current.test.mjs`, which fails if these numbers drift from the bound handlers): 13 AVAILABLE (`help`, `gm help`, eight read-only reports: `status`, `defenses`, `skills`, `credits`, `inventory`, `feats`, `talents`, `conditions`, plus `roll skill`, `roll ability` and `initiative`), 2 LAUNCHER (`sheet`, `levelup`), 135 NOT_YET_AVAILABLE. `roll skill` is the first roll-producing command: it hands the actor to a runner injected by the rolls owner, which opens the canonical `showRollModifiersDialog` first (cancel rolls nothing; confirm calls `rollSkill` once). `levelup` calls `launchProgression`, bound by `progression-entry.js` itself so the command layer imports no application. Implemented is not Foundry-tested: neither has been run in a live Foundry session. Read-only handlers read the same derived/system fields the character sheet displays and are tested to write nothing; ownership is enforced by the dispatcher. Handlers are bound slice by slice, each with tests (Milestone C). Each unavailable command carries a blocker code: `HANDLER_PENDING` (an authority exists, the adapter is not yet bound), `NO_V2_AUTHORITY`, `UNIFIED_DIALOGUE`, `PHASE_5C`, `RULES_REVIEW`, `FOUNDRY_ACCEPTANCE`. The `blocker` field is a first classification from the authority audit, to be re-verified when each handler is bound.

## 4. Permission matrix (contract)

| Policy | Who | Rule |
|---|---|---|
| `user` | any user | read-only or self-scoped, no actor target |
| `owner` | actor owner (or GM) | the resolved actor must be owned (OWNER level) by the invoking user |
| `gm` | GM only | checked before dispatch and again inside the authoritative operation; short GM aliases resolve to `gm ...` and use the same policy |

All credit operations go through `TransactionEngine` (P-1 invariant); `set credits` is a ledgered correction to the target balance, `adjust credits` a signed ledgered change, `grant credits` an award, none a direct field write. Destructive, costly or bulk operations require preview/confirmation (`confirm` flag). Requests carry an idempotency key where currency or irreversible changes are involved.

## 5. Universal pre-roll contract

Every manually initiated roll goes through its existing pre-roll dialog (`showRollModifiersDialog`, `promptForcePowerRollOptions`, `CustomRollDialog`). Cancel executes no dice, spends no resource, consumes no action economy, posts no card and adds no challenge round. Confirm executes exactly once. Authorized secondary rolls (damage after a confirmed attack) and non-interactive internal rolls use an explicit internal contract. `producesRoll` on a definition marks the handlers this applies to.

## 6. Dice Console — status

Implemented in the Dice Console slice; the contract, advanced syntax, Dice Challenge session rules and acceptance scenarios are in `dice-console-contract.md`. Still pending: the mechanical category launchers (each must delegate to a verified canonical pre-roll workflow) and the roll-flash convergence audit.

## 7. Implementation status

| Area | POLICY | Implemented | Offline tested | Foundry tested |
|---|---|---|---|---|
| Catalog data (150) | yes | yes | yes | n/a |
| Parser, target resolver, permissions, dispatcher, help | yes | no | no | no |
| Executable commands | yes | 11 of 150 (10 available, 1 launcher) | yes (offline) | no |
| Advanced formulas, Dice Challenge, launcher icon | yes | yes | yes (offline) | no |
| Roll flash/animation convergence | yes | no | no | no |

Reserved/blocked: Phase 5C (`grant feat`, `remove feat`), Unified Dialogue (autocomplete, guided args, forecast, mentor, message composer, encounter builder), rules review (`rest`, `encounter xp`), live Foundry acceptance (progression restore/reconcile/finalize, ledger reconcile, actor repair).

## Review findings addressed

- **`@party`** now comes from the GM party roster authority (`GMPartyRosterService`: player-linked characters plus GM include/exclude flags). That module registers its resolver with `command-target-resolver.js`; until it has, `@party` refuses with "the GM party roster is not available" instead of falling back to every non-GM user's character. Covered by `tests/command-party-roster.test.mjs`. Bulk GM mutations remain unbound.
- **Dice Challenge publication failure.** A round is recorded from the evaluated roll before its chat card is posted. If the post throws or returns no message, the round stays counted, is reported as `unpublished` (session `unpublishedRounds`, engine `challenge.published=false` with `publishError`, a dialog warning, and a note in the finish summary), and nothing is ever rerolled. Such a round has no chat card, so it cannot be recovered after a reload. A retry-publish action is not implemented.
- **Sheet ability roll.** The character sheet's `roll-ability` button does not open the pre-roll dialog by default (`showDialog` is unset). `/swse roll ability` forces the dialog on. Changing the sheet belongs to the universal pre-roll audit.
- **Offline vs live.** Roll and launcher handlers are tested with injected runners and shims; none is FOUNDRY_TESTED.
