/**
 * force-secret-step.js
 *
 * Force Secret selection step plugin for the progression shell.
 * Follows the same stacking model as Force Powers — duplicate selections allowed.
 *
 * Force Secrets are CONDITIONAL — unlocked by engine-defined rules and usually
 * available only after Force Power grants.
 */

import { progressionRoot } from '/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/shell-root.js';
import { ProgressionStepPlugin } from './step-plugin-base.js';
import { ForceSecretEngine } from '../../../engine/progression/engine/force-secret-engine.js';
import { ForceRegistry } from '../../../engine/registries/force-registry.js';
import { AbilityEngine } from '/systems/foundryvtt-swse/scripts/engine/abilities/AbilityEngine.js';
import { getStepGuidance, handleAskMentor, handleAskMentorWithSuggestions, handleAskMentorWithPicker } from './mentor-step-integration.js';
import { swseLogger } from '../../../utils/logger.js';
import { SuggestionService } from '/systems/foundryvtt-swse/scripts/engine/suggestion/SuggestionService.js';
import { SuggestionContextBuilder } from '/systems/foundryvtt-swse/scripts/engine/progression/suggestion/suggestion-context-builder.js';
import { normalizeDetailPanelData } from '../detail-rail-normalizer.js';
import { buildOptionCardAction } from '../shell/option-card-action.js';
import { buildClassGrantLedger, mergeLedgerIntoPending } from '/systems/foundryvtt-swse/scripts/engine/progression/utils/class-grant-ledger-builder.js';
import { compileProgressionSearchQuery, buildProgressionSearchText } from '../utils/progression-search.js';


const SECRET_RECOMMENDED_NAMES = new Set([
  'Quicken Power',
  'Distant Power',
  'Devastating Power',
  'Debilitating Power',
  'Shaped Power',
]);

const SECRET_CATEGORY_DEFS = [
  { key: 'recommended', label: 'Recommended', icon: 'fa-lightbulb', isMajor: true },
  { key: 'reach-shape', label: 'Reach / Shape', icon: 'fa-draw-polygon', isMajor: true },
  { key: 'action-economy', label: 'Action Economy', icon: 'fa-bolt', isMajor: true },
  { key: 'damage-condition', label: 'Damage / Condition', icon: 'fa-burst', isMajor: true },
  { key: 'reliability-resistance', label: 'Reliability / Resistance', icon: 'fa-shield-halved', isMajor: true },
  { key: 'knowledge-mentorship', label: 'Knowledge / Mentorship', icon: 'fa-book-open-reader', isMajor: true },
];

const SECRET_CATEGORY_BY_NAME = Object.freeze({
  'distant power': ['reach-shape'],
  'remote power': ['reach-shape'],
  'enlarged power': ['reach-shape'],
  'multitarget power': ['reach-shape'],
  'shaped power': ['reach-shape'],

  'quicken power': ['action-economy'],
  'linked power': ['action-economy'],
  'extend power': ['action-economy'],

  'devastating power': ['damage-condition'],
  'debilitating power': ['damage-condition'],
  'corrupted power': ['damage-condition'],

  'pure power': ['reliability-resistance'],
  'unconditional power': ['reliability-resistance'],

  'mentor': ['knowledge-mentorship'],
  'holocron loremaster': ['knowledge-mentorship'],
});

export class ForceSecretStep extends ProgressionStepPlugin {
  constructor(descriptor) {
    super(descriptor);
    this._allSecrets = [];
    this._legalSecrets = [];
    this._filteredSecrets = [];
    this._searchQuery = '';
    this._focusedSecretId = null;
    this._activeCategory = 'recommended';
    this._categorySidebarCollapsed = false;

    // Stacking model: secret -> count (same as Force Powers)
    this._committedSecretCounts = new Map();

    this._selectionBudget = 0;
    this._suggestedSecrets = [];  // Suggested force secrets
    this._renderAbort = null;
    this._utilityUnlisteners = [];
  }

  get descriptor() { return this._descriptor; }

