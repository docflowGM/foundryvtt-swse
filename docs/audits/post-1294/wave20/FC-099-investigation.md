# FC-099 investigation (Wave 20, Agent 14) - sheet freeze on a step-targeted progression launch

Status on main 39fc9f50: OPEN. Evidence labels: source inspection + executed offline test. No FOUNDRY_TESTED claim.
No production file was changed.

## Trace (sheet action -> return to sheet)
1. Sheet action (Add Feat/Talent, background drop, Force Training): `character-like-sheet.js:5410` and `:7905` call `setSurface('progression', {source:'sheet-free-add', mode:'freeAdd', singleStep:true, targetStep, forceFreshAdapter?})`, then `requestSurfaceRender(...)` (`:7927`).
2. `ShellHost.requestSurfaceRender` (ShellHost.js:156-193) stores the in-flight render in `_shellRenderPromise`, waits `while(_isRendering)`, then `render(false)`. Concurrent callers get the same promise.
3. Render -> `ShellHost._prepareContext` (:281) -> `ShellSurfaceRegistry._buildProgressionSurfaceVm` (:409-415) -> `ProgressionSurfaceAdapter.getOrCreate` -> reuse path `_navigateToRequestedStep` (adapter :82) or new-adapter `_initialize` ending in `_navigateToRequestedStep` (:914).
4. `_navigateToRequestedStep` (:758-780): only acts when a target step is named; awaits `app.requestRender({force, structural})`.
5. Scheduler (`progression-render-scheduler.js`) -> `_executeScheduledRender` -> `app.render()` = adapter's inline override (:410-). `_renderMountedInlineProgression()` returns false while the surface is not yet mounted (it is being built by this very render), so line 478 calls `requestShellRender(host)` -> `host.requestSurfaceRender`.
6. That call either returns `_shellRenderPromise` (the promise awaiting this render) or, if the outer render did not start via requestSurfaceRender, spins on `while(_isRendering)` for the outer render. Both arms wait on the render that is waiting on them.
7. Never reaches return-to-sheet; `_isRendering` stays true and `_shellRenderPromise` stays set, so every later repaint (tab click, HP, Level Up) coalesces onto the dead promise. Matches the audit symptom, including "plain Level Up works" (no target step -> step 4 returns early).

## Executable reproducer
`node tests/fc099-sheet-launch-render-cycle.test.mjs` (not registered in run-rolling-tests; self-contained, exits 0).
Real code executed: ShellHostMixin.requestSurfaceRender, ShellSurfaceRegistry.buildSurfaceVm, ProgressionSurfaceAdapter.getOrCreate/_navigateToRequestedStep/_installInlineRenderOverride, ProgressionRenderScheduler, ProgressionShell.prototype.requestRender.
Doubles: ApplicationV2 base (render = _prepareContext), progression app (two steps, scheduler wiring), DOM.
Results: control (freeAdd, no target step) settles; targeted launch HUNG with `_shellRenderPromise` set and `_isRendering` true; a later requestSurfaceRender also HUNG; the plain-`render(false)` start (no coalescing) also HUNG via the `_isRendering` loop.

## What this settles / does not
- Settles: the self-wait is plain JavaScript in this repo, independent of Foundry's render queue. This supports Group C's hypothesis (cycle through host render + adapter step jump) over an emulator-queue-only explanation; the mechanism is no longer "unproven" for the adapter-reuse path.
- Does not settle: (a) real Foundry v13 `render(false)` and `_isRendering` in `actor-sheet-base.js:281`; (b) first-launch path through `_initialize` (heavy bootstrap, not driven; same final `_navigateToRequestedStep` call); (c) whether the real inline host is ever mounted at that moment (test assumes unmounted, as the code path implies at bootstrap). Live test 27 remains required.
- Note: the new-adapter path may differ in that `_initialize` calls `_navigateToRequestedStep` before `buildViewModel`; the same host render is on the stack either way.

## Design options (NOT implemented; production change deferred until owner/Doc approval)
A. In `_navigateToRequestedStep`, when called from inside a host render (adapter-created/reused by buildSurfaceVm), do the step activation and set session state but skip the awaited structural `requestRender`; the host render already in progress paints the surface. Smallest change; touches ProgressionSurfaceAdapter only (unprotected).
B. Make the override's host-render fallback detect `host._isRendering`/`_shellRenderPromise` and return without awaiting (queue a follow-up via `_queueFollowUpRender`). Fixes all callers, wider blast radius.
C. Have the sheet call getOrCreate before requestSurfaceRender (prime the adapter outside any render), so step jump + render happen sequentially.
Recommendation for review: A, with this test flipped to assert "settles" first (failing-first). Re-run `tests/progression-inline-surface-performance.test.mjs` and `progression-sheet-free-add-single-step-contract.test.mjs` as regressions.

## Boundary check
Touched files: `tests/fc099-sheet-launch-render-cycle.test.mjs`, this doc. Neither is in the protected manifest; no protected file is on the causal path (scripts/ui/shell, progression-framework, sheets/v2 are not protected globs).
