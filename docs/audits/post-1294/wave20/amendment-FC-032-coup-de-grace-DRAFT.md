# DRAFT protected-contract amendment P5C-RATCHET-AMEND-32: Coup de Grace through the canonical attack, damage and death authorities

Wave 20 round 3. Base: main `7f20ca176` (worktree `claude/wave20r3-draft32`). **DRAFT. Not approved. No protected file, hash or manifest entry was changed.** The id AMEND-32 is the id Doc assigned in the task; it is not yet in `protected-combat-contracts.json`.

Evidence labels: source inspection of main; executed offline tests under the Foundry shim (section 8; they fail on main for the stated reasons). No FOUNDRY_TESTED claim. Parent finding: `docs/audits/post-1294/wave20/amendment-combat-tab-remainder-DRAFT.md` (b02 draft, kept outside this repo tree: `/mnt/project-files/post-1294/wave20/`), section 4.2.

Per `CLAUDE.md`: this document implements settled rulings; it adjudicates nothing. Rulings used (Core Rulebook p.154, owner-verified, relayed in the task brief; register entry `CDG-RD-001..003`):

- **R-1** A valid Coup de Grace needs no attack roll. It automatically hits and scores a critical hit; a natural 1 or an ordinary miss cannot negate it.
- **R-2** Damage is the published double (x2). The weapon's ordinary critical multiplier is not substituted. Only a specific published effect that explicitly modifies Coup de Grace may change it.
- **R-3** An unconscious or disabled defender struck by it dies or is destroyed immediately. A defender reduced to 0 HP by it dies (droid: destroyed). Vehicles and objects are ineligible. Condition-track state is not equated with helplessness (a bound or sleeping target may be helpless independently).

Residual rules questions are registered as `CDG-RD-004..007` (critical-hit riders, Force Point rescue, stun/ion, how "unconscious or disabled" is identified). They do not block the parts below, except where marked.

---

## 1. Verified state on main

1. **Combat tab refuses it.** The `Coup de Grace` catalog record (`packs/combat-actions.db`, key `coup-de-grace`, `actionType: full-round`) declares no `resolutionMode`. `classifyCombatActionDispatch` returns `unsupported`; the runner warns "has no automated handler. Nothing was rolled and no action was spent." and, on main, still returns a truthy success envelope (registry wraps `null` in `ok`; fixed for all refusals by AMEND-29). Executed: `cdg-sheet-route.mjs`.
2. **The attack authority cannot express it.** `resolveAttackOutcome` (`attack-outcome-resolver.js`) hits only on natural 20 or total >= defense and misses on natural 1; `rollAttack` (`attacks.js`) always rolls a d20, always runs the range/arc/target-defense stages and fires natural-1 / natural-20 side effects (`ForceExecutor.handleForceFlowNaturalOne`, `grantTelepathicInfluenceForcePoint`). It takes the multiplier from `resolveCriticalMultiplier(actor, weapon, rollOptions, optionModifiers)` (the ordinary weapon/feat multiplier, which R-2 forbids). Executed: `cdg-attack-outcome.mjs` (4 FAIL / 2 control PASS).
3. **The damage authority has no Coup de Grace death path.** `DamageResolutionEngine.resolveDamage` kills a creature (`dead`) or destroys a droid/object/vehicle (`destroyed`) only when HP <= 0 **and** the damage threshold is exceeded. An unconscious creature or disabled droid hit for 3 at 17 HP survives; a defender reduced to exactly 0 HP below the threshold is only unconscious/disabled. Executed: `cdg-death-destruction.mjs` (D1-D4 FAIL; controls PASS).
4. **A creature's death is not a persisted state.** `applyDamageImpl` (`damage-condition-orchestration.js`) writes `system.droidState.{status,destroyed,destroyedAt,destroyedBy}` for a destroyed droid, but for a character/npc/beast it writes only HP, temp HP and condition track; `resolution.dead` is read by `canonical-special-effects.js` (disintegration status) and the Force Point rescue prompt, and persisted nowhere. "Real death state through the established authority" has no established creature state to use. Executed: `cdg-death-persistence.mjs` (character FAIL, droid PASS). This is an engineering gap that also affects ordinary threshold deaths; see question Q-1.
5. **A second, wrong engine exists.** `CombatEngine.executeCoupDeGrace` (reachable only via the stale key `combat:9`) and the `isCoupDeGrace` block in `CombatEngine.resolveAttack`: requires an active combat and a canvas token target, treats condition-track step >= 5 as helpless, passes `attackRoll.total = 99999`, spends no action, checks no weapon eligibility, applies the rolled damage **once** while the hook payload says `doubledDamage:true`, and does not kill at 0 HP. Executed: `cdg-legacy-twin.mjs` (L1, L2 FAIL).
6. **Consumers of the hook.** `swse.coupDeGrace` is emitted only by the twin. Its only listener is Sadistic Strike (`scripts/engine/feats/feat-action-listeners.js`, unprotected), which reads `attacker`, `target` and optional `affectedActors/observers/targets`.

