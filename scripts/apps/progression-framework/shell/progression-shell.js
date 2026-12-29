/**
 * ProgressionShell
 *
 * The single authoritative UI shell for all SWSE character progression:
 * - Character generation (chargen mode)
 * - Level-up (levelup mode)
 *
 * Replaces:
 * - scripts/apps/chargen/chargen-main.js        (via chargen-shell.js entry point)
 * - scripts/apps/levelup/levelup-main.js        (via levelup-shell.js entry point)
 * - scripts/apps/swse-levelup-enhanced.js
 *
 * Architecture:
 * - 6 named regions: mentor-rail, progress-rail, utility-bar, work-surface,
 *   details-panel, action-footer
 * - Step plugin architecture: each step is a ProgressionStepPlugin subclass
 * - ConditionalStepResolver: single adapter for engine-discovered conditional steps
 * - Focus vs commit: single click = focus; Choose button or footer = commit
 *
 * DO NOT add step-specific logic here. All step logic belongs in step plugins.
 * DO NOT hardcode conditional step discovery. Use ConditionalStepResolver only.
 */

import SWSEApplicationV2 from '/systems/foundryvtt-swse/scripts/apps/base/swse-application-v2.js';
import { SWSEDialogV2 } from '/systems/foundryvtt-swse/scripts/apps/dialogs/swse-dialog-v2.js';
import { runFinalizationWithDraftLifecycle } from './progression-actor-persistence.js';
import { swseLogger } from '/systems/foundryvtt-swse/scripts/utils/logger.js';
import { SWSEPerf } from '/systems/foundryvtt-swse/scripts/utils/performance-utils.js';
import { RecoverySessionDialog } from '/systems/foundryvtt-swse/scripts/apps/progression-framework/dialogs/recovery-session-dialog.js';
import { centerApplicationDuringStartup } from '/systems/foundryvtt-swse/scripts/utils/sheet-position.js';
import { ConditionalStepResolver } from './conditional-step-resolver.js';
import { ProgressionRenderScheduler, INDEPENDENT_REGIONS } from './progression-render-scheduler.js';
import { resolveCardGesture } from './card-gesture-resolver.js';
import { MentorRecommendationController, buildMentorContext } from './mentor-recommendation-controller.js';
import { consumeSplashMentorGuidance } from './chargen-splash-preloader.js';
import { ProgressionFinalizer } from './progression-finalizer.js';
import { ProgressionSession } from './progression-session.js';
import { ActiveStepComputer } from './active-step-computer.js';
import { StepCategory } from '../steps/step-descriptor.js';
import { ActionFooter } from './action-footer.js';
import { MentorRail } from './mentor-rail.js';
import { ShellModalController, findShellModalHost } from './shell-modal-controller.js';
import { MentorChoiceReactionRouter } from './mentor-choice-reaction-router.js';
import { registerMentorReactionDebug } from './mentor-reaction-debug.js';
import { ProgressRail } from './progress-rail.js';
import { UtilityBar } from './utility-bar.js';
import { HydrationDiagnosticsCollector, HydrationValidator, HydrationRecoveryStrategies } from '../hydration-diagnostics.js';
import { BuildIntent } from './build-intent.js';
import { GlobalValidator } from '../validation/global-validator.js';
import { ChargenPersistence } from './chargen-persistence.js';
import { SessionStorage } from './session-storage.js';
import { InvalidationPreview } from './invalidation-preview.js';
import { RolloutController } from '../rollout/rollout-controller.js';
import { SelectedRailContext } from './selected-rail-context.js';
import { ProjectionEngine } from './projection-engine.js';
import { ProgressionDebugCapture } from '../debug/progression-debug-capture.js';
import '../debug/progression-render-stats.js';
import { ThemeResolutionService } from '/systems/foundryvtt-swse/scripts/ui/theme/theme-resolution-service.js';
import { resolveMentorData, resolveMentorPortraitPath, getMentorKey } from '/systems/foundryvtt-swse/scripts/engine/mentor/mentor-dialogues.js';
import { getStepMentorObject, resolveStepMentorContext } from '../steps/mentor-step-integration.js';
import { PROGRESSION_NODE_REGISTRY, InvalidationBehavior } from '../../../engine/progression/registries/progression-node-registry.js';
import { assertLevelUpEligible } from '/systems/foundryvtt-swse/scripts/engine/progression/utils/chargen-completion.js';

/**
 * Shell state model (reference — actual state lives on `this`)
 *
 * {
 *   mode: 'chargen' | 'levelup',
 *   actor: Actor,
 *   steps: StepDescriptor[],         // canonical + conditional, assembled at init
 *   currentStepIndex: number,
 *   stepData: Map<stepId, stepState>,
 *   mentor: MentorRailState,
 *   mentorCollapsed: boolean,
 *   utilityBarCollapsed: boolean,
 *   focusedItem: Item | null,        // item currently previewed (single-click focus)
 *   committedSelection: Item | null, // item actually confirmed (Choose btn or footer)
 * }
 */

/**
 * Class names that mean "this row is the focused one".
 *
 * Two vocabularies grew up side by side: `is-focused` on skill rows, attribute
 * cells and talent cards, and bare `focused` on the feat, force-power, species
 * and background compact rows. Both are styled. The shell's scoped focus patch
 * only toggled `is-focused`, so on every step using the other spelling the patch
 * changed nothing and the row appeared focused only after the next full repaint.
 *
 * The shell now owns the whole vocabulary and applies all of it. Adding a class
 * a given template does not style is inert; failing to add the one it does style
 * is the defect. A template introducing a third spelling must add it here — the
 * focus-vocabulary test reads the templates and fails if one drifts.
 *
 * @type {ReadonlyArray<string>}
 */
export const FOCUSED_ROW_CLASSES = Object.freeze(['is-focused', 'focused']);

export class ProgressionShell extends SWSEApplicationV2 {
  static DEFAULT_OPTIONS = {
    ...SWSEApplicationV2.DEFAULT_OPTIONS,
    classes: ['swse', 'swse-window', 'progression-shell'],
    position: {
      width: 1000,
      height: 750,
      top: null,
      left: null,
    },
    window: {
      resizable: true,
      draggable: true,
      frame: true,
    },
    actions: {
      // Foundry V13 ApplicationV2 requires functions in the actions map — not strings.
      // handler?.call(this, event, target) is called by #onClickAction; strings have no .call.
      // Each entry is a shorthand method so `this` resolves to the shell instance at call time.
      'continue'(e, t)            { return this._onNextStep(e, t); }, // Splash screen continue button
      'skip-intro'(e, t)          { return this._onNextStep(e, t); }, // Skip intro splash, advance to next step
      'toggle-mentor'(e, t)       { return this._onToggleMentor(e, t); },
      'toggle-progress-rail'(e, t) { return this._onToggleProgressRail(e, t); },
      'toggle-utility-bar'(e, t)  { return this._onToggleUtilityBar(e, t); },
      'toggle-summary-panel'(e, t) { return this._onToggleSummaryPanel(e, t); },
      'ask-mentor'(e, t)          { return this._onAskMentor(e, t); },
      'next-step'(e, t)           { return this._onNextStep(e, t); },
      'previous-step'(e, t)       { return this._onPreviousStep(e, t); },
      'confirm-step'(e, t)        { return this._onConfirmStep(e, t); },
      'exit-tree'(e, t)           { return this._onExitTree(e, t); },
      'focus-item'(e, t)          { return this._onFocusItem(e, t); },
      'commit-item'(e, t)         { return this._onCommitItem(e, t); },
      'enter-near-human'(e, t)    { return this._onEnterNearHuman(e, t); },
      'confirm-near-human'(e, t)  { return this._onConfirmNearHuman(e, t); },
      'back-to-species'(e, t)     { return this._onBackToSpecies(e, t); },
      'roll-credits'(e, t)        { return this._onRollCredits(e, t); },
      'reroll-credits'(e, t)      { return this._onRollCredits(e, t); },
      'use-max-credits'(e, t)     { return this._onUseMaxCredits(e, t); },
      'use-average-credits'(e, t) { return this._onUseAverageCredits(e, t); },
      'roll-hp'(e, t)             { return this._onRollHP(e, t); },
      'use-max-hp'(e, t)          { return this._onUseMaxHP(e, t); },
      'enter-store'(e, t)         { return this._onEnterStore(e, t); },
      'skip-store'(e, t)          { return this._onSkipStore(e, t); },
      'start-over'(e, t)          { return this._onStartOver(e, t); },
      // Footer step chip: navigate backward to a completed step
      'jump-step'(e, t)           { return this._onJumpStep(e, t); },
      // Step-specific actions delegated to current step plugin via event bubbling
      'toggle-category'(e, t)     { return this._onStepAction(e, t); },
      'add-language'(e, t)        { return this._onStepAction(e, t); },
      'select-language'(e, t)     { return this._onStepAction(e, t); },
      'remove-language'(e, t)     { return this._onStepAction(e, t); },
      'remove-bonus-language'(e, t) { return this._onStepAction(e, t); },
      'purchase-system'(e, t)     { return this._onStepAction(e, t); },
      'select-species-variant'(e, t) { return this._onStepAction(e, t); },
      'remove-system'(e, t)       { return this._onStepAction(e, t); },
      'focus-talent'(e, t)        { return this._onStepAction(e, t); },
      'focus-tree'(e, t)          { return this._onStepAction(e, t); },
      'enter-tree'(e, t)          { return this._onStepAction(e, t); },
      'create-custom-planet'(e, t) { return this._onStepAction(e, t); },
      'set-talent-view'(e, t)     { return this._onStepAction(e, t); },
      'fit-talent-tree'(e, t)     { return this._onStepAction(e, t); },
      'center-talent-node'(e, t)  { return this._onStepAction(e, t); },
      // Phase 8: Force Power quantity controls
      'increment-quantity'(e, t)  { return this._onIncrementQuantity(e, t); },
      'decrement-quantity'(e, t)  { return this._onDecrementQuantity(e, t); },
    },
  };

  static PARTS = {
    shell: {
      template: 'systems/foundryvtt-swse/templates/apps/progression-framework/progression-shell.hbs',
    },
    mentorRail: {
      template: 'systems/foundryvtt-swse/templates/apps/progression-framework/mentor-rail.hbs',
    },
    progressRail: {
      template: 'systems/foundryvtt-swse/templates/apps/progression-framework/progress-rail.hbs',
    },
    utilityBar: {
      template: 'systems/foundryvtt-swse/templates/apps/progression-framework/utility-bar.hbs',
    },
  };

  /**
   * FC-096: which recovery lanes a shell mode uses. Chargen and ordinary level-up persist the
   * progression session draft (SessionStorage, mode-keyed). The legacy ChargenPersistence
   * checkpoint is a single mode-agnostic flag and stays chargen-only. Follower / reconcile /
   * freeAdd are separate approved workflows that share the 'levelup' mode key and never share
   * the ordinary level-up draft lane.
   */
  static resolvePersistenceLanes(mode, options = {}) {
    const ordinaryLevelup = mode === 'levelup' && !['follower', 'reconcile', 'freeAdd'].includes(options?.mode);
    return { persistenceEnabled: mode === 'chargen' || ordinaryLevelup, checkpointEnabled: mode === 'chargen' };
  }

  /**
   * Open the progression shell for an actor.
   *
   * @param {Actor} actor
   * @param {'chargen' | 'levelup'} mode
   * @param {Object} options
   * @returns {Promise<ProgressionShell>}
   */
  static async open(actor, mode = 'chargen', options = {}) {

    if (!actor) {
      ui.notifications.error('No actor selected');
      return null;
    }

    // PROGRESSION INTEGRITY: ordinary level-up never opens for an unfinished or inconsistent character, even when a caller
    // reaches ProgressionShell.open directly. Repair/free-add/follower flows are separate approved workflows.
    if (mode === 'levelup' && !['follower', 'reconcile', 'freeAdd'].includes(options?.mode)) {
      const eligibility = assertLevelUpEligible(actor);
      if (!eligibility.ok) {
        ui?.notifications?.warn?.(eligibility.message);
        return null;
      }
    }

    // `new this(...)` preserves subclass dispatch:
    // ChargenShell.open() → new ChargenShell()  → _getCanonicalDescriptors() on ChargenShell
    // LevelupShell.open() → new LevelupShell()  → _getCanonicalDescriptors() on LevelupShell
    // ProgressionShell.open() → new ProgressionShell() → base returns []
    const app = new this(actor, mode, options);

    // Phase 1: Attempt session recovery before initializing steps
    await app._attemptSessionRecovery();

    await app._initializeSteps();
    app.mentorChoiceReactions?.validateReactionCoverage?.();

    // Initialize the first step (critical for post-splash Species entry)
    await app._initializeFirstStep().catch(err => {
      swseLogger.error('[ProgressionShell] Error initializing first step:', err);
      ui?.notifications?.error?.('Failed to initialize progression. Please try again.');
    });

    app.render({ force: true });

    // CRITICAL: Bring the shell to front immediately after render.
    // Ensures the chargen window is visible and cannot be hidden behind other windows.
    // Uses setTimeout(0) to defer until after Foundry's render cycle completes.
    // This prevents the intro step from receiving unexpected close signals during animation.
    // Note: Foundry v13+ uses bringToFront() instead of bringToTop()
    await new Promise(resolve => setTimeout(() => {
      try {
        // Prefer v13+ method, fall back to legacy method
        if (typeof app.bringToFront === 'function') {
          app.bringToFront();
        } else if (typeof app.bringToTop === 'function') {
          app.bringToTop();
        }
        swseLogger.debug('[ProgressionShell.open] Shell brought to front after render');
      } catch (err) {
        swseLogger.warn('[ProgressionShell.open] Error bringing shell to front:', err.message);
      }
      resolve();
    }, 0));

    return app;
  }

  constructor(actor, mode = 'chargen', options = {}) {
    // Handle null actor case (e.g., follower mode where actor is created later)
    const title = actor?.name
      ? `Character Progression: ${actor.name}`
      : (options.title || 'Character Progression');

    super({
      title,
      ...options,
    });

    // [DEBUG] Initialize global error capture once
    if (!window._progressionDebugEnabled) {
      window._progressionDebugEnabled = true;
      ProgressionDebugCapture.init();
    }

    this.actor = actor;
    this.mode = mode;
    this._targetStepId = options.currentStep || null;  // Store target step to navigate after init
    this._minStepIndex = null;  // Prevent back-navigation past this index (set when targeting step)
    this._singleStepMode = options?.singleStep === true;
    this._singleStepDomain = options?.singleStepDomain || null;
    this._singleStepJob = options?.singleStepJob || null;
    this._storeConstructionToken = options?.storeConstructionToken || null;   // opaque; verified by the finalizer, never trusted as data
    // Sheet-launched free single-step adds (e.g. dropping a Background
    // compendium item onto the sheet) may name the specific item to commit
    // once the step opens, instead of leaving the player to re-find it in
    // the picker. Steps that support this read it themselves (see
    // BackgroundStep.onStepEnter) — it is inert for every other step.
    this._singleStepPreselectId = options?.preselectId || null;

    // ═══ PHASE 1: CANONICAL PROGRESSION SESSION ═══
    // Determine subtype based on mode and options (can be overridden by subclasses)
    const subtype = this._getProgressionSubtype(mode, options);

    // Create canonical session — this is the single source of truth for draft state
    // If initialSession is provided (e.g., from template seeding), use it; otherwise create fresh
    if (options.initialSession) {
      this.progressionSession = options.initialSession;
      swseLogger.log('[ProgressionShell] Using provided initial session', {
        mode: this.progressionSession.mode,
      });
    } else {
      this.progressionSession = new ProgressionSession({
        actor,
        mode,
        subtype,
        statblockConversion: options.statblockConversion || null,
      });
    }

    // Step state
    this.steps = [];                 // StepDescriptor[] — assembled by _initializeSteps()
    this.stepPlugins = new Map();    // stepId → ProgressionStepPlugin instance
    this.currentStepIndex = 0;

    // Selection/focus state
    this.stepData = new Map();       // stepId → step-specific state blob (DEPRECATED: use progressionSession)
    this.modals = new ShellModalController(() => findShellModalHost(this)); // in-datapad confirmations
    this.focusedItem = null;         // item currently in details panel (single-click)
    this.committedSelections = new Map(); // DEPRECATED: use progressionSession.draftSelections
    this.buildIntent = new BuildIntent(this); // Observable build state (DEPRECATED: becomes read-only view)

    // Persistence state (Phase 8 solution)
    // FC-096: see resolvePersistenceLanes().
    const lanes = ProgressionShell.resolvePersistenceLanes(mode, options);
    this.persistenceEnabled = lanes.persistenceEnabled;
    this.checkpointEnabled = lanes.checkpointEnabled;
    this.lastCheckpointStepId = null;

    // Shell UI state
    this.mentorCollapsed = Boolean(game?.user?.getFlag?.('foundryvtt-swse', 'mentorRailCollapsed') ?? false);
    this.progressRailCollapsed = Boolean(game?.user?.getFlag?.('foundryvtt-swse', 'progressRailCollapsed') ?? false);
    this.utilityBarCollapsed = Boolean(game?.user?.getFlag?.('foundryvtt-swse', 'utilityBarCollapsed') ?? false);
    this.summaryPanelCollapsed = Boolean(game?.user?.getFlag?.('foundryvtt-swse', 'summaryPanelCollapsed') ?? false);
    this.talentTreeStage = 'browser'; // 'browser' | 'graph' — for talent two-stage flow

    // Step-scoped auto-advance state. Individual steps opt in via
    // getAutoAdvanceConfig(); the shell only schedules navigation after an
    // explicit commit/toggle and always re-validates before moving.
    this._autoAdvanceTimer = null;
    this._autoAdvanceToken = 0;
    this._autoAdvanceNotice = null;

    // Mentor state — initialize with Ol' Salty portrait loaded from mentor data
    this._initializeMentorState();

    // Processing/error state
    this.isProcessing = false;
    this.lastError = null;

    // Resolver for engine-discovered conditional steps
    this._conditionalResolver = new ConditionalStepResolver();

    // Subsystem controllers
    this.mentorRail = new MentorRail(this);
    this.mentorChoiceReactions = new MentorChoiceReactionRouter(this);
    registerMentorReactionDebug(this);
    this._suppressLegacyMentorSpeech = false;
    // Sole owner of the mentor's current build recommendation. It reads shell
    // state and talks to MentorRail; it has no access to the render pipeline.
    this.mentorRecommendations = new MentorRecommendationController(this);
    this.progressRail = new ProgressRail(this);
    this.utilityBar = new UtilityBar(this);
    if (typeof game !== 'undefined') game.__swseActiveProgressionShell = this;

    // Track last spoken step to prevent redundant auto-speech on every full render
    this._lastSpokenStepId = null;

    // Render loop prevention guard
    this._isRendering = false;
    this._renderCount = 0;

    // Single owner of *when* the shell repaints. Every requestRender() goes
    // through here so requests raised in the same frame — a plugin updating its
    // state, the shell's own follow-up, an async suggestion landing — collapse
    // into one paint instead of a render train.
    this.renderScheduler = new ProgressionRenderScheduler({
      executeRender: (job) => this._executeScheduledRender(job),
      // Scroll is captured for the accepted job only, so a skipped or dropped
      // request cannot leave a snapshot behind for a later, unrelated render.
      captureScrollSnapshots: () => this._captureProgressionScrollSnapshots(),
      computeStateSignature: () => this._computeRenderStateSignature(),
      isDebugEnabled: () => SWSEPerf.enabled?.() === true,
    });

    // Bumped whenever a step is activated or its data is refreshed. onDataReady
    // runs once per token, not once per paint.
    this._stepDataRevision = 0;
    this._dataReadyToken = new Map();
    this._dataReadyRoot = null;
    // Diagnostics: proves onDataReady is activation-scoped, not paint-scoped.
    this._onDataReadyCalls = 0;
    this._stepActivationToken = 0;
    this._navigationInFlight = null;   // single-flight guard for Next/Back
    this._stepHydrating = false;       // true while the active step's onStepEnter is pending

    // Position centering tracking — initialize EARLY so first render knows this is a new open
    this._didStartupCenter = false;
    this._openedAt = Date.now();
    this._centerTimer = null;

    // Embedded mode support (when hosted inside character sheet holopad)
    this._inlineElement = null;

    // Phase 1: Session persistence
    this._registerPersistenceHook();
  }

  /**
   * Get the root DOM element for this shell.
   * In standalone mode: returns this.element (the ApplicationV2 root)
   * In embedded mode: returns this._inlineElement (the holopad surface container)
   * @returns {HTMLElement|null}
   */
  getRootElement() {
    return this.element ?? this._inlineElement ?? null;
  }

  _getRenderableRoot() {
    const direct = this.getRootElement?.() ?? this.element ?? this._inlineElement ?? null;
    if (direct instanceof HTMLElement) return direct;
    if (direct?.[0] instanceof HTMLElement) return direct[0];
    if (direct?.element instanceof HTMLElement) return direct.element;
    return null;
  }

  _buildScrollPath(root, el) {
    if (!root || !el || root === el) return [];
    const path = [];
    let node = el;
    while (node && node !== root) {
      const parent = node.parentElement;
      if (!parent) return null;
      path.unshift(Array.prototype.indexOf.call(parent.children, node));
      node = parent;
    }
    return node === root ? path : null;
  }

  _resolveScrollPath(root, path) {
    if (!(root instanceof HTMLElement) || !Array.isArray(path)) return null;
    let node = root;
    for (const index of path) {
      node = node?.children?.[index] ?? null;
      if (!node) return null;
    }
    return node instanceof HTMLElement ? node : null;
  }

  _getProgressionScrollCandidates(root) {
    if (!(root instanceof HTMLElement)) return [];
    const selectors = [
      '[data-prog-scroll-key]',
      '[data-region]',
      '[data-shell-region]',
      '.prog-intro-stage',
      '.prog-quickref-stage',
      '.prog-details-panel-no-frame',
      '.talent-choice-list',
      '.talent-graph-viewport',
      '.language-list',
      '.skills-list',
      '.feat-list',
      '.force-power-list',
      '.class-list',
      '.swse-scrollframe',
      '.scrollframe'
    ];
    const candidates = new Set([root]);
    for (const el of root.querySelectorAll(selectors.join(','))) {
      if (el instanceof HTMLElement) candidates.add(el);
    }
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (active && root.contains(active)) {
      candidates.add(active);
      const keyedAncestor = active.closest?.('[data-prog-scroll-key], [data-region], [data-shell-region]');
      if (keyedAncestor instanceof HTMLElement) candidates.add(keyedAncestor);
    }
    return Array.from(candidates);
  }

  _captureProgressionScrollSnapshots(rootOverride = null) {
    const root = rootOverride instanceof HTMLElement ? rootOverride : this._getRenderableRoot();
    if (!(root instanceof HTMLElement)) return [];
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const nodes = this._getProgressionScrollCandidates(root);
    const snapshots = nodes
      .filter(el => el instanceof HTMLElement)
      .filter(el => el.scrollTop > 0 || el.scrollLeft > 0)
      .map(el => {
        const region = el.dataset?.region || el.closest?.('[data-region]')?.dataset?.region || '';
        const shellRegion = el.dataset?.shellRegion || el.closest?.('[data-shell-region]')?.dataset?.shellRegion || '';
        const scrollKey = el.dataset?.progScrollKey ? `scroll-key:${el.dataset.progScrollKey}` : null;
        const classes = Array.from(el.classList || [])
          .filter(name => /^(prog|swse|talent|language|skills|force|class|feat)-/.test(name))
          .slice(0, 4)
          .join('.');
        const key = scrollKey
          || (el.dataset?.region ? `region:${el.dataset.region}` : null)
          || (el.dataset?.shellRegion ? `shell-region:${el.dataset.shellRegion}` : null)
          || (region && classes ? `region:${region}:class:${classes}` : null)
          || (shellRegion && classes ? `shell-region:${shellRegion}:class:${classes}` : null)
          || (classes ? `class:${classes}` : null);
        return {
          key,
          path: this._buildScrollPath(root, el),
          top: el.scrollTop,
          left: el.scrollLeft,
        };
      })
      .filter(snap => snap.key || Array.isArray(snap.path));

    if (active && root.contains(active)) {
      snapshots.push({
        key: 'active-element',
        path: this._buildScrollPath(root, active),
        top: active.scrollTop || 0,
        left: active.scrollLeft || 0,
        selectionStart: typeof active.selectionStart === 'number' ? active.selectionStart : null,
        selectionEnd: typeof active.selectionEnd === 'number' ? active.selectionEnd : null,
      });
    }

    return snapshots;
  }


  _restoreProgressionScrollSnapshots(snapshots, rootOverride = null) {
    const root = rootOverride instanceof HTMLElement ? rootOverride : this._getRenderableRoot();
    if (!(root instanceof HTMLElement) || !Array.isArray(snapshots) || !snapshots.length) return;

    const byKey = new Map();
    for (const snap of snapshots) {
      if (snap?.key) byKey.set(snap.key, snap);
    }

    // Restore older snapshots first and latest snapshots last, so a later click
    // capture wins over stale values from a prior queued render.
    for (const snap of snapshots) {
      if (!snap || (snap.key && byKey.get(snap.key) !== snap)) continue;

      let el = null;
      const key = snap.key || '';
      if (key.startsWith('region:')) {
        const [region, classPart] = key.slice('region:'.length).split(':class:');
        const regionEl = root.querySelector(`[data-region="${CSS.escape(region)}"]`);
        if (!classPart) el = regionEl;
        else if (regionEl) {
          const classes = classPart.split('.').filter(Boolean);
          if (classes.length) el = regionEl.querySelector(classes.map(cls => `.${CSS.escape(cls)}`).join(''));
        }
      } else if (key.startsWith('shell-region:')) {
        const [region, classPart] = key.slice('shell-region:'.length).split(':class:');
        const regionEl = root.matches?.(`[data-shell-region="${CSS.escape(region)}"]`)
          ? root
          : root.querySelector(`[data-shell-region="${CSS.escape(region)}"]`);
        if (!classPart) el = regionEl;
        else if (regionEl) {
          const classes = classPart.split('.').filter(Boolean);
          if (classes.length) el = regionEl.querySelector(classes.map(cls => `.${CSS.escape(cls)}`).join(''));
        }
      } else if (key.startsWith('scroll-key:')) {
        el = root.querySelector(`[data-prog-scroll-key="${CSS.escape(key.slice('scroll-key:'.length))}"]`);
      } else if (key.startsWith('class:')) {
        const classes = key.slice('class:'.length).split('.').filter(Boolean);
        if (classes.length) el = root.querySelector(classes.map(cls => `.${CSS.escape(cls)}`).join(''));
      }

      if (!(el instanceof HTMLElement)) el = this._resolveScrollPath(root, snap.path);
      if (!(el instanceof HTMLElement)) continue;
      el.scrollTop = Number(snap.top) || 0;
      el.scrollLeft = Number(snap.left) || 0;
    }
  }

