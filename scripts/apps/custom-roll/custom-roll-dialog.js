/**
 * CustomRollDialog
 *
 * V2 Application surface for the right-sidebar custom roll launcher.
 * The dialog collects roll intent only; formula construction and execution are
 * delegated to CustomRollEngine.
 */

import { BaseSWSEAppV2 } from "/systems/foundryvtt-swse/scripts/apps/base/base-swse-appv2.js";
import { SettingsHelper } from "/systems/foundryvtt-swse/scripts/utils/settings-helper.js";
import { getActorSheetTheme, buildActorSheetThemeStyle } from "/systems/foundryvtt-swse/scripts/theme/actor-sheet-theme-registry.js";
import { getActorSheetMotionStyle, buildActorSheetMotionStyle } from "/systems/foundryvtt-swse/scripts/theme/actor-sheet-motion-registry.js";
import { CustomRollEngine } from "/systems/foundryvtt-swse/scripts/engine/roll/custom-roll-engine.js";
import { buildGuidedFormula } from "/systems/foundryvtt-swse/scripts/engine/roll/dice-formula.js";
import { DiceChallengeSession } from "/systems/foundryvtt-swse/scripts/engine/roll/dice-challenge-session.js";
import { getCommandRollers } from "/systems/foundryvtt-swse/scripts/commands/register-commands.js";
import { launchMechanicalRoll, skillOptionsFor, ABILITY_OPTIONS } from "/systems/foundryvtt-swse/scripts/apps/custom-roll/mechanical-launch.js";
import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";

function playerUiI18n(key, data = {}) {
  try {
    return game.i18n?.format?.(key, data) ?? game.i18n?.localize?.(key) ?? key;
  } catch (_err) {
    return key;
  }
}

export class CustomRollDialog extends BaseSWSEAppV2 {
  static #instance = null;
  #challenge = null; // DiceChallengeSession; round records live in the session and in the posted chat messages
  #busy = false;     // blocks a double-click from rolling twice

  static DEFAULT_OPTIONS = {
    id: 'swse-custom-roll-dialog',
    tag: 'section',
    position: { width: 520, height: 620 },
    window: {
      title: 'SWSE.PlayerUI.CustomRoll.Title',
      resizable: true,
      draggable: true,
      frame: true
    },
    classes: ['swse', 'swse-custom-roll-app', 'swse-datapad-container']
  };

  static PARTS = {
    content: {
      template: 'systems/foundryvtt-swse/templates/apps/custom-roll/custom-roll-dialog.hbs'
    }
  };