---

## 2. Protected files and APIs (all hashed via `protectedGlobs`: `scripts/engine/combat/**`, `scripts/combat/**`, `scripts/governance/actor-engine/**`)

| File | API | Change |
|---|---|---|
| `scripts/engine/combat/attack-outcome-resolver.js` | `resolveAttackOutcome(input)` | New declared input (placeholder name `coupDeGrace`). When true: `hit = true`, `critical = true`, `automaticMiss = false`, `damageMultiplier = 2` regardless of `critMultiplier`, `naturalD20` may be absent, `reason = 'coup-de-grace-automatic'`. Stays pure; no behaviour change when absent. |
| `scripts/combat/rolls/attacks.js` | `rollAttack(actor, weapon, options)` | A declared `coupDeGrace` option takes a no-roll branch: still runs the readiness gate, `checkAttackSourceReadiness`, ammunition (`AmmoSystem.spendForWorkflow`) and `FireStateStore.commitFired`, so ammunition and readiness are spent exactly as for any attack; makes **no d20 roll**, no attack-bonus stage, no range/arc/defense gate (adjacency is declared, not measured); does not fire natural-1/natural-20 side effects; builds the same `damageWorkflowContext` with `isCritical: true`, `critMultiplier: 2` (from the outcome, not `resolveCriticalMultiplier`), `hit: true`, `coupDeGrace: true`, and posts the card whose Damage action is the existing one. The attack-option cost spend (`spendCoreAttackOptionCosts`) is not used for the full-round cost (single spend, section 4). |
| `scripts/combat/rolls/damage.js`, `scripts/engine/combat/damage-packet-builder.js` | `rollDamage`, `buildDamagePacket`, `buildDamageApplyOptions` | `coupDeGrace` carried from `workflowContext` into the packet options (the `damagePacket.options` -> `resolveDamage({options})` channel already exists). The critical multiplier already comes from `context.critMultiplier`, so exactly one doubling happens through the existing composition. Which critical-conditioned riders apply is `CDG-RD-004` (blocked, see section 6). |
| `scripts/engine/combat/damage-resolution-engine.js` | `DamageResolutionEngine.resolveDamage` | When `options.coupDeGrace` is set and the target type is eligible (character, npc, beast, droid): (a) a target that is declared unconscious/disabled before the hit (declared, see Q-2) dies / is destroyed regardless of threshold; (b) a target reduced to 0 HP dies / is destroyed regardless of threshold; sets `result.coupDeGraceKill = true`. A vehicle/object/device target is refused upstream and never reaches this branch. The ordinary stun and ion branches are untouched until `CDG-RD-006` is ruled. `forceRescueEligible` stays false for this resolution until `CDG-RD-005` is ruled. |
| `scripts/governance/actor-engine/damage-condition-orchestration.js` | `applyDamageImpl` | Persists the creature death state through `engine.updateActor` (the existing gateway), alongside the droid destroyed state it already writes. **What state** is Q-1 (blocks this row only). |
| `scripts/engine/combat/CombatEngine.js` | `executeCoupDeGrace`, the `combat:N` branch of `executeAction`, the `isCoupDeGrace` block of `resolveAttack` | Retire only after parity (section 7). Not part of the first implementation PR; this draft proposes, it does not remove. The `swse.coupDeGrace` emission moves to the canonical path (below). |
| `scripts/engine/combat/workflow/combat-workflow-registry.js`, `combat-workflow-result.js` | outcome contract | Consumed, not changed here (AMEND-29, section 3). |
| `scripts/engine/combat/action/action-economy-consumption.js` | `ActionEconomyConsumption.spend(actor, 'full-round', meta)` | Consumed, not changed. Returns a handle with `rollback()`. |

