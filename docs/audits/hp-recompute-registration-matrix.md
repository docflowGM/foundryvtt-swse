# Max-HP recomputation — behavior and registration matrix

Static evidence only (no Foundry runtime). **No HP behavior, hook registration or actor mutation was changed.** Companion to `h1-functional-recovery-findings.md` §5.

## 1. Ownership contract (established, unchanged)

- `ActorEngine.recomputeHP(actor, options)` (`governance/actor-engine/actor-engine.js:2284`) is the sole writer of `system.hp.max` outside validated plans (guard at `:416-421`; bypass flag `isRecomputeHPCall`).
- Accounting is additive history (`engine/HP/hp-accounting.js#planHpRecompute`): it applies only the **delta** between current variable contributions (CON modifier × ledger level, HP-affecting feats, `hp.bonus`) and the recorded `system.progression.hpLedger`. It never rebuilds a maximum from class tables, so a second recompute is a no-op (`action: 'unchanged'`). Statblock/manual actors with no class history are `preserve`d.
- The writes pass `meta.guardKey: 'hp-recompute'`, which the listeners ignore, so the recompute does not re-trigger itself.

## 2. Registration status

| Listener | Where registered | Live caller of the registrar |
| --- | --- | --- |
| `updateActor` (level / `attributes.con` / `abilities.con` / `hp.bonus`) → `recomputeHP` | `HPRecomputeHooks._registerActorUpdateHook` | **none** — `HPRecomputeHooks.initialize()` is called only from `GovernanceIntegration.initialize()` (`governance-integration.js:44`) |
| `createItem` / `updateItem` / `deleteItem` → `_handleItemChange` (HP recompute for `class`, Toughness, items with `abilityMeta.resourceRules.hitPoints`) | `HPRecomputeHooks._registerItemHooks` | same |
| `createItem` / `updateItem` → `featureRuleNormalizationPatch` (adds ability rules to bare feat/talent items, e.g. Grab Back, weapon-damage rules) | same `_handleItemChange` | same |

`GovernanceIntegration.initialize()` has no caller in `index.js`, `system.json`, any `scripts/**` file or the other hook registries (`infrastructure/hooks/actor-hooks.js` registers PASSIVE-ability and species-grant listeners only, none touching HP). `window.GovernanceIntegration` is exposed but nothing invokes it. The unit test `hp-recompute-hooks-originating-client.test.mjs` calls `initialize()` directly, so it cannot detect the missing registration.

## 3. What changes max HP today, and what recomputes it

| Operation | Path | Max HP handled by | Depends on the unregistered hooks? |
| --- | --- | --- | --- |
| Chargen finalize | `progression-finalizer.js:1551` (+ ledger via `progression-economy-plan-builder.js`) | finalizer writes `hp.max` and the ledger in its validated plan | No |
| Level-up finalize | `progression-finalizer.js:1595-1606` (HP gain, ledger via `buildLevelUpLedger`) | finalizer | No |
| Character reset | `actor-sheet-base.js:1975` | explicit `recomputeHP` | No |
| Sheet "max HP" input | `character-like-sheet.js:2481-2493` | explicit `recomputeHP` (the typed value is not written; the call only applies verified deltas) | No |
| **CON edit** (sheet or GM) | `ActorEngine.updateActor` on `system.attributes.con` / `abilities.con` | nothing else | **Yes** — max HP is not adjusted until something calls `recomputeHP` |
| **`system.hp.bonus` edit** | same | nothing else | **Yes** |
| **Adding/removing Toughness** or another item with `resourceRules.hitPoints` | embedded-item create/delete | nothing else | **Yes** |
| **Adding/removing a class item** outside the finalizer | embedded-item create/delete | nothing else | **Yes** (class history/ledger consequences) |
| **Direct `system.level` edit** | `updateActor` | nothing else | **Yes** (note: finalizer level-ups already update the ledger, so the hook would find `unchanged`) |
| NPC / follower / minion creators | `follower-creator.js:1639`, `minion-creator.js:474`, `drop-handler.js:432`, `follower-species-materialization.js:180` | each writes its own max with `isRecomputeHPCall: true` | No (own paths; not delta-ledger driven) |
| GM approval operations / snapshot restore | `GMApprovalOperationsService.js:1037`, `snapshot-service.js:408` | own writes | No |
| Mannequin (progression preview) | `mannequin-builder.js:249` | mirrors `planHpRecompute` in memory, documented as "fired by the hp-recompute hooks after a progression plan" — the comment assumes the hooks are live | No (preview only) |

