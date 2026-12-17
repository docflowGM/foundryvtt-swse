/**
 * Offline (Layer 1) environment for the Playtest Bot.
 *
 * TEST TOOLING ONLY. Loads the REAL progression session, active-step computer, node registry and step plugins under
 * Node, using the repository's existing sanctioned shims (tests/helpers/session-harness.mjs, pack-shim.mjs,
 * foundry-shim fakes). Only the import chain and the Foundry runtime surface are stubbed; no rules, eligibility or
 * plan logic is emulated. Results produced here are OFFLINE_TESTED only, never FOUNDRY_TESTED.
 *
 * What is stubbed, and why:
 * - ApplicationV2 base class -> OfflineApp: modal choice dialogs (FeatChoiceAppV2, SWSEDialogV2) cannot render without
 *   a DOM. OfflineApp.render() hands the dialog's own options/buttons to the driver's dialog responder, which answers
 *   with a seeded pick and records it in the trace. The dialog's own resolve path is then used.
 * - Roll -> the repo's TestRoll fake; Math.random -> a seeded, counted stream. Production dice therefore become
 *   reproducible offline, and every unseeded randomness call is counted and reported.
 * - ui.notifications -> captured, so refusal messages become evidence.
 * - window/HTMLElement/Element/Hooks -> inert stubs needed only to import modules.
 *
 * install() must run BEFORE any production module that extends ApplicationV2 is imported.
 */

import { createRng } from '../core/prng.mjs';

let installed = null;

export async function installOfflineEnvironment({ quiet = true } = {}) {
  if (installed) return installed;

  globalThis.addEventListener ??= () => {};
  globalThis.removeEventListener ??= () => {};
  globalThis.HTMLElement ??= class HTMLElement {};
  globalThis.Element ??= class Element {};
  globalThis.requestAnimationFrame ??= (fn) => setTimeout(fn, 0);

  // Real ProgressionSession + sanctioned Foundry shims (sets globalThis.foundry.applications).
  const { createSession } = await import('../../../tests/helpers/session-harness.mjs');
  const { installPackShim, installFetchShim } = await import('../../../tests/helpers/pack-shim.mjs');
  const { TestRoll } = await import('../../../tests/helpers/foundry-shim/fakes/test-roll.fake.mjs');

  const state = {
    rng: null,
    randomCalls: 0,
    dialogResponder: null,
    dialogs: [],
    notifications: [],
    consoleErrors: []
  };

  // Seeded, counted Math.random. Outside a scenario it still works (fixed seed) but is counted, so any randomness
  // consumed at import time shows up in the report.
  const fallbackRng = createRng('offline-env:unscoped');
  Math.random = () => {
    state.randomCalls += 1;
    return (state.rng ?? fallbackRng).next();
  };

  class OfflineApp {
    static DEFAULT_OPTIONS = {};
    static PARTS = {};
    constructor(options = {}) { this.options = options; this.rendered = false; }
    get element() { return null; }
    async render() {
      this.rendered = true;
      const kind = this.constructor?.name ?? 'UnknownApp';
      // BackgroundChoiceDialog-style: choices[] + requiredCount, resolves with an array of chosen values (what its
      // #submit reads from the checked inputs). The responder must return exactly requiredCount values.
      if (typeof this.onDecision === 'function' && Array.isArray(this.choices)) {
        const resolve = this.onDecision;
        this.onDecision = null;
        const requiredCount = Math.max(1, Number(this.requiredCount || 1));
        const options = this.choices.map((c) => ({ value: String(c?.value ?? c?.label ?? ''), label: String(c?.label ?? c?.value ?? ''), disabled: c?.disabled === true })).filter((c) => c.value);
        const answer = state.dialogResponder
          ? await state.dialogResponder({ kind: 'multi', app: kind, title: this.dialogTitle ?? null, options, requiredCount })
          : null;
        const valid = Array.isArray(answer) && answer.length === requiredCount;
        state.dialogs.push({ app: kind, type: 'multi', title: this.dialogTitle ?? null, optionCount: options.length, requiredCount, answered: valid });
        this._settled = true;
        resolve(valid ? answer : null);
        return this;
      }
      // FeatChoiceAppV2-style: optionsList + onDecision.
      if (typeof this.onDecision === 'function') {
        const resolve = this.onDecision;
        this.onDecision = null;
        const options = Array.isArray(this.optionsList) ? this.optionsList : [];
        const answer = state.dialogResponder
          ? await state.dialogResponder({ kind: 'choice', app: kind, title: this.dialogTitle ?? null, options })
          : null;
        state.dialogs.push({ app: kind, type: 'choice', title: this.dialogTitle ?? null, optionCount: options.length, answered: answer != null });
        this._settled = true;
        resolve(answer ?? null);
        return this;
      }
      // SWSEDialogV2-style: data.buttons + _resolver.
      if (typeof this._resolver === 'function') {
        const resolve = this._resolver;
        this._resolver = null;
        const buttons = this.data?.buttons ?? {};
        const key = state.dialogResponder
          ? await state.dialogResponder({ kind: 'buttons', app: kind, title: this.data?.title ?? null, buttons: Object.keys(buttons), defaultKey: this.data?.default ?? null })
          : null;
        state.dialogs.push({ app: kind, type: 'buttons', title: this.data?.title ?? null, buttons: Object.keys(buttons), answered: key ?? null });
        this._resolved = true;
        const callback = key ? buttons[key]?.callback : null;
        resolve(typeof callback === 'function' ? callback() : (key ?? null));
        return this;
      }
      state.dialogs.push({ app: kind, type: 'render-only' });
      return this;
    }
    async close() { return this; }
    bringToFront() {}
  }
  globalThis.foundry.applications.api.ApplicationV2 = OfflineApp;

  globalThis.Roll = TestRoll;
  globalThis.Hooks ??= { on() { return 0; }, once() { return 0; }, off() {}, callAll() { return true; }, call() { return true; } };
  const capture = (level) => (message) => { state.notifications.push({ level, message: String(message) }); };
  globalThis.ui = { ...(globalThis.ui ?? {}), notifications: { warn: capture('warn'), info: capture('info'), error: capture('error'), notify: capture('info') } };

  installPackShim();
  installFetchShim();

  if (quiet) {
    for (const k of ['log', 'debug', 'info', 'warn', 'groupCollapsed', 'group', 'groupEnd', 'table']) console[k] = () => {};
    // Errors are evidence, not noise: capture them per scenario instead of printing.
    console.error = (...args) => {
      const first = args.map((a) => (a instanceof Error ? `${a.name}: ${a.message}` : typeof a === 'string' ? a : '')).filter(Boolean).join(' ').slice(0, 300);
      state.consoleErrors.push(first);
    };
  }

  installed = {
    createSession,
    state,
    /** Scope Math.random/dice to a scenario's own seeded stream. */
    beginScenario(seed) {
      state.rng = createRng(`dice:${seed}`);
      state.randomCalls = 0;
      state.dialogs = [];
      state.notifications = [];
      state.consoleErrors = [];
    },
    endScenario() {
      const summary = { randomCalls: state.randomCalls, dialogs: state.dialogs, notifications: state.notifications, consoleErrors: state.consoleErrors };
      state.rng = null;
      state.dialogResponder = null;
      return summary;
    },
    setDialogResponder(fn) { state.dialogResponder = fn; },
    lastNotification() { return state.notifications.at(-1) ?? null; }
  };
  return installed;
}