  async onStepEnter(shell) {
    try {
      if (!ForceRegistry._initialized) {
        await ForceRegistry.init();
      }

      this._allSecrets = ForceRegistry.byType('secret') || [];
      this._hydrateCommittedFromSession(shell);

      // PHASE 3: Determine picks available using class progression features + engine choice budget
      const entitlements = await this._resolveSecretEntitlements(shell);
      // entitlements.remaining is total minus the pending draft selections, and
      // every use site below subtracts the selected count again — storing it
      // here made a two-pick entitlement with one draft pick look complete and
      // blocked the second legal choice. The budget is the total.
      this._selectionBudget = Number(entitlements.total ?? 0);

      // PHASE 3.1: Pass shell to access pending class grants
      await this._computeLegalSecrets(shell.actor, shell);
      this._applyFilters();

      // Get suggested force secrets
      await this._getSuggestedSecrets(shell.actor, shell);

      shell.mentor.askMentorEnabled = true;

      swseLogger.debug(
        `[ForceSecretStep] Entered: ${this._allSecrets.length} total, ${this._legalSecrets.length} legal, ${this._selectionBudget} picks`
      );
    } catch (e) {
      swseLogger.error('[ForceSecretStep.onStepEnter]', e);
      this._allSecrets = [];
      this._selectionBudget = 0;
    }
  }

  _hydrateCommittedFromSession(shell) {
    this._committedSecretCounts.clear();
    const values = shell?.progressionSession?.draftSelections?.forceSecrets || [];
    if (!Array.isArray(values)) return;
    for (const entry of values) {
      const id = entry?.id || entry?._id || entry?.secretId || entry?.name || entry;
      const count = Math.max(0, Number(entry?.count ?? 1) || 0);
      if (id && count > 0) this._committedSecretCounts.set(id, count);
    }
  }

  async onStepExit(shell) {
    this._utilityUnlisteners.forEach(fn => fn());
    this._utilityUnlisteners = [];
  }

  async onDataReady(shell) {
    if (!progressionRoot(shell)) return;

    // Clean up old listeners before attaching new ones
    this._renderAbort?.abort();
    this._renderAbort = new AbortController();
    const { signal } = this._renderAbort;

    const onSearch = e => {
      this._searchQuery = e.detail.query;
      this._applyFilters();
      shell.requestRender({ preserveScroll: true, reason: 'force-secret-step:onSearch', regions: ['work-surface', 'utility'] });
    };
    const onFilter = e => {
      this._applyFilters();
      shell.requestRender({ preserveScroll: true, reason: 'force-secret-step:onFilter', regions: ['work-surface', 'utility'] });
    };
    const onSort = e => {
      this._applyFilters();
      shell.requestRender({ preserveScroll: true, reason: 'force-secret-step:onSort', regions: ['work-surface', 'utility'] });
    };

    progressionRoot(shell).addEventListener('prog:utility:search', onSearch, { signal });
    progressionRoot(shell).addEventListener('prog:utility:filter', onFilter, { signal });
    progressionRoot(shell).addEventListener('prog:utility:sort', onSort, { signal });

    this._utilityUnlisteners = [
      () => progressionRoot(shell)?.removeEventListener('prog:utility:search', onSearch),
      () => progressionRoot(shell)?.removeEventListener('prog:utility:filter', onFilter),
      () => progressionRoot(shell)?.removeEventListener('prog:utility:sort', onSort),
    ];
  }

