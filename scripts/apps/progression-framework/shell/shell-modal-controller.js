/**
 * ShellModalController: confirmations that belong to the progression datapad (its [data-region="modal-host"]), not to
 * the Foundry desktop. Presentation and interaction only: it holds no progression state and resolves a boolean.
 *
 * Lifecycle: one dialog at a time; the promise settles exactly once. A repaint that replaces the modal host moves the
 * dialog into the new host; if no live host exists (surface switched, datapad closed) it settles as cancelled.
 */

let dialogSequence = 0;

/** The live modal host for a shell, whether it runs in its own window or inline in the holopad. */
export function findShellModalHost(shell) {
  const adapter = shell?._inlineSurfaceAdapter;
  if (adapter) {
    const surface = adapter.mode === 'chargen' ? 'chargen' : 'progression';
    const host = shell._inlineShellHost;
    if (host?.shellSurface && host.shellSurface !== surface) return null;
    return host?.element?.querySelector?.(`[data-shell-region="surface-${surface}"] [data-region="modal-host"]`) ?? null;
  }
  return shell?.element?.querySelector?.('[data-region="modal-host"]') ?? null;
}

export class ShellModalController {
  constructor(resolveHost) {
    this._resolveHost = resolveHost;
    this._active = null;
  }

  get isOpen() { return Boolean(this._active); }

  /** Cancel whatever is open (datapad closing). */
  dismiss() { this._active?.settle(false); }

  /**
   * @param {{title: string, message: string|string[], confirmLabel: string, cancelLabel: string}} options
   * @returns {Promise<boolean>} true only when the player picks the confirm button. Cancel is the default.
   */
  confirm({ title, message, confirmLabel, cancelLabel }) {
    const host = this._resolveHost?.();
    // A second request while one is pending is refused; the pending one is untouched.
    if (this._active || !host) return Promise.resolve(false);

    const doc = host.ownerDocument;
    const view = doc.defaultView;
    const id = `swse-prog-confirm-${++dialogSequence}`;
    const element = (tag, className, text) => {
      const node = doc.createElement(tag);
      node.className = className;
      if (text !== undefined) node.textContent = text;
      return node;
    };

    const dialog = element('div', 'prog-confirm');
    dialog.setAttribute('role', 'alertdialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', `${id}-title`);
    dialog.setAttribute('aria-describedby', `${id}-text`);
    const heading = element('h2', 'prog-confirm__title', title);
    heading.id = `${id}-title`;
    const body = element('div', 'prog-confirm__body');
    body.id = `${id}-text`;
    body.append(...[message].flat().map((line) => element('p', 'prog-confirm__text', line)));
    const cancel = element('button', 'prog-confirm__button prog-confirm__button--cancel', cancelLabel);
    const accept = element('button', 'prog-confirm__button prog-confirm__button--confirm', confirmLabel);
    cancel.type = 'button';
    accept.type = 'button';
    const actions = element('div', 'prog-confirm__actions');
    actions.append(cancel, accept);
    dialog.append(heading, body, actions);

    const previousFocus = doc.activeElement;
    const previousAction = previousFocus?.getAttribute?.('data-action') ?? null;
    // The datapad that owns the dialog right now (re-read after a repaint).
    const shellRoot = () => dialog.parentNode?.closest?.('.progression-shell') ?? dialog.parentNode?.parentNode ?? null;
    const focus = (node) => node?.focus?.({ preventScroll: true });

    return new Promise((resolve) => {
      let observer = null;
      let lastFocus = cancel;

      const settle = (result) => {
        if (this._active?.settle !== settle) return;
        this._active = null;
        const root = shellRoot();
        observer?.disconnect();
        view?.removeEventListener('keydown', onKeydown, true);
        doc.removeEventListener('focusin', onFocusin, true);
        dialog.remove();
        if (previousFocus?.isConnected) focus(previousFocus);
        else if (previousAction) focus(root?.querySelector?.(`[data-action="${previousAction}"]`));
        resolve(result);
      };

      // Window capture: runs before Foundry's own keybindings, so Escape cancels this dialog instead of closing windows.
      const onKeydown = (event) => {
        const inDialog = dialog.contains(event.target);
        const ours = inDialog || event.target === doc.body || Boolean(shellRoot()?.contains?.(event.target));
        if (!ours) return;
        const handled = event.key === 'Escape' || event.key === 'Tab';
        if (inDialog || handled) event.stopPropagation();
        if (!handled) return;
        event.preventDefault();
        if (event.key === 'Escape') settle(false);
        else focus(inDialog && doc.activeElement === cancel ? accept : cancel); // two controls: Tab and Shift+Tab both toggle
      };

      // Keep focus inside the dialog while it is open; other Foundry windows stay usable.
      const onFocusin = (event) => {
        if (dialog.contains(event.target)) lastFocus = event.target;
        else if (shellRoot()?.contains?.(event.target)) focus(lastFocus);
      };

      this._active = { settle };
      cancel.addEventListener('click', () => settle(false));
      accept.addEventListener('click', () => settle(true));
      // Keep dialog clicks away from the sheet's and shell's delegated handlers.
      dialog.addEventListener('click', (event) => event.stopPropagation());
      view?.addEventListener('keydown', onKeydown, true);
      doc.addEventListener('focusin', onFocusin, true);
      host.append(dialog);

      if (view?.MutationObserver) {
        observer = new view.MutationObserver(() => {
          if (dialog.isConnected) return;
          const nextHost = this._resolveHost?.();
          if (!nextHost?.isConnected) return settle(false);
          nextHost.append(dialog);
          focus(lastFocus);
        });
        observer.observe(doc.documentElement, { childList: true, subtree: true });
      }

      focus(cancel);
    });
  }
}