  static open(options = {}) {
    // Also while the first render is still running: a second launcher click must not start a second console.
    if (this.#instance) {
      if (this.#instance.rendered) this.#instance.bringToFront?.();
      return this.#instance;
    }
    const instance = new this(options);
    this.#instance = instance;
    Promise.resolve(instance.render(true)).catch((error) => {
      if (this.#instance === instance) this.#instance = null;
      console.error('[SWSE] Dice Console failed to open', error);
      ui.notifications?.error?.('The Dice Console could not be opened.');
    });
    return instance;
  }

  async close(options = {}) {
    if (CustomRollDialog.#instance === this) CustomRollDialog.#instance = null;
    return super.close(options);
  }

  async _prepareContext(options) {
    if (this.options?.window) this.options.window.title = playerUiI18n('SWSE.PlayerUI.CustomRoll.Title');
    if (!this.#challenge) {
      // Reconstruct an unfinished challenge from the committed chat records (never from client-held totals).
      try { this.#challenge = DiceChallengeSession.recoverActive(game.messages?.contents ?? [], game.user?.id); } catch (_err) { this.#challenge = null; }
    }
    const context = await super._prepareContext(options);
    const actor = CustomRollEngine.getDefaultActor();
    const themeKey = getActorSheetTheme(actor?.getFlag?.('foundryvtt-swse', 'sheetTheme') ?? SettingsHelper.getString('sheetTheme', 'holo'));
    const motionStyle = getActorSheetMotionStyle(actor?.getFlag?.('foundryvtt-swse', 'sheetMotionStyle') ?? SettingsHelper.getString('sheetMotionStyle', 'standard'));

    return foundry.utils.mergeObject(context, {
      actorName: actor?.name ?? '',
      hasActor: !!actor,
      diceOptions: CustomRollEngine.getDiceOptions(),
      rollModeOptions: CustomRollEngine.getRollModeOptions(),
      defaultRollMode: CustomRollEngine.getDefaultRollMode(),
      guidedDice: [4, 6, 8, 10, 12, 20, 100],
      challenge: this.#challengeContext(),
      mechanical: { skills: skillOptionsFor(actor), abilities: ABILITY_OPTIONS },
      themeKey,
      motionStyle,
      themeStyleInline: buildActorSheetThemeStyle(themeKey),
      motionStyleInline: buildActorSheetMotionStyle(motionStyle)
    });
  }

  wireEvents() {
    this.onRoot('submit', '[data-swse-custom-roll-form]', this.#onSubmit.bind(this));
    this.onRoot('click', '[data-action="cancel"]', (event) => {
      event.preventDefault();
      this.close();
    });
    this.onRoot('click', '[data-action="reset"]', (event) => {
      event.preventDefault();
      this.#resetForm();
    });
    this.onRoot('change', 'input[name="rollSource"]', () => this.#syncRollSource());
    this.onRoot('input', '[data-swse-custom-roll-form]', () => this.#updatePreview());
    this.onRoot('click', '[data-action="launch-mechanical"]', (event) => { event.preventDefault(); this.#launchMechanical(event.target.closest('[data-action]')?.dataset?.kind); });
    this.onRoot('click', '[data-action="build-guided"]', (event) => { event.preventDefault(); this.#applyGuided(); });
    this.onRoot('click', '[data-action="finish-challenge"]', (event) => { event.preventDefault(); this.#finishChallenge(); });
    this.onRoot('click', '[data-action="cancel-pending"]', (event) => { event.preventDefault(); this.#resetForm(); });
    this.onRoot('click', '[data-action="new-challenge"]', (event) => { event.preventDefault(); this.#challenge = null; this.render(); });
    this.#syncRollSource();
    this.#updatePreview();
  }

  #challengeContext() {
    const session = this.#challenge;
    if (!session) return { show: false, active: false, finished: false, rounds: [], total: 0 };
    return { show: true, active: session.state === 'active', finished: session.state === 'finished', title: session.title, total: session.total, rounds: session.rounds };
  }

  #formValues(form) {
    return Object.fromEntries(new FormData(form).entries());
  }

  /** Display-only: the effective formula the engine would roll, or the validation message. Never a predicted result. */
  #updatePreview() {
    const form = this.element?.querySelector?.('[data-swse-custom-roll-form]');
    const out = form?.querySelector?.('[data-formula-preview-text]');
    if (!form || !out) return;
    const data = this.#formValues(form);
    try {
      out.textContent = CustomRollEngine.buildFormula({ rollSource: data.rollSource, die: data.die, customFormula: data.customFormula, modifier: data.modifier });
      out.classList.remove('is-invalid');
    } catch (err) {
      out.textContent = err?.message ?? '—';
      out.classList.add('is-invalid');
    }
  }

  #applyGuided() {
    const form = this.element?.querySelector?.('[data-swse-custom-roll-form]');
    if (!form) return;
    const d = this.#formValues(form);
    const num = (v) => (v === undefined || v === '' ? null : Number(v));
    const [mode, kind] = String(d.guidedKeepDrop ?? '').split(':');
    const count = num(d.guidedKeepDropCount);
    try {
      const formula = buildGuidedFormula({
        quantity: num(d.guidedQuantity) ?? 1, die: num(d.guidedDie) ?? 20,
        keep: mode === 'keep' ? { mode: kind, count } : null, drop: mode === 'drop' ? { mode: kind, count } : null,
        explode: d.guidedExplode === 'on', rerollOnce: num(d.guidedRerollOnce), rerollRepeat: num(d.guidedRerollRepeat), successAtLeast: num(d.guidedSuccess)
      });
      form.querySelector('input[name="customFormula"]').value = formula;
      form.querySelector('input[name="rollSource"][value="formula"]').checked = true;
      this.#syncRollSource();
      this.#updatePreview();
    } catch (err) {
      ui?.notifications?.warn?.(err?.message ?? 'Invalid guided dice options.');
    }
  }

  async #finishChallenge() {
    const session = this.#challenge;
    if (!session || session.state !== 'active') return;
    try {
      if (session.roundCount) await CustomRollEngine.finishChallenge(session, { actor: CustomRollEngine.getDefaultActor() });
      else session.cancel();
    } catch (err) {
      SWSELogger.error('[CustomRollDialog] Finishing the challenge failed:', err);
      ui?.notifications?.error?.(err?.message ?? playerUiI18n('SWSE.PlayerUI.CustomRoll.Failed'));
    }
    this.render();
  }

  async #onSubmit(event, form) {
    event.preventDefault();
    form = form ?? event.target?.closest?.('[data-swse-custom-roll-form]');
    if (!form) return;
    if (this.#busy) return;
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    this.#busy = true;
    try {
      // Dice Challenge: the first confirmed roll creates the session; its visibility is then fixed for every round.
      let challenge = null;
      if (this.#challenge?.state === 'active' || (data.diceChallenge === 'on' && !this.#challenge)) {
        if (!this.#challenge) {
          const actor = CustomRollEngine.getDefaultActor();
          this.#challenge = new DiceChallengeSession({
            id: foundry.utils.randomID(), userId: game.user.id, actorId: actor?.id ?? null,
            title: data.label || playerUiI18n('SWSE.PlayerUI.CustomRoll.DiceChallenge'),
            visibility: CustomRollEngine.resolveChatVisibility(data.rollMode).rollMode
          });
        }
        challenge = { session: this.#challenge, requestId: foundry.utils.randomID() };
      }
      const outcome = await CustomRollEngine.execute({
        challenge,
        actor: CustomRollEngine.getDefaultActor(),
        rollSource: data.rollSource,
        die: data.die,
        customFormula: data.customFormula,
        modifier: data.modifier,
        dc: data.dc,
        rollMode: data.rollMode,
        label: data.label || playerUiI18n('SWSE.PlayerUI.CustomRoll.DefaultLabel')
      });
      // The round was rolled and counted but its chat card failed: say so plainly. Nothing is rerolled to repair it.
      if (outcome?.challenge?.published === false) {
        ui?.notifications?.warn?.(`Round ${outcome.challenge.round} was rolled and counted (${outcome.roll?.total}), but its chat card could not be posted: ${outcome.challenge.publishError}`);
      }
    } catch (err) {
      SWSELogger.error('[CustomRollDialog] Custom roll failed:', err);
      ui?.notifications?.error?.(err?.message ?? playerUiI18n('SWSE.PlayerUI.CustomRoll.Failed'));
    } finally {
      this.#busy = false;
      if (this.#challenge) this.render(); // restore the active challenge state (running total, history, locked visibility)
    }
  }

  /** Category launcher: hand the default actor to the canonical roll workflow (its own pre-roll dialog); this app rolls nothing itself. */
  async #launchMechanical(kind) {
    const select = this.element?.querySelector?.(`[data-mechanical-key="${kind}"]`);
    try {
      const out = await launchMechanicalRoll({ kind, key: select?.value ?? null, actor: CustomRollEngine.getDefaultActor(), user: game.user, rollers: getCommandRollers() });
      if (out.status !== 'ok' && out.status !== 'cancelled') ui?.notifications?.warn?.(out.message ?? 'That roll is not available.');
    } catch (err) {
      SWSELogger.error('[CustomRollDialog] Mechanical roll failed:', err);
      ui?.notifications?.error?.(err?.message ?? playerUiI18n('SWSE.PlayerUI.CustomRoll.Failed'));
    }
  }

  #resetForm() {
    const form = this.element?.querySelector?.('[data-swse-custom-roll-form]');
    if (!form) return;
    form.reset();
    this.#syncRollSource();
  }

  #syncRollSource() {
    const form = this.element?.querySelector?.('[data-swse-custom-roll-form]');
    if (!form) return;
    const source = form.querySelector('input[name="rollSource"]:checked')?.value === 'formula' ? 'formula' : 'die';
    form.dataset.rollSource = source;
  }
}

export default CustomRollDialog;
