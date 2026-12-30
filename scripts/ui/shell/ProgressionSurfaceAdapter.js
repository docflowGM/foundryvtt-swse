/**
 * ProgressionSurfaceAdapter — Thin adapter for inline Progression/Chargen rendering
 *
 * Bridges ProgressionShell/ChargenShell logic to the holopad shell surface system.
 * The app logic stays intact; only rendering is redirected.
 *
 * Pattern:
 *   1. Create app instance without calling render() (never opens a window)
 *   2. Override render() to call shell.render() instead
 *   3. Call _prepareContext() to get VM with pre-rendered HTML parts
 *   4. Surface template renders those HTML strings inline
 *   5. Event delegation forwards actions back to instance methods
 *
 * One adapter instance per actor-mode pair, stored in shell surface options.
 */

import { SWSELogger } from '/systems/foundryvtt-swse/scripts/utils/logger.js';
import { requestShellRender } from '/systems/foundryvtt-swse/scripts/ui/shell/request-shell-render.js';
import { ActorEngine } from '/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js';
import { ProgressionFinalizer } from '/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/progression-finalizer.js';

export class ProgressionSurfaceAdapter {
  /** @type {Map<string, ProgressionSurfaceAdapter>} Registry per actor id */
  static _registry = new Map();

  /** @type {object} ProgressionShell or ChargenShell instance (never rendered as window) */
  _app = null;

  /** @type {string} 'chargen' | 'levelup' | 'follower' */
  mode = null;

  /** @type {object} The character sheet that hosts this surface */
  _shellHost = null;

  /** @type {string} Actor id */
  _actorId = null;

  /** @type {boolean} Initialization complete flag */
  _ready = false;

  constructor(shellHost, actorId, mode) {
    this._shellHost = shellHost;
    this._actorId = actorId;
    this.mode = mode;
  }

  /**
   * Get or create an adapter for the given actor and mode.
   * Reuses existing if already initialized for same actor+mode.
   *
   * @param {object} shellHost - The character sheet instance
   * @param {Actor} actor
   * @param {string} mode - 'chargen' | 'levelup' | 'follower'
   * @param {object} [options]
   * @returns {Promise<ProgressionSurfaceAdapter>}
   */
  static async getOrCreate(shellHost, actor, mode, options = {}) {
    const key = `${actor.id}-${mode}`;

    const forceFresh = options?.forceFreshAdapter === true || options?.resetAdapter === true;
    const existing = this._registry.get(key);
    if (forceFresh && existing) {
      existing._destroy();
      this._registry.delete(key);
    }
    const requestedStep = options?.targetStep || options?.currentStep || options?.stepId || null;
    const needsSingleStepRebuild = existing?._ready
      && options?.singleStep === true
      && requestedStep
      && !existing._app?.steps?.some?.((descriptor) => descriptor?.stepId === requestedStep);

    if (!forceFresh && existing?._ready && !needsSingleStepRebuild) {
      existing._shellHost = shellHost;
      if (existing._app) {
        existing._app._singleStepMode = options?.singleStep === true;
        existing._app._singleStepDomain = options?.singleStepDomain || null;
        existing._app._singleStepJob = options?.singleStepJob || null;
        existing._app._storeConstructionToken = options?.storeConstructionToken || null;
        existing._app._singleStepPreselectId = options?.preselectId || null;
        existing._app._targetStepId = options?.targetStep || options?.targetStepId || options?.currentStep || options?.stepId || existing._app._targetStepId || null;
      }
      await existing._navigateToRequestedStep(options);
      return existing;
    }

    if (existing && needsSingleStepRebuild) {
      existing._destroy();
      this._registry.delete(key);
    }

    const adapter = new ProgressionSurfaceAdapter(shellHost, actor.id, mode);
    await adapter._initialize(actor, mode, options);
    this._registry.set(key, adapter);
    return adapter;
  }

  /**
   * Destroy and cleanup adapter for an actor when they close their sheet.
   * @param {string} actorId
   */
  static destroy(actorId) {
    for (const [key, adapter] of this._registry) {
      if (key.startsWith(actorId + '-')) {
        adapter._destroy();
        this._registry.delete(key);
      }
    }
  }

