/**
 * PanelContextBuilder
 *
 * Dedicated context hydration for SVG-backed character sheet panels.
 * Each panel gets a dedicated builder method that returns a normalized,
 * contract-validated view model for its partial.
 *
 * This separates concerns:
 * - Partials read from specific panel objects only
 * - No reaching into giant sheet context
 * - All collections pre-normalized (arrays, numbers, booleans)
 * - Empty states explicit, not inferred
 */

import { formatSpeedLine } from '/systems/foundryvtt-swse/scripts/species/species-movement.js';
import { PanelContextValidator } from './PanelContextValidator.js';
import { isFollowerSlotOccupied } from '/systems/foundryvtt-swse/scripts/domain/followers/follower-slot-occupancy.js';
import { RowTransformers } from './RowTransformers.js';
import { SecondWindRules } from '/systems/foundryvtt-swse/scripts/engine/combat/SecondWindRules.js';
import { isEnergyShieldItem, isArmorItemEquipped } from '/systems/foundryvtt-swse/scripts/items/armor-data-resolver.js';
import { captureHydrationSnapshot, emitHydrationError, emitHydrationWarning, getRecentHydrationMutation, summarizeBiographyPanel, summarizeDefensePanel } from '/systems/foundryvtt-swse/scripts/utils/hydration-diagnostics.js';
import { validatePanel } from './PanelValidators.js';
import { buildHpViewModel, buildDefensesViewModel, buildAttributesViewModel, buildIdentityViewModel } from '/systems/foundryvtt-swse/scripts/sheets/v2/character-sheet/context.js';
import { UpgradeService } from '/systems/foundryvtt-swse/scripts/engine/upgrades/UpgradeService.js';
import { FeatChoiceResolver } from '/systems/foundryvtt-swse/scripts/engine/progression/feats/feat-choice-resolver.js';
import { ActorEffectsAggregator } from '/systems/foundryvtt-swse/scripts/engine/effects/actor-effects-aggregator.js';
import { CANONICAL_SKILL_DEFS, canonicalizeSkillKey } from '/systems/foundryvtt-swse/scripts/utils/skill-normalization.js';
import { isFeatLikeItem, isForcePowerItem, isPlaceholderSheetItem, isTalentLikeItem } from '/systems/foundryvtt-swse/scripts/utils/item-classification.js';
import { addItemEditorTrace, summarizeActorItems } from '/systems/foundryvtt-swse/scripts/debug/item-editor-trace.js';
import { ImplantRules } from '/systems/foundryvtt-swse/scripts/engine/implants/ImplantRules.js';
import { EncumbranceEngine } from '/systems/foundryvtt-swse/scripts/engine/encumbrance/EncumbranceEngine.js';
import { buildDarkSidePanelContext } from '/systems/foundryvtt-swse/scripts/sheets/v2/context/dark-side-panel-context.js';
import { resolveGrappleBonus } from '/systems/foundryvtt-swse/scripts/engine/combat/combat-stat-rules.js';

import { buildDamageThresholdMiscColumn, buildDefenseMiscColumn, buildSpeedMiscColumn, reportUnreconciledMisc } from './misc-column.js';
import { TalentTreeDB } from '/systems/foundryvtt-swse/scripts/data/talent-tree-db.js';
import { sourceIdentityOf } from '/systems/foundryvtt-swse/scripts/data/talent-source-identity.js';

const treeKey = (v) => String(v ?? '').trim().toLowerCase();

/**
 * Canonical tree membership of an owned talent: its certified source identity -> TalentTreeDB (multi-tree aware). The embedded tree
 * name is used only when no canonical identity resolves (custom/homebrew talents); a talent with neither is reported unresolved,
 * never guessed into "General". When a talent belongs to several certified trees, the embedded name (if it is one of them) picks
 * the container and the others are listed.
 */
export function resolveTalentTreeMembership(item) {
  const embeddedRaw = item?.system?.tree ?? item?.system?.talentTree ?? item?.system?.talent_tree;
  const embedded = typeof embeddedRaw === 'string' && embeddedRaw.trim() && treeKey(embeddedRaw) !== 'general' ? embeddedRaw.trim() : null;
  let trees = [];
  try {
    const canonicalId = String(sourceIdentityOf(item)?.uuid ?? '').split('.').pop();
    if (canonicalId && TalentTreeDB?.isBuilt) {
      trees = TalentTreeDB.getTreeIdsForTalentId(canonicalId).map((id) => TalentTreeDB.get?.(id) ?? TalentTreeDB.byId?.(id)).filter(Boolean);
    }
  } catch (_err) { trees = []; }
  if (trees.length) {
    const sorted = [...trees].sort((a, b) => String(a.name).localeCompare(String(b.name)));
    const chosen = (embedded && sorted.find((t) => treeKey(t.name) === treeKey(embedded))) || sorted[0];
    return { tree: chosen.name, treeSourceId: chosen.sourceId ?? null, alsoInTrees: sorted.filter((t) => t !== chosen).map((t) => t.name), treeResolution: 'canonical' };
  }
  if (embedded) return { tree: embedded, treeSourceId: null, alsoInTrees: [], treeResolution: 'embedded' };
  return { tree: 'Unresolved talent tree', treeSourceId: null, alsoInTrees: [], treeResolution: 'unresolved' };
}

/** tree source id -> names of the actor's classes that list it (class items' talentTreeSourceIds / talentTreeIds). */
export function talentTreeClassOwners(items = []) {
  const owners = new Map();
  for (const item of items || []) {
    if (item?.type !== 'class') continue;
    const ids = [...(item.system?.talentTreeSourceIds ?? []), ...(item.system?.talentTreeIds ?? [])];
    for (const id of new Set(ids.map(String))) {
      if (!owners.has(id)) owners.set(id, []);
      if (!owners.get(id).includes(item.name)) owners.get(id).push(item.name);
    }
  }
  return owners;
}


function safePanelNumber(value, fallback = 0) {
  let candidate = value;
  if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
    for (const key of ['value', 'current', 'total', 'amount', 'credits', 'base']) {
      if (candidate[key] !== undefined && candidate[key] !== null && candidate[key] !== '') {
        candidate = candidate[key];
        break;
      }
    }
  }
  const numeric = Number(candidate);
  return Number.isFinite(numeric) ? numeric : fallback;
}

/**
 * The worn armor shown in the gear Armor Profile: same equipped-state semantics as the inventory rows (isArmorItemEquipped) and worn armor
 * preferred over equipped energy shields. Formerly applied by runtime patches in scripts/patches/armor-hydration-defense-hotfix.js.
 */
function findEquippedWornArmor(items) {
  return Array.from(items ?? []).find(item => item?.type === 'armor' && isArmorItemEquipped(item) && !isEnergyShieldItem(item)) ?? null;
}

export class PanelContextBuilder {
  constructor(actor, sheetInstance) {
    this.actor = actor;
    this.sheet = sheetInstance;
    this.system = actor.system;
    this.derived = actor.system?.derived ?? {};
  }

  _actorItems() {
    return Array.from(this.actor?.items ?? []);
  }

  /**
   * Validate a panel context and enforce contract
   * In strict mode: throws on validation errors
   * Otherwise: logs warnings and continues
   */
  _validatePanelContext(panelKey, panelData) {
    const result = validatePanel(panelKey, panelData);

    if (!result.valid) {
      const isStrict = CONFIG?.SWSE?.strictMode ?? false;
      const message = `[Panel Contract] ${panelKey} validation failed: ${result.errors.join(', ')}`;

      if (isStrict) {
        console.error(message, panelData);
        throw new Error(message);
      } else {
        console.warn(message, panelData);
      }
    }

    return result;
  }

