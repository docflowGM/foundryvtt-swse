/**
 * SkillsStep plugin
 *
 * Handles skill selection and training during character generation.
 * Integrates with existing skill registry and training logic.
 * Includes suggested skill selections from SuggestionService (Phase 10).
 *
 * Data:
 * - trainedSkills: Map<skillKey, {trained: boolean, focus?: boolean, misc?: number}>
 * - trainedCount: number (current count)
 * - allowedCount: number (max allowed for this character)
 */

import { progressionRoot } from '/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/shell-root.js';
import { ProgressionStepPlugin } from './step-plugin-base.js';
import { normalizeSkills } from '/systems/foundryvtt-swse/scripts/engine/progression/helpers/step-normalizers.js';
import { getStepGuidance, handleAskMentor, handleAskMentorWithSuggestions, handleAskMentorWithPicker } from './mentor-step-integration.js';
import { swseLogger } from '/systems/foundryvtt-swse/scripts/utils/logger.js';
import { SkillRegistry } from '/systems/foundryvtt-swse/scripts/engine/progression/skills/skill-registry.js';
import { isNonheroicClassRef, getNonheroicClassModel } from '/systems/foundryvtt-swse/scripts/engine/progression/utils/nonheroic-class-model.js';
import { resolveTrainedSkillAllowance } from '/systems/foundryvtt-swse/scripts/engine/progression/utils/trained-skill-allowance.js';
import { ClassesRegistry } from '/systems/foundryvtt-swse/scripts/engine/registries/classes-registry.js';
import { SpeciesRegistry } from '/systems/foundryvtt-swse/scripts/engine/registries/species-registry.js';
import { SuggestionService } from '/systems/foundryvtt-swse/scripts/engine/suggestion/SuggestionService.js';
import { SuggestionContextBuilder } from '/systems/foundryvtt-swse/scripts/engine/progression/suggestion/suggestion-context-builder.js';
import { BeastSubtypeAdapter } from '../adapters/beast-subtype-adapter.js';
import { resolveClassModel, resolveSelectedClassFromShell, getClassSkills } from '/systems/foundryvtt-swse/scripts/engine/progression/utils/class-resolution.js';
import { SkillState } from '/systems/foundryvtt-swse/scripts/engine/progression/skills/skill-state.js';
import { isKnowledgeWildcard, skillDisplayLabel } from '/systems/foundryvtt-swse/scripts/utils/skill-normalization.js';
import { getPendingBackgroundClassSkills } from '/systems/foundryvtt-swse/scripts/engine/progression/backgrounds/background-pending-context-builder.js';
import { BackgroundLedgerCompatibility } from '/systems/foundryvtt-swse/scripts/engine/progression/backgrounds/background-ledger-compatibility.js';
import { extractDescriptionText, normalizeDetailPanelData } from '../detail-rail-normalizer.js';
import { ExtraSkillUseRegistry } from '/systems/foundryvtt-swse/scripts/utils/extra-skill-use-registry.js';
import { PendingEntitlementService } from '/systems/foundryvtt-swse/scripts/engine/progression/utils/pending-entitlement-service.js';
import { FeatRegistry } from '/systems/foundryvtt-swse/scripts/engine/progression/feats/feat-registry.js';
import { buildActorPrerequisiteSnapshot } from '/systems/foundryvtt-swse/scripts/engine/progression/prerequisites/actor-prerequisite-snapshot.js';
import { HouseRuleService } from "/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js";

export class SkillsStep extends ProgressionStepPlugin {
  constructor(descriptor) {
    super(descriptor);

    // State
    this._trainedSkills = new Map();      // skillKey → {trained, focus, misc}
    this._allSkills = [];                 // Full skill list from registry
    this._availableSkills = [];           // Filtered list (constrained for Beast/Droid)
    this._trainedCount = 0;
    this._allowedCount = 1;               // Updated on enter from character data
    this._suggestedSkills = [];           // Suggested skills from SuggestionService
    this._isBeast = false;                // Beast constraint flag
    this._isDroid = false;                // Droid constraint flag
    this._beastSkillList = null;          // Beast skill list if applicable
    this._focusedSkillId = null;          // focused skill for details rail
    this._extraSkillUsesBySkill = {};     // skillKey -> extra skill use list
    this._actorTrainedSkillKeys = new Set(); // Existing actor-trained skills during level-up

    this._skillDerivation = {
      mode: 'fallback-full-chart',
      fallbackReason: 'uninitialized',
      classSkillRefs: 0,
      classSkillMatches: 0,
      backgroundSkillRefs: 0,
      backgroundSkillMatches: 0,
      speciesSkillRefs: 0,
      speciesSkillMatches: 0,
      trainedSelectionMatches: 0,
      skills: [],
    };

    // Event listener cleanup
    this._renderAbort = null;
    this._noChoiceAutoAdvanceStepId = null;
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  /**
   * Ranked suggestions this step already hydrated and sorted.
   * Lets the mentor reuse the same ordering the cards show instead of
   * asking SuggestionService to recompute the top entry.
   * @returns {Array|null}
   */
  getRankedSuggestions() {
    return Array.isArray(this._suggestedSkills) && this._suggestedSkills.length ? this._suggestedSkills : null;
  }

  async onStepEnter(shell) {
    const character = shell.actor?.system || {};

    // Phase 2.7: Check if this is Beast progression
    this._isBeast = shell.progressionSession?.beastContext?.isBeast === true;

    // Phase 3.1: Check if this is Droid progression
    this._isDroid = shell.progressionSession?.droidContext?.isDroid === true;

    // Phase 2.5: Check if this is nonheroic progression
    const isNonheroic = shell.progressionSession?.nonheroicContext?.hasNonheroic === true;

    if (this.isLevelup(shell)) {
      this._allowedCount = this._resolveLevelupAllowedSkillCount(shell, character);
      swseLogger.log('[SkillsStep] Level-up skill entitlement count resolved:', {
        allowedCount: this._allowedCount,
        existingTrained: this._countActorTrainedSkills(character),
        pendingSkillSlots: this._resolvePendingSkillTrainingSlots(shell, character),
      });
    } else if (isNonheroic) {
      // Nonheroic: the canonical Nonheroic class model supplies the base (1) and
      // the shared allowance formula applies PENDING (session) INT plus species
      // modifiers - never the actor's stale stored ability mod (NPC-003).
      this._allowedCount = this._resolveAllowedSkillCount(shell, character);
      swseLogger.log('[SkillsStep] Nonheroic progression - allowed skills:', {
        allowedCount: this._allowedCount,
        isBeast: this._isBeast
      });
    } else {
      // Load allowed skills count from canonical class + INT + species bonus when possible
      this._allowedCount = this._resolveAllowedSkillCount(shell, character);
    }

    // Load existing skill selections from canonical progression state first.
    // In chargen we intentionally do NOT seed from actor.system.skills because
    // base actor documents may contain default skill keys that would make every
    // skill appear legal or preselected.
    this._seedExistingSkills(shell, character);

    // Count current trained
    this._trainedCount = Array.from(this._trainedSkills.values())
      .filter(s => s.trained)
      .length;

    // Reconcile: if INT (or species) changed upstream and a previously legal
    // selection now exceeds the entitlement, drop the excess (newest first) and
    // re-commit so Summary/finalization see only legal picks (NPC-003).
    if (isNonheroic && !this.isLevelup(shell) && this._trainedCount > this._allowedCount) {
      const trainedKeys = Array.from(this._trainedSkills.entries()).filter(([, d]) => d.trained).map(([k]) => k);
      for (const key of trainedKeys.slice(Math.max(0, this._allowedCount))) this._untrainSkill(key);
      const reconciled = normalizeSkills(Array.from(this._trainedSkills.entries()).filter(([, d]) => d.trained).map(([k]) => k));
      if (reconciled) await this._commitNormalized(shell, 'skills', reconciled);
      swseLogger.warn('[SkillsStep] Nonheroic skill selections exceeded the recalculated entitlement; excess removed', {
        allowedCount: this._allowedCount,
      });
    }


// Load full skill list from registry
try {
  if (!SkillRegistry.isBuilt && typeof SkillRegistry.build === 'function') {
    await SkillRegistry.build();
  }
  try {
    if (typeof SpeciesRegistry?.isInitialized === 'function'
      && !SpeciesRegistry.isInitialized()
      && typeof SpeciesRegistry.initialize === 'function') {
      await SpeciesRegistry.initialize();
    }
  } catch (speciesErr) {
    swseLogger.warn('[SkillsStep] Species registry unavailable while resolving species class skills; falling back to pending species context only', {
      error: speciesErr?.message || String(speciesErr),
    });
  }
  let rawSkills = [];
  if (typeof SkillRegistry.list === 'function') {
    rawSkills = SkillRegistry.list();
  } else {
    const skillRegistry = SkillRegistry.getInstance?.() || SkillRegistry;
    rawSkills = await skillRegistry.getSkills?.() || [];
  }
  let normalizedSkills = (rawSkills || []).map((skill) => this._normalizeSkillRecord(skill)).filter(Boolean);

  // Athletics consolidation: if registry didn't already merge (e.g. built before setting changed),
  // do it here so the step's skill list is always consistent.
  const _athleticsStepOn = HouseRuleService.getBoolean('athleticsConsolidation', false);
  if (_athleticsStepOn) {
    const _compKeys = new Set(['acrobatics', 'climb', 'jump', 'swim']);
    const hasAthletics = normalizedSkills.some(s => (s.key || '').toLowerCase() === 'athletics');
    normalizedSkills = normalizedSkills.filter(s => !_compKeys.has((s.key || '').toLowerCase()));
    if (!hasAthletics) {
      normalizedSkills.push(this._normalizeSkillRecord({
        id: 'athletics', _id: 'athletics', name: 'Athletics',
        system: { ability: 'dex', key: 'athletics' }, classes: {}
      }));
    }
  }

  this._allSkills = normalizedSkills;
} catch (err) {
  swseLogger.warn('[SkillsStep] Failed to load skill registry:', err);
  this._allSkills = [];
}

    // Build the feat registry opportunistically so a player who chooses
    // Force Sensitivity and then returns to Skills can be detected even if an
    // older draft stored only a feat id/key instead of the canonical name.
    try {
      if (!FeatRegistry.isBuilt && typeof FeatRegistry.build === 'function') {
        await FeatRegistry.build();
      }
    } catch (featErr) {
      swseLogger.warn('[SkillsStep] Feat registry unavailable while resolving Force Sensitivity skill access; continuing with draft/actor detection only', {
        error: featErr?.message || String(featErr),
      });
    }

    // Phase 2.7: Filter to Beast skill list if applicable
    if (this._isBeast) {
      this._beastSkillList = BeastSubtypeAdapter.getBeastClassSkills();
      this._availableSkills = this._allSkills.filter(skill => {
        const skillName = skill.name || skill.label || skill.id || '';
        return this._beastSkillList.includes(skillName);
      });
      swseLogger.log('[SkillsStep] Beast progression - skills constrained to Beast list:', {
        totalSkills: this._allSkills.length,
        availableSkills: this._availableSkills.length,
        beastSkillList: this._beastSkillList
      });
    } else {
      const derivation = this._deriveAvailableSkills(shell);
      this._skillDerivation = derivation;
      this._availableSkills = derivation.skills
        .slice()
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));

      swseLogger.log('[SkillsStep] Skill availability resolved', {
        mode: derivation.mode,
        totalRegistrySkills: this._allSkills.length,
        classSkillRefs: derivation.classSkillRefs,
        classSkillMatches: derivation.classSkillMatches,
        backgroundSkillRefs: derivation.backgroundSkillRefs,
        backgroundSkillMatches: derivation.backgroundSkillMatches,
        speciesSkillRefs: derivation.speciesSkillRefs,
        speciesSkillMatches: derivation.speciesSkillMatches,
        trainedSelectionMatches: derivation.trainedSelectionMatches,
        availableSkills: derivation.skills.length,
        fallbackReason: derivation.fallbackReason || null,
      });
    }