  /**
   * Build the view model for this surface by calling _prepareContext().
   * Returns the full VM including pre-rendered HTML strings.
   *
   * @returns {Promise<object>}
   */
  async buildViewModel() {
    const id = this.mode === 'chargen' ? 'chargen' : 'progression';
    const title = this.mode === 'chargen'
      ? 'Character Creation'
      : this.mode === 'follower'
        ? 'Follower Creation'
        : 'Level Up';

    if (!this._app || !this._ready) {
      return { id, title, isLoading: true };
    }

    try {
      let context = await this._app._prepareContext({});

      // Fail-open guard: an intro/splash that renders blank must never soft-lock the player.
      // This can happen if a template/partial fails after the inline shell intercepts rendering.
      if (this._isBlankOrErroredIntroContext(context)) {
        SWSELogger.warn('[ProgressionSurfaceAdapter] Intro surface rendered blank/error; advancing to next step', {
          actorId: this._actorId,
          mode: this.mode,
          stepId: context?.currentDescriptor?.stepId
        });
        const advanced = await this.advancePastIntro('blank-or-error-intro-render');
        if (advanced) context = await this._app._prepareContext({});
      }

      const shellHtml = await this._renderCanonicalShellHtml(context);

      return {
        id,
        title,
        mode: this.mode,
        vm: context,
        shellHtml,
        isReady: true
      };
    } catch (err) {
      SWSELogger.error('[ProgressionSurfaceAdapter] buildViewModel failed:', err);

      // If context building itself failed on intro, try to keep the player moving rather
      // than leaving a blank holopad.
      if (this._getCurrentStepId() === 'intro') {
        const advanced = await this.advancePastIntro('intro-context-build-failed');
        if (advanced) {
          try {
            const context = await this._app._prepareContext({});
            const shellHtml = await this._renderCanonicalShellHtml(context);
            return { id, title, mode: this.mode, vm: context, shellHtml, isReady: true, recoveredFromIntroError: true };
          } catch (secondErr) {
            SWSELogger.error('[ProgressionSurfaceAdapter] Context rebuild after intro recovery failed:', secondErr);
          }
        }
      }

      return { id, title, error: err.message };
    }
  }

  /**
   * Run after the holopad shell has rendered this inline progression surface.
   * Mirrors ProgressionShell._onRender enough to hydrate step plugins, especially
   * the intro splash animation, without opening a standalone ApplicationV2 window.
   *
   * @param {HTMLElement} surfaceRoot
   * @returns {Promise<void>}
   */
  async afterInlineRender(surfaceRoot) {
    if (!this._app || !this._ready || !surfaceRoot) return;

    try {
      // Set the embedded root so mentorRail, utilityBar, and step plugins can find the DOM
      this._app._inlineElement = surfaceRoot;

      this._app.mentorRail?.afterRender?.(surfaceRoot.querySelector('[data-region="mentor-rail"]'));
      this._app.progressRail?.afterRender?.(surfaceRoot.querySelector('[data-region="progress-rail"]'));
      this._app.utilityBar?.afterRender?.(surfaceRoot.querySelector('[data-region="utility-bar"]'));

      const descriptor = this._app.steps?.[this._app.currentStepIndex] ?? null;
      const plugin = descriptor ? this._app.stepPlugins?.get?.(descriptor.stepId) : null;
      if (!descriptor || !plugin) return;

      // PHASE 4: route through the shell's own (stepId, _stepDataRevision)
      // gate instead of calling onDataReady() unconditionally. Every inline
      // structural repaint (search/filter/sort included, since Track A's
      // direct replacement calls afterInlineRender() again each time) was
      // re-running full hydration on every paint; the standalone shell has
      // never had this bug because _onRender()/the scoped work-surface
      // updater both already go through _maybeRunOnDataReady(). Reusing that
      // canonical authority (rather than a separate inline revision counter)
      // means a step activation or an explicit invalidateStepData() call
      // still runs it — nothing else does.
      if (typeof this._app._maybeRunOnDataReady === 'function') {
        await this._app._maybeRunOnDataReady(descriptor, plugin);
      } else if (typeof plugin.onDataReady === 'function') {
        try {
          await Promise.resolve(plugin.onDataReady(this._app));
        } catch (err) {
          SWSELogger.error('[ProgressionSurfaceAdapter] plugin.onDataReady failed:', err);
        }
      }

      const workSurfaceEl = surfaceRoot.querySelector('[data-region="work-surface"]');
      if (!workSurfaceEl && descriptor.stepId === 'intro') {
        await this.advancePastIntro('intro-work-surface-missing-after-inline-render');
        return;
      }

      // The intro splash owns non-shell controls such as click-to-skip, replay,
      // Galactic Profile, and droid mode buttons. Inline surfaces do not run the
      // normal ApplicationV2 listener pass, so bind the step listeners once per
      // rendered work-surface before the animation starts.
      if (descriptor.stepId === 'intro' && workSurfaceEl && workSurfaceEl.dataset.introListenersBound !== 'true') {
        workSurfaceEl.dataset.introListenersBound = 'true';
        try {
          plugin.activateListeners?.(workSurfaceEl);
        } catch (listenerErr) {
          SWSELogger.warn('[ProgressionSurfaceAdapter] Intro listener binding failed', listenerErr);
        }
      }

      if (typeof plugin.afterRender === 'function') {
        try {
          await Promise.resolve(plugin.afterRender(this._app, workSurfaceEl));
        } catch (err) {
          SWSELogger.error('[ProgressionSurfaceAdapter] plugin.afterRender failed:', err);
          if (descriptor.stepId === 'intro') {
            await this.advancePastIntro('intro-after-render-failed');
          }
        }
      }

      if (descriptor.stepId === 'intro') this._scheduleIntroWatchdog(plugin);
    } catch (err) {
      SWSELogger.error('[ProgressionSurfaceAdapter] afterInlineRender failed:', err);
      if (this._getCurrentStepId() === 'intro') {
        await this.advancePastIntro('intro-inline-hydration-failed');
      }
    }
  }

