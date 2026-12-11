/**
 * Species Reroll Handler
 * Handles species-granted reroll abilities (like Duros Expert Pilot, Bothan Spy Network)
 *
 * PHASE 4: Now consumes durable species reroll state from Phase 3
 * Reads from: flags.foundryvtt-swse.speciesRerolls array
 * Structure: [{scope, target, frequency, outcome, sourceTraitName, sourceTraitId}]
 */

import { SPECIES_TRAIT_TYPES, FREQUENCIES, SKILL_DISPLAY_NAMES } from "/systems/foundryvtt-swse/scripts/species/species-trait-types.js";
import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { applySkillCheckReroll } from "/systems/foundryvtt-swse/scripts/engine/skills/skill-check-result.js";
import { registerChatInteractionBridge } from "/systems/foundryvtt-swse/scripts/ui/chat/chat-interaction-bridge.js";
import { SWSEDialogV2 } from "/systems/foundryvtt-swse/scripts/apps/dialogs/swse-dialog-v2.js";
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";

/**
 * Handler for species reroll abilities
 */
const REROLL_GRANT_CACHE_LIMIT = 300;
const ITEM_REROLL_GRANT_CACHE = new Map();
const SKILL_NAME_TO_KEY = (() => {
  const map = new Map();
  for (const [key, label] of Object.entries(SKILL_DISPLAY_NAMES ?? {})) {
    map.set(String(key).toLowerCase(), key);
    map.set(String(label).toLowerCase(), key);
    map.set(String(label).toLowerCase().replace(/[^a-z0-9]/g, ''), key);
  }
  // Common source-text aliases.
  map.set('knowledge life science', 'knowledgeLifeSciences');
  map.set('knowledge lifescience', 'knowledgeLifeSciences');
  map.set('knowledgelifescience', 'knowledgeLifeSciences');
  map.set('knowledge physical science', 'knowledgePhysicalSciences');
  map.set('knowledge physicalscience', 'knowledgePhysicalSciences');
  map.set('knowledgephysicalscience', 'knowledgePhysicalSciences');
  map.set('knowledge social science', 'knowledgeSocialSciences');
  map.set('knowledge socialscience', 'knowledgeSocialSciences');
  map.set('knowledgesocialscience', 'knowledgeSocialSciences');
  return map;
})();

function boundedSet(map, key, value, limit) {
  if (!key) return;
  if (map.has(key)) map.delete(key);
  map.set(key, value);
  while (map.size > limit) {
    const firstKey = map.keys().next().value;
    if (firstKey === undefined) break;
    map.delete(firstKey);
  }
}

function cloneRerollGrants(grants = []) {
  return grants.map(grant => ({ ...grant }));
}

export class SpeciesRerollHandler {

  /**
   * Check if an actor has reroll traits that apply to a given skill
   * PHASE 4: Reads from canonical Phase 3 actor state
   * @param {Actor} actor - The actor to check
   * @param {string} skillKey - The skill key to check rerolls for
   * @returns {Array} Array of applicable reroll traits
   */
  static getApplicableRerolls(actor, skillKey) {
    const speciesRerolls = [
      ...(actor.flags?.['foundryvtt-swse']?.speciesRerolls || []),
      ...this._getItemGrantedRerolls(actor)
    ];
    return speciesRerolls.filter(reroll => {
      if (this._isRerollGrantUsed(actor, reroll)) {
        return false;
      }
      // Check if this reroll applies to the skill or 'any' roll
      if (reroll.scope !== 'skill' && reroll.scope !== 'any') {
        return false;
      }
      // Check if target matches skill name or 'any'
      if (reroll.target !== skillKey && reroll.target !== 'any') {
        return false;
      }
      return true;
    });
  }

  /**
   * Check if an actor has any reroll available (for any roll type)
   * PHASE 4: Reads from canonical Phase 3 actor state
   * @param {Actor} actor - The actor
   * @param {string} rollType - 'skill', 'attack', or 'any'
   * @returns {Array} Array of applicable reroll traits
   */
  static getAvailableRerolls(actor, rollType = 'any') {
    const speciesRerolls = [
      ...(actor.flags?.['foundryvtt-swse']?.speciesRerolls || []),
      ...this._getItemGrantedRerolls(actor)
    ];

    return speciesRerolls.filter(reroll => {
      if (this._isRerollGrantUsed(actor, reroll)) {
        return false;
      }
      // Check scope matches
      if (reroll.scope === 'any') {return true;}
      if (reroll.scope === rollType) {return true;}
      if (rollType === 'any') {return true;}
      return false;
    });
  }

