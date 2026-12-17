/**
 * Live shell port (Fast Mode, Layer 2) — drives the REAL rendered ProgressionShell in a Foundry v13 test world.
 *
 * TEST TOOLING ONLY. Implements the same port API as offline/offline-shell.mjs, so the chargen driver and its adapters
 * run unchanged. Owner decision O-1: the real shell is rendered and its own handlers run; nothing is called headless.
 *
 * How each interaction reaches production (every route is counted and reported, see routeSummary()):
 * - Launch: launchNewProgression({ actorType: 'character' }) — the same call as the actor-directory "create" button.
 * - Shell-map actions (commit-item, focus-item, next-step, confirm-step, exit-tree, roll-credits, select-language,
 *   select-species-variant, …): the shell's own action handler `shell.options.actions[name]`, awaited, with the rendered
 *   control as target when it is on screen, otherwise a detached element carrying the same data attributes. This is
 *   exactly what ApplicationV2's click dispatch calls; awaiting it is what makes Fast Mode deterministic.
 * - Step-delegated actions (skill-train, attribute-lock, …, wired by _wirePluginActions to a click listener): a real
 *   .click() on the rendered control. A control that is not rendered is a reported failure, never synthesized.
 * - DOM-bound controls (offline DOM_CONTROLS): a real click / input+change on the rendered element.
 * - Dialogs: answered by live-env through their own rendered controls.
 * - Confirm: the shell's confirm-step handler, which runs _onFinalizeProgression -> runFinalizationWithDraftLifecycle
 *   -> ProgressionFinalizer.finalize -> ActorEngine. The port never calls the finalizer itself.
 *
 * Read-only private state it inspects (never writes): shell.isProcessing, shell._autoAdvanceTimer, the render
 * scheduler's pending/running/frame fields (to know when the shell is idle), and shell._findNextApplicableStep (to avoid
 * pressing Next on the last applicable step, which production turns into Confirm).
 *
 * This is NOT a UI test: it earns FOUNDRY_TESTED, never UI_TESTED.
 */

import { DOM_CONTROLS } from '../offline/offline-shell.mjs';

const ENTRY = '/systems/foundryvtt-swse/scripts/apps/progression-framework/progression-entry.js';
const FINALIZER = '/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/progression-finalizer.js';
const PREREQ = '/systems/foundryvtt-swse/scripts/engine/progression/validation/finalization-prerequisite-validator.js';

export class LivePortError extends Error {
  constructor(reason, message, detail = {}) { super(message); this.reason = reason; this.detail = detail; }
}

