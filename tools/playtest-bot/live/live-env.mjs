/**
 * Live (Fast Mode) environment for the Playtest Bot — runs inside the GM's Foundry v13 client.
 *
 * TEST TOOLING ONLY. Same contract as offline/offline-env.mjs (state, beginScenario, endScenario, setDialogResponder,
 * lastNotification) so drivers and adapters are shared. Nothing here changes a production module, a world setting or a
 * document. Every instrumentation is installed by install() and removed by uninstall() (the runner calls it in a
 * finally block):
 *
 * - Dialogs: a `renderApplicationV2` hook recognizes the production choice dialogs and answers them through their own
 *   rendered controls (check the seeded inputs, click the dialog's own confirm / button). The dialog's own submit
 *   validation therefore still runs. Unknown dialogs are recorded and left open; the port's settle timeout then reports
 *   BLOCKED_ENVIRONMENT naming the dialog, instead of the harness guessing.
 * - Notifications: ui.notifications.{info,warn,error,notify} are wrapped (call-through) so refusals become evidence.
 * - Console errors, window `error` and `unhandledrejection` are captured per scenario (call-through).
 * - Dice: CONFIG.Dice.randomUniform is swapped for the scenario's seeded stream and restored at scenario end
 *   (Phase 0 §7). Math.random is NOT patched (rejected in Phase 0 as too broad); point-buy needs no Math.random.
 */

import { createRng } from '../core/prng.mjs';

const RECOVERY_DIALOG = 'RecoverySessionDialog';