    // Phase 3.1: Filter out "Use the Force" for Droids (droid constraint: cannot use/train Force skill)
    if (this._isDroid) {
      const beforeCount = this._availableSkills.length;
      this._availableSkills = this._availableSkills.filter(skill => {
        const skillKey = skill.key || skill.id || '';
        const skillName = skill.name || skill.label || '';
        // Exclude "Use the Force" (checked by key and name for safety)
        return !(
          skillKey.toLowerCase() === 'usetheforce' ||
          skillName.toLowerCase() === 'use the force'
        );
      });
      const filtered = beforeCount - this._availableSkills.length;
      if (filtered > 0) {
        swseLogger.debug('[SkillsStep] Droid progression - "Use the Force" excluded from available skills', {
          beforeCount,
          afterCount: this._availableSkills.length,
          filtered
        });
      }
    }

    if (this.isLevelup(shell)) {
      const beforeCount = this._availableSkills.length;
      this._availableSkills = this._filterAlreadyTrainedSkills(this._availableSkills);
      const filtered = beforeCount - this._availableSkills.length;
      if (filtered > 0) {
        swseLogger.debug('[SkillsStep] Level-up skill pick filtered existing trained skills', {
          beforeCount,
          afterCount: this._availableSkills.length,
          filtered,
        });
      }
    }

    await this._loadExtraSkillUses(shell);
    this._scheduleNoChoiceAutoAdvance(shell);

    const prunedCount = this._pruneInvalidTrainedSkills(shell);
    if (prunedCount > 0) {
      swseLogger.debug('[SkillsStep] Pruned invalid trained skills after class/background change', {
        prunedCount,
        remainingTrained: this._trainedCount,
      });
    }

    // Get suggested skills from SuggestionService
    await this._getSuggestedSkills(shell.actor, shell);

