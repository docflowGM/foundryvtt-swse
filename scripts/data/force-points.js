// ============================================
// FILE: scripts/data/force-points.js
// Force Point Calculation - Stored Authoritative
// ============================================
//
// PHASE 10+: Force Points are stored-authoritative, not derived.
// This module implements CALCULATION and LIFECYCLE TRIGGERS only.
//
// CRITICAL DESIGN DECISIONS (DO NOT CHANGE):
// 1. Force Points are a PROGRESSION resource, not a Force ability
// 2. Max FP is calculated from total character level + prestige status
// 3. Force Points are INDEPENDENT of Force Sensitivity feat
// 4. Force Points are INDEPENDENT of current class
// 5. Once prestige base is unlocked (6), it NEVER downgrades to 5
//
// Force Point Formula (AUTHORITATIVE):
// - Base = 5 (standard heroic characters)
// - Base = 6 (characters who have unlocked any prestige class)
// - Base = 7 (Force Disciple, Jedi Master, Sith Lord only)
// - Max FP = Base + floor(Total Character Level / 2)
//
// Special Cases:
// - Shaper prestige class does NOT grant the base 6 increase
// - Force Disciple, Jedi Master, Sith Lord grant base 7 (not 6)
//
// DEAD FIELDS (removed PHASE 10):
// - system.forcePoints.classBonus — was read but never written (dead drift)
// - system.derived.forcePoints — was echoing dead classBonus logic (no longer computed)
//
// CANONICAL CONTRACT (after PHASE 10):
// - system.forcePoints.value = current FP (user-managed via spend/gain)
// - system.forcePoints.max = max FP (calculated and stored)
// - Sheet reads directly from system.forcePoints.{value,max}
//
// Recalculation triggers:
// - Progression finalization (calculateMaxForcePointsForBuildPlan) and ForcePointsService; this module itself writes nothing.
// ============================================

import { ClassesDB } from "/systems/foundryvtt-swse/scripts/data/classes-db.js";
import { ActorAbilityBridge } from "/systems/foundryvtt-swse/scripts/adapters/ActorAbilityBridge.js";
import { MetaResourceFeatResolver } from "/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js";

export function calculateMaxForcePointsForBuildPlan({ actor = null, totalLevel = null, selectedClass = null, classLevels = null } = {}) {
    const level = getBuildPlanTotalLevel(actor, totalLevel, classLevels);
    const base = getForcePointBaseForBuildPlan(actor, selectedClass, classLevels);
    const featBonus = actor ? MetaResourceFeatResolver.getForcePointMaxBonus(actor) : 0;
    return base + Math.floor(level / 2) + featBonus;
}

function getBuildPlanTotalLevel(actor, totalLevel = null, classLevels = null) {
    const explicit = Number(totalLevel);
    if (Number.isFinite(explicit) && explicit > 0) return Math.floor(explicit);

    if (Array.isArray(classLevels) && classLevels.length) {
        const sum = classLevels.reduce((acc, entry) => acc + (Number(entry?.level || 0) || 0), 0);
        if (sum > 0) return Math.floor(sum);
    }

    return Math.max(1, getTotalCharacterLevel(actor));
}