  /**
   * Offer a reroll after a skill check
   * PHASE 4: Consumes Phase 3 canonical reroll metadata
   * @param {Actor} actor - The actor who made the roll
   * @param {string} skillKey - The skill that was rolled
   * @param {Roll} originalRoll - The original roll result
   * @param {object} options - Additional options
   * @returns {Promise<Roll|null>} The new roll if rerolled, null otherwise
   */
  static async offerReroll(actor, skillKey, originalRoll, options = {}) {
    const rerollTraits = this.getApplicableRerolls(actor, skillKey);

    if (rerollTraits.length === 0) {
      return null;
    }

    // Use first applicable reroll
    const reroll = rerollTraits[0];
    const traitName = reroll.sourceTraitName || 'Species Ability';

    // Phase 3 outcome semantics: 'keep_better' or 'must_accept'. Flawless Pilot / Forest Stalker / Hunter's Instincts / Perfect Intuition /
    // Perfect Swimmer: "whenever you reroll <skill>, always keep the better result", even if another reroll ability applies. They upgrade
    // this reroll as they upgrade the ones SkillFeatResolver offers (lazy import: SkillFeatResolver is a much larger module graph).
    const { SkillFeatResolver } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');
    const outcomeUpgradedBy = SkillFeatResolver.getRerollOutcomeUpgradeSource(actor, skillKey);
    const mustAcceptWorse = reroll.outcome === 'must_accept' && !outcomeUpgradedBy;

    const content = `
      <div class="species-reroll-dialog">
        <p><strong>${traitName}</strong></p>
        <p>You may reroll this ${skillKey} check.</p>
        ${mustAcceptWorse ? '<p class="warning"><em>You must accept the new result, even if it is worse.</em></p>' : '<p><em>You keep the better result.</em></p>'}
        <p>Original roll: <strong>${originalRoll.total}</strong></p>
      </div>
    `;

    const useReroll = await SWSEDialogV2.confirm({
      title: `Reroll ${skillKey}?`,
      content: content,
      yes: () => true,
      no: () => false,
      defaultYes: false
    });

    if (!useReroll) {
      return null;
    }

    // One final result (skill-check-result.js): with the posted check message, the reroll becomes the check's authoritative
    // message and the original is marked superseded. Without a message (a caller outside rollSkill) nothing can be superseded.
    if (!options.message) {
      SWSELogger.warn('SpeciesRerollHandler | offerReroll needs the posted skill check message; reroll not applied');
      return null;
    }
    const result = await applySkillCheckReroll({
      actor,
      message: options.message,
      skillKey,
      skillLabel: options.skillLabel ?? this._getSkillDisplayName(skillKey),
      sourceName: traitName,
      outcome: mustAcceptWorse ? 'mustAccept' : ((reroll.outcome === 'keep_better' || outcomeUpgradedBy) ? 'keepBetter' : 'mustAccept'),
      rerollKey: `species:${reroll.id ?? reroll.sourceTraitId ?? traitName}`
    });
    if (!result) return null;

    // A once-per-encounter grant is spent when it is used (getApplicableRerolls already hides a spent one).
    if (this._isLimitedRerollGrant(reroll)) await this._markTraitUsed(actor, reroll.id ?? reroll.sourceTraitId);

    return result;
  }

  /**
   * Mark a once-per-encounter trait as used
   * @private
   */
  static async _markTraitUsed(actor, traitId) {
    if (!actor || !traitId) return;

    // Store used traits in actor flags. Route through ActorEngine so the reroll
    // lifecycle does not bypass the system mutation boundary.
    const usedTraits = Array.isArray(actor.getFlag?.('foundryvtt-swse', 'usedSpeciesTraits'))
      ? [...actor.getFlag('foundryvtt-swse', 'usedSpeciesTraits')]
      : [];
    if (!usedTraits.includes(traitId)) {
      usedTraits.push(traitId);
      await ActorEngine.updateActorFlags(actor, 'foundryvtt-swse', 'usedSpeciesTraits', usedTraits, {
        meta: { guardKey: 'species-reroll-used' }
      });
    }
  }

