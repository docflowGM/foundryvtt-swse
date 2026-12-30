/**
 * SWSE Combat Action Browser
 * -----------------------------------------
 * - Opens from Sidebar (⚔️ button)
 * - Opens from Token HUD button
 * - Two tabs: Character | Vehicle
 * - Search + Filter
 * - Greyed-out unavailable actions with tooltip
 * - Auto-roll integration
 * - Favorites (pinned actions)
 */

import { CombatActionsMapper } from "/systems/foundryvtt-swse/scripts/combat/utils/combat-actions-mapper.js";
import { SWSERoll } from "/systems/foundryvtt-swse/scripts/combat/rolls/enhanced-rolls.js";
import SWSEApplication from "/systems/foundryvtt-swse/scripts/apps/base/swse-application-v2.js";
import { presentCombatOutcome } from "/systems/foundryvtt-swse/scripts/ui/combat/combat-outcome-presenter.js";
import { CombatWorkflowResult } from "/systems/foundryvtt-swse/scripts/engine/combat/workflow/combat-workflow-result.js";
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";

export class SWSECombatActionBrowser extends SWSEApplication {

  static PARTS = {
    content: { template: 'systems/foundryvtt-swse/templates/apps/combat-action-browser.hbs' }
  };

  static DEFAULT_OPTIONS = foundry.utils.mergeObject(foundry.utils.deepClone(SWSEApplication.DEFAULT_OPTIONS ?? {}),
    {
      id: 'swse-combat-action-browser',
      classes: ['swse', 'swse-action-browser'],
      position: { width: 700, height: 600 },
      window: { title: 'Combat Actions', resizable: true }
    }
  );


  /**
   * AppV2 contract: Foundry reads options from `defaultOptions`, not `DEFAULT_OPTIONS`.
   * This bridges legacy apps to the V2 accessor.
   * @returns {object}
   */
  static get defaultOptions() {
    const base = super.defaultOptions ?? super.DEFAULT_OPTIONS ?? {};
    const legacy = this.DEFAULT_OPTIONS ?? {};
    const clone = foundry.utils?.deepClone?.(base)
      ?? foundry.utils?.duplicate?.(base)
      ?? { ...base };
    return foundry.utils.mergeObject(clone, legacy);
  }

/* ------------------------------- */
  /* Initialization                   */
  /* ------------------------------- */

  static init() {
    // DISABLED: The _addSidebarButton() method was appending directly to #sidebar-tabs using appendChild(),
    // which created ChildList mutations at 194ms during boot. These DOM mutations occurred before Foundry's
    // sidebar controller could properly initialize the tabs, causing:
    // - ui.sidebar.activeTab to become undefined
    // - All tabs to have active: false
    // - Sidebar tabs to display as display: none
    //
    // The appendChild() operation breaks Foundry's internal tab structure tracking.
    // The combat action browser button should be registered through Foundry's proper UI systems,
    // not by directly mutating the sidebar-tabs DOM.
    //
    // this._addSidebarButton();

    this._addHUDButtonHook();
  }

  /**
   * DEPRECATED: This method directly manipulated the sidebar DOM using appendChild(),
   * which broke Foundry's tab activation system during boot.
   *
   * The method should be replaced with a proper tab registration approach
   * that doesn't mutate the sidebar structure directly.
   *
   * @deprecated Use proper Foundry UI registration instead
   * @private
   */
  static _addSidebarButton() {
    // DISABLED CODE BELOW - DO NOT USE
    /*
    Hooks.on('renderSidebar', () => {
      const sidebar = document.querySelector('#sidebar-tabs');
      if (!sidebar) {return;}

      if (sidebar.querySelector('.swse-action-browser-tab')) {return;}

      const btn = document.createElement('li');
      btn.classList.add('swse-action-browser-tab');
      btn.innerHTML = `<i class="fa-solid fa-crossed-swords"></i>`;
      btn.title = 'Combat Action Browser';
      btn.addEventListener('click', () => {
        new SWSECombatActionBrowser().render(true);
      });
      sidebar.appendChild(btn);
    });
    */
  }

  static _addHUDButtonHook() {
    Hooks.on('renderTokenHUD', (hud, html) => {
      // Convert to DOM element if needed (v13 compatibility)
      const hudElement = html instanceof HTMLElement ? html : html[0];
      if (!hudElement) {return;}

      const btn = document.createElement('div');
      btn.classList.add('control-icon', 'swse-action-hud');
      btn.innerHTML = `<i class="fa-solid fa-crossed-swords"></i>`;
      btn.title = 'Open Combat Action Browser';

      btn.addEventListener('click', () => {
        new SWSECombatActionBrowser().render(true);
      });

      const colRight = hudElement.querySelector('.col.right');
      if (colRight) {
        colRight.appendChild(btn);
      }
    });
  }

  /* ------------------------------- */
  /* Application Rendering            */
  /* ------------------------------- */

  async _prepareContext(options) {
    await CombatActionsMapper.init();

    const selectedActor = canvas.tokens.controlled[0]?.actor ?? null;

    const data = {
      actor: selectedActor,
      tabs: ['character', 'vehicle'],
      currentTab: this.currentTab ?? 'character',
      character: this._getCharacterActions(selectedActor),
      vehicle: this._getVehicleActions(selectedActor),
      search: this.searchQuery ?? ''
    };

    return data;
  }