function getForcePointBaseForBuildPlan(actor = null, selectedClass = null, classLevels = null) {
    let highestBase = 5;

    if (actor?.getFlag?.('foundryvtt-swse', 'hasBase7FP') || actor?.flags?.['foundryvtt-swse']?.hasBase7FP) highestBase = Math.max(highestBase, 7);
    if (actor?.getFlag?.('foundryvtt-swse', 'hasPrestigeFPBonus') || actor?.flags?.['foundryvtt-swse']?.hasPrestigeFPBonus) highestBase = Math.max(highestBase, 6);

    const inspectClass = (entry) => {
        const classDef = resolveForcePointClassDefinition(entry);
        const forcePointBase = Number(
            classDef?.forcePointBase
            ?? entry?.forcePointBase
            ?? entry?.system?.forcePointBase
            ?? entry?.system?.force_point_base
            ?? 0
        ) || 0;
        const baseClass = classDef?.baseClass ?? entry?.baseClass ?? entry?.system?.baseClass ?? entry?.system?.base_class;
        const grantsForcePoints = classDef?.grantsForcePoints ?? entry?.grantsForcePoints ?? entry?.system?.grantsForcePoints ?? entry?.system?.grants_force_points;
        const normalizedName = normalizeForcePointClassKey(classDef?.name || entry?.name || entry?.className || entry?.class || entry);

        if (forcePointBase === 7 || ['force_disciple', 'jedi_master', 'sith_lord'].includes(normalizedName)) {
            highestBase = Math.max(highestBase, 7);
            return;
        }

        const isPrestige = baseClass === false || classDef?.prestigeClass === true || entry?.prestigeClass === true || entry?.system?.prestigeClass === true;
        const grants = grantsForcePoints !== false;
        if (isPrestige && grants && normalizedName !== 'shaper') {
            highestBase = Math.max(highestBase, 6);
        }
    };

    for (const item of actor?.items?.filter?.(i => i?.type === 'class') || []) inspectClass(item);
    for (const entry of Array.isArray(classLevels) ? classLevels : []) inspectClass(entry);
    if (selectedClass) inspectClass(selectedClass);

    return highestBase;
}

function resolveForcePointClassDefinition(entry) {
    if (!entry) return null;
    if (entry.type === 'class') return ClassesDB.fromItem?.(entry) || null;
    const id = entry?.id || entry?.classId || entry?.sourceId || entry?.system?.classId || entry?.name || entry?.className || entry?.class || entry;
    return ClassesDB.get?.(id) || ClassesDB.byName?.(id) || null;
}

function normalizeForcePointClassKey(value) {
    return String(value || '')
        .trim()
        .toLowerCase()
        .replace(/&/g, 'and')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '');
}

/**
 * Get total character level across all classes.
 *
 * @param {Object} actor - Actor document
 * @returns {number} - Total level
 */
function getTotalCharacterLevel(actor) {
    if (!actor) {return 0;}

    // Try various ways to get level (different actor types may store it differently)
    if (actor.system?.level) {
        return actor.system.level;
    }

    if (actor.system?.heroicLevel) {
        return actor.system.heroicLevel;
    }

    // Sum up levels from all class items
    // SSOT ENFORCEMENT: Get classes from registry
    const classItems = ActorAbilityBridge.getClasses(actor);
    if (classItems.length > 0) {
        return classItems.reduce((sum, classItem) => {
            const level = classItem.level || 0;
            return sum + level;
        }, 0);
    }

    // Default to level 1
    return 1;
}

// F-FRC-009: the uncalled calculateMaxForcePoints / getForcePointBase / hasPrestigeForcePointBonus (which wrote actor flags while calculating),
// updateActorForcePoints, initializeActorForcePoints, checksIfClassGrantsPrestigeBonus and debugForcePointCalculation were deleted. Stored max FP is
// written by the progression finalizer and ForcePointsService; this module keeps only the build-plan calculation.

/**
 * CRITICAL RULES (DO NOT VIOLATE):
 *
 * ❌ DO NOT:
 * - Check Force Sensitivity feat for FP calculation
 * - Read force_points from class level progression
 * - Allow FP base to downgrade from 6 to 5
 * - Store FP calculations in class items
 * - Use class-specific FP formulas
 *
 * ✅ ALWAYS:
 * - Calculate from total character level only
 * - Use prestige status (excluding Shaper) for base
 * - Recalculate on level/class change
 * - Store only in actor.system.forcePoints
 * - Keep calculation deterministic and stateless
 *
 * This ensures:
 * - Multiclass works correctly
 * - Scout levels don't break FP
 * - Prestige unlocks work once
 * - No silent failures
 * - Future-proof for homebrew
 */