  /**
   * Build the health & condition track panel context
   *
   * Contract: healthPanel
   * - hp: { value, max, percent, stateClass, canEdit }
   * - bonusHp: { value, hasBonus }
   * - shield: { max, current, rating }
   * - damageReduction: number
   * - conditionTrack: { current, max, canEdit }
   * - conditionSlots: [ { step, label, active, canEdit } ]
   * - showConditionTrack: boolean
   * - showShield: boolean
   * - showDamageReduction: boolean
   * - stateLabel: "Healthy"|"Wounded"|"Damaged"|"Critical"|"Dead"
   */
  buildHealthPanel() {
    // PHASE 7.5: Consume canonical HP view-model instead of computing inline
    // buildHpViewModel is the single source of truth for HP data
    // This ensures header HP bar, HP numeric display, and resource panel all use the same values
    const hpViewModel = buildHpViewModel(this.actor);
    const hpValue = hpViewModel.current;
    const hpMax = hpViewModel.max;
    const hpTemp = hpViewModel.temp;
    const hpPercent = hpViewModel.percent;
    const tempPercent = Math.max(0, Math.min(100, Math.round((hpTemp / hpMax) * 100)));

    let stateClass = 'state--healthy';
    let stateLabel = 'Healthy';
    if (hpValue <= 0) {
      stateClass = 'state--dead';
      stateLabel = 'Dead';
    } else if (this.derived.damage?.conditionHelpless) {
      stateClass = 'state--critical';
      stateLabel = 'Critical';
    } else if (hpValue <= hpMax * 0.5) {
      stateClass = 'state--critical';
      stateLabel = 'Critical';
    } else if (hpValue < hpMax) {
      const healthRatio = hpValue / hpMax;
      if (healthRatio > 0.75) {
        stateClass = 'state--wounded';
        stateLabel = 'Wounded';
      } else {
        stateClass = 'state--damaged';
        stateLabel = 'Damaged';
      }
    }

    const bonusHpValue = Number(this.system.hpBonus) || 0;
    const shieldCurrent = Number(this.derived.shield?.current ?? this.system.shields?.value ?? this.system.currentSR ?? this.system.shieldRating ?? 0) || 0;
    const shieldMax = Number(this.derived.shield?.max ?? this.system.shields?.max ?? this.system.shieldRating ?? shieldCurrent) || 0;
    const shieldLikely = this.system.vehicleHasShields === true || this.system.vehicleShieldDataStatus === 'likely-shielded-needs-source-rating';
    const shieldPercent = shieldMax > 0 ? Math.max(0, Math.min(100, Math.round((shieldCurrent / shieldMax) * 100))) : 0;
    const damageReductionValue = Number(this.system.damageReduction ?? 0) || 0;

    const ctCurrent = Number(this.derived?.damage?.conditionStep ?? this.system.conditionTrack?.current ?? 0) || 0;
    const ctPersistent = this.system.conditionTrack?.persistent === true;
    const ctMax = 6;

    const conditionDefinitions = [
      { step: 0, label: 'Normal', description: 'No penalties', severityClass: 'severity-normal', penalty: 0 },
      { step: 1, label: '-1', description: 'Def • Atk • Skill • Ability', severityClass: 'severity-low', penalty: -1 },
      { step: 2, label: '-2', description: 'Def • Atk • Skill • Ability', severityClass: 'severity-mid', penalty: -2 },
      { step: 3, label: '-5', description: 'Def • Atk • Skill • Ability', severityClass: 'severity-high', penalty: -5 },
      { step: 4, label: '-10', description: 'Def • Atk • Skill • Ability • Half speed', severityClass: 'severity-critical', penalty: -10 },
      { step: 5, label: 'Helpless', description: 'Unconscious / disabled', severityClass: 'severity-helpless', penalty: null },
      { step: 6, label: 'Critical', description: 'Critically incapacitated', severityClass: 'severity-helpless', penalty: null }
    ];

    // For unlimited-cap variants, generate a synthetic entry for any step beyond the hardcoded definitions.
    const _conditionDefFor = (step) => conditionDefinitions[step]
      ?? { step, label: `Step ${step}`, description: 'Severely incapacitated', severityClass: 'severity-helpless', penalty: null };

    // Build slots for steps 0–max(5, ctCurrent) so the active step always has a slot.
    const ctSlotCount = Math.max(6, ctCurrent + 1);
    const conditionSlots = Array.from({ length: ctSlotCount }, (_, i) => ({
      ..._conditionDefFor(i),
      active: ctCurrent === i,
      canEdit: this.sheet.isEditable
    }));

    const filledSegments = Math.max(0, Math.min(20, Math.round((hpValue / hpMax) * 20)));
    const hpSegments = Array.from({ length: 20 }, (_, index) => {
      let colorClass = 'seg--green';
      if (index < 4) colorClass = 'seg--red';
      else if (index < 8) colorClass = 'seg--orange';
      else if (index < 12) colorClass = 'seg--yellow';
      else if (index < 16) colorClass = 'seg--yellowgreen';
      return {
        index,
        filled: index < filledSegments,
        colorClass
      };
    });

    const currentConditionPenalty = _conditionDefFor(ctCurrent);
    const currentConditions = ActorEffectsAggregator.collect(this.actor);
    const currentConditionNotes = currentConditions.notes;

    const panel = {
      hp: {
        value: hpValue,
        max: hpMax,
        temp: hpTemp,
        percent: hpPercent,
        tempPercent,
        stateClass,
        canEdit: this.sheet.isEditable,
        segments: hpSegments
      },
      bonusHp: {
        value: bonusHpValue,
        hasBonus: bonusHpValue > 0
      },
      shield: {
        max: shieldMax,
        current: shieldCurrent,
        rating: shieldMax > 0 ? String(shieldCurrent) : shieldLikely ? 'Source Needed' : '0',
        hasShield: shieldMax > 0 || shieldLikely,
        ratingKnown: shieldMax > 0,
        status: this.system.vehicleShieldDataStatus || (shieldMax > 0 ? 'source/field-rating' : 'missing-source-data'),
        percent: shieldPercent
      },
      damageReduction: damageReductionValue > 0 ? String(damageReductionValue) : null,
      damageReductionValue,
      conditionTrack: {
        current: ctCurrent,
        max: ctMax,
        persistent: ctPersistent,
        canEdit: this.sheet.isEditable
      },
      conditionSlots,
      currentConditionPenalty,
      currentConditions,
      currentConditionNotes,
      hasCurrentConditionNotes: currentConditions.hasCards,
      stateLabel,
      stateClass,
      showConditionTrack: true,
      showShield: true,
      showDamageReduction: true
    };

    this._validatePanelContext('healthPanel', panel);

    return panel;
  }