  async _onRender(context, options) {
    await super._onRender(context, options);

    const root = this.element;
    if (!(root instanceof HTMLElement)) {return;}

    root.querySelectorAll('.swse-action-tab').forEach(el => {
      el.addEventListener('click', ev => {
        this.currentTab = ev.currentTarget.dataset.swseTab;
        this.render();
      });
    });

    const searchInput = root.querySelector('.swse-action-search');
    if (searchInput) {
      searchInput.addEventListener('keyup', ev => {
        this.searchQuery = ev.target.value.toLowerCase();
        this.render();
      });
    }

    root.querySelectorAll('.swse-action-fav').forEach(el => {
      el.addEventListener('click', ev => {
        const key = ev.currentTarget.dataset.key;
        this._toggleFavorite(key);
        this.render();
      });
    });

    root.querySelectorAll('.swse-action-exec').forEach(el => {
      el.addEventListener('click', ev => {
        const key = ev.currentTarget.dataset.key;
        const type = ev.currentTarget.dataset.actionType;
        this._executeAction(key, type);
      });
    });
  }

  /* ------------------------------- */
  /* Data Preparation                 */
  /* ------------------------------- */

  _getCharacterActions(actor) {
    if (!actor) {return { favorites: [], groups: {} };}

    const all = CombatActionsMapper.getAllActionsBySkill(actor, { workflowValidated: true, validated: true });
    const favoriteKeys = this._getFavorites(actor);

    const groups = {};
    const favs = [];

    for (const [skill, { combatActions, extraUses }] of Object.entries(all)) {
      const combined = [...combatActions, ...extraUses].map(a =>
        this._prepareDisplayAction(a, actor)
      );

      for (const action of combined) {
        if (!this._passesSearch(action)) {continue;}

        if (favoriteKeys.includes(action.key)) {favs.push(action);}

        if (!groups[skill]) {groups[skill] = [];}
        groups[skill].push(action);
      }
    }

    return { favorites: favs, groups };
  }

  _getVehicleActions(actor) {
    if (!actor || actor.type !== 'vehicle') {return { favorites: [], groups: {} };}

    const roles = ['pilot', 'copilot', 'gunner', 'engineer', 'shields', 'commander', 'system operator'];

    const favoriteKeys = this._getFavorites(actor);
    const groups = {};
    const favs = [];

    for (const role of roles) {
      const actions = CombatActionsMapper.getActionsForCrewPosition(role);
      if (!actions.length) {continue;}

      groups[role] = actions
        .map(a => this._prepareDisplayAction(a, actor))
        .filter(a => this._passesSearch(a));

      for (const a of groups[role]) {
        if (favoriteKeys.includes(a.key)) {favs.push(a);}
      }
    }

    return { favorites: favs, groups };
  }

  _prepareDisplayAction(action, actor) {
    const enh = CombatActionsMapper.getEnhancementsForAction(action.key, actor);
    const canUse = this._canActorUseAction(actor, action);

    return {
      ...action,
      canUse,
      disabled: !canUse,
      tooltip: canUse ? '' : this._explainWhyCantUse(actor, action),
      enhancements: enh,
      hasEnhancements: enh.length > 0,
      isFavorite: this._getFavorites(actor).includes(action.key)
    };
  }

  _passesSearch(action) {
    if (!this.searchQuery) {return true;}
    return action.name.toLowerCase().includes(this.searchQuery);
  }

  /* ------------------------------- */
  /* Favorites                       */
  /* ------------------------------- */

  _getFavorites(actor) {
    return actor.getFlag('foundryvtt-swse', 'pinnedActions') ?? [];
  }

  async _toggleFavorite(key) {
    const actor = canvas.tokens.controlled[0]?.actor;
    if (!actor) {return;}

    let favs = this._getFavorites(actor);
    if (favs.includes(key)) {
      favs = favs.filter(f => f !== key);
    } else {
      favs.push(key);
    }

    await ActorEngine.updateActorFlags(actor, 'foundryvtt-swse', 'pinnedActions', favs, { recalc: false });
  }

  /* ------------------------------- */
  /* Execution                        */
  /* ------------------------------- */

  _canActorUseAction(actor, action) {
    if (!actor) {return false;}
    return true;
  }

  _explainWhyCantUse(actor, action) {
    return 'Requirements not met';
  }

  async _executeAction(key, type) {
    const actor = canvas.tokens.controlled[0]?.actor;
    if (!actor) {return;}

    const action = CombatActionsMapper.getAllCombatActions(actor, { workflowValidated: true, validated: true })
      .find(a => a.key === key || a.id === key);
    if (!action) {return;}

    // FC-005: SWSECombat.runCombatAction was never defined at runtime (only a never-registered adapter patch defined it). The canonical runner is
    // the actor sheet's gated, workflow-routed combat action runner; route the explicit action key there. Actors whose sheet has no such runner
    // (vehicles) fail explicitly rather than reaching a non-existent handler or a different action.
    const sheet = actor.sheet;
    if (typeof sheet?._runCanonicalCombatAction !== 'function') {
      ui.notifications?.warn?.(`${action.name ?? 'This combat action'} cannot be run from here: ${actor.name}'s sheet has no combat action runner. Nothing was rolled and no action was spent.`);
      return CombatWorkflowResult.refused('no-combat-action-runner', { notified: true });
    }
    // The sheet runner returns the outcome-status envelope and presents it; presentCombatOutcome is idempotent, so a runner that did not
    // present (or a legacy return) is still shown honestly here rather than dropped.
    const outcome = await sheet._runCanonicalCombatAction(action.key ?? action.id, action, { source: 'combat-action-browser' });
    if (CombatWorkflowResult.isOutcome(outcome)) return presentCombatOutcome(outcome, action);
    return outcome ?? presentCombatOutcome(CombatWorkflowResult.refused('no-effect'), action);
  }
}