const kebab = (key) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** CSS selector for a rendered control with this data-action and data attributes. Exported for tests. */
export function controlSelector(action, dataset = {}) {
  const esc = globalThis.CSS?.escape ?? ((v) => String(v).replace(/["\\]/g, '\\$&'));
  const parts = [action ? `[data-action="${esc(action)}"]` : ''];
  for (const [key, value] of Object.entries(dataset)) {
    if (value === undefined || value === null || value === '') continue;
    parts.push(`[data-${kebab(key)}="${esc(String(value))}"]`);
  }
  return parts.join('');
}

/**
 * Decide whether the shell is idle. Exported for tests (fake shells).
 * @returns {{ busy: boolean, why: string[] }}
 */
export function shellBusy(shell, env) {
  const why = [];
  if (shell?.isProcessing) why.push('isProcessing');
  if (shell?._autoAdvanceTimer) why.push('autoAdvanceScheduled');
  const rs = shell?.renderScheduler;
  if (rs?._pending) why.push('renderPending');
  if (rs?._running) why.push('renderRunning');
  if (rs?._frameHandle) why.push('renderFrame');
  if (env?.hasPendingDialog?.()) why.push('dialogOpen');
  return { busy: why.length > 0, why };
}

/**
 * @param {object} args
 * @param {{ kind: 'chargen' } | { kind: 'levelup', actor: object }} [args.launch]
 *   chargen: launchNewProgression({ actorType: 'character' }) (actor-directory "create" route);
 *   levelup: launchProgression(actor) on a persisted world actor, with its sheet closed so the standalone LevelupShell
 *   opens (the inline holopad surface is a separate route, not exercised by Fast Mode).
 */
export function createLivePort({ env, timeoutMs = 20000, quietMs = 80, launch = { kind: 'chargen' }, launchOptions = { actorType: 'character' }, importer = (p) => import(p) }) {
  let shell = null;
  const routes = { shellHandlerRendered: 0, shellHandlerDetached: 0, renderedClick: 0, domControl: 0 };

  const signature = () => `${shell?.currentStepIndex}|${shell?.steps?.length}|${shell?.progressionSession?.getSelectionRevision?.() ?? ''}|${shell?.renderScheduler?.epoch ?? ''}`;

  /** Wait until the shell is idle and its state has been stable for quietMs. */
  async function settle(label = 'interaction') {
    const started = Date.now();
    let last = null;
    let stableSince = 0;
    while (Date.now() - started < timeoutMs) {
      const { busy } = shellBusy(shell, env);
      const sig = signature();
      if (!busy && sig === last) {
        if (!stableSince) stableSince = Date.now();
        if (Date.now() - stableSince >= quietMs) return;
      } else {
        stableSince = 0;
      }
      last = sig;
      await sleep(20);
    }
    const { why } = shellBusy(shell, env);
    const unanswered = env?.state?.pendingDialogs ? [...env.state.pendingDialogs].map((a) => a?.constructor?.name) : [];
    throw new LivePortError('BLOCKED_ENVIRONMENT', `shell did not settle after ${label} within ${timeoutMs} ms (${why.join(', ') || 'state kept changing'})`, { why, unanswered });
  }

  function root() {
    const el = shell?.element;
    if (!(el instanceof HTMLElement)) throw new LivePortError('BLOCKED_ENVIRONMENT', 'progression shell is not rendered');
    return el;
  }

  function rendered(action, dataset) {
    try { return root().querySelector(controlSelector(action, dataset)); } catch { return null; }
  }

  function detached(action, dataset) {
    const el = document.createElement('button');
    el.type = 'button';
    el.dataset.action = action;
    for (const [k, v] of Object.entries(dataset)) if (v !== undefined && v !== null) el.dataset[k] = String(v);
    return el;
  }

  async function shellAction(name, dataset = {}) {
    const handler = shell?.options?.actions?.[name];
    if (typeof handler !== 'function') throw new LivePortError('FAIL_HARNESS', `shell has no action handler "${name}"`);
    let target = rendered(name, dataset);
    if (target) routes.shellHandlerRendered += 1; else { target = detached(name, dataset); routes.shellHandlerDetached += 1; }
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    const result = await handler.call(shell, event, target);
    await settle(name);
    return result;
  }

  async function clickRendered(name, dataset = {}) {
    const target = rendered(name, dataset);
    if (!target) throw new LivePortError('FAIL_UI_CONTROL_MISSING', `control [data-action="${name}"] ${JSON.stringify(dataset)} is not rendered on step ${port.currentStepId()}`);
    routes.renderedClick += 1;
    target.click();
    await sleep(0);
    await settle(name);
    return true;
  }

  const port = {
    kind: 'live',
    get shell() { return shell; },
    get session() { return shell?.progressionSession ?? null; },
    get actor() { return shell?.actor ?? null; },
    routeSummary() { return { ...routes }; },

    async open() {
      const entry = await importer(ENTRY);
      const expectedMode = launch.kind === 'levelup' ? 'levelup' : 'chargen';
      if (launch.kind === 'levelup') {
        const sheet = launch.actor?.sheet;
        if (sheet?.rendered) await sheet.close(); // standalone route: no shell host on screen
        shell = await entry.launchProgression(launch.actor);
      } else {
        shell = await entry.launchNewProgression(launchOptions);
      }
      if (!shell || !Array.isArray(shell.steps) || !(shell.stepPlugins instanceof Map)) {
        throw new LivePortError('FAIL_ROUTING', `${launch.kind} launch did not return a standalone progression shell (inline shell host, legacy route or launch refused)`);
      }
      if (shell.mode !== expectedMode) throw new LivePortError('FAIL_ROUTING', `expected a ${expectedMode} shell, got mode "${shell.mode}" (${shell.constructor?.name ?? 'unknown'})`);
      routes.shellClass = shell.constructor?.name ?? null;
      await settle('open');
      return port.currentStepId();
    },
    async close() {
      if (shell?.rendered) { try { await shell.close(); } catch { /* reported by caller */ } }
    },
    stepIds() { return (shell?.steps ?? []).map((d) => d.stepId); },
    skippedOffline() { return []; },
    currentStepId() { return shell?.steps?.[shell.currentStepIndex]?.stepId ?? null; },
    currentPlugin() { return shell?.stepPlugins?.get(port.currentStepId()) ?? null; },
    async stepData() { return port.currentPlugin()?.getStepData?.({ shell }) ?? null; },
    async focus(itemId) { await shellAction('focus-item', { itemId }); return shell.focusedItem ?? null; },
    details(itemId) {
      const spec = port.currentPlugin()?.renderDetailsPanel?.(shell.focusedItem ?? { id: itemId });
      return spec?.data ?? null;
    },
    async domControl(name, args = {}) {
      const control = DOM_CONTROLS[name];
      if (!control) throw new LivePortError('FAIL_HARNESS', `unknown DOM control ${name}`);
      routes.domControl += 1;
      if (name === 'attribute-delta') {
        const el = root().querySelector(controlSelector(null, { ability: args.ability, delta: String(args.delta) }));
        if (!el) throw new LivePortError('FAIL_UI_CONTROL_MISSING', `attribute control ${args.ability} ${args.delta} not rendered`);
        el.click();
      } else if (name === 'summary-name') {
        const el = root().querySelector(control.selector);
        if (!el) throw new LivePortError('FAIL_UI_CONTROL_MISSING', 'summary name input not rendered');
        el.value = String(args.value ?? '');
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
      await sleep(0);
      await settle(name);
    },
    async commitItem(itemId) { return shellAction('commit-item', { itemId }); },
    async action(name, dataset = {}) {
      if (typeof shell?.options?.actions?.[name] === 'function') return shellAction(name, dataset);
      return clickRendered(name, dataset);
    },
    blockingIssues() {
      try { return port.currentPlugin()?.getBlockingIssues?.() ?? []; } catch (err) { return ['This step could not be validated. Please try again.', `getBlockingIssues threw: ${err?.message ?? err}`]; }
    },
    /** True when production would turn Next into Confirm (last applicable step). */
    atLastApplicableStep() {
      const idx = shell.currentStepIndex;
      if (idx >= shell.steps.length - 1) return true;
      if (typeof shell._findNextApplicableStep === 'function') return shell._findNextApplicableStep(idx + 1) < 0;
      return false;
    },
    /**
     * Press Next through the shell's own handler. `fromStepId` is the step the driver finished; if the shell already
     * auto-advanced past it, that navigation is reported (auto: true) instead of pressing Next again.
     */
    async next(fromStepId = null) {
      await settle('pre-next');
      const stepId = port.currentStepId();
      if (fromStepId && stepId !== fromStepId) {
        return { moved: true, auto: true, refused: false, issues: [], stepId: fromStepId, nextStepId: stepId };
      }
      if (port.atLastApplicableStep()) return { moved: false, refused: false, atEnd: true, issues: [], stepId };
      const issues = port.blockingIssues();
      const noticeCount = env.state.notifications.length;
      await shellAction('next-step', {});
      const after = port.currentStepId();
      if (after !== stepId) return { moved: true, refused: false, issues: [], stepId, nextStepId: after };
      const warned = env.state.notifications.slice(noticeCount).filter((n) => n.level === 'warn').map((n) => n.message);
      return { moved: false, refused: true, issues: issues.length ? issues : (warned.length ? warned : ['Next did not move (no blocking issue reported)']), stepId };
    },
    /** Read-only finalization preflight (same phases as the offline port). Required before Confirm (directive step 12). */
    async preflight() {
      const { ProgressionFinalizer } = await importer(FINALIZER);
      const { validateFinalProgressionPrerequisites } = await importer(PREREQ);
      const session = shell.progressionSession;
      const sessionState = { mode: shell.mode, actor: shell.actor, progressionSession: session, sessionId: session.sessionId };
      const dry = await ProgressionFinalizer.dryRun(sessionState, shell.actor);
      const out = { dryRunSuccess: !!dry.success, error: dry.error ?? null, validation: dry.validation ?? null, plan: dry.plan ?? null, prereq: null };
      if (dry.success) {
        out.prereq = await validateFinalProgressionPrerequisites({
          actor: shell.actor,
          progressionSession: session,
          mode: shell.mode,
          selections: ProgressionFinalizer._buildSelectionsFromSession(session),
          manifest: dry.plan?.set?.['flags.foundryvtt-swse.levelUpEntitlementManifest'] || null
        });
      }
      out.ok = out.dryRunSuccess && out.validation?.isValid === true && out.prereq?.ok === true;
      return out;
    },
    /**
     * Press Confirm once through the shell's own handler and observe the outcome. The caller (runner) writes the ledger
     * FINALIZE_REQUESTED entry BEFORE calling this.
     */
    async finalize({ getWorldActor }) {
      if (!port.atLastApplicableStep()) throw new LivePortError('FAIL_HARNESS', `finalize called on step ${port.currentStepId()}, not the last applicable step`);
      const noticeCount = env.state.notifications.length;
      const sessionId = shell.progressionSession?.sessionId ?? null;
      const handler = shell.options.actions['confirm-step'];
      const target = rendered('confirm-step', {}) ?? detached('confirm-step', {});
      routes[target.isConnected ? 'shellHandlerRendered' : 'shellHandlerDetached'] += 1;
      await handler.call(shell, new MouseEvent('click', { bubbles: true, cancelable: true }), target);
      // Finalization closes the shell and opens the sheet; wait for processing to end.
      const started = Date.now();
      while (shell.isProcessing && Date.now() - started < timeoutMs * 3) await sleep(50);
      const notices = env.state.notifications.slice(noticeCount);
      const actorId = shell.actor?.id ?? null;
      const worldActor = actorId ? getWorldActor(actorId) : null;
      const completed = worldActor?.getFlag?.('foundryvtt-swse', `progression.${shell.mode}.completed`) ?? null;
      const errorNotice = notices.find((n) => n.level === 'error') ?? null;
      // The completion marker must name THIS session (a stale marker from an earlier session is not this finalization).
      const markerIsThisSession = !completed?.sessionId || !sessionId || completed.sessionId === sessionId;
      return {
        success: !!worldActor && completed?.completed === true && markerIsThisSession && !errorNotice,
        markerIsThisSession,
        actorId,
        worldActorExists: !!worldActor,
        sessionId,
        stampedSessionId: worldActor?.system?.progression?.completedSessionId ?? null,
        completedFlag: completed ? { completed: completed.completed === true, sessionId: completed.sessionId ?? null } : null,
        shellClosed: shell.rendered === false,
        stillProcessing: shell.isProcessing === true,
        notices,
        error: errorNotice?.message ?? null
      };
    }
  };
  return port;
}