  async getStepData(context) {
    const committedSummary = Array.from(this._committedSecretCounts.entries()).map(([id, count]) => {
      const secret = this._allSecrets.find(s => s.id === id);
      return { id, name: secret?.name || id, count };
    });

    const { suggestedIds, hasSuggestions, confidenceMap } = this.formatSuggestionsForDisplay(this._suggestedSecrets);
    const secrets = this._filteredSecrets.map(s => this._formatSecretCard(s, suggestedIds, confidenceMap));
    const browserModel = this._buildBrowserModel(secrets, suggestedIds, confidenceMap);

    return {
      secrets,
      focusedSecretId: this._focusedSecretId,
      committedCounts: Object.fromEntries(this._committedSecretCounts),
      committedSummary,
      remainingPicks: Math.max(0, this._selectionBudget - Array.from(this._committedSecretCounts.values()).reduce((sum, c) => sum + c, 0)),
      selectionBudget: this._selectionBudget,
      // Retained for the footer and summary copy. The cards' SELECT control
      // reads the per-card cardAction DTO instead.
      canAddMore: this._canSelectMoreSecrets(),
      hasSuggestions,
      suggestedSecretIds: Array.from(suggestedIds),
      confidenceMap: Array.from(confidenceMap.entries()).reduce((acc, [id, data]) => {
        acc[id] = data;
        return acc;
      }, {}),
      ...browserModel,
    };
  }

  getSelection() {
    const totalSelected = Array.from(this._committedSecretCounts.values()).reduce((sum, c) => sum + c, 0);
    return {
      selected: Array.from(this._committedSecretCounts.keys()),
      count: totalSelected,
      isComplete: totalSelected >= this._selectionBudget,
    };
  }

  async onItemFocused(secretId, shell) {
    const secret = this._allSecrets.find(s => s.id === secretId);
    if (!secret) return;

    this._focusedSecretId = secretId;
    shell.focusedItem = secret;
    // Focus inspects; it does not speak at Ask Mentor priority. This used to
    // call handleAskMentor(), which presents at priority 50 — so merely
    // clicking a card overrode the build recommendation exactly as though
    // the player had pressed Ask Mentor. MentorChoiceReactionRouter still
    // composes a focus reaction at focusReaction priority.
    // The shell owns the repaint for shell-routed focus: it folds this
    // declaration into the single update it already schedules.
    return { handled: true, dirty: ['details'], structural: false, recommendationRelevant: false };
  }

  async onItemHovered(secretId, shell) {
    // Lightweight hover
  }

  async onItemCommitted(secretId, shell) {
    const secret = this._allSecrets.find(s => s.id === secretId);
    if (!secret) return;

    const currentCount = this._committedSecretCounts.get(secretId) ?? 0;
    const totalSelected = Array.from(this._committedSecretCounts.values()).reduce((sum, c) => sum + c, 0);

    if (totalSelected < this._selectionBudget) {
      this._committedSecretCounts.set(secretId, currentCount + 1);
    }

    const secretsList = Array.from(this._committedSecretCounts.entries())
      .filter(([_, count]) => count > 0)
      .map(([secretId, count]) => {
        const secret = this._allSecrets.find(s => String(s?.id || s?._id) === String(secretId));
        return {
          id: secretId,
          secretId,
          name: secret?.name || String(secretId),
          type: 'force-secret',
          count,
        };
      });

    await this._commitNormalized(shell, 'forceSecrets', secretsList);

    // Update observable build intent (Phase 6 solution)
    if (shell?.buildIntent && this.descriptor?.stepId) {
      shell.buildIntent.commitSelection(this.descriptor.stepId, 'forceSecrets', secretsList);
    }

    this._focusedSecretId = secretId;
    shell.focusedItem = secret;
    return { handled: true, dirty: [], structural: true, recommendationRelevant: true };
  }


  async handleAction(action, event, target, shell) {
    if (action === 'select-force-secret-category') {
      event?.preventDefault?.();
      event?.stopPropagation?.();
      const category = target?.dataset?.category || target?.closest?.('[data-category]')?.dataset?.category;
      if (!category) return true;
      this._activeCategory = category;
      this._searchQuery = '';
      await shell?.requestRender?.({ preserveScroll: true, reason: 'force-secret-category', regions: ['work-surface', 'utility'] });
      return true;
    }

    if (action === 'toggle-force-secret-category-sidebar') {
      event?.preventDefault?.();
      event?.stopPropagation?.();
      this._categorySidebarCollapsed = !this._categorySidebarCollapsed;
      await shell?.requestRender?.({ preserveScroll: true, reason: 'force-secret-category-sidebar', regions: ['work-surface', 'utility'] });
      return true;
    }

    if (action === 'reset-force-secret-browser') {
      event?.preventDefault?.();
      event?.stopPropagation?.();
      this._searchQuery = '';
      this._activeCategory = 'recommended';
      this._categorySidebarCollapsed = false;
      await shell?.requestRender?.({ preserveScroll: true, reason: 'force-secret-browser-reset', regions: ['work-surface', 'utility'] });
      return true;
    }

    return false;
  }

