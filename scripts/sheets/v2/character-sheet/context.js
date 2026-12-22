/**
 * Context preparation for SWSEV2CharacterSheet
 *
 * Contains helpers that support the _prepareContext method.
 * The main _prepareContext method remains on the sheet class for V2 compatibility,
 * but delegates to these helpers for specific concerns.
 */

import { warnSheetFallback } from "/systems/foundryvtt-swse/scripts/debug/contract-warning-helper.js";
import {
  getTimeClass,
  getTimeLabel,
  classifyActionType,
  getActionTypeLabel,
  categorizeSkillUse
} from "./utils.js";

// PHASE 10: normalizeDerivedState() removed
// This function was exported but never imported or called anywhere.
// Derived normalization is now handled directly in character-actor.js computeCharacterDerived()

// PHASE 10: enrichSkillUses() removed
// This function was exported but never imported or called anywhere.
// Skill enrichment is handled directly in character-sheet.js during skills panel preparation


// PHASE 10: buildXpContext() removed
// This function was exported but never imported or called anywhere.
// XP context building is handled directly in character-sheet.js _prepareContext()

/**
 * PHASE 7.5: Build canonical attributes view-model for all sheet displays
 *
 * Canonical sheet source for ability/attribute data. ALL ability displays must consume this bundle:
 * - abilities panel
 * - ability breakdown displays
 * - any status/condition showing ability scores
 *
 * @param {Actor} actor - The character actor
 * @returns {Object} Unified attributes view-model {str, dex, con, int, wis, cha}
 */
export function buildAttributesViewModel(actor) {
  const abilityKeys = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const abilityLabels = {
    'str': 'Strength',
    'dex': 'Dexterity',
    'con': 'Constitution',
    'int': 'Intelligence',
    'wis': 'Wisdom',
    'cha': 'Charisma'
  };

  const system = actor.system ?? {};
  const derived = system.derived ?? {};
  const result = {};

  for (const key of abilityKeys) {
    const storedAttribute = system.attributes?.[key] ?? {};
    const legacyAbility = system.abilities?.[key] ?? {};
    const baseAbility = Object.keys(storedAttribute).length ? storedAttribute : legacyAbility;
    const derivedAttr = derived.attributes?.[key] ?? { total: 10, mod: 0 };
    const base = Number(baseAbility.base ?? legacyAbility.base ?? 10);
    const racial = Number(baseAbility.racial ?? baseAbility.species ?? legacyAbility.racial ?? 0);
    const enhancement = Number(baseAbility.enhancement ?? baseAbility.misc ?? legacyAbility.enhancement ?? legacyAbility.misc ?? 0);
    const temp = Number(baseAbility.temp ?? legacyAbility.temp ?? 0);
    const fallbackTotal = (Number.isFinite(base) ? base : 10)
      + (Number.isFinite(racial) ? racial : 0)
      + (Number.isFinite(enhancement) ? enhancement : 0)
      + (Number.isFinite(temp) ? temp : 0);
    const value = Number.isFinite(Number(derivedAttr.total)) ? Number(derivedAttr.total) : fallbackTotal;
    const modifier = Number.isFinite(Number(derivedAttr.mod)) ? Number(derivedAttr.mod) : Math.floor((value - 10) / 2);
    const modifierClass = modifier > 0 ? 'positive' : modifier < 0 ? 'negative' : 'zero';
    const modClass = modifier > 0 ? 'mod--positive' : modifier < 0 ? 'mod--negative' : 'mod--zero';

    result[key] = {
      key,
      label: abilityLabels[key],
      value,
      total: value,
      modifier,
      mod: modifier,
      modifierClass,
      modClass,
      base: Number.isFinite(base) ? base : 10,
      racial: Number.isFinite(racial) ? racial : 0,
      enhancement: Number.isFinite(enhancement) ? enhancement : 0,
      temp: Number.isFinite(temp) ? temp : 0
    };
  }

  return result;
}