  /**
   * Ask the shell to update. This is the ONLY entry point plugins and
   * subsystems should use — it coalesces, deduplicates, and scopes the work.
   *
   * Callers that know what changed should say so via `regions`; a request with
   * no declared region is treated as structural because the caller has not told
   * us what is safe to leave alone.
   *
   * @param {Object} options
   * @param {boolean} [options.preserveScroll]
   * @param {string} [options.reason]
   * @param {boolean} [options.force] - Bypass the identical-state skip.
   * @param {string[]|string} [options.regions] - e.g. ['details'], ['mentor']
   * @param {boolean} [options.structural] - Force a full repaint.
   * @param {boolean} [options.dedupe] - Opt in to skipping when shell state is
   *   unchanged. Only safe when the request's inputs are fully described by
   *   _computeRenderStateSignature() — step-local plugin state is not.
   * @returns {Promise<*>}
   */
  requestRender({
    preserveScroll = true,
    reason = 'unspecified',
    force = false,
    regions = null,
    structural = false,
    dedupe = false,
  } = {}) {
    // Scroll capture deliberately does NOT happen here.
    //
    // The scheduler has not yet decided whether this request will run. A request
    // it then skips as identical, or drops as a forbidden region, used to leave
    // its snapshot in the shell-level bucket for whichever render came next —
    // which restored scroll positions belonging to an interaction that never
    // repainted. The snapshot is now taken by the scheduler for the job it
    // accepts, via the captureScrollSnapshots hook.

    // Render causality for the mentor is measured, not asserted. If a repaint is
    // requested while mentor presentation is on the stack, the mentor caused it —
    // which is the thing the whole ownership split exists to prevent, so it is
    // counted and surfaced by progressionMentorAudit() rather than assumed zero.
    if (this.mentorRecommendations?.isPresenting?.()) {
      this.mentorRecommendations.noteShellRenderAttempt?.(reason);
    }

    swseLogger.debug('[ProgressionShell] requestRender', { preserveScroll, reason, force, regions, structural });
    return this.renderScheduler.request({ reason, regions, structural, preserveScroll, force, dedupe });
  }

  /**
   * Queue exactly one follow-up repaint for updates that arrived mid-render.
   *
   * The scheduler already coalesces, so repeated calls during one render merge
   * into a single request. The flag is cleared when the deferred request is
   * issued, and the request itself is made *after* the active render completes
   * so `_onRender` lifecycle work cannot drive a feedback loop.
   *
   * @param {string} reason
   * @private
   */
  _queueFollowUpRender(reason = 'deferred-render') {
    if (this._followUpRenderQueued) return;
    this._followUpRenderQueued = true;
    this._followUpRenderReason = reason;
  }

  /**
   * Issue the deferred follow-up, if one was requested during the render.
   * @private
   */
  _flushFollowUpRender() {
    if (!this._followUpRenderQueued) return;
    this._followUpRenderQueued = false;
    const reason = this._followUpRenderReason ?? 'deferred-render';
    this._followUpRenderReason = null;
    this._deferredRenderFlushes = (this._deferredRenderFlushes ?? 0) + 1;
    void this.requestRender({ preserveScroll: true, reason, structural: true });
  }

  /**
   * Cheap fingerprint of everything a structural repaint actually reads. When it
   * is unchanged, a queued full render is redundant and gets skipped.
   * @returns {string|null}
   * @private
   */
  _computeRenderStateSignature() {
    try {
      const descriptor = this.steps?.[this.currentStepIndex] ?? null;
      const session = this.progressionSession;
      return JSON.stringify({
        step: descriptor?.stepId ?? null,
        index: this.currentStepIndex,
        stepCount: this.steps?.length ?? 0,
        focused: this.focusedItem?.id ?? this.focusedItem?.name ?? null,
        selections: session?.getSelectionRevision?.() ?? session?._revision ?? null,
        mentorCollapsed: !!this.mentorCollapsed,
        mentorId: this.mentor?.mentorId ?? null,
        processing: !!this.isProcessing,
        error: this.lastError?.message ?? null,
        dataRevision: this._stepDataRevision,
      });
    } catch (_err) {
      return null;
    }
  }

  /**
   * Executor handed to the scheduler. Structural jobs go through the normal
   * ApplicationV2 render; scoped jobs replace only the regions that changed.
   * @private
   */
  async _executeScheduledRender({ regions, structural, reasons, force, scrollSnapshots = null }) {
    const requestedRegions = Array.isArray(regions) ? [...regions] : [];

    // What the scheduler records must be what happened, not what was asked for.
    // A region-scoped job that ends in a full repaint is a structural render
    // with a fallback reason attached, and says so.
    const outcome = (kind, extra = {}) => ({
      kind,
      requestedRegions,
      appliedRegions: [],
      fallbackReason: null,
      structuralReason: null,
      ...extra,
    });

    if (structural) {
      const result = await this.render({ force, scrollSnapshots });
      return outcome('structural', { structuralReason: 'requested', result });
    }

    // Preflight the whole set before touching anything.
    //
    // The old code applied regions one at a time and only fell back when
    // *nothing* applied. For a mixed job like ['details', 'summary', 'footer']
    // that meant details repainted, summary and footer silently did not, and no
    // fallback ran — the user's change was half-drawn. A scoped job is only
    // valid when every region in it has an independent seam; otherwise the whole
    // job becomes one structural render.
    const unsupported = requestedRegions.filter(region => !INDEPENDENT_REGIONS.has(region));
    if (unsupported.length) {
      swseLogger.debug('[ProgressionShell] scoped update needs a structural render', {
        regions: requestedRegions, unsupported, reasons,
      });
      const result = await this.render({ force, scrollSnapshots });
      return outcome('structural', {
        fallbackReason: `no-independent-seam:${unsupported.join(',')}`,
        structuralReason: 'preflight-fallback',
        result,
      });
    }

    // One job-scoped cache for this entire execution: currentDescriptor and
    // currentPlugin resolve once, and getStepData() memoizes the plugin call
    // so a mixed job like ['work-surface', 'summary'] — both of which read
    // stepData — hydrates it once, not once per region.
    const job = this._createRegionRenderJob();

    const appliedRegions = [];
    for (const region of requestedRegions) {
      // eslint-disable-next-line no-await-in-loop
      if (await this._updateRegion(region, job)) appliedRegions.push(region);
    }

    // Every region passed preflight, so a failure here is unexpected (the region
    // was not mounted, or its template threw). Repaint structurally rather than
    // leaving part of the change on screen.
    if (appliedRegions.length !== requestedRegions.length) {
      swseLogger.debug('[ProgressionShell] scoped update failed after preflight; repainting', {
        regions: requestedRegions, applied: appliedRegions.length, reasons,
      });
      const result = await this.render({ force, scrollSnapshots });
      return outcome('structural', {
        fallbackReason: `region-update-failed:${appliedRegions.length}/${requestedRegions.length}`,
        structuralReason: 'post-update-fallback',
        result,
      });
    }

    return outcome('partial', { appliedRegions, result: this });
  }

  /**
   * Shell-owned region replacement. Plugins never touch the root themselves.
   * @param {string} region
   * @returns {Promise<boolean>} true when the region was updated in place.
   * @private
   */
  async _updateRegion(region, job = null) {
    const root = this.getRootElement?.() ?? this.element;
    if (!(root instanceof HTMLElement)) return false;

    if (region === 'details') return this._updateDetailsRegion(root);

    // 'mentor' is deliberately absent: mentor dialogue, mood, portrait, and
    // collapse are all applied straight to the mounted rail by MentorRail, so
    // the mentor never needs — and must never take — a render seam.
    if (region === 'mentor') return false;

    // Phase 2: the remaining scopes each have a real independent seam now.
    // Every one of them shares the same job-scoped cache so a mixed request
    // resolves currentDescriptor/currentPlugin/stepData once, not once per
    // region in the loop that calls this method.
    const renderJob = job ?? this._createRegionRenderJob();
    if (region === 'work-surface') return this._updateWorkSurfaceRegion(root, renderJob);
    if (region === 'summary') return this._updateSummaryRegion(root, renderJob);
    if (region === 'utility') return this._updateUtilityRegion(root, renderJob);
    if (region === 'progress') return this._updateProgressRegion(root, renderJob);
    if (region === 'footer') return this._updateFooterRegion(root, renderJob);

    // An unrecognized region name is not a scope this shell knows how to
    // paint independently — fail safe to structural rather than guess.
    return false;
  }

  /**
   * Re-render only the details rail for the currently focused item.
   * This is the hot path: focusing a card must not rebuild the work surface,
   * rails, or footer.
   * @private
   */
  async _updateDetailsRegion(root) {
    const host = root.querySelector('[data-region="details-panel"]');
    if (!(host instanceof HTMLElement)) return false;

    const descriptor = this.steps?.[this.currentStepIndex] ?? null;
    const plugin = descriptor ? this.stepPlugins.get(descriptor.stepId) : null;
    if (!plugin || typeof plugin.renderDetailsPanel !== 'function') return false;

    let spec = null;
    try {
      spec = await plugin.renderDetailsPanel(this.focusedItem, this);
    } catch (err) {
      swseLogger.warn('[ProgressionShell] scoped details update failed; deferring to full render', err);
      return false;
    }
    if (!spec?.template) return false;

    let html = '';
    try {
      html = await foundry.applications.handlebars.renderTemplate(spec.template, spec.data || {});
    } catch (err) {
      swseLogger.warn('[ProgressionShell] scoped details template render failed', err);
      return false;
    }

    // Swapping innerHTML is safe for [data-action] controls: the plugin-action and double-click handlers are delegated from the shell root.
    // A step with fields that are not (the Summary step's name and level) rebinds them in afterDetailsRender().
    const scrollTop = host.scrollTop;
    host.innerHTML = html;
    host.scrollTop = scrollTop;
    try {
      await plugin.afterDetailsRender?.(this, host);
    } catch (err) {
      swseLogger.error('ProgressionShell: plugin.afterDetailsRender failed', { err });
    }

    this._markFocusedRow(root);
    return true;
  }

  /**
   * Reflect the focused item in the work surface without repainting it.
   * @private
   */
  _markFocusedRow(root) {
    const focusedId = this.focusedItem?.id ?? null;
    const surface = root.querySelector('[data-region="work-surface"]');
    if (!(surface instanceof HTMLElement)) return;

    for (const row of surface.querySelectorAll('[data-item-id]')) {
      const isFocused = focusedId != null && row.dataset.itemId === String(focusedId);
      for (const className of FOCUSED_ROW_CLASSES) row.classList.toggle(className, isFocused);
      if (isFocused) row.setAttribute('aria-current', 'true');
      else row.removeAttribute('aria-current');
    }
  }

  // ---------------------------------------------------------------------------
  // Phase 2: Shared region-rendering helpers.
  //
  // Each of these computes exactly what one region's HTML looks like right
  // now, given already-resolved inputs (descriptor/plugin/stepData) rather
  // than resolving them itself. _prepareContext() (structural) and the
  // per-region updaters below (scoped) both call these — the expensive part
  // (calling into the plugin, rendering a template) exists in one place
  // only. Neither path calls the other's entry point: a scoped update never
  // runs full _prepareContext() to get a fragment of it back out.
  // ---------------------------------------------------------------------------

  /** Static footer font mode. Single source of truth for the structural
   * context object and the scoped footer updater. @private */
  _getFooterFontMode() {
    return 'standard';
  }

  /**
   * Per-step progress entries for the progress rail and the footer step
   * chips. Iterates every step and evaluates its status once each — shared
   * so a mixed job needing both 'progress' and structural context does not
   * run this twice.
   *
   * PHASE 3: normalization and the per-step map below now share ONE
   * evaluator, so a completed step is not evaluated once during
   * normalization and again for its progress entry. Pass an evaluator
   * created upstream (structural _prepareContext, a scoped 'progress'
   * region job) to extend that sharing across the whole render/job;
   * otherwise a fresh one is created for this call alone.
   * @param {{get(stepId: string, stepIndex: number): Object}} [evaluator]
   * @returns {Array<Object>}
   * @private
   */
  _computeStepProgress(evaluator = this._createStepStatusEvaluator()) {
    this._normalizeCompletedStepIds(evaluator);
    return this.steps.map((descriptor, idx) => {
      const status = evaluator.get(descriptor.stepId, idx);
      return {
        descriptor,
        index: idx,
        status: status.canonical,
        isComplete: status.canonical === 'complete',
        isError: status.canonical === 'error',
        isCaution: status.canonical === 'caution',
        isInProgress: status.canonical === 'in_progress',
        isNeutral: status.canonical === 'neutral',
        isCurrent: idx === this.currentStepIndex,
        isConditional: descriptor.isConditional,
        canNavigate: idx < this.currentStepIndex,
        isVisited: status.isVisited,
        errors: status.errors || [],
        warnings: status.warnings || [],
        remainingChoices: status.remainingChoices || [],
      };
    });
  }

  /**
   * The minimal plugin-facing context object step plugins read from
   * renderSummaryPanel({shell, stepData, context, currentStepId}). This is a
   * deliberately small subset of the full structural _prepareContext()
   * return value — renderSummaryPanel implementations in this codebase only
   * read context.shell/context.actor — not a second canonical progression
   * state; everything here is read straight off the live shell.
   * @private
   */
  _buildStepPluginContext() {
    return {
      shell: this,
      actor: this.actor,
      mode: this.mode,
      buildIntent: this.buildIntent,
      focusedItem: this.focusedItem,
    };
  }

  /**
   * Work-surface HTML for the given plugin/step/stepData, with the same
   * error-surface and blank-template fallback a structural render has always
   * had. Guaranteed to return a non-empty string.
   * @param {Object|null} currentPlugin
   * @param {Object|null} currentDescriptor
   * @param {Object} stepData
   * @param {HydrationDiagnosticsCollector|null} [diagnostics] - only the
   *   structural path (_prepareContext) passes one; a scoped update has
   *   nothing analogous to log against and skips it.
   * @returns {Promise<string>}
   * @private
   */
  async _renderWorkSurfaceHtml(currentPlugin, currentDescriptor, stepData, diagnostics = null) {
    let html = null;
    try {
      const spec = currentPlugin?.renderWorkSurface?.(stepData) ?? null;
      html = spec?.template
        ? await foundry.applications.handlebars.renderTemplate(spec.template, spec.data)
        : null;
    } catch (error) {
      console.error('[ProgressionShell] Work surface render failed, falling back to error surface:', error);
      html = await foundry.applications.handlebars.renderTemplate(
        'systems/foundryvtt-swse/templates/apps/progression-framework/steps/step-error-surface.hbs',
        {
          stepLabel: currentDescriptor?.label || currentDescriptor?.stepId || 'Current Step',
          errorMessage: error?.message || 'This step could not be rendered.',
          canContinue: currentPlugin?.getBlockingIssues?.()?.length === 0,
        }
      );
    }

    if (!html) {
      diagnostics?.detectBlankTemplate(currentDescriptor?.stepId ?? 'unknown', html);
      html = await foundry.applications.handlebars.renderTemplate(
        'systems/foundryvtt-swse/templates/apps/progression-framework/steps/step-error-surface.hbs',
        {
          stepLabel: currentDescriptor?.label || currentDescriptor?.stepId || 'Current Step',
          errorMessage: 'This step returned no content. You can go back and try again.',
          canContinue: currentPlugin?.getBlockingIssues?.()?.length === 0,
        }
      );
    }

    diagnostics?.detectSpeciesRowsMissingIds(currentDescriptor?.stepId, html);
    return html;
  }

  /**
   * Summary panel HTML: the active plugin's own renderSummaryPanel() when it
   * provides one, otherwise the SelectedRailContext snapshot fallback. May
   * legitimately return null (the template shows a placeholder icon then).
   * @param {Object|null} currentPlugin
   * @param {Object|null} currentDescriptor
   * @param {Object} stepData
   * @param {Object} pluginContext - from _buildStepPluginContext()
   * @returns {Promise<string|null>}
   * @private
   */
  async _renderSummaryPanelHtml(currentPlugin, currentDescriptor, stepData, pluginContext) {
    let summaryPanelHtml = null;
    let summaryPanelHandledByStep = false;
    try {
      const summaryPanelSpec = await currentPlugin?.renderSummaryPanel?.({
        shell: this,
        stepData,
        context: pluginContext,
        currentStepId: currentDescriptor?.stepId ?? null,
      });
      if (summaryPanelSpec?.template) {
        summaryPanelHtml = await foundry.applications.handlebars.renderTemplate(
          summaryPanelSpec.template,
          summaryPanelSpec.data || {}
        );
        summaryPanelHandledByStep = true;
      }
    } catch (error) {
      console.error('[ProgressionShell] Step summary rail render failed; falling back to selected rail:', error);
      summaryPanelHtml = null;
      summaryPanelHandledByStep = false;
    }

    if (!summaryPanelHandledByStep) {
      try {
        const selectedRailContext = await SelectedRailContext.buildSnapshot(this, currentDescriptor?.stepId ?? null);
        summaryPanelHtml = selectedRailContext && selectedRailContext.snapshotSections.length > 0
          ? await foundry.applications.handlebars.renderTemplate(
              'systems/foundryvtt-swse/templates/apps/progression-framework/summary-panel/selected-rail.hbs',
              selectedRailContext
            )
          : null;
      } catch (error) {
        console.error('[ProgressionShell] Summary rail render failed, falling back to blank rail:', error);
        summaryPanelHtml = null;
      }
    }

    return summaryPanelHtml;
  }

  /**
   * The full .prog-summary-panel__body content — summaryPanelHtml wrapped
   * in the SAME summary-panel-body.hbs partial the structural template
   * includes, so a scoped summary repaint produces byte-identical output to
   * a structural one, placeholder included. _prepareContext() does not call
   * this: its structural render already includes that partial directly from
   * progression-shell.hbs, so rendering it here too would be a second copy
   * of the same evaluation, not a shared one. Only the scoped updater below
   * needs to render the partial itself, since a DOM mount has no Handlebars
   * template evaluation of its own to do it automatically.
   * @param {Object|null} currentPlugin
   * @param {Object|null} currentDescriptor
   * @param {Object} stepData
   * @param {Object} pluginContext
   * @returns {Promise<string|null>} null only on genuine failure — a
   *   "nothing selected" state still returns the rendered placeholder HTML.
   * @private
   */
  async _renderSummaryPanelBodyHtml(currentPlugin, currentDescriptor, stepData, pluginContext) {
    const summaryPanelHtml = await this._renderSummaryPanelHtml(currentPlugin, currentDescriptor, stepData, pluginContext);
    try {
      return await foundry.applications.handlebars.renderTemplate(
        'systems/foundryvtt-swse/templates/apps/progression-framework/summary-panel/summary-panel-body.hbs',
        { summaryPanelHtml, currentDescriptor }
      );
    } catch (err) {
      console.error('[ProgressionShell] Failed to render summary-panel-body:', err);
      return null;
    }
  }

  /**
   * The utility-bar config for the given plugin. A one-line, pure,
   * synchronous read of plugin state — cheap enough that both
   * _prepareContext() and the scoped utility updater compute it directly
   * rather than threading a cached value through the job context.
   * @param {Object|null} currentPlugin
   * @returns {Object}
   * @private
   */
  _resolveUtilityBarConfig(currentPlugin) {
    return currentPlugin?.getUtilityBarConfig() ?? { mode: 'minimal' };
  }

  /**
   * Utility-bar HTML for an already-resolved config.
   * @param {Object|null} currentDescriptor
   * @param {Object} utilityBarConfig - from _resolveUtilityBarConfig()
   * @returns {Promise<string|null>}
   * @private
   */
  async _renderUtilityBarHtml(currentDescriptor, utilityBarConfig) {
    let html = null;
    try {
      html = await foundry.applications.handlebars.renderTemplate(
        'systems/foundryvtt-swse/templates/apps/progression-framework/utility-bar.hbs',
        {
          currentDescriptor,
          utilityBarConfig,
          utilityBarCollapsed: this.utilityBarCollapsed,
        }
      );
    } catch (err) {
      console.error('[ProgressionShell] Failed to render utility-bar:', err);
      html = null;
    }
    return html;
  }

  /**
   * Progress-rail HTML for the given (already-computed) stepProgress array.
   * @param {Array<Object>} stepProgress - from _computeStepProgress()
   * @param {Object|null} currentDescriptor
   * @returns {Promise<string|null>}
   * @private
   */
  async _renderProgressRailHtml(stepProgress, currentDescriptor) {
    try {
      return await foundry.applications.handlebars.renderTemplate(
        'systems/foundryvtt-swse/templates/apps/progression-framework/progress-rail.hbs',
        {
          stepProgress,
          currentDescriptor,
          currentStepIndex: this.currentStepIndex,
          totalSteps: this.steps.length,
          progressRailCollapsed: this.progressRailCollapsed,
        }
      );
    } catch (err) {
      console.error('[ProgressionShell] Failed to render progress-rail:', err);
      return null;
    }
  }

  /**
   * Footer HTML via the shared action-footer.hbs partial — the same template
   * the structural render includes inline, so a scoped footer repaint can
   * never drift from what a full render would have produced.
   * @param {Object} footerData
   * @param {string|null} footerStatus
   * @param {Object} footerStatusState
   * @returns {Promise<string|null>}
   * @private
   */
  async _renderFooterHtml(footerData, footerStatus, footerStatusState) {
    try {
      return await foundry.applications.handlebars.renderTemplate(
        'systems/foundryvtt-swse/templates/apps/progression-framework/action-footer.hbs',
        {
          footer: footerData,
          footerStatus,
          footerStatusState,
          fontMode: this._getFooterFontMode(),
        }
      );
    } catch (err) {
      console.error('[ProgressionShell] Failed to render action-footer:', err);
      return null;
    }
  }

  /**
   * Notify the current plugin's onDataReady() hook, gated on the
   * activation/data-revision token so it runs once per step activation or
   * explicit invalidateStepData() call, never once per paint. Shared by the
   * structural _onRender() path and the scoped work-surface updater — a
   * partial repaint from search/filter/sort must not re-trigger hydration.
   * @param {Object|null} descriptor
   * @param {Object|null} plugin
   * @private
   */
  async _maybeRunOnDataReady(descriptor, plugin) {
    if (!descriptor || typeof plugin?.onDataReady !== 'function') return;
    // Inside the holopad the hosting sheet can replace the whole surface. Listeners bound to the previous root are gone with it, so a new
    // root hydrates once even though the step's data has not changed.
    const root = this.getRootElement?.() ?? null;
    if (root !== this._dataReadyRoot) {
      this._dataReadyRoot = root;
      this._dataReadyToken.clear();
    }
    if (!this._shouldRunDataReady(descriptor.stepId)) return;
    try {
      this._dataReadyToken.set(descriptor.stepId, this._stepDataRevision);
      this._onDataReadyCalls += 1;
      await Promise.resolve(plugin.onDataReady(this));
    } catch (err) {
      this._dataReadyToken.delete(descriptor.stepId);
      swseLogger.error('ProgressionShell: plugin.onDataReady failed', { err });
    }
  }

  /**
   * Job-scoped cache shared by every region updater within ONE scheduler
   * execution (_executeScheduledRender). currentDescriptor/currentPlugin
   * resolve once; getStepData() memoizes plugin.getStepData() so a mixed
   * job needing it for both 'work-surface' and 'summary' calls the plugin
   * once, not twice. This cache is scoped to a single job — it is not a
   * persistent/revision-keyed cache across renders (that belongs to a later
   * phase).
   * @returns {Object}
   * @private
   */
  _createRegionRenderJob() {
    const descriptor = this.steps?.[this.currentStepIndex] ?? null;
    const plugin = descriptor ? this.stepPlugins.get(descriptor.stepId) : null;
    const pluginContext = this._buildStepPluginContext();
    // PHASE 3: lazy, job-scoped canonical-status evaluator. Creating it is
    // cheap (an empty Map) — no step is actually evaluated until something
    // in this job calls .get()/.getAll(), and the cache never outlives this
    // job object.
    const statusEvaluator = this._createStepStatusEvaluator();
    let stepDataPromise = null;
    return {
      descriptor,
      plugin,
      pluginContext,
      statusEvaluator,
      getStepData: () => {
        if (!stepDataPromise) {
          stepDataPromise = (async () => {
            if (!plugin?.getStepData) return {};
            try {
              return await Promise.resolve(plugin.getStepData(pluginContext));
            } catch (err) {
              swseLogger.error('ProgressionShell: plugin.getStepData failed', { err, stepId: descriptor?.stepId });
              return {};
            }
          })();
        }
        return stepDataPromise;
      },
    };
  }

  /**
   * Replace only the plugin-generated work-surface body, leaving the
   * step-context banner and the nested utility-bar region (both siblings of
   * [data-prog-region-body="work-surface"], not descendants of it) intact.
   * @private
   */
  async _updateWorkSurfaceRegion(root, job) {
    const region = root.querySelector('[data-region="work-surface"]');
    if (!(region instanceof HTMLElement)) return false;
    const body = region.querySelector(':scope > [data-prog-region-body="work-surface"]');
    // No wrapper found means this is the intro-mode work-surface variant
    // (.prog-intro-stage), which has no nested utility-bar/banner structure
    // and is never targeted by a scoped request in practice (IntroStep always
    // requests structural). Fail safe rather than guess at a mount point.
    if (!(body instanceof HTMLElement)) return false;

    let html = null;
    try {
      const stepData = await job.getStepData();
      html = await this._renderWorkSurfaceHtml(job.plugin, job.descriptor, stepData);
    } catch (err) {
      swseLogger.warn('[ProgressionShell] scoped work-surface update failed; deferring to full render', err);
      return false;
    }
    if (!html) return false;

    const snapshots = this._captureProgressionScrollSnapshots(body);
    body.innerHTML = html;

    await this._maybeRunOnDataReady(job.descriptor, job.plugin);
    if (typeof job.plugin?.afterRender === 'function') {
      try {
        await Promise.resolve(job.plugin.afterRender(this, region));
      } catch (err) {
        swseLogger.error('ProgressionShell: plugin.afterRender failed', { err });
      }
    }

    this._restoreProgressionScrollSnapshots(snapshots, body);
    this._markFocusedRow(root);
    return true;
  }