Unprotected, same PR (normal PR rules): see section 5.

## 3. What builds on AMEND-29 (outcome statuses `resolved / adjudicated / manual / refused / cancelled`, branch `origin/claude/wave20r3-amend29`)

AMEND-29 adds `CombatWorkflowResult.{resolved,adjudicated,manual,refused,cancelled,failed}`, `success` true only for handled statuses, `effectApplied` true only for `resolved`, and a `null` handler return is no longer a success envelope. The Coup de Grace handler maps onto it as:

| Situation | Status | Cost spent |
|---|---|---|
| Eligible target, helplessness verified or GM-confirmed, attack and damage performed, kill applied | `resolved` (effectApplied true) | one full-round |
| Eligible, damage dealt, death/destruction not applied because a registered question blocks it (Q-1 until ruled, or the `CDG-RD-005/006` cases) | `adjudicated`, with `gmDecides` listing the death/destruction the GM applies | one full-round |
| Target is a vehicle or object; no creature/droid target; helplessness not established and the GM declines to confirm; ranged weapon without the declared adjacency; weapon not ready or out of ammunition | `refused` with a printed reason | none |
| The GM/player backs out of the confirmation prompt | `cancelled` | none |

`manual` is **not** used: D10 says Coup de Grace is implemented, not manual-only. Everything in this table that does not need AMEND-29 (the attack outcome, no-roll branch, damage-death branch) is independent of it; only the handler's return mapping and the S5 contract depend on it. Until AMEND-29 lands, the handler would return legacy payloads, which is why the registry change is sequenced first.

## 4. Behaviour proposed (declared context, then calculate)

1. Catalog record declares `resolutionMode: coupDeGrace`, `executable: true` (data; `packs/combat-actions.db`, `data/*.json`, `populate-combat-actions.py`; unprotected). The mapper (`combat-actions-mapper.js`, protected) already forwards character-record `resolutionMode`; no mapper change is proposed for this record.
2. Sheet handler (unprotected): target must be a creature or droid actor (vehicle/object refused with the printed reason; a table-named target without an actor is allowed, helplessness then comes from declaration only); helplessness: suggest verified signals (declared bound/sleeping/unconscious/paralysed-style conditions on the target actor) and otherwise ask the GM to confirm, recording the source as `verified`, `player-declared` or `GM-confirmed` (hybrid policy; never require canvas, token, target actor or an active combat); weapon: melee, or ranged with a declared "adjacent" confirmation; spend **one** full-round action through `ActionEconomyConsumption.spend` with its rollback handle, then call `rollAttack` with `{coupDeGrace: true, helplessSource, actionCostPaid: true}`; roll back the spend if the attack refuses before the shot.
3. Exactly one critical calculation: the outcome resolver supplies `damageMultiplier = 2`; the damage composition applies it once; nothing else doubles. The existing critical `critMultiplier` ledger is the single place; test `X1` (section 8, to be added on approval) asserts one doubling.
4. Death/destruction only through `DamageResolutionEngine` / `applyDamageImpl`; no bespoke kill write anywhere in the handler or twin.
5. `swse.coupDeGrace` is emitted by the canonical path after damage lands, with `killed` from the real resolution and `doubledDamage: true` only because x2 really was applied. Sadistic Strike continues to consume it unchanged (feat work is paused; the emission contract is preserved).
6. A "specific published effect that explicitly modifies Coup de Grace" (R-2): none is implemented here; no feat/talent text was read for this draft. The resolver input takes the multiplier from a single named field so such an effect can later be added through a declared modifier without a second engine. Which published effects qualify is for Doc / the feat workstream, not this amendment.