  renderWorkSurface(stepData) {
    return {
      template: 'systems/foundryvtt-swse/templates/apps/progression-framework/steps/force-secret-work-surface.hbs',
      data: stepData,
    };
  }

  renderDetailsPanel(focusedItem) {
    if (!focusedItem) {
      return this.renderDetailsPanelEmptyState();
    }

    const currentCount = this._committedSecretCounts.get(focusedItem.id) ?? 0;
    const totalSelected = Array.from(this._committedSecretCounts.values()).reduce((sum, c) => sum + c, 0);
    const canAddMore = totalSelected < this._selectionBudget;

    // Normalize detail panel data for canonical display (no fabrication)
    const normalized = normalizeDetailPanelData(focusedItem, 'force_secret');

    return {
      template: 'systems/foundryvtt-swse/templates/apps/progression-framework/details-panel/force-secret-details.hbs',
      data: {
        secret: focusedItem,
        description: focusedItem.description || focusedItem.system?.description || '',
        prerequisites: focusedItem.system?.prerequisites || null,
        selectedCount: currentCount,
        canAddMore,
        buttonLabel: currentCount > 0 ? 'Choose This Secret Again' : 'Choose This Secret',
        // Add normalized fields for enhanced detail rail
        canonicalDescription: normalized.description,
        metadataTags: normalized.metadataTags,
        hasMentorProse: normalized.fallbacks.hasMentorProse,
      },
    };
  }

  renderDetailsPanelEmptyState() {
    return {
      template: 'systems/foundryvtt-swse/templates/apps/progression-framework/details-panel/empty-state.hbs',
      data: {
        icon: 'fa-eye-slash',
        message: 'Select a Force Secret to review its knowledge and costs.',
      },
    };
  }

  validate() {
    const totalSelected = Array.from(this._committedSecretCounts.values()).reduce((sum, c) => sum + c, 0);
    const isValid = totalSelected >= this._selectionBudget;
    const errors = isValid ? [] : [
      `Select ${this._selectionBudget - totalSelected} more Force Secret(s).`,
    ];
    return { isValid, errors, warnings: [] };
  }

  getBlockingIssues() {
    const totalSelected = Array.from(this._committedSecretCounts.values()).reduce((sum, c) => sum + c, 0);
    const remaining = this._selectionBudget - totalSelected;
    if (remaining <= 0) return [];
    return [`${remaining} Force Secret(s) remaining`];
  }

  getWarnings() {
    return [];
  }

  getRemainingPicks() {
    const totalSelected = Array.from(this._committedSecretCounts.values()).reduce((sum, c) => sum + c, 0);
    const remaining = this._selectionBudget - totalSelected;

    if (remaining <= 0) {
      const summaryParts = Array.from(this._committedSecretCounts.entries()).map(([id, count]) => {
        const secret = this._allSecrets.find(s => s.id === id);
        const name = secret?.name || id;
        return count > 1 ? `${name} ×${count}` : name;
      });
      const label = summaryParts.length > 0
        ? `✓ ${summaryParts.join(', ')}`
        : `✓ ${totalSelected} Selected`;
      return [{ label, count: 0, total: Math.max(0, Number(this._selectionBudget || 0)), selected: Math.max(0, totalSelected), isWarning: false }];
    }

    return [{ label: 'Force Secret(s)', count: Math.max(0, remaining), total: Math.max(0, Number(this._selectionBudget || 0)), selected: Math.max(0, totalSelected), isWarning: true }];
  }

  getUtilityBarConfig() {
    return {
      mode: 'rich',
      search: {
        enabled: true,
        placeholder: 'Search Force Secrets…',
      },
      filters: [],
      sorts: [
        { id: 'name', label: 'Alphabetical' },
      ],
    };
  }