  /**
   * Build the defenses panel context
   *
   * Contract: defensePanel
   * - defenses: [ { key, label, total, armorBonus, abilityMod, abilityModClass, classDef, miscMod, miscModClass, canEdit } ]
   * - hasDefenses: boolean
   * - canEdit: boolean
   *
   * DATA SOURCE: Reuses existing system.defenses + system.attributes
   * - Does NOT recompute math (all from stored engine data)
   * - Transforms shape only for template compatibility
   */
  buildDefensePanel() {
    // PHASE 8: Canonical defense authority
    // All defense displays now read the same bundle:
    //   - totals from system.derived.defenses.*
    //   - editable overrides from system.defenses.{fortitude|reflex|will}.*
    //   - ability modifiers from system.derived.attributes.*
    const defensesViewModel = buildDefensesViewModel(this.derived);

    const system = this.system;
    const derivedAttributes = this.derived?.attributes ?? {};
    const abilityLabels = {
      str: 'Strength',
      dex: 'Dexterity',
      con: 'Constitution',
      int: 'Intelligence',
      wis: 'Wisdom',
      cha: 'Charisma'
    };
    const defaultFortAbility = system?.isDroid ? 'str' : 'con';
    const defenseKeyMap = [
      { key: 'fort', systemKey: 'fortitude', label: 'Fortitude', defaultAbility: defaultFortAbility },
      { key: 'ref', systemKey: 'reflex', label: 'Reflex', defaultAbility: 'dex' },
      { key: 'will', systemKey: 'will', label: 'Will', defaultAbility: 'wis' }
    ];

    const defenses = defenseKeyMap.map(({ key, systemKey, label, defaultAbility }) => {
      const defenseData = system.defenses?.[systemKey] ?? {};
      const defenseViewModel = defensesViewModel?.[systemKey] ?? {};
      const derivedDefense = this.derived?.defenses?.[systemKey] ?? {};
      const abilityKey = String(defenseData.ability || derivedDefense.abilityKey || defaultAbility || '').toLowerCase();
      const derivedDefenseAbilityMod = Number(derivedDefense?.abilityMod);
      const derivedAttributeAbilityMod = Number(derivedAttributes?.[abilityKey]?.mod);
      const abilityMod = Number.isFinite(derivedDefenseAbilityMod)
        ? derivedDefenseAbilityMod
        : Number.isFinite(derivedAttributeAbilityMod)
          ? derivedAttributeAbilityMod
          : 0;
      const miscMod = Number(derivedDefense?.miscBonus ?? defenseData.misc?.user?.extra ?? defenseData.miscMod ?? 0) || 0;
      const classDef = Number(derivedDefense?.classBonus ?? defenseData.classBonus ?? 0) || 0;
      const heroicLevel = Number(derivedDefense?.heroicLevel ?? this.derived?.heroicLevel ?? system?.level ?? 0) || 0;
      const levelContribution = Number(derivedDefense?.levelContribution ?? derivedDefense?.armorContribution ?? heroicLevel) || 0;
      const armorBonus = Number(
        systemKey === 'reflex'
          ? (derivedDefense?.armorBonus ?? defenseData.armor ?? 0)
          : (derivedDefense?.armorBonus ?? 0)
      ) || 0;
      const speciesBonus = Number(derivedDefense?.speciesBonus ?? defenseData.speciesBonus ?? 0) || 0;
      const rulesBonus = (Number(derivedDefense?.stateBonus ?? 0) || 0) + (Number(derivedDefense?.adjustment ?? 0) || 0);
      const sizeModifier = Number(derivedDefense?.sizeModifier ?? 0) || 0;
      const conditionPenalty = Number(derivedDefense?.conditionPenalty ?? this.derived?.damage?.conditionPenalty ?? 0) || 0;
      const implantWillPenalty = systemKey === 'will'
        ? (Number(derivedDefense?.implantWillPenalty ?? this.derived?.implants?.willPenalty ?? 0) || 0)
        : 0;
      const implantWillPenaltyClass = implantWillPenalty > 0 ? 'mod--positive' : implantWillPenalty < 0 ? 'mod--negative' : 'mod--zero';
      // Reflex levelContribution already represents the SWSE heroic/armor
      // replacement term. Fortitude/Will armor bonuses are still additive.
      const armorTotalTerm = systemKey === 'reflex' ? 0 : armorBonus;
      const computedTotal = 10
        + levelContribution
        + armorTotalTerm
        + abilityMod
        + classDef
        + speciesBonus
        + rulesBonus
        + sizeModifier
        + miscMod
        + conditionPenalty
        + implantWillPenalty;
      // The authoritative total is whatever DefenseCalculator already computed
      // and persisted to system.derived.defenses.<key>.total — computedTotal
      // above is a display-only re-sum of the same breakdown fields and is
      // missing at least one term DefenseCalculator includes (Psychic
      // Citadel's Will Defense bonus is never persisted as its own breakdown
      // field, so the manual sum can't see it; see
      // docs/audits/v2-phase-2-actor-authority-normalization.md "Defense
      // panel re-derivation"). Prefer the cached total; fall back to the
      // manual sum only when it's unavailable.
      const authoritativeTotal = Number(derivedDefense?.total);
      const total = Number.isFinite(authoritativeTotal)
        ? authoritativeTotal
        : Number.isFinite(computedTotal)
          ? computedTotal
          : (Number(defenseViewModel?.total ?? 10) || 10);
      const abilityModClass = abilityMod > 0 ? 'mod--positive' : abilityMod < 0 ? 'mod--negative' : 'mod--zero';
      const miscModClass = miscMod > 0 ? 'mod--positive' : miscMod < 0 ? 'mod--negative' : 'mod--zero';
      const speciesBonusClass = speciesBonus > 0 ? 'mod--positive' : speciesBonus < 0 ? 'mod--negative' : 'mod--zero';
      const rulesBonusClass = rulesBonus > 0 ? 'mod--positive' : rulesBonus < 0 ? 'mod--negative' : 'mod--zero';
      const sizeModClass = sizeModifier > 0 ? 'mod--positive' : sizeModifier < 0 ? 'mod--negative' : 'mod--zero';

      const row = {
        key,
        systemKey,
        label,
        total,
        armorBonus,
        heroicLevel,
        levelContribution,
        speciesBonus,
        speciesBonusClass,
        speciesSource: speciesBonus !== 0 ? (derivedDefense?.speciesSource || 'Species') : null,
        rulesBonus,
        rulesBonusClass,
        sizeModifier,
        sizeModClass,
        // P5C-RATCHET-AMEND-36: no recorded size => the size term is absent and this total is incomplete (shown on the breakdown tooltip).
        sizeUnresolved: derivedDefense?.sizeUnresolved === true,
        // P5C-RATCHET-AMEND-39: an active shield with an unresolved class leaves nonproficiency unknown; attacks against this Reflex are GM-adjudicated.
        shieldClassUnresolved: Array.isArray(derivedDefense?.incompleteReasons) && derivedDefense.incompleteReasons.includes('shield-class-unresolved'),
        armorEditable: systemKey === 'reflex',
        armorPath: systemKey === 'reflex' ? 'system.defenses.reflex.armor' : null,
        abilityKey,
        abilityLabel: abilityLabels[abilityKey] || abilityKey.toUpperCase(),
        abilityPath: `system.defenses.${systemKey}.ability`,
        abilityMod,
        abilityModClass,
        classDef,
        classBonusPath: `system.defenses.${systemKey}.classBonus`,
        miscMod,
        miscModClass,
        miscPath: `system.defenses.${systemKey}.misc.user.extra`,
        conditionPenalty,
        implantWillPenalty,
        implantWillPenaltyClass,
        hasImplantWillPenalty: implantWillPenalty !== 0,
        canEdit: this.sheet.isEditable
      };
      // Unified Misc display: species, rules/effects, size, condition, implant and the manual value (separately editable).
      row.misc = { ...buildDefenseMiscColumn(row), manualPath: row.miscPath, manualValue: row.miscMod };
      row.miscDisplayClass = row.misc.value > 0 ? 'mod--positive' : row.misc.value < 0 ? 'mod--negative' : 'mod--zero';
      reportUnreconciledMisc('defense', systemKey, row.misc, total);
      return row;
    });

    const implantState = this.derived?.implants ?? null;
    const panel = {
      defenses,
      hasDefenses: defenses.length > 0,
      implantState,
      hasActiveImplant: implantState?.hasImplant === true,
      implantTraining: implantState?.hasImplantTraining === true,
      implantSummary: implantState?.hasImplant
        ? (implantState?.hasImplantTraining
          ? 'Implant active; Implant Training suppresses implant drawbacks.'
          : 'Implant active; -2 Will Defense and +1 extra Condition Track step when worsened.')
        : '',
      canEdit: this.sheet.isEditable
    };

    const recentHydrationMutation = getRecentHydrationMutation(this.sheet);
    const invalidDefenseEntries = defenses.filter((entry) => !Number.isFinite(Number(entry?.total)));
    if (invalidDefenseEntries.length > 0) {
      emitHydrationError("PANEL_BUILD_DEFENSE_INVALID_TOTAL", {
        actorId: this.actor?.id,
        actorName: this.actor?.name,
        mutation: recentHydrationMutation,
        invalidEntries: invalidDefenseEntries,
        snapshot: captureHydrationSnapshot(this.actor)
      });
    }
    if (recentHydrationMutation) {
      emitHydrationWarning("PANEL_BUILD_DEFENSE", {
        actorId: this.actor?.id,
        actorName: this.actor?.name,
        mutation: recentHydrationMutation,
        snapshot: captureHydrationSnapshot(this.actor),
        panel: summarizeDefensePanel(panel)
      });
    }
    this._validatePanelContext('defensePanel', panel);
    return panel;
  }

  /**
   * Build the biography/character record header panel
   *
   * Contract: biographyPanel
   * - identity: { name, class, level, species, size, age, gender, height, weight, homeworld, profession, background, destinyPoints }
   * - biography: { ... }
   */
  buildBiographyPanel() {
    // PHASE 7.5: Consume canonical identity view-model instead of rebuilding
    // buildIdentityViewModel is the single source of truth for identity data
    // All identity displays use the same prepared bundle
    const identityViewModel = buildIdentityViewModel(this.actor);

    const characterFlags = this.actor?.flags?.['foundryvtt-swse']?.character ?? {};
    const identity = {
      ...identityViewModel,
      class: String(identityViewModel.classDisplay || identityViewModel.className || '—'),
      player: characterFlags.player || this.system.details?.player || '—',
      age: characterFlags.age ?? identityViewModel.age ?? '—',
      gender: characterFlags.gender ?? identityViewModel.gender ?? '—',
      height: characterFlags.height ?? identityViewModel.height ?? '—',
      weight: characterFlags.weight ?? identityViewModel.weight ?? '—',
      canEdit: this.sheet.isEditable
    };

    // Contract requires biography to be a string
    const biography = String(this.system.notes || '');

    const panel = {
      identity,
      biography
    };

    const recentHydrationMutation = getRecentHydrationMutation(this.sheet);
    if (recentHydrationMutation) {
      emitHydrationWarning("PANEL_BUILD_BIOGRAPHY", {
        actorId: this.actor?.id,
        actorName: this.actor?.name,
        mutation: recentHydrationMutation,
        snapshot: captureHydrationSnapshot(this.actor),
        panel: summarizeBiographyPanel(panel)
      });
    }

    // Validate contract (strict mode throws, dev mode warns)
    this._validatePanelContext('biographyPanel', panel);

    return panel;
  }