  /**
   * Advance past the intro/splash step if it fails to hydrate.
   * Intro is atmospheric and has no mechanical selections, so fail-open is safe.
   *
   * @param {string} reason
   * @returns {Promise<boolean>}
   */
  async advancePastIntro(reason = 'intro-recovery') {
    if (!this._app || this._getCurrentStepId() !== 'intro') return false;
    if (this._introRecoveryInProgress) return false;

    this._introRecoveryInProgress = true;
    try {
      SWSELogger.warn('[ProgressionSurfaceAdapter] Advancing past failed intro splash', {
        actorId: this._actorId,
        mode: this.mode,
        reason
      });

      const event = { preventDefault: () => {}, stopPropagation: () => {} };
      await this._app._onNextStep(event, null);
      // PHASE 4: route through the shell's own scheduler (_app.requestRender())
      // instead of requesting a host render directly. If _onNextStep()'s own
      // queued render (fired but not yet flushed) is still pending, this
      // coalesces into that same paint; the scheduler -> app.render()
      // interception then picks inline-vs-host itself, so bootstrap (no
      // mounted host yet) is still handled correctly by that one decision
      // point rather than needing a second one here.
      // FC-099: when this runs inside the host's own render (launch via
      // requestSurfaceRender / render), that render is awaiting this call and
      // already paints the surface from the step state set above. Awaiting a
      // structural render here would wait on the render that is waiting on us.
      const hostRenderInProgress = !!(this._shellHost?._shellRenderPromise || this._shellHost?._isRendering);
      if (!hostRenderInProgress) {
        await this._app.requestRender({ reason: 'progression-surface-refresh', structural: true, force: true, preserveScroll: true });
      }
      return true;
    } catch (err) {
      SWSELogger.error('[ProgressionSurfaceAdapter] Failed to advance past intro:', err);
      return false;
    } finally {
      this._introRecoveryInProgress = false;
    }
  }

  _getCurrentStepId() {
    return this._app?.steps?.[this._app?.currentStepIndex]?.stepId ?? null;
  }

  _isBlankOrErroredIntroContext(context) {
    if (context?.currentDescriptor?.stepId !== 'intro') return false;
    const html = String(context?.workSurfaceHtml || '').trim();
    if (!html) return true;
    if (html.includes('prog-step-error-surface') || html.includes('data-step-error="true"')) return true;
    return !html.includes('prog-intro-surface');
  }


  /**
   * Render the canonical ProgressionShell template for inline hosting.
   *
   * The surface template deliberately injects this HTML instead of rebuilding the
   * rail layout by hand.  That keeps Home/Training launches on the same mentor
   * rail, progress rail, utility bar, summary/work/details rails, modal host, and
   * footer that the progression engine owns.
   *
   * @param {object} context
   * @returns {Promise<string>}
   */
  async _renderCanonicalShellHtml(context) {
    if (!context) return '';
    try {
      return await foundry.applications.handlebars.renderTemplate(
        'systems/foundryvtt-swse/templates/apps/progression-framework/progression-shell.hbs',
        {
          ...context,
          inlineHost: true,
          embeddedInHolopad: true
        }
      );
    } catch (err) {
      SWSELogger.error('[ProgressionSurfaceAdapter] canonical shell render failed:', err);
      return '';
    }
  }