  /**
   * Reset all once-per-encounter species traits (call on encounter end)
   * @param {Actor} actor - The actor to reset traits for
   */
  static async resetEncounterTraits(actor) {
    if (!actor) return;
    await ActorEngine.unsetActorFlag(actor, 'foundryvtt-swse', 'usedSpeciesTraits', {
      meta: { guardKey: 'species-reroll-reset' }
    });
  }

  /**
   * Get display name for a skill key
   * @private
   */
  static _getSkillDisplayName(skillKey) {
    const displayNames = {
      acrobatics: 'Acrobatics',
      climb: 'Climb',
      deception: 'Deception',
      endurance: 'Endurance',
      gatherInformation: 'Gather Information',
      initiative: 'Initiative',
      jump: 'Jump',
      knowledgeBureaucracy: 'Knowledge (Bureaucracy)',
      knowledgeGalacticLore: 'Knowledge (Galactic Lore)',
      knowledgeLifeSciences: 'Knowledge (Life Sciences)',
      knowledgePhysicalSciences: 'Knowledge (Physical Sciences)',
      knowledgeSocialSciences: 'Knowledge (Social Sciences)',
      knowledgeTactics: 'Knowledge (Tactics)',
      knowledgeTechnology: 'Knowledge (Technology)',
      mechanics: 'Mechanics',
      perception: 'Perception',
      persuasion: 'Persuasion',
      pilot: 'Pilot',
      ride: 'Ride',
      stealth: 'Stealth',
      survival: 'Survival',
      swim: 'Swim',
      treatInjury: 'Treat Injury',
      useComputer: 'Use Computer',
      useTheForce: 'Use the Force'
    };

    return displayNames[skillKey] || skillKey;
  }

  /**
   * Collect reroll grants from embedded items (species special abilities, feats,
   * talents, or GM-dropped passive ability items). This closes the Phase 8
   * backlog hook that previously returned an empty array even though the
   * Special Abilities compendium already carries grantsReroll metadata.
   *
   * @private
   */
  static _getItemGrantedRerolls(actor) {
    if (!actor?.items) return [];

    const cacheKey = this._itemRerollGrantCacheKey(actor);
    const cached = cacheKey ? ITEM_REROLL_GRANT_CACHE.get(cacheKey) : null;
    if (cached) return cloneRerollGrants(cached);

    const grants = [];
    for (const item of actor.items ?? []) {
      const sources = this._collectRerollGrantSources(item);
      if (!sources.length) continue;

      sources.forEach((grant, index) => {
        grants.push(...this._normalizeRerollGrant(grant, item, index));
      });
    }

    if (cacheKey) boundedSet(ITEM_REROLL_GRANT_CACHE, cacheKey, cloneRerollGrants(grants), REROLL_GRANT_CACHE_LIMIT);
    return grants;
  }

  static clearCaches() {
    ITEM_REROLL_GRANT_CACHE.clear();
  }

  static _collectRerollGrantSources(item) {
    const scopes = [
      item?.flags?.['foundryvtt-swse'],
      item?.flags?.['foundryvtt-swse'],
      item?.system,
      item?.system?.abilityMeta,
      item?.system?.specialAbility
    ].filter(Boolean);

    const grants = [];
    for (const scope of scopes) {
      for (const key of ['grantsReroll', 'grantReroll', 'rerollGrants', 'rerolls']) {
        const value = scope?.[key];
        if (Array.isArray(value)) grants.push(...value);
        else if (value && typeof value === 'object') grants.push(value);
      }
    }
    return grants;
  }