  /**
   * Replace only the summary panel's body, leaving the collapse control
   * (outside .prog-summary-panel__body) untouched.
   * @private
   */
  async _updateSummaryRegion(root, job) {
    const host = root.querySelector('.prog-summary-panel__body');
    if (!(host instanceof HTMLElement)) return false;

    let html = null;
    try {
      const stepData = await job.getStepData();
      // Renders the SAME summary-panel-body.hbs partial the structural
      // template includes, so "nothing selected yet" mounts the canonical
      // placeholder here too, instead of an empty body a structural render
      // would never have produced.
      html = await this._renderSummaryPanelBodyHtml(job.plugin, job.descriptor, stepData, job.pluginContext);
    } catch (err) {
      swseLogger.warn('[ProgressionShell] scoped summary update failed; deferring to full render', err);
      return false;
    }
    // A genuine render failure (template engine down) is reported as null
    // by _renderSummaryPanelBodyHtml — that must fall back to structural,
    // not silently mount an empty body.
    if (!html) return false;

    const snapshots = this._captureProgressionScrollSnapshots(host);
    host.innerHTML = html;
    this._restoreProgressionScrollSnapshots(snapshots, host);
    return true;
  }

  /**
   * Replace the utility-bar region and rehydrate UtilityBar's own listeners
   * and restored state (search/filter/sort/focus) — UtilityBar.afterRender()
   * is self-contained and does not depend on the shell's delegated root
   * handlers, so it must run again after every swap of this region.
   * @private
   */
  async _updateUtilityRegion(root, job) {
    const host = root.querySelector('[data-region="utility-bar"]');
    if (!(host instanceof HTMLElement)) return false;

    let html = null;
    const utilityBarConfig = this._resolveUtilityBarConfig(job.plugin);
    try {
      html = await this._renderUtilityBarHtml(job.descriptor, utilityBarConfig);
    } catch (err) {
      swseLogger.warn('[ProgressionShell] scoped utility-bar update failed; deferring to full render', err);
      return false;
    }
    if (!html) return false;

    this.utilityBar?.setConfig?.(utilityBarConfig);
    host.innerHTML = html;
    host.dataset.mode = utilityBarConfig?.mode ?? '';
    this.utilityBar?.afterRender?.(host);
    return true;
  }

  /**
   * Replace the progress-rail region and rehydrate ProgressRail's own step
   * click handlers / active-step scroll behavior.
   * @param {HTMLElement} root
   * @param {Object|null} [job] - PHASE 3: when this region update is part of
   *   a mixed job (_createRegionRenderJob()), reuse its statusEvaluator so a
   *   step already evaluated elsewhere in the same job is not evaluated
   *   again here. A standalone/job-less call (existing test callers) still
   *   works — _computeStepProgress() falls back to its own evaluator.
   * @private
   */
  async _updateProgressRegion(root, job = null) {
    const host = root.querySelector('[data-region="progress-rail"]');
    if (!(host instanceof HTMLElement)) return false;

    let html = null;
    try {
      const stepProgress = this._computeStepProgress(job?.statusEvaluator);
      const currentDescriptor = this.steps[this.currentStepIndex] ?? null;
      html = await this._renderProgressRailHtml(stepProgress, currentDescriptor);
    } catch (err) {
      swseLogger.warn('[ProgressionShell] scoped progress-rail update failed; deferring to full render', err);
      return false;
    }
    if (!html) return false;

    host.innerHTML = html;
    this.progressRail?.afterRender?.(host);
    return true;
  }

  /**
   * Replace the action-footer region. No component lifecycle to rehydrate —
   * every control is a delegated [data-action] handled from the shell root.
   * @private
   */
  async _updateFooterRegion(root, job) {
    const host = root.querySelector('[data-region="action-footer"]');
    if (!(host instanceof HTMLElement)) return false;

    let html = null;
    try {
      const isLastStep = this.currentStepIndex === this.steps.length - 1;
      const footerData = this._buildFooterData(job.plugin, isLastStep);
      const footerStatus = this._buildFooterStatus(footerData);
      const footerStatusState = this._buildFooterStatusState(footerData);
      html = await this._renderFooterHtml(footerData, footerStatus, footerStatusState);
    } catch (err) {
      swseLogger.warn('[ProgressionShell] scoped footer update failed; deferring to full render', err);
      return false;
    }
    if (!html) return false;

    host.innerHTML = html;
    return true;
  }

  /**
   * Register persistence hook to auto-save session after each commit.
   * Phase 1: Session persistence and recovery.
   *
   * PHASE 4: write-behind. ProgressionSession fires this hook synchronously
   * and does not await it (_triggerPersistenceHooks()), so this must not
   * itself await an actor flag write — queueSessionSave() compiles a
   * snapshot immediately and schedules the actual write on a short debounce,
   * collapsing a rapid commit burst into one write instead of one per
   * commit. Step navigation (_persistSessionSnapshot()) and durability
   * boundaries (finalization, close) still go through the durable,
   * immediately-drained saveSession()/flushSession() — both share the same
   * per-actor+mode serialization queue in SessionStorage, so a queued
   * autosave and an explicit durable save can never race each other.
   * @private
   */
  _registerPersistenceHook() {
    this.progressionSession.onPersist((session, stepId, selectionKey) => {
      if (this.actor && this.persistenceEnabled) {
        SessionStorage.queueSessionSave(this.actor, session, this.mode);
      }
    });
  }

  /**
   * Attempt to recover a saved session.
   * Phase 1: Session persistence and recovery.
   *
   * If a saved session exists, offer user the option to restore it.
   * If they accept: restore selections, repair current step, navigate to last position
   * If they decline or error: proceed with fresh session
   *
   * CRITICAL: Never trust stored indices. After restoring, we still need to:
   * - Recompute active steps (done in _initializeSteps)
   * - Repair current step (done after steps are built)
   *
   * @returns {Promise<void>}
   * @private
   */
  async _attemptSessionRecovery() {
    if (!this.actor || !this.persistenceEnabled) {
      return; // No recovery for modes without draft persistence or a missing actor
    }

    try {
      const sessionData = SessionStorage.loadSession(this.actor, this.mode);
      const checkpoint = this.checkpointEnabled ? (this.getLastCheckpoint?.() || null) : null;

      if (!sessionData && !checkpoint) {
        swseLogger.debug('[ProgressionShell] No saved session to recover');
        return;
      }

      if (sessionData) {
        const summary = SessionStorage.getSessionSummary(sessionData);
        const shouldRecover = await this._promptSessionRecovery(summary);
        if (shouldRecover) {
          const restored = SessionStorage.restoreIntoSession(this.progressionSession, sessionData);
          if (restored) {
            // Merge any newer/older checkpoint data only into missing slots. This
            // protects the player when one persistence lane was interrupted by a
            // bad step commit while the other still has valid selections.
            this._mergeCheckpointIntoRecoveredSession(checkpoint);
            this._syncLegacyCommittedSelectionsFromSession();
            this._targetStepId = sessionData.currentStepId || sessionData.lastStepId || null;
            swseLogger.log('[ProgressionShell] Session recovered successfully', {
              selections: summary.selectionCount,
              visitedSteps: summary.visitedStepCount,
              lastStep: summary.lastStepId,
            });
            return;
          }
          swseLogger.error('[ProgressionShell] Failed to restore session');
        } else {
          swseLogger.debug('[ProgressionShell] User chose Start Fresh - clearing old session');
          // Clear old session so we start completely fresh
          try {
            await SessionStorage.clearSession(this.actor, this.mode);
          } catch (err) {
            swseLogger.warn('[ProgressionShell] Failed to clear old session:', err);
          }
          // Don't set _targetStepId - let the progression start from the beginning
          return;
        }
      }

      if (checkpoint) {
        const summary = ChargenPersistence.getCheckpointSummary(checkpoint);
        const shouldRecoverCheckpoint = await this._promptSessionRecovery(summary);
        if (!shouldRecoverCheckpoint) {
          swseLogger.debug('[ProgressionShell] User chose Start Fresh - clearing checkpoint');
          // Clear checkpoint so we start completely fresh
          try {
            this.clearCheckpoint?.();
          } catch (err) {
            swseLogger.warn('[ProgressionShell] Failed to clear checkpoint:', err);
          }
          return;
        }

        const restored = this.restoreFromCheckpoint(checkpoint);
        if (restored) {
          this._syncLegacyCommittedSelectionsFromSession();
          this._targetStepId = checkpoint.currentStepId || checkpoint.lastStepId || null;
          swseLogger.log('[ProgressionShell] Checkpoint recovered successfully', {
            lastStep: checkpoint.lastStepId,
          });
        }
      }
    } catch (err) {
      swseLogger.error('[ProgressionShell] Error attempting session recovery:', err);
      // Continue with fresh session on error
    }
  }

  /**
   * Prompt user for session recovery consent.
   * Phase 1: Session persistence and recovery.
   *
   * @param {Object} summary - Session summary from SessionStorage.getSessionSummary
   * @returns {Promise<boolean>} true if user wants to recover
   * @private
   */
  async _promptSessionRecovery(summary) {
    // Use custom SWSE recovery dialog (single-instance guard prevents duplicates)
    return RecoverySessionDialog.prompt(summary);
  }


  _syncLegacyCommittedSelectionsFromSession() {
    if (!this.committedSelections) this.committedSelections = new Map();
    this.committedSelections.clear();

    const draftSelections = this.progressionSession?.draftSelections || {};
    for (const [key, value] of Object.entries(draftSelections)) {
      if (value !== null && value !== undefined) {
        this.committedSelections.set(key, value);
      }
    }
  }


  _selectionKeyForStep(stepId) {
    const descriptor = this.steps?.find?.(entry => entry?.stepId === stepId) || null;
    const canonicalStepId = descriptor?.canonicalStepId || descriptor?.baseStepId || stepId;
    const aliases = {
      species: 'species',
      attributes: 'attributes',
      attribute: 'attributes',
      class: 'class',
      background: 'background',
      skills: 'skills',
      languages: 'languages',
      language: 'languages',
      survey: 'survey',
      'l1-survey': 'mentorSurvey',
      'base-class-survey': 'mentorSurvey',
      'prestige-survey': 'mentorSurvey',
      droid: 'droid',
      'droid-model': 'droid',
      'droid-degree': 'droid',
      'droid-builder': 'droid',
      'final-droid-configuration': 'droid',
      'general-feat': 'feats',
      'heroic-feat': 'feats',
      'class-feat': 'feats',
      'nonheroic-starting-feats': 'feats',
      'general-talent': 'talents',
      'heroic-talent': 'talents',
      'class-talent': 'talents',
      'force-powers': 'forcePowers',
      'force-regimens': 'forceRegimens',
      'force-power': 'forcePowers',
      'force-regimen': 'forceRegimens',
      'force-secrets': 'forceSecrets',
      'force-secret': 'forceSecrets',
      'force-techniques': 'forceTechniques',
      'force-technique': 'forceTechniques',
      'medical-secrets': 'medicalSecrets',
      'medical-secret': 'medicalSecrets',
      'starship-maneuver': 'starshipManeuvers',
      'starship-maneuvers': 'starshipManeuvers',
    };
    return aliases[canonicalStepId] || aliases[stepId] || canonicalStepId || stepId || null;
  }

  _isEmptySelectionValue(value) {
    if (value === null || value === undefined) return true;
    if (Array.isArray(value)) return value.length === 0;
    if (value instanceof Map || value instanceof Set) return value.size === 0;
    if (typeof value === 'object') return Object.keys(value).length === 0;
    if (typeof value === 'string') return value.trim().length === 0;
    return false;
  }

  _hasCommittedSelectionForStep(stepId, plugin = null) {
    if (!stepId) return false;
    if (this.committedSelections?.has?.(stepId)) return !this._isEmptySelectionValue(this.committedSelections.get(stepId));

    const selectionKey = this._selectionKeyForStep(stepId);
    if (selectionKey) {
      const draftValue = this.progressionSession?.draftSelections?.[selectionKey];
      if (!this._isEmptySelectionValue(draftValue)) return true;
      if (this.committedSelections?.has?.(selectionKey)) {
        return !this._isEmptySelectionValue(this.committedSelections.get(selectionKey));
      }
    }

    try {
      const selection = plugin?.getSelection?.(this);
      if (selection?.isComplete === true) return true;
      if (Array.isArray(selection?.selected) && selection.selected.length > 0) return true;
      if (Number(selection?.count || 0) > 0) return true;
    } catch (_err) {
      // Non-fatal; status should never break navigation.
    }

    return false;
  }

  _markStepCompleted(stepId) {
    if (!stepId || !this.progressionSession?.completedStepIds) return false;

    const stepIndex = this.steps.findIndex(descriptor => descriptor.stepId === stepId);
    const status = stepIndex >= 0 ? this._evaluateStepStatus(stepId, stepIndex) : null;
    const canMarkComplete = status?.canonical === 'complete';

    if (!canMarkComplete) {
      const existingIndex = this.progressionSession.completedStepIds.indexOf(stepId);
      if (existingIndex >= 0) {
        this.progressionSession.completedStepIds.splice(existingIndex, 1);
        this.progressionSession.lastModifiedAt = Date.now();
      }
      return false;
    }

    if (!this.progressionSession.completedStepIds.includes(stepId)) {
      this.progressionSession.completedStepIds.push(stepId);
      this.progressionSession.lastModifiedAt = Date.now();
      return true;
    }
    return false;
  }

  _remainingChoiceCount(remainingChoices = []) {
    if (!Array.isArray(remainingChoices) || remainingChoices.length === 0) return 0;

    return remainingChoices.reduce((total, choice) => {
      if (!choice || typeof choice !== 'object') return total;
      const rawCount = choice.count ?? choice.remaining ?? choice.remainingCount ?? choice.needed ?? 0;
      const count = Number(rawCount);
      return total + (Number.isFinite(count) && count > 0 ? count : 0);
    }, 0);
  }

  /**
   * @param {{get(stepId: string, stepIndex: number): Object}} [evaluator] -
   *   PHASE 3: a caller that has already created a render/job-scoped
   *   evaluator (e.g. _computeStepProgress()) passes it through so a step
   *   already evaluated for THIS pass is not evaluated a second time just
   *   for normalization. Defaults to a fresh (unshared) evaluator so this
   *   remains safe to call on its own.
   */
  _normalizeCompletedStepIds(evaluator = this._createStepStatusEvaluator()) {
    if (!Array.isArray(this.progressionSession?.completedStepIds)) return false;
    let changed = false;

    this.progressionSession.completedStepIds = this.progressionSession.completedStepIds.filter(stepId => {
      const stepIndex = this.steps.findIndex(descriptor => descriptor.stepId === stepId);
      const status = stepIndex >= 0 ? evaluator.get(stepId, stepIndex) : null;
      const keep = status?.canonical === 'complete';
      if (!keep) changed = true;
      return keep;
    });

    if (changed) this.progressionSession.lastModifiedAt = Date.now();
    return changed;
  }

  _mergeCheckpointIntoRecoveredSession(checkpoint) {
    if (!checkpoint || !this.progressionSession?.draftSelections) return false;

    const draft = this.progressionSession.draftSelections;
    const sources = [
      checkpoint.draftSelections,
      checkpoint.buildIntent,
      checkpoint.committedSelections,
    ].filter(source => source && typeof source === 'object');

    if (!sources.length) return false;

    const aliases = {
      attribute: 'attributes',
      attributes: 'attributes',
      'l1-survey': 'mentorSurvey',
      'base-class-survey': 'mentorSurvey',
      'general-feat': 'feats',
      'class-feat': 'feats',
      'heroic-feat': 'feats',
      'general-talent': 'talents',
      'class-talent': 'talents',
      'heroic-talent': 'talents',
      'force-powers': 'forcePowers',
      'force-regimens': 'forceRegimens',
      'force-techniques': 'forceTechniques',
      'force-secrets': 'forceSecrets',
      'medical-secrets': 'medicalSecrets',
      'starship-maneuver': 'starshipManeuvers',
      'starship-maneuvers': 'starshipManeuvers',
      'prestige-survey': 'mentorSurvey',
    };

    const isEmpty = (value) => {
      if (value === null || value === undefined) return true;
      if (Array.isArray(value)) return value.length === 0;
      if (typeof value === 'object') return Object.keys(value).length === 0;
      return false;
    };

    let merged = 0;
    for (const source of sources) {
      for (const [rawKey, rawValue] of Object.entries(source)) {
        const key = aliases[rawKey] || rawKey;
        if (!Object.prototype.hasOwnProperty.call(draft, key)) continue;
        if (isEmpty(rawValue) || !isEmpty(draft[key])) continue;

        try {
          const value = typeof this.progressionSession._coerceSelectionToSchema === 'function'
            ? this.progressionSession._coerceSelectionToSchema(key, rawValue, { stepId: 'checkpoint-merge' })
            : rawValue;
          if (typeof this.progressionSession._validateSelection === 'function') {
            this.progressionSession._validateSelection(key, value);
          }
          draft[key] = value;
          merged += 1;
        } catch (err) {
          swseLogger.warn('[ProgressionShell] Ignored invalid recovered checkpoint selection', {
            key,
            rawKey,
            message: err?.message || String(err),
          });
        }
      }
    }

    if (merged > 0) {
      this.progressionSession.lastModifiedAt = Date.now();
      swseLogger.warn('[ProgressionShell] Merged missing recovered selections from checkpoint', { merged });
    }
    return merged > 0;
  }

  async _persistSessionSnapshot(currentStepId = null) {
    if (!this.actor || !this.persistenceEnabled || !this.progressionSession) return false;
    try {
      this.progressionSession.currentStepId = currentStepId || this.getCurrentStepId?.() || this.progressionSession.currentStepId || null;
      return await SessionStorage.saveSession(this.actor, this.progressionSession, this.mode);
    } catch (err) {
      swseLogger.warn('[ProgressionShell] Failed to persist session snapshot:', err);
      return false;
    }
  }

  /**
   * Get the progression subtype for this session.
   * Subclasses (chargen-shell, levelup-shell, droid-builder, etc.) can override.
   *
   * @param {string} mode - chargen, levelup, template
   * @param {Object} options - Constructor options
   * @returns {'actor' | 'npc' | 'droid' | 'follower' | 'nonheroic'}
   * @private
   */
  _getProgressionSubtype(mode, options) {
    // Default implementation: can be overridden by subclasses
    if (options.subtype) return options.subtype;
    return 'actor';
  }

  /**
   * Get progression shell theme key (Phase 1 hook for future actor-sheet theme inheritance)
   * @returns {string} Theme key (e.g., 'vapor', 'droid', 'holo', etc.)
   */
  /**
   * Get progression shell theme (Phase 3: actor flags override global settings)
   * Falls back to global client setting if actor flag not set
   * @returns {string} Theme key ('holo' | 'high-contrast' | 'starship' | 'sand-people' | 'jedi' | 'high-republic')
   */
  _getProgressionThemeKey() {
    return ThemeResolutionService.resolveThemeKey(null, { actor: this.actor });
  }

  /**
   * Get progression shell motion style (Phase 3: actor flags override global settings)
   * Falls back to global client setting if actor flag not set
   * @returns {string} Motion style key ('standard' | 'reduced' | 'none')
   */
  _getProgressionMotionStyle() {
    return ThemeResolutionService.resolveMotionStyle(null, { actor: this.actor });
  }

  // ═══ PHASE 4: SHELL-OWNED PRESENTATION HELPERS ═══

  /**
   * Build session label (mode + actor name) for HUD/status readout
   * @returns {string} e.g. "CHARGEN-Theron Shan"
   */
  _buildSessionLabel() {
    if (!this.actor) return 'SESSION';
    const mode = String(this.mode || 'chargen').toUpperCase();
    const name = this.actor.name || 'UNNAMED';
    return `${mode}-${name}`;
  }

  /**
   * Build step meta object for canvas/HUD readout
   * @returns {Object} { ordinal: 1, total: 8, label: "STAGE 01/08" }
   */
  _buildStepMeta() {
    const ordinal = this.currentStepIndex + 1;
    const total = this.steps.length;
    const label = `STAGE ${String(ordinal).padStart(2, '0')}/${String(total).padStart(2, '0')}`;
    return { ordinal, total, label };
  }

  /**
   * Build HUD tag objects (mode, actor name, step meta)
   * @returns {Object} { modeTag, actorTag, stageTag }
   */
  _buildHudTags() {
    const mode = (this.mode || 'chargen').toUpperCase();
    const actor = this.actor?.name || 'UNNAMED';
    const stepMeta = this._buildStepMeta();
    return {
      modeTag: mode,
      actorTag: actor,
      stageTag: stepMeta.label,
    };
  }

  /**
   * Build ability snapshot from canonical system.attributes (persistent V2
   * authority per docs/systems/ABILITY_SCHEMA_AUTHORITY.md), falling back to
   * the legacy system.abilities mirror only when system.attributes is
   * entirely absent.
   * @returns {Object|null} { str, dex, con, int, wis, cha } with base values, or null
   */
  _buildAbilitySnapshot() {
    const attrs = this.actor?.system?.attributes;
    const source = (attrs && typeof attrs === 'object') ? attrs : this.actor?.system?.abilities;
    if (!source) return null;
    return {
      str: source.str?.base ?? 10,
      dex: source.dex?.base ?? 10,
      con: source.con?.base ?? 10,
      int: source.int?.base ?? 10,
      wis: source.wis?.base ?? 10,
      cha: source.cha?.base ?? 10,
    };
  }

  /**
   * Build selected chips array from committedSelections Map
   * Safe read-only display of already-committed choices
   * @returns {Array} [ { stepId, name, label } ]
   */
  _buildSelectedChips() {
    if (!this.committedSelections || this.committedSelections.size === 0) return [];
    const chips = [];
    for (const [stepId, selection] of this.committedSelections.entries()) {
      if (selection) {
        chips.push({
          stepId,
          name: selection.name || selection.label || 'Selected',
          label: selection.label || selection.name || 'Selected',
        });
      }
    }
    return chips;
  }

  /**
   * Build footer status label from footer data
   * @param {Object} footerData - Footer data from _buildFooterData()
   * @returns {string} e.g. "READY" or "2 picks remaining"
   */
  _buildFooterStatus(footerData) {
    if (this._autoAdvanceNotice?.text) return this._autoAdvanceNotice.text;
    if (!footerData) return 'Ready';
    if (footerData.status?.text) return footerData.status.text;
    if (footerData.blockingIssues?.length > 0) return 'Blocked';
    if (footerData.center?.[0]?.label) return footerData.center[0].label;
    return 'Ready';
  }

  _buildFooterStatusState(footerData) {
    if (this._autoAdvanceNotice?.text) {
      return {
        isComplete: true,
        remaining: 0,
        total: Number(footerData?.status?.total || 0),
        label: footerData?.status?.label || null,
      };
    }
    return {
      isComplete: !!footerData?.status?.isComplete,
      remaining: Number(footerData?.status?.remaining || 0),
      total: Number(footerData?.status?.total || 0),
      label: footerData?.status?.label || null,
    };
  }

  // ═══ AUDIT INSTRUMENTATION + RENDER GUARD ═══
  async render(...args) {
    // Render loop prevention: never recurse into a render that is already running.
    //
    // Returning here is not enough on its own. A legitimate update arriving
    // mid-render (a suggestion resolving, a reconciler pass, a plugin's async
    // hydration) was simply dropped, so the change never appeared. The request is
    // now deferred instead: one follow-up is queued after the active render
    // finishes, and further requests during the same render coalesce into it.
    if (this._isRendering) {
      SWSEPerf.mark('ProgressionShell.render blocked while rendering', {
        actorId: this.actor?.id,
        actorName: this.actor?.name,
        mode: this.mode,
        stepId: this.currentStep?.id ?? this.steps?.[this.currentStepIndex]?.id ?? null
      });
      if (SWSEPerf.enabled()) {
        console.warn("[ProgressionShell] ⚠️ Render called while already rendering — deferred to one follow-up");
      }
      this._queueFollowUpRender('render-during-render');
      return this;
    }

    const buildNodePath = (root, el) => {
      if (!root || !el || root === el) return [];
      const path = [];
      let node = el;
      while (node && node !== root) {
        const parent = node.parentElement;
        if (!parent) return null;
        path.unshift(Array.prototype.indexOf.call(parent.children, node));
        node = parent;
      }
      return node === root ? path : null;
    };

    const resolveNodePath = (root, path) => {
      let node = root;
      for (const index of path || []) {
        node = node?.children?.[index] ?? null;
        if (!node) return null;
      }
      return node;
    };

    const scrollKeyFor = (root, el) => {
      if (!(el instanceof HTMLElement)) return null;
      const region = el.dataset?.region;
      if (region) return `region:${region}`;
      const itemList = el.closest?.('[data-prog-scroll-key]');
      if (itemList === el && itemList?.dataset?.progScrollKey) return `scroll-key:${itemList.dataset.progScrollKey}`;
      const stableRegion = el.closest?.('[data-region]');
      const className = Array.from(el.classList || [])
        .filter(name => /^(prog|swse|talent|language)-/.test(name))
        .slice(0, 3)
        .join('.');
      if (stableRegion?.dataset?.region && className) return `region:${stableRegion.dataset.region}:class:${className}`;
      if (className) return `class:${className}`;
      return null;
    };

    const captureScrollPositions = (root) => {
      if (!(root instanceof HTMLElement)) return [];
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const scrollCandidateSelector = [
        '[data-prog-scroll-key]',
        '[data-region]',
        '[data-shell-region]',
        '[class*="scroll"]',
        '[class*="rail"]',
        '[class*="list"]',
        '[class*="body"]',
        '[class*="surface"]',
        '[class*="content"]'
      ].join(',');
      const candidateNodes = [root, ...root.querySelectorAll(scrollCandidateSelector)];
      let nodes = Array.from(new Set(candidateNodes));
      if (!nodes.some(el => el instanceof HTMLElement && (el.scrollTop > 0 || el.scrollLeft > 0))) {
        // Fallback preserves older path-based scroll restoration for unusual custom
        // subregions. In normal progression layouts the candidate selector avoids
        // scanning every descendant on every render.
        nodes = [root, ...root.querySelectorAll('*')];
      }
      const snapshots = nodes
        .filter(el => el instanceof HTMLElement)
        .filter(el => el.scrollTop > 0 || el.scrollLeft > 0)
        .map(el => ({
          key: scrollKeyFor(root, el),
          path: buildNodePath(root, el),
          top: el.scrollTop,
          left: el.scrollLeft
        }))
        .filter(snap => snap.key || Array.isArray(snap.path));

      if (active && root.contains(active)) {
        snapshots.push({
          key: 'active-element',
          path: buildNodePath(root, active),
          top: active.scrollTop || 0,
          left: active.scrollLeft || 0,
          selectionStart: typeof active.selectionStart === 'number' ? active.selectionStart : null,
          selectionEnd: typeof active.selectionEnd === 'number' ? active.selectionEnd : null,
          activeSelector: active.dataset?.action ? `[data-action="${active.dataset.action}"]` : null,
        });
      }

      return snapshots;
    };

    const restoreScrollPositions = (root, snapshots) => {
      if (!(root instanceof HTMLElement) || !Array.isArray(snapshots) || !snapshots.length) return;
      for (const snap of snapshots) {
        let el = null;
        if (snap.key?.startsWith?.('region:')) {
          const region = snap.key.split(':')[1];
          const regionEl = root.querySelector(`[data-region="${region}"]`);
          if (snap.key === `region:${region}`) el = regionEl;
          else if (regionEl && snap.key.includes(':class:')) {
            const classes = snap.key.split(':class:')[1]?.split('.')?.filter(Boolean) || [];
            if (classes.length) el = regionEl.querySelector(classes.map(cls => `.${CSS.escape(cls)}`).join(''));
          }
        } else if (snap.key?.startsWith?.('class:')) {
          const classes = snap.key.slice('class:'.length).split('.').filter(Boolean);
          if (classes.length) el = root.querySelector(classes.map(cls => `.${CSS.escape(cls)}`).join(''));
        } else if (snap.key?.startsWith?.('scroll-key:')) {
          el = root.querySelector(`[data-prog-scroll-key="${CSS.escape(snap.key.slice('scroll-key:'.length))}"]`);
        }

        if (!(el instanceof HTMLElement)) {
          el = resolveNodePath(root, snap.path);
        }
        if (!(el instanceof HTMLElement)) continue;
        el.scrollTop = snap.top;
        el.scrollLeft = snap.left;
      }
    };

    const renderRoot = this.getRootElement?.() ?? this.element;
    // A scheduled render arrives with the snapshot taken for its own accepted
    // job; capturing again here would read the DOM a frame later than the
    // decision that owns it. Direct render() calls still capture for themselves.
    const jobSnapshots = Array.isArray(args[0]?.scrollSnapshots) ? args[0].scrollSnapshots : null;
    const scrollSnapshots = [
      // Gesture-time captures, taken by the interaction that is about to change
      // the DOM. Owned by that interaction and consumed by the next render.
      ...(Array.isArray(this._pendingScrollSnapshots) ? this._pendingScrollSnapshots : []),
      ...(jobSnapshots ?? this._captureProgressionScrollSnapshots(renderRoot)),
    ];
    this._pendingScrollSnapshots = null;

    this._isRendering = true;
    this._renderCount++;
    const renderTimer = SWSEPerf.start('ProgressionShell.render', {
      actorId: this.actor?.id,
      actorName: this.actor?.name,
      mode: this.mode,
      renderCount: this._renderCount,
      stepId: this.currentStep?.id ?? this.steps?.[this.currentStepIndex]?.id ?? null,
      snapshots: scrollSnapshots.length
    });

    if (SWSEPerf.enabled()) console.log(`[ProgressionShell] RENDER START (#${this._renderCount}) position:`, this.position);
    // try/finally is load-bearing: without it a throw anywhere below left
    // _isRendering true forever and the shell could never repaint again.
    try {
      // scrollSnapshots is a shell-internal job field, not an ApplicationV2
      // render option; it never reaches the framework.
      const forwarded = jobSnapshots
        ? [{ ...args[0], scrollSnapshots: undefined }, ...args.slice(1)]
        : args;
      const result = await super.render(...forwarded);
      const restoreAfterRender = () => this._restoreProgressionScrollSnapshots(scrollSnapshots, this.getRootElement?.() ?? this.element);
      restoreAfterRender();
      await new Promise(resolve => requestAnimationFrame(resolve));
      restoreAfterRender();
      if (SWSEPerf.enabled()) console.log(`[ProgressionShell] RENDER COMPLETE (#${this._renderCount}) position:`, this.position);
      return result;
    } finally {
      try {
        renderTimer.end({ snapshots: scrollSnapshots.length });
      } catch (_err) {
        // Instrumentation must never mask the original failure.
      }
      this._isRendering = false;
      // Anything that asked to repaint while this render was running gets
      // exactly one follow-up, issued now that the guard is clear. A failed
      // render still flushes it, so a transient error does not strand the
      // update that arrived during it.
      this._flushFollowUpRender();
    }
  }