  getUtilityBarMode() {
    return 'rich';
  }

  getMentorContext(shell) {
    return getStepGuidance(shell.actor, 'force-secrets', shell)
      || 'The path to deeper understanding awaits.';
  }

  async onAskMentor(shell) {
    // If we have suggestions, use the advisory system instead of standard guidance
    if (this._suggestedSecrets && this._suggestedSecrets.length > 0) {
      await handleAskMentorWithPicker(shell.actor, 'force-secrets', this._suggestedSecrets, shell, {
        domain: 'force-secrets',
        archetype: 'your force secret choice',
        stepLabel: 'Force secrets'
      }, async (selected) => {
        const id = selected?.id || selected?._id || selected?.secretId;
        if (!id) return;
        // One canonical commit through the shell: the old focus + commit +
        // render triple repainted twice for a single choice.
        await shell.commitSuggestionFromMentor({ stepId: 'force-secrets', itemId: id, source: 'ask-mentor' });
      });
    } else {
      // Fallback to standard guidance if no suggestions
      await handleAskMentor(shell.actor, 'force-secrets', shell);
    }
  }

  getMentorMode() {
    return 'interactive';
  }

  // Private helpers

  /**
   * PHASE 3: Resolve Force Secret entitlements from class progression features
   * Primary source: class level progression features (force_secret_choice)
   * Secondary: engine choice budget from feature dispatcher
   * Fallback: actor state for compatibility
   */
  async _resolveSecretEntitlements(shell) {
    const { resolveForceSecretEntitlements } = await import(
      '/systems/foundryvtt-swse/scripts/engine/progression/utils/force-suite-resolution.js'
    );

    // Note: engine data not available in this context, so pass null
    const entitlements = resolveForceSecretEntitlements(shell, null, shell?.actor);

    if (entitlements.isBlocked) {
      swseLogger.log(
        `[ForceSecretStep] Force Secrets blocked — no class grant resolved`,
        { reasons: entitlements.reasons }
      );
    } else if (entitlements.isEmpty && entitlements.total > 0) {
      swseLogger.debug(
        `[ForceSecretStep] Force Secrets available but not yet selected`,
        { total: entitlements.total, reasons: entitlements.reasons }
      );
    }

    return entitlements;
  }

  async _computeLegalSecrets(actor, shell = null) {
    this._legalSecrets = [];

    // Build pending state including class-granted features
    const pending = this._buildPendingStateWithClassGrants(actor, shell);

    // PHASE 3.1: Pass pending state so prerequisites see class-granted features
    for (const secret of this._allSecrets) {
      const assessment = AbilityEngine.evaluateAcquisition(actor, secret, pending);

      if (assessment.legal) {
        this._legalSecrets.push(secret);
      }
    }

    swseLogger.debug(`[ForceSecretStep] Legal secrets: ${this._legalSecrets.length} of ${this._allSecrets.length}`);
  }

  /**
   * Build pending state with class-granted features for prerequisite evaluation.
   * @private
   */
  _getSelectedClassForPendingState(shell = null) {
    const session = shell?.progressionSession && shell.progressionSession !== shell ? shell.progressionSession : null;
    const read = (container) => container?.get?.('class') ?? container?.class ?? null;
    const candidates = [
      shell?.getSelection?.('class'),
      shell?.buildIntent?.getSelection?.('class'),
      read(shell?.draftSelections),
      read(shell?.committedSelections),
      session?.getSelection?.('class'),
      session?.buildIntent?.getSelection?.('class'),
      read(session?.draftSelections),
      read(session?.committedSelections),
    ];
    for (const candidate of candidates) {
      if (!candidate) continue;
      return Array.isArray(candidate) ? candidate.find(Boolean) || null : candidate;
    }
    return null;
  }

