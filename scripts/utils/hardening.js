// scripts/utils/hardening.js

/**
 * "Last 10%" hardening utilities:
 * - Mixed progression warnings (heroic + nonheroic)
 * - Complete statblock snapshot + rollback (system + embedded docs)
 * - AppV2 lifecycle guards (skip derived calc for ordinary statblock NPCs
 *   and, as of Phase 3 droid authority consolidation, stock-imported droids
 *   still in statblock mode)
 *
 * Snapshot is stored in flags.foundryvtt-swse.npcLevelUp.snapshot (back-compat with existing UI).
 *
 * Read-only helpers (no mutations).
 */

import { isNpcStatblockMode } from "/systems/foundryvtt-swse/scripts/actors/npc/npc-mode-adapter.js";
import { isDroidStatblockMode } from "/systems/foundryvtt-swse/scripts/actors/droid/droid-mode-adapter.js";

const SYSTEM_SCOPE_COMPAT = 'foundryvtt-swse';

const MIXED_WARN_KEY = '__swseMixedTrackWarned__';

function _warnCache() {
  globalThis[MIXED_WARN_KEY] ??= new Set();
  return globalThis[MIXED_WARN_KEY];
}

function _actorKey(actor) {
  return actor?.uuid ?? actor?.id ?? actor?.name ?? 'unknown';
}

function _isFollowerNpc(actor) {
  if (!actor || actor.type !== 'npc') return false;
  const profile = actor.system?.npcProfile ?? {};
  return actor.system?.isFollower === true
    || actor.system?.progression?.isFollower === true
    || profile.kind === 'follower'
    || profile.legalProfile === 'follower'
    || actor.flags?.['foundryvtt-swse']?.follower?.isFollower === true
    || actor.getFlag?.(SYSTEM_SCOPE_COMPAT, 'isFollower') === true;
}

export function isStatblockNpc(actor) {
  if (!actor || actor.type !== 'npc') {return false;}
  return isNpcStatblockMode(actor);
}

export function shouldSkipDerivedData(actor) {
  // Followers use the NPC document type and retain statblock-mode editing, but
  // their defenses, skills, initiative, and other totals are derived from the
  // owner's heroic level plus their live ability scores. Treating them as frozen
  // statblocks prevents ability/species edits from ever reaching DerivedCalculator.
  if (_isFollowerNpc(actor)) return false;
  if (isStatblockNpc(actor)) return true;

  // PHASE 3 — Droid Authority Consolidation: a stock-imported droid has no
  // class levels, so DerivedCalculator.computeAll() would compute BAB 0 and
  // base (10) defenses and overwrite the published totals' displayed
  // system.derived.* mirror on every render — the sheet reads system.derived
  // per the V2 contract, so the practical effect was indistinguishable from
  // losing the published statblock even though the underlying system.bab/
  // system.defenses/etc. fields were never actually touched. See
  // docs/audits/droid-authority-consolidation-phase-3.md.
  return isDroidStatblockMode(actor);
}

/**
 * Treat embedded class items as the canonical "class map".
 * @param {Actor} actor
 */
export function getLevelSplitFromItems(actor) {
  const classes = actor?.items?.filter?.((i) => i?.type === 'class') ?? [];
  const heroicLevel = classes
    .filter((c) => c?.system?.isNonheroic !== true)
    .reduce((sum, c) => sum + (Number(c?.system?.level) || 0), 0);

  const nonheroicLevel = classes
    .filter((c) => c?.system?.isNonheroic === true)
    .reduce((sum, c) => sum + (Number(c?.system?.level) || 0), 0);

  return {
    heroicLevel: Math.max(0, Math.floor(heroicLevel)),
    nonheroicLevel: Math.max(0, Math.floor(nonheroicLevel)),
    totalLevel: Math.max(0, Math.floor(heroicLevel + nonheroicLevel))
  };
}

export function warnIfMixedTracks(actor, context = 'unknown') {
  try {
    const { heroicLevel, nonheroicLevel } = getLevelSplitFromItems(actor);
    if (!(heroicLevel > 0 && nonheroicLevel > 0)) {return;}

    const cache = _warnCache();
    const key = _actorKey(actor);
    if (cache.has(key)) {return;}
    cache.add(key);

    console.warn(
      `[SWSE] Mixed progression tracks detected (${context}). ` +
        `Actor="${actor?.name ?? key}" heroic=${heroicLevel} nonheroic=${nonheroicLevel}. ` +
        `Heroic math should use heroic levels only (derived from class items).`
    );
  } catch {
    // fail-soft
  }
}

// F-INF-002: the caller-less ensureNpcStatblockSnapshot / rollbackNpcToStatblockSnapshot (direct flag writes + an ActorEngine import that closed a
// dependency cycle) were removed.