  static _normalizeRerollGrant(grant, item, index = 0) {
    if (!grant || typeof grant !== 'object') return [];

    const rawTargets = Array.isArray(grant.target ?? grant.targets)
      ? (grant.target ?? grant.targets)
      : [grant.target ?? grant.targets ?? 'any'];

    return rawTargets.map((target, targetIndex) => {
      const normalizedTarget = this._normalizeRerollTarget(target);
      const scope = this._normalizeRerollScope(grant.scope, normalizedTarget);
      const frequency = this._normalizeRerollFrequency(grant.frequency ?? grant.uses ?? grant.limit ?? grant.limitedUse);
      const outcome = this._normalizeRerollOutcome(grant.outcome ?? grant.result ?? grant.keepResult ?? grant.acceptWorse);
      const sourceTraitId = String(grant.sourceTraitId ?? grant.id ?? `${item.id ?? item._id ?? item.name}:${index}:${targetIndex}`);
      const sourceTraitName = String(grant.sourceTraitName ?? grant.name ?? item.name ?? 'Reroll');
      const limited = frequency === FREQUENCIES.ONCE_PER_ENCOUNTER || grant.type === SPECIES_TRAIT_TYPES.ONCE_PER_ENCOUNTER;

      return {
        ...grant,
        id: sourceTraitId,
        name: sourceTraitName,
        scope,
        target: normalizedTarget,
        frequency,
        outcome,
        acceptWorse: outcome !== 'keep_better',
        type: limited ? SPECIES_TRAIT_TYPES.ONCE_PER_ENCOUNTER : (grant.type ?? SPECIES_TRAIT_TYPES.REROLL),
        sourceTraitId,
        sourceTraitName,
        sourceItemId: item.id ?? item._id ?? null,
        sourceItemName: item.name ?? null
      };
    });
  }

  static _normalizeRerollScope(scope, target) {
    const raw = String(scope ?? '').trim().toLowerCase();
    if (raw.includes('attack')) return 'attack';
    if (raw.includes('any') || target === 'any') return 'any';
    if (raw.includes('skill') || SKILL_NAME_TO_KEY.has(String(target ?? '').toLowerCase())) return 'skill';
    return 'skill';
  }

  static _normalizeRerollTarget(target) {
    if (target === null || target === undefined || target === '') return 'any';
    const raw = String(target).trim();
    const lowered = raw.toLowerCase();
    if (['any', 'all', '*'].includes(lowered)) return 'any';
    const compact = lowered.replace(/[^a-z0-9]/g, '');
    return SKILL_NAME_TO_KEY.get(lowered) ?? SKILL_NAME_TO_KEY.get(compact) ?? raw;
  }

  static _normalizeRerollFrequency(frequency) {
    const raw = String(frequency ?? FREQUENCIES.AT_WILL).trim().toLowerCase();
    if (raw.includes('encounter')) return FREQUENCIES.ONCE_PER_ENCOUNTER;
    if (raw.includes('day')) return FREQUENCIES.ONCE_PER_DAY;
    if (raw.includes('round')) return FREQUENCIES.ONCE_PER_ROUND;
    return FREQUENCIES.AT_WILL;
  }

  static _normalizeRerollOutcome(outcome) {
    if (outcome === false) return 'keep_better';
    if (outcome === true) return 'must_accept';
    const raw = String(outcome ?? 'must_accept').trim().toLowerCase().replace(/[-\s]+/g, '_');
    if (raw.includes('better') || raw.includes('keep_best') || raw.includes('keep_high')) return 'keep_better';
    return 'must_accept';
  }

  static _isLimitedRerollGrant(reroll) {
    return reroll?.type === SPECIES_TRAIT_TYPES.ONCE_PER_ENCOUNTER || reroll?.frequency === FREQUENCIES.ONCE_PER_ENCOUNTER;
  }

  static _isRerollGrantUsed(actor, reroll) {
    if (!actor || !reroll) return false;
    if (!this._isLimitedRerollGrant(reroll)) return false;

    const used = actor.getFlag?.('foundryvtt-swse', 'usedSpeciesTraits');
    return Array.isArray(used) && used.includes(reroll.id ?? reroll.sourceTraitId);
  }

  static _itemRerollGrantCacheKey(actor) {
    const itemSig = Array.from(actor.items ?? [])
      .map(item => [
        item.id ?? item._id ?? '',
        item.type ?? '',
        item.name ?? '',
        item._stats?.modifiedTime ?? item._stats?.lastModified ?? item.system?._revision ?? item.system?.version ?? ''
      ].join(':'))
      .sort()
      .join('|');
    return `${actor.id ?? actor._id ?? 'actor'}::${itemSig}`;
  }

}

/**
 * Register chat message listeners for reroll buttons
 * Call this in system init
 */
export function registerRerollListeners() {
  // Centralized in ChatInteractionBridge. Keep this function as the public
  // compatibility entry point used by init hooks/species index.
  return registerChatInteractionBridge();
}

export default SpeciesRerollHandler;