Secondary consequence of the same missing registration: **item rule normalization** (`featureRuleNormalizationPatch`) also never runs on `createItem`/`updateItem`. Whether other live paths already normalize those items (feat normalization hooks belong to the Phase 5C workstream and were not touched) must be established by the live check below before anyone infers an impact.

## 4. Duplicate-update / interaction risks if the hooks were registered

- **Finalizer double count:** the finalizer already writes `hp.max` and the ledger in one plan. With hooks live, the resulting `updateActor` carries `system.level`, so the hook would call `recomputeHP`; because the ledger is updated in the same plan the delta is 0 and the result is `unchanged` (no write). If the finalizer ever writes level without the matching ledger, the hook would add a CON/feat delta on top of the finalizer's gain. The in-flight mutation guard (`ActorEngine.isActorMutationInFlight`) defers the hook while the finalizer's own mutation is running; verify this deferral in Foundry rather than assuming it.
- **Deferred, not retried:** when the guard defers, the hook returns without scheduling a retry, so a deferred recompute is simply skipped. This is existing behavior to be aware of, not a new defect.
- **Multi-client:** both listeners already gate on the originating user (`userId === game.user.id`), so one write per change.
- **Normalization side effect:** registering `_handleItemChange` also activates `featureRuleNormalizationPatch` on every created/updated item (it writes through `ActorEngine.updateEmbeddedDocuments` with `guardKey: 'hp-recompute'`). That is a behavior change independent of HP and must be accepted deliberately.
- **Not a wholesale option:** `GovernanceIntegration.initialize()` also registers world settings, per-actor governance init and enforcement-log passes. The narrow candidate is `HPRecomputeHooks.initialize()` alone, from `scripts/patches/runtime-bugfix-hotfixes-init.js` (the single explicit registration point).

## 5. Controlled Foundry acceptance procedure (test world, not production)

