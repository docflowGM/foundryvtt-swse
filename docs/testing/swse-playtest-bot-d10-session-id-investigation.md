# D-10 — Finalization session id: investigation and proposed correction

Status: **correction APPROVED by the owner (2026-12-16) and implemented in a separate production PR, [docflowGM/foundryvtt-swse#1229](https://github.com/docflowGM/foundryvtt-swse/pull/1229) (commit `b51434c0`), awaiting review/merge.** This harness branch changes no production file. The investigation below is preserved as written; see *Resolution* at the end.
Found by: SWSE Playtest Bot (Phase A/B harness work). Baseline: `abf38c24`.
Classification: production defect (engineering). **Not a rules question**: the intended behavior (unique session identity, duplicate-finalization refusal) is already established by the finalizer's own idempotency guard and comments.

Evidence levels used below: **STATIC** (read from source), **OFFLINE-PROBE** (executed against real production modules under Node, nothing persisted), **LIVE** (observed in Foundry — none yet).

---

## 1. Does the shell ever receive a valid `data-session-id` at runtime?

**No writer exists (STATIC).**
- `progression-shell.js:4164` builds the finalization request with `sessionId: this.element?.dataset.sessionId || 'unknown'`.
- A repository-wide search (`scripts/`, `templates/`) finds no code or template that sets `data-session-id` or `dataset.sessionId` on a progression element. The only `data-session-id` attributes belong to the Games surface and the GM trade/economy surfaces.
- The shell instance has no `sessionId` property either. `progressionSession.sessionId` is the only session identity.

Therefore, on every standalone and inline Confirm through `_onFinalizeProgression` (ChargenShell and LevelupShell, both subclasses of `ProgressionShell`), `sessionState.sessionId` is the string `'unknown'`. **LIVE confirmation is pending.** The Fast Mode runner records the stamped value on the first live finalization, and the QA Console refuses finalize mode until this is fixed.

## 2. Where the canonical `ProgressionSession.sessionId` goes

| Stage | What happens | Evidence |
|---|---|---|
| Creation | `this.sessionId = \`${mode}-${actorId \|\| 'unknown'}-${Date.now()}\`` — e.g. `chargen-unknown-1765…` for a new (transient) actor, `levelup-<actorId>-<ms>` for level-up. Unique per session; contains the substring `unknown` for chargen but is never equal to `'unknown'`. | `progression-session.js:71` |
| Recovery | `restoreIntoSession` keeps the new session's own id (`existing.sessionId \|\| sessionData.sessionId`). A recovered draft finalizes under the new id. | `session-storage.js:281` |
| Persistence snapshots | Saved with `session.sessionId`. | `session-storage.js:622` |
| Shell → finalizer | **Lost**: the shell passes `'unknown'`. Because `'unknown'` is truthy, every `sessionState.sessionId \|\| progressionSession.sessionId` fallback picks `'unknown'`. | `progression-shell.js:4164` |
| Persisted history | `system.progression.completedSessionId`, `flags.foundryvtt-swse.progression.<mode>.completed.sessionId`, `progression.lastSourceSession`, level-up receipts and item `flags.foundryvtt-swse.progression.sourceSession` all receive `'unknown'`. | `progression-finalizer.js:1425, 1441, 1464, 1876–1887, 1917, 2741, 2851, 2931, 2979, 3143, 3330`; `progression-metadata-plan-builder.js:17, 133, 189` |
| Certification | `_certifyProgressionSession` verifies that this transaction's grants exist by matching the session stamp ("older same-name items do not count"). With a shared `'unknown'` stamp, older items from an earlier session match too. | `progression-finalizer.js:3681` onward |
| Stale-session check | `_isCompletedSession` compares the completion marker's session id with a saved session's id. `'unknown'` never matches, so it falls back to the `_looksLikeFinalizedActor` heuristic (weakened, still backstopped). | `session-storage.js:370–376` |

Paths that are **not** affected:
- the inline single-step Confirm in `ProgressionSurfaceAdapter.js:795`, which builds its own `single-step-<domain>-<ms>` id;
- `dryRun` previews (summary step, mannequin), which compile plans but never apply them.

## 3. Is the duplicate-finalization guard bypassed?

**Yes, for every shell-driven finalization (STATIC).** `progression-finalizer.js:390–392`:
- `thisSessionId` resolves to `'unknown'`;
- the guard runs only when `thisSessionId !== 'unknown'`, so it never runs.

A re-dispatch of the same completed session is therefore not refused by the session guard. Other protections still exist:
- `isProcessing`, which re-entrancy-guards a single shell instance;
- the transient-actor guard;
- name-based de-duplication of non-repeatable items in the plan builders.

None of these refuses a second application of credits, levels or repeatable grants.

## 4. Do acquisition records share `'unknown'` provenance? Can that lose grants?

**Shared provenance: yes (STATIC).**
- `FeatTalentPlanBuilder` and `ForcePlanBuilder` use `sessionState.sessionId || 'unknown'` with no canonical fallback (`feat-talent-plan-builder.js:249`, `force-plan-builder.js:202`).
- They write it into each granted item's `sourceSession` and into the selection markers.

**Lost grants: yes, demonstrated (OFFLINE-PROBE).**
- `existingSessionMarkerSets` treats an owned item whose marker equals the new entry's marker as "already materialized", and skips the grant (`feat-talent-plan-builder.js:134–147, 286–289`).
- The markers are `${sessionId}::${selectionKey}::${selectionId}::…`. When the earlier and current sessions are both `'unknown'`, a repeatable talent selected again in a later session collides with the earlier copy, and the new grant is silently dropped.
- Reproduce with `node tools/playtest-bot/probes/d10-repeatable-grant-probe.mjs`:
  - both sessions `'unknown'`: **0** talents planned;
  - distinct canonical ids: **1** talent planned.

The same marker pattern is used for maneuver markers (`progression-finalizer.js:3621`) and certification stamps, so these share the exposure (STATIC). **LIVE impact on real repeatable content is unconfirmed.** The probe uses the builder with a placeholder talent identity.

Diagnostics-only uses of `shell?.sessionId || 'unknown'` are labels in logs and are never persisted. They are out of scope:
- `force-suite-resolution.js:161, 678, 836`
- `medical-secret-resolution.js:28`
- `starship-maneuver-step.js:58`

A related call site with the same defect class: `follower-shell.js:511` passes `sessionId: this.progressionSession?.id`. `ProgressionSession` has no `id` property, so that value is `undefined`. The builders then fall back to `'unknown'` (STATIC).

## 5. Conflict with the Playtest Bot's ownership, tagging, cleanup and recovery contracts

**Yes.**
- Three-factor ownership needs `completedSessionId` to equal the ledger's real session id. With `'unknown'`, factor 3 can never be proven, so the safe outcome is UNPROVEN: never deleted automatically, never quarantined as "ours".
- Crash recovery cannot match an untagged actor to its ledger session either.

What the harness now does (test tooling only, no production change):
- `core/ledger.mjs` `isSessionEvidence()`: `'unknown'`, `''`, `'null'` and `'undefined'` are never ownership evidence.
- `live/live-runner.mjs`:
  - a finalization whose stamped `completedSessionId` is a placeholder is **`FAIL_FINALIZATION`, never PASS**;
  - its actor is tagged, because it's in the ledger;
  - the run **halts** at that point and the remaining slots are marked `SAFETY_STOP` (BLOCKED), so at most one actor of unprovable ownership is ever created.
- `live/foundry-host.mjs` `sessionIdContract()` + runner `checks()`:
  - **finalize mode is refused** while `ProgressionShell._onFinalizeProgression` still reads the id from the DOM;
  - the check fails closed if it cannot be determined;
  - probe mode (no Confirm, no writes) stays available.
- Tests in `tests/playtest-bot-live-runner.test.mjs`:
  - D-10 gate refuses finalize and allows probe;
  - a placeholder stamp produces FAIL plus a safety stop, creates only one actor, and cleanup deletes nothing.

## 6. Why existing tests did not catch it

- `tests/progression-finalize-idempotent-session.test.mjs` calls `ProgressionFinalizer.finalize` **directly** with a hand-built `{ sessionId: 'sess-1', progressionSession: { sessionId: 'sess-1' } }`. It proves the guard works when given a real id, but never exercises the shell's construction of `sessionState`.
- The tests that do run `_onFinalizeProgression` stub the dispatch. They assert lifecycle phases (materialize, flush, discard), not the `sessionState` handed to the finalizer:
  - `progression-finalization-lifecycle-failure-injection.test.mjs`
  - `progression-session-persistence-writebehind.test.mjs`
  - `npc-pr1158-review-corrections.test.mjs`
  - `progression-render-scheduler-budgets.test.mjs`
- The finalizer-level tests (settlement failure injection, mannequin parity) build their own state with valid ids (`S-${mode}`).

So the guard and the shell were each tested, but the handoff between them never was.

---

## Proposed minimal correction (NOT applied — for approval)

One session authority (`ProgressionSession.sessionId`). No new id source.

**P1 — shell boundary.** `scripts/apps/progression-framework/shell/progression-shell.js:4164`
```diff
-            sessionId: this.element?.dataset.sessionId || 'unknown',
+            sessionId: this.progressionSession?.sessionId || null,
```

**P2 — finalizer boundary, fail closed.** `scripts/apps/progression-framework/shell/progression-finalizer.js`

- Add one module-level helper near the top:
```js
const PLACEHOLDER_SESSION_IDS = new Set(['', 'unknown', 'null', 'undefined']);
/** The canonical progression session id for a finalization, or null when only a placeholder is available. */
function resolveFinalizationSessionId(sessionState) {
  for (const candidate of [sessionState?.sessionId, sessionState?.progressionSession?.sessionId]) {
    const value = typeof candidate === 'string' ? candidate.trim() : '';
    if (value && !PLACEHOLDER_SESSION_IDS.has(value.toLowerCase())) return value;
  }
  return null;
}
```
- In `finalize()`, replace lines 390–395 (keep the comment block). This runs after the transient-actor guard and before readiness or compilation:
```js
      const thisSessionId = resolveFinalizationSessionId(sessionState);
      if (!thisSessionId) {
        swseLogger.error('[ProgressionFinalizer] Refusing to finalize without a valid progression session id', { actorId: actor.id });
        return { success: false, committed: false, error: 'Finalization requires a valid progression session id; nothing was changed.' };
      }
      // Every downstream builder reads sessionState.sessionId; normalize it to the canonical id once.
      sessionState = { ...sessionState, sessionId: thisSessionId };
      const completedSessionId = actor?.system?.progression?.completedSessionId ?? null;
      if (completedSessionId && String(completedSessionId) === thisSessionId) {
        /* unchanged refusal: { success: false, alreadyFinalized: true, committed: true, error: … } */
      }
```
- In `finalizeSingleStep()` (line 775), use the same resolver, so a placeholder falls back to the existing generated id instead of being stamped:
```diff
-        sessionId: sessionState.sessionId || `single-step-${domain}-${Date.now()}`,
+        sessionId: resolveFinalizationSessionId(sessionState) || `single-step-${domain}-${Date.now()}`,
```

**P3 — same defect class, optional and separately approvable.** `scripts/apps/progression-framework/follower-shell.js:511`
```diff
-          sessionId: this.progressionSession?.id
+          sessionId: this.progressionSession?.sessionId
```

**Not changed:**
- the plan builders' own `|| 'unknown'` fallbacks: after P2 they are unreachable through `finalize`, and `dryRun` previews are never applied;
- the five diagnostics-only labels;
- historical actors already stamped `'unknown'`: backward compatibility is out of scope per the directive, and after the fix no new session is `'unknown'`, so they can no longer collide.

### Risks

| Risk | Assessment |
|---|---|
| A caller of `finalize` without any session id is now refused | Only `ProgressionShell` calls `finalize` in production. Tests that call it directly pass `S-${mode}` / `sess-1`. The refusal returns `committed: false`, so `runFinalizationWithDraftLifecycle` discards a freshly materialized actor (`canDiscardMaterializedActor`): nothing is applied and nothing is left behind. |
| The idempotency guard starts working for shell sessions | Intended. Re-confirming an already-finalized session is refused with `alreadyFinalized`, `committed: true`, and the actor is kept. A new chargen or level-up always creates a new `ProgressionSession`, hence a new id. |
| Recovery | A recovered draft keeps its new session id (`session-storage.js:281`), so it is never mistaken for the finalized session. `_isCompletedSession` becomes exact instead of heuristic. |
| Id collision | `Date.now()` granularity: two sessions created in the same millisecond for the same actor would be refused as a duplicate (fails safe, not silently). Negligible. |
| Chargen id contains `unknown` (`chargen-unknown-<ms>`) | Not a placeholder: unique and never equal to `'unknown'`. Left as is to avoid a second id authority. |
| Behavior change visible to players | Only for a second Confirm of the same session, which would now be refused instead of possibly re-granting. No change to rules, costs or selections. |

### Proposed regression tests (to land with the fix)

1. **Shell handoff, ChargenShell and LevelupShell.**
   - Drive the real `_onFinalizeProgression` with `runFinalizationWithDraftLifecycle` dispatching to a recording finalizer stub.
   - Assert `sessionState.sessionId === progressionSession.sessionId`, and never `'unknown'`.
   - Use one instance per subclass. This is the gap identified in §6.
2. **Finalizer fail-closed.**
   - `finalize` with `{ sessionId: 'unknown' }` and no canonical id → `success: false`, `committed: false`, no compile, no ActorEngine call.
   - With `{ sessionId: 'unknown', progressionSession: { sessionId: 'S-1' } }` → proceeds, stamps `S-1`.
3. **Duplicate finalization through the shell handoff.** Finalize a session through the real handoff, then dispatch the same session again → `alreadyFinalized`, no second level, credit settlement or item.
4. **Repeatable grant across sessions.** The probe scenario as a test: after the fix, two sessions plan the repeatable talent twice, once per session. It fails today.
5. **Session history integrity.** After one chargen and two level-ups through the handoff:
   - `completedSessionId`, `progression.<mode>.completed.sessionId` and each new item's `sourceSession` equal that session's canonical id;
   - the three ids are pairwise distinct;
   - certification only counts items stamped with its own id.
6. **Follower compile (if P3 is approved).** The plan's markers use `progressionSession.sessionId`.
7. **Playtest Bot (already landed, test tooling):** ledger placeholder rule, D-10 finalize gate, placeholder-stamp failure plus safety stop.

### After approval

1. Apply P1, P2 (and P3 if approved) in a **separate production PR**, not the harness PR.
2. Run the regression tests above, `node tools/run-rolling-tests.mjs`, and the protected-contract and architecture checks.
3. Rerun `d10-repeatable-grant-probe.mjs` against the fix. The canonical case is unchanged; the shell no longer produces the placeholder case.
4. The QA Console's finalize gate opens automatically once the shell no longer reads `dataset.sessionId`. The first live pilot then confirms the stamped id (LIVE evidence).

---

## Resolution (appended 2026-12-16; the investigation above is unchanged)

- **Decision:** the owner approved P1 (shell), P2 (finalizer fail-closed + normalization) and P3 (follower shell) as a separate production PR.
- **Implementation:** [docflowGM/foundryvtt-swse#1229](https://github.com/docflowGM/foundryvtt-swse/pull/1229), branch `claude/d10-session-id-fix`, commit `b51434c0`, based on `main` at `47257a6e`. Draft; not merged.
- **Deviation from the proposal:**
  - the finalizer's refusal also returns `missingSessionId: true`, so callers and tests can distinguish it;
  - `resolveFinalizationSessionId` is exported, so the contract test can assert placeholder handling directly.
- **Regression tests:** `tests/progression-finalize-session-id-contract.test.mjs` covers proposed tests 1–6 plus the follower (7).
  - The shell-handoff check fails against the previous code: the shell handed over the DOM value.
  - Rolling suite on the fix branch: 1199/1199.
- **Still open:** LIVE confirmation. The Playtest Bot's finalize gate (`foundry-host.mjs` `sessionIdContract`) opens once the served checkout contains the fix. The first finalize pilot then records the stamped id. Until #1229 is merged and served, live finalization stays refused.
- **Merged (appended 2026-12-17):** the owner approved the merge and #1229 was merged into `main` as merge commit `1ba138b7` (head `92aba173`, which includes two merges of `main` made so the protected-contract check compared only the D-10 files). The served checkout needs this commit before the QA Console's finalize gate opens; LIVE confirmation of the stamped id is still pending.