export function createLiveEnvironment({ Hooks = globalThis.Hooks, ui = globalThis.ui, CONFIG = globalThis.CONFIG, win = globalThis.window } = {}) {
  const state = {
    rng: null,
    diceCalls: 0,
    dialogResponder: null,
    dialogs: [],
    notifications: [],
    consoleErrors: [],
    pageErrors: [],
    pendingDialogs: new Set()
  };
  const restore = [];
  const answered = new WeakSet();
  let installed = false;

  function recordNotification(level, message) {
    state.notifications.push({ level, message: String(message?.message ?? message ?? '') });
  }

  function wrapMethod(obj, key, before) {
    const original = obj?.[key];
    if (typeof original !== 'function') return;
    obj[key] = function wrapped(...args) {
      try { before(...args); } catch { /* capture must never break production */ }
      return original.apply(this, args);
    };
    restore.push(() => { obj[key] = original; });
  }

  function labelFor(input) {
    const label = input.closest('label') ?? (input.id ? input.ownerDocument?.querySelector(`label[for="${CSS.escape(input.id)}"]`) : null);
    return (label?.textContent ?? input.value ?? '').replace(/\s+/g, ' ').trim();
  }

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function answerDialog(app, element) {
    const kind = app?.constructor?.name ?? 'UnknownApp';
    const root = element instanceof HTMLElement ? element : app?.element;
    if (!(root instanceof HTMLElement)) return;
    const entry = { app: kind, title: app?.title ?? app?.options?.window?.title ?? null };

    // Recovery prompt: a fresh scenario must never resume another session. Answer with its own start-fresh control.
    if (kind === RECOVERY_DIALOG) {
      const btn = root.querySelector('[data-action="start-fresh"]');
      entry.type = 'recovery';
      entry.answered = btn ? 'start-fresh' : null;
      state.dialogs.push(entry);
      btn?.click();
      return;
    }

    // Choice dialogs (FeatChoiceAppV2: radio, BackgroundChoiceDialog: checkboxes) — inputs named app.fieldName and a
    // [data-action^="confirm"] submit control. The dialog's #submit reads the checked inputs and validates the count.
    if (typeof app?.fieldName === 'string' && typeof app?.onDecision === 'function') {
      const inputs = [...root.querySelectorAll(`input[name="${CSS.escape(app.fieldName)}"]`)];
      const multi = inputs.some((i) => i.type === 'checkbox');
      const options = inputs.map((i) => ({ id: String(i.value), value: String(i.value), label: labelFor(i), disabled: i.disabled === true }));
      const requiredCount = multi ? Math.max(1, Number(app.requiredCount || 1)) : 1;
      let picks = null;
      if (state.dialogResponder) {
        if (multi) {
          picks = await state.dialogResponder({ kind: 'multi', app: kind, title: entry.title, options, requiredCount });
        } else {
          const raw = await state.dialogResponder({ kind: 'choice', app: kind, title: entry.title, options });
          picks = raw ? [String(raw.id ?? raw.value)] : null;
        }
      }
      entry.type = multi ? 'multi' : 'choice';
      entry.optionCount = options.length;
      entry.requiredCount = requiredCount;
      const confirm = root.querySelector('[data-action^="confirm"]');
      if (!Array.isArray(picks) || picks.length !== requiredCount || !confirm) {
        entry.answered = false;
        state.dialogs.push(entry);
        // Leave the dialog to its own cancel path: production treats close as "no choice".
        root.querySelector('[data-action^="cancel"]')?.click();
        return;
      }
      for (const input of inputs) {
        const want = picks.includes(String(input.value));
        if (input.checked !== want) { input.checked = want; input.dispatchEvent(new Event('change', { bubbles: true })); }
      }
      entry.answered = true;
      entry.picks = picks;
      state.dialogs.push(entry);
      confirm.click();
      return;
    }

    // SWSEDialogV2 button dialogs: buttons are rendered as [data-action="<key>"].
    if (typeof app?._resolver === 'function' && app?.data?.buttons) {
      const buttons = Object.keys(app.data.buttons);
      const key = state.dialogResponder
        ? await state.dialogResponder({ kind: 'buttons', app: kind, title: app.data.title ?? null, buttons, defaultKey: app.data.default ?? null })
        : null;
      entry.type = 'buttons';
      entry.buttons = buttons;
      entry.answered = key ?? null;
      state.dialogs.push(entry);
      if (key) root.querySelector(`[data-action="${CSS.escape(key)}"]`)?.click();
      return;
    }
  }

  function isProgressionShell(app) {
    return !!app && Array.isArray(app.steps) && app.stepPlugins instanceof Map && 'progressionSession' in app;
  }

  function onRender(app, element) {
    if (!state.rng) return; // only inside a scenario
    if (isProgressionShell(app) || answered.has(app)) return;
    const recognized = app?.constructor?.name === RECOVERY_DIALOG
      || (typeof app?.fieldName === 'string' && typeof app?.onDecision === 'function')
      || (typeof app?._resolver === 'function' && app?.data?.buttons);
    if (!recognized) {
      // Not a dialog the harness answers (sheets, the console itself, notifications). Recorded only when it is modal-ish.
      if (app?.options?.window?.frame !== false && /dialog|prompt|choice/i.test(app?.constructor?.name ?? '')) {
        state.dialogs.push({ app: app.constructor.name, type: 'unrecognized', answered: false });
        state.pendingDialogs.add(app);
      }
      return;
    }
    answered.add(app);
    state.pendingDialogs.add(app);
    // Let the dialog finish its own _onRender wiring before interacting.
    setTimeout(async () => {
      try { await wait(0); await answerDialog(app, element); } catch (err) {
        state.dialogs.push({ app: app?.constructor?.name ?? 'UnknownApp', type: 'error', error: String(err?.message ?? err) });
      } finally { state.pendingDialogs.delete(app); }
    }, 0);
  }

  const env = {
    kind: 'live',
    state,
    install() {
      if (installed) return env;
      installed = true;
      const hookId = Hooks.on('renderApplicationV2', onRender);
      restore.push(() => Hooks.off('renderApplicationV2', hookId));

      for (const level of ['info', 'warn', 'error']) wrapMethod(ui?.notifications, level, (msg) => recordNotification(level, msg));
      wrapMethod(ui?.notifications, 'notify', (msg, type) => recordNotification(type ?? 'info', msg));
      wrapMethod(console, 'error', (...args) => {
        if (!state.rng) return;
        const text = args.map((a) => (a instanceof Error ? `${a.name}: ${a.message}` : typeof a === 'string' ? a : '')).filter(Boolean).join(' ').slice(0, 300);
        state.consoleErrors.push(text);
      });
      const onError = (ev) => { if (state.rng) state.pageErrors.push({ type: 'error', message: String(ev?.message ?? ev?.error?.message ?? 'error') }); };
      const onRejection = (ev) => { if (state.rng) state.pageErrors.push({ type: 'unhandledrejection', message: String(ev?.reason?.message ?? ev?.reason ?? 'rejection') }); };
      win?.addEventListener?.('error', onError);
      win?.addEventListener?.('unhandledrejection', onRejection);
      restore.push(() => { win?.removeEventListener?.('error', onError); win?.removeEventListener?.('unhandledrejection', onRejection); });
      return env;
    },
    uninstall() {
      env.endScenario();
      while (restore.length) { try { restore.pop()(); } catch { /* keep restoring */ } }
      installed = false;
    },
    beginScenario(seed) {
      state.rng = createRng(`dice:${seed}`);
      state.diceCalls = 0;
      state.dialogs = [];
      state.notifications = [];
      state.consoleErrors = [];
      state.pageErrors = [];
      state.pendingDialogs.clear();
      const dice = CONFIG?.Dice;
      if (dice && typeof dice.randomUniform === 'function') {
        const original = dice.randomUniform;
        dice.randomUniform = () => { state.diceCalls += 1; return state.rng.next(); };
        state.restoreDice = () => { dice.randomUniform = original; };
        state.diceSeeded = true;
      } else {
        state.restoreDice = null;
        state.diceSeeded = false;
      }
    },
    endScenario() {
      state.restoreDice?.();
      state.restoreDice = null;
      const summary = {
        diceSeeded: state.diceSeeded ?? false,
        diceCalls: state.diceCalls,
        randomCalls: null, // Math.random is not instrumented live (Phase 0 §7)
        dialogs: state.dialogs,
        notifications: state.notifications,
        consoleErrors: state.consoleErrors,
        pageErrors: state.pageErrors,
        unansweredDialogs: [...state.pendingDialogs].map((a) => a?.constructor?.name ?? 'UnknownApp')
      };
      state.rng = null;
      state.dialogResponder = null;
      return summary;
    },
    setDialogResponder(fn) { state.dialogResponder = fn; },
    lastNotification() { return state.notifications.at(-1) ?? null; },
    hasPendingDialog() { return state.pendingDialogs.size > 0; }
  };
  return env;
}