  /**
   * PHASE 4: direct inline structural render.
   *
   * When the inline progression surface is already mounted, a progression
   * structural change does not need the hosting character sheet to run its
   * own full ApplicationV2 render() -> _prepareContext() ->
   * ShellSurfaceRegistry -> buildViewModel() round trip just to replace the
   * inline progression HTML. This reuses the exact same pieces that round
   * trip ends at (buildViewModel() -> _prepareContext() +
   * _renderCanonicalShellHtml(), the same canonical
   * progression-shell.hbs template every path renders) and swaps only the
   * mounted [data-inline-progression-host] contents directly.
   *
   * Returns false (never throws) whenever a direct replacement is not safe —
   * stale surface, host not mounted yet, or the build itself did not
   * produce ready HTML — so the caller can fall back to exactly one
   * coordinated host render. This is a bootstrap/failure fallback, not the
   * normal path.
   * @returns {Promise<boolean>}
   * @private
   */
  async _renderMountedInlineProgression() {
    if (!this._app || !this._ready) return false;

    const expectedSurface = this.mode === 'chargen' ? 'chargen' : 'progression';
    if (this._shellHost?.shellSurface && this._shellHost.shellSurface !== expectedSurface) {
      return false;
    }

    const region = this.mode === 'chargen' ? 'surface-chargen' : 'surface-progression';
    const regionRoot = this._shellHost?.element?.querySelector?.(`[data-shell-region="${region}"]`);
    if (!(regionRoot instanceof HTMLElement) || !regionRoot.isConnected) return false;
    const hostEl = regionRoot.querySelector('[data-inline-progression-host]');
    if (!(hostEl instanceof HTMLElement)) return false;

    let viewModel = null;
    try {
      // Same seam the bootstrap/fallback path builds its HTML from — one
      // canonical template, one buildViewModel() implementation, whichever
      // path ends up calling it.
      viewModel = await this.buildViewModel();
    } catch (err) {
      SWSELogger.warn('[ProgressionSurfaceAdapter] Direct inline structural render failed to build view model', err);
      return false;
    }
    if (!viewModel?.isReady || !viewModel?.shellHtml) return false;

    try {
      hostEl.innerHTML = viewModel.shellHtml;
      regionRoot.dataset.stepId = viewModel?.vm?.currentDescriptor?.stepId ?? '';
      await this.afterInlineRender(regionRoot);
      return true;
    } catch (err) {
      SWSELogger.warn('[ProgressionSurfaceAdapter] Direct inline structural render failed after HTML build', err);
      return false;
    }
  }

  /**
   * Install the render() interception on a freshly-constructed app instance.
   * Re-renders the character sheet (or, PHASE 4, replaces the mounted inline
   * progression shell directly) instead of opening a standalone
   * ApplicationV2 window, while preserving the exact inline progression
   * scroll position. requestRender() queues deep snapshots on the app;
   * direct shell.render() calls are also captured here so old step plugins
   * cannot snap the player back to the top.
   *
   * Broken out of _initialize() so it can be exercised directly in a test
   * against a lightweight app double, without the full (actor/session/step)
   * bootstrap _initialize() otherwise requires.
   * @param {object} app - The ProgressionShell/ChargenShell/LevelupShell/
   *   FollowerShell instance (or an equivalent test double).
   * @private
   */
  _installInlineRenderOverride(app) {
    const self = this;
    app.render = async function (...args) {
      SWSELogger.debug('[ProgressionSurfaceAdapter] Intercepted render() — redirecting to shell');

      const expectedSurface = self.mode === 'chargen' ? 'chargen' : 'progression';
      if (self._shellHost?.shellSurface && self._shellHost.shellSurface !== expectedSurface) {
        SWSELogger.debug('[ProgressionSurfaceAdapter] Dropping stale inline render outside active progression surface', {
          expectedSurface,
          currentSurface: self._shellHost.shellSurface,
          mode: self.mode
        });
        return app;
      }

      const region = self.mode === 'chargen' ? 'surface-chargen' : 'surface-progression';
      const captureNow = () => {
        const currentRoot = self._shellHost?.element?.querySelector?.(`[data-shell-region="${region}"]`);
        return typeof app._captureProgressionScrollSnapshots === 'function'
          ? app._captureProgressionScrollSnapshots(currentRoot)
          : [];
      };

      // Several step plugins still call shell.render() directly and do not await it.
      // Without serialization, a second focus/commit render can capture the transient
      // top-of-list DOM from the first render and permanently overwrite the real scroll.
      if (app._inlineRenderPromise) {
        app._pendingScrollSnapshots = [
          ...(Array.isArray(app._pendingScrollSnapshots) ? app._pendingScrollSnapshots : []),
          ...captureNow(),
        ];
        app._inlineRenderQueued = true;
        return app;
      }

      const runInlineRenderPass = async () => {
        const currentRoot = self._shellHost?.element?.querySelector?.(`[data-shell-region="${region}"]`);
        const queuedSnapshots = Array.isArray(app._pendingScrollSnapshots) ? app._pendingScrollSnapshots : [];
        const liveSnapshots = typeof app._captureProgressionScrollSnapshots === 'function'
          ? app._captureProgressionScrollSnapshots(currentRoot)
          : [];
        const progressionScrollSnapshots = [...queuedSnapshots, ...liveSnapshots];
        app._pendingScrollSnapshots = null;

        // Keep host-level scroll as a fallback for sheet/chrome scroll containers
        // outside the canonical progression root.
        const scrollState = self._captureScrollState(currentRoot);
        const focusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const focusedId = focusedElement?.id || null;
        const focusedName = focusedElement?.getAttribute?.('name') || null;
        const focusedAction = focusedElement?.dataset?.action || null;

        // PHASE 4: try a direct inline replacement of the already-mounted
        // progression shell first. This is the normal path once the
        // holopad surface exists — it avoids rebuilding the whole hosting
        // character sheet just to repaint progression-internal structural
        // changes. Bootstrap (no mounted host yet), a stale/switched
        // surface, or a build/render failure all report false and fall
        // through to exactly one coordinated host render, same as before.
        const inlineHandled = await self._renderMountedInlineProgression().catch(err => {
          SWSELogger.warn('[ProgressionSurfaceAdapter] Direct inline structural render threw; falling back to host render', err);
          return false;
        });

        let root;
        if (inlineHandled) {
          root = self._shellHost?.element?.querySelector?.(`[data-shell-region="${region}"]`);
        } else {
          await requestShellRender(self._shellHost, { reason: 'progression-surface-refresh', surfaceId: self.mode === 'chargen' ? 'chargen' : 'progression' });

          // After a shell-host render, immediately rebind the inline progression DOM.
          // Intro splash stages call shell.render() during the animation; without this
          // rebind, translation can target stale DOM from the previous stage.
          root = self._shellHost?.element?.querySelector?.(`[data-shell-region="${region}"]`);
          if (root?.isConnected) await self.afterInlineRender(root);
        }

        const restoreAll = () => {
          if (!root?.isConnected) return;
          app._restoreProgressionScrollSnapshots?.(progressionScrollSnapshots, root);
          self._restoreScrollState(root, scrollState);

          let restored = null;
          if (focusedId) restored = document.getElementById(focusedId);
          if (!restored && focusedName) restored = root.querySelector(`[name="${CSS.escape(focusedName)}"]`);
          if (!restored && focusedAction) restored = root.querySelector(`[data-action="${CSS.escape(focusedAction)}"]`);
          if (restored instanceof HTMLElement && typeof restored.focus === 'function') {
            restored.focus({ preventScroll: true });
          }
        };

        // Restore once synchronously before this render promise resolves. This is
        // important because several commit paths call render twice; the second render
        // must capture the user's restored position, not a transient top-of-list DOM.
        restoreAll();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        restoreAll();
        setTimeout(restoreAll, 0);
        setTimeout(restoreAll, 75);
        setTimeout(restoreAll, 175);
      };

      app._inlineRenderPromise = (async () => {
        let passes = 0;
        do {
          app._inlineRenderQueued = false;
          await runInlineRenderPass();
          passes += 1;
          if (passes >= 4 && app._inlineRenderQueued) {
            SWSELogger.warn('[ProgressionSurfaceAdapter] Inline render queue exceeded safety pass limit; dropping extra rerender');
            app._inlineRenderQueued = false;
          }
        } while (app._inlineRenderQueued);
      })();

      try {
        await app._inlineRenderPromise;
      } finally {
        app._inlineRenderPromise = null;
        app._inlineRenderQueued = false;
      }

      return app;
    };
  }