## 5. Unprotected consumers and pieces

- `scripts/sheets/v2/character-like-sheet.js` (handler table, `_runCanonicalCombatAction`), `scripts/sheets/v2/character-sheet/combat-action-dispatch.js` (route `workflow` for a record whose declared mode has a handler), `scripts/apps/combat-action-browser.js` (HUD click path must surface `refused` reasons), `scripts/engine/feats/feat-action-listeners.js` (Sadistic Strike, unchanged), the card builder for the posted result, catalog data and regeneration tool.
- Protected-but-consumed (read only): `canonical-special-effects.js` (`target-killed-or-destroyed` reads `resolution.dead/destroyed`; a Coup de Grace kill must satisfy it with no change), `special-mechanics.js`.
- Dormant, retire after parity: `CombatEngine.executeCoupDeGrace` and callers of the `combat:N` key path (none issue one).

## 6. Ordering and dependency on AMEND-27, 28, 29

- **AMEND-27** (Second Wind, branch `origin/claude/wave20r3-amend27`) touches `SecondWindRules`/`damage-condition-orchestration.js`; AMEND-32 edits `applyDamageImpl` in the same file. No logical dependency, but a **textual merge dependency**: land 27 first, then rebase and re-hash.
- **AMEND-28** (FC-083 personal shield projection, branch `origin/claude/wave20r3-amend28`) touches the mitigation/armor projection read by `resolveDamage`. Independent; a Coup de Grace kill does not depend on shield mitigation (the 0 HP / unconscious branches decide on resolved HP), but the amendments share `damage-resolution-engine.js`/`damage-condition-orchestration.js` re-hash lines. Land 28 before 32, or re-hash on merge.
- **AMEND-29** (outcome statuses): required before the handler and S5; the attack-outcome, no-roll attack, damage-death and retirement pieces do not depend on it.
- Proposed order: 29, then 27/28, then 32. Inside 32: (1) resolver input + tests O1-O4; (2) damage/death branch D1-D4 (after Q-2); (3) creature death persistence (after Q-1); (4) `rollAttack` no-roll branch; (5) sheet handler + data; (6) canonical hook emission; (7) retire the twin (approval); (8) promote pending scripts to `tests/*.test.mjs`.
- Pieces blocked by registered questions: the persisted creature death state (Q-1), identification of "unconscious or disabled" for the immediate-death branch when not declared (CDG-RD-007 / Q-2), critical-hit riders in damage (CDG-RD-004), Force Point rescue on a Coup de Grace death (CDG-RD-005), stun/ion Coup de Grace (CDG-RD-006). Each is isolated to its own row; the rest proceeds.

## 7. Retirement of the competing engine (propose only)

Retire `CombatEngine.executeCoupDeGrace`, the `combat:9` branch, and the `isCoupDeGrace` block of `CombatEngine.resolveAttack` only after parity: (a) the canonical path covers every behaviour the twin claimed (auto-hit, x2, 0 HP death, hook emission with `killed`); (b) S4/R1 contracts pass; (c) `swse.coupDeGrace` still reaches Sadistic Strike; (d) Doc approves the `CombatEngine.js` re-hash. No compatibility shim; no two engines at any time on `main` after the PR that ships the canonical path (the twin is unreachable from any UI on main today).

## 8. Failing-first tests (executed on main; none are in the rolling suite)

Location: `tests/pending-defects/wave20/coup-de-grace/`. Exclusion: `tools/run-rolling-tests.mjs` reads only top-level `tests/*.test.mjs` (`fs.readdirSync(TESTS_DIR).filter(name.endsWith('.test.mjs'))`), so nothing under `tests/pending-defects/**` runs and the files are `.mjs` without `.test`. Executable scripts are not under `docs/`. Run from the repo root.