  _buildPendingStateWithClassGrants(actor, shell = null) {
    const basePending = {
      attributes: shell?.progressionSession?.draftSelections?.attributes || null,
      selectedClass: this._getSelectedClassForPendingState(shell),
      selectedFeats: [],
      selectedTalents: [],
      selectedSkills: [],
      skillRanks: {},
      grantedFeats: [],
    };

    // Derive class-granted features
    const selectedClass = basePending.selectedClass;
    if (selectedClass && actor) {
      const ledger = buildClassGrantLedger(actor, selectedClass, basePending);
      return mergeLedgerIntoPending(basePending, ledger);
    }

    return basePending;
  }

  _applyFilters() {
    let filtered = [...this._legalSecrets];

    // Canonical rich search: name + description/benefit (picked up
    // automatically by buildProgressionSearchText) + the player-facing
    // supplemental fields this step already exposed. Supports AND/OR/NOT/
    // wildcards/quoted phrases; see utils/progression-search.js.
    if (this._searchQuery) {
      const compiled = compileProgressionSearchQuery(this._searchQuery);
      filtered = filtered.filter(s => compiled.test(this._secretSearchText(s)));
    }

    filtered.sort((a, b) => String(a?.name || '').localeCompare(String(b?.name || '')));
    this._filteredSecrets = filtered;
  }

  // ---------------------------------------------------------------------------
  // Suggestions
  // ---------------------------------------------------------------------------

  /**
   * Get suggested force secrets from SuggestionService
   * Recommendations based on class, force powers, and other selections
   * @private
   */
  async _getSuggestedSecrets(actor, shell) {
    try {
      // Build characterData from shell's buildIntent/committedSelections
      const characterData = this._buildCharacterDataFromShell(shell);

      // Get suggestions from SuggestionService
      const suggested = await SuggestionService.getSuggestions(actor, (shell?.mode || shell?.progressionSession?.mode || 'chargen'), {
        domain: 'force-secrets',
        available: this._legalSecrets,
        pendingData: SuggestionContextBuilder.buildPendingData(actor, characterData),
        engineOptions: { includeFutureAvailability: true },
        persist: true
      });

      // Store top suggestions
      this._suggestedSecrets = (suggested || []).slice(0, 3);
    } catch (err) {
      swseLogger.warn('[ForceSecretStep] Suggestion service error:', err);
      this._suggestedSecrets = [];
    }
  }

  /**
   * Extract character data from shell for suggestion engine
   * Allows suggestions to understand what choices have been made so far
   * @private
   */
  _buildCharacterDataFromShell(shell) {
    if (!shell?.buildIntent) {
      return {};
    }

    return shell.buildIntent.toCharacterData();
  }

  _formatSecretCard(secret, suggestedIds = new Set(), confidenceMap = new Map()) {
    const id = String(secret?.id || secret?._id || this._normalizeLookupKey(secret?.name));
    const isSuggested = this.isSuggestedItem(id, suggestedIds) || this.isSuggestedItem(secret?.id, suggestedIds);
    const confidenceData = confidenceMap.get ? (confidenceMap.get(id) || confidenceMap.get(secret?.id)) : (confidenceMap[id] || confidenceMap[secret?.id]);
    const categoryKeys = this._getSecretCategoryKeys(secret);
    const primaryCategory = SECRET_CATEGORY_DEFS.find(category => categoryKeys.includes(category.key) && category.key !== 'recommended')
      || SECRET_CATEGORY_DEFS.find(category => categoryKeys.includes(category.key))
      || SECRET_CATEGORY_DEFS[0];
    return {
      ...secret,
      id,
      _id: secret?._id || id,
      categoryKeys,
      searchCategoryLabel: primaryCategory?.label || 'Force Secret',
      costLabel: this._getSecretCostLabel(secret),
      isSuggested,
      isFocused: this._focusedSecretId && String(id) === String(this._focusedSecretId),
      isSelected: this._committedSecretCounts.has(id),
      // Per-card budget decision. The template used to reach the step-level
      // flag through `../canAddMore`, whose depth depended on how the surface
      // grouped its lists.
      cardAction: buildOptionCardAction({
        canSelect: this._canSelectMoreSecrets(),
        selected: this._committedSecretCounts.has(id),
        name: secret?.name || '',
        title: 'Choose this Force Secret',
      }),
      shortSummary: this._stripHtml(secret?.description || secret?.system?.description || secret?.system?.benefit || ''),
      badgeLabel: isSuggested ? 'Recommended' : null,
      badgeCssClass: isSuggested ? 'prog-badge--suggested' : null,
      confidenceLevel: confidenceData?.confidenceLevel || null,
    };
  }

