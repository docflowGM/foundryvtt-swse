/**
 * Offline shell port (Layer 1).
 *
 * TEST TOOLING ONLY. A minimal stand-in for ProgressionShell that hosts the REAL step plugins and REAL
 * ProgressionSession under Node. It mirrors only the shell orchestration the plugins depend on:
 *   - active step list from the real ActiveStepComputer + node-descriptor mapper;
 *   - `_recomputeActiveStepsIfNeeded` semantics (keep the current step and live plugin instances when the list
 *     changes), as called by ProgressionStepPlugin._commitNormalized after every commit;
 *   - `_onNextStep` order: getBlockingIssues -> (refusal is notification-only) -> onStepExit -> next step -> onStepEnter.
 *
 * It does not reproduce rendering, checkpoints, mentor speech, auto-advance or the materialize-and-finalize lifecycle.
 * Anything that depends on those is exercised only by Fast Mode in a real world (Phase B). The port API below is the
 * same contract the Fast Mode live port will implement, so drivers and adapters are shared.
 */

const SKIPPED_OFFLINE = new Set(['intro']); // presentation-only step; its animation timers never settle under Node

/**
 * Controls that production wires to DOM listeners in a plugin's afterRender() rather than to a data-action. Offline
 * there is no DOM, so the port invokes the same listener body directly. Each entry names the selector the live and UI
 * ports must click or type into instead. Nothing here adds behavior: every entry is a one-line call into the plugin.
 */
export const DOM_CONTROLS = Object.freeze({
  'attribute-delta': {
    selector: '[data-ability][data-delta]',
    source: 'attribute-step.js afterRender: click -> _handlePointBuyDelta(dataset.ability, Number(dataset.delta), shell)',
    invoke: (plugin, shell, { ability, delta }) => plugin._handlePointBuyDelta(ability, Number(delta), shell)
  },
  'summary-name': {
    selector: '.summary-step-name-input',
    source: 'summary-step.js afterRender: input -> _setCharacterName(value, shell, {commit:false}); change -> _syncBusinessItemsFromDom(shell, {commit:true})',
    invoke: (plugin, shell, { value }) => {
      plugin._setCharacterName(value, shell, { commit: false });
      plugin._syncBusinessItemsFromDom(shell, { commit: true });
    }
  }
});