    // Enable Ask Mentor
    shell.mentor.askMentorEnabled = true;
  }

  async onDataReady(shell) {
    if (!progressionRoot(shell)) return;

    // Clean up old listeners before attaching new ones
    this._renderAbort?.abort();
    this._renderAbort = new AbortController();
    const { signal } = this._renderAbort;

    // Wire skill checkboxes
    const skillCheckboxes = progressionRoot(shell).querySelectorAll('.skills-step-skill-checkbox');
    skillCheckboxes.forEach(checkbox => {
      checkbox.addEventListener('change', async (e) => {
        e.preventDefault();
        const skillKey = checkbox.dataset.skill;
        const checked = checkbox.checked;

        this._toggleSkill(skillKey, checked);
        await this._refreshSkillSuggestions(shell);
        shell.requestRender({ preserveScroll: true, reason: 'skills-step:onDataReady' });
      }, { signal });
    });

    const trainButtons = progressionRoot(shell).querySelectorAll('.skills-step-train-btn');
    trainButtons.forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const skillKey = btn.dataset.skill;
        this._trainSkill(skillKey);
        await this._refreshSkillSuggestions(shell);
        shell.requestRender({ preserveScroll: true, reason: 'skills-step:onDataReady' });
      }, { signal });
    });

    const untrainButtons = progressionRoot(shell).querySelectorAll('.skills-step-untrain-btn');
    untrainButtons.forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const skillKey = btn.dataset.skill;
        this._untrainSkill(skillKey);
        await this._refreshSkillSuggestions(shell);
        shell.requestRender({ preserveScroll: true, reason: 'skills-step:onDataReady' });
      }, { signal });
    });

    const resetBtn = progressionRoot(shell).querySelector('.skills-step-reset-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._resetAllSkills();
        await this._refreshSkillSuggestions(shell);
        shell.requestRender({ preserveScroll: true, reason: 'skills-step:onDataReady' });
      }, { signal });
    }
  }

  async onStepExit(shell) {
    // PHASE 1: Normalize and commit to canonical session
    const trainedList = Array.from(this._trainedSkills.entries())
      .filter(([_, data]) => data.trained)
      .map(([key, _]) => key);  // Just the keys for normalized format

    const normalizedSkills = normalizeSkills(trainedList);

    if (normalizedSkills && shell) {
      // Commit to canonical session (also updates buildIntent for backward compat)
      await this._commitNormalized(shell, 'skills', normalizedSkills);
    }
  }

  // ---------------------------------------------------------------------------
  // Data
  // ---------------------------------------------------------------------------

  async getStepData(context) {
    const { suggestedIds, hasSuggestions } = this.formatSuggestionsForDisplay(this._suggestedSkills);

    // Precompute values for templates to avoid runtime helper dependency
    const trainedCount = Number(this._trainedCount || 0);
    const allowedCount = Number(this._allowedCount || 0);
    const skillProgressPercent = allowedCount > 0
      ? Math.max(0, Math.min(100, (trainedCount / allowedCount) * 100))
      : 0;
    const remainingSkillSlots = Math.max(0, allowedCount - trainedCount);

    return {
      trainedSkills: Object.fromEntries(this._trainedSkills),
      trainedCount,
      allowedCount,
      skillProgressPercent,
      remainingSkillSlots,
      allSkills: this._availableSkills.map(s => this._formatSkillCard(s, suggestedIds)),
      hasSuggestions,
      suggestedSkillIds: Array.from(suggestedIds),
      isBeast: this._isBeast,
      isDroid: this._isDroid,
      focusedSkillId: this._focusedSkillId,
      availableSkillCount: this._availableSkills.length,
      skillSourceMode: this._skillDerivation?.mode || 'fallback-full-chart',
      fallbackReason: this._skillDerivation?.fallbackReason || null,
      isFallbackFullChart: (this._skillDerivation?.mode || 'fallback-full-chart') === 'fallback-full-chart',
    };
  }

  /**
   * Format a skill for template display
   * Adds training state and suggestion badge
   * @private
   */
  _formatSkillCard(skill, suggestedIds = new Set()) {
    const selectionState = this._getSkillSelectionState(skill);
    const isSuggested = suggestedIds.has(skill.id) || suggestedIds.has(skill.key);

    return {
      ...skill,
      isTrained: selectionState?.trained === true,
      badgeLabel: isSuggested ? 'Suggested' : null,
    };
  }

  // ---------------------------------------------------------------------------
  // Validation
  // ---------------------------------------------------------------------------

  validate() {
    const errors = [];
    const warnings = [];

    // No hard requirement to train all slots, but warn if not used
    if (this._trainedCount === 0 && this._allowedCount > 0) {
      warnings.push(`You have ${this._allowedCount} skill training slot(s) available. Consider selecting skills!`);
    }

    if (this._trainedCount > this._allowedCount) {
      errors.push(`Too many skills trained (${this._trainedCount}/${this._allowedCount}). Untrain some skills.`);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  getSelection() {
    const trainedList = Array.from(this._trainedSkills.entries())
      .filter(([_, data]) => data.trained)
      .map(([key, _]) => key);

    return {
      selected: trainedList,
      count: this._trainedCount,
      isComplete: this._trainedCount <= this._allowedCount,
    };
  }

  getBlockingIssues() {
    const validation = this.validate();
    return validation.errors;
  }

  // ---------------------------------------------------------------------------
  // Skill Management
  // ---------------------------------------------------------------------------

  _toggleSkill(skillKey, trained) {
    const targetSkill = this._availableSkills.find(skill => skill.key === skillKey || skill.id === skillKey || skill._id === skillKey);
    if (trained && targetSkill && targetSkill.canTrain === false) {
      ui.notifications.warn('Only class, background, or species class skills can be trained at this time.');
      return;
    }

    if (trained && this._actorTrainedSkillKeys?.has?.(this._skillLookupKey(skillKey))) {
      ui.notifications.warn('That skill is already trained. Choose a new skill for this level-up slot.');
      return;
    }

    // Phase 3.1: For Droid, enforce droid skill constraint (no "Use the Force")
    if (trained && this._isDroid) {
      const skillKeyLower = (skillKey || '').toLowerCase();
      if (skillKeyLower === 'usetheforce' || skillKeyLower === 'use the force') {
        ui.notifications.warn('Droids cannot use or train the Force skill.');
        return;
      }
    }

    // Phase 2.7: For Beast, enforce Beast skill list constraint
    if (trained && this._isBeast) {
      const isValidBeastSkill = this._availableSkills.some(skill => {
        const skillName = skill.name || skill.label || skill.id || '';
        return skillName === skillKey || skill.id === skillKey;
      });

      if (!isValidBeastSkill) {
        ui.notifications.warn(`${skillKey} is not in the Beast skill list. Only Beast skills can be trained.`);
        return;
      }
    }

    if (!this._trainedSkills.has(skillKey)) {
      this._trainedSkills.set(skillKey, {});
    }

    const skillData = this._trainedSkills.get(skillKey);

    if (trained && this._trainedCount >= this._allowedCount) {
      ui.notifications.warn(`You can only train ${this._allowedCount} skill(s). Untrain another skill first.`);
      return;
    }

    skillData.trained = trained;
    this._trainedCount = Array.from(this._trainedSkills.values())
      .filter(s => s.trained)
      .length;

    swseLogger.log(`[SkillsStep] Skill "${skillKey}" toggled to ${trained}, count: ${this._trainedCount}/${this._allowedCount}`);
  }

  _trainSkill(skillKey) {
    const targetSkill = this._availableSkills.find(skill => skill.key === skillKey || skill.id === skillKey || skill._id === skillKey);
    if (targetSkill && targetSkill.canTrain === false) {
      ui.notifications.warn('Only class, background, or species class skills can be trained at this time.');
      return;
    }

    if (this._actorTrainedSkillKeys?.has?.(this._skillLookupKey(skillKey))) {
      ui.notifications.warn('That skill is already trained. Choose a new skill for this level-up slot.');
      return;
    }

    // Phase 3.1: For Droid, enforce droid skill constraint (no "Use the Force")
    if (this._isDroid) {
      const skillKeyLower = (skillKey || '').toLowerCase();
      if (skillKeyLower === 'usetheforce' || skillKeyLower === 'use the force') {
        ui.notifications.warn('Droids cannot use or train the Force skill.');
        return;
      }
    }

    // Phase 2.7: For Beast, enforce Beast skill list constraint
    if (this._isBeast) {
      const isValidBeastSkill = this._availableSkills.some(skill => {
        const skillName = skill.name || skill.label || skill.id || '';
        return skillName === skillKey || skill.id === skillKey;
      });

      if (!isValidBeastSkill) {
        ui.notifications.warn(`${skillKey} is not in the Beast skill list. Only Beast skills can be trained.`);
        return;
      }
    }

    if (!this._trainedSkills.has(skillKey)) {
      this._trainedSkills.set(skillKey, {});
    }

    const skillData = this._trainedSkills.get(skillKey);

    if (!skillData.trained && this._trainedCount >= this._allowedCount) {
      ui.notifications.warn(`You can only train ${this._allowedCount} skill(s). Untrain another skill first.`);
      return;
    }

    skillData.trained = true;
    this._trainedCount = Array.from(this._trainedSkills.values())
      .filter(s => s.trained)
      .length;

    swseLogger.log(`[SkillsStep] Skill "${skillKey}" trained, count: ${this._trainedCount}/${this._allowedCount}`);
  }

  _untrainSkill(skillKey) {
    if (this._trainedSkills.has(skillKey)) {
      this._trainedSkills.get(skillKey).trained = false;
      this._trainedCount = Array.from(this._trainedSkills.values())
        .filter(s => s.trained)
        .length;
      swseLogger.log(`[SkillsStep] Skill "${skillKey}" untrained, count: ${this._trainedCount}/${this._allowedCount}`);
    }
  }

  _resetAllSkills() {
    this._trainedSkills.forEach(skillData => {
      skillData.trained = false;
    });
    this._trainedCount = 0;
    swseLogger.log(`[SkillsStep] All skills reset`);
    ui.notifications.info('All skill selections have been reset.');
  }

  // ---------------------------------------------------------------------------
  // Action Handling
  // ---------------------------------------------------------------------------

  /**
   * Handle delegated skill actions (train, untrain, reset)
   * Called by ProgressionSurfaceAdapter or ProgressionShell when action originates from skill step
   * @param {string} action - The action name ('skill-train', 'skill-untrain', 'skill-reset')
   * @param {Event} event - The triggering event
   * @param {Element} target - The element that triggered the action
   * @param {Object} shell - The progression shell context
   * @returns {boolean} - True if action was handled
   */
  async handleAction(action, event, target, shell) {
    if (!action || !action.startsWith('skill-')) {
      return false;
    }

    event?.preventDefault?.();
    event?.stopPropagation?.();

    const skillKey = target?.dataset?.skill || event?.target?.dataset?.skill;

    switch (action) {
      case 'skill-train': {
        if (skillKey) {
          this._trainSkill(skillKey);
          await this._refreshSkillSuggestions(shell);
          // Trained/remaining counts feed both the footer's blocking-issue
          // readout (getBlockingIssues()) and the progress rail's step-
          // completion badge (isComplete), not just the skill list itself.
          shell?.requestRender?.({ preserveScroll: true, reason: 'skill-train', regions: ['work-surface', 'summary', 'footer', 'progress'] });
        }
        return true;
      }

      case 'skill-untrain': {
        if (skillKey) {
          this._untrainSkill(skillKey);
          await this._refreshSkillSuggestions(shell);
          shell?.requestRender?.({ preserveScroll: true, reason: 'skill-untrain', regions: ['work-surface', 'summary', 'footer', 'progress'] });
        }
        return true;
      }

      case 'skill-reset': {
        this._resetAllSkills();
        await this._refreshSkillSuggestions(shell);
        shell?.requestRender?.({ preserveScroll: true, reason: 'skill-reset', regions: ['work-surface', 'summary', 'footer', 'progress'] });
        return true;
      }

      default:
        return false;
    }
  }

  getRemainingPicks() {
    const remaining = Math.max(0, Number(this._allowedCount || 0) - Number(this._trainedCount || 0));
    const total = Math.max(0, Number(this._allowedCount || 0));
    return [{
      label: total === 1 ? 'Skill Training' : 'Skill Trainings',
      count: remaining,
      total,
      selected: Math.max(0, Number(this._trainedCount || 0)),
      isWarning: remaining > 0,
    }];
  }

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------

  renderWorkSurface(stepData) {
    return {
      template: 'systems/foundryvtt-swse/templates/apps/progression-framework/steps/skills-work-surface.hbs',
      data: stepData,
    };
  }


renderDetailsPanel(focusedItem) {
  const resolvedSkill = this._resolveFocusedSkill(focusedItem);
  if (!resolvedSkill) return this.renderDetailsPanelEmptyState();

  const skill = this._normalizeSkillRecord(resolvedSkill) || resolvedSkill;
  const skillKey = this._coerceSkillIdentity(skill.key || skill.id || skill._id || skill.name || skill.label);
  const skillUses = this._getExtraSkillUses(skillKey);
  const normalized = normalizeDetailPanelData(skill, 'skill', { otherUses: skillUses });
  const abilityLabel = this._coerceDisplayName(skill.abilityLabel || normalized.mechanics?.defaultAbilityLabel || this._abilityLabel(skill.ability));
  const category = this._coerceDisplayName(skill.category || abilityLabel || 'Skill');
  const skillName = this._coerceDisplayName(skill.name || skill.label || skill.displayName || skillKey);

  return {
    template: 'systems/foundryvtt-swse/templates/apps/progression-framework/details-panel/skill-details.hbs',
    data: {
      skill,
      skillName,
      skillSlug: skillKey,
      description: normalized.description || extractDescriptionText(skill) || '',
      abilityLabel,
      category,
      isClassSkill: !!skill.isClassSkill,
      isBackgroundSkill: !!skill.isBackgroundSkill,
      isSpeciesClassSkill: !!skill.isSpeciesClassSkill,
      trained: !!this._getSkillSelectionState(skill)?.trained,
      skillUses,
      hasSkillUses: Array.isArray(skillUses) && skillUses.length > 0,
    },
  };
}

  getMentorContext(shell) {
    const customGuidance = getStepGuidance(shell.actor, 'skills', shell);
    if (customGuidance) return customGuidance;

    // Phase 2.7: Beast-specific guidance
    if (this._isBeast) {
      return 'As a creature, your instincts guide your capabilities. Choose skills from those natural to your kind.';
    }

    // Mode-aware default guidance
    if (this.isChargen(shell)) {
      return 'Choose skills that reflect your background and training. They will define what you excel at.';
    } else if (this.isLevelup(shell)) {
      return 'As you gain experience, you refine your skills. Invest in areas that matter to your journey.';
    }

    return 'Choose your skills wisely.';
  }

  async onAskMentor(shell) {
    await this._getSuggestedSkills(shell.actor, shell);
    const mentorSuggestions = (this._suggestedSkills || []).filter(skill => !this._isSkillAlreadySelected(skill));
    if (mentorSuggestions.length) {
      await handleAskMentorWithPicker(shell.actor, 'skills', mentorSuggestions, shell, {
        domain: 'skills_l1',
        archetype: 'your early training',
        stepLabel: 'skills'
      }, async (selected) => {
        const skillKey = selected?.key || selected?.id || selected?._id || selected?.name;
        if (!skillKey) return;
        this._trainSkill(skillKey);

        const trainedList = Array.from(this._trainedSkills.entries())
          .filter(([, state]) => state?.trained)
          .map(([key, state]) => ({ key, trained: !!state.trained }));

        await this._commitNormalized(shell, 'skills', trainedList);
        const focused = this._availableSkills.find(skill => skill.key === skillKey || skill.id === skillKey || skill._id === skillKey || skill.name === skillKey);
        if (focused) shell.focusedItem = focused;
        await this._refreshSkillSuggestions(shell);
        shell.requestRender({ preserveScroll: true, reason: 'skills-step:mentor-train-and-focus', regions: ['work-surface', 'summary', 'footer', 'progress', 'details'] });
      });
      return;
    }
    await handleAskMentor(shell.actor, 'skills', shell);
  }

  getMentorMode() {
    return 'interactive';
  }

  // ---------------------------------------------------------------------------
  // Suggestions
  // ---------------------------------------------------------------------------

  /**
   * Get suggested skills from SuggestionService
   * Recommendations based on class, background, and other selections
   * @private
   */
  async _getSuggestedSkills(actor, shell) {
    try {
      // Build characterData from shell's buildIntent/committedSelections
      const characterData = this._buildCharacterDataFromShell(shell);

      // Get suggestions from SuggestionService
      // NOTE: Domain is 'skills_l1' per canonical domain registry (not 'skills')
      const selectedSkills = this._getCurrentSelectedSkillsForSuggestions();
      const pendingData = {
        ...SuggestionContextBuilder.buildPendingData(actor, characterData),
        selectedSkills,
        slotContext: { slotKind: 'skill', slotType: 'heroic', classId: null }
      };

      const suggested = await SuggestionService.getSuggestions(actor, 'chargen', {
        domain: 'skills_l1',
        available: (this._availableSkills || this._allSkills).filter(skill => !this._isSkillAlreadySelected(skill)),
        pendingData,
        engineOptions: { includeFutureAvailability: true },
        persist: true
      });

      const rankedSuggestions = SuggestionService.sortBySuggestion((suggested || []))
        .filter(skill => (skill?.suggestion?.tier ?? skill?.tier ?? 0) > 0)
        .filter(skill => !this._isSkillAlreadySelected(skill));

      const remaining = Math.max(0, Number(this._allowedCount || 0) - Number(this._trainedCount || 0));
      this._suggestedSkills = remaining > 0 ? rankedSuggestions.slice(0, 3) : [];
    } catch (err) {
      swseLogger.warn('[SkillsStep] Suggestion service error:', err);
      this._suggestedSkills = [];
    }
  }

  async _refreshSkillSuggestions(shell) {
    await this._getSuggestedSkills(shell?.actor, shell);
  }

  _getCurrentSelectedSkillsForSuggestions() {
    return Array.from(this._trainedSkills.entries())
      .filter(([, state]) => state?.trained === true)
      .map(([key]) => {
        const match = this._availableSkills.find(skill => this._skillLookupKey(skill.key || skill.id || skill._id || skill.name) === this._skillLookupKey(key));
        return {
          key: match?.key || key,
          id: match?.id || match?._id || key,
          name: match?.name || key,
          trained: true,
        };
      });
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




  _seedExistingSkills(shell, character) {
    this._trainedSkills = new Map();
    this._actorTrainedSkillKeys = new Set();

    const rawSelection =
      shell?.progressionSession?.draftSelections?.skills
      ?? shell?.progressionSession?.getSelection?.('skills')
      ?? shell?.committedSelections?.get?.('skills')
      ?? shell?.buildIntent?.getSelection?.('skills')
      ?? null;

    const selectedKeys = new Set(this._extractTrainedSkillKeys(rawSelection));

    if (!this.isChargen(shell)) {
      const actorSkills = character?.skills || {};
      for (const [key, skillData] of Object.entries(actorSkills)) {
        if (skillData?.trained === true) {
          this._actorTrainedSkillKeys.add(this._skillLookupKey(key));
        }
      }
    }

    // Level-up skill selections represent only newly trained skills owed by a
    // pending entitlement. Existing actor-trained skills must not consume the
    // current level-up slot budget or be re-emitted as new selections.
    for (const key of selectedKeys) {
      const normalizedKey = this._skillLookupKey(key);
      if (!this.isChargen(shell) && this._actorTrainedSkillKeys.has(normalizedKey)) continue;
      this._trainedSkills.set(key, { trained: true });
    }
  }

  _extractTrainedSkillKeys(rawSelection) {
    const normalized = normalizeSkills(rawSelection);
    if (!normalized?.trained || !Array.isArray(normalized.trained)) {
      return [];
    }

    const unique = new Map();
    for (const key of normalized.trained) {
      const normalizedKey = this._skillLookupKey(key);
      if (!normalizedKey || unique.has(normalizedKey)) continue;
      unique.set(normalizedKey, key);
    }

    return Array.from(unique.values());
  }

  _resolveAllowedSkillCount(shell, character) {
    const selectedClass = shell?.progressionSession?.getSelection?.('class')
      || shell?.committedSelections?.get?.('class')
      || null;

    // The synthetic Nonheroic track is not in the classes registry; use its
    // canonical model so the SAME allowance formula serves heroic and nonheroic.
    const classModel = isNonheroicClassRef(selectedClass)
      ? getNonheroicClassModel()
      : (resolveSelectedClassFromShell(shell) || this._resolveSelectedClassData(
        shell?.progressionSession?.getSelection?.('class')
        || shell?.committedSelections?.get?.('class')
        || null
      ));

    const attributeSelection =
      shell?.progressionSession?.getSelection?.('attributes')
      || shell?.committedSelections?.get?.('attributes')
      || shell?.buildIntent?.toCharacterData?.()?.abilityIncreases
      || null;

    const speciesSelection =
      shell?.progressionSession?.getSelection?.('species')
      || shell?.committedSelections?.get?.('species')
      || shell?.buildIntent?.toCharacterData?.()?.species
      || null;

    const pendingSpeciesContext = shell?.progressionSession?.getSelection?.('pendingSpeciesContext')
      || speciesSelection?.pendingContext
      || shell?.progressionSession?.pendingState?.species
      || null;

    return resolveTrainedSkillAllowance({
      classModel,
      attributeSelection,
      speciesSelection,
      pendingSpeciesContext,
      character,
    });
  }

  _countActorTrainedSkills(character) {
    return Object.values(character?.skills || {}).filter((skill) => skill?.trained === true).length;
  }

  _resolvePendingSkillTrainingSlots(shell, character = null) {
    const pendingEntitlements = shell?.progressionSession?.draftSelections?.pendingEntitlements || [];
    const intDeltaSlots = this._getPendingIntModifierDelta(shell, character);
    const entitlementSlots = this.isLevelup(shell)
      ? this._countIncrementalLevelupSkillEntitlements(pendingEntitlements)
      : PendingEntitlementService.countUnspentByType(pendingEntitlements, 'skill_training_slot');

    return entitlementSlots + intDeltaSlots;
  }

  _countIncrementalLevelupSkillEntitlements(entitlements = []) {
    return PendingEntitlementService.countUnspentByType(entitlements, 'skill_training_slot', {
      exclude: (entry) => {
        const sourceText = JSON.stringify(entry?.source || {}).toLowerCase();
        const labelText = String(entry?.sourceName || entry?.label || entry?.reason || entry?.id || '').toLowerCase();
        const combined = `${sourceText} ${labelText}`;
        if (combined.includes('intelligence') || combined.includes('int increase') || combined.includes('ability increase')) return true;
        if (combined.includes('chargen') || combined.includes('character creation') || combined.includes('starting') || combined.includes('initial')) return true;
        if (combined.includes('class skill') || combined.includes('trained skills + int') || combined.includes('base skill')) return true;
        const isExplicitIncremental = combined.includes('feat')
          || combined.includes('talent')
          || combined.includes('bonus')
          || combined.includes('levelup')
          || combined.includes('level up')
          || combined.includes('skill training');
        return !isExplicitIncremental;
      },
    });
  }

  _getAbilityRecord(character = {}, abilityKey = 'int') {
    return character?.attributes?.[abilityKey]
      || character?.abilities?.[abilityKey]
      || character?.stats?.abilities?.[abilityKey]
      || {};
  }

  _getAbilityScore(character = {}, abilityKey = 'int') {
    const ability = this._getAbilityRecord(character, abilityKey);
    const explicit = Number(ability.total ?? ability.score ?? ability.value);
    if (Number.isFinite(explicit)) return explicit;
    const base = Number(ability.base ?? 10);
    const racial = Number(ability.racial ?? ability.species ?? 0);
    const enhancement = Number(ability.enhancement ?? 0);
    const temp = Number(ability.temp ?? 0);
    const total = (Number.isFinite(base) ? base : 10)
      + (Number.isFinite(racial) ? racial : 0)
      + (Number.isFinite(enhancement) ? enhancement : 0)
      + (Number.isFinite(temp) ? temp : 0);
    return Number.isFinite(total) ? total : 10;
  }

  _abilityModifier(score) {
    const safe = Number(score);
    return Math.floor(((Number.isFinite(safe) ? safe : 10) - 10) / 2);
  }

  _getAbilityModifier(character = {}, abilityKey = 'int') {
    const ability = this._getAbilityRecord(character, abilityKey);
    const stored = Number(ability.mod ?? ability.modifier);
    if (Number.isFinite(stored)) return Math.floor(stored);
    return this._abilityModifier(this._getAbilityScore(character, abilityKey));
  }

  _getPendingAbilityIncrease(shell, abilityKey = 'int') {
    const attributes = shell?.progressionSession?.draftSelections?.attributes || null;
    const increases = attributes?.increases || attributes?.abilityIncreases || {};
    return Math.max(0, Number(increases?.[abilityKey] ?? 0) || 0);
  }

  _getPendingAbilityScore(shell, character = {}, abilityKey = 'int') {
    const current = this._getAbilityScore(character, abilityKey);
    const attributes = shell?.progressionSession?.draftSelections?.attributes || null;
    if (!attributes) return current;
    const increase = this._getPendingAbilityIncrease(shell, abilityKey);
    if (increase <= 0 && String(attributes?.mode || '') === 'levelup-ability-increase') return current;

    const direct = Number(
      attributes?.finalValues?.[abilityKey]
        ?? attributes?.values?.[abilityKey]
        ?? attributes?.[abilityKey]?.score
        ?? attributes?.[abilityKey]?.value
        ?? attributes?.[abilityKey]
    );
    if (Number.isFinite(direct) && (increase > 0 || String(attributes?.mode || '') !== 'levelup-ability-increase')) return direct;
    if (increase > 0) return current + increase;
    return current;
  }

  _getPendingIntModifierDelta(shell, character = {}) {
    const attributes = shell?.progressionSession?.draftSelections?.attributes || null;
    const intIncrease = this._getPendingAbilityIncrease(shell, 'int');
    if (String(attributes?.mode || '') === 'levelup-ability-increase' && intIncrease <= 0) return 0;

    const currentMod = this._getAbilityModifier(character, 'int');
    const pendingMod = this._abilityModifier(this._getPendingAbilityScore(shell, character, 'int'));
    return Math.max(0, pendingMod - currentMod);
  }

  _hasNoLevelupSkillChoices(shell) {
    return this.isLevelup(shell) && Math.max(0, Number(this._allowedCount || 0)) <= 0 && this._trainedCount <= 0;
  }

  _scheduleNoChoiceAutoAdvance(shell) {
    if (!this._hasNoLevelupSkillChoices(shell)) return false;
    const stepId = shell?.progressionSession?.currentStepId || shell?.steps?.[shell.currentStepIndex]?.stepId || 'skills';
    if (this._noChoiceAutoAdvanceStepId === stepId) return true;
    this._noChoiceAutoAdvanceStepId = stepId;
    globalThis.setTimeout?.(() => {
      const currentStepId = shell?.progressionSession?.currentStepId || shell?.steps?.[shell.currentStepIndex]?.stepId || null;
      if (currentStepId !== stepId) return;
      if (!this._hasNoLevelupSkillChoices(shell)) return;
      void shell?._maybeScheduleAutoAdvance?.({ source: 'skills-no-new-choices' });
    }, 120);
    return true;
  }

  _resolveLevelupAllowedSkillCount(shell, character) {
    // In level-up, the step resolves only the new training slots owed now.
    // Existing actor-trained skills are tracked separately so they do not
    // consume this event's budget or let the player train extra skills.
    return this._resolvePendingSkillTrainingSlots(shell, character);
  }

  _filterAlreadyTrainedSkills(skills = []) {
    if (!this._actorTrainedSkillKeys || this._actorTrainedSkillKeys.size === 0) return skills || [];
    return (skills || []).filter(skill => {
      const keys = [skill?.key, skill?.id, skill?._id, skill?.name, skill?.label]
        .map(value => this._skillLookupKey(value))
        .filter(Boolean);
      return !keys.some(key => this._actorTrainedSkillKeys.has(key));
    });
  }

  _getAllGrantedClassSkillRefs(shell, selectedClassModel = null) {
    const refs = [];
    const seenClassKeys = new Set();

    const addClassModel = (candidate) => {
      if (!candidate) return;
      const resolved = resolveClassModel(candidate) || candidate;
      const key = this._classModelKey(resolved || candidate);
      if (key && seenClassKeys.has(key)) return;
      if (key) seenClassKeys.add(key);
      const classSkills = getClassSkills(resolved || candidate) || [];
      classSkills.forEach(ref => { if (ref) refs.push(ref); });
    };

    addClassModel(selectedClassModel);

    const rawItems = shell?.actor?.items?.contents || shell?.actor?.items || [];
    const actorItems = Array.isArray(rawItems) ? rawItems : Array.from(rawItems || []);
    actorItems
      .filter(item => item?.type === 'class')
      .forEach(item => {
        const candidates = [
          item.system?.classId,
          item.system?.sourceId,
          item.system?.class_name,
          item.system?.name,
          item.name,
          item.id,
        ].filter(Boolean);
        const registryClass = candidates.reduce((found, key) => found
          || ClassesRegistry.getById?.(key)
          || ClassesRegistry.getByName?.(key)
          || ClassesRegistry.get?.(key), null);
        addClassModel(registryClass || item);
      });

    const systemClasses = shell?.actor?.system?.classes || {};
    for (const [className, classData] of Object.entries(systemClasses || {})) {
      const registryClass = ClassesRegistry.getByName?.(className) || ClassesRegistry.get?.(className) || null;
      addClassModel(registryClass || { name: className, ...classData });
    }

    const draftClasses = shell?.progressionSession?.draftSelections?.classes || shell?.progressionSession?.draftSelections?.classHistory || [];
    if (Array.isArray(draftClasses)) draftClasses.forEach(addClassModel);

    return Array.from(new Set(refs.map(ref => String(ref || '').trim()).filter(Boolean)));
  }

  _classModelKey(classModel) {
    const value = classModel?.id
      || classModel?._id
      || classModel?.classId
      || classModel?.sourceId
      || classModel?.system?.classId
      || classModel?.system?.sourceId
      || classModel?.name
      || classModel?.system?.class_name;
    return value ? String(value).toLowerCase() : null;
  }

  _hasForceSensitivitySkillAccess(shell) {
    if (this._isDroid) return false;

    const pending = this._buildForceSensitivityPendingData(shell);
    try {
      const snapshot = buildActorPrerequisiteSnapshot(shell?.actor || null, pending);
      if (snapshot?.force?.forceSensitive === true) return true;
    } catch (err) {
      swseLogger.debug('[SkillsStep] Force Sensitivity prerequisite snapshot failed; using local draft scan fallback', {
        error: err?.message || String(err),
      });
    }

    return this._containsForceSensitivity([
      pending.selectedFeats,
      pending.grantedFeats,
      pending.selectedClass,
      pending.classDoc,
      shell?.progressionSession?.currentProjection?.abilities?.feats,
      shell?.actor?.items?.contents || shell?.actor?.items || [],
    ]);
  }

  _buildForceSensitivityPendingData(shell) {
    const draft = shell?.progressionSession?.draftSelections || {};
    const committed = shell?.committedSelections || null;
    const buildIntentData = shell?.buildIntent?.toCharacterData?.() || {};

    const selectedFeats = this._flattenSelectionValues([
      draft.feats,
      draft.generalFeat,
      draft.classFeat,
      draft.pendingFeat,
      committed?.get?.('feats'),
      committed?.get?.('feat'),
      committed?.get?.('general-feat'),
      committed?.get?.('generalFeat'),
      committed?.get?.('class-feat'),
      committed?.get?.('classFeat'),
      buildIntentData.feats,
      buildIntentData.selectedFeats,
      shell?.progressionSession?.pendingState?.feats,
      shell?.progressionSession?.pendingState?.selectedFeats,
    ]);

    const grantedFeats = this._flattenSelectionValues([
      draft.grantedFeats,
      draft.pendingGrantedFeats,
      draft.pendingAbilityData?.grantedFeats,
      draft.pendingEntitlements?.grantedFeats,
      shell?.progressionSession?.pendingState?.grantedFeats,
      shell?.progressionSession?.currentProjection?.abilities?.feats,
    ]);

    const selectedClass = draft.class
      || committed?.get?.('class')
      || buildIntentData.class
      || buildIntentData.classes?.[0]
      || null;

    return {
      selectedFeats,
      grantedFeats,
      selectedClass,
      classDoc: selectedClass,
      forceSensitive: draft.forceSensitive === true
        || draft.pendingAbilityData?.forceSensitive === true
        || shell?.progressionSession?.pendingState?.forceSensitive === true
        || buildIntentData.forceSensitive === true,
      droidContext: shell?.progressionSession?.droidContext || null,
      isDroid: this._isDroid,
    };
  }

  _flattenSelectionValues(values = []) {
    const flattened = [];
    const visit = (value) => {
      if (!value) return;
      if (Array.isArray(value)) {
        value.forEach(visit);
        return;
      }
      if (value instanceof Set) {
        Array.from(value).forEach(visit);
        return;
      }
      if (value instanceof Map) {
        Array.from(value.values()).forEach(visit);
        return;
      }
      flattened.push(value);
    };
    visit(values);
    return flattened;
  }

  _containsForceSensitivity(values = []) {
    return this._flattenSelectionValues(values).some(value => this._isForceSensitivitySelection(value));
  }

  _isForceSensitivitySelection(value) {
    if (!value) return false;

    if (typeof value === 'string') {
      return this._isForceSensitivityToken(value);
    }

    if (typeof value !== 'object') return false;

    const candidates = [
      value.name,
      value.label,
      value.featName,
      value.displayName,
      value.id,
      value._id,
      value.key,
      value.slug,
      value.system?.name,
      value.system?.label,
      value.system?.featName,
      value.system?.key,
      value.value?.name,
      value.value?.label,
      value.value?.id,
      value.value?._id,
    ];

    return candidates.some(candidate => this._isForceSensitivityToken(candidate));
  }

  _isForceSensitivityToken(value) {
    const text = String(value || '').trim();
    if (!text) return false;
    const normalized = text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u2018\u2019\u201B\u2032']/g, '')
      .replace(/[\u2010-\u2015]/g, '-')
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

    if (normalized === 'force sensitivity' || normalized === 'force sensitive') return true;

    const registryFeat = this._resolveFeatFromRegistryToken(text);
    const registryName = registryFeat?.name || registryFeat?.label || '';
    const registryKey = registryName
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u2018\u2019\u201B\u2032']/g, '')
      .replace(/[\u2010-\u2015]/g, '-')
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

    return registryKey === 'force sensitivity' || registryKey === 'force sensitive';
  }

  _resolveFeatFromRegistryToken(token) {
    const text = String(token || '').trim();
    if (!text || !FeatRegistry?.isBuilt) return null;

    const direct = FeatRegistry.get?.(text) || FeatRegistry.byKey?.(text);
    if (direct) return direct;

    const lower = text.toLowerCase();
    return (FeatRegistry.list?.() || []).find(feat => {
      const ids = [feat?.id, feat?._id, feat?.key, feat?.slug, feat?.system?.key]
        .map(value => String(value || '').trim().toLowerCase())
        .filter(Boolean);
      return ids.includes(lower);
    }) || null;
  }

  _deriveAvailableSkills(shell) {
    const classSelection =
      shell?.progressionSession?.getSelection?.('class')
      || shell?.committedSelections?.get?.('class')
      || null;

    const classModel = this._resolveSelectedClassData(classSelection);

    const classSkillRefs = this._getAllGrantedClassSkillRefs(shell, classModel);
    if (this._hasForceSensitivitySkillAccess(shell)) {
      classSkillRefs.push('Use the Force');
    }
    const classSkillMatches = this._matchSkillsFromRefs(classSkillRefs);
    const backgroundSkillRefs = this._getBackgroundSkillRefs(shell);
    const backgroundSkillMatches = this._matchSkillsFromRefs(backgroundSkillRefs);
    const speciesSkillRefs = this._getSpeciesClassSkillRefs(shell);
    const speciesSkillMatches = this._matchSkillsFromRefs(speciesSkillRefs);
    const trainedSelectionMatches = this._matchSkillsFromRefs(
      Array.from(this._trainedSkills.entries())
        .filter(([_, state]) => state?.trained)
        .map(([key]) => key)
    );

    const classIds = new Set(classSkillMatches.map(skill => skill.id));
    const backgroundIds = new Set(backgroundSkillMatches.map(skill => skill.id));
    const speciesIds = new Set(speciesSkillMatches.map(skill => skill.id));
    const allowedIds = new Set([...classIds, ...backgroundIds, ...speciesIds]);

    const allowedSkillMap = new Map();
    for (const skill of this._allSkills) {
      if (!allowedIds.has(skill.id)) continue;
      allowedSkillMap.set(skill.id, {
        ...skill,
        isClassSkill: classIds.has(skill.id) || speciesIds.has(skill.id),
        isBackgroundSkill: backgroundIds.has(skill.id),
        isSpeciesClassSkill: speciesIds.has(skill.id),
        available: true,
        canTrain: classIds.has(skill.id) || backgroundIds.has(skill.id) || speciesIds.has(skill.id),
        alwaysVisible: true,
      });
    }

    const skills = Array.from(allowedSkillMap.values())
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));

    if (classSkillRefs.length === 0 || classSkillMatches.length === 0 || skills.length === 0) {
      return {
        mode: 'fallback-full-chart',
        fallbackReason: classSkillRefs.length === 0
          ? 'no-class-background-species-skill-authority'
          : (classSkillMatches.length === 0
            ? 'class-background-species-authority-produced-zero-skill-matches'
            : 'allowed-skill-set-empty-after-filter'),
        classSkillRefs: classSkillRefs.length,
        classSkillMatches: classSkillMatches.length,
        backgroundSkillRefs: backgroundSkillRefs.length,
        backgroundSkillMatches: backgroundSkillMatches.length,
        speciesSkillRefs: speciesSkillRefs.length,
        speciesSkillMatches: speciesSkillMatches.length,
        trainedSelectionMatches: trainedSelectionMatches.length,
        skills,
      };
    }

    return {
      mode: speciesSkillMatches.length > 0 ? 'legal-all-classes-background-species' : 'legal-all-classes-background',
      fallbackReason: null,
      classSkillRefs: classSkillRefs.length,
      classSkillMatches: classSkillMatches.length,
      backgroundSkillRefs: backgroundSkillRefs.length,
      backgroundSkillMatches: backgroundSkillMatches.length,
      speciesSkillRefs: speciesSkillRefs.length,
      speciesSkillMatches: speciesSkillMatches.length,
      trainedSelectionMatches: trainedSelectionMatches.length,
      skills,
    };
  }


  async _loadExtraSkillUses(shell) {
    try {
      this._extraSkillUsesBySkill = await ExtraSkillUseRegistry.getAllBySkill({
        actor: shell?.actor || null,
        includeInaccessible: false,
      });
    } catch (err) {
      swseLogger.warn('[SkillsStep] Failed to load extra skill uses; details rail will omit them', {
        error: err?.message || String(err),
      });
      this._extraSkillUsesBySkill = {};
    }
  }

  _getExtraSkillUses(skillKey) {
    const normalized = this._skillLookupKey(skillKey);
    const normalizeUses = (uses) => uses.slice(0, 8).map(use => this._formatSkillUseForDetails(use));
    const direct = this._extraSkillUsesBySkill?.[normalized];
    if (Array.isArray(direct)) return normalizeUses(direct);

    for (const [key, uses] of Object.entries(this._extraSkillUsesBySkill || {})) {
      if (this._skillLookupKey(key) === normalized && Array.isArray(uses)) {
        return normalizeUses(uses);
      }
    }

    return [];
  }

  _formatSkillUseForDetails(use) {
    const label = this._coerceDisplayName(use?.label || use?.name || use?.title || use?.id || 'Skill Use');
    const effect = this._coerceDetailText(use?.effect || use?.benefit || use?.result || '');
    const description = this._coerceDetailText(use?.description || use?.summary || '');
    return {
      ...use,
      label,
      dc: this._coerceDetailText(use?.dc || use?.DC || ''),
      time: this._coerceDetailText(use?.time || use?.action || use?.actionType || ''),
      effect,
      description,
    };
  }

  /**
   * The trained picks in a creation draft that the step itself would no longer let the player train. Empty when the legal list cannot be
   * established (the step then offers the full chart).
   */
  static async findUntrainableDraftSkills(shell) {
    const draft = shell?.progressionSession?.draftSelections?.skills;
    const picks = Array.isArray(draft) ? draft : (draft?.selected ?? draft?.trained ?? []);
    const keys = picks.filter((p) => p?.trained !== false).map((p) => (typeof p === 'string' ? p : p?.key || p?.id || p?.skill)).filter(Boolean);
    if (!keys.length) return [];
    if (!SkillRegistry.isBuilt) await SkillRegistry.build?.();
    const step = new SkillsStep({ stepId: 'skills' });
    step._allSkills = (SkillRegistry.list?.() || []).map((skill) => step._normalizeSkillRecord(skill)).filter(Boolean);
    step._isDroid = !!shell.progressionSession.draftSelections.droid;
    const derived = step._deriveAvailableSkills(shell);
    if (derived.mode === 'fallback-full-chart') return [];
    const trainable = new Set(derived.skills.filter((s) => s.canTrain !== false).map((s) => s.id));
    // The consolidated Athletics skill has no class-list entry of its own to check against.
    return keys.filter((key) => step._skillLookupKey(key) !== 'athletics')
      .map((key) => step._matchSkillsFromRefs([key]))
      .filter((matches) => matches.length && !matches.some((s) => trainable.has(s.id)))
      .map((matches) => matches[0].name);
  }

  _pruneInvalidTrainedSkills(shell) {
    const trainableKeys = new Set();
    for (const skill of this._availableSkills || []) {
      if (skill?.canTrain === false) continue;
      [skill.key, skill.id, skill._id, skill.name].forEach(value => {
        const key = this._skillLookupKey(value);
        if (key) trainableKeys.add(key);
      });
    }

    let pruned = 0;
    for (const [storedKey, state] of Array.from(this._trainedSkills.entries())) {
      if (!state?.trained) continue;
      const normalized = this._skillLookupKey(storedKey);
      if (trainableKeys.has(normalized)) continue;
      state.trained = false;
      pruned += 1;
    }

    if (pruned > 0) {
      this._trainedCount = Array.from(this._trainedSkills.values()).filter(s => s.trained).length;
      // Preserve the canonical draft when the player is merely revisiting the
      // step. Pruning is a presentation safety valve for impossible choices,
      // not an implicit override of a locked selection. A later explicit
      // untrain/reset click will commit the new skill list normally.
      swseLogger.warn('[SkillsStep] Preserved canonical skill draft after local trainability prune', {
        pruned,
        stepId: this.descriptor?.stepId || null,
        navigation: shell?._activeStepEnterContext || null,
      });
    }

    return pruned;
  }

  _resolveSelectedClassData(classSelection) {
    if (!classSelection) return null;

    // PHASE 3: Use canonical class resolution helper for consistent behavior
    const classModel = resolveClassModel(classSelection);

    if (!classModel) {
      swseLogger.warn('[SkillsStep] Failed to resolve class from selection:', classSelection);
      return null;
    }

    return classModel;
  }

  /**
   * Get background-derived skill opportunities from Background Grant Ledger
   *
   * PHASE 2: Consumes Background Grant Ledger pending choices
   *
   * Returns the list of skills that can be chosen as class skills from backgrounds.
   * Under RAW, these are pending choices that Skills step will present to player.
   * Under house rule "grant all", these are auto-resolved to all relevant skills.
   *
   * Note: This does NOT automatically grant skills. Those with resolved[] populated
   * are already chosen. Empty resolved[] means player must still choose.
   */
  /**
   * Get background-derived skill references from multiple persisted sources.
   * Resolves background context from:
   * 1. progressionSession.currentPendingBackgroundContext
   * 2. progressionSession.pendingState.background
   * 3. buildIntent data
   *
   * This hardened version ensures background skills survive across step transitions
   * and multiple context shapes.
   */
  _getSpeciesClassSkillRefs(shell) {
    const refs = new Set();

    const selectedSpecies = shell?.progressionSession?.getSelection?.('species')
      || shell?.committedSelections?.get?.('species')
      || shell?.buildIntent?.toCharacterData?.()?.species
      || null;
    const pendingSpeciesContext = shell?.progressionSession?.getSelection?.('pendingSpeciesContext')
      || selectedSpecies?.pendingContext
      || shell?.progressionSession?.pendingState?.species
      || null;

    // A complete-snapshot publication is authoritative on its own: use only its effective
    // profile and resolved ledger, never the base registry entry, baseDoc, supplementary
    // sidecar traits, or an embedded base species item (which would add another book's skills).
    const resolvedVariant = pendingSpeciesContext?.identity?.variant || pendingSpeciesContext?.identity?.doc?.selectedVariant;
    if (resolvedVariant?.completeSnapshot === true) {
      for (const resolved of [pendingSpeciesContext.identity?.doc, pendingSpeciesContext.ledger]) {
        this._collectSpeciesClassSkillRefsFromSpeciesLike(resolved, refs);
      }
      return Array.from(refs).filter(Boolean);
    }

    const speciesCandidates = [
      selectedSpecies,
      pendingSpeciesContext,
      pendingSpeciesContext?.identity?.doc,
      pendingSpeciesContext?.identity?.baseDoc,
      pendingSpeciesContext?.ledger,
      shell?.buildIntent?.toCharacterData?.()?.species,
      ...(Array.isArray(shell?.actor?.items) ? shell.actor.items.filter(item => item?.type === 'species') : []),
    ].filter(Boolean);

    // Resolve through the canonical species registry whenever the current
    // selection is a normalized projection. This is the important generic path:
    // any species whose canonical trait/ability schema marks a skill as a class
    // skill is included here, not only hard-coded edge cases such as Nyriaanan.
    const speciesIdsAndNames = new Set();
    for (const species of speciesCandidates) {
      [
        species?.id,
        species?.speciesId,
        species?.name,
        species?.speciesName,
        species?.identity?.id,
        species?.identity?.name,
        species?.ledger?.identity?.id,
        species?.ledger?.identity?.name,
      ].forEach(value => {
        if (value) speciesIdsAndNames.add(String(value));
      });
    }

    for (const key of speciesIdsAndNames) {
      const registryEntry = SpeciesRegistry.getById?.(key) || SpeciesRegistry.getByName?.(key) || null;
      if (registryEntry) speciesCandidates.push(registryEntry);
    }

    for (const species of speciesCandidates) {
      this._collectSpeciesClassSkillRefsFromSpeciesLike(species, refs);
    }

    const result = Array.from(refs).filter(Boolean);
    if (result.length > 0) {
      swseLogger.debug('[SkillsStep] Collected species class skill refs from species schema/registry:', {
        count: result.length,
        refs: result,
        speciesKeys: Array.from(speciesIdsAndNames),
      });
    } else {
      swseLogger.debug('[SkillsStep] No species class skill refs resolved', {
        speciesKeys: Array.from(speciesIdsAndNames),
        candidateCount: speciesCandidates.length,
      });
    }
    return result;
  }

  _collectSpeciesClassSkillRefsFromSpeciesLike(species, refs) {
    if (!species) return;

    this._collectSpeciesClassSkillRefsFromValue(species?.classSkills, refs);
    this._collectSpeciesClassSkillRefsFromValue(species?.classSkill, refs);
    this._collectSpeciesClassSkillRefsFromValue(species?.bonusClassSkills, refs);
    this._collectSpeciesClassSkillRefsFromValue(species?.bonusClassSkill, refs);
    this._collectSpeciesClassSkillRefsFromValue(species?.speciesClassSkills, refs);

    const system = species?.system || {};
    this._collectSpeciesClassSkillRefsFromValue(system.classSkills, refs);
    this._collectSpeciesClassSkillRefsFromValue(system.classSkill, refs);
    this._collectSpeciesClassSkillRefsFromValue(system.bonusClassSkills, refs);
    this._collectSpeciesClassSkillRefsFromValue(system.bonusClassSkill, refs);
    this._collectSpeciesClassSkillRefsFromValue(system.speciesClassSkills, refs);

    const ledger = species?.ledger || species;
    this._collectSpeciesClassSkillRefsFromValue(ledger?.skills?.classSkills, refs);
    this._collectSpeciesClassSkillRefsFromValue(ledger?.skills?.class, refs);
    this._collectSpeciesClassSkillRefsFromValue(ledger?.skills?.bonusClassSkills, refs);
    this._collectSpeciesClassSkillRefsFromValue(ledger?.entitlements?.classSkills, refs);
    this._collectSpeciesClassSkillRefsFromValue(ledger?.entitlements?.skills?.classSkills, refs);

    const traitCollections = [
      species?.traits,
      species?.canonicalTraits,
      species?.abilities,
      species?.rawAbilities,
      species?.special,
      species?.supplementaryTraits,
      system.traits,
      system.canonicalTraits,
      system.abilities,
      system.rawAbilities,
      system.special,
      system.canonicalStats?.traits,
      species?.canonicalStats?.traits,
      species?.canonicalStats?.special,
      ledger?.traits,
      ledger?.rules,
    ];

    for (const collection of traitCollections) {
      this._collectSpeciesClassSkillRefsFromValue(collection, refs);
    }
  }

  _collectSpeciesClassSkillRefsFromValue(value, refs) {
    if (!value) return;

    if (Array.isArray(value)) {
      value.forEach(entry => this._collectSpeciesClassSkillRefsFromValue(entry, refs));
      return;
    }

    if (typeof value === 'object') {
      const direct = value.skill || value.skillName || value.skillId || value.targetSkill || value.target || value.name || value.label || value.id || value.key;
      const description = value.description || value.text || value.value || value.benefit || value.summary || '';
      const typeText = `${value.type || ''} ${value.grantType || ''} ${value.classification || ''} ${value.name || ''}`.toLowerCase();
      const looksLikeClassSkillGrant = /class\s*skill|bonus\s*class\s*skill/.test(typeText) || /class\s*skill/i.test(String(description || ''));
      if (direct && (looksLikeClassSkillGrant || this._looksLikeSkillName(direct))) refs.add(String(direct).trim());
      this._collectSpeciesClassSkillRefsFromText(description, refs);
      this._collectSpeciesClassSkillRefsFromValue(value.rules, refs);
      this._collectSpeciesClassSkillRefsFromValue(value.grants, refs);
      this._collectSpeciesClassSkillRefsFromValue(value.passive, refs);
      this._collectSpeciesClassSkillRefsFromValue(value.effects, refs);
      return;
    }

    this._collectSpeciesClassSkillRefsFromText(String(value), refs);
  }

  _collectSpeciesClassSkillRefsFromText(text, refs) {
    const source = String(text || '').trim();
    if (!source) return;

    const patterns = [
      /([A-Za-z][A-Za-z\s()'-]+?)\s+is\s+always\s+considered\s+(?:a|an)?\s*Class\s+Skill/i,
      /([A-Za-z][A-Za-z\s()'-]+?)\s+is\s+always\s+(?:a|an)?\s*Class\s+Skill/i,
      /Bonus\s+Class\s+Skill\s*\(\s*([^\)]+?)\s*\)/i,
      /Bonus\s+Class\s+Skill\s*[:\-]\s*([A-Za-z][A-Za-z\s()'-]+)/i,
      /(?:treat|consider)\s+([A-Za-z][A-Za-z\s()'-]+?)\s+as\s+(?:a|an)?\s*Class\s+Skill/i,
      /([A-Za-z][A-Za-z\s()'-]+?)\s+counts\s+as\s+(?:a|an)?\s*Class\s+Skill/i,
      /([A-Za-z][A-Za-z\s()'-]+?)\s+becomes\s+(?:a|an)?\s*Class\s+Skill/i,
    ];

    for (const pattern of patterns) {
      const match = source.match(pattern);
      if (match?.[1]) refs.add(match[1].trim());
    }
  }

  _looksLikeSkillName(value) {
    const text = String(value || '').trim();
    if (!text || text.length > 48) return false;
    return this._allSkills?.some?.((skill) => {
      const candidates = [skill.name, skill.label, skill.id, skill._id, skill.key];
      return candidates.some(candidate => this._skillLookupKey(candidate) === this._skillLookupKey(text));
    });
  }

  _getBackgroundSkillRefs(shell) {
    const skillRefs = new Set();

    // PRIMARY: Try currentPendingBackgroundContext (set by background-step)
    let pendingContext = shell?.progressionSession?.currentPendingBackgroundContext;

    // FALLBACK 1: Try pendingState.background from session
    if (!pendingContext && shell?.progressionSession?.pendingState?.background) {
      pendingContext = shell.progressionSession.pendingState.background;
    }

    // FALLBACK 2: Try buildIntent if available
    if (!pendingContext && shell?.buildIntent?.background) {
      pendingContext = shell.buildIntent.background;
    }

    // Later level-ups have no background step: use what the background granted at character creation.
    if (!pendingContext) return SkillState.getBackgroundClassSkills(shell?.actor).map(skillDisplayLabel);

    // Try to collect from multiple possible fields in the context
    const pendingChoices = pendingContext.pendingChoices || [];
    const backgroundSkillOptions = pendingContext.backgroundSkillOptions || [];

    swseLogger.debug('[SkillsStep] Background skill resolution:', {
      foundContext: !!pendingContext,
      pendingChoiceCount: pendingChoices.length,
      backgroundSkillOptionCount: backgroundSkillOptions.length,
      contextKeys: Object.keys(pendingContext || {}).slice(0, 10),
    });

    const classSkills = [
      ...(Array.isArray(pendingContext.classSkills) ? pendingContext.classSkills : []),
      ...(Array.isArray(pendingContext.ledger?.classSkills?.granted) ? pendingContext.ledger.classSkills.granted : []),
    ];
    classSkills.forEach(skill => {
      if (skill) skillRefs.add(skill);
    });

    // Only resolved background choices become class skills. The old fallback added
    // every allowed option, which made three-option backgrounds grant all three.
    if (pendingContext.backgroundSkillOptionsResolved && backgroundSkillOptions.length > 0) {
      backgroundSkillOptions.forEach(skill => {
        if (skill) skillRefs.add(skill);
      });
    }

    for (const choice of pendingChoices) {
      if (!choice) continue;
      if (Array.isArray(choice.resolved) && choice.resolved.length) {
        choice.resolved.forEach(skill => {
          if (skill) skillRefs.add(skill);
        });
      }
    }

    // A background's "Knowledge (Any)" is one named skill (BG-RQ-001); until it is named it offers none.
    const result = Array.from(skillRefs).filter((ref) => ref && !isKnowledgeWildcard(ref));

    if (result.length > 0) {
      swseLogger.debug('[SkillsStep] Collected background skill refs:', {
        count: result.length,
        sample: result.slice(0, 3)
      });
    }

    return result;
  }

  _matchSkillsFromRefs(refs = []) {
    const seen = new Set();
    const matches = [];

    for (const ref of refs || []) {
      const resolvedSkills = this._resolveSkillsFromRef(ref);
      for (const skill of resolvedSkills) {
        if (!skill || seen.has(skill.id)) continue;
        seen.add(skill.id);
        matches.push(skill);
      }
    }

    return matches;
  }

  _resolveSkillsFromRef(ref) {
    if (!ref) return [];

    const rawValue = typeof ref === 'object'
      ? (ref.name || ref.label || ref.key || ref.id || ref._id || '')
      : ref;

    const raw = String(rawValue).trim();
    if (!raw) return [];

    const simplified = raw
      .replace(/\[(.*?)\]/g, '')
      .replace(/\((.*?)\)/g, '')
      .replace(/\ball skills, taken individually\b/gi, '')
      .trim();

    const rawKey = this._skillLookupKey(raw);
    const simpleKey = this._skillLookupKey(simplified);

    // PHASE 2: SPLIT KNOWLEDGE REFACTOR
    // Distinguish intentional wildcards from stale generic references
    // Only expand "Knowledge (Any)" or "Knowledge (All)" as deliberate wildcards
    // Treat bare "Knowledge" as a legacy error and warn about it
    const isIntentionalKnowledgeWildcard = /knowledge\s*\(\s*(any|all)(?:\s+skills(?:,\s*taken\s+individually)?)?\s*\)/i.test(raw);
    const isGenericKnowledge = simpleKey === 'knowledge' && !/knowledge\s*\(/i.test(raw);

    if (isIntentionalKnowledgeWildcard) {
      // Legitimate wildcard: expand to all Knowledge subskills
      return this._allSkills.filter(skill => /^knowledge/i.test(String(skill.name || '')));
    }

    if (isGenericKnowledge) {
      // Legacy stale reference: warn and don't expand silently
      swseLogger.warn(
        '[SkillsStep] Encountered legacy generic "Knowledge" reference in skill authority. ' +
        'This should be updated to use specific Knowledge types (e.g., Knowledge (Technology)) ' +
        'or an explicit wildcard like Knowledge (Any). Reference:', raw
      );
      // Return empty - force explicit update of source
      return [];
    }

    // Athletics consolidation: any ref to Acrobatics/Climb/Jump/Swim → Athletics.
    // This covers class skills, species bonuses, background skills, and any other ref.
    const _athleticsOn = HouseRuleService.getBoolean('athleticsConsolidation', false);
    if (_athleticsOn) {
      const _componentLookupKeys = new Set(['acrobatics', 'climb', 'jump', 'swim']);
      if (_componentLookupKeys.has(rawKey) || _componentLookupKeys.has(simpleKey)) {
        const athleticsSkill = this._allSkills.find(s =>
          (s.key || '').toLowerCase() === 'athletics' || (s.name || '').toLowerCase() === 'athletics'
        );
        return athleticsSkill ? [athleticsSkill] : [];
      }
    }

    const match = this._allSkills.find(skill => {
      const skillId = String(skill.id || skill._id || '').toLowerCase();
      const skillNameKey = this._skillLookupKey(skill.name || '');
      const skillKey = this._skillLookupKey(skill.key || '');

      return (
        skillId === raw.toLowerCase()
        || skillId === simplified.toLowerCase()
        || skillNameKey === rawKey
        || skillNameKey === simpleKey
        || skillKey === rawKey
        || skillKey === simpleKey
      );
    });

    return match ? [match] : [];
  }


  
_getSkillSelectionState(skillOrKey) {
  const candidates = typeof skillOrKey === 'string'
    ? [skillOrKey]
    : [skillOrKey?.key, skillOrKey?.id, skillOrKey?._id, skillOrKey?.name];

  for (const candidate of candidates) {
    if (!candidate) continue;

    const direct = this._trainedSkills.get(candidate);
    if (direct) return direct;

    const normalizedCandidate = this._skillLookupKey(candidate);
    for (const [storedKey, state] of this._trainedSkills.entries()) {
      if (this._skillLookupKey(storedKey) === normalizedCandidate) {
        return state;
      }
    }
  }

  return null;
}

_isSkillAlreadySelected(skillOrKey) {
  const state = this._getSkillSelectionState(skillOrKey);
  if (state?.trained === true) return true;

  const candidates = typeof skillOrKey === 'string'
    ? [skillOrKey]
    : [skillOrKey?.key, skillOrKey?.id, skillOrKey?._id, skillOrKey?.name];

  return candidates.some(candidate => {
    const key = this._skillLookupKey(candidate);
    return key && this._actorTrainedSkillKeys?.has?.(key);
  });
}

_coerceDetailText(value) {
  if (value && typeof value === 'object') {
    const nested = value.text || value.label || value.name || value.value || value.summary || value.description;
    if (nested && typeof nested !== 'object') return String(nested).trim();
    return '';
  }
  const text = String(value || '').trim();
  return text && text !== '[object Object]' ? text : '';
}

_coerceSkillIdentity(value) {
  if (value && typeof value === 'object') {
    const nested = value.key
      || value.slug
      || value.system?.key
      || value.skillKey
      || value.skillId
      || value.skill
      || value.name
      || value.label
      || value.displayName
      || value.value?.key
      || value.value?.name
      || value.value?.label
      || value.value
      || value.id
      || value._id;
    if (nested && typeof nested !== 'object') {
      const text = String(nested).trim();
      return text && text !== '[object Object]' ? text : '';
    }
    if (nested && typeof nested === 'object') return this._coerceSkillIdentity(nested);
    return '';
  }
  const text = String(value || '').trim();
  return text && text !== '[object Object]' ? text : '';
}

_skillLookupKey(value) {
    return this._coerceSkillIdentity(value)
      .toLowerCase()
      .replace(/\s+/g, '')
      .replace(/[()[\]{}]/g, '')
      .replace(/[^a-z0-9]/g, '');
  }

_normalizeSkillRecord(skill) {
  if (!skill) return null;
  const name = this._coerceDisplayName(skill.name || skill.label || skill.displayName || skill.system?.name || skill.id || skill._id || 'Unknown Skill');
  // Skills compendium documents have opaque Foundry document IDs. Progression
  // state and choice dialogs must use semantic skill slugs instead. Prefer the
  // registry key/name before falling back to an opaque document id.
  const sourceKey = this._coerceSkillIdentity(skill.key || skill.slug || skill.system?.key || skill.skillKey || skill.system?.slug || name || skill.id || skill._id);
  const key = this._skillLookupKey(sourceKey);
  const documentId = skill.id || skill._id || '';
  const id = key || documentId;
  const ability = String(skill.system?.ability || skill.ability || '').toLowerCase();
  const abilityLabel = this._abilityLabel(ability);
  const classSkills = skill.system?.classes || skill.classes || {};
  const classSkill = Object.values(classSkills).some(Boolean);
  const description = extractDescriptionText(skill);

  return {
    ...skill,
    id,
    _id: key || skill._id || id,
    key,
    sourceDocumentId: documentId && documentId !== id ? documentId : (skill.sourceDocumentId || null),
    name,
    ability,
    abilityLabel,
    category: skill.category || abilityLabel,
    alwaysVisible: skill.alwaysVisible ?? false,
    available: skill.available ?? false,
    classSkill,
    description,
  };
}

_coerceDisplayName(value) {
  if (value && typeof value === 'object') {
    const nested = value.name
      || value.label
      || value.displayName
      || value.skillName
      || value.skillLabel
      || value.value?.name
      || value.value?.label
      || value.value?.key
      || value.system?.name
      || value.system?.label
      || value.system?.key
      || value.value
      || value.key
      || value.id;
    if (nested && typeof nested !== 'object') {
      const text = String(nested).trim();
      return text && text !== '[object Object]' ? text : 'Skill';
    }
    if (nested && typeof nested === 'object') return this._coerceDisplayName(nested);
    return 'Skill';
  }
  const text = String(value || '').trim();
  return text && text !== '[object Object]' ? text : 'Skill';
}

_abilityLabel(ability) {
  const map = {
    str: 'Strength',
    dex: 'Dexterity',
    con: 'Constitution',
    int: 'Intelligence',
    wis: 'Wisdom',
    cha: 'Charisma',
  };
  return map[ability] || 'General';
}

_resolveFocusedSkill(focusedItem) {
  const focusedId = this._coerceSkillIdentity(focusedItem?.id || focusedItem?._id || focusedItem?.key || focusedItem?.name || focusedItem || this._focusedSkillId);
  const focusedKey = this._skillLookupKey(focusedId);
  if (!focusedKey) return null;
  return this._availableSkills.find((skill) => {
    const ids = [skill.id, skill._id, skill.key, skill.slug, skill.name, skill.label].map(value => this._skillLookupKey(value));
    return ids.includes(focusedKey);
  }) || null;
}

async onItemFocused(id, shell) {
  const skill = this._availableSkills.find((entry) => entry.id === id || entry._id === id || entry.key === id);
  if (!skill) return;
  this._focusedSkillId = skill.id;
  shell.focusedItem = { id: skill.id };
}

_formatSkillCard(skill, suggestedIds = new Set()) {
  const normalized = this._normalizeSkillRecord(skill);
  const isSuggested = this.isSuggestedItem(normalized.id, suggestedIds) || this.isSuggestedItem(normalized.key, suggestedIds);
  return {
    ...normalized,
    isSuggested,
    badgeLabel: isSuggested ? 'Recommended' : null,
    badgeCssClass: isSuggested ? 'prog-badge--suggested' : null,
    canTrain: normalized.canTrain !== false,
    isTrained: !!this._getSkillSelectionState(normalized)?.trained,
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