  /**
   * Whether the step's entitlement still admits another Force Secret.
   * @returns {boolean}
   * @private
   */
  _canSelectMoreSecrets() {
    const total = Array.from(this._committedSecretCounts.values()).reduce((sum, c) => sum + c, 0);
    return total < this._selectionBudget;
  }

  _normalizeSearchText(value) {
    return String(value || '').trim().toLowerCase();
  }

  _normalizeLookupKey(value) {
    return String(value || '')
      .trim()
      .toLowerCase()
      .replace(/[’']/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  _stripHtml(value) {
    return String(value || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim();
  }

  _getSecretCostLabel(secret) {
    const system = secret?.system || {};
    return String(system.cost || system.costText || system.alternativeCost || '').trim();
  }

  _secretSearchText(secret) {
    const system = secret?.system || {};
    return buildProgressionSearchText(secret, [
      system.cost,
      system.alternativeCost,
      ...(Array.isArray(secret?.tags) ? secret.tags : []),
      ...(Array.isArray(system.tags) ? system.tags : []),
      this._getSecretCategoryKeys(secret).join(' '),
    ]);
  }

  _getSecretCategoryKeys(secret) {
    const name = String(secret?.name || '').trim();
    const normalizedName = this._normalizeSearchText(name);
    const keys = new Set();
    if (SECRET_RECOMMENDED_NAMES.has(name)) keys.add('recommended');
    for (const key of SECRET_CATEGORY_BY_NAME[normalizedName] || []) keys.add(key);
    if (keys.size === 0) keys.add('knowledge-mentorship');
    return Array.from(keys);
  }

  _makeCategoryOption(def, secrets) {
    const matching = secrets.filter(secret => this._getSecretCategoryKeys(secret).includes(def.key));
    return {
      ...def,
      totalCount: matching.length,
      isActive: this._activeCategory === def.key,
    };
  }

  _buildBrowserModel(formattedSecrets, suggestedIds = new Set(), confidenceMap = new Map()) {
    const allSecrets = Array.isArray(formattedSecrets) ? formattedSecrets : [];
    const allLegalFormatted = (this._legalSecrets || []).map(secret => this._formatSecretCard(secret, suggestedIds, confidenceMap));
    const categoryOptions = SECRET_CATEGORY_DEFS.map(def => this._makeCategoryOption(def, allLegalFormatted));
    const hasSearchQuery = Boolean(this._searchQuery);
    const activeCategory = categoryOptions.find(category => category.key === this._activeCategory)
      || categoryOptions.find(category => category.key === 'recommended')
      || categoryOptions[0]
      || null;
    if (activeCategory && this._activeCategory !== activeCategory.key) this._activeCategory = activeCategory.key;

    const activeCategorySecrets = hasSearchQuery
      ? []
      : allSecrets.filter(secret => this._getSecretCategoryKeys(secret).includes(this._activeCategory));
    const searchResults = hasSearchQuery ? allSecrets : [];

    return {
      hasSearchQuery,
      searchQueryLabel: this._searchQuery,
      categorySidebarCollapsed: this._categorySidebarCollapsed,
      categoryOptions,
      activeCategoryLabel: activeCategory?.label || 'Recommended',
      activeCategoryIcon: activeCategory?.icon || 'fa-lightbulb',
      activeCategoryCount: activeCategorySecrets.length,
      activeCategorySecrets,
      searchResults,
      searchResultCount: searchResults.length,
      totalLegalSecretCount: allLegalFormatted.length,
    };
  }
  getAutoAdvanceConfig(shell) {
    return {
      enabled: true,
      delayMs: 700,
      requireNoRemainingPicks: true,
    };
  }

}
