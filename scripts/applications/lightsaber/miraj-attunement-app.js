/**
 * Miraj Attunement Dialog
 *
 * Holographic AI guide for lightsaber attunement
 * Displayed immediately after successful construction
 *
 * Orchestration layer:
 * - UI renders decision point
 * - Routes to WeaponsEngine for attunement
 * - No cross-engine calls
 * - No duplicate eligibility checks
 */

import { BaseSWSEAppV2 } from "/systems/foundryvtt-swse/scripts/apps/base/base-swse-appv2.js";
import { attunementBlockedReason, attuneLightsaberFromDialog } from "/systems/foundryvtt-swse/scripts/applications/lightsaber/lightsaber-attunement-flow.js";
import { SWSELogger } from "/systems/foundryvtt-swse/scripts/core/logger.js";
import { getActorSheetTheme, buildActorSheetThemeStyle } from "/systems/foundryvtt-swse/scripts/theme/actor-sheet-theme-registry.js";
import { getActorSheetMotionStyle, buildActorSheetMotionStyle } from "/systems/foundryvtt-swse/scripts/theme/actor-sheet-motion-registry.js";

export class MirajAttunementApp extends BaseSWSEAppV2 {
  constructor(actor, weapon, options = {}) {
    super(options);
    this.actor = actor;
    this.weapon = weapon;
  }

  static #current = null;

  /** One window at a time: opening it for another lightsaber replaces it. */
  static open(actor, weapon) {
    const open = this.#current;
    if (open?.rendered && open.actor?.id === actor?.id && open.weapon?.id === weapon?.id) { open.bringToFront?.(); return open; }
    open?.close?.();
    this.#current = new this(actor, weapon, { id: `miraj-attunement-${weapon.id}` });
    this.#current.render(true);
    return this.#current;
  }

  static DEFAULT_OPTIONS = foundry.utils.mergeObject(foundry.utils.deepClone(super.DEFAULT_OPTIONS ?? {}), {
    id: "miraj-attunement",
    classes: ["swse", "miraj-attunement", "swse-theme-holo"],
    window: {
      icon: "fas fa-jedi",
      title: "⚡ Miraj — The Force Resonates",
      resizable: false,
      minimizable: false,
      draggable: true
    },
    position: {
      width: 480,
      height: "auto"
    }
  });

  static PARTS = {
    form: {
      template: "systems/foundryvtt-swse/templates/applications/lightsaber/miraj-attunement.hbs"
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);

    const themeKey = getActorSheetTheme(this.actor?.getFlag?.('foundryvtt-swse', 'sheetTheme'));
    const motionStyle = getActorSheetMotionStyle(this.actor?.getFlag?.('foundryvtt-swse', 'sheetMotionStyle'));
    return {
      ...context,
      actor: this.actor,
      weapon: this.weapon,
      weaponName: this.weapon.name,
      blockedReason: attunementBlockedReason(this.actor, this.weapon),
      bladeColor: this.weapon.flags?.['foundryvtt-swse']?.bladeColor || "blue",
      themeStyleInline: buildActorSheetThemeStyle(themeKey),
      motionStyleInline: buildActorSheetMotionStyle(motionStyle)
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);

    const root = this.element;
    if (!root) return;

    // Attune button
    root.querySelector(".attune-yes")?.addEventListener("click", (e) => {
      e.preventDefault();
      this.#onAttuneYes();
    });

    // Decline button
    root.querySelector(".attune-no")?.addEventListener("click", (e) => {
      e.preventDefault();
      this.#onAttuneNo();
    });
  }

  async #onAttuneYes() {
    try {
      const result = await attuneLightsaberFromDialog(this.actor, this.weapon);

      if (!result.success) {
        ui.notifications.warn(result.message);
        return;
      }

      // Success — close and celebrate
      ui.notifications.info(`✨ ${result.message}`);
      this.close();
    } catch (err) {
      SWSELogger.error("Attunement failed:", err);
      ui.notifications.error("Unexpected error during attunement.");
    }
  }

  #onAttuneNo() {
    // Decline attunement — close dialog
    this.close();
    ui.notifications.info("The blade awaits your decision. You can attune it later from the Gear tab.");
  }
}