  /**
   * Build the inventory/gear panel context
   *
   * Contract: inventoryPanel
   * - entries: [ { id, name, img, type, quantity, weight, equipped, rarity, tags, canEdit, canDelete } ]
   * - grouped: { category: [ entries ] } (Weapons, Armor, Equipment)
   * - hasEntries: boolean
   * - totalWeight: number
   * - equippedArmor: { name, type, defenses, modifiers } | null
   */
  buildInventoryPanel() {
    const items = this._actorItems();

    // Normalize all inventory rows
    const entries = items
      .filter(item => ['weapon', 'lightsaber', 'equipment', 'armor', 'gear'].includes(item.type))
      .map(item => RowTransformers.toInventoryRow(item, this.sheet.isEditable));

    // Group entries by type category for card-based display
    const typeToCategory = {
      weapon: 'Weapons',
      lightsaber: 'Weapons',
      armor: 'Armor',
      equipment: 'Equipment',
      gear: 'Equipment'
    };

    const grouped = {};
    ['Weapons', 'Armor', 'Equipment'].forEach(cat => {
      grouped[cat] = [];
    });

    entries.forEach(entry => {
      const category = typeToCategory[entry.type] || 'Equipment';
      if (!grouped[category]) {
        grouped[category] = [];
      }
      grouped[category].push(entry);
    });

    // Total carried weight (kg): single authority is EncumbranceEngine; the sheet never sums item weights itself
    const totalWeight = EncumbranceEngine.calculateCarriedWeight(this.actor);

    // Find equipped armor
    const equippedArmorItem = findEquippedWornArmor(items);
    const equippedArmor = equippedArmorItem
      ? RowTransformers.toArmorSummaryRow(equippedArmorItem)
      : null;

    // Compute upgrade eligibility summary for the workshop launch button
    let hasUpgradeableItems = false;
    try {
      const upgradeSummary = UpgradeService.getUpgradeAppSummary(this.actor);
      hasUpgradeableItems = upgradeSummary.totalApplicableItems > 0;
    } catch {
      hasUpgradeableItems = false;
    }

    addItemEditorTrace('panel-hydration-inventory', {
      actor: summarizeActorItems(this.actor),
      itemTypesSeen: items.map((item) => ({ id: item.id, name: item.name, type: item.type })),
      entries: entries.map((entry) => ({ id: entry.id, name: entry.name, type: entry.type, value: entry.value, weight: entry.weight })),
      groupedCounts: Object.fromEntries(Object.entries(grouped).map(([key, value]) => [key, value.length])),
      totalWeight,
      hasUpgradeableItems
    });

    const isDroidActor = String(this.actor?.type ?? '').toLowerCase() === 'droid' || this.actor?.system?.isDroid === true;
    const implantRows = entries.filter(entry => entry.type === 'equipment' && (entry.isImplant || entry.isActiveImplant));
    const implantState = ImplantRules.getImplantState(this.actor);
    const implantEffects = implantState?.effects ?? {};
    const effectChips = [];
    if (Number(implantEffects.maxHpBonus || 0) !== 0) effectChips.push({ label: `Max HP +${Number(implantEffects.maxHpBonus || 0)}`, tone: 'safe' });
    if (implantEffects.ignoreWeaponProficiencyPenalty) effectChips.push({ label: 'No weapon nonprof penalty', tone: 'safe' });
    if (implantEffects.knowledgeSkillReroll) effectChips.push({ label: 'Knowledge reroll', tone: 'safe' });
    if (implantEffects.poisonImmunity) effectChips.push({ label: 'Poison immunity', tone: 'safe' });
    if (Number(implantEffects.stunDamageThresholdBonus || 0) !== 0) effectChips.push({ label: `Stun DT +${Number(implantEffects.stunDamageThresholdBonus || 0)}`, tone: 'safe' });
    if (Number(implantEffects.naturalHealingMultiplier || 1) > 1) effectChips.push({ label: 'Natural healing x2', tone: 'safe' });
    if (implantEffects.lowLightVision) effectChips.push({ label: 'Low-light vision', tone: 'safe' });
    if (implantEffects.darkvision) effectChips.push({ label: 'Darkvision', tone: 'safe' });
    if (implantEffects.forceAffectsDroids) effectChips.push({ label: 'Droid Force link: GM', tone: 'manual' });
    const implantPanel = {
      available: !isDroidActor,
      isDroidActor,
      entries: implantRows,
      hasEntries: implantRows.length > 0,
      hasActiveImplant: implantState.hasImplant === true,
      hasImplantTraining: implantState.hasImplantTraining === true,
      willPenalty: Number(implantState.willPenalty || 0),
      extraConditionStep: Number(implantState.extraConditionStep || 0),
      effects: implantEffects,
      effectChips: effectChips.map((chip) => ({ ...chip, className: chip.tone === 'manual' ? 'is-warning' : 'is-safe' })),
      hasEffectChips: effectChips.length > 0,
      summary: implantState.hasImplant
        ? (implantState.hasImplantTraining
          ? 'Active implant detected; Implant Training suppresses generic implant drawbacks. Specific implant effects still apply.'
          : 'Active implant detected; generic implant drawbacks and specific implant effects apply.')
        : 'No active implants detected.',
      emptyMessage: 'No gear is currently tagged as an implant. Edit an equipment item or use the item controls to mark one as an implant.',
      canEdit: this.sheet.isEditable
    };

    const panel = {
      entries,
      grouped,
      hasEntries: entries.length > 0,
      totalWeight,
      equippedArmor,
      implantPanel,
      emptyMessage: 'No equipment found.',
      canEdit: this.sheet.isEditable,
      hasUpgradeableItems
    };

    // Validate contract (strict mode throws, dev mode warns)
    this._validatePanelContext('inventoryPanel', panel);

    return panel;
  }