  _scheduleIntroWatchdog(plugin) {
    clearTimeout(this._introWatchdog);
    this._introWatchdog = setTimeout(async () => {
      if (this._getCurrentStepId() !== 'intro') return;
      const state = plugin?._state;
      const complete = plugin?._complete === true;
      const started = plugin?._animationSequenceStarted === true;
      const running = plugin?._introRunning === true;

      // Do not auto-advance a healthy splash that is complete and awaiting user input.
      if (complete || state === 'complete-awaiting-click') return;

      // If it never started, was disposed, or is still spinning far past expected boot time, fail open.
      if (!started || state === 'disposed' || running) {
        await this.advancePastIntro('intro-watchdog-timeout');
      }
    }, 18000);
  }

  /**
   * Handle a user action from the progression surface.
   * Delegates to the underlying app's handler methods.
   *
   * @param {string} action - data-action value
   * @param {Event} event - Original DOM event
   * @param {Element} target - Element that triggered action
   * @returns {Promise<void>}
   */
  async handleAction(action, event, target) {
    if (!this._app) return;

    try {
      const descriptor = this._app.steps?.[this._app.currentStepIndex] ?? null;
      const plugin = descriptor ? this._app.stepPlugins?.get?.(descriptor.stepId) : null;

      // Intro owns its own chrome controls. If the sheet-level delegated listener
      // catches one before the step's local listener does, give the intro plugin
      // first refusal so Skip/Enter/Galactic Profile do not become generic Next.
      if (descriptor?.stepId === 'intro' && typeof plugin?.handleAction === 'function') {
        const handled = await plugin.handleAction(action, event, target, this._app);
        if (handled === true) return;
      }

      switch (action) {
        case 'continue':
        case 'next-step':
        case 'skip-intro':
          if (this._app._singleStepMode === true && descriptor?.stepId !== 'intro') {
            await this._completeSingleStepSelection(event, target);
          } else {
            await this._app._onNextStep(event, target);
          }
          break;
        case 'confirm-step':
          if (this._app._singleStepMode === true) {
            await this._completeSingleStepSelection(event, target);
          } else {
            await this._app._onConfirmStep(event, target);
          }
          break;
        case 'previous-step':
          await this._app._onPreviousStep(event, target);
          break;
        case 'jump-step':
          await this._app._onJumpStep(event, target);
          break;
        case 'focus-item':
          await this._app._onFocusItem(event, target);
          break;
        case 'commit-item':
          await this._app._onCommitItem(event, target);
          break;
        case 'ask-mentor':
          await this._app._onAskMentor(event, target);
          break;
        case 'toggle-mentor':
          await this._app._onToggleMentor(event, target);
          break;
        case 'toggle-utility-bar':
          await this._app._onToggleUtilityBar(event, target);
          break;
        case 'increment-quantity':
          await this._app._onIncrementQuantity(event, target);
          break;
        case 'decrement-quantity':
          await this._app._onDecrementQuantity?.(event, target);
          break;
        case 'roll-credits':
        case 'reroll-credits':
          await this._app._onRollCredits?.(event, target);
          break;
        case 'use-max-credits':
          await this._app._onUseMaxCredits?.(event, target);
          break;
        case 'use-average-credits':
          await this._app._onUseAverageCredits?.(event, target);
          break;
        case 'roll-hp':
          await this._app._onRollHP?.(event, target);
          break;
        case 'use-max-hp':
          await this._app._onUseMaxHP?.(event, target);
          break;
        case 'start-over':
          await this._app._onStartOver?.(event, target);
          break;
        // FC-080: the species step does not handle these in handleAction, so the default branch
        // below used to swallow them. They belong to the shell, same as in its actions map.
        case 'enter-near-human':
          await this._app._onEnterNearHuman?.(event, target);
          break;
        case 'confirm-near-human':
          await this._app._onConfirmNearHuman?.(event, target);
          break;
        case 'back-to-species':
          await this._app._onBackToSpecies?.(event, target);
          break;
        default:
          // Try delegating to active step plugin first
          if (typeof plugin?.handleAction === 'function') {
            const handled = await plugin.handleAction(action, event, target, this._app);
            if (handled === true) {
              this._app.mentorChoiceReactions?.reactToInteraction?.({
                stepId: descriptor?.stepId,
                actionName: action,
                plugin,
                event,
                target,
              });
              if (this._app._shouldScheduleAutoAdvanceForAction?.(action)) {
                await this._app._maybeScheduleAutoAdvance?.({ source: `inline-plugin-action:${action}`, event });
              } else if (/remove|untrain|reset|back|clear|toggle|focus|filter|search|sort|exit/i.test(String(action || ''))) {
                this._app._cancelAutoAdvance?.(`inline-plugin-action:${action}`);
              }
            }
            break;
          }

          // Try calling method dynamically for step-specific actions
          const methodName = '_on' + action.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join('');
          if (typeof this._app[methodName] === 'function') {
            await this._app[methodName](event, target);
          } else {
            SWSELogger.debug(`[ProgressionSurfaceAdapter] Unhandled action: ${action}`);
          }
      }
    } catch (err) {
      SWSELogger.error(`[ProgressionSurfaceAdapter] Action "${action}" failed:`, err);
    }
  }