  setPosition(position) {
    // console.log("[ProgressionShell] setPosition CALLED with:", position);
    // console.log("[ProgressionShell] current position before:", this.position);
    const result = super.setPosition(position);
    // console.log("[ProgressionShell] position after setPosition:", this.position);
    return result;
  }

  /**
   * Initialize the first step by calling onStepEnter on the current step plugin.
   * This is critical for post-splash Species entry and any targeted step.
   * @private
   */
  async _initializeFirstStep() {
    const descriptor = this.steps[this.currentStepIndex];
    if (!descriptor) {
      swseLogger.warn('[ProgressionShell] No descriptor at currentStepIndex during first step init');
      return;
    }

    const entered = await this._activateStep(this.currentStepIndex, {
      source: 'initialization',
      showNotification: true,
      notificationMessage: `Failed to initialize step: ${descriptor.stepId}. Try reloading the application.`,
    });

    if (entered) {
      swseLogger.log(`[ProgressionShell] Initialized first step: ${descriptor.stepId}`);
    }
  }

  async _activateStep(stepIndex, options = {}) {
    // Moving to a different step clears the utility-bar search (formerly installed at runtime by progression-choice-language-hotfix.js).
    const currentStepId = this.steps?.[this.currentStepIndex]?.stepId ?? null;
    const targetStepId = this.steps?.[stepIndex]?.stepId ?? null;
    if (targetStepId && targetStepId !== currentStepId) {
      const utilityBar = this.utilityBar;
      if (utilityBar) {
        utilityBar._searchQuery = '';
        utilityBar._focusState = null;
      }
      const targetPlugin = this.stepPlugins?.get?.(targetStepId);
      if (targetPlugin) {
        if ('_searchQuery' in targetPlugin) targetPlugin._searchQuery = '';
        if ('searchQuery' in targetPlugin) targetPlugin.searchQuery = '';
        if ('_query' in targetPlugin) targetPlugin._query = '';
      }
      const searchInput = this.getRootElement?.()?.querySelector?.('[data-utility-search]');
      if (searchInput) searchInput.value = '';
      swseLogger.debug('[ProgressionShell] Cleared utility search for step transition', {
        from: currentStepId,
        to: targetStepId,
        source: options?.source || 'unknown',
      });
    }
    return this._activateStepBase(stepIndex, options);
  }

  async _activateStepBase(stepIndex, options = {}) {
    const {
      source = 'unknown',
      restoreIndex = null,
      showNotification = true,
      notificationMessage = null,
    } = options;

    const descriptor = this.steps[stepIndex];
    if (!descriptor) {
      swseLogger.warn(`[ProgressionShell] Cannot activate missing step at index ${stepIndex} via ${source}`);
      return false;
    }

    const previousIndex = this.currentStepIndex;
    const previousDescriptor = this.steps[previousIndex] ?? null;

    this.currentStepIndex = stepIndex;
    this.focusedItem = null;
    // Entering a step is exactly the moment its data must be (re)hydrated, so
    // release the onDataReady gate for the paint that follows onStepEnter.
    this._stepActivationToken += 1;
    this.invalidateStepData(descriptor.stepId ?? null);
    this.progressionSession.currentStepId = descriptor.stepId ?? null;
    this._syncLegacyCommittedSelectionsFromSession();
    this._activeStepEnterContext = {
      source,
      stepId: descriptor.stepId ?? null,
      previousStepId: previousDescriptor?.stepId ?? null,
      previousIndex,
      stepIndex,
      direction: stepIndex < previousIndex ? 'backward' : (stepIndex > previousIndex ? 'forward' : 'refresh'),
    };

    const plugin = this.stepPlugins.get(descriptor.stepId);
    if (!plugin) {
      swseLogger.warn(`[ProgressionShell] No plugin found for step ${descriptor.stepId} via ${source}`);
      this.utilityBar.setConfig({ mode: 'minimal' });
      this._activeStepEnterContext = null;
      return true;
    }

    // The destination is "hydrating" until onStepEnter settles. Next / auto-advance are refused meanwhile, and a stale activation (the
    // token moved on) can never clear a newer step's flag.
    const hydrationToken = this._stepActivationToken;
    this._stepHydrating = true;
    try {
      await plugin.onStepEnter(this);
      this._syncLegacyCommittedSelectionsFromSession();

      // A new step is a new advice context. Clear the previous step's cached
      // recommendation so its signature cannot suppress the new one, then ask
      // exactly once. This is not awaited — navigation never waits on advice.
      this.mentorRecommendations?.reset?.();

      if (!this.progressionSession.visitedStepIds.includes(descriptor.stepId)) {
        this.progressionSession.visitedStepIds.push(descriptor.stepId);
      }

      // Step guidance is the mentor's committed opening sentence.
      // Present it BEFORE launching asynchronous recommendation evaluation:
      // a late recommendation must never change the line mid-sentence.
      this._syncMentorForStep(descriptor);
      this._presentStepPluginGuidance(plugin, descriptor?.stepId);
      // The introduction is committed before asynchronous advice is evaluated.
      // A background recommendation must never get the first word on entry.
      this.requestMentorRecommendation(`step-enter:${descriptor.stepId}`);
      this._syncAskMentorState(plugin, descriptor);
      this.utilityBar.setConfig(plugin.getUtilityBarConfig());
      this._activeStepEnterContext = null;
      return true;
    } catch (err) {
      swseLogger.error(`[ProgressionShell] Error entering step ${descriptor.stepId} via ${source}:`, err);
      this.lastError = err?.message || String(err);

      const fallbackIndex = Number.isInteger(restoreIndex) ? restoreIndex : previousIndex;
      const hasFallback = fallbackIndex >= 0 && fallbackIndex < this.steps.length;
      if (hasFallback) {
        this.currentStepIndex = fallbackIndex;
        this.progressionSession.currentStepId = this.steps[fallbackIndex]?.stepId ?? null;

        const fallbackPlugin = this.stepPlugins.get(this.steps[fallbackIndex]?.stepId);
        if (fallbackPlugin) {
          try {
            this._syncMentorForStep(this.steps[fallbackIndex]);
            this._presentStepPluginGuidance(fallbackPlugin, this.steps?.[fallbackIndex]?.stepId ?? null);
            this._syncAskMentorState(fallbackPlugin, this.steps[fallbackIndex]);
            this.utilityBar.setConfig(fallbackPlugin.getUtilityBarConfig());
          } catch (fallbackErr) {
            swseLogger.warn('[ProgressionShell] Failed to restore fallback step state after activation error', {
              attemptedStep: descriptor.stepId,
              fallbackStep: this.steps[fallbackIndex]?.stepId ?? null,
              error: fallbackErr?.message || String(fallbackErr),
            });
          }
        }
      } else if (previousDescriptor) {
        this.currentStepIndex = previousIndex;
        this.progressionSession.currentStepId = previousDescriptor.stepId ?? null;
      }

      if (showNotification) {
        ui?.notifications?.error?.(
          notificationMessage
          || `Failed to load ${descriptor?.label || descriptor?.stepId}. Returning to previous step.`
        );
      }
      this._activeStepEnterContext = null;
      return false;
    }
    finally {
      if (hydrationToken === this._stepActivationToken) this._stepHydrating = false;
    }
  }

  /**
   * Initialize mentor state with Ol' Salty portrait loaded from mentor data.
   * Applies portrait path resolution to handle webp fallbacks.
   * @private
   */
  _initializeMentorState() {
    const olSaltyData = resolveMentorData('Scoundrel') || {};
    const portraitPath = olSaltyData.portrait || resolveMentorPortraitPath('systems/foundryvtt-swse/assets/mentors/salty.webp');

    this.mentor = {
      id: 'ol-salty',
      mentorId: 'ol-salty',
      name: olSaltyData.name || "Ol' Salty",
      title: olSaltyData.title || 'Seasoned Spacer',
      portrait: portraitPath,
      currentDialogue: '',
      pendingDialogue: null,
      isAnimating: false,
      animationState: 'idle',
      mood: 'neutral',
      collapsed: false,
      askMentorEnabled: false,
      askMentorHidden: true,
      mentorMode: 'context-only',
      lastAdvice: null,
      mentorHistory: [],
    };
  }

  _syncAskMentorState(plugin, descriptor = null) {
    const stepId = descriptor?.stepId || null;
    const isIntro = stepId === 'intro';
    const mode = plugin?.getMentorMode?.() ?? 'context-only';

    // Every non-intro progression step should expose Ask Mentor. The base
    // plugin supplies a no-op/generic hook, while richer steps override it with
    // suggestions or question-specific clarification. This prevents the rail
    // from losing the button when a plugin relies on inherited behavior.
    const enabled = !!plugin && !isIntro;

    this.mentor.askMentorEnabled = enabled;
    // Ask Mentor is now presented exclusively in the shared action footer
    // for every non-intro step. Keep this flag for downstream compatibility.
    this.mentor.askMentorHidden = true;
    this.mentor.mentorMode = mode || 'context-only';
  }