/**
 * PHASE 7.5: Build canonical identity summary view-model
 *
 * Canonical sheet source for character identity. ALL identity displays must consume this bundle:
 * - biography panel
 * - header identity strip
 * - character record summary
 *
 * @param {Actor} actor - The character actor
 * @returns {Object} Unified identity view-model {className, classDisplay, species, level, etc}
 */
export function buildIdentityViewModel(actor) {
  const system = actor.system ?? {};
  const flags = actor.flags?.['foundryvtt-swse']?.character ?? {};
  const derived = system.derived ?? {};
  const identity = derived.identity ?? {};

  return {
    name: actor.name || 'Unnamed',
    className: identity.className ?? system.class?.name ?? system.className ?? system.class ?? '—',
    classDisplay: identity.classDisplay ?? identity.className ?? system.class?.name ?? system.className ?? system.class ?? '—',
    species: identity.species ?? system.species?.name ?? system.species ?? system.race ?? '—',
    level: Number(system.level) || 1,
    size: identity.size ?? system.size ?? '—',
    gender: flags.gender ?? identity.gender ?? system.gender ?? '—',
    background: identity.background ?? system.background?.name ?? system.background ?? system.event ?? '—',
    homeworld: identity.homeworld ?? system.planetOfOrigin ?? '—',
    profession: identity.profession ?? system.profession ?? '—',
    age: flags.age ?? identity.age ?? '—',
    height: flags.height ?? identity.height ?? '—',
    weight: flags.weight ?? identity.weight ?? '—',
    destinyPoints: identity.destinyPoints ?? system.destinyPoints ?? { value: 0, max: 0 },
    forcePoints: identity.forcePoints ?? system.forcePoints ?? { value: 0, max: 0 }
  };
}

/**
 * PHASE 7.5: Build canonical HP view-model for all sheet displays
 *
 * Canonical sheet source for HP data. ALL HP displays must consume this bundle:
 * - HP bar (header)
 * - HP numeric display
 * - resource detail panel
 * - any status/condition display showing HP
 *
 * @param {Actor} actor - The character actor
 * @returns {Object} Unified HP view-model {current, max, temp, percent, label, segments}
 */
export function buildHpViewModel(actor) {
  const current = Number(actor.system.hp?.value ?? 0);
  const max = Math.max(1, Number(actor.system.hp?.max ?? 1));
  const temp = Number(actor.system.hp?.temp ?? 0);
  const percent = Math.max(0, Math.min(100, Math.round((current / max) * 100)));

  return {
    current,
    max,
    temp,
    percent,
    label: `${current}/${max}`,
    filledSegments: Math.round((current / max) * 20)
  };
}

/**
 * Build header HP segments for tactical bar
 * PHASE 7.5: Consumes canonical buildHpViewModel() — same source as all other HP displays
 *
 * @param {Actor} actor - The character actor
 * @returns {Array} Array of segment objects
 */
export function buildHeaderHpSegments(actor) {
  const hp = buildHpViewModel(actor);

  const hpColorClassForIndex = (index) => {
    if (index < 4) return "seg--red";
    if (index < 8) return "seg--orange";
    if (index < 12) return "seg--yellow";
    if (index < 16) return "seg--yellowgreen";
    return "seg--green";
  };

  const gauge = buildResourceGauge({ resource: 'hp', current: hp.current, max: hp.max, temp: hp.temp });
  return Array.from({ length: 20 }, (_, index) => ({
    filled: index < hp.filledSegments,
    colorClass: hpColorClassForIndex(index),
    color: gauge.segments[index].color,
    lit: gauge.segments[index].lit
  }));
}

/**
 * Presentation-only resource gauge (HP / Force Points). Reads the values it is given (the sheet's canonical HP and Force Point
 * numbers); it owns no resource state. HP: 20 proportional cells coloured by POSITION (critical red at the left -> healthy green at the
 * right), lit from the left, the boundary cell partially lit (`lit` 0..1) so small changes show. Force Points: one cell per point (up to
 * 20; larger pools are shown proportionally), coloured deep violet -> electric blue -> bright cyan. Temporary HP is a separate shield
 * layer, never added to the HP cells or the maximum.
 */