| Script | Result on main | Fails because |
|---|---|---|
| `cdg-attack-outcome.mjs` | 4 FAIL, 2 control PASS | O1 natural 1 still `hit:false`; O2 below-defense still a miss; O3 no roll still a miss; O4 multiplier stays the weapon's (the `coupDeGrace` input is ignored) |
| `cdg-death-destruction.mjs` | 4 FAIL, 4 PASS (3 controls plus D5) | D1/D2 unconscious creature / disabled droid not killed (hp 17, threshold not exceeded); D3/D4 reduced to 0 HP below threshold is not death/destruction |
| `cdg-death-persistence.mjs` | 1 FAIL, 1 PASS | a creature's threshold death writes only `system.hp.value`, `system.hp.temp`, `system.conditionTrack.current`; the droid destruction marker exists |
| `cdg-sheet-route.mjs` | 4 FAIL, 1 PASS | refused "no automated handler"; no combat authority reached; no full-round spend; success envelope on refusal (S5 passes only after AMEND-29) |
| `cdg-legacy-twin.mjs` | 3 FAIL | L1/L2 the twin applies 7 once while announcing `doubledDamage:true`; R1 the twin still exists (retirement contract, expected to fail until approved retirement) |

Honesty notes: `coupDeGrace` as the input/option name and the `dead`/`destroyed` result fields are placeholders or existing names (stated in each script); `cdg-sheet-route.mjs` and the control cases pin no API. D6/C3 (vehicle) is a control that passes vacuously on main; the real ineligibility test is the handler refusal and is to be added with the handler. The harness replaces only engine entry points, chat and the economy spender with spies; production sheet runner, registry, dispatch, resolver and damage engine run unmodified. Tests to add on approval: X1 one doubling in the composed damage, E1-E6 eligibility (vehicle, object, ranged non-adjacent, no weapon ready, out of ammo, declined confirmation) with no spend, A1 no double spend of the full-round cost, H1 hook payload `killed`, N1 natural 1 / miss cannot negate through `rollAttack` (mocked dice), P1 Sadistic Strike receives the event once.

## 9. Limits

- Foundry-live behaviour (chat card, prompt, token HUD) is untested; no FOUNDRY_TESTED claim.
- The offline harness runs the damage engine on minimal actor fakes; real actors carry more derived data.
- Adjacency, helplessness and "no vehicle/object" for table-named targets are declared by the table/GM; the engine does not verify them.
- This draft did not read feat/talent texts, so "specific effect that explicitly modifies Coup de Grace" is not enumerated.
- The page number comes from the owner; the implementer has not read the printed page.

## 10. Questions only Doc can answer

- **Q-0 Amendment mechanics:** confirm the id AMEND-32 and that its hash/manifest exceptions are the files in section 2 (candidates: `attack-outcome-resolver.js`, `attacks.js`, `damage.js`, `damage-packet-builder.js`, `damage-resolution-engine.js`, `damage-condition-orchestration.js`, later `CombatEngine.js`).
- **Q-1 Creature death state (engineering/design, not a printed rule):** nothing persists a dead creature (only droid destruction). Which state should "dies" write: a status effect `dead`, a flag (`flags.foundryvtt-swse.dead` and `system.dead` are both read by `follower-orphan-transfer-hotfix.js`; `system.deadState` and `system.conditions.dead` are read by the holonet follower emitter), or another? Choose one authority, and say whether it should also apply to existing threshold deaths. Until answered, the death is reported `adjudicated` with the death in `gmDecides`, never `resolved`.
- **Q-2 Helpless versus unconscious/disabled** (`CDG-RD-007`): for the immediate-death branch, may the engine treat condition-track bottom step / droid disabled state as verified "unconscious / disabled", or must it always be declared?
- **Q-3 Helpless +5 and Dexterity 0:** with no attack roll (R-1) the +5 melee bonus on a helpless target and the Dexterity-0 Reflex change are moot for this action. Confirm they are not applied to a Coup de Grace at all.
- **Q-4 Riders** (`CDG-RD-004`), **Q-5 Force Point rescue** (`CDG-RD-005`), **Q-6 stun/ion** (`CDG-RD-006`): answers needed before the damage-composition riders, the rescue flag and the damage-type guard. Each has a conservative default in section 3 (adjudicated, not resolved) that invents nothing.
- **Q-7 Hook contract:** keep the event name and payload `swse.coupDeGrace {attacker,target,weapon,damage,killed,autoCritical,doubledDamage}` as the stable contract for Sadistic Strike, or version it.
- **Q-8 Retirement approval:** approve retiring the twin once S4/R1/hook parity is shown (section 7).