export async function createOfflinePort({ env, mode = 'chargen', subtype = 'actor', actor }) {
  const { ActiveStepComputer } = await import('../../../scripts/apps/progression-framework/shell/active-step-computer.js');
  const { mapNodesToDescriptors } = await import('../../../scripts/apps/progression-framework/registries/node-descriptor-mapper.js');
  const { BuildIntent } = await import('../../../scripts/apps/progression-framework/shell/build-intent.js');

  const session = await env.createSession(subtype);
  session.mode = mode;

  const stepPlugins = new Map();
  const shell = {
    actor,
    mode,
    progressionSession: session,
    steps: [],
    stepPlugins,
    currentStepIndex: 0,
    committedSelections: new Map(),
    stepData: new Map(),
    mentor: {},
    element: null,
    focusedItem: null,
    isProcessing: false,
    requestRender: async () => {},
    render() {},
    setFocusedItem(item) { shell.focusedItem = item ?? null; },
    _maybeScheduleAutoAdvance: async () => {},
    _cancelAutoAdvance() {},
    isShellOwnedInteraction() { return true; },
    getStepIndex(stepId) { return shell.steps.findIndex((d) => d.stepId === stepId); },
    navigateToStep: async () => {},
    _recomputeActiveStepsIfNeeded: async () => recompute()
  };
  shell.buildIntent = new BuildIntent(shell);

  async function activeIds() {
    const ids = await new ActiveStepComputer().computeActiveSteps(actor, mode, session, { subtype });
    return ids.filter((id) => !SKIPPED_OFFLINE.has(id));
  }

  function pluginFor(descriptor) {
    const existing = stepPlugins.get(descriptor.stepId);
    if (existing && existing.constructor === descriptor.pluginClass) { existing._descriptor = descriptor; return existing; }
    const plugin = new descriptor.pluginClass(descriptor);
    stepPlugins.set(descriptor.stepId, plugin);
    return plugin;
  }

  /** Mirror of ProgressionShell._recomputeActiveStepsIfNeeded: returns true when the step list changed. */
  async function recompute() {
    const currentId = shell.steps[shell.currentStepIndex]?.stepId ?? null;
    let next = mapNodesToDescriptors(await activeIds()).filter((d) => !d.isHidden);
    if (currentId && !next.some((d) => d.stepId === currentId)) {
      const keep = shell.steps.find((d) => d.stepId === currentId);
      if (keep) {
        next = [...next];
        next.splice(Math.min(Math.max(0, shell.steps.indexOf(keep)), next.length), 0, keep);
      }
    }
    const before = shell.steps.map((d) => d.stepId).join('|');
    const after = next.map((d) => d.stepId).join('|');
    if (before === after) return false;
    const previous = new Map(stepPlugins);
    stepPlugins.clear();
    for (const d of next) {
      if (!d.pluginClass) continue;
      const old = previous.get(d.stepId);
      if (old && old.constructor === d.pluginClass) { old._descriptor = d; stepPlugins.set(d.stepId, old); } else stepPlugins.set(d.stepId, new d.pluginClass(d));
    }
    shell.steps = next;
    const idx = currentId ? next.findIndex((d) => d.stepId === currentId) : 0;
    shell.currentStepIndex = idx >= 0 ? idx : 0;
    return true;
  }

  const target = (dataset = {}) => ({ dataset, closest() { return null; }, getAttribute(name) { return dataset[name] ?? null; } });

  const port = {
    kind: 'offline',
    shell,
    session,
    actor,
    /** Open the session: compute the initial step list and enter the first step. */
    async open() {
      shell.steps = mapNodesToDescriptors(await activeIds()).filter((d) => !d.isHidden);
      for (const d of shell.steps) if (d.pluginClass) pluginFor(d);
      shell.currentStepIndex = 0;
      const plugin = port.currentPlugin();
      if (plugin) await plugin.onStepEnter(shell);
      return port.currentStepId();
    },
    stepIds() { return shell.steps.map((d) => d.stepId); },
    skippedOffline() { return [...SKIPPED_OFFLINE]; },
    currentStepId() { return shell.steps[shell.currentStepIndex]?.stepId ?? null; },
    currentPlugin() { return stepPlugins.get(port.currentStepId()) ?? null; },
    async stepData() { return port.currentPlugin()?.getStepData({ shell }) ?? null; },
    /** Same call the shell makes when a card is focused (click / hover-select). */
    async focus(itemId) {
      const plugin = port.currentPlugin();
      shell.focusedItem = { id: itemId };
      await plugin?.onItemFocused?.(itemId, shell);
      return shell.focusedItem;
    },
    /** Details-panel data the shell renders for the focused item. */
    details(itemId) {
      const spec = port.currentPlugin()?.renderDetailsPanel?.(shell.focusedItem ?? { id: itemId });
      return spec?.data ?? null;
    },
    /** Invoke a DOM-bound control (see DOM_CONTROLS). */
    domControl(name, args = {}) {
      const control = DOM_CONTROLS[name];
      if (!control) throw new Error(`unknown DOM control ${name}`);
      return control.invoke(port.currentPlugin(), shell, args);
    },
    /** Same call the real shell's commit-item action makes. Returns the plugin's declared result. */
    async commitItem(itemId) { return port.currentPlugin()?.onItemCommitted(itemId, shell); },
    /** Same delegation the real shell uses for step-owned data-action handlers. */
    async action(name, dataset = {}) { return port.currentPlugin()?.handleAction?.(name, null, target(dataset), shell); },
    /**
     * Offline finalization preflight. Runs the same phases ProgressionFinalizer.finalize() runs before any mutation:
     * readiness, document type and plan compilation (via dryRun), plan validation, and the R1 fail-closed prerequisite
     * re-check against the final session. It never applies a plan: materialization, ActorEngine apply, certification and
     * credit settlement are Fast Mode (Phase B) evidence only.
     */
    async preflight() {
      const { ProgressionFinalizer } = await import('../../../scripts/apps/progression-framework/shell/progression-finalizer.js');
      const { validateFinalProgressionPrerequisites } = await import('../../../scripts/engine/progression/validation/finalization-prerequisite-validator.js');
      const sessionState = { mode, actor, progressionSession: session, sessionId: session.sessionId };
      const dry = await ProgressionFinalizer.dryRun(sessionState, actor);
      const out = { dryRunSuccess: !!dry.success, error: dry.error ?? null, validation: dry.validation ?? null, plan: dry.plan ?? null, prereq: null };
      if (dry.success) {
        out.prereq = await validateFinalProgressionPrerequisites({
          actor,
          progressionSession: session,
          mode,
          selections: ProgressionFinalizer._buildSelectionsFromSession(session),
          manifest: dry.plan?.set?.['flags.foundryvtt-swse.levelUpEntitlementManifest'] || null
        });
      }
      out.ok = out.dryRunSuccess && out.validation?.isValid === true && out.prereq?.ok === true;
      return out;
    },
    blockingIssues() {
      // Production calls getBlockingIssues() with no arguments (progression-shell.js _onNextStep); mirror that exactly.
      try { return port.currentPlugin()?.getBlockingIssues?.() ?? []; } catch (err) { return ['This step could not be validated. Please try again.', `getBlockingIssues threw: ${err?.message ?? err}`]; }
    },
    /**
     * Mirror of ProgressionShell._onNextStep. Returns { moved, refused, issues, stepId }.
     * A refusal is notification-only in production; here it is returned as data.
     */
    async next() {
      const stepId = port.currentStepId();
      const plugin = port.currentPlugin();
      const issues = port.blockingIssues();
      if (issues.length) return { moved: false, refused: true, issues, stepId };
      if (plugin) await plugin.onStepExit?.(shell, { direction: 'forward' });
      if (shell.currentStepIndex >= shell.steps.length - 1) return { moved: false, refused: false, atEnd: true, issues: [], stepId };
      shell.currentStepIndex += 1;
      const nextPlugin = port.currentPlugin();
      if (nextPlugin) await nextPlugin.onStepEnter(shell);
      return { moved: true, refused: false, issues: [], stepId, nextStepId: port.currentStepId() };
    }
  };
  return port;
}