  // ─── Scroll Preservation ────────────────────────────────────────────────────

  /**
   * Capture scroll positions from key scroll containers before a re-render.
   * @param {HTMLElement} root - The progression surface root
   * @returns {Object|null} - Map of selector → scrollTop/scrollLeft, or null if root missing
   * @private
   */
  _captureScrollState(root) {
    if (!root) return null;

    const selectors = [
      ':scope',
      '[data-shell-region]',
      '[data-region="work-surface"]',
      '[data-region="details-panel"]',
      '[data-region="summary-panel"]',
      '.prog-work-surface',
      '.prog-content-row',
      '.prog-main-column',
      '.prog-selection-list',
      '.species-browser',
      '.species-list',
      '.species-grid',
      '.swse-screen'
    ];

    const state = {};
    const capture = (key, el) => {
      if (el && (el.scrollTop > 0 || el.scrollLeft > 0)) {
        state[key] = { scrollTop: el.scrollTop, scrollLeft: el.scrollLeft };
      }
    };

    for (const selector of selectors) {
      const el = selector === ':scope' ? root : root.querySelector(selector);
      capture(selector, el);
    }

    capture('@window-content', root.closest('.window-content'));
    capture('@scrolling-element', document.scrollingElement);

    return Object.keys(state).length > 0 ? state : null;
  }