## Q-1 design proposal (coordinator direction; draft only, Doc confirms at amendment review)
**Single owner: a `dead` status effect on the actor, written through ActorEngine.** No second flag (one owner per fact). Protected-code work is not started.
- Readers to repoint (unprotected): `scripts/patches/follower-orphan-transfer-hotfix.js` (already reads `statuses.has('dead')`; keep it and drop the `system.dead`, `flags.foundryvtt-swse.dead` and `system.status === 'dead'` branches once the migration below is done) and `scripts/holonet/emitters/follower-emitter.js` (lines 162 and 179 read `system.deadState` and `system.conditions.dead`; change to the status effect, keeping the existing `hp <= 0` branch).
- Older stored fields: `scripts/houserules/houserule-mechanics.js` lines 141 and 147 write `update.system.dead = true` for the death-threshold house rule, **but no module imports `HouseruleMechanics`** (the only references are a test that reads the file's source text, `party-capability.js` in a comment, and the census graph), so `_setupDeathSystem` never registers and those writes never run today; the death-threshold house rule appears to do nothing. Not revived or changed by AMEND-32; recorded as a separate finding for the architecture backlog. No pack data carries `deadState`, so no stored `system.dead` values are expected in existing worlds; compatibility reading of `system.dead === true` is optional, not required.
- **Separate visible change, listed on its own for Doc:** applying the marker to existing threshold deaths (HP reduced to 0 by an attack at or over the damage threshold) shows the dead marker on those tokens and sheets too, not only for Coup de Grace. It is a behaviour change beyond Coup de Grace and is a design choice for Doc to confirm; the Coup de Grace death can ship with the marker applied only to Coup de Grace deaths if Doc prefers.
- Until Doc confirms, Coup de Grace death stays `adjudicated` with the death in `gmDecides`.


## Owner decisions of 2026-12-30 (appended; earlier text preserved)

This draft now builds on the merged PR 1341 outcome statuses (`resolved`, `adjudicated`, `manual`, `refused`, `cancelled`; `scripts/engine/combat/workflow/combat-workflow-result.js`). Amendment ids: 32 to 35 as named here; 36 droid size and 37/38 flanking are taken; 39 is the shield attack stop (docs PR 1354); WP-23 uses 40 and up. Register entries: `docs/audits/swse-rules-decisions-pending.md`, section "OWNER RULINGS OF 2026-12-30".

- Decision: CDG-RD-005 Force Point avoidance applies only under its printed condition (attack reduces the target to 0 HP and its damage meets or exceeds the damage threshold). An independent instant death of an already unconscious or disabled defender is not automatically prevented. The exception is evaluated before death is finalized and never grants an extra Force Point or bypasses normal expenditure.
- Decision: CDG-RD-006 stun and ion damage do not automatically kill under Coup de Grace; the stun or ion effects resolve instead (system adjudication, not a published exception). Automatic hit, automatic critical and x2 stay for eligible lethal attacks.
- Decision: CDG-RD-007 a bottom-condition-track creature is unconscious and helpless; a disabled droid's helplessness requires GM confirmation unless a rule establishes it.
- Decision: death persists through the canonical actor condition/status authority (a single dead status effect applied via ActorEngine). No computed-only value, no competing flag. A living creature at 0 HP may be unconscious without being dead.
- Decision: keep the existing `swse.coupDeGrace` event contract; retire the legacy implementation only after parity tests.
- Outcome statuses: refusals (ineligible target, stun/ion handled as their own effects) map to `refused`; GM-confirmed droid helplessness maps to `adjudicated`.
