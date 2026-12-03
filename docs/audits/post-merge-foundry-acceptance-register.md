# Post-merge Foundry V13 acceptance register (`POST_MERGE_FOUNDRY_ACCEPTANCE`)

Owner policy (2026-11-30, "Structural Completion Directive"): no live Foundry testing happens before PR #1190 is reviewed and merged into `main`. The absence of runtime testing is **not** a development blocker and is not a reason to leave a finding OPEN or PARTIALLY_COMPLETE_BLOCKED. Offline simulations never replace this phase.

This register is append-only. Each tracker finding keeps its `foundryAcceptance` field; findings that are structurally complete and offline-verified are listed here for the eventual live phase.

## How entries are added
Each batch appends: finding ID, implementing commit, what to exercise in a live world (one line).

## Entries
| Finding | Commit | Live check |
|---|---|---|
| Pazaak AI (phases C–F) | 689108971 | Medium/Hard/Grandmaster seats take turns without client stalls; GM-controlled seat never acted for; reload mid-set |
| F-VEH-010 | c1b836f3c | Starship Tactics maneuver count uses species/enhancement-adjusted Wisdom |
| F-STO-006 | (batch 1) | Store "save for later" persists and survives reload |
| F-EQP-001 | f57882e7c | Create/edit/toggle/delete an ActiveEffect on an OWNED item and on an UNOWNED world item; the owner's derived values update for the owned case |
| F-ACT-001 | 475c3b8cf | Rage start/tick/end, skill state writes and missing-prereq tracking still work (ActorEngine now resolved late) |
| F-PRG-013 | (batch 2) | Datapad registration prompt: "No" is remembered per user and per actor; an earlier "No" still counts |
| F-TAL-001 | 61dbd8534 | Force Adept Attune Weapon / Empower Weapon on an owned weapon: attack +1 / extra die applies; a newly owned talent receives talentMeta |
| F-FRC-004 | b89ca8959 | Using a dark-side Force power and failing a Force power use each raise the Dark Side Score by 1 and append one log entry |
| F-UIS-006 | bf533c7de | Item dialog prerequisite Met/Unmet matches the progression step for the same actor (ability, class level, BAB, feat, talent, skill) |
| F-UIS-005 | bf533c7de | Defense tooltips show the derived total; an unprepared actor shows "unavailable" |
| F-TAL-003 | d65021026 | Master Advisor: the aided ally receives the temporary Force Point when their NEXT turn ends; ALSO verify at table which combatant combat.combatant names inside combatTurn for Sith Affliction and Lightsaber Block/Deflect resets |
| F-INF-003 | d65021026 | World loads with every setting present once (theme picker, dark-side max multiplier, store approval, suite reselection) |
| F-GAL-007 | ff5e3c296 | Two GMs editing the location registry at once, and a library import during an edit: no record lost on one client (cross-GM still last-write-wins) |
| F-GAM-006 | 98421a54b | Play two tables at once and move/act on both quickly: neither session loses state; look at world-setting size after a long campaign |
| F-CMB-011 | ca3c795fb | Combat tab action gating and hidden-defense scrub in roll dialogs still apply (single render hook) |
| F-FRC-007 | d120ea71c | Illusion, Link, Telepathic Link, Suppress Force, Aversion and Force Flow prompts open and resolve from the sheet and macros |
| F-DAT-001 | 4ab41465a | BAB-gated feats, talents and prestige classes on an existing character evaluate the same as before for correctly-derived actors |
| F-CMB-009 | 287e5b744 | Grapple, full-attack, damage and skill/species reroll chat cards show their dice and flavor, spoken by the right actor |
| F-ACT-009 | 7bc15e568 | Open a character, droid, vehicle, NPC and follower sheet in a fresh world: biography fields (player, age, biography, campaign log), follower data, force-point bonus pool, species grants, progression history and Store acquisition references all read and save under `flags.foundryvtt-swse`; no console error about an inactive flag scope; the compendium talent/tree/droid/NPC packs open and their imported items keep their flags |
| F-PAT-005 | 7bc15e568 | `Document.prototype.getFlag/setFlag` are the unpatched Foundry methods (no `__swseFlagScopeCompatibilityInstalled` marker on `foundry.abstract.Document.prototype`) and another module's documents are unaffected |
| F-X-002 | ab8e950a1 | None (static ratchet). Informational: the upward-layer limit (624 edges / 110 domain pairs) only goes down. |
| F-ACT-003 | 19f130d40 | `game.swse.ActorEngine.applyDelta` is undefined; `ActorEngine.apply` / `applyMutationPlan` drops, sheet edits and progression still apply |
| F-HOL-004 | 19f130d40 | An owner player (the user whose assigned character is `system.ownedByActorId` of a droid or ship) receives HP/hull/shield Holonet notifications; a non-owner does not |
| PKG-B1 cross-client credits | (this slice) | Two clients at once: (1) same-key grant fires from both, balance moves once and one ledger record exists; (2) two DIFFERENT adjustments to the same wallet at the same moment, observe whether one is overwritten; if so `TransactionEngine.inspectLedger(actor)` reports NEEDS_RECONCILIATION with the exact group and amount, and `applyLedgerCorrection(actor, {confirm:{groupId, amount}})` as GM restores it once (re-running does not pay twice). Real transport latency, clock skew between clients, and whether the read-back ever flags `reconcileRequired` in practice are only observable live. While `flags.foundryvtt-swse.ledgerReconciliation.required` is set, automatic settlements are refused until a GM runs `resolveLedgerReconciliation`. |
| PKG-D1/D2 progression credits | (this slice) | Finish a level-up with a credit delta and a chargen with starting credits as a player and as GM: the balance changes once via a ledgered `progression-credit-grant` transaction (not in the progression plan), `flags.foundryvtt-swse.progressionCreditSettlements` shows COMPLETED; reload the world mid-finalization (or deny ownership) and confirm a PENDING/FAILED record resumes once (`resumePendingProgressionCredits`) without double payment; a wallet marked `ledgerReconciliation.required` leaves the grant unpaid until a GM resolves it. Note: nothing yet calls resume automatically; it is invoked by the finalizer and available to a GM/macro. |
| PKG-D1/D2 acceptance pass | (this slice) | Open a character sheet whose `progressionCreditSettlements` record is PENDING/FAILED (simulate by finalizing then reloading before settlement): on sheet render the grant resumes once and an info toast appears, wallet changes once. For an INDETERMINATE record the sheet shows a warning toast and nothing is retried. Follower materialization (starting wallet / zero wallet) now produces a ledgered `progression-credit-grant` entry. Offline tests model one client only: concurrent resume from two clients (owner + GM both open the sheet) is only observable live; the idempotency key plus B1 read-back/hold are the safeguards, not a cross-client lock. |
| PKG-B2 game escrow keys (F-GAM-002 slice) | (this slice) | Run a wagered game: buy-in, winner payout, table cash-out, approved settlement and a cancelled-game refund each create ONE ledger entry per leg; double-clicking settle/approve/refund, or replaying from a second client, creates no additional entry (`idempotencyKey` `game-escrow:<escrowId>:<leg>:<seat>` visible on the ledger). A GM re-approving a payout whose first attempt was INDETERMINATE with a different amount is refused (key conflict), by design. |
| F-DAT-001 (level half) | (this slice) | Prestige-class prerequisites (minimum level) on a committed actor whose `system.level` is stale vs its class items: the class-item total decides. A level-1 draft (no class items yet) in chargen still evaluates from its draft level. |
| F-TAL-009 | (this slice) | None required (report only). `getTalentMembershipDrift(tree)` can be run from a console after boot to list one-source talents; the offline baseline is 80 across 177 trees. |
| PKG-E3 slot writers (F-NPC-001 slice) | (this slice) | As a GM: dismiss then rehire a follower/minion/beast, reopen a stale companion slot, create a minion and a beast into a slot: the slot array reflects every change; two quick successive actions on one owner never drop the first. In-process lock only (one client): two clients editing the same owner's slots at once is not serialized and remains a live check. |
| F-SKL-002 (table half) | (this slice) | None required (report/ratchet only; no normalizer was changed). |
| F-NPC-002 (E3 slice) | Add/remove a minion talent on an owner with minions | Owner receives one governed write (abilities + registry), each minion one write; flags unchanged (AUD-RQ-18 still deferred) | `8bb6ab264` |
| PKG-E1 canonical-ability prerequisite fold | Check an ability prerequisite on an actor with `system.attributes` set and a stale `system.abilities` mirror, in the sheet and in chargen/level-up | Canonical ledger score decides; a draft that states the score outright (attributes.finalValues) is honoured | `66a0bf717` |
| PKG-B2 job payout occurrence identity | GM pays a job reward; then repeat the same request delivery (second GM client / reconnect) and a second legitimate payout in the same thread | Redelivered request pays once; the second authorized payout pays; Party Fund cut is not applied twice | this slice |