export function buildResourceGauge({ resource = 'hp', current = 0, max = 0, temp = 0 } = {}) {
  const cur = Math.max(0, Number(current) || 0);
  const mx = Math.max(0, Number(max) || 0);
  const isHp = resource === 'hp';
  const count = isHp ? 20 : Math.max(1, Math.min(20, Math.round(mx) || 1));
  const litCells = mx > 0 ? Math.min(count, (Math.min(cur, mx) / mx) * count) : 0;
  const colorAt = (pos) => {
    if (isHp) return `hsl(${Math.round(120 * pos)}, 85%, ${Math.round(48 + 6 * Math.sin(Math.PI * pos))}%)`;
    const hue = Math.round(275 - 90 * pos); // 275 violet -> 220 blue -> 185 cyan
    return `hsl(${hue}, 88%, ${Math.round(56 + 10 * pos)}%)`;
  };
  const segments = Array.from({ length: count }, (_, index) => {
    const lit = Math.max(0, Math.min(1, litCells - index));
    return { index, color: colorAt(count <= 1 ? 1 : index / (count - 1)), lit: Math.round(lit * 1000) / 1000, filled: lit >= 1, partial: lit > 0 && lit < 1 };
  });
  const tempValue = isHp ? Math.max(0, Number(temp) || 0) : 0;
  const ratio = mx > 0 ? Math.min(1, cur / mx) : 0;
  const state = !isHp ? (cur <= 0 ? 'empty' : cur >= mx ? 'full' : 'partial')
    : cur <= 0 ? 'zero' : ratio <= 0.25 ? 'critical' : ratio < 1 ? 'wounded' : 'full';
  return {
    resource, current: cur, max: mx, segments, segmentCount: count, ratio,
    temp: tempValue, hasTemp: tempValue > 0, tempRatio: tempValue > 0 && mx > 0 ? Math.min(1, tempValue / mx) : 0,
    tempPercent: tempValue > 0 && mx > 0 ? Math.round(Math.min(1, tempValue / mx) * 1000) / 10 : 0,
    state, label: `${cur} / ${mx}`,
    ariaLabel: isHp ? `Hit points ${cur} of ${mx}${tempValue > 0 ? `, plus ${tempValue} temporary` : ''}` : `Force Points ${cur} of ${mx}`,
  };
}

/**
 * PHASE 7.5: Build canonical defenses view-model for all sheet displays
 *
 * Canonical sheet source for defense data. ALL defense displays must consume this bundle:
 * - header defense pills
 * - defense partial/tab
 * - combat summary defense values
 * - any status/condition showing defenses
 *
 * @param {Object} derived - Derived state from actor.system.derived
 * @returns {Object} Unified defenses view-model {fort, ref, will, flatFooted}
 */
export function buildDefensesViewModel(derived) {
  const defenseDefs = [
    { key: 'fortitude', derivedKey: 'fortitude', label: 'Fortitude', abbrev: 'Fort' },
    { key: 'reflex', derivedKey: 'reflex', label: 'Reflex', abbrev: 'Ref' },
    { key: 'will', derivedKey: 'will', label: 'Will', abbrev: 'Will' },
    { key: 'flatFooted', derivedKey: 'flatFooted', label: 'Flat-Footed', abbrev: 'FF' }
  ];

  const result = {};
  for (const def of defenseDefs) {
    const defenseData = derived?.defenses?.[def.derivedKey] ?? { base: 10, total: 10, adjustment: 0 };
    result[def.key] = {
      label: def.label,
      abbrev: def.abbrev,
      total: defenseData.total ?? 10,
      adjustment: defenseData.adjustment ?? 0,
      base: defenseData.base ?? 10
    };
  }

  return result;
}

// PHASE 10: buildDspContext() removed
// This function was exported but never imported or called anywhere.
// DSP context is built directly using DSPEngine throughout the codebase

// PHASE 10: loadCombatActions() removed
// This function was exported but never imported or called anywhere.
// Combat actions are loaded and organized directly in character-sheet.js