  /**
   * Restore scroll positions to their captured values.
   * @param {HTMLElement} root - The new progression surface root after re-render
   * @param {Object} scrollState - Captured scroll state from _captureScrollState
   * @private
   */
  _restoreScrollState(root, scrollState) {
    if (!root || !scrollState) return;

    for (const [selector, positions] of Object.entries(scrollState)) {
      const el = selector === ':scope'
        ? root
        : selector === '@window-content'
          ? root.closest('.window-content')
          : selector === '@scrolling-element'
            ? document.scrollingElement
            : root.querySelector(selector);
      if (el) {
        el.scrollTop = positions.scrollTop;
        el.scrollLeft = positions.scrollLeft;
      }
    }
  }

  // ─── Private ────────────────────────────────────────────────────────────────

  async _navigateToRequestedStep(options = {}) {
    const targetStep = options?.targetStep || options?.currentStep || options?.stepId || null;
    if (!targetStep || !this._app || !this._ready) return false;

    const index = this._app.steps?.findIndex?.((descriptor) => descriptor?.stepId === targetStep) ?? -1;
    if (index < 0) return false;

    try {
      // Inline sheet launches are allowed to jump directly to a requested step.
      // ProgressionShell.navigateToStep intentionally blocks forward navigation
      // for normal level-up rails, so direct sheet tools must use _activateStep.
      if (index !== this._app.currentStepIndex) {
        await this._app._activateStep?.(index, {
          source: options.source || 'inline-target-step',
          restoreIndex: this._app.currentStepIndex
        });
      }
      this._app.progressionSession.currentStepId = this._app.steps?.[this._app.currentStepIndex]?.stepId ?? targetStep;
      // PHASE 4: route through the scheduler (see advancePastIntro() for why) —
      // the very first call during _initialize() legitimately has no mounted
      // inline host yet, which app.render()'s own fallback already handles.
      // FC-099: when this runs inside the host's own render (launch via
      // requestSurfaceRender / render), that render is awaiting this call and
      // already paints the surface from the step state set above. Awaiting a
      // structural render here would wait on the render that is waiting on us.
      const hostRenderInProgress = !!(this._shellHost?._shellRenderPromise || this._shellHost?._isRendering);
      if (!hostRenderInProgress) {
        await this._app.requestRender({ reason: 'progression-surface-refresh', structural: true, force: true, preserveScroll: true });
      }
      return true;
    } catch (err) {
      SWSELogger.error('[ProgressionSurfaceAdapter] Failed to navigate to requested step:', err);
      return false;
    }
  }

  async _completeSingleStepSelection(event, target) {
    if (!this._app || this._app.isProcessing) return;
    const descriptor = this._app.steps?.[this._app.currentStepIndex] ?? null;
    const plugin = descriptor ? this._app.stepPlugins?.get?.(descriptor.stepId) : null;
    if (!descriptor || !plugin) return;

    try {
      const blockingIssues = plugin.getBlockingIssues?.() ?? [];
      if (blockingIssues.length) {
        ui?.notifications?.warn?.(blockingIssues[0]);
        return;
      }
      if (typeof plugin.syncFromDom === 'function') plugin.syncFromDom(this._app);
      await plugin.onStepExit?.(this._app, { direction: 'single-step-confirm' });
      this._app._syncLegacyCommittedSelectionsFromSession?.();

      const domain = this._app._singleStepDomain
        || ProgressionFinalizer.singleStepDomainForStep?.(descriptor.stepId)
        || (/talent/i.test(descriptor.stepId) ? 'talents' : 'feats');
      const result = await ProgressionFinalizer.finalizeSingleStep({
        mode: this._app.mode || 'levelup',
        actor: this._app.actor,
        progressionSession: this._app.progressionSession,
        committedSelections: this._app.committedSelections,
        steps: [descriptor],
        stepData: this._app.stepData,
        mentor: this._app.mentor,
        sessionId: `single-step-${domain}-${Date.now()}`,
      }, this._app.actor, {
        domain,
        stepId: descriptor.stepId,
        job: this._app._singleStepJob || null,
        storeConstructionToken: this._app._storeConstructionToken || null,
      });

      if (!result?.success) {
        ui?.notifications?.error?.(`Could not resolve selection: ${result?.error || 'Unknown error'}`);
        return;
      }

      ui?.notifications?.info?.(result.message || 'Progression choice resolved.');
      await this.completeAndReturnToSheet({ sheetAnchor: result.sheetAnchor || null });
    } catch (err) {
      SWSELogger.error('[ProgressionSurfaceAdapter] Single-step confirmation failed:', err);
      ui?.notifications?.error?.(`Could not resolve selection: ${err?.message || err}`);
    }
  }