1. Fresh load, GM. In the console: `Hooks.events.updateActor?.length`, `Hooks.events.createItem?.length`; record, then check whether any listener's source contains `HPRecomputeHooks` (`Hooks.events.updateActor.map(h => h.fn.toString().includes('HPRecompute'))`).
2. Use a progression-created level-3 character (has class history and a ledger). Record `system.hp.max`, `system.progression.hpLedger`.
3. Raise CON by 2 on the sheet; wait one second; read `hp.max` and the ledger. Expected if the hooks are live: `hp.max` rises by `ΔconMod × level`. Expected if not: unchanged.
4. Drag **Toughness** onto the actor; read `hp.max` (expect +level… per the feat's accounting). Delete it; expect the reverse.
5. Set `system.hp.bonus` to 5; read `hp.max`.
6. Level the character up through the Level-up shell; confirm `hp.max` increases by exactly the recorded gain (no extra CON/feat delta) and `lastHpGain` is unchanged.
7. Drag a bare "Grab Back" feat onto an actor with the module list cleared of other normalizers and inspect `system.abilityMeta` for the two rules.
8. Report results; only if step 3 or 4 shows no change, proceed to the registration slice: add `HPRecomputeHooks.initialize()` to `runtime-bugfix-hotfixes-init.js` with a regression test that asserts the registration and repeat steps 3–6.

## 6. Status

`SOURCE_VERIFIED`; the claim "no automatic recompute on CON, `hp.bonus`, Toughness or class-item changes" is a **static finding** pending the live check. Not applied: registration. Decision type: runtime-risk (no rules content; the accounting itself is an existing owner decision, see `hp-accounting.js`).

## 7. HP-only isolation (proposal; nothing registered, `featureRuleNormalizationPatch` untouched)

Characterization is pinned by `tests/hp-recompute-hooks-characterization.test.mjs` (real planner and real `recomputeHP`; listeners exercised in isolation, nothing enabled in the system): gates (recursion `guardKey`, originating client), trigger set (level, `attributes.con`, `abilities.con`, `hp.bonus`; class, Toughness and `resourceRules.hitPoints` items), idempotence (a verified delta applies once, a repeat writes nothing), the in-flight skip, and the coupling.

**Coupling (verified).** `HPRecomputeHooks._handleItemChange` runs `featureRuleNormalizationPatch` (feat/talent rule patches) before the HP check, on create and update, through `ActorEngine.updateEmbeddedDocuments`. The test pins that creating a bare Toughness item issues a normalization patch as well as an HP recompute. Feat normalization belongs to Phase 5C and must not be activated by an HP fix.

**Proposed boundary (not applied).** Give `_handleItemChange` a `normalize` option (default preserves today's behavior) and add an `HPRecomputeHooks.initializeHpOnly()` that registers the same four listeners with `normalize: false`; `GovernanceIntegration.initialize()` keeps calling the full `initialize()`. Equivalent alternative: move the HP trigger set into its own module and leave `hp-recompute-hooks.js` as the normalization consumer. Either way, one writer (`ActorEngine.recomputeHP`), one ledger, no new mutation path. Requires editing `hp-recompute-hooks.js` only; no feat file.

**In-flight guard — new static finding that changes the proposal.** `ActorEngine.updateActor` marks the actor in flight (`actor-engine.js:461`) and clears it in a `finally` (`:560`) after `await applyActorUpdateAtomic(...)` (`:~519`). Foundry's `updateActor` hook fires inside that awaited document update. Every sheet and GM edit is routed through `ActorEngine.updateActor`, so for a CON, level or `hp.bonus` edit the listener's `isActorMutationInFlight(actor.id)` check is already true when it runs, and the recompute is skipped with a debug log and **no retry**. (Item create/delete paths do not set the in-flight mark: the only mark site is `updateActor`, so the item listeners are not affected in the same way.) Registering the existing actor listener unchanged would therefore most likely not recompute on engine-routed CON/level/bonus edits. This is an inference from source ordering; the Foundry procedure below confirms it. A correct HP-only design must re-run the recompute once the in-flight mark clears (or move the trigger to a point after `_clearActorMutationInFlight`), without re-entering the finalizer or double-applying (the ledger makes a repeat a no-op, which is what makes a deferred retry safe).

**Interactions to review in the isolated design.** Progression finalizer (writes max and ledger in one plan; a post-clear recompute sees `unchanged`); NPC/follower/minion creators (own `isRecomputeHPCall` writes, no class history on statblock NPCs so `planHpRecompute` returns `preserve`); multi-client (originating-user gate already present; a deferred retry must keep it); `createItem` ordering relative to the class history the planner requires.

**Extra Foundry acceptance steps for the isolated design.**
9. With the existing (coupled) hooks NOT registered, edit CON by 2 on the sheet, then run `await game.actors.get(id).update({'system.attributes.con.base': X})` directly (not through ActorEngine) and compare `hp.max`: a direct update that recomputes while the sheet path does not confirms the in-flight skip.
10. With a candidate HP-only registration, repeat step 3 through the sheet; expect exactly one recompute (ledger updated, `hp.max` +delta once) and no feat-rule normalization patches on item create (`system.abilityMeta` of a bare Toughness item unchanged by the hook).

Status: `DESIGN_PROPOSED`; live mutation changes gated on the Foundry evidence and review.