  _normalizeManifestNameKey(value = '') {
    return String(value || '')
      .toLowerCase()
      .replace(/[’']/g, '')
      .replace(/&/g, 'and')
      .replace(/[^a-z0-9]+/g, '');
  }

  _progressionManifest() {
    const explicit = this.actor?.flags?.['foundryvtt-swse']?.progressionBuildManifest;
    if (explicit && typeof explicit === 'object') return explicit;
    const receipt = this.actor?.flags?.['foundryvtt-swse']?.levelUpFinalizationReceipt
      || this.actor?.flags?.['foundryvtt-swse']?.progressionFinalizationReceipt
      || {};
    if (!receipt || typeof receipt !== 'object') return {};
    return receipt.manifest || receipt.progressionBuildManifest || {};
  }

  _manifestExpectedNames(key) {
    const expected = this._progressionManifest()?.expected || {};
    const raw = expected?.[key];
    const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
    return list.map((entry) => {
      if (!entry) return '';
      if (typeof entry === 'string') return entry;
      return entry.name || entry.label || entry.title || entry.id || entry._id || entry.slug || '';
    }).filter(Boolean);
  }

  _manifestSpeciesItems() {
    const expected = this._progressionManifest()?.expected || {};
    return Array.isArray(expected.speciesItems) ? expected.speciesItems : [];
  }

  _appendManifestRows(entries, names, { type = 'feat', source = 'Progression Record', group = 'Progression Record' } = {}) {
    const used = new Set(entries.map((entry) => this._normalizeManifestNameKey(entry?.name || entry?.label || '')));
    const out = [...entries];
    for (const name of names || []) {
      const key = this._normalizeManifestNameKey(name);
      if (!key || used.has(key)) continue;
      used.add(key);
      out.push({
        id: `manifest-${type}-${key}`,
        name,
        label: name,
        type,
        source,
        sourceType: 'progression-manifest',
        group,
        tree: group,
        category: source,
        description: 'Recorded in the progression build plan. If this row is display-only, the underlying actor item was missing and should be repaired by progression finalization.',
        tags: ['Progression Record'],
        virtual: true,
        canEdit: false,
        canDelete: false,
        cssClass: `${type}-row progression-record virtual`,
      });
    }
    return out;
  }

  _normalizeSpeciesAbilityEntry(entry, fallbackSource = 'Species') {
    if (!entry) return null;
    if (typeof entry === 'string') {
      return { name: entry, source: fallbackSource, summary: '' };
    }
    const system = entry.system || {};
    const speciesAbility = system.speciesAbility || system.specialAbility || entry.speciesAbility || entry.specialAbility || {};
    const name = entry.name
      || speciesAbility.name
      || entry.label
      || entry.sourceTrait
      || entry.sourceTraitName
      || entry.id
      || entry.key
      || '';
    if (!name) return null;
    return {
      id: entry.id || entry._id || speciesAbility.id || this._normalizeManifestNameKey(name),
      name,
      source: entry.source
        || system.source
        || speciesAbility.sourceSpecies
        || entry.sourceSpecies
        || fallbackSource,
      summary: entry.summary
        || entry.description
        || system.description
        || speciesAbility.description
        || entry.effect
        || '',
      description: entry.description || system.description || speciesAbility.description || '',
      virtual: entry.virtual === true,
    };
  }

  _collectSpeciesAbilityEntries() {
    const entries = [];
    const add = (value, source = 'Species') => {
      if (!value) return;
      if (Array.isArray(value)) {
        for (const item of value) add(item, source);
        return;
      }
      if (value && typeof value === 'object' && !value.name && !value.label && !value.id && !value.key && !value.system) {
        for (const [key, item] of Object.entries(value)) {
          const next = item && typeof item === 'object' ? { id: key, ...item } : { id: key, name: key, summary: String(item || '') };
          add(next, source);
        }
        return;
      }
      const normalized = this._normalizeSpeciesAbilityEntry(value, source);
      if (normalized) entries.push(normalized);
    };

    add(this.derived?.racialAbilities, 'Derived');
    add(this.actor?.flags?.['foundryvtt-swse']?.activeSpeciesAbilities, 'Species Ability');
    add(this.actor?.flags?.['foundryvtt-swse']?.speciesTraits, 'Species Trait');
    add(this.actor?.flags?.['foundryvtt-swse']?.speciesTraitIds, 'Species Trait');
    add(this.actor?.flags?.['foundryvtt-swse']?.speciesRerolls, 'Species Reroll');

    for (const item of this._actorItems()) {
      if (item?.flags?.['foundryvtt-swse']?.speciesGranted || item?.flags?.['foundryvtt-swse']?.isSpeciesAbility || item?.system?.speciesAbility || item?.system?.specialAbility?.sourceType === 'species') {
        add(item, item.flags?.['foundryvtt-swse']?.sourceSpecies || 'Species Item');
      }
    }

    for (const name of this._manifestExpectedNames('speciesTraits')) {
      add({ name, virtual: true, summary: 'Recorded species trait from the progression build manifest.' }, 'Progression Record');
    }
    for (const name of this._manifestExpectedNames('speciesAbilities')) {
      add({ name, virtual: true, summary: 'Recorded activated species ability from the progression build manifest.' }, 'Progression Record');
    }
    for (const item of this._manifestSpeciesItems()) {
      add({ ...item, virtual: true, summary: item.summary || item.description || 'Recorded in the progression build manifest.' }, 'Progression Record');
    }

    const seen = new Set();
    return entries.filter((entry) => {
      const key = this._normalizeManifestNameKey(entry?.name || entry?.id || '');
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  /**
   * Build the talents/feats panel context
   *
   * Contract: talentPanel
   * - entries: [ { id, name, img, type, source, cost, tags, canEdit, canDelete } ]
   * - grouped: { groupKey: [ entries ] } if applicable
   * - hasEntries: boolean
   * - totalCount: number
   */
  buildTalentPanel() {
    const items = this._actorItems();

    // Normalize talent rows.  Use semantic classification so progression-granted
    // legacy ability-shaped talents still appear on the sheet. Then append any
    // progression manifest rows that are missing from actor items so the sheet
    // never hides a build-plan grant from the player.
    const itemRows = items
      .filter(item => isTalentLikeItem(item))
      .filter(item => !isPlaceholderSheetItem(item, 'talent'))
      .map(item => ({ ...RowTransformers.toTalentRow(item, this.sheet.isEditable), ...resolveTalentTreeMembership(item) }))
      .map(row => ({ ...row, group: row.tree }));
    const entries = this._appendManifestRows(itemRows, this._manifestExpectedNames('talents'), {
      type: 'talent',
      source: 'Progression Record',
      group: 'Progression Record'
    });

    // Group by canonical talent tree (TalentTreeDB membership by certified identity; embedded tree name only for custom content).
    const grouped = {};
    const groupMeta = {};
    const classTreeOwners = talentTreeClassOwners(items);
    entries.forEach(entry => {
      const group = entry.group || 'Unclassified';
      grouped[group] ??= [];
      grouped[group].push(entry);
      if (!groupMeta[group]) {
        const owners = entry.treeSourceId ? (classTreeOwners.get(entry.treeSourceId) || []) : [];
        groupMeta[group] = {
          label: group,
          subtitle: entry.treeResolution === 'unresolved' ? 'Tree membership could not be verified'
            : owners.length ? `${owners.join(' / ')} Talent Tree` : 'Talent Tree',
          resolution: entry.treeResolution || 'embedded'
        };
      }
    });

    addItemEditorTrace('panel-hydration-talents', {
      actor: summarizeActorItems(this.actor),
      rawTalentLikeCount: itemRows.length,
      manifestAddedCount: Math.max(0, entries.length - itemRows.length),
      entries: entries.map((entry) => ({ id: entry.id, name: entry.name, type: entry.type, virtual: entry.virtual === true }))
    });

    const panel = {
      entries,
      grouped,
      groupMeta,
      hasEntries: entries.length > 0,
      totalCount: entries.length,
      emptyMessage: 'No talents known yet.',
      canEdit: this.sheet.isEditable
    };

    // Validate contract (strict mode throws, dev mode warns)
    this._validatePanelContext('talentPanel', panel);

    return panel;
  }

  /**
   * Build the feats panel context
   */
  buildFeatPanel() {
    const items = this._actorItems();

    const itemRows = items
      .filter(item => isFeatLikeItem(item))
      .filter(item => !isPlaceholderSheetItem(item, 'feat'))
      .map(item => {
        const row = RowTransformers.toFeatRow(item, this.sheet.isEditable);
        const choiceStatus = FeatChoiceResolver.getChoiceStatusSync(this.actor, item);
        if (choiceStatus) {
          row.choiceStatus = choiceStatus;
          row.requiresChoice = choiceStatus.required;
          row.choiceMissing = choiceStatus.missing;
          row.choiceLocked = choiceStatus.locked;
          row.choiceEditable = choiceStatus.editable && this.sheet.isEditable;
          row.choiceInvalid = choiceStatus.invalid;
          row.choiceInvalidReasons = choiceStatus.invalidReasons || [];
          row.choiceInvalidReason = row.choiceInvalidReasons.join(' ');
          row.choiceLabel = choiceStatus.selectedChoice?.label
            || choiceStatus.selectedChoice?.weapon
            || choiceStatus.selectedChoice?.group
            || choiceStatus.selectedChoice?.value
            || '';
        }
        return row;
      });

    const manifestFeatNames = [
      ...this._manifestExpectedNames('classAutoGrants'),
      ...this._manifestExpectedNames('feats')
    ];
    const entries = this._appendManifestRows(itemRows, manifestFeatNames, {
      type: 'feat',
      source: 'Progression/Class Grant',
      group: 'Progression Record'
    });

    addItemEditorTrace('panel-hydration-feats', {
      actor: summarizeActorItems(this.actor),
      rawFeatLikeCount: itemRows.length,
      manifestAddedCount: Math.max(0, entries.length - itemRows.length),
      entries: entries.map((entry) => ({ id: entry.id, name: entry.name, type: entry.type, virtual: entry.virtual === true }))
    });

    const panel = {
      entries,
      hasEntries: entries.length > 0,
      totalCount: entries.length,
      emptyMessage: 'No feats selected.',
      canEdit: this.sheet.isEditable
    };

    // Validate contract (strict mode throws, dev mode warns)
    this._validatePanelContext('featPanel', panel);

    return panel;
  }

  /**
   * Build the maneuvers panel context
   */
  buildManeuverPanel() {
    const items = this._actorItems();

    const entries = items
      .filter(item => item.type === 'maneuver')
      .map(item => RowTransformers.toManeuverRow(item, this.sheet.isEditable));

    const panel = {
      entries,
      hasEntries: entries.length > 0,
      totalCount: entries.length,
      emptyMessage: 'No maneuvers known yet.',
      canEdit: this.sheet.isEditable
    };

    // Validate contract (strict mode throws, dev mode warns)
    this._validatePanelContext('maneuverPanel', panel);

    return panel;
  }

  /**
   * Build the second wind panel context
   *
   * Contract: secondWindPanel
   * - healing: number (HP recovered per use)
   * - uses: number (current uses remaining)
   * - max: number (maximum uses per rest)
   * - hasUses: boolean (uses > 0)
   * - canEdit: boolean
   */
  buildSecondWindPanel() {
    const hpState = this.system.hp ?? {};
    const maxHp = safePanelNumber(
      this.system.derived?.hp?.max ??
      this.system.derived?.hp?.total ??
      hpState.max ??
      hpState.total,
      1
    );
    const isDroidActor = this.actor?.type === 'droid' || this.system?.isDroid === true;
    const conTotal = isDroidActor
      ? 0
      : safePanelNumber(
        this.system.derived?.attributes?.con?.total ??
        this.system.attributes?.con?.total ??
        ((safePanelNumber(this.system.attributes?.con?.base, 10))
          + safePanelNumber(this.system.attributes?.con?.racial, 0)
          + safePanelNumber(this.system.attributes?.con?.enhancement, 0)
          + safePanelNumber(this.system.attributes?.con?.temp, 0)),
        10
      );

    // Healing comes from the single authority (SecondWindRules.calculateHealingAmount), the same call ActorEngine.applySecondWind makes (F-UIS-005).
    // Use stored override only when it is positive; otherwise hydrate a real
    // playable default instead of leaving the concept sheet blank.
    const baseHealing = SecondWindRules.calculateHealingAmount(maxHp, conTotal);
    const storedHealing = safePanelNumber(this.system.secondWind?.healing, 0);
    const healing = storedHealing > 0 ? storedHealing : baseHealing;

    const rawMax = Number(this.system.secondWind?.max);
    const max = Math.max(1, Number.isFinite(rawMax) && rawMax > 0 ? rawMax : 1);
    const rawUses = Number(this.system.secondWind?.uses);
    const uses = Math.max(0, Math.min(max, Number.isFinite(rawUses) ? rawUses : max));
    const pips = Array.from({ length: max }, (_, index) => ({
      index,
      active: index < uses,
      label: `Second Wind ${index + 1} of ${max}`
    }));

    const panel = {
      baseHealing,
      healing,
      totalHealing: healing,
      uses,
      max,
      pips,
      hasUses: uses > 0,
      canEdit: this.sheet.isEditable
    };

    this._validatePanelContext('secondWindPanel', panel);

    return panel;
  }

  /**
   * Build the portrait panel context
   *
   * Contract: portraitPanel
   * - img: string (image URL)
   * - name: string (character name)
   * - canEdit: boolean
   */
  buildPortraitPanel() {
    const panel = {
      img: this.actor.img || '',
      name: this.actor.name || 'Unnamed',
      canEdit: this.sheet.isEditable
    };

    // Validate contract (strict mode throws, dev mode warns)
    this._validatePanelContext('portraitPanel', panel);

    return panel;
  }

  /**
   * Build the Dark Side Score panel context
   *
   * Contract: darkSidePanel
   * - value: number (current Dark Side Score)
   * - max: number (maximum possible)
   * - segments: [ { index, filled, current, color } ]
   * - danger: boolean
   * - canEdit: boolean
   * - readOnlyReason: string ('' when canEdit is true)
   *
   * Segment building and edit-authorization logic live in
   * dark-side-panel-context.js — a shared production helper both this
   * builder and tests use directly, not a test-only mirror.
   */
  buildDarkSidePanel() {
    const panel = buildDarkSidePanelContext(this.actor, { sheetEditable: this.sheet.isEditable });

    // Validate contract (strict mode throws, dev mode warns)
    this._validatePanelContext('darkSidePanel', panel);

    return panel;
  }

  /**
   * Build the force powers panel context
   *
   * Contract: forcePowersPanel
   * - hand: Array of available powers
   * - discard: Array of discarded powers
   * - secrets: Array of force secrets
   * - techniques: Array of force techniques
   * - hasHand: boolean
   * - hasDiscard: boolean
   * - hasSecrets: boolean
   * - hasTechniques: boolean
   * - canEdit: boolean
   *
   * NOTE: This panel is a lightweight wrapper around the existing forceSuite data.
   * The actual force item objects come directly from the actor's items collection.
   */
  buildForcePowersPanel() {
    // Extract force powers from actor items semantically.  Existing actors may own
    // Force powers with older item types but valid FORCE_POWER execution metadata.
    const forcePowers = Array.from(this.actor?.items ?? []).filter(i => isForcePowerItem(i));

    // Organize into hand/discard based on system.discarded flag. Append display-only
    // manifest rows if a progression build plan says the actor should know a power
    // but the embedded item was not materialized; finalizer/backfill should repair
    // these, but the player should never see an empty Force store when the build
    // record has the power.
    const handItems = forcePowers.filter(p => !p.system?.discarded);
    const discard = forcePowers.filter(p => p.system?.discarded);
    const hand = this._appendManifestRows(handItems, this._manifestExpectedNames('forcePowers'), {
      type: 'force-power',
      source: 'Progression Record',
      group: 'Force Powers'
    }).map((entry) => {
      if (!entry.virtual) return entry;
      return {
        ...entry,
        system: {
          ...(entry.system || {}),
          executionModel: 'FORCE_POWER',
          summary: entry.description,
          tags: ['Progression Record'],
        },
      };
    });

    // Extract actor-owned Force Regimens. They behave like Force cards: ready vs spent/discarded.
    const forceRegimens = Array.from(this.actor?.items ?? []).filter(i => String(i?.type || '') === 'force-regimen');
    const regimenHand = forceRegimens.filter(r => !(r.system?.spent || r.system?.discarded));
    const regimenDiscard = forceRegimens.filter(r => r.system?.spent || r.system?.discarded);

    // Extract secrets and techniques from derived (pre-computed by actor engine)
    const secrets = this.derived.forceSecrets?.list ?? [];
    const techniques = this.derived.forceTechniques?.list ?? [];

    const panel = {
      hand,
      discard,
      secrets,
      techniques,
      regimens: regimenHand,
      regimenDiscard,
      hasRegimens: regimenHand.length > 0,
      hasRegimenDiscard: regimenDiscard.length > 0,
      hasHand: hand.length > 0,
      hasDiscard: discard.length > 0,
      hasSecrets: secrets.length > 0,
      hasTechniques: techniques.length > 0,
      canEdit: this.sheet.isEditable
    };

    // Validate contract (strict mode throws, dev mode warns)
    this._validatePanelContext('forcePowersPanel', panel);

    return panel;
  }

  /**
   * Build the starship maneuvers panel context
   *
   * Contract: starshipManeuversPanel (standard ledger)
   * - entries: [ { id, name, summary } ]
   * - hasEntries: boolean
   * - totalCount: number
   * - emptyMessage: string
   */
  buildStarshipManeuversPanel() {
    // Extract starship maneuvers from derived data
    const maneuvers = this.derived.starshipManeuvers?.list ?? [];

    const entries = maneuvers.map(maneuver => ({
      id: maneuver.id || '',
      name: maneuver.name || '',
      summary: maneuver.summary || ''
    }));

    const panel = {
      entries,
      hasEntries: entries.length > 0,
      totalCount: entries.length,
      emptyMessage: 'No starship maneuvers known.'
    };

    // Validate contract (strict mode throws, dev mode warns)
    this._validatePanelContext('starshipManeuversPanel', panel);

    return panel;
  }

  _normalizeLanguageDisplayEntry(value) {
    if (!value) return '';
    if (typeof value === 'string') return value.trim();
    if (typeof value === 'object') {
      const candidate = value.name
        || value.label
        || value.language
        || value.value
        || value.slug
        || value.id
        || value._id
        || value.internalId;
      return String(candidate || '').trim();
    }
    return String(value || '').trim();
  }

  _collectLanguageDisplayEntries() {
    const out = [];
    const addMany = (values) => {
      if (!values) return;
      const list = Array.isArray(values) ? values : [values];
      for (const value of list) {
        const label = this._normalizeLanguageDisplayEntry(value);
        if (label) out.push(label);
      }
    };

    addMany(this.system.languages);
    addMany(this.system.languageNames);
    addMany(this.system.languageLabels);
    addMany(this.system.languageData?.knownLanguages);
    addMany(this.system.languageData?.known);
    addMany(this.system.progression?.languages);
    addMany(this.system.progression?.knownLanguages);

    // Defensive fallback for actors finalized before language grants were
    // materialized onto system.languages. The sheet can still read language
    // grants from species/background data already embedded on the actor.
    addMany(this.system.species?.languages);
    addMany(this.system.species?.primary?.languages);
    addMany(this.system.species?.selected?.languages);
    addMany(this.system.speciesVariant?.languages);

    for (const item of this._actorItems()) {
      if (item?.type === 'species') {
        addMany(item.system?.languages);
        addMany(item.system?.canonicalStats?.languages);
        addMany(item.system?.speciesRules?.languages);
      }
      if (item?.type === 'background') {
        addMany(item.system?.languages);
        addMany(item.system?.grants?.languages);
      }
    }

    const seen = new Set();
    return out.filter((label) => {
      const key = String(label || '').toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  /**
   * Build the languages panel context
   *
   * Contract: languagesPanel
   * - entries: [ languageString ]
   * - hasEntries: boolean
   */
  buildLanguagesPanel() {
    const languages = this._collectLanguageDisplayEntries();

    const panel = {
      entries: languages,
      hasEntries: languages.length > 0
    };

    return panel;
  }

  /**
   * Build the racial abilities panel context
   *
   * Contract: racialAbilitiesPanel
   * - entries: [ { name, summary, ... } ]
   * - hasEntries: boolean
   */
  buildRacialAbilitiesPanel() {
    const racialAbilities = this._collectSpeciesAbilityEntries();

    addItemEditorTrace('panel-hydration-racial-abilities', {
      actor: summarizeActorItems(this.actor),
      count: racialAbilities.length,
      entries: racialAbilities.map((entry) => ({ id: entry.id, name: entry.name, virtual: entry.virtual === true }))
    });

    const panel = {
      entries: racialAbilities,
      hasEntries: racialAbilities.length > 0
    };

    return panel;
  }

  /**
   * Build the armor summary panel context
   *
   * Contract: armorSummaryPanel
   * - equippedArmor: { name, armorType, reflexBonus, fortBonus, maxDexBonus, armorCheckPenalty, speedPenalty, weight, isPowered, upgradeSlots } | null
   * - canEdit: boolean
   */
  buildArmorSummaryPanel() {
    const equippedArmorItem = findEquippedWornArmor(this._actorItems());

    const panel = {
      equippedArmor: equippedArmorItem ? RowTransformers.toArmorSummaryRow(equippedArmorItem) : null,
      canEdit: this.sheet.isEditable
    };

    this._validatePanelContext('armorSummaryPanel', panel);
    return panel;
  }

  /**
   * Build the equipment ledger panel context
   *
   * Contract: equipmentLedgerPanel
   * - allEquipment: [ { id, name, category, quantity, weight, cost, equipped } ]
   * - totalEquipmentWeight: string (e.g., "45 kg")
   * - canEdit: boolean
   */
  buildEquipmentLedgerPanel() {
    // Per-row weight/quantity and the total all come from EncumbranceEngine (canonical unit: kg)
    const fmtKg = (n) => `${Number.isInteger(n) ? n : Number(n.toFixed(2))} kg`;

    const allEquipment = this._actorItems()
      .filter(item => ['weapon', 'armor', 'equipment'].includes(item.type))
      .map(item => {
        const itemWeight = EncumbranceEngine.itemUnitWeight(item);
        const itemQty = EncumbranceEngine.itemQuantity(item);
        const itemCost = safePanelNumber(item.system?.cost ?? item.system?.value, 0);
        return {
          id: item.id,
          name: item.name,
          category: item.type === 'weapon' ? 'Weapon' :
                    item.type === 'armor' ? 'Armor' : 'Equipment',
          quantity: itemQty,
          weight: itemWeight ? fmtKg(itemWeight) : '—',
          cost: itemCost > 0 ? itemCost.toLocaleString() : '—',
          equipped: item.system?.equipped ?? false
        };
      })
      .sort((a, b) => {
        if (a.equipped !== b.equipped) return a.equipped ? -1 : 1;
        if (a.category !== b.category) return a.category.localeCompare(b.category);
        return a.name.localeCompare(b.name);
      });

    const totalCarried = EncumbranceEngine.calculateCarriedWeight(this.actor);
    const panel = {
      allEquipment,
      totalEquipmentWeight: totalCarried > 0 ? fmtKg(totalCarried) : '',
      canEdit: this.sheet.isEditable
    };

    this._validatePanelContext('equipmentLedgerPanel', panel);
    return panel;
  }

  /**
   * Build the combat notes panel context
   *
   * Contract: combatNotesPanel
   * - combatNotes: string
   * - canEdit: boolean
   */
  buildCombatNotesPanel() {
    const panel = {
      combatNotes: this.actor.flags?.['foundryvtt-swse']?.sheetNotes?.specialCombatActions || '',
      canEdit: this.sheet.isEditable
    };

    this._validatePanelContext('combatNotesPanel', panel);
    return panel;
  }

  /**
   * Build the relationships panel context
   *
   * Contract: relationshipsPanel
   * - relationships: [ { uuid, img, name, type, notes } ]
   * - hasAvailableFollowerSlots: boolean
   * - relationshipNotes: string
   * - canEdit: boolean
   */
  buildRelationshipsPanel() {
    const seen = new Set();
    const toRelationship = (rel = {}) => {
      const live = rel.id ? game.actors?.get?.(rel.id) : null;
      const uuid = rel.uuid || live?.uuid || (rel.id ? `Actor.${rel.id}` : '');
      if (uuid && seen.has(uuid)) return null;
      if (uuid) seen.add(uuid);
      const kind = rel.kind || rel.dependentKind || live?.system?.npcProfile?.kind || rel.type || live?.type || '';
      return {
        uuid,
        id: rel.id || live?.id || '',
        img: live?.img || rel.img || '',
        name: live?.name || rel.name || '',
        type: kind || '',
        notes: rel.notes || rel.talent || live?.system?.npcProfile?.notes || ''
      };
    };

    const relationships = [
      ...(this.actor.system?.relationships ?? []),
      ...(this.actor.system?.ownedActors ?? []),
      ...(this.actor.getFlag?.('foundryvtt-swse', 'followers') ?? []),
      ...(this.actor.getFlag?.('foundryvtt-swse', 'minions') ?? [])
    ].map(toRelationship).filter(Boolean);

    const dependentSlots = this.actor.getFlag?.('foundryvtt-swse', 'followerSlots') || [];
    const hasAvailableFollowerSlots = dependentSlots.some(slot => !isFollowerSlotOccupied(slot));

    const panel = {
      relationships,
      hasAvailableFollowerSlots,
      relationshipNotes: this.actor.flags?.['foundryvtt-swse']?.character?.relationshipNotes || '',
      canEdit: this.sheet.isEditable
    };

    this._validatePanelContext('relationshipsPanel', panel);
    return panel;
  }

  /**
   * Build the combat stats panel context
   *
   * Contract: combatStatsPanel
   * - speed: { value, label }
   * - initiative: { value, label, skillKey }
   * - perception: { value, label, skillKey }
   * - baseAttack: { value, label }
   * - canEdit: boolean
   */
  buildCombatStatsPanel() {
    const speedValue = Number(
      this.derived.speed?.walk ??
      this.derived.speed?.total ??
      this.derived.identity?.speed ??
      this.system.speed?.total ??
      this.system.speed?.value ??
      this.system.speed ??
      this.system.movement?.walk ??
      this.system.movement?.speed ??
      0
    ) || 0;
    const speed = this.derived.speed?.landSpeedSpecified === false
      ? {
          // No printed land speed: show the printed alternate modes, never 0 or the default.
          value: Number(this.derived.speed.modes?.[this.derived.speed.mode]) || 0,
          mode: this.derived.speed.mode,
          label: formatSpeedLine(this.derived.speed)
        }
      : {
          value: speedValue,
          mode: 'walk',
          label: `${speedValue} sq`
        };

    // Initiative: derived.initiative.total (from DerivedCalculator)
    const initiativeTotal = Number(this.derived.initiative?.total) || 0;
    const initiative = {
      value: initiativeTotal,
      label: `+${initiativeTotal}`,
      skillKey: 'initiative'
    };

    // Perception: derived.skills.perception.total (computed skill)
    const perceptionTotal = Number(this.derived.skills?.perception?.total) || 0;
    const perception = {
      value: perceptionTotal,
      label: `+${perceptionTotal}`,
      skillKey: 'perception'
    };

    // Base Attack Bonus: derived.bab (from BABCalculator)
    const babTotal = Number(this.derived.bab) || 0;
    const baseAttack = {
      value: babTotal,
      label: `+${babTotal}`
    };

    const panel = {
      speed,
      initiative,
      perception,
      baseAttack,
      canEdit: this.sheet.isEditable
    };

    this._validatePanelContext('combatStatsPanel', panel);
    return panel;
  }

  /**
   * Build the resources panel context (Combat Metrics & Resources)
   *
   * PHASE 6: Canonical builder for all combat metrics and heroic resources
   * Consolidates mixed-source context into single display model
   *
   * Contract: resourcesPanel
   * - combatMetrics: { speed, initiative, perception, bab, grappleBonus, damageThreshold }
   * - resources: { forcePoints, destinyPoints, forcePointDie }
   */
  buildResourcesPanel() {
    const system = this.system;
    const derived = this.derived;

    // COMBAT METRICS - engine-owned sources
    const speed = Number(
      derived.speed?.walk ??
      derived.speed?.total ??
      derived.identity?.speed ??
      system.speed?.total ??
      system.speed?.value ??
      system.speed ??
      system.movement?.walk ??
      system.movement?.speed ??
      0
    ) || 0;
    const speedBase = Number(derived.speed?.base ?? system.speed?.base ?? system.speed?.value ?? system.speed ?? system.movement?.walk ?? 0) || 0;
    const speedAdjustment = Number(derived.speed?.adjustment ?? (speed - speedBase)) || 0;
    const speedAdjustmentLabel = speedAdjustment === 0 ? '' : `${speedAdjustment > 0 ? '+' : ''}${speedAdjustment}`;
    const initiativeTotal = Number(derived.skills?.initiative?.total ?? derived.initiative?.total) || 0;
    const perceptionTotal = Number(derived.skills?.perception?.total) || 0;

    // BAB: system.derived.bab (BABCalculator, via DerivedCalculator) is the
    // canonical authority -- see docs/audits/v2-math-integrity-authority-ledger.md's
    // BAB domain. system.baseAttackBonus is only a legacy/NPC-import field
    // and is no longer preferred over the computed value; it remains a
    // last-resort fallback for the brief window before derived data exists.
    const bab = Number(derived.bab ?? system.baseAttackBonus) || 0;

    // Grapple: system.derived.grappleBonus (computeGrappleBonus(), via
    // DerivedCalculator) is the sole grapple arithmetic authority -- see the
    // Grapple domain section of docs/audits/v2-math-integrity-authority-ledger.md.
    // This box previously reconstructed its own BAB + best-of-STR/DEX + size
    // + species formula (with its own, book-incorrect size table) and used
    // it whenever the canonical value happened to read as exactly 0, which
    // could silently discard a legitimately-computed 0. No UI-side rules
    // math: consume the canonical value whenever it's finite (including 0),
    // and fall back to the shared resolver -- never a private formula --
    // only for the brief window before derived data has been computed.
    const grappleCandidate = Number(derived.grappleBonus);
    const grappleBonus = Number.isFinite(grappleCandidate)
      ? grappleCandidate
      : resolveGrappleBonus(this.actor);
    const damageThreshold = Number(derived.damageThreshold) || 0;
    // Unified Misc (tooltip surface): grapple's stored parts are the core (BAB + Str/Dex + size + species, computeGrappleBonus) and the
    // static grapple modifiers (Misc). Contextual grapple modifiers apply at roll time and are not part of this total.
    const gp = derived.grappleBonusParts;
    const grappleBreakdown = gp && Number.isFinite(Number(gp.core))
      ? `Core (BAB + Str/Dex + size + species) ${Number(gp.core) >= 0 ? '+' : ''}${Number(gp.core)} · Misc ${Number(gp.staticModifiers) >= 0 ? '+' : ''}${Number(gp.staticModifiers) || 0} (feats, talents, equipment, effects)${Number(gp.total) === grappleBonus ? '' : ' · does not reconcile'}`
      : '';

    // Unified Misc (tooltip surface) for Damage Threshold and speed, from the derived parts and per-source ledgers.
    const breakdowns = derived.modifiers?.breakdown ?? {};
    const dtMisc = buildDamageThresholdMiscColumn(derived.damageThresholdParts ?? null, breakdowns['defense.damageThreshold'] ?? null, damageThreshold);
    // P5C-RATCHET-AMEND-36: a total whose size term is absent (no recorded size) is shown as INCOMPLETE, never as a finished number.
    const sizeIncompleteNote = ' \u00b7 Size Unresolved: the size term is not included';
    const damageThresholdSizeUnresolved = derived.damageThresholdParts?.sizeUnresolved === true;
    const grappleSizeUnresolved = gp?.sizeUnresolved === true;
    const damageThresholdBreakdown = (dtMisc?.summary ?? '') + (damageThresholdSizeUnresolved ? sizeIncompleteNote : '');
    const speedMisc = buildSpeedMiscColumn({ base: derived.speed?.base, total: derived.speed?.total, contributions: derived.speedContributions ?? [], restriction: derived.speed?.restriction ?? null });
    const speedBreakdown = speedMisc?.summary ?? '';

    // HEROIC RESOURCES - engine-owned sources
    const forcePointsValue = Number(system.forcePoints?.value) || 0;
    const forcePointsMax = Number(system.forcePoints?.max) || 0;
    const destinyPointsValue = Number(system.destinyPoints?.value) || 0;
    const destinyPointsMax = Number(system.destinyPoints?.max) || 0;

    // Force Point Die configuration (if system has it)
    const forcePointDie = system.forcePointDie || 'd6';

    // Credits
    const credits = Number(system.credits) || 0;

    const panel = {
      combatMetrics: {
        speed,
        walkSpeed: speed,
        speedBase,
        speedAdjustment,
        speedAdjustmentLabel,
        speedMode: 'walk',
        speedLabel: `${speed} sq`,
        initiativeTotal,
        perceptionTotal,
        bab,
        grappleBonus,
        grappleBreakdown: grappleBreakdown + (grappleSizeUnresolved ? sizeIncompleteNote : ''),
        grappleSizeUnresolved,
        damageThresholdSizeUnresolved,
        damageThresholdBreakdown,
        speedBreakdown,
        damageThreshold,
        canEdit: this.sheet.isEditable
      },
      resources: {
        forcePointsValue,
        forcePointsMax,
        destinyPointsValue,
        destinyPointsMax,
        forcePointDie,
        credits,
        canEdit: this.sheet.isEditable
      }
    };

    this._validatePanelContext('resourcesPanel', panel);
    return panel;
  }

  /**
   * Build the abilities panel context
   *
   * Contract: abilitiesPanel
   * - abilities: [ { key, label, value, modifier, modifierClass } ]
   */
  buildAbilitiesPanel() {
    // PHASE 7.5: Consume canonical attributes view-model instead of recomputing
    // buildAttributesViewModel is the single source of truth for ability data
    // All ability displays use the same prepared bundle
    const attributesViewModel = buildAttributesViewModel(this.actor);

    const abilities = Object.values(attributesViewModel).map(attr => ({
      ...attr,
      canEdit: this.sheet.isEditable
    }));

    const panel = {
      abilities,
      canEdit: this.sheet.isEditable
    };

    this._validatePanelContext('abilitiesPanel', panel);
    return panel;
  }

  /**
   * Build the skills panel context
   *
   * Contract: skillsPanel
   * - skills: [ { key, label, bonus, trained, canEdit } ]
   */
  buildSkillsPanel() {
    const rawSkills = this.derived.skills || {};
    const skillKeys = Object.keys(CANONICAL_SKILL_DEFS).filter((key) => rawSkills?.[key]);

    const skills = skillKeys.map(key => {
      const skillData = rawSkills?.[key] || {};
      const canonicalKey = canonicalizeSkillKey(key);
      const bonus = Number(skillData.total) || 0;
      const trained = this.system.skills?.[canonicalKey]?.trained === true || skillData.trained === true;

      return {
        key: canonicalKey,
        label: skillData.label || CANONICAL_SKILL_DEFS[canonicalKey]?.label || key,
        bonus,
        trained,
        canEdit: this.sheet.isEditable
      };
    });

    const panel = {
      skills,
      canEdit: this.sheet.isEditable
    };

    this._validatePanelContext('skillsPanel', panel);
    return panel;
  }
}