  async _initialize(actor, mode, options) {
    try {
      const { ChargenShell } = await import(
        '/systems/foundryvtt-swse/scripts/apps/progression-framework/chargen-shell.js'
      );
      const { LevelupShell } = await import(
        '/systems/foundryvtt-swse/scripts/apps/progression-framework/levelup-shell.js'
      );
      const { FollowerShell } = await import(
        '/systems/foundryvtt-swse/scripts/apps/progression-framework/follower-shell.js'
      );

      const ShellClass = mode === 'chargen'
        ? ChargenShell
        : mode === 'follower'
          ? FollowerShell
          : LevelupShell;
      const app = mode === 'follower'
        ? new ShellClass(null, 'follower', { ...options, owner: actor })
        : new ShellClass(actor, mode, options);

      // Let ProgressionShell know it is being hosted inline. On successful
      // confirmation it should return the holopad to the actual character sheet,
      // not leave the player on a completed progression surface.
      app._embeddedInHolopad = true;
      app._inlineSurfaceAdapter = this;
      app._inlineShellHost = this._shellHost;
      app._singleStepMode = options?.singleStep === true;
      app._singleStepDomain = options?.singleStepDomain || null;
      app._singleStepJob = options?.singleStepJob || null;
      app._storeConstructionToken = options?.storeConstructionToken || null;
      app._targetStepId = options?.targetStep || options?.targetStepId || options?.currentStep || options?.stepId || app._targetStepId || null;
      app._reconciliationContext = options?.reconciliation || null;

      // Inline holopad launches must never spawn a standalone recovery dialog.
      // The old RecoverySessionDialog is an ApplicationV2 window and currently
      // renders blank under the frameless sheet stack.  For inline mode, resume
      // the saved session/checkpoint automatically so the player lands back in
      // the progression shell instead of being blocked by an empty popup.
      app._promptSessionRecovery = async (summary) => {
        SWSELogger.warn('[ProgressionSurfaceAdapter] Inline recovery prompt suppressed; auto-resuming in holopad', {
          actorId: actor?.id,
          mode,
          lastStep: summary?.lastStepId,
          currentStep: summary?.currentStepId
        });
        return true;
      };

      // CRITICAL: Override render() to prevent standalone window.
      // Extracted to _installInlineRenderOverride() so it can be exercised
      // directly against a lightweight test double instead of requiring the
      // full (heavy) bootstrap this method runs through.
      this._installInlineRenderOverride(app);

      // Initialize steps (same as ProgressionShell.open() but without render).
      // Sheet free-add and reconciliation launches are targeted maintenance flows;
      // they should not auto-resume a stale level-up/chargen session and strand
      // the player outside the requested step.
      const skipRecovery = options?.singleStep === true
        || options?.mode === 'freeAdd'
        || options?.source === 'sheet-free-add'
        || options?.source === 'sheet-reconciliation';
      if (!skipRecovery) await app._attemptSessionRecovery();
      await app._initializeSteps();
      await app._initializeFirstStep().catch(err => {
        SWSELogger.error('[ProgressionSurfaceAdapter] First step init error:', err);
      });

      this._app = app;
      this._ready = true;

      // Inline chargen launches should show the diegetic splash.  The intro is
      // only skipped when a caller explicitly requests it for non-chargen
      // maintenance/level-up flows.
      if (mode !== 'chargen' && options?.skipIntro === true && this._getCurrentStepId() === 'intro') {
        await this.advancePastIntro('inline-launch-skip-intro');
      }

      await this._navigateToRequestedStep(options);

      SWSELogger.log(`[ProgressionSurfaceAdapter] Initialized ${mode} for actor ${actor.name}`);
    } catch (err) {
      SWSELogger.error('[ProgressionSurfaceAdapter] Initialization failed:', err);
      this._ready = false;
    }
  }


  /**
   * Called by the embedded ProgressionShell after successful finalization.
   * Returns the hosting character sheet to the primary sheet surface and tears
   * down this adapter so the next level-up/chargen launch starts fresh.
   */
  async completeAndReturnToSheet(options = {}) {
    const host = this._shellHost;
    const key = `${this._actorId}-${this.mode}`;
    this._ready = false;
    this._app = null;
    ProgressionSurfaceAdapter._registry.delete(key);

    if (host?.setSurface) {
      const surfaceOptions = {
        source: 'progression-finalized',
        mode: this.mode
      };
      if (options.tab || options.sheetAnchor) surfaceOptions.tab = options.tab || 'abilities';
      if (options.sheetAnchor) surfaceOptions.sheetAnchor = options.sheetAnchor;
      await host.setSurface('sheet', surfaceOptions);
    }

    if (typeof host?.render === 'function') {
      await host.render(true);
    }
  }

  _destroy() {
    clearTimeout(this._introWatchdog);
    if (this._app) {
      try {
        this._app.close?.({ force: true }).catch(() => {});
      } catch {}
      this._app = null;
    }
    this._ready = false;
  }
}