  /**
   * Keep the top mentor rail on the same fully-resolved mentor object used by
   * the L1 survey and step guidance helpers. This prevents the rail from
   * rendering a skinny fallback state with no portrait/title.
   * @private
   */
  _syncMentorForStep(descriptor = null) {
    try {
      const mentorContext = resolveStepMentorContext(this.actor, this, {
        stepId: descriptor?.stepId || this.steps?.[this.currentStepIndex]?.stepId || null,
      });
      const mentorData = mentorContext?.mentor || getStepMentorObject(this.actor, this) || resolveMentorData('Scoundrel') || {};
      const mentorKey = mentorContext?.mentorKey || mentorContext?.mentorId || getMentorKey(mentorData);
      Object.assign(this.mentor, {
        id: mentorKey,
        mentorId: mentorKey,
        name: mentorData.name || this.mentor?.name || "Ol' Salty",
        title: mentorData.title || this.mentor?.title || 'Seasoned Spacer',
        portrait: resolveMentorPortraitPath(mentorData.portrait || this.mentor?.portrait),
      });
    } catch (err) {
      swseLogger.warn('[ProgressionShell] Failed to sync mentor rail identity', {
        stepId: descriptor?.stepId || null,
        error: err?.message || String(err),
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Step Assembly
  // ---------------------------------------------------------------------------

  /**
   * Assemble the full step sequence for this actor + mode.
   * Must be called before first render.
   * Re-call whenever progression state changes (feat unlocks new step, etc.).
   *
   * Step assembly order:
   * 1. Canonical steps for this mode
   * 2. Conditional steps from ConditionalStepResolver (engine-driven)
   * 3. Filter hidden steps (category steps with no choices)
   * 4. Sort into correct sequence
   *
   * @returns {Promise<void>}
   */
  async _initializeSteps() {
    try {
      // Call seedSession() on the subtype adapter once per session.
      // Must run before step resolution so contributeActiveSteps() can read seeded context.
      if (!this.progressionSession._sessionSeeded) {
        const adapter = this.progressionSession?.subtypeAdapter;
        if (adapter?.seedSession) {
          try {
            await adapter.seedSession(this.progressionSession, this.actor, this.mode);
            this.progressionSession._sessionSeeded = true;
          } catch (seedErr) {
            swseLogger.warn('[ProgressionShell] Adapter seedSession failed (non-fatal):', seedErr.message);
          }
        } else {
          this.progressionSession._sessionSeeded = true;
        }
      }

      // PHASE 2: _getCanonicalDescriptors may be async (ActiveStepComputer in chargen/levelup shells)
      const canonicalDescriptorsOrPromise = this._getCanonicalDescriptors();
      const canonicalDescriptors = canonicalDescriptorsOrPromise instanceof Promise
        ? await canonicalDescriptorsOrPromise
        : canonicalDescriptorsOrPromise;

      // PHASE C: Pass shell context so resolver can check committedSelections for deferred droid builds
      const conditionalDescriptors = await this._conditionalResolver.resolveForContext(
        this.actor,
        this.mode,
        { shell: this }  // Pass shell context for state inspection
      );

      // Merge: canonical steps in order, then insert conditional steps at correct positions
      const allDescriptors = this._mergeStepSequence(canonicalDescriptors, conditionalDescriptors);

      // Filter hidden steps (category steps with no choices available)
      this.steps = allDescriptors.filter(d => !d.isHidden);

      // Phase 8: Validate steps array is not empty (Invariant 2)
      if (!this.steps || this.steps.length === 0) {
        swseLogger.error('[ProgressionShell] CRITICAL: Steps array is empty after initialization');
        ui?.notifications?.error?.(
          'No progression steps available. The application cannot proceed. Try reloading.'
        );
        throw new Error('EMPTY_STEPS_ARRAY');
      }

      // Instantiate step plugins for all non-null plugin classes
      this.stepPlugins.clear();
      for (const descriptor of this.steps) {
        if (descriptor.pluginClass) {
          try {
            this.stepPlugins.set(descriptor.stepId, new descriptor.pluginClass(descriptor));
          } catch (pluginErr) {
            swseLogger.error(
              `[ProgressionShell] Failed to instantiate plugin for step ${descriptor.stepId}:`,
              pluginErr
            );
            // Continue without this plugin — it will be detected in _prepareContext
          }
        }
      }

      // Navigate to target step if specified (e.g., from splash: currentStep: 'species')
      if (this._targetStepId) {
        const targetIndex = this.steps.findIndex(d => d.stepId === this._targetStepId);
        if (targetIndex >= 0) {
          this.currentStepIndex = targetIndex;
          swseLogger.log(`[ProgressionShell] Restored target step: ${this._targetStepId} (index ${targetIndex}). Back-navigation remains available to earlier active steps.`);
        } else {
          swseLogger.warn(`[ProgressionShell] Target step not found: ${this._targetStepId}. Using index 0.`);
          // Phase 1: Repair current step if target was restored but no longer active
          this._repairCurrentStep();
        }
        this._targetStepId = null; // Clear after use
      }

      // Phase 1: Repair current step if it's invalid (e.g., after session recovery and rail changes)
      this._repairCurrentStep();
      this.progressionSession.currentStepId = this.steps[this.currentStepIndex]?.stepId ?? null;
      this._syncLegacyCommittedSelectionsFromSession();

      // Initialize utility bar config for the current step
      const currentPlugin = this.stepPlugins.get(this.steps[this.currentStepIndex]?.stepId);
      if (currentPlugin) this.utilityBar.setConfig(currentPlugin.getUtilityBarConfig());

      swseLogger.debug('ProgressionShell._initializeSteps', {
        mode: this.mode,
        stepCount: this.steps.length,
        steps: this.steps.map(d => d.stepId),
        currentStepId: this.steps[this.currentStepIndex]?.stepId,
        pluginCount: this.stepPlugins.size,
      });
    } catch (err) {
      swseLogger.error('[ProgressionShell] Critical error during step initialization:', err);
      // Re-throw so the caller (ProgressionShell.open) can handle it
      throw err;
    }
  }

  /**
   * Get canonical step descriptors for this mode.
   * These are defined at the mode level — not hardcoded in this method.
   * Chargen-shell.js and levelup-shell.js provide their own canonical lists.
   *
   * @returns {import('../steps/step-descriptor.js').StepDescriptor[]}
   */
  _getCanonicalDescriptors() {
    // Subclasses (chargen-shell, levelup-shell) override this to provide
    // their canonical step sequences. Base shell returns empty.
    return [];
  }

  /**
   * Merge canonical and conditional step sequences.
   * Conditional steps are inserted at their natural positions based on engineKey ordering.
   * PHASE C: Final droid configuration steps are inserted right before summary.
   *
   * @param {StepDescriptor[]} canonical
   * @param {StepDescriptor[]} conditional
   * @returns {StepDescriptor[]}
   */
  _mergeStepSequence(canonical, conditional) {
    if (conditional.length === 0) return [...canonical];

    // PHASE C: Separate final-droid-configuration from other conditional steps
    const finalDroidSteps = conditional.filter(d => d.stepId === 'final-droid-configuration');
    const otherConditionalSteps = conditional.filter(d => d.stepId !== 'final-droid-configuration');

    // Find the insertion point for normal conditional steps: before 'confirm' step
    const confirmIndex = canonical.findIndex(d => d.stepId === 'confirm');
    const insertAtNormal = confirmIndex >= 0 ? confirmIndex : canonical.length;

    // Find the insertion point for final-droid-configuration: before 'summary'
    const summaryIndex = canonical.findIndex(d => d.stepId === 'summary');
    const insertAtFinal = summaryIndex >= 0 ? summaryIndex : canonical.length;

    // Build the merged sequence
    const merged = [
      ...canonical.slice(0, insertAtFinal),
      ...finalDroidSteps,  // Insert final droid step right before summary
      ...canonical.slice(insertAtFinal, insertAtNormal),
      ...otherConditionalSteps,  // Insert other conditional steps before confirm
      ...canonical.slice(insertAtNormal),
    ];

    // Defensive de-dupe: final-droid-configuration can be discovered from both
    // the node registry and the legacy conditional resolver while old sessions
    // are migrating. Preserve first-seen order and prevent duplicate surfaces.
    const seen = new Set();
    return merged.filter((descriptor) => {
      const key = descriptor?.stepId || descriptor?.id;
      if (!key) return true;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  /**
   * Reconcile conditional steps when progression state changes.
   * Call this when a choice unlocks new conditional steps.
   *
   * Safety guarantees:
   * - Preserves committed selections
   * - Preserves current step by ID when possible
   * - Gracefully relocates if current step removed
   * - Never leaves currentStepIndex invalid
   * - Updates utility/mentor/footer state after reconciliation
   *
   * @returns {Promise<void>}
   */
  async reconcileConditionalSteps() {
    const currentStepId = this.steps[this.currentStepIndex]?.stepId;

    // Re-initialize steps with new conditional set
    await this._initializeSteps();

    // Find the current step by ID in the new sequence
    const newIndex = this.steps.findIndex(d => d.stepId === currentStepId);

    if (newIndex >= 0) {
      // Current step still exists — preserve it
      this.currentStepIndex = newIndex;
    } else if (currentStepId && currentStepId !== 'confirm') {
      // Current step was removed — relocate to nearest previous valid step
      const previousSteps = this.steps.slice(0, this.currentStepIndex);
      this.currentStepIndex = Math.max(0, previousSteps.length - 1);
      swseLogger.warn('[ProgressionShell.reconcileConditionalSteps]', {
        message: 'Current step removed during reconciliation',
        previousStepId: currentStepId,
        newStepId: this.steps[this.currentStepIndex]?.stepId,
      });
    }

    // Safety: ensure currentStepIndex is valid
    if (this.currentStepIndex >= this.steps.length) {
      this.currentStepIndex = Math.max(0, this.steps.length - 1);
    }

    // Update shell state from new current plugin
    const currentPlugin = this.stepPlugins.get(this.steps[this.currentStepIndex]?.stepId);
    if (currentPlugin) {
      this.utilityBar.setConfig(currentPlugin.getUtilityBarConfig());
      this._presentStepPluginGuidance(currentPlugin, this.steps?.[this.currentStepIndex]?.stepId ?? null);
    }

    // Re-render with new step sequence
    // Reconciliation is idempotent and its inputs (step list, selection
    // revision) are fully described by the shell state signature, so a repeat
    // pass over unchanged state can safely be skipped instead of repainted.
    this.requestRender({ preserveScroll: true, reason: 'reconcile-conditional-steps', dedupe: true });
  }


  /**
   * Convert an Actor document or actor-like object into a plain context object.
   * Follower creation is a dependent flow and intentionally starts with no
   * child actor document, so the shell must be able to render from the owner
   * actor without touching a null .toObject().
   *
   * @param {Actor|object|null} actor
   * @returns {object|null}
   * @private
   */
  _toPlainActorContext(actor) {
    if (!actor) return null;
    if (typeof actor.toObject === 'function') return actor.toObject();
    try {
      return foundry.utils.deepClone(actor);
    } catch (_err) {
      return actor;
    }
  }

  // ---------------------------------------------------------------------------
  // ApplicationV2 Lifecycle
  // ---------------------------------------------------------------------------

  async _prepareContext(options) {
    // [DEBUG] Render cycle tracking
    const renderNum = ProgressionDebugCapture.nextRenderCycle();
    ProgressionDebugCapture.log('Progression Debug', `[Render #${renderNum}] _prepareContext START`, {
      step: this.steps[this.currentStepIndex]?.stepId,
      focusedItem_id: this.focusedItem?.id ?? '(null)',
      focusedItem_name: this.focusedItem?.name ?? '(null)',
    });

    ProgressionDebugCapture.updateState(this);

    const context = await super._prepareContext(options);

    // PHASE 4: Apply rollout configuration to shell
    // This sets feature gates, UI visibility, debug tools, etc. based on world settings
    RolloutController.configureShell(this);

    // Theme/motion for shared datapad presentation.
    // Resolved through the same authority used by v2 sheets and secondary surfaces.
    // Dependent flows such as follower creation do not have a child actor yet;
    // use the owner actor for presentation/theme while preserving the null
    // progression actor for step logic.
    const presentationActor = this.actor || this.ownerActor || null;
    Object.assign(context, ThemeResolutionService.buildSurfaceContext({ actor: presentationActor }));

    // ✓ PHASE 4: Build shell-owned presentation data for HUD/manifest/canvas enrichment
    context.sessionLabel = this._buildSessionLabel();
    context.hudTags = this._buildHudTags();
    context.stepMeta = this._buildStepMeta();
    context.abilitySnapshot = this._buildAbilitySnapshot();
    context.selectedChips = this._buildSelectedChips();

    // ✓ CRITICAL: Expose shell context to step plugins
    // This allows steps to access committedSelections, actor, mode, and buildIntent
    // Required for suggestion engine to see chargen choices
    context.shell = this;
    context.actor = this.actor;
    context.mode = this.mode;
    context.buildIntent = this.buildIntent;
    context.focusedItem = this.focusedItem;  // ✓ FIX: Pass focusedItem to getStepData so details panel hydrates

    // [DEBUG] Log context state
    ProgressionDebugCapture.log('Progression Debug', `[Render #${renderNum}] Context focusedItem set`, {
      focusedItem_id: context.focusedItem?.id ?? '(null)',
      focusedItem_keys: context.focusedItem ? Object.keys(context.focusedItem).slice(0, 6) : [],
    });

    // ═══ PHASE 8: HYDRATION DIAGNOSTICS ═══
    const diagnostics = new HydrationDiagnosticsCollector({
      currentStepIndex: this.currentStepIndex,
      totalSteps: this.steps.length,
    });

    const currentDescriptor = this.steps[this.currentStepIndex];
    const currentPlugin = currentDescriptor
      ? this.stepPlugins.get(currentDescriptor.stepId)
      : null;

    // Rule 8.1: Detect missing step descriptor
    if (!currentDescriptor) {
      diagnostics.detectMissingDescriptor(this.currentStepIndex, this.steps);
      // Recovery: fallback to first step
      if (!HydrationRecoveryStrategies.fallbackToFirstStep(this, diagnostics)) {
        diagnostics.add(
          'error',
          'RECOVERY_FAILED',
          'Cannot recover from missing step descriptor',
          'Application cannot proceed. Reload required.',
          {}
        );
      }
    }

    // Rule 8.2: Detect missing plugin
    if (currentDescriptor && !currentPlugin) {
      diagnostics.detectMissingPlugin(currentDescriptor.stepId, this.stepPlugins);
      // Recovery: skip plugin, show details panel as null
    }

    // Step progress for progress rail — derived from canonical status evaluator.
    // Shared with the scoped progress-rail updater via _computeStepProgress()
    // so there is one implementation of "what does the rail look like now."
    //
    // PHASE 3: one evaluator for this whole structural context. Any other
    // status-dependent context data built below reuses it (via stepProgress
    // or statusEvaluator directly) rather than calling _evaluateStepStatus()
    // independently, so a structural render evaluates each step's status at
    // most once.
    const statusEvaluator = this._createStepStatusEvaluator();
    const stepProgress = this._computeStepProgress(statusEvaluator);

    // Transform stepProgress for stepper component (label, active, done)
    const stepsTrans = stepProgress.map(step => ({
      label: step.descriptor.label,
      active: step.isCurrent,
      done: step.isComplete,
    }));

    // Step data from plugin. Some legacy/follower plugins return a plain
    // object while mature progression steps return a Promise; normalize both.
    let stepData = {};
    if (currentPlugin?.getStepData) {
      try {
        stepData = await Promise.resolve(currentPlugin.getStepData(context));
      } catch (err) {
        swseLogger.error('ProgressionShell: plugin.getStepData failed', { err, stepId: currentDescriptor?.stepId });
        stepData = {};
      }
    }

    // Rule 8.4: Detect invalid step data
    diagnostics.detectInvalidStepData(currentDescriptor?.stepId ?? 'unknown', stepData);

    // Render work surface — shared with the scoped work-surface updater via
    // _renderWorkSurfaceHtml() (same error-surface/blank-template fallback,
    // one implementation). Rule 8.3/8.5 diagnostics run inside it here only
    // because this is the one caller that has a diagnostics collector.
    const workSurfaceHtml = await this._renderWorkSurfaceHtml(currentPlugin, currentDescriptor, stepData, diagnostics);

    // Footer data
    const isLastStep = this.currentStepIndex === this.steps.length - 1;
    const footerData = this._buildFooterData(currentPlugin, isLastStep);

    // Utility bar config — shared with the scoped utility updater via
    // _renderUtilityBarHtml(), which also computes this same config.
    const utilityBarConfig = currentPlugin?.getUtilityBarConfig() ?? { mode: 'minimal' };
    // A step toolbar holds the step's title and navigation, so the saved collapse preference does not hide it.
    const utilityBarCollapsed = this.utilityBarCollapsed && !utilityBarConfig?.toolbar;

    // Details panel
    ProgressionDebugCapture.log('Progression Debug', `[Render #${renderNum}] Calling renderDetailsPanel()`, {
      plugin: currentPlugin?.constructor?.name ?? '(null)',
      focusedItem_id: this.focusedItem?.id ?? '(null)',
    });

    let detailsPanelSpec = { template: null, data: {} };
    try {
      detailsPanelSpec = await currentPlugin?.renderDetailsPanel(this.focusedItem, this)
        ?? { template: null, data: {} };
    } catch (error) {
      console.error('[ProgressionShell] Details rail render failed, falling back to empty state:', error);
      detailsPanelSpec = {
        template: 'systems/foundryvtt-swse/templates/apps/progression-framework/details-panel/empty-state.hbs',
        data: {
          title: 'Details unavailable',
          body: 'This selection could not be rendered. You can still change steps or double-click to commit where supported.'
        }
      };
    }

    // [DEBUG] Log template spec
    ProgressionDebugCapture.log('Progression Debug', `[Render #${renderNum}] renderDetailsPanel() returned`, {
      has_template: !!detailsPanelSpec?.template,
      template_path: detailsPanelSpec?.template?.split('/').pop() ?? '(null)',
      data_keys: detailsPanelSpec?.data ? Object.keys(detailsPanelSpec.data).slice(0, 8) : [],
    });

    const detailsPanelHtml = detailsPanelSpec?.template
      ? await foundry.applications.handlebars.renderTemplate(detailsPanelSpec.template, detailsPanelSpec.data)
      : null;

    // [DEBUG] Log HTML result
    ProgressionDebugCapture.log('Progression Debug', `[Render #${renderNum}] Template HTML rendered`, {
      html_length: detailsPanelHtml?.length ?? 0,
      has_species_details: detailsPanelHtml?.includes?.('prog-species-details') ?? false,
      has_empty_state: detailsPanelHtml?.includes?.('prog-details-empty') ?? false,
      focusedItem_name_in_html: this.focusedItem?.name ? detailsPanelHtml?.includes?.(this.focusedItem.name) : 'N/A',
    });

    // [DEBUG] State drift check
    ProgressionDebugCapture.detectStateDrift(
      !detailsPanelHtml && this.focusedItem,
      'Details panel HTML is null/empty but focusedItem exists',
      { focusedItem: this.focusedItem?.name }
    );

    // Species-specific: Detect details panel hydration failure
    diagnostics.detectSpeciesDetailsPanelFailure(currentDescriptor?.stepId, this.focusedItem, detailsPanelHtml);

    // Summary panel (left column) — shared with the scoped summary updater
    // via _renderSummaryPanelHtml() (step override, else SelectedRailContext
    // fallback; one implementation of both paths).
    const summaryPanelHtml = await this._renderSummaryPanelHtml(currentPlugin, currentDescriptor, stepData, context);

    // Optional shell region trace. Keep this off by default; dumping HTML every
    // render makes Chrome's console unreadable during chargen rerenders.
    const isIntroMode = currentDescriptor?.stepId === 'intro';
    if (globalThis.SWSE_PROGRESS_RENDER_TRACE === true) {
      swseLogger.debug('[ProgressionShell] region payload summary', {
        activeStep: currentDescriptor?.stepId || null,
        isIntroMode,
        workSurfaceLength: String(workSurfaceHtml || '').length,
        detailsPanelLength: String(detailsPanelHtml || '').length,
        summaryPanelLength: String(summaryPanelHtml || '').length,
        workSurfacePreview: String(workSurfaceHtml || '').slice(0, 80),
        detailsPanelPreview: String(detailsPanelHtml || '').slice(0, 80),
        summaryPanelPreview: String(summaryPanelHtml || '').slice(0, 80),
      });
    }

    // Phase 8: Log hydration diagnostics
    diagnostics.logToConsole();

    // Render parts (mentor rail, progress rail, utility bar) by rendering their templates
    const partsHtml = {};

    // Render mentor-rail template with mentor and collapse state
    if (this.mentorRail) {
      try {
        if (globalThis.SWSE_MENTOR_TRACE === true) {
          swseLogger.debug('[MentorRail] rendering mentor rail template', {
            currentDialogueLength: this.mentor.currentDialogue?.length ?? 0,
            isAnimating: this.mentor.isAnimating,
            animationState: this.mentor.animationState,
            renderNum,
          });
        }

        const mentorRailModel = {
          ...this.mentor,
          portrait: resolveMentorPortraitPath(this.mentor?.portrait),
        };

        partsHtml.mentorRail = await foundry.applications.handlebars.renderTemplate(
          'systems/foundryvtt-swse/templates/apps/progression-framework/mentor-rail.hbs',
          {
            mentor: mentorRailModel,
            mentorCollapsed: this.mentorCollapsed,
          }
        );

        if (globalThis.SWSE_MENTOR_TRACE === true) {
          swseLogger.debug('[MentorRail] mentor rail template rendered', {
            includesFallback: partsHtml.mentorRail?.includes?.('Awaiting your decision') ?? false,
            includesCurrentDialogue: partsHtml.mentorRail?.includes?.(this.mentor.currentDialogue) ?? false,
            htmlLength: partsHtml.mentorRail?.length ?? 0,
            renderNum,
          });
        }
      } catch (err) {
        console.error('[ProgressionShell] Failed to render mentor-rail:', err);
        partsHtml.mentorRail = null;
      }
    } else {
      partsHtml.mentorRail = null;
    }

    // Render progress-rail / utility-bar templates — shared with the scoped
    // progress and utility updaters via _renderProgressRailHtml() /
    // _renderUtilityBarHtml() (one implementation of each template's data).
    partsHtml.progressRail = this.progressRail
      ? await this._renderProgressRailHtml(stepProgress, currentDescriptor)
      : null;

    partsHtml.utilityBar = this.utilityBar
      ? await this._renderUtilityBarHtml(currentDescriptor, utilityBarConfig)
      : null;

    // Foundry V13 can provide Document instances on the base context (including
    // context.actor). mergeObject mutates nested targets, which can recurse into
    // a live Actor document and attempt to assign read-only document fields such
    // as _id. Build the progression view model as a plain object overlay instead.
    return {
      ...context,
      // Shell identity
      mode: this.mode,
      actor: this._toPlainActorContext?.(presentationActor) ?? (presentationActor?.toObject?.() ?? presentationActor ?? null),
      actorDocument: this.actor || null,
      ownerActor: this.ownerActor || null,

      // Step state
      steps: this.steps,
      currentDescriptor,
      currentStepIndex: this.currentStepIndex,
      totalSteps: this.steps.length,
      stepProgress,
      stepsTrans,

      // ─ PHASE 1 UX: Step context (you-are-here clarity)
      stepContext: {
        currentStepNumber: this.currentStepIndex + 1,  // 1-indexed for display
        totalSteps: this.steps.length,
        isFirstStep: this.currentStepIndex === 0,
        isLastStep: this.currentStepIndex === this.steps.length - 1,
        displayText: currentDescriptor?.reconciliationContext?.characterLevel
          ? `Recovery Level ${currentDescriptor.reconciliationContext.characterLevel} — Step ${this.currentStepIndex + 1} of ${this.steps.length}`
          : `Step ${this.currentStepIndex + 1} of ${this.steps.length}`,
        recovery: currentDescriptor?.reconciliationContext || null,
      },

      // Region states
      mentor: this.mentor,
      mentorCollapsed: this.mentorCollapsed,
      progressRailCollapsed: this.progressRailCollapsed,
      utilityBarCollapsed,
      summaryPanelCollapsed: this.summaryPanelCollapsed,
      hasCollapsedTopRail: Boolean(this.mentorCollapsed || this.progressRailCollapsed || utilityBarCollapsed),
      utilityBarConfig,

      // Focus/selection
      focusedItem: this.focusedItem,

      // Work surface, summary panel, & details panel
      stepData,
      summaryPanelHtml,
      workSurfaceHtml,
      detailsPanelHtml,

      // Footer
      footer: footerData,
      footerStatus: this._buildFooterStatus(footerData),
      footerStatusState: this._buildFooterStatusState(footerData),

      // PHASE 3: `visibleSteps` (a second per-step canonical-status pass —
      // step chips for footer) was removed here. It had zero consumers:
      // no template, script, or test in this branch reads context.visibleSteps
      // (confirmed by repo-wide search before removal) — the footer no
      // longer renders step chips and the progress rail uses stepProgress
      // instead. Keeping it would mean structural rendering ran
      // _evaluateStepStatus() a second time per visible step, plus a
      // redundant plugin.getWarnings() call, purely to populate a context
      // field nothing reads.

      // Font mode: 'standard' | 'aurabesh' — controls label font via data-font-mode attr
      fontMode: this._getFooterFontMode(),

      // Intro mode: when true, the shell renders only the work-surface (boot/splash takeover).
      // All normal furniture (mentor-rail, progress-rail, footer, panels) is removed from the DOM.
      isIntroMode: currentDescriptor?.stepId === 'intro',

      // Processing state
      isProcessing: this.isProcessing,
      lastError: this.lastError,

      // Phase 8: Hydration diagnostics
      diagnostics: diagnostics.formatUI(),
      diagnosticsFull: diagnostics.toJSON(),

      // Rendered parts (mentor, progress, utility)
      parts: partsHtml,
    };
  }

  /**
   * Compute initial window position that avoids the Foundry sidebar.
   *
   * Foundry V13 ApplicationV2 calls this once before first render.
   * We override it to center the shell in the AVAILABLE canvas space
   * (viewport minus sidebar width) rather than using a fixed left offset
   * that can be crushed against the sidebar on different screen sizes.
   *
   * @returns {{ width: number, height: number, left: number, top: number }}
   */
  _getInitialPosition() {
    // Sidebar is always on the right in Foundry; measure its actual rendered width.
    const sidebarEl = ui?.sidebar?.element ?? document.querySelector('#sidebar');
    const sidebarW  = sidebarEl ? (sidebarEl.offsetWidth  || 310) : 310;

    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;

    // Available canvas space = full width minus sidebar minus a small right margin
    const availW = Math.max(600, viewportW - sidebarW - 16);

    const w = Math.min(1000, availW);
    const h = Math.min(750,  Math.max(500, viewportH - 80));

    // Center horizontally within available canvas; bias toward top
    const left = Math.max(10, Math.floor((availW - w) / 2));
    const top  = Math.max(20, Math.floor((viewportH - h) / 6));

    return { width: w, height: h, left, top };
  }

  /**
   * Canonical path for applying a suggestion the player picked in Ask Mentor.
   *
   * Every step previously did this by hand as
   * `onItemFocused(); onItemCommitted(); shell.render();` — a focus pass whose
   * only job was to render, a commit, and then a third repaint. The focus pass
   * is redundant: committing sets the selection, and the shell already knows how
   * to repaint once for a commit.
   *
   * @param {Object} options
   * @param {string} options.stepId - Step the suggestion belongs to.
   * @param {string} options.itemId
   * @param {string} [options.source] - Diagnostic label.
   * @returns {Promise<boolean>} false when the step is no longer current.
   */
  async commitSuggestionFromMentor({ stepId, itemId, source = 'ask-mentor' } = {}) {
    if (!itemId) return false;

    // The player may have navigated away while the picker was open.
    if (this.steps[this.currentStepIndex]?.stepId !== stepId) {
      swseLogger.debug('[ProgressionShell] Ask Mentor selection ignored; step changed', { stepId, itemId });
      return false;
    }

    const plugin = this.stepPlugins.get(stepId);
    if (!plugin?.onItemCommitted) return false;

    this.renderScheduler.beginInteraction(`${source}:${stepId}`);

    // Focus the chosen item for real. This line used to be
    // `this.focusedItem = this.focusedItem ?? null`, a no-op that left the
    // details rail showing whatever the player had been looking at before,
    // while the comment claimed the choice was focused.
    //
    // The focus pass runs inside the shell-owned bracket, so it updates state
    // and reports its dirty regions without scheduling anything of its own —
    // the single commit repaint below covers both.
    const focusDeclared = await this._focusItemWithoutRender(plugin, itemId, source);

    const result = await this._withShellOwnedInteraction(
      () => this._withSuppressedLegacyMentorSpeech(
        () => plugin.onItemCommitted(itemId, this, { source })
      )
    );

    this._rebuildProjection();

    const committed = this._normalizePluginDirtyResult(result);
    const declared = {
      ...committed,
      regions: [...new Set([...focusDeclared.regions, ...committed.regions])],
      structural: committed.structural || focusDeclared.structural,
    };
    await this.requestRender({
      preserveScroll: true,
      reason: `${source}:commit`,
      regions: declared.structural ? null : declared.regions,
      structural: declared.structural || declared.regions.length === 0,
    });

    // A mentor-applied commit is still a meaningful context change.
    this.requestMentorRecommendation(`commit:${stepId}`);
    return true;
  }

  /**
   * Ask the mentor controller to re-evaluate build advice.
   *
   * Fire-and-forget on purpose: player control returns immediately and never
   * waits on suggestion work or narration. Call this only after a *meaningful*
   * context change (a committed selection, entering a step) — never from focus,
   * hover, scroll, resize, animation frames, or render callbacks. The controller
   * additionally drops any request whose context signature is unchanged, so an
   * accidental extra call costs nothing but is still a contract violation.
   *
   * @param {string} reason - Diagnostic label for the triggering change.
   */
  /**
   * Resolve and apply focus for an item without scheduling a repaint.
   *
   * Preference order: a dedicated `resolveItemForFocus()` when the plugin has
   * one, otherwise the normal focus callback run inside the shell-owned bracket.
   * Either way the caller owns the render.
   *
   * @param {Object} plugin
   * @param {string} itemId
   * @param {string} source
   * @returns {Promise<{regions: string[], structural: boolean}>}
   * @private
   */
  async _focusItemWithoutRender(plugin, itemId, source) {
    const empty = { regions: [], structural: false };
    if (!plugin) return empty;

    try {
      if (typeof plugin.resolveItemForFocus === 'function') {
        const item = await plugin.resolveItemForFocus(itemId, this);
        if (item) {
          this.setFocusedItem(item, { render: false });
          return { regions: ['details'], structural: false };
        }
      }

      if (typeof plugin.onItemFocused === 'function') {
        const result = await this._withShellOwnedInteraction(
          () => this._withSuppressedLegacyMentorSpeech(
            () => plugin.onItemFocused(itemId, this, { render: false, source })
          )
        );
        const declared = this._normalizePluginDirtyResult(result);
        return {
          regions: declared.regions.length ? declared.regions : ['details'],
          structural: declared.structural,
        };
      }
    } catch (err) {
      swseLogger.debug('[ProgressionShell] mentor-applied focus failed', { itemId, source, error: err?.message });
    }

    return empty;
  }

  /**
   * Route a step plugin's own guidance line through the arbiter.
   *
   * This used to be `this.mentor.currentDialogue = plugin.getMentorContext(this)`,
   * which installed the plugin's text as though it had won arbitration: it
   * skipped priority (so it could sit on top of an Ask Mentor line), staleness
   * (so a line for the step being left could speak on the step being entered),
   * and equality (so it restarted the typewriter for identical text).
   *
   * @param {Object} plugin
   * @param {string|null} stepId
   * @private
   */
  _presentStepPluginGuidance(plugin, stepId = null) {
    let text = '';
    try {
      // The splash may have prepared the exact opening line against the same
      // canonical draft. Consume it once; otherwise use the plugin authority.
      text = (this.mode === 'chargen'
        ? consumeSplashMentorGuidance(this, stepId)
        : null) || plugin?.getMentorContext?.(this) || '';
    } catch (err) {
      swseLogger.debug('[ProgressionShell] plugin guidance lookup failed', { stepId, error: err?.message });
      return false;
    }
    if (!text) return false;
    return this.mentorRecommendations?.presentStepGuidance?.({ text, stepId }) ?? false;
  }

  requestMentorRecommendation(reason = 'unspecified') {
    try {
      const context = buildMentorContext(this);
      void this.mentorRecommendations?.requestRecommendation?.(context);
      swseLogger.debug('[ProgressionShell] mentor recommendation requested', { reason, stepId: context.stepId });
    } catch (err) {
      // Advice is advisory: a failure here must never affect progression.
      swseLogger.debug('[ProgressionShell] mentor recommendation request failed', { reason, error: err?.message });
    }
  }

  /**
   * True when this step's onDataReady has not yet run for the current
   * step-activation / data-revision token.
   * @param {string} stepId
   * @returns {boolean}
   * @private
   */
  _shouldRunDataReady(stepId) {
    return this._dataReadyToken.get(stepId) !== this._stepDataRevision;
  }

  /**
   * Advance the data-revision token so the next paint re-runs onDataReady.
   * Call this when a step is activated or its underlying data genuinely changes.
   * @param {string|null} [stepId] - Limit invalidation to one step when given.
   */
  invalidateStepData(stepId = null) {
    this._stepDataRevision += 1;
    if (stepId) this._dataReadyToken.delete(stepId);
    else this._dataReadyToken.clear();
  }

  async _onRender(context, options) {
    // POSITIONING: Center the progression shell during startup window (first 5 seconds)
    // Foundry V13 persists window positions and restores them on each render, which can
    // override our centered position. This time-windowed approach centers during startup,
    // then respects manual drags after the window has settled.
    if (!this._didStartupCenter) {
      centerApplicationDuringStartup(this, { width: 1000, height: 750 });
      this._didStartupCenter = true;
    }

    await super._onRender(context, options);

    // Phase 4: Mobile touch safety handlers
    const html = this.getRootElement();
    if (!html) {
      swseLogger.warn('[ProgressionShell._onRender] No root element available (not yet rendered?)');
      return;
    }

    this._activateTouchSafety(html);

    // Wire subsystem after-render hooks
    this.mentorRail.afterRender(html.querySelector('[data-region="mentor-rail"]'));

    // A structural render replaces the mentor rail node. Re-present the current
    // recommendation once against the new DOM. reconnect() never evaluates, so
    // a render can never feed back into more recommendation work.
    this.mentorRecommendations?.reconnect?.();
    this.progressRail.afterRender(html.querySelector('[data-region="progress-rail"]'));
    this.utilityBar.afterRender(html.querySelector('[data-region="utility-bar"]'));

    // Notify current step plugin that render completed BEFORE mentor speech.
    // This keeps detail hydration, click handlers, and selection state responsive
    // while the mentor animation is still playing.
    const descriptor = this.steps[this.currentStepIndex];
    if (descriptor) {
      const plugin = this.stepPlugins.get(descriptor.stepId);
      if (plugin) {
        // onDataReady is step-activation / data-revision work, not per-paint
        // work. Running it on every repaint re-ran hydration and re-wired
        // utility listeners each time, and those listeners then requested more
        // renders. Gate it on a token that only advances when the step is
        // (re-)activated or its data is explicitly invalidated. Shared with
        // the scoped work-surface updater via _maybeRunOnDataReady() so a
        // partial repaint honors the exact same gate.
        await this._maybeRunOnDataReady(descriptor, plugin);

        // Call plugin's afterRender hook with work-surface element. Mature steps
        // and follower compatibility steps do not all return Promises, so normalize.
        const workSurfaceEl = html.querySelector('[data-region="work-surface"]');
        if (typeof plugin.afterRender === 'function') {
          try {
            await Promise.resolve(plugin.afterRender(this, workSurfaceEl));
          } catch (err) {
            swseLogger.error('ProgressionShell: plugin.afterRender failed', { err });
          }
        }

        // Wire delegated action handling for step-specific actions
        // This allows plugins to define step-specific actions via handleAction() method
        this._wirePluginActions(html, plugin);

        // Hotfix: double-clicking an option card should commit/select it using
        // the same existing handlers as the Choose/Train buttons. This is
        // deliberately delegated from the shell so every step with the canonical
        // data-item-id/focus-item contract gets the behavior without duplicating
        // listeners in each plugin.
        this._wireDoubleClickSelection(html, plugin);
      }
    }

    // Auto-speak only on actual step change — NOT on every full render.
    // IMPORTANT: do not await this animation path. Blocking here prevents
    // the player from clicking items or seeing hydrated details until the
    // mentor finishes talking.
    //
    // Guidance is resolved by the rail but spoken by nobody until the arbiter
    // says so. Resolution is async, so by the time it returns the player may
    // already be on another step or a recommendation may have arrived — both of
    // which the arbiter's revision and step-identity checks handle. Speaking
    // directly from here is what let a stale step-entry line win.
    if (descriptor && descriptor.stepId !== this._lastSpokenStepId) {
      this._lastSpokenStepId = descriptor.stepId;
      void this.mentorRail.resolveStepGuidance(descriptor)
        .then(guidance => {
          if (!guidance?.text) return;
          this.mentorRecommendations?.presentStepGuidance?.({
            text: guidance.text,
            mood: guidance.mood ?? 'neutral',
            stepId: guidance.stepId ?? descriptor.stepId,
          });
        })
        .catch(err => {
          swseLogger.error('ProgressionShell: mentorRail.resolveStepGuidance failed', { err });
        });
    }
  }

  // ---------------------------------------------------------------------------
  // Delegated Action Handling
  // ---------------------------------------------------------------------------

  /**
   * Suppress older step-local mentor speech while the central choice reaction
   * router handles the same click. This keeps legacy step helpers harmless
   * without requiring every plugin to be rewritten.
   * @param {Function} callback
   * @returns {Promise<*>}
   * @private
   */
  async _withSuppressedLegacyMentorSpeech(callback) {
    const previous = this._suppressLegacyMentorSpeech === true;
    this._suppressLegacyMentorSpeech = true;
    try {
      return await callback();
    } finally {
      this._suppressLegacyMentorSpeech = previous;
    }
  }

  /**
   * Wire up delegated action handling for the current step plugin.
   * Allows plugins to define step-specific actions via handleAction() method.
   * This supports skill-train, skill-untrain, skill-reset and other step-specific actions.
   *
   * @param {HTMLElement} html - The rendered shell root
   * @param {Object} plugin - The current step plugin
   * @private
   */
  _wirePluginActions(html, plugin) {
    if (!html || typeof plugin?.handleAction !== 'function') return;

    // Clean up old listeners if they exist
    if (this._pluginActionAbort) {
      this._pluginActionAbort.abort();
    }
    this._pluginActionAbort = new AbortController();

    // Delegate click events on [data-action] elements to the plugin's handleAction
    html.addEventListener('click', async (event) => {
      const target = event.target.closest('[data-action]');
      if (!target) return;

      const action = target.dataset.action;
      if (!action) return;

      try {
        const handled = await this._withSuppressedLegacyMentorSpeech(() => plugin.handleAction(action, event, target, this));
        if (handled === true) {
          this.mentorChoiceReactions?.reactToInteraction({
            stepId: this.steps[this.currentStepIndex]?.stepId,
            actionName: action,
            plugin,
            event,
            target,
          });
          if (this._shouldScheduleAutoAdvanceForAction(action)) {
            await this._maybeScheduleAutoAdvance({ source: `plugin-action:${action}`, event });
          } else if (/remove|untrain|reset|back|clear|toggle|focus|filter|search|sort|exit/i.test(String(action || ''))) {
            this._cancelAutoAdvance(`plugin-action:${action}`);
          }
        }
      } catch (err) {
        swseLogger.error(`[ProgressionShell] Plugin action "${action}" failed:`, err);
      }
    }, { signal: this._pluginActionAbort.signal });
  }

  /**
   * Wire double-click selection for progression option rows/cards.
   *
   * Single-click remains focus/preview. Double-click promotes the same row to a
   * real selection by reusing the current step's existing commit or action
   * handler. This keeps species, class, feat, talent, language, force powers,
   * maneuvers, and any future data-item-id rows on one shared contract.
   *
   * @param {HTMLElement} html
   * @param {Object} plugin
   * @private
   */
  _wireDoubleClickSelection(html, plugin) {
    if (!html) return;

    if (this._doubleClickSelectionAbort) {
      this._doubleClickSelectionAbort.abort();
    }
    this._doubleClickSelectionAbort = new AbortController();
    const signal = this._doubleClickSelectionAbort.signal;

    // Gesture resolution lives in card-gesture-resolver.js so the shell and its
    // tests run the same code rather than a hand-copied duplicate.
    const gestureState = { key: null, at: 0, seq: 0 };

    const commitFromEvent = async (event, { requireDoubleClick = false } = {}) => {
      if (requireDoubleClick && Number(event?.detail || 0) < 2) return;
      const rawTarget = event?.target;
      if (!(rawTarget instanceof Element)) return;

      const focusRowControl = rawTarget.closest('[data-action="focus-item"][data-item-id], [data-action="focus-item"][data-id]');

      // Do not hijack native controls unless the control itself is the canonical
      // focus-item row. Condensed species/background cards are buttons, so they
      // still need double-click-to-confirm behavior.
      if (!focusRowControl && rawTarget.closest('button, a, input, textarea, select, option')) return;

      const row = focusRowControl || rawTarget.closest([
        '[data-item-id]',
        '[data-feat-id]',
        '[data-talent-id]',
        '[data-tree-id]',
        '[data-node-id]',
        '[data-skill-row]',
        '[data-skill-id]',
        '[data-skill-key]',
        '[data-skill]',
        '[data-power-id]',
        '[data-secret-id]',
        '[data-technique-id]',
        '[data-maneuver-id]',
        '[data-system-id]',
        '[data-class-id]',
        '[data-background-id]',
        '[data-species-id]',
        '[data-variant-id]',
        '[data-language-id]',
        '[data-id]',
        '[data-key]',
        '[data-slug]'
      ].join(','));

      if (!row || !html.contains(row)) return;

      const { outcome, action } = resolveCardGesture({
        row,
        target: rawTarget,
        timeStamp: event?.timeStamp,
        state: gestureState,
      });

      if (outcome === 'ignored' || outcome === 'ignored-control' || outcome === 'deduplicated') return;

      event.preventDefault?.();
      event.stopPropagation?.();
      event.stopImmediatePropagation?.();

      // A disabled card action means the option cannot be taken. Doing nothing
      // is the whole point — falling through to the commit path here is how a
      // locked card could still be selected by double-click.
      if (outcome === 'blocked-disabled') {
        swseLogger.debug('[ProgressionShell] double-click ignored; card action is disabled', {
          itemId: row.dataset?.itemId ?? null,
        });
        return;
      }

      if (outcome === 'card-action' && action instanceof HTMLElement) {
        action.click();
        return;
      }

      // Legacy rows with no marked action: fall back to the step's own nested
      // control, then to the generic commit path.
      const nestedAction = row.querySelector([
        'button[data-action]:not([data-action="focus-item"]):not([disabled])',
        '[role="button"][data-action]:not([data-action="focus-item"]):not([aria-disabled="true"])'
      ].join(','));
      if (nestedAction instanceof HTMLElement) {
        nestedAction.click();
        return;
      }

      const rowAction = row.dataset?.action;
      if (rowAction && rowAction !== 'focus-item' && typeof plugin?.handleAction === 'function') {
        try {
          await this._withSuppressedLegacyMentorSpeech(() => plugin.handleAction(rowAction, event, row, this));
        } catch (err) {
          swseLogger.error(`[ProgressionShell] Double-click action "${rowAction}" failed:`, err);
        }
        return;
      }

      if (typeof plugin?.onItemCommitted === 'function') {
        await this._onCommitItem(event, row);
      }
    };

    // Capture the second click as well as the browser dblclick event. This makes
    // the gesture reliable even when the first click focuses the row and causes a
    // preserved-scroll repaint before the native dblclick event would normally
    // fire on the old DOM node.
    html.addEventListener('click', (event) => {
      void commitFromEvent(event, { requireDoubleClick: true });
    }, { signal, capture: true });
    html.addEventListener('dblclick', (event) => {
      void commitFromEvent(event, { requireDoubleClick: false });
    }, { signal });
  }

  // ---------------------------------------------------------------------------
  // Phase 4: Mobile Touch Safety
  // ---------------------------------------------------------------------------

  /**
   * Activate touch-safe event handlers for mobile mode.
   * Ensures interactive elements respond predictably to touch events.
   *
   * @param {HTMLElement} element - The rendered shell element
   * @private
   */
  _activateTouchSafety(element) {
    if (!game?.swse?.ui?.mobileMode?.enabled) return;

    // Add touch-active class to action buttons while being tapped
    // Provides visual feedback for touch interactions
    element.querySelectorAll('[data-action], button, [role="button"]').forEach(el => {
      el.addEventListener('touchstart', () => {
        el.classList.add('touch-active');
      }, { passive: true });

      el.addEventListener('touchend', () => {
        el.classList.remove('touch-active');
      }, { passive: true });
    });
  }

  // ---------------------------------------------------------------------------
  // Projection Lifecycle — rebuild after selection changes
  // ---------------------------------------------------------------------------

  /**
   * Rebuild the projection from current progression session state.
   * Called after selections are committed to ensure selected rail shows up-to-date data.
   *
   * @private
   */
  _rebuildProjection() {
    try {
      if (!this.progressionSession) return;

      const projection = ProjectionEngine.buildProjection(this.progressionSession, this.actor);
      this.progressionSession.currentProjection = projection;

      swseLogger.debug('[ProgressionShell] Projection rebuilt after selection change');
    } catch (err) {
      swseLogger.error('[ProgressionShell] Error rebuilding projection:', err);
    }
  }

  // ---------------------------------------------------------------------------
  // Footer Data — single authority: ActionFooter.build()
  // ---------------------------------------------------------------------------

  _buildFooterData(currentPlugin, isLastStep) {
    return ActionFooter.build({
      shell: this,
      currentPlugin,
      isLastStep,
      mode: this.mode,
    });
  }

  // ---------------------------------------------------------------------------
  // Shell Navigation Policy
  // ---------------------------------------------------------------------------

  /**
   * Navigate to a step. Shell owns the navigation policy.
   * ProgressRail and other subsystems request navigation via this method, not direct mutation.
   * @param {number} stepIndex
   * @param {Object} options — { source: string }
   */
  async navigateToStep(stepIndex, { source = 'unknown' } = {}) {
    if (stepIndex < 0 || stepIndex >= this.steps.length) return;
    if (stepIndex >= this.currentStepIndex) return; // forward nav blocked

    const entered = await this._activateStep(stepIndex, { source, restoreIndex: this.currentStepIndex });
    if (!entered) return;

    void this._persistSessionSnapshot(this.progressionSession.currentStepId);
    this.requestRender({ preserveScroll: false, reason: 'step-navigation', structural: true, force: true });
  }

  /**
   * Find the next applicable step after the given index.
   * Skips non-applicable steps (those not in the current step list).
   * @param {number} startIndex - Index to start searching from
   * @returns {number} Index of next applicable step, or -1 if none
   * @private
   */
  _findNextApplicableStep(startIndex) {
    for (let i = startIndex; i < this.steps.length; i++) {
      // All steps in this.steps array are applicable (filtered during initialization)
      // So any step we find is applicable
      return i;
    }
    return -1;
  }

  /**
   * Find the previous applicable step before the given index.
   * Respects minimum step boundary.
   * @param {number} startIndex - Index to start searching from
   * @param {number} minIndex - Minimum allowed index
   * @returns {number} Index of previous applicable step, or -1 if none
   * @private
   */
  _findPreviousApplicableStep(startIndex, minIndex) {
    for (let i = startIndex; i >= minIndex; i--) {
      // All steps in this.steps array are applicable
      return i;
    }
    return -1;
  }

  /**
   * Get the next active step ID after the given step.
   * Returns null if current step is the last active step.
   * @param {string} currentStepId - Current step ID
   * @returns {string|null} Next step ID, or null if at end
   */
  getNextActiveStepId(currentStepId) {
    const currentIdx = this.steps.findIndex(s => s.stepId === currentStepId);
    if (currentIdx < 0 || currentIdx >= this.steps.length - 1) {
      return null;
    }
    return this.steps[currentIdx + 1]?.stepId ?? null;
  }

  /**
   * Get the previous active step ID before the given step.
   * Returns null if current step is the first active step.
   * @param {string} currentStepId - Current step ID
   * @returns {string|null} Previous step ID, or null if at beginning
   */
  getPreviousActiveStepId(currentStepId) {
    const currentIdx = this.steps.findIndex(s => s.stepId === currentStepId);
    if (currentIdx <= 0) {
      return null;
    }
    return this.steps[currentIdx - 1]?.stepId ?? null;
  }

  /**
   * Check if forward navigation is allowed from the given step.
   * Blocks only on error-level issues, allows warnings/caution.
   * @param {string} stepId - Step to check
   * @returns {boolean} true if can navigate forward
   */
  canNavigateForward(stepId) {
    const plugin = this.stepPlugins.get(stepId);
    if (!plugin) {
      return false;
    }

    // Only errors block forward navigation
    // Warnings/caution allow progress
    const blockingIssues = plugin.getBlockingIssues?.() ?? [];
    return blockingIssues.length === 0;
  }

  /**
   * Check if backward navigation is allowed from the given step.
   * Backward navigation is always allowed (no validation blocking).
   * @param {string} stepId - Step to check
   * @returns {boolean} true if can navigate backward (always true unless at start)
   */
  canNavigateBackward(stepId) {
    const currentIdx = this.steps.findIndex(s => s.stepId === stepId);
    // Can always go back unless at the beginning
    return currentIdx > 0;
  }

  /**
   * Get the current step ID.
   * @returns {string|null} Current step ID, or null if no current step
   */
  getCurrentStepId() {
    return this.steps[this.currentStepIndex]?.stepId ?? null;
  }

  /**
   * Get the index of a step by ID.
   * @param {string} stepId - Step ID
   * @returns {number} Index, or -1 if not found
   */
  getStepIndex(stepId) {
    return this.steps.findIndex(s => s.stepId === stepId);
  }

  /**
   * Repair current step if it's no longer valid.
   * Called when active steps change (mid-session unlock/lock).
   * Ensures currentStepIndex always points to a valid active step.
   * @returns {boolean} true if repair was needed, false if no repair needed
   * @private
   */
  _repairCurrentStep() {
    const currentStepId = this.getCurrentStepId();

    // If current step still exists, no repair needed
    if (currentStepId && this.getStepIndex(currentStepId) >= 0) {
      return false;
    }

    // Current step is gone — find a valid replacement
    let newIndex = -1;

    // Try next active step
    if (this.currentStepIndex < this.steps.length) {
      newIndex = this.currentStepIndex;
    }
    // Try previous active step
    else if (this.currentStepIndex > 0) {
      newIndex = this.currentStepIndex - 1;
    }
    // Fallback to first active step (should always exist)
    else if (this.steps.length > 0) {
      newIndex = 0;
    }

    if (newIndex >= 0) {
      swseLogger.warn(
        `[ProgressionShell] Current step became invalid; repairing to ${this.steps[newIndex]?.stepId}`,
        { previousStepId: currentStepId, newStepId: this.steps[newIndex]?.stepId }
      );
      this.currentStepIndex = newIndex;
      return true;
    }

    // No valid step found (should not happen)
    swseLogger.error('[ProgressionShell] Cannot repair current step — no valid active steps!');
    this.currentStepIndex = 0;
    return true;
  }

  /**
   * PHASE 3: Render/job-scoped memoization for _evaluateStepStatus().
   *
   * The canonical evaluator itself calls several plugin contracts
   * (validate/getBlockingIssues/getWarnings/getRemainingPicks/getSelection)
   * per visited step — not free. Within a single structural render or a
   * single scheduler job, the same step can otherwise be asked for more
   * than once (completed-step normalization followed by the stepProgress
   * build; a structural context asking for stepProgress and then a second
   * independent pass for something else). This returns a small evaluator
   * whose cache lives ONLY in this closure — nothing is attached to the
   * shell instance, so it cannot outlive the render/job that created it and
   * there is no cross-render invalidation problem to solve.
   *
   * Deliberately NOT here: a persistent status-cache field on the shell
   * instance, any revision-keyed invalidation, or reuse across scheduler
   * jobs. Call this again to get a fresh, empty evaluator for the next
   * render/job.
   * @returns {{get(stepId: string, stepIndex: number): Object, getAll(): Array<Object>}}
   * @private
   */
  _createStepStatusEvaluator() {
    const cache = new Map();
    const get = (stepId, stepIndex) => {
      const key = `${stepIndex}:${stepId}`;
      if (!cache.has(key)) {
        cache.set(key, this._evaluateStepStatus(stepId, stepIndex));
      }
      return cache.get(key);
    };
    return {
      get,
      getAll: () => this.steps.map((descriptor, index) => get(descriptor.stepId, index)),
    };
  }

  /**
   * Evaluate canonical status for a step.
   * Status is determined by: visited, completion, validation, staleness.
   *
   * Canonical states (in precedence order):
   * - error: has blocking issues
   * - caution: has warnings or is stale
   * - complete: visited, no remaining choices, no issues
   * - in_progress: visited, but still has required choices
   * - neutral: visible but not yet visited
   *
   * Callers that need this step's status MORE THAN ONCE within one
   * render/job (structural _prepareContext, a scoped 'progress' update, ...)
   * should go through _createStepStatusEvaluator() instead of calling this
   * directly, so the (validate/getBlockingIssues/getWarnings/
   * getRemainingPicks/getSelection) contracts run at most once per step.
   * Action-boundary callers that need a guaranteed-live result at the exact
   * instant of a mutation (_markStepCompleted) call this directly on
   * purpose — that is correctness, not a missed optimization.
   *
   * @param {string} stepId - Step ID to evaluate
   * @param {number} stepIndex - Current index of step in this.steps
   * @returns {Object} Status object with canonical properties
   * @private
   */
  _evaluateStepStatus(stepId, stepIndex) {
    const descriptor = this.steps[stepIndex];
    const plugin = this.stepPlugins.get(stepId);
    const isVisible = stepIndex < this.steps.length;
    const visitedIds = Array.isArray(this.progressionSession?.visitedStepIds) ? this.progressionSession.visitedStepIds : [];
    const isVisited = visitedIds.includes(stepId);
    const isCurrent = stepIndex === this.currentStepIndex;
    const hasSelection = this._hasCommittedSelectionForStep(stepId, plugin);

    // Only visited steps can have completion/error/caution status
    if (!isVisible) {
      return { canonical: 'absent', isVisible: false, isVisited, isCurrent, hasSelection };
    }

    if (!isVisited) {
      return { canonical: 'neutral', isVisible, isVisited, isCurrent, hasSelection };
    }

    // Visited step — evaluate completion + validity.
    // IMPORTANT: a step is complete only after the player has entered it and
    // its remaining required selection count is zero. Many steps return a
    // getRemainingPicks() row even when count=0, so array length alone is not
    // a valid completion test.
    const validation = plugin?.validate?.() ?? { isValid: true, errors: [], warnings: [] };
    const blockingIssues = plugin?.getBlockingIssues?.() ?? [];
    const warnings = plugin?.getWarnings?.() ?? [];
    const remainingChoices = plugin?.getRemainingPicks?.() ?? [];
    const remainingChoiceCount = this._remainingChoiceCount(remainingChoices);
    let selectionState = null;
    try {
      selectionState = plugin?.getSelection?.(this) ?? null;
    } catch (_err) {
      selectionState = null;
    }

    const hasErrors = blockingIssues.length > 0 || validation.errors?.length > 0;
    const selectionIncomplete = selectionState?.isComplete === false;
    const hasWarnings = warnings.length > 0 || validation.warnings?.length > 0;
    const isStale = this.progressionSession.invalidatedStepIds.includes(stepId);
    const hasRequiredChoices = remainingChoiceCount > 0;

    // State precedence: error > caution > complete > in_progress > neutral
    if (hasErrors) {
      return {
        canonical: 'error',
        isVisible,
        isVisited,
        isCurrent,
        hasSelection,
        errors: blockingIssues.length > 0 ? blockingIssues : validation.errors,
      };
    }

    if (hasWarnings || isStale) {
      return {
        canonical: 'caution',
        isVisible,
        isVisited,
        isCurrent,
        hasSelection,
        warnings: warnings.length > 0 ? warnings : validation.warnings,
        isStale,
      };
    }

    if (isVisited && hasRequiredChoices) {
      return {
        canonical: 'in_progress',
        isVisible,
        isVisited,
        isCurrent,
        hasSelection,
        remainingChoices,
        remainingChoiceCount,
      };
    }

    const selectionExplicitlyComplete = selectionState?.isComplete === true;
    const selectionStateIsSilent = selectionState === null || selectionState === undefined || selectionState?.isComplete === undefined;
    const selectionSatisfied = selectionExplicitlyComplete || selectionStateIsSilent;

    if (isVisited && !hasRequiredChoices && !hasErrors && !selectionIncomplete && selectionSatisfied) {
      return {
        canonical: 'complete',
        isVisible,
        isVisited,
        isCurrent,
        hasSelection,
        remainingChoiceCount,
      };
    }

    // Fallback: visited but not complete because validation did not pass.
    return {
      canonical: 'in_progress',
      isVisible,
      isVisited,
      isCurrent,
      hasSelection,
      remainingChoices,
      remainingChoiceCount,
    };
  }

  // ---------------------------------------------------------------------------
  // Step-scoped Auto-Advance
  // ---------------------------------------------------------------------------

  _cancelAutoAdvance(reason = 'cancelled') {
    if (this._autoAdvanceTimer) {
      clearTimeout(this._autoAdvanceTimer);
      this._autoAdvanceTimer = null;
    }
    this._autoAdvanceToken += 1;
    if (this._autoAdvanceNotice) {
      swseLogger.debug('[ProgressionShell] Auto-advance cancelled', { reason, stepId: this._autoAdvanceNotice.stepId });
    }
    this._autoAdvanceNotice = null;
  }

  _getAutoAdvanceReadiness(plugin, { stepId = null } = {}) {
    if (!plugin || this.isProcessing) return { ready: false, reason: 'no-plugin-or-processing' };
    if (this._navigationInFlight || this._stepHydrating) return { ready: false, reason: 'navigation-in-flight' };
    { const hydration = plugin.getHydrationState?.(); if (hydration?.state && hydration.state !== 'ready') return { ready: false, reason: 'step-not-hydrated' }; }

    let config = null;
    try {
      config = plugin.getAutoAdvanceConfig?.(this) ?? { enabled: false };
    } catch (err) {
      swseLogger.warn('[ProgressionShell] getAutoAdvanceConfig failed', { stepId, err });
      return { ready: false, reason: 'config-error' };
    }

    if (!config?.enabled) return { ready: false, reason: 'disabled' };
    if (this.currentStepIndex >= this.steps.length - 1) return { ready: false, reason: 'last-step' };

    try {
      const blockingIssues = plugin.getBlockingIssues?.(this) ?? [];
      if (blockingIssues.length > 0) {
        return { ready: false, reason: 'blocking-issues', blockingIssues };
      }
    } catch (err) {
      swseLogger.warn('[ProgressionShell] Auto-advance blocking check failed', { stepId, err });
      return { ready: false, reason: 'blocking-check-error' };
    }

    try {
      const validation = plugin.validate?.(this) ?? { isValid: true, errors: [] };
      if (Array.isArray(validation?.errors) && validation.errors.length > 0) {
        return { ready: false, reason: 'validation-errors', errors: validation.errors };
      }
      if (validation?.isValid === false) return { ready: false, reason: 'validation-invalid' };
    } catch (err) {
      swseLogger.warn('[ProgressionShell] Auto-advance validation check failed', { stepId, err });
      return { ready: false, reason: 'validation-error' };
    }

    try {
      const selection = plugin.getSelection?.(this) ?? null;
      // Many legacy-but-valid steps do not expose getSelection(). Treat the
      // absence of an explicit selection contract as silent and let the
      // remaining-picks/validation gates below decide readiness.  Only an
      // explicit isComplete:false blocks auto-advance.
      if (selection?.isComplete === false) {
        return { ready: false, reason: 'selection-incomplete', selection };
      }
    } catch (err) {
      swseLogger.warn('[ProgressionShell] Auto-advance selection check failed', { stepId, err });
      return { ready: false, reason: 'selection-error' };
    }

    const requireNoRemainingPicks = config.requireNoRemainingPicks !== false;
    if (requireNoRemainingPicks) {
      try {
        const remainingPicks = plugin.getRemainingPicks?.(this) ?? [];
        const positiveRequired = remainingPicks.filter((pick) => {
          const count = Math.max(0, Number(pick?.count || 0));
          return count > 0;
        });
        if (positiveRequired.length > 0) {
          return { ready: false, reason: 'remaining-picks', remainingPicks: positiveRequired };
        }
      } catch (err) {
        swseLogger.warn('[ProgressionShell] Auto-advance remaining-picks check failed', { stepId, err });
        return { ready: false, reason: 'remaining-check-error' };
      }
    }

    return { ready: true, config };
  }

  _shouldScheduleAutoAdvanceForAction(actionName) {
    const commitActions = new Set([
      'skill-train',
      'select-language',
      'add-language',
      'add-custom-language',
      'attribute-lock',
      'confirm-droid-build',
      'survey-finish',
      'select-species-variant',
      'confirm-near-human',
    ]);
    return commitActions.has(String(actionName || ''));
  }

  async _maybeScheduleAutoAdvance({ source = 'interaction', event = null } = {}) {
    const descriptor = this.steps[this.currentStepIndex];
    const stepId = descriptor?.stepId || null;
    const plugin = this.stepPlugins.get(stepId);
    const readiness = this._getAutoAdvanceReadiness(plugin, { stepId });

    if (!readiness.ready) {
      this._cancelAutoAdvance(`not-ready:${readiness.reason}`);
      return false;
    }

    if (this._singleStepMode === true && this._inlineSurfaceAdapter?._completeSingleStepSelection) {
      swseLogger.debug('[ProgressionShell] Completing one-off sheet selection instead of advancing level-up flow', { stepId, source });
      await this._inlineSurfaceAdapter._completeSingleStepSelection(event, null);
      return true;
    }

    const configuredDelay = Number(readiness.config?.delayMs ?? 0);
    const delayMs = Number.isFinite(configuredDelay) ? Math.max(0, configuredDelay) : 0;
    const token = ++this._autoAdvanceToken;
    if (this._autoAdvanceTimer) clearTimeout(this._autoAdvanceTimer);

    const advance = async () => {
      this._autoAdvanceTimer = null;
      if (token !== this._autoAdvanceToken) return;
      if (this.steps[this.currentStepIndex]?.stepId !== stepId) return;

      const latestPlugin = this.stepPlugins.get(stepId);
      const latestReadiness = this._getAutoAdvanceReadiness(latestPlugin, { stepId });
      if (!latestReadiness.ready) {
        this._autoAdvanceNotice = null;
        this.requestRender?.({ preserveScroll: true, reason: `auto-advance-cancelled:${stepId}` });
        return;
      }

      this._autoAdvanceNotice = null;
      swseLogger.debug('[ProgressionShell] Auto-advancing completed step', { stepId, source });
      await this._onNextStep(event, null);
    };

    if (delayMs <= 0) {
      this._autoAdvanceNotice = null;
      swseLogger.debug('[ProgressionShell] Auto-advancing immediately', { stepId, source });
      await advance();
      return true;
    }

    this._autoAdvanceNotice = {
      stepId,
      source,
      text: readiness.config?.statusText || 'Selection complete — advancing…',
    };

    swseLogger.debug('[ProgressionShell] Auto-advance scheduled', { stepId, source, delayMs });
    this.requestRender?.({ preserveScroll: true, reason: `auto-advance-scheduled:${stepId}` });

    this._autoAdvanceTimer = setTimeout(advance, delayMs);

    return true;
  }

  // ---------------------------------------------------------------------------
  // Navigation Actions
  // ---------------------------------------------------------------------------

  /**
   * Jump backward to a completed step via a footer step-chip click.
   * Forward navigation is blocked (chips for future steps are disabled).
   * @param {PointerEvent} event
   * @param {HTMLElement} target — the step chip button
   */
  async _onJumpStep(event, target) {
    this._cancelAutoAdvance('jump-step');
    if (this.isProcessing) return;
    const stepId = target?.dataset?.stepId;
    if (!stepId) return;
    const stepIndex = this.steps.findIndex(d => d.stepId === stepId);
    if (stepIndex < 0 || stepIndex >= this.currentStepIndex) return; // can only go back
    await this.navigateToStep(stepIndex, { source: 'footer-chip' });
  }

  /**
   * Navigation single-flight. A second Next/Back while a transition (or the destination step's asynchronous hydration) is still running is
   * REJECTED, never queued: `currentStepIndex` moves to the destination before its `onStepEnter` finishes, so a stale duplicate request would
   * otherwise evaluate the destination step's blocking issues against its un-hydrated defaults and skip a mandatory selection.
   */
  _beginNavigation(kind) {
    if (this._navigationInFlight || this._stepHydrating) {
      swseLogger.debug('[ProgressionShell] Navigation request rejected (transition in flight)', {
        kind, inFlight: !!this._navigationInFlight, hydrating: !!this._stepHydrating, stepId: this.steps?.[this.currentStepIndex]?.stepId ?? null,
      });
      return false;
    }
    this._navigationInFlight = kind;
    return true;
  }

  async _onNextStep(event, target) {
    if (target) this._cancelAutoAdvance('manual-next');
    if (this.isProcessing) return;
    if (!this._beginNavigation('next')) return;
    try {
      return await this._onNextStepImpl(event, target);
    } finally {
      this._navigationInFlight = null;
    }
  }

  async _onNextStepImpl(event, target) {
    if (this.currentStepIndex >= this.steps.length - 1) {
      await this._onConfirmStep(event, target);
      return;
    }

    const currentDescriptor = this.steps[this.currentStepIndex];
    const currentPlugin = this.stepPlugins.get(currentDescriptor?.stepId);

    if (currentPlugin) {
      let blockingIssues = [];
      try {
        // Pending / failed hydration is a block of its own: "not loaded yet" must never read as "nothing to choose".
        const hydration = currentPlugin.getHydrationState?.();
        if (hydration && hydration.state && hydration.state !== 'ready') {
          ui.notifications.warn(hydration.message || 'This step is still loading its choices. Please wait or retry.');
          return;
        }
        blockingIssues = currentPlugin.getBlockingIssues?.() ?? [];
      } catch (err) {
        swseLogger.error(`[ProgressionShell] getBlockingIssues failed for ${currentDescriptor?.stepId}:`, err);
        blockingIssues = ['This step could not be validated. Please try again.'];
      }
      if (blockingIssues.length > 0) {
        ui.notifications.warn(blockingIssues[0]);
        return;
      }
      // Optional step hook: a step may confirm or settle its own state before the player leaves it forward
      // (e.g. the Mentor Survey asks before skipping an unfinished interview). false keeps the player on the step.
      if (typeof currentPlugin.beforeAdvance === 'function') {
        let proceed = false;
        try { proceed = (await currentPlugin.beforeAdvance(this)) !== false; } catch (err) {
          swseLogger.error(`[ProgressionShell] beforeAdvance failed for ${currentDescriptor?.stepId}:`, err);
          proceed = false;
        }
        if (!proceed) return;
      }
      await currentPlugin.onStepExit(this, { direction: 'forward' });
      this._syncLegacyCommittedSelectionsFromSession();
      this._markStepCompleted(currentDescriptor?.stepId);

      // Phase 3: Auto-save checkpoint after step exit (chargen only)
      if (this.checkpointEnabled && currentDescriptor?.stepId) {
        const saved = await ChargenPersistence.saveCheckpoint(this, currentDescriptor.stepId);
        if (saved) {
          this.lastCheckpointStepId = currentDescriptor.stepId;
        }
      }
    }

    // Auto-skip to next applicable step
    const nextApplicableIndex = this._findNextApplicableStep(this.currentStepIndex + 1);
    if (nextApplicableIndex < 0) {
      // No more applicable steps — proceed to confirmation
      await this._onConfirmStep(event, target);
      return;
    }

    const entered = await this._activateStep(nextApplicableIndex, {
      source: 'next-step',
      restoreIndex: this.currentStepIndex,
    });
    if (!entered) {
      return;
    }

    void this._persistSessionSnapshot(this.progressionSession.currentStepId);
    this.requestRender({ preserveScroll: false, reason: 'step-navigation', structural: true, force: true });
  }

  async _onPreviousStep(event, target) {
    this._cancelAutoAdvance('previous-step');
    if (!this._beginNavigation('previous')) return;
    try {
      return await this._onPreviousStepImpl(event, target);
    } finally {
      this._navigationInFlight = null;
    }
  }

  async _onPreviousStepImpl(event, target) {
    // Prevent back-navigation past first step
    if (this.currentStepIndex <= 0) {
      swseLogger.log('[ProgressionShell] Back-navigation blocked at first active step');
      return;
    }

    // Call onStepExit with backward direction before navigating
    const currentDescriptor = this.steps[this.currentStepIndex];
    const currentPlugin = this.stepPlugins.get(currentDescriptor?.stepId);
    if (currentPlugin) {
      try {
        await currentPlugin.onStepExit(this, { direction: 'backward' });
        this._syncLegacyCommittedSelectionsFromSession();
      } catch (err) {
        swseLogger.warn('[ProgressionShell] Error in backward step exit:', err);
      }
    }

    // Auto-skip to previous applicable step (no floor; always allow back to step 0)
    const prevApplicableIndex = this._findPreviousApplicableStep(this.currentStepIndex - 1, 0);
    if (prevApplicableIndex < 0) {
      swseLogger.log(`[ProgressionShell] No applicable previous step found; staying at current step`);
      return;
    }

    const entered = await this._activateStep(prevApplicableIndex, {
      source: 'previous-step',
      restoreIndex: this.currentStepIndex,
    });
    if (!entered) {
      return;
    }

    void this._persistSessionSnapshot(this.progressionSession.currentStepId);
    this.requestRender({ preserveScroll: false, reason: 'step-navigation', structural: true, force: true });
  }

  async _onConfirmStep(event, target) {
    this._cancelAutoAdvance('confirm-step');
    if (this.isProcessing) return;

    swseLogger.info('ProgressionShell._onConfirmStep: Confirm button clicked', {
      mode: this.mode,
      currentStep: this.steps[this.currentStepIndex]?.stepId,
    });

    // Delegate to finalizer — do NOT mutate actor directly
    await this._onFinalizeProgression();
  }

  /**
   * Finalization gateway — single seam to ActorEngine.
   *
   * This is the narrow bridge from UI to governance layer.
   * All progression mutations flow through here.
   */
  async _onFinalizeProgression() {
    if (this.isProcessing) return;

    try {
      this.isProcessing = true;

      swseLogger.log('[ProgressionShell] Finalization initiated', {
        mode: this.mode,
        actorId: this.actor?.id || 'unknown',
        selectionsCount: this.committedSelections.size,
      });

      // PHASE 4 STEP 4 / PHASE 4.1: sync the current step's DOM into the
      // canonical session and validate BEFORE anything durability- or
      // finalization-related runs. syncFromDom() can call
      // progressionSession.commitSelection(...) (e.g. SummaryStep committing
      // an edited name), which is the actual final canonical draft — the
      // flush below must persist THIS, not whatever was queued before it.
      const currentDescriptor = this.steps[this.currentStepIndex];
      if (currentDescriptor) {
        const currentPlugin = this.stepPlugins.get(currentDescriptor.stepId);
        if (currentPlugin && typeof currentPlugin.syncFromDom === 'function') {
          try {
            currentPlugin.syncFromDom(this);
          } catch (syncErr) {
            swseLogger.warn('[ProgressionShell] Failed to sync current step DOM before final validation', syncErr);
          }
        }
        if (currentPlugin && typeof currentPlugin.validate === 'function') {
          const validation = currentPlugin.validate(this);
          if (validation.errors && validation.errors.length > 0) {
            // Blocking errors prevent finalization
            swseLogger.warn('[ProgressionShell] Finalization blocked by validation errors:', validation.errors);
            ui.notifications.error(`Cannot finish: ${validation.errors[0]}`);
            this.isProcessing = false;
            return;
          }
        }
      }

      // PERSISTENCE BOUNDARY + DURABILITY BOUNDARY (see progression-actor-persistence.js):
      // a brand-new creation runs on a transient, unsaved actor. The world actor is created
      // exactly once, after validation and before the mutation plan, so abandoned drafts are
      // never persisted. Then PHASE 4.1: the just-synced canonical state is flushed BEFORE
      // the irreversible finalizer mutation (write-behind autosaves may still be queued; if
      // the drain reports the write did not durably land, finalization MUST NOT proceed).
      // Cleanup of an actor this attempt created is decided from what is known: removed
      // when the finalizer was never dispatched or definitely did not commit; kept when the
      // outcome is committed, indeterminate, partial or unknown.
      const lifecycle = await runFinalizationWithDraftLifecycle({
        actor: this.actor,
        onActorChanged: (next) => {
          this.actor = next;
          if (this.progressionSession) this.progressionSession.actorId = next?.id ?? null;
        },
        flush: async (activeActor) => {
          if (!activeActor || !this.persistenceEnabled) return true;
          return SessionStorage.flushSession(activeActor, this.mode);
        },
        dispatch: async (activeActor) => {
          // Prepare session state for finalizer
          // PHASE 1: Pass canonical progressionSession (required, not optional)
          const sessionState = {
            mode: this.mode,
            actor: activeActor,
            progressionSession: this.progressionSession,  // CANONICAL — required by finalizer
            committedSelections: this.committedSelections, // Legacy compat (finalizer ignores)
            steps: this.steps,
            stepData: this.stepData,
            mentor: this.mentor,
            // D-10: the canonical ProgressionSession id is the only session identity. It is never read from the DOM and never
            // replaced by a placeholder; the finalizer refuses a missing id.
            sessionId: this.progressionSession?.sessionId || null,
          };

          // Hand to finalizer (not direct actor.update()). Single-step mode uses the same
          // finalizer seam, scoped to the current vertebra instead of the whole spine.
          return this._singleStepMode === true
            ? await ProgressionFinalizer.finalizeSingleStep(sessionState, activeActor, {
                domain: this._singleStepDomain || ProgressionFinalizer.singleStepDomainForStep?.(currentDescriptor?.stepId),
                stepId: currentDescriptor?.stepId || null,
                job: this._singleStepJob || null,
                storeConstructionToken: this._storeConstructionToken || null,
              })
            : await ProgressionFinalizer.finalize(sessionState, activeActor);
        },
      });

      if (lifecycle.phase === 'materialize-failed') {
        swseLogger.error('[ProgressionShell] Could not create the world actor for this progression', lifecycle.error);
        ui.notifications.error('Could not create the actor. Nothing was saved; please try again.');
        return;
      }
      if (lifecycle.phase === 'flush-failed') {
        swseLogger.error('[ProgressionShell] Aborting finalization: latest progression state could not be durably saved');
        ui.notifications.error('Could not save your latest progression state. Please try again before finishing.');
        return;
      }
      if (lifecycle.phase === 'dispatch-threw') throw lifecycle.error;

      const result = lifecycle.result;
      if (result.success) {
        swseLogger.log('[ProgressionShell] Finalization successful');
        ui.notifications.info(result.message || (this._singleStepMode === true ? 'Progression choice resolved.' : 'Character progression complete!'));

        // Phase 3: Clear checkpoints after successful finalization
        await this.clearCheckpoints();

        // Inline holopad mode: return the hosting character sheet to the real
        // character sheet surface. This makes Confirm feel like a completed
        // handoff instead of leaving the player in a dead progression screen.
        if (this._embeddedInHolopad && this._inlineSurfaceAdapter?.completeAndReturnToSheet) {
          await this._inlineSurfaceAdapter.completeAndReturnToSheet({ sheetAnchor: result.sheetAnchor || null });
          return;
        }

        await this.close();
        const sheet = this.actor?.sheet;
        if (sheet) {
          try {
            if (sheet.minimized && typeof sheet.maximize === 'function') {
              await sheet.maximize();
            }
            if (typeof sheet.returnToSheet === 'function') {
              await sheet.returnToSheet();
            } else {
              sheet.render(true);
            }
          } catch (sheetErr) {
            swseLogger.warn('[ProgressionShell] Failed to re-open actor sheet after finalization', sheetErr);
          }
        }
      } else {
        swseLogger.error('[ProgressionShell] Finalization failed', result.error);
        ui.notifications.error(`Progression failed: ${result.error}`);
        // A refused finalization names the step to fix (unfinished chargen, or an over-budget selection): take the player there.
        // No actor mutation has occurred and the draft is kept.
        if ((result.chargenIncomplete || result.selectionRefused) && result.firstStepId) {
          const index = this.steps.findIndex((d) => d.stepId === result.firstStepId);
          if (index >= 0 && index !== this.currentStepIndex) {
            try { await this.navigateToStep(index, { source: 'finalize-refused' }); } catch (navErr) { swseLogger.warn('[ProgressionShell] Could not navigate to the unfinished step', navErr); }
          }
        }
      }
    } catch (error) {
      swseLogger.error('[ProgressionShell._onFinalizeProgression] Unexpected error', error);
      ui.notifications.error('An unexpected error occurred during finalization.');
    } finally {
      this.isProcessing = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Shell UI Toggles
  // ---------------------------------------------------------------------------

  async _onToggleMentor(event, target) {
    event?.preventDefault();
    await this.mentorRail.toggle();
  }

  async _onToggleProgressRail(event, target) {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    this.progressRailCollapsed = !this.progressRailCollapsed;
    await game?.user?.setFlag?.('foundryvtt-swse', 'progressRailCollapsed', this.progressRailCollapsed);
    // A user interaction goes through the scheduler like every other one, so a
    // double-click cannot produce two full repaints.
    return this.requestRender({ preserveScroll: true, reason: 'toggle-progress-rail', structural: true, force: true });
  }

  async _onToggleUtilityBar(event, target) {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    await this.utilityBar.toggle();
  }

  async _onToggleSummaryPanel(event, target) {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    this.summaryPanelCollapsed = !this.summaryPanelCollapsed;
    await game?.user?.setFlag?.('foundryvtt-swse', 'summaryPanelCollapsed', this.summaryPanelCollapsed);
    // A user interaction goes through the scheduler like every other one, so a
    // double-click cannot produce two full repaints.
    return this.requestRender({ preserveScroll: true, reason: 'toggle-summary-panel', structural: true, force: true });
  }

  async _onAskMentor(event, target) {
    event?.preventDefault?.();
    const currentDescriptor = this.steps[this.currentStepIndex];
    const plugin = this.stepPlugins.get(currentDescriptor?.stepId);
    if (plugin && typeof plugin.onAskMentor === 'function') {
      await plugin.onAskMentor(this);
      return;
    }

    const fallback = plugin?.getMentorContext?.(this) || this.mentor?.currentDialogue || 'Ask what this choice means for your training.';
    this.mentorRecommendations?.presentAskMentor({
      text: fallback,
      mood: 'encouraging',
      stepId: this.steps[this.currentStepIndex]?.stepId ?? null,
    });
  }

  _onExitTree(event, target) {
    this.talentTreeStage = 'browser';
    this.requestRender({ preserveScroll: true, reason: 'shell-structural', structural: true });
  }

  // ---------------------------------------------------------------------------
  // Step Plugin Interaction Forwarding
  // ---------------------------------------------------------------------------

  _resolveInteractionItemId(target, event = null) {
    const element = target instanceof Element ? target : event?.target;
    if (!element || typeof element.closest !== 'function') {
      return { element, row: null, itemId: null, matchedAttribute: null };
    }

    const selector = [
      '[data-item-id]', '[data-feat-id]', '[data-language-id]', '[data-talent-id]',
      '[data-tree-id]', '[data-node-id]', '[data-skill]', '[data-skill-id]', '[data-skill-key]',
      '[data-power-id]', '[data-secret-id]', '[data-technique-id]', '[data-maneuver-id]',
      '[data-system-id]', '[data-class-id]', '[data-background-id]', '[data-species-id]',
      '[data-variant-id]', '[data-id]', '[data-key]', '[data-slug]',
    ].join(', ');

    const row = element.closest(selector);
    if (!row) {
      return { element, row: null, itemId: null, matchedAttribute: null };
    }

    const candidates = [
      ['itemId', 'data-item-id'],
      ['featId', 'data-feat-id'],
      ['languageId', 'data-language-id'],
      ['talentId', 'data-talent-id'],
      ['treeId', 'data-tree-id'],
      ['nodeId', 'data-node-id'],
      ['skill', 'data-skill'],
      ['skillId', 'data-skill-id'],
      ['skillKey', 'data-skill-key'],
      ['powerId', 'data-power-id'],
      ['secretId', 'data-secret-id'],
      ['techniqueId', 'data-technique-id'],
      ['maneuverId', 'data-maneuver-id'],
      ['systemId', 'data-system-id'],
      ['classId', 'data-class-id'],
      ['backgroundId', 'data-background-id'],
      ['speciesId', 'data-species-id'],
      ['variantId', 'data-variant-id'],
      ['id', 'data-id'],
      ['key', 'data-key'],
      ['slug', 'data-slug'],
    ];

    for (const [datasetKey, attributeName] of candidates) {
      const value = row.dataset?.[datasetKey];
      if (value) {
        return { element, row, itemId: value, matchedAttribute: attributeName };
      }
    }

    return { element, row, itemId: null, matchedAttribute: null };
  }

  async _onFocusItem(event, target) {
    event?.preventDefault?.();
    const captureInteractionScroll = () => this._captureProgressionScrollSnapshots();
    this._pendingScrollSnapshots = captureInteractionScroll();
    // [DEBUG] Click sequence tracking
    const clickNum = ProgressionDebugCapture.nextClickSequence();
    const stepId = this.steps[this.currentStepIndex]?.stepId;
    ProgressionDebugCapture.log('Progression Debug', `[Click #${clickNum}] _onFocusItem START`, {
      step: stepId,
      eventTarget: event?.target?.className?.slice(0, 40),
    });

    // Resolve the clicked row using the canonical data-item-id contract first,
    // but also tolerate legacy data-feat-id / data-language-id rows.
    const { element, row, itemId, matchedAttribute } = this._resolveInteractionItemId(target, event);

    // [DEBUG] Log resolved itemId
    ProgressionDebugCapture.log('Progression Debug', `[Click #${clickNum}] Resolved itemId`, {
      itemId,
      found: !!itemId,
      matchedAttribute,
      rowTag: row?.tagName,
    });

    // DIAGNOSTICS: Log click target details
    swseLogger.debug(`[ProgressionShell] _onFocusItem click on step "${stepId}"`, {
      eventTarget: event?.target?.tagName,
      eventTargetClass: event?.target?.className?.slice(0, 50),
      targetParam: target?.tagName ?? typeof target,
      elementValid: element instanceof Element,
    });

    if (!element || typeof element.closest !== 'function') {
      swseLogger.warn('[ProgressionShell] _onFocusItem: target is not a DOM element', {
        targetType: typeof element,
        hasClosest: typeof element?.closest,
      });
      return;
    }


    // DIAGNOSTICS: Log resolution details
    swseLogger.debug(`[ProgressionShell] _onFocusItem resolved`, {
      rowFound: !!row,
      rowTag: row?.tagName,
      itemId,
      matchedAttribute,
      dataAttributesPresent: Object.keys(row?.dataset ?? {}).slice(0, 5),
    });

    if (!itemId) {
      swseLogger.warn('[ProgressionShell] _onFocusItem: could not resolve focus row identity', {
        rowElement: row?.outerHTML?.slice(0, 100),
        matchedAttribute,
        ancestorChain: element?.closest?.('[data-item-id], [data-feat-id], [data-talent-id], [data-skill], [data-skill-id], [data-power-id]') ? 'found' : 'not found',
      });
      return;
    }

    const plugin = this.stepPlugins.get(stepId);
    if (plugin) {
      // [DEBUG] Log before delegating to plugin
      ProgressionDebugCapture.log('Progression Debug', `[Click #${clickNum}] Calling plugin.onItemFocused()`, {
        pluginClass: plugin.constructor.name,
        itemId,
      });

      swseLogger.debug(`[ProgressionShell] _onFocusItem calling plugin.onItemFocused(${itemId})`);

      try {
        this.renderScheduler.beginInteraction(`focus:${stepId}`);
        const focusResult = await this._withShellOwnedInteraction(
          () => this._withSuppressedLegacyMentorSpeech(() => plugin.onItemFocused(itemId, this))
        );

        // Update the detail rail for the newly focused item. Focus changes only
        // the details panel and the focused row's visual state — rebuilding the
        // work surface, rails, and footer here is what produced the render storm.
        //
        // A plugin may declare what it dirtied by returning
        // { handled, dirty: [...], structural } from onItemFocused(); anything
        // it already declared is merged into this one scheduled update rather
        // than causing a second pass.
        this._pendingScrollSnapshots = this._pendingScrollSnapshots?.length ? this._pendingScrollSnapshots : captureInteractionScroll();
        const declared = this._normalizePluginDirtyResult(focusResult);
        await this.requestRender({
          preserveScroll: true,
          reason: `focus-item:${stepId}`,
          regions: declared.structural ? null : [...new Set(['details', ...declared.regions])],
          structural: declared.structural,
        });

        // Focus is not normally recommendation-relevant — that is the whole
        // reason focusing a card does not re-run suggestion work. A plugin that
        // says otherwise (its focus genuinely changes the advice inputs) opts in.
        if (declared.recommendationRelevant) this.requestMentorRecommendation(`focus:${stepId}`);

        this.mentorChoiceReactions?.reactToInteraction({
          stepId,
          action: 'focus',
          actionName: 'focus-item',
          itemId,
          plugin,
          event,
          target: row || element,
        });

        ProgressionDebugCapture.log('Progression Debug', `[Click #${clickNum}] plugin.onItemFocused() completed`, {
          focusedItem_id: this.focusedItem?.id ?? '(null)',
          focusedItem_name: this.focusedItem?.name ?? '(null)',
        });
      } catch (focusErr) {
        ProgressionDebugCapture.log('Progression Debug', `[Click #${clickNum}] plugin.onItemFocused() threw`, {
          error: focusErr.message,
          stack: focusErr.stack?.split('\n').slice(0, 3).join(' | '),
        });
        throw focusErr; // Re-throw after logging
      }
    }
  }

  /**
   * Interpret an optional dirty-region contract returned by a step plugin.
   *
   * Plugins are not required to return anything — a plain undefined return keeps
   * the historical behavior (the shell decides the scope). When a plugin does
   * return `{ handled, dirty, structural }` the shell folds those regions into
   * the single scheduled update instead of issuing a second one.
   *
   * @param {*} result
   * @returns {{regions: string[], structural: boolean, handled: boolean}}
   * @private
   */
  _normalizePluginDirtyResult(result) {
    if (!result || typeof result !== 'object') {
      // No result at all: the plugin predates the contract. Legacy callbacks
      // only ever ran to completion on a successful mutation, so this must NOT
      // be read as "changed: false" — doing so would block every commit whose
      // plugin has not been migrated yet. `reported: false` tells the caller
      // the plugin made no claim either way.
      return {
        reported: false, regions: [], structural: false,
        handled: false, changed: true, recommendationRelevant: false, reason: null,
      };
    }

    // Canonical field is `dirty`. `regions` is read only so the plugins that
    // shipped with the older `{ changed, regions }` shape keep working during
    // migration — every in-tree plugin has been converted, and
    // tests/progression-render-scheduler-budgets.test.mjs fails the build if a
    // new one reintroduces it. Remove this branch once that risk is gone.
    const raw = Array.isArray(result.dirty) ? result.dirty
      : (result.dirty ? [result.dirty]
        : (Array.isArray(result.regions) ? result.regions : (result.regions ? [result.regions] : [])));

    const handled = result.handled === true || result.changed === true;
    return {
      reported: true,
      regions: raw.map(region => String(region || '').trim()).filter(Boolean),
      structural: result.structural === true,
      handled,
      // `handled` means "the plugin recognised this"; `changed` means
      // progression state actually mutated. Conflating them let a locked,
      // duplicate, over-budget or cancelled operation trigger a projection
      // rebuild, a mentor reaction, a recommendation request and auto-advance.
      //
      // Producers that predate the split only ever returned a result on a
      // successful mutation, so a missing `changed` is read as true; a producer
      // that says `changed: false` is believed.
      changed: result.changed === undefined ? handled : result.changed === true,
      recommendationRelevant: result.recommendationRelevant === true,
      reason: result.reason ?? null,
    };
  }

  async _onCommitItem(event, target) {
    event?.preventDefault?.();
    const captureInteractionScroll = () => this._captureProgressionScrollSnapshots();
    this._pendingScrollSnapshots = captureInteractionScroll();
    const { element, row, itemId, matchedAttribute } = this._resolveInteractionItemId(target, event);
    if (!element || typeof element.closest !== 'function') {
      swseLogger.warn('[ProgressionShell] _onCommitItem: target is not a DOM element');
      return;
    }

    if (!itemId) {
      swseLogger.warn('[ProgressionShell] _onCommitItem: could not resolve commit row identity', {
        rowElement: row?.outerHTML?.slice(0, 100),
        matchedAttribute,
      });
      return;
    }

    const stepId = this.steps[this.currentStepIndex]?.stepId;
    const plugin = this.stepPlugins.get(stepId);
    if (plugin) {
      this.renderScheduler.beginInteraction(`commit:${stepId}`);
      const commitResult = await this._withShellOwnedInteraction(
        () => this._withSuppressedLegacyMentorSpeech(() => plugin.onItemCommitted(itemId, this))
      );
      const declared = this._normalizePluginDirtyResult(commitResult);

      // A locked, duplicate, over-budget or cancelled commit is *handled* but
      // changed nothing. Rebuilding the projection, barking a reaction,
      // re-evaluating advice and auto-advancing for it treated a refusal as a
      // selection. Only a real mutation earns those.
      if (declared.reported && !declared.changed) {
        swseLogger.debug('[ProgressionShell] commit made no change', { stepId, itemId, reason: declared.reason });
        if (declared.regions.length || declared.structural) {
          await this.requestRender({
            preserveScroll: true,
            reason: 'commit-item:no-change',
            regions: declared.structural ? null : declared.regions,
            structural: declared.structural,
          });
        }
        return;
      }

      // Rebuild projection after selection committed to update selected rail
      this._rebuildProjection();
      this.mentorChoiceReactions?.reactToInteraction({
        stepId,
        action: 'commit',
        actionName: 'commit-item',
        itemId,
        plugin,
        event,
        target: row || element,
      });

      // A committed selection is a meaningful context change, so the mentor
      // re-evaluates. Not awaited: the player keeps control immediately.
      this.requestMentorRecommendation(`commit:${stepId}`);

      // Auto-advance is now intentionally immediate. Check it before repainting
      // the just-completed step so the UI does not feel like it lagged or ignored
      // the click. If the step is not ready, fall back to the normal local render.
      const advanced = await this._maybeScheduleAutoAdvance({ source: 'commit-item', event });
      if (!advanced) {
        await this.requestRender({
          preserveScroll: true,
          reason: 'commit-item',
          regions: declared.structural ? null : declared.regions,
          structural: declared.structural || declared.regions.length === 0,
        });
      }
    }
  }

  /**
   * PHASE 8: Handle quantity increment for force powers/maneuvers.
   */
  async _onIncrementQuantity(event, target) {
    const { element, row, itemId } = this._resolveInteractionItemId(target, event);
    if (!element || typeof element.closest !== 'function') {
      swseLogger.warn('[ProgressionShell] _onIncrementQuantity: target is not a DOM element');
      return;
    }

    if (!itemId) {
      swseLogger.warn('[ProgressionShell] _onIncrementQuantity: could not resolve item identity');
      return;
    }

    const stepId = this.steps[this.currentStepIndex]?.stepId;
    const plugin = this.stepPlugins.get(stepId);
    if (plugin?.onIncrementQuantity) {
      // Same ownership model as _onCommitItem: the shell begins the interaction,
      // the plugin mutates and reports, and the shell schedules the one update.
      this.renderScheduler.beginInteraction(`increment-quantity:${stepId}`);
      const result = await this._withShellOwnedInteraction(
        () => this._withSuppressedLegacyMentorSpeech(
          () => plugin.onIncrementQuantity(itemId, this, { render: false })
        )
      );
      const declared = this._normalizePluginDirtyResult(result);

      // A blocked quantity change (budget exhausted, already zero) is handled
      // but changed nothing. Reacting, re-evaluating advice, auto-advancing and
      // repainting for it treated a refusal as a selection.
      if (declared.reported && !declared.changed) {
        swseLogger.debug('[ProgressionShell] increment-quantity made no change', { itemId, reason: declared.reason });
        if (declared.regions.length || declared.structural) {
          await this.requestRender({
            preserveScroll: true,
            reason: 'increment-quantity:no-change',
            regions: declared.structural ? null : declared.regions,
            structural: declared.structural,
          });
        }
        return;
      }

      this._rebuildProjection();
      this.mentorChoiceReactions?.reactToInteraction({
        stepId,
        action: 'commit',
        actionName: 'increment-quantity',
        itemId,
        plugin,
        event,
        target: row || element,
      });
      this.requestMentorRecommendation(`commit:${stepId}`);
      const advanced = await this._maybeScheduleAutoAdvance({ source: 'increment-quantity', event });
      if (!advanced) {
        await this.requestRender({
          preserveScroll: true,
          reason: 'increment-quantity',
          regions: declared.structural ? null : declared.regions,
          structural: declared.structural || declared.regions.length === 0,
        });
      }
    }
  }

  /**
   * PHASE 8: Handle quantity decrement for force powers/maneuvers.
   */
  async _onDecrementQuantity(event, target) {
    const { element, row, itemId } = this._resolveInteractionItemId(target, event);
    if (!element || typeof element.closest !== 'function') {
      swseLogger.warn('[ProgressionShell] _onDecrementQuantity: target is not a DOM element');
      return;
    }

    if (!itemId) {
      swseLogger.warn('[ProgressionShell] _onDecrementQuantity: could not resolve item identity');
      return;
    }

    const stepId = this.steps[this.currentStepIndex]?.stepId;
    const plugin = this.stepPlugins.get(stepId);
    if (plugin?.onDecrementQuantity) {
      // Same ownership model as _onCommitItem: the shell begins the interaction,
      // the plugin mutates and reports, and the shell schedules the one update.
      this.renderScheduler.beginInteraction(`decrement-quantity:${stepId}`);
      const result = await this._withShellOwnedInteraction(
        () => this._withSuppressedLegacyMentorSpeech(
          () => plugin.onDecrementQuantity(itemId, this, { render: false })
        )
      );
      const declared = this._normalizePluginDirtyResult(result);

      // A blocked quantity change (budget exhausted, already zero) is handled
      // but changed nothing. Reacting, re-evaluating advice, auto-advancing and
      // repainting for it treated a refusal as a selection.
      if (declared.reported && !declared.changed) {
        swseLogger.debug('[ProgressionShell] decrement-quantity made no change', { itemId, reason: declared.reason });
        if (declared.regions.length || declared.structural) {
          await this.requestRender({
            preserveScroll: true,
            reason: 'decrement-quantity:no-change',
            regions: declared.structural ? null : declared.regions,
            structural: declared.structural,
          });
        }
        return;
      }

      this._rebuildProjection();
      this.mentorChoiceReactions?.reactToInteraction({
        stepId,
        action: 'uncommit',
        actionName: 'decrement-quantity',
        itemId,
        plugin,
        event,
        target: row || element,
      });
      this.requestMentorRecommendation(`commit:${stepId}`);
      this._cancelAutoAdvance('decrement-quantity');
      await this.requestRender({
        preserveScroll: true,
        reason: 'decrement-quantity',
        regions: declared.structural ? null : declared.regions,
        structural: declared.structural || declared.regions.length === 0,
      });
    }
  }

  async _onEnterNearHuman(event, target) {
    const plugin = this.stepPlugins.get(this.steps[this.currentStepIndex]?.stepId);
    if (plugin?.enterNearHumanMode) {
      await plugin.enterNearHumanMode(this);
    }
  }

  async _onConfirmNearHuman(event, target) {
    const plugin = this.stepPlugins.get(this.steps[this.currentStepIndex]?.stepId);
    if (plugin?.confirmNearHuman) {
      await plugin.confirmNearHuman(this);
      await this._maybeScheduleAutoAdvance({ source: 'confirm-near-human', event });
    }
  }

  async _onBackToSpecies(event, target) {
    this._cancelAutoAdvance('back-to-species');
    const plugin = this.stepPlugins.get(this.steps[this.currentStepIndex]?.stepId);
    if (plugin?.exitNearHumanMode) {
      await plugin.exitNearHumanMode(this);
    }
  }

  async _onRollCredits(event, target) {
    event?.preventDefault();
    const plugin = this.stepPlugins.get(this.steps[this.currentStepIndex]?.stepId);
    if (plugin?.rollCredits) {
      await plugin.rollCredits(this.actor, this);
      await this._maybeScheduleAutoAdvance({ source: 'roll-credits', event });
      this.requestRender({ preserveScroll: true, reason: 'shell-structural', structural: true });
    }
  }

  async _onUseMaxCredits(event, target) {
    event?.preventDefault();
    const plugin = this.stepPlugins.get(this.steps[this.currentStepIndex]?.stepId);
    if (plugin?.useMaximumCredits) {
      await plugin.useMaximumCredits(this.actor, this);
      await this._maybeScheduleAutoAdvance({ source: 'use-max-credits', event });
      this.requestRender({ preserveScroll: true, reason: 'shell-structural', structural: true });
    }
  }


  async _onUseAverageCredits(event, target) {
    event?.preventDefault();
    const plugin = this.stepPlugins.get(this.steps[this.currentStepIndex]?.stepId);
    if (plugin?.useAverageCredits) {
      await plugin.useAverageCredits(this.actor, this);
      await this._maybeScheduleAutoAdvance({ source: 'use-average-credits', event });
      this.requestRender({ preserveScroll: true, reason: 'shell-structural', structural: true });
    }
  }
  async _onRollHP(event, target) {
    event?.preventDefault();
    const plugin = this.stepPlugins.get(this.steps[this.currentStepIndex]?.stepId);
    if (plugin?.rollHPGain) {
      await plugin.rollHPGain(this.actor, this);
      await this._maybeScheduleAutoAdvance({ source: 'roll-hp', event });
      this.requestRender({ preserveScroll: true, reason: 'shell-structural', structural: true });
    }
  }

  async _onUseMaxHP(event, target) {
    event?.preventDefault();
    const plugin = this.stepPlugins.get(this.steps[this.currentStepIndex]?.stepId);
    if (plugin?.useMaximumHPGain) {
      await plugin.useMaximumHPGain(this.actor, this);
      await this._maybeScheduleAutoAdvance({ source: 'use-max-hp', event });
      this.requestRender({ preserveScroll: true, reason: 'shell-structural', structural: true });
    }
  }

  async _onEnterStore(event, target) {
    event?.preventDefault();
    const plugin = this.stepPlugins.get(this.steps[this.currentStepIndex]?.stepId);
    if (plugin?.enterStore) {
      await plugin.enterStore(this.actor, this);
      this.requestRender({ preserveScroll: true, reason: 'shell-structural', structural: true });
    }
  }

  async _onSkipStore(event, target) {
    event?.preventDefault();
    const plugin = this.stepPlugins.get(this.steps[this.currentStepIndex]?.stepId);
    if (plugin?.skipStore) {
      plugin.skipStore();
      this.requestRender({ preserveScroll: true, reason: 'shell-structural', structural: true });
    }
  }

  async _onStartOver(event, target) {
    event?.preventDefault();

    // Show confirmation dialog before destructive reset
    const confirmed = await this._confirmStartOver();
    if (!confirmed) return;

    try {
      this.progressionSession?.reset?.();
      this.buildIntent?.reset?.();
      this.committedSelections?.clear?.();
      this.focusedItem = null;
      this.focusedItemId = null;
      this.talentTreeStage = 'browser';
      await this.clearCheckpoints?.();
      await this.navigateToStep(0, { source: 'start-over' });
      this.requestRender({ preserveScroll: true, reason: 'shell-structural', structural: true });
    } catch (error) {
      swseLogger.error('[ProgressionShell._onStartOver] Failed to reset chargen session', error);
      ui.notifications.error('Unable to start over. See console for details.');
    }
  }

  /**
   * Show confirmation dialog for destructive Start Over action.
   * @returns {Promise<boolean>} - true if user confirms, false otherwise
   */
  async _confirmStartOver() {
    const confirmed = await SWSEDialogV2.confirm({
      title: 'Warning: Start Over?',
      content: `<p>Warning, doing this will send you back to the beginning and all of your progress will be lost. This is not recoverable. Continue?</p>`,
      defaultYes: false,
      yes: () => true,
      no: () => false
    });
    return confirmed === true;
  }

  /**
   * Generic step action handler — delegates to step plugin via event bubbling
   * Step plugins should attach their own event listeners in onDataReady()
   * @param {Event} event — the click event from the button
   * @param {HTMLElement} target — the clicked button element
   */
  async _onStepAction(event, target) {
    event?.preventDefault();
    event?.stopPropagation?.();
    event?.stopImmediatePropagation?.();
    const actionName = target?.dataset?.action;
    const stepId = this.steps[this.currentStepIndex]?.stepId;

    swseLogger.debug(`[ProgressionShell] Step action: ${actionName} on step ${stepId}`);

    const plugin = this.stepPlugins.get(stepId);
    if (plugin?.handleAction) {
      const handled = await this._withSuppressedLegacyMentorSpeech(() => plugin.handleAction(actionName, event, target, this));
      if (handled === true) {
        this.mentorChoiceReactions?.reactToInteraction({
          stepId,
          actionName,
          plugin,
          event,
          target,
        });
        if (this._shouldScheduleAutoAdvanceForAction(actionName)) {
          await this._maybeScheduleAutoAdvance({ source: `step-action:${actionName}`, event });
        } else if (/remove|untrain|reset|back|clear|toggle|focus|filter|search|sort|exit/i.test(String(actionName || ''))) {
          this._cancelAutoAdvance(`step-action:${actionName}`);
        }
        return;
      }
    }

    // Allow the event to bubble to the work-surface element where step plugins
    // have attached their own event listeners in onDataReady()
    const workSurface = this.element?.querySelector('[data-region="work-surface"]');
    if (workSurface && target) {
      // Create and dispatch a custom event that step plugins can listen for
      const customEvent = new CustomEvent('step-action', {
        detail: { actionName, originalEvent: event, target },
        bubbles: true,
        cancelable: true,
      });
      target.dispatchEvent(customEvent);
    }
  }

  // ---------------------------------------------------------------------------
  // Public API for Step Plugins
  // ---------------------------------------------------------------------------

  /**
   * Set the focused item (single-click, no commit).
   * Called by step plugins in onItemFocused().
   * @param {Object|null} item
   */
  setFocusedItem(item, { render = false } = {}) {
    this.focusedItem = item;
    if (render) return this.requestRender({ preserveScroll: true, reason: 'set-focused-item' });
    return this;
  }

  /**
   * Record a committed selection for a step.
   * Called by step plugins in onItemCommitted().
   * @param {string} stepId
   * @param {*} selection
   */
  async commitSelection(stepId, selection) {
    this.committedSelections.set(stepId, selection);

    // Track downstream invalidation from this commit
    this._trackDownstreamInvalidation(stepId);

    // After commitment, check if downstream steps have become non-applicable
    // and recompute the active step list if needed
    const stepsChanged = await this._recomputeActiveStepsIfNeeded();

    // When this runs inside a shell-orchestrated commit, the shell already
    // schedules exactly one repaint for the interaction. Requesting a second one
    // here left two render owners whose ordering depended on both landing in the
    // same animation frame — true most of the time, which is worse than never.
    if (!this.isShellOwnedInteraction()) {
      // A commit ordinarily dirties the item's own step content, the build
      // snapshot, the footer counters, and step-completion status — never
      // 'details' (nothing here changes what is focused). But if the active
      // step LIST itself was just rebuilt (a step unlocked/became
      // inapplicable), that's a structural change to the shell's own layout,
      // not a same-step content update, and must stay a full repaint.
      this.requestRender({
        preserveScroll: true,
        reason: `commit-selection:${stepId}`,
        regions: stepsChanged ? null : ['work-surface', 'summary', 'footer', 'progress'],
        structural: stepsChanged,
      });
    }
    void this._maybeScheduleAutoAdvance({ source: `commit-selection:${stepId}` });
  }

  /** True while the shell is orchestrating an interaction and owns its repaint. */
  isShellOwnedInteraction() {
    return (this._shellOwnedInteractionDepth ?? 0) > 0;
  }

  /**
   * Run a plugin callback with the shell declared as the render owner.
   *
   * Inside this, plugin helpers that would normally schedule their own repaint
   * (commitSelection) stand down, because the caller schedules the single update
   * for the whole interaction.
   * @template T
   * @param {() => (T|Promise<T>)} fn
   * @returns {Promise<T>}
   * @private
   */
  async _withShellOwnedInteraction(fn) {
    this._shellOwnedInteractionDepth = (this._shellOwnedInteractionDepth ?? 0) + 1;
    try {
      return await fn();
    } finally {
      this._shellOwnedInteractionDepth -= 1;
    }
  }

  /**
   * Preview and conditionally commit a selection.
   * Phase 2: Shows impact preview before committing.
   *
   * Step plugins that want to show impact previews should call this instead of commitSelection.
   * For steps that don't need previews, plugins can continue using commitSelection directly.
   *
   * @param {string} stepId - Step making the selection
   * @param {*} selection - Selection to commit
   * @param {Object} options - Optional settings
   * @param {string} options.label - Display label for the selection (e.g., "Human Spy")
   * @returns {Promise<boolean>} true if committed, false if cancelled
   */
  async previewAndCommitSelection(stepId, selection, options = {}) {
    try {
      // Compute preview of downstream impact
      const preview = await InvalidationPreview.computePreview(
        this.progressionSession,
        stepId,
        selection
      );

      // If preview shows affected steps, show confirmation dialog
      if (preview.affectedCount > 0) {
        const confirmed = await this._showPreviewConfirmationDialog(
          selection,
          preview,
          options
        );

        if (!confirmed) {
          swseLogger.debug('[ProgressionShell] User cancelled preview confirmation');
          return false;
        }
      }

      // Commit the selection
      await this.commitSelection(stepId, selection);
      return true;
    } catch (err) {
      swseLogger.error('[ProgressionShell] Error in previewAndCommitSelection:', err);
      ui?.notifications?.error?.('An error occurred while processing this selection.');
      return false;
    }
  }

  /**
   * Show preview confirmation dialog.
   * Phase 2: Pre-commit change preview.
   *
   * @param {Object} selection - Selection being committed
   * @param {Object} preview - Preview data from InvalidationPreview.computePreview
   * @param {Object} options - Display options
   * @returns {Promise<boolean>} true if user confirms, false if cancels
   * @private
   */
  async _showPreviewConfirmationDialog(selection, preview, options = {}) {
    const label = options.label || selection.name || 'this selection';
    const content = InvalidationPreview.formatPreviewForDialog(preview);

    const confirmed = await SWSEDialogV2.confirm({
      title: `Confirm: ${label}`,
      content: `
          <div style="margin-bottom: 1.5em;">
            <p><strong>Making this change will affect:</strong></p>
            ${content}
          </div>
          <p style="margin-top: 1.5em; padding-top: 1.5em; border-top: 1px solid #ccc;">
            Would you like to proceed?
          </p>
        `,
      defaultYes: true,
      yes: () => true,
      no: () => false
    });

    return confirmed === true;
  }

  /**
   * Track downstream invalidation when an upstream step changes.
   * Marks visited downstream steps as stale (caution) when prerequisites change.
   * @param {string} stepId - Step that was just committed
   * @private
   */
  _trackDownstreamInvalidation(stepId) {
    try {

      // Map step ID to node ID from registry
      const nodeId = Object.keys(PROGRESSION_NODE_REGISTRY).find(
        nid => PROGRESSION_NODE_REGISTRY[nid]?.stepId === stepId || nid === stepId
      );

      if (!nodeId) {
        return; // Step not found in registry, no invalidation to track
      }

      // Get invalidated nodes from registry
      const computer = new ActiveStepComputer();
      const invalidated = computer.getInvalidatedNodes(nodeId);

      // Mark visited downstream steps as stale
      for (const { nodeId: downstreamNodeId, behavior } of invalidated) {
        // Find the descriptor for this downstream node
        const descriptor = this.steps.find(d => d.stepId === downstreamNodeId || d.engineKey === downstreamNodeId);
        if (!descriptor) continue;

        // Only mark visited steps as stale (unvisited steps stay neutral)
        const isVisited = this.progressionSession.visitedStepIds.includes(descriptor.stepId);
        if (isVisited && behavior === InvalidationBehavior.DIRTY) {
          if (!this.progressionSession.invalidatedStepIds.includes(descriptor.stepId)) {
            this.progressionSession.invalidatedStepIds.push(descriptor.stepId);
            swseLogger.log(`[ProgressionShell] Marked step as stale due to upstream change`, {
              upstreamStep: stepId,
              downstreamStep: descriptor.stepId,
            });
          }
        }

        // If behavior is PURGE, also mark to purge from committedSelections
        if (behavior === InvalidationBehavior.PURGE) {
          this.committedSelections.delete(descriptor.stepId);
          swseLogger.log(`[ProgressionShell] Purged downstream selection due to upstream change`, {
            upstreamStep: stepId,
            downstreamStep: descriptor.stepId,
          });
        }
      }
    } catch (err) {
      swseLogger.warn(`[ProgressionShell] Error tracking downstream invalidation:`, err);
      // Continue without tracking on error (fail-safe)
    }
  }

  /**
   * Recompute active steps and validate current step is still applicable.
   * Rebuilds step list and repairs current step if needed.
   * Also tracks downstream invalidation based on upstream changes.
   * @private
   */
  async _recomputeActiveStepsIfNeeded() {
    try {
      // Get fresh list of active steps based on current session state
      const computer = new ActiveStepComputer();
      const newActiveNodeIds = await computer.computeActiveSteps(
        this.actor,
        this.mode,
        this.progressionSession,
        { subtype: this.progressionSession.subtype }
      );

      // Rebuild step list from new active nodes
      const { mapNodesToDescriptors } = await import('../registries/node-descriptor-mapper.js');
      const newDescriptors = mapNodesToDescriptors(newActiveNodeIds);

      // Filter hidden steps
      let newSteps = newDescriptors.filter(d => !d.isHidden);

      // If active-step recomputation would remove the step currently handling a
      // click, keep that descriptor until the user navigates away. This prevents
      // mid-commit step removal from jumping the shell to Summary.
      const currentStepIdBeforeRebuild = this.steps[this.currentStepIndex]?.stepId ?? null;
      if (currentStepIdBeforeRebuild && !newSteps.some(d => d.stepId === currentStepIdBeforeRebuild)) {
        const currentDescriptor = this.steps.find(d => d.stepId === currentStepIdBeforeRebuild);
        if (currentDescriptor) {
          const oldIndex = Math.max(0, this.steps.findIndex(d => d.stepId === currentStepIdBeforeRebuild));
          newSteps = [...newSteps];
          newSteps.splice(Math.min(oldIndex, newSteps.length), 0, currentDescriptor);
          swseLogger.warn('[ProgressionShell] Preserved current step during active-step recompute', {
            stepId: currentStepIdBeforeRebuild,
            reason: 'prevent-current-step-removal-during-commit',
          });
        }
      }

      // Update step list
      const oldStepIds = this.steps.map(s => s.stepId);
      const newStepIds = newSteps.map(s => s.stepId);

      // Only rebuild if there's an actual change
      if (JSON.stringify(oldStepIds) !== JSON.stringify(newStepIds)) {
        const previousPlugins = new Map(this.stepPlugins);

        // Rebuild the descriptor list, but preserve live plugin instances for
        // steps that remain active. A commit can unlock/reorder downstream
        // nodes while the current step is still handling the click. Replacing
        // that plugin mid-handler erases transient state such as
        // _committedClassId/_filteredClasses and can render the current view as
        // empty until the user backs out and re-enters the step.
        this.steps = newSteps;
        this.stepPlugins.clear();

        for (const descriptor of this.steps) {
          if (!descriptor.pluginClass) continue;

          const existing = previousPlugins.get(descriptor.stepId);
          if (existing && existing.constructor === descriptor.pluginClass) {
            existing._descriptor = descriptor;
            this.stepPlugins.set(descriptor.stepId, existing);
            continue;
          }

          try {
            this.stepPlugins.set(descriptor.stepId, new descriptor.pluginClass(descriptor));
          } catch (err) {
            swseLogger.error(`[ProgressionShell] Failed to rebuild plugin for ${descriptor.stepId}:`, err);
          }
        }

        // Preserve the user's current step by ID when the step still exists.
        // Index-only repair is not enough when conditional nodes are inserted or
        // removed before the current step.
        const preservedIndex = currentStepIdBeforeRebuild
          ? this.steps.findIndex(d => d.stepId === currentStepIdBeforeRebuild)
          : -1;
        if (preservedIndex >= 0) this.currentStepIndex = preservedIndex;
        else this._repairCurrentStep();

        swseLogger.log('[ProgressionShell] Rebuilt step list after recomputation', {
          oldCount: oldStepIds.length,
          newCount: newStepIds.length,
          added: newStepIds.filter(id => !oldStepIds.includes(id)),
          removed: oldStepIds.filter(id => !newStepIds.includes(id)),
          currentStepId: this.getCurrentStepId(),
          preservedStepId: currentStepIdBeforeRebuild,
        });
        return true;
      }
      return false;
    } catch (err) {
      swseLogger.warn(`[ProgressionShell] Error recomputing active steps:`, err);
      // Continue without recomputation on error (fail-safe)
      return false;
    }
  }

  /**
   * Get the committed selection for a step.
   * @param {string} stepId
   * @returns {*}
   */
  getCommittedSelection(stepId) {
    return this.committedSelections.get(stepId);
  }

  /**
   * Display a message via the mentor rail (AurebeshTranslator).
   * @param {string} text
   * @param {'neutral' | 'encouraging' | 'cautionary' | 'celebratory'} mood
   */
  speakMentor(text, mood = 'neutral') {
    // Mentor dialogue is DOM state, not render state. MentorRail writes it
    // straight into the live rail (aborting any line still animating), so a new
    // mentor line never rebuilds the work surface, details rail, or footer.
    this.mentor.mood = mood;
    this.mentorRecommendations?.presentGuidance({ text, mood });
  }

  /**
   * Enter talent tree Stage 2 (zoomed SVG graph).
   * @param {string} treeId
   */
  enterTalentTree(treeId) {
    this.talentTreeStage = 'graph';
    this.activeTalentTreeId = treeId;
    this.requestRender({ preserveScroll: true, reason: 'shell-structural', structural: true });
  }

  // ---------------------------------------------------------------------------
  // Global Validation (Phase 2)
  // ---------------------------------------------------------------------------

  /**
   * Validate the entire build state against global constraints.
   * Phase 2: Global Validation - Cross-step constraint checking
   *
   * @param {Object} options - Validation options
   *   - strict: boolean - Treat warnings as errors
   * @returns {Object} Validation result with errors, warnings, conflicts, suggestions
   */
  validateBuild(options = {}) {
    return GlobalValidator.validate(this, {
      mode: this.mode,
      ...options,
    });
  }

  /**
   * Check if build is valid for proceeding (has no blocking errors).
   * @returns {boolean}
   */
  isBuildValid() {
    const result = this.validateBuild();
    return result.isValid;
  }

  /**
   * Get validation report as human-readable text.
   * Useful for mentor feedback and UI display.
   *
   * @returns {string} Formatted validation report
   */
  getBuildValidationReport() {
    const result = this.validateBuild();
    return GlobalValidator.formatReport(result);
  }

  /**
   * Show validation feedback via mentor rail.
   * Called when validation check is requested or on step navigation.
   * Shows errors as cautionary, warnings as neutral.
   */
  showValidationFeedback() {
    const result = this.validateBuild();

    if (result.isValid && result.warnings.length === 0 && result.conflicts.length === 0) {
      this.mentorRecommendations?.presentGuidance?.({ text: '✓ Your build looks solid. Ready to proceed!' });
      this.mentor.mood = 'encouraging';
      return;
    }

    // Build feedback message
    const messages = [];

    if (result.errors.length > 0) {
      messages.push('**Issues to fix:**');
      result.errors.slice(0, 2).forEach(err => messages.push(`  • ${err}`));
      if (result.errors.length > 2) {
        messages.push(`  + ${result.errors.length - 2} more issue(s)`);
      }
    }

    if (result.warnings.length > 0) {
      messages.push('\n**Recommendations:**');
      result.warnings.slice(0, 2).forEach(warn => messages.push(`  • ${warn}`));
      if (result.warnings.length > 2) {
        messages.push(`  + ${result.warnings.length - 2} more suggestion(s)`);
      }
    }

    if (result.conflicts.length > 0) {
      messages.push('\n**Build Concerns:**');
      result.conflicts.slice(0, 2).forEach(conflict => messages.push(`  • ${conflict}`));
      if (result.conflicts.length > 2) {
        messages.push(`  + ${result.conflicts.length - 2} more concern(s)`);
      }
    }

    this.speakMentor(messages.join('\n'), result.errors.length > 0 ? 'cautionary' : 'neutral');
  }

  // ---------------------------------------------------------------------------
  // Persistence & Checkpoints (Phase 3)
  // ---------------------------------------------------------------------------

  /**
   * Restore shell state from a saved checkpoint.
   * Useful for resuming chargen after interrupt.
   *
   * @param {Object} checkpoint - Checkpoint data from ChargenPersistence
   * @returns {boolean} true if restore successful
   */
  restoreFromCheckpoint(checkpoint) {
    if (ChargenPersistence.restoreCheckpoint(this, checkpoint)) {
      this.lastCheckpointStepId = checkpoint.lastStepId;
      return true;
    }
    return false;
  }

  /**
   * Get the last saved checkpoint for this actor.
   * Used during initialization to offer resume option.
   *
   * @returns {Object|null} Checkpoint data or null
   */
  getLastCheckpoint() {
    return ChargenPersistence.getLastCheckpoint(this.actor);
  }

  /**
   * Get summary of last checkpoint (for UI display).
   * Shows what selections were made before interrupt.
   *
   * @returns {Object|null} Summary with buildStatus, selectionsCount, etc.
   */
  getCheckpointSummary() {
    const checkpoint = this.getLastCheckpoint();
    return checkpoint ? ChargenPersistence.getCheckpointSummary(checkpoint) : null;
  }

  /**
   * Clear all saved checkpoints.
   * Called after successful finalization to prevent resume.
   *
   * @returns {Promise<boolean>}
   */
  async clearCheckpoints() {
    if (!this.checkpointEnabled) return true;
    const cleared = await ChargenPersistence.clearCheckpoints(this.actor);
    if (cleared) {
      this.lastCheckpointStepId = null;
    }
    return cleared;
  }

  // ---------------------------------------------------------------------------
  // Close / Cleanup
  // ---------------------------------------------------------------------------

  async close(options = {}) {
    // A pending in-datapad confirmation resolves as cancelled before anything is torn down.
    this.modals?.dismiss();

    // PHASE 4: durable close. Flush any pending write-behind autosave before
    // tearing down, so an unfinished session's latest draft is never lost
    // to a debounce window that never got to fire. A no-op when nothing is
    // queued -- e.g. finalization already flushed and drained the queue
    // before this runs, so the draft it intentionally superseded is not
    // resurrected.
    if (this.actor && this.persistenceEnabled) {
      try {
        await SessionStorage.flushSession(this.actor, this.mode);
      } catch (err) {
        swseLogger.warn('[ProgressionShell] Failed to flush session on close:', err);
      }
    }

    // Drop any frame-pending repaint so a closing shell cannot paint again.
    this.renderScheduler?.dispose?.();
    this.mentorRecommendations?.dispose?.();

    // Cleanup centering state
    this._cancelAutoAdvance('close');
    clearTimeout(this._centerTimer);
    this._centerTimer = null;
    this._openedAt = null;

    // Notify current plugin on close
    const currentDescriptor = this.steps[this.currentStepIndex];
    const currentPlugin = this.stepPlugins.get(currentDescriptor?.stepId);
    if (currentPlugin) {
      await currentPlugin.onStepExit(this).catch(() => {});
    }

    this._clearTrackedListeners();
    return super.close(options);
  }
}
