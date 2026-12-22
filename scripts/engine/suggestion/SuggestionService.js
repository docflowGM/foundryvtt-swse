/**
 * SuggestionService
 *
 * Single entry point for all suggestion consumers (chargen, level-up, mentor, sheet).
 *
 * Responsibilities:
 * - Call SuggestionEngineCoordinator (SSOT evaluation)
 * - Add drift-safe targetRef (pack+id) when resolvable
 * - Add reasons/explanations as additive fields when available
 * - Filter reasons by progression focus (visibility gating, not scoring change)
 * - Cache results and invalidate on actor changes
 * - Optionally persist minimal SuggestionState in actor flags
 */
import { SchemaAdapters } from '/systems/foundryvtt-swse/scripts/utils/schema-adapters.js';
import { ArchetypeRegistry } from "/systems/foundryvtt-swse/scripts/engine/archetype/archetype-registry.js";
import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { withShellDocumentMutationPort } from "/systems/foundryvtt-swse/scripts/utils/ui-ports.js";
import { HouseRuleService } from "/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js";
// Lazy: the Coordinator imports this module, so a static import here would be a cycle (F-SUG cycle break).
const getSuggestionEngineCoordinator = async () => (await import("/systems/foundryvtt-swse/scripts/engine/suggestion/SuggestionEngineCoordinator.js")).SuggestionEngineCoordinator;
import { CompendiumResolver } from "/systems/foundryvtt-swse/scripts/engine/suggestion/CompendiumResolver.js";
import { createActor } from "/systems/foundryvtt-swse/scripts/core/document-api-v13.js";
import { SuggestionExplainer } from "/systems/foundryvtt-swse/scripts/engine/suggestion/SuggestionExplainer.js";
import { getAllowedReasonDomains } from "/systems/foundryvtt-swse/scripts/suggestions/suggestion-focus-map.js";
import { MentorReasonSelector } from "/systems/foundryvtt-swse/scripts/engine/mentor/mentor-reason-selector.js";
import { getReasonRelevance } from "/systems/foundryvtt-swse/scripts/suggestions/reason-relevance.js";
import { ReasonFactory } from "/systems/foundryvtt-swse/scripts/engine/suggestion/ReasonFactory.js";
import { ConfidenceScoring } from "/systems/foundryvtt-swse/scripts/engine/suggestion/ConfidenceScoring.js";
import { SnapshotBuilder } from "/systems/foundryvtt-swse/scripts/engine/suggestion/SnapshotBuilder.js";
import { SuggestionReasonEngine } from "/systems/foundryvtt-swse/scripts/engine/suggestion/SuggestionReasonEngine.js";
import { getPlannedHeroicLevel, isEpicActor } from "/systems/foundryvtt-swse/scripts/actors/derived/level-split.js";
import {
  validateDomain,
  isSupportedDomain,
  getSupportedDomainsList,
  getUnsupportedDomainsList,
} from "/systems/foundryvtt-swse/scripts/engine/suggestion/domain-registry.js";

import { FeatEngine } from "/systems/foundryvtt-swse/scripts/engine/progression/feats/feat-engine.js";
import { ForcePowerEngine } from "/systems/foundryvtt-swse/scripts/engine/progression/engine/force-power-engine.js";
import { PlayerHistoryTracker } from "/systems/foundryvtt-swse/scripts/engine/suggestion/PlayerHistoryTracker.js";
function _hashString(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) {h = ((h << 5) - h + s.charCodeAt(i)) | 0;}
  return String(h);
}

/**
 * Generate a hash key for pending data to incorporate in-progress selections
 * This ensures cache invalidation when player makes new selections during a workflow
 * @param {Object} pendingData - Pending selections (selectedFeats, selectedTalents, etc.)
 * @returns {string} Hash string representing pending state
 */
/**
 * @deprecated Use SnapshotBuilder.build() and SnapshotBuilder.hash() instead
 * Kept for reference only. No longer called by SuggestionService.
 */
function _pendingDataHash(pendingData) {
  if (!pendingData || typeof pendingData !== 'object') {return '';}

  // Extract selection arrays and normalize to names
  const parts = [];

  if (pendingData.selectedClass?.name) {
    parts.push(`class:${pendingData.selectedClass.name}`);
  }
  if (Array.isArray(pendingData.selectedFeats)) {
    const feats = pendingData.selectedFeats.map(f => f.name || f).sort().join(',');
    if (feats) {parts.push(`feats:${feats}`);}
  }
  if (Array.isArray(pendingData.selectedTalents)) {
    const talents = pendingData.selectedTalents.map(t => t.name || t).sort().join(',');
    if (talents) {parts.push(`talents:${talents}`);}
  }
  if (Array.isArray(pendingData.selectedSkills)) {
    const skills = pendingData.selectedSkills.map(s => s.key || s.name || s).sort().join(',');
    if (skills) {parts.push(`skills:${skills}`);}
  }
  if (Array.isArray(pendingData.selectedPowers)) {
    const powers = pendingData.selectedPowers.map(p => p.name || p).sort().join(',');
    if (powers) {parts.push(`powers:${powers}`);}
  }

  return parts.length > 0 ? _hashString(parts.join('|')) : '';
}

/**
 * @deprecated Use SnapshotBuilder.hashFromActor() instead
 * Kept for reference only. No longer called by SuggestionService.
 *
 * Legacy hash function that was fragile and opaque.
 * Replaced by SnapshotBuilder for clarity and maintainability.
 */
function _actorRevisionKey(actor, pendingData = null) {
  // Cheap + stable: level + abilities + item ids + item system-level-like fields.
  const lvl = actor?.system?.level ?? 0;
  const ab = ['str','dex','con','int','wis','cha'].map(k => `${k}:${SchemaAdapters.getAbilityScore(actor, k)}`).join('|');

  const items = (actor?.items ?? []).map(i => {
    const ty = i.type;
    const nm = i.name;
    const id = i.id;
    const sys = i.system ?? {};
    const l = sys.level ?? sys.rank ?? sys.tier ?? '';
    return `${ty}:${nm}:${id}:${l}`;
  }).sort().join('|');

  // Include pendingData hash to ensure cache invalidation on in-progress selections
  const pendingHash = _pendingDataHash(pendingData);

  return _hashString(`${lvl}|${ab}|${items}|${pendingHash}`);
}

function _domainToResolverDomain(domain) {
  if (domain === 'feats') {return 'feat';}
  if (domain === 'talents') {return 'talent';}
  if (domain === 'forcepowers') {return 'forcepowers';}
  if (domain === 'classes') {return 'class';}
  return domain;
}

function _domainToSuggestionType(domain) {
  if (domain === 'feats') return 'feat';
  if (domain === 'talents') return 'talent';
  if (domain === 'classes') return 'class';
  if (domain === 'backgrounds') return 'background';
  if (domain === 'species') return 'species';
  if (domain === 'forcepowers') return 'forcepower';
  if (domain === 'force-techniques') return 'forcetechnique';
  if (domain === 'force-secrets') return 'forcesecret';
  if (domain === 'starship-maneuvers') return 'maneuver';
  return null;
}


async function _ensureActorDoc(actorOrData) {
  // Foundry Actor document
  if (actorOrData?.documentName === 'Actor' || actorOrData?.constructor?.name === 'Actor') {return actorOrData;}

  // Try to create a temporary actor from data (chargen often uses raw actor data)
  try {
    if (actorOrData && typeof actorOrData === 'object') {
      return await createActor(actorOrData, { temporary: true });
    }
  } catch (err) {
    console.warn('[SuggestionService] Failed to create temporary actor for suggestions', err);
  }
  return actorOrData;
}

export class SuggestionService {
  static _cache = new Map(); // key -> {rev, suggestions, meta}
  static _inFlight = new Map(); // `${key}::${rev}` -> Promise, collapses concurrent identical work
  // Diagnostics only. Read by SWSE.debug.progressionMentorAudit(); never
  // consulted by scoring or caching decisions.
  static _stats = { cacheHits: 0, cacheMisses: 0, inFlightJoins: 0, staleResultsDiscarded: 0 };
  // Bumped by every invalidation. A computation that started under an older
  // generation still returns its result to its own caller, but may not cache it.
  static _generation = 0;
  static _cacheStats = new Map(); // key -> {accessTime}
  static MAX_CACHE_SIZE = 500; // PHASE B: Limit cache to prevent unbounded growth
  static _initialized = false;

  static initialize({ systemJSON }) {
    if (this._initialized) {return;}
    this._initialized = true;
    CompendiumResolver.initializeFromSystemJSON(systemJSON);
    SWSELogger.log('[SuggestionService] Initialized');
  }

  static invalidate(actorId) {
    // Invalidation is generation-owned, not key-owned. Deleting map entries is
    // not enough: a request that started before the invalidation is still
    // running, and when it settles it would write its pre-invalidation result
    // into the cache we just cleared. Bumping the generation makes that result
    // uncacheable without having to reach into a promise we cannot cancel.
    this._generation += 1;
    for (const key of this._cache.keys()) {
      if (key.startsWith(`${actorId}::`)) {this._cache.delete(key);}
    }
    // Drop in-flight entries too, so a new caller starts fresh work rather than
    // joining the request that was made against the old state.
    for (const key of this._inFlight.keys()) {
      if (key.startsWith(`${actorId}::`)) {this._inFlight.delete(key);}
    }
  }

  /**
   * Canonical identity of a suggestion request.
   *
   * Every field that can change the answer belongs here, and nothing else does.
   * The snapshot revision covers actor state, focus and pending selections; the
   * three fields below are supplied by the caller and are just as decisive:
   *
   * - `available` — the legal candidate pool. Two steps can ask for the same
   *   domain at the same revision while offering different candidates (a class
   *   feat list versus a bonus-feat list). Without the pool in the identity they
   *   collapse onto one entry and the second caller receives suggestions drawn
   *   from a pool it never offered.
   * - `engineOptions` — scoring inputs. Canonicalized rather than stringified so
   *   key insertion order does not fork the identity.
   * - `className` — selects the default feat pool when `available` is omitted,
   *   so two classes at one revision are two different questions.
   *
   * The leading segment stays `${actorId}::` because invalidate() matches on it.
   *
   * @param {Actor} actor
   * @param {string} context
   * @param {Object} options
   * @returns {{key: string, revision: string}}
   */
  static describeRequest(actor, context = 'sheet', options = {}) {
    const revision = actor?.id
      ? SnapshotBuilder.hashFromActor(actor, options.focus ?? null, options.pendingData ?? {})
      : `${Date.now()}`;

    const key = [
      actor?.id ?? 'temp',
      context ?? 'sheet',
      options.domain ?? 'all',
      revision,
      `archetypes:${ArchetypeRegistry.getReadiness().legacy}`, // an answer given without archetype data is not reused once it loads
      `focus:${options.focus ?? ''}`,
      `class:${options.className ?? ''}`,
      `pool:${this._candidatePoolIdentity(options.available)}`,
      `engine:${this._canonicalizeEngineOptions(options.engineOptions)}`,
    ].join('::');

    return { key, revision };
  }

  /**
   * Stable identity for a candidate pool.
   *
   * Only identities are read, never whole documents: an item document graph is
   * deep and can be cyclic, and pool membership is the only thing that changes
   * the answer. Ordering does not, so identities are sorted.
   * @private
   */
  static _candidatePoolIdentity(available) {
    if (available === undefined || available === null) return 'default';

    if (Array.isArray(available)) {
      const ids = available
        .map(entry => {
          if (!entry) return '';
          if (typeof entry === 'object') {
            return String(entry.id ?? entry._id ?? entry.key ?? entry.name ?? '');
          }
          return String(entry);
        })
        .filter(Boolean)
        .sort();
      return `${ids.length}:${_hashString(ids.join('|'))}`;
    }

    if (typeof available === 'object') {
      // Grouped pools (droid systems) are a map of category -> candidate array.
      const parts = Object.keys(available).sort().map((groupKey) => {
        const value = available[groupKey];
        return Array.isArray(value)
          ? `${groupKey}=${this._candidatePoolIdentity(value)}`
          : `${groupKey}=${typeof value}`;
      });
      return `group:${_hashString(parts.join('|'))}`;
    }

    return `raw:${_hashString(String(available))}`;
  }

  /**
   * Canonical, order-independent encoding of engine options.
   *
   * Depth-bounded and structure-only for anything that is not a plain value, so
   * a live document or a callback handed through engineOptions cannot make the
   * identity unstable or throw.
   * @private
   */
  static _canonicalizeEngineOptions(engineOptions, depth = 0) {
    if (engineOptions === undefined || engineOptions === null) return 'none';
    if (depth > 4) return '[deep]';

    const encode = (value) => {
      if (value === null) return 'null';
      if (value === undefined) return 'undefined';
      const type = typeof value;
      if (type === 'string') return `s:${value}`;
      if (type === 'number' || type === 'bigint') return `n:${value}`;
      if (type === 'boolean') return `b:${value}`;
      if (type === 'function') return 'fn';
      if (Array.isArray(value)) {
        return `[${value.map(v => this._canonicalizeEngineOptions(v, depth + 1)).join(',')}]`;
      }
      if (type === 'object') {
        const proto = Object.getPrototypeOf(value);
        if (proto !== Object.prototype && proto !== null) return `obj:${value.constructor?.name ?? 'unknown'}`;
        return `{${Object.keys(value).sort()
          .map(k => `${k}=${this._canonicalizeEngineOptions(value[k], depth + 1)}`)
          .join(',')}}`;
      }
      return `?:${String(value)}`;
    };

    return depth === 0 ? _hashString(encode(engineOptions)) : encode(engineOptions);
  }

  /**
   * Public entry point. Collapses concurrent identical requests.
   *
   * The completed-result cache is keyed by request identity, so two callers
   * asking the same uncached question at nearly the same moment both used to
   * run the full evaluation before either populated it. Progression does exactly
   * that: a step hydrates suggestions while the mentor asks for advice on the
   * same state. This shares one promise instead.
   *
   * Scoring is untouched — this only decides who runs the calculation.
   */
  static async getSuggestions(actorOrData, context = 'sheet', options = {}) {
    const actor = await _ensureActorDoc(actorOrData);
    await ArchetypeRegistry.ensureReady();

    // Reuse the exact identity the calculation itself uses, so an in-flight
    // request and its cached result can never disagree about what they are.
    let requestKey = null;
    try {
      requestKey = actor?.id ? this.describeRequest(actor, context, options).key : null;
    } catch (_err) {
      requestKey = null;
    }

    if (!requestKey) return this._computeSuggestions(actor, context, options);

    const existing = this._inFlight.get(requestKey);
    if (existing) {
      this._stats.inFlightJoins += 1;
      return existing;
    }

    // Cleanup must not outlive ownership. An invalidation between start and
    // settle can drop this entry and a newer request can take the same key;
    // an unconditional delete here would then evict work that is still running.
    const promise = this._computeSuggestions(actor, context, options)
      .finally(() => {
        if (this._inFlight.get(requestKey) === promise) {
          this._inFlight.delete(requestKey);
        }
      });

    this._inFlight.set(requestKey, promise);
    return promise;
  }

  static async _computeSuggestions(actorOrData, context = 'sheet', options = {}) {
    const actor = await _ensureActorDoc(actorOrData);
    const pendingData = options.pendingData ?? {};
    const focus = options.focus ?? null;

    // DOMAIN VALIDATION (Phase 1)
    // Distinguish between supported/unsupported domains and log clearly
    if (options.domain) {
      const domainCheck = validateDomain(options.domain);
      if (!domainCheck.isSupported && options.domain !== 'all') {
        // Log unsupported domains clearly (not as a normal empty-suggestions case)
        SWSELogger.warn(
          `[SuggestionService] Unsupported domain requested`,
          {
            requested: domainCheck.requested,
            canonical: domainCheck.canonical,
            actor: actor?.name ?? 'unknown',
            context,
            supportedDomains: getSupportedDomainsList(),
            allUnsupportedDomains: getUnsupportedDomainsList(),
          }
        );
        // Return empty array for unsupported domain (graceful degradation)
        // but distinguish this from "supported domain with no results" in logs
        return [];
      }
    }

    const plannedHeroicLevel = getPlannedHeroicLevel(actor, pendingData);
    const epicAdvisory = isEpicActor(actor, plannedHeroicLevel);
    options.epicAdvisory = epicAdvisory;

    // The generation in force when this computation started. Anything that
    // invalidates the actor while the evaluation is running makes the result
    // uncacheable — the caller still receives it, the cache does not keep it.
    const generation = this._generation;

    // One identity function for the in-flight map and the completed cache, so
    // the two can never disagree about what a request is. Includes the snapshot
    // revision plus the caller-supplied pool, engine options and class.
    const { key, revision } = this.describeRequest(actor, context, options);

    // PHASE B: Track cache access for LRU eviction
    const cached = this._cache.get(key);
    if (cached?.rev === revision) {
      // Update access time for LRU tracking
      this._cacheStats.set(key, { accessTime: Date.now() });
      this._stats.cacheHits += 1;
      return cached.suggestions;
    }
    this._stats.cacheMisses += 1;

    let trace = false;
    try {
      trace = HouseRuleService.get('enableSuggestionTrace') ?? false;
    } catch (err) {
      // Setting not registered yet; default to false
      trace = false;
    }

    let suggestions = [];
    const debug = null;

    if (options.domain === 'feats') {
      const availableFeats = options.available ?? FeatEngine.getAvailableFeats(actor, options.className ?? null);
      suggestions = await (await getSuggestionEngineCoordinator()).suggestFeats(availableFeats, actor, options.pendingData ?? {}, { ...(options.engineOptions || {}), debug: trace });
    } else if (options.domain === 'talents') {
      suggestions = await (await getSuggestionEngineCoordinator()).suggestTalents(options.available ?? [], actor, options.pendingData ?? {}, { ...(options.engineOptions || {}), debug: trace });
    } else if (options.domain === 'classes') {
      suggestions = await (await getSuggestionEngineCoordinator()).suggestClasses(options.available ?? [], actor, options.pendingData ?? {}, { ...(options.engineOptions || {}), debug: trace });
    } else if (options.domain === 'forcepowers') {
      const available = options.available ?? await ForcePowerEngine.collectAvailablePowers();
      suggestions = await (await getSuggestionEngineCoordinator()).suggestForceOptions(available, actor, options.pendingData ?? {}, { ...(options.engineOptions || {}), debug: trace });
    } else if (options.domain === 'backgrounds') {
      suggestions = await (await getSuggestionEngineCoordinator()).suggestBackgrounds(options.available ?? [], actor, options.pendingData ?? {}, { ...(options.engineOptions || {}), debug: trace });
    } else if (options.domain === 'species') {
      suggestions = await (await getSuggestionEngineCoordinator()).suggestSpecies(options.available ?? [], actor, options.pendingData ?? {}, { ...(options.engineOptions || {}), debug: trace });
    } else if (options.domain === 'languages') {
      suggestions = await (await getSuggestionEngineCoordinator()).suggestLanguages(options.available ?? [], actor, options.pendingData ?? {}, { ...(options.engineOptions || {}), debug: trace });
    } else if (options.domain === 'force-secrets') {
      suggestions = await (await getSuggestionEngineCoordinator()).suggestForceSecrets(options.available ?? [], actor, options.pendingData ?? {}, { ...(options.engineOptions || {}), debug: trace });
    } else if (options.domain === 'force-techniques') {
      suggestions = await (await getSuggestionEngineCoordinator()).suggestForceTechniques(options.available ?? [], actor, options.pendingData ?? {}, { ...(options.engineOptions || {}), debug: trace });
    } else if (options.domain === 'skills_l1') {
      suggestions = await (await getSuggestionEngineCoordinator()).suggestLevel1Skills(options.available ?? [], actor, options.pendingData ?? {});
    } else if (options.domain === 'attributes') {
      suggestions = await (await getSuggestionEngineCoordinator()).suggestAttributeIncreases(actor, options.pendingData ?? {}, { ...(options.engineOptions || {}), debug: trace });
    } else if (options.domain === 'droid-systems') {
      // PHASE D: Droid systems recommendations
      suggestions = await (await getSuggestionEngineCoordinator()).suggestDroidSystems(options.available ?? {}, actor, options.pendingData ?? {}, { ...(options.engineOptions || {}), debug: trace });
    } else {
      // Aggregated default for sheet/mentor: feats + force powers (safe and helpful)
      const featSugs = await this.getSuggestions(actor, context, { ...options, domain: 'feats' });
      const forceSugs = await this.getSuggestions(actor, context, { ...options, domain: 'forcepowers' });
      suggestions = [...(featSugs ?? []), ...(forceSugs ?? [])];
    }

    if (trace && (!suggestions || suggestions.length === 0)) {
      SWSELogger.log(`[SuggestionService] No suggestions produced`, {
        actor: actor?.name,
        context,
        domain: options.domain,
        level: actor?.system?.level,
        items: actor?.items?.size ?? actor?.items?.length
      });
    }

    // Normalize + enrich
    const enriched = await this._enrichSuggestions(actor, suggestions, { ...options, trace });

    // Filter reasons by focus (visibility gating only, not scoring change)
    // If focus is provided, only show reason domains relevant to that focus
    // (focus was already extracted at the beginning of this method for snapshot hashing)
    const focusFiltered = this.sortBySuggestion(this._filterReasonsByFocus(enriched, focus, { trace }));

    // Optional persist
    if (options.persist === true) {
      await this._persistSuggestionState(actor, context, focusFiltered);
    }

    await this._recordSuggestionsShown(actor, context, focusFiltered, options);

    this.validateSuggestionDTO(focusFiltered, { context, domain: options.domain });

    // The actor changed underneath this evaluation. The caller asked for advice
    // about the state it saw and still gets it, but storing it would hand that
    // superseded answer to every later caller.
    if (generation !== this._generation) {
      this._stats.staleResultsDiscarded += 1;
      return focusFiltered;
    }

    // The identity now carries the snapshot revision, so a new revision writes a
    // new key rather than overwriting the old one. Retire the superseded entries
    // for this actor/context/domain instead of leaving them for the LRU.
    const revisionPrefix = `${actor?.id ?? 'temp'}::${context}::${options.domain ?? 'all'}::`;
    for (const existingKey of this._cache.keys()) {
      if (existingKey !== key
        && existingKey.startsWith(revisionPrefix)
        && !existingKey.startsWith(`${revisionPrefix}${revision}::`)) {
        this._cache.delete(existingKey);
        this._cacheStats.delete(existingKey);
      }
    }

    // PHASE B: LRU eviction when cache exceeds MAX_CACHE_SIZE
    if (this._cache.size >= this.MAX_CACHE_SIZE) {
      // Find least recently used entry
      let lruKey = null;
      let lruTime = Infinity;

      for (const [k, stat] of this._cacheStats.entries()) {
        if (stat.accessTime < lruTime) {
          lruTime = stat.accessTime;
          lruKey = k;
        }
      }

      // Remove LRU entry
      if (lruKey) {
        this._cache.delete(lruKey);
        this._cacheStats.delete(lruKey);
      }
    }

    // Add new entry and track access time
    this._cache.set(key, { rev: revision, suggestions: focusFiltered, meta: { debug } });
    this._cacheStats.set(key, { accessTime: Date.now() });
    return focusFiltered;
  }

  /**
   * Single-winner UI boundary for mentor build advice.
   *
   * The engine still ranks internally, but only the winner crosses into the UI:
   * the mentor must never see a stream of candidates or a "best so far" result,
   * because each one it saw used to become a spoken line.
   *
   * @param {Object} context - Immutable mentor context snapshot (see
   *   MentorRecommendationController.buildContext). Never a live shell.
   * @param {Object} [options]
   * @param {Actor} [options.actor] - Actor document to score against.
   * @param {string} [options.domain] - Suggestion domain for the current step.
   * @param {Object} [options.pendingData] - Draft selections.
   * @param {AbortSignal} [options.signal] - Cancels an in-flight request.
   * @returns {Promise<Object|null>} One normalized recommendation, or null.
   */
  static async getBestRecommendation(context = {}, options = {}) {
    const { signal = null, actor = null, domain = null, pendingData = null } = options;
    if (signal?.aborted) return null;

    const resolvedDomain = domain ?? context.domain ?? null;
    if (!resolvedDomain) return null;

    const suggestions = await this.getSuggestions(actor, context.mode || 'chargen', {
      domain: resolvedDomain,
      pendingData: pendingData ?? context.pendingData ?? {},
      stepId: context.stepId ?? null,
      step: context.stepId ?? null,
      limit: 12,
    });

    // The caller's revision guard is the real staleness check; this only avoids
    // pointless normalization work after an abort.
    if (signal?.aborted) return null;

    const ranked = this.sortBySuggestion(Array.isArray(suggestions) ? suggestions : []);
    const winner = ranked.find(entry => entry && (entry.id || entry.name)) ?? null;
    if (!winner) return null;

    return this.normalizeRecommendation(winner, { context, domain: resolvedDomain });
  }

  /**
   * Reduce a scored suggestion to the flat DTO the mentor UI consumes.
   * @param {Object} suggestion
   * @param {Object} [meta]
   * @returns {Object|null}
   */
  static normalizeRecommendation(suggestion, { context = {}, domain = null } = {}) {
    if (!suggestion) return null;

    const block = suggestion.suggestion || {};
    const targetId = suggestion.id ?? suggestion._id ?? suggestion.key ?? null;
    const name = suggestion.name ?? suggestion.label ?? 'this option';
    const confidence = Number(block.confidence ?? suggestion.confidence ?? 0) || 0;
    const tier = Number(block.tier ?? suggestion.tier ?? 0) || 0;
    const reason = block.reason
      ?? suggestion.reasonSummary
      ?? suggestion.reasonText
      ?? null;

    return Object.freeze({
      id: `${domain ?? 'any'}:${targetId ?? name}`,
      targetId,
      targetType: domain,
      title: `Recommended: ${name}`,
      dialogue: reason ? `${name} — ${reason}` : `${name} fits the path taking shape.`,
      mood: tier >= 4 || confidence >= 0.7 ? 'encouraging' : 'neutral',
      confidenceBand: confidence >= 0.7 ? 'high' : confidence >= 0.4 ? 'medium' : 'low',
      reasonCode: suggestion.reasonCode ?? suggestion.reason?.code ?? block.reasonCode ?? 'RECOMMENDED_CHOICE',
      stepId: context.stepId ?? null,
    });
  }

  static async getSuggestionDiff(actor, context = 'levelup', suggestions = null) {
    const state = await actor.getFlag('foundryvtt-swse', 'suggestionState') || {};
    const prev = state?.lastShown?.[context]?.ids ?? [];
    const next = (suggestions ?? await this.getSuggestions(actor, context, { persist: false }))
      .map(s => s?.targetRef?.id || s?.id || s?.name)
      .filter(Boolean);

    const prevSet = new Set(prev);
    const nextSet = new Set(next);

    const added = next.filter(id => !prevSet.has(id));
    const removed = prev.filter(id => !nextSet.has(id));

    return { added, removed };
  }


  static async _setSuggestionState(actor, state, reason = 'suggestion-state') {
    if (!actor?.setFlag) return;

    let snapshot = state;
    try {
      snapshot = foundry?.utils?.deepClone ? foundry.utils.deepClone(state) : JSON.parse(JSON.stringify(state));
    } catch (_err) {
      snapshot = state;
    }

    const write = () => withShellDocumentMutationPort(null, () => actor.setFlag('foundryvtt-swse', 'suggestionState', snapshot), {
      reason,
      surfaceId: 'progression'
    });

    if (typeof globalThis.setTimeout === 'function') {
      globalThis.setTimeout(() => {
        Promise.resolve(write()).catch(err => {
          SWSELogger.log('[SuggestionService] deferred suggestion state write skipped (non-fatal):', err?.message ?? err);
        });
      }, 0);
      return;
    }

    return write();
  }

  static async _recordSuggestionsShown(actor, context, suggestions, options = {}) {
    if (!actor || !Array.isArray(suggestions) || !suggestions.length) return;
    // Only record decision-step/showcase contexts, not every passive sheet refresh.
    // Explicit recordShown:false must win even for levelup/chargen contexts;
    // passive recommendation builders can run many times during render and should
    // not mutate actor flags or trigger sheet re-renders.
    if (options.recordShown === false) return;
    const shouldRecord = options.recordShown === true || ['decision-step', 'levelup', 'chargen', 'mentor'].includes(String(context || ''));
    if (!shouldRecord) return;
    try {
      await PlayerHistoryTracker.initializeStorage(actor);
      const top = suggestions
        .filter(s => (s?.suggestion?.tier ?? s?.tier ?? 0) > 0)
        .slice(0, Number(options.recordShownLimit || 8));
      for (const suggestion of top) {
        await PlayerHistoryTracker.recordSuggestionShown(
          actor,
          {
            itemId: suggestion?.targetRef?.id || suggestion?.id || suggestion?._id || suggestion?.name,
            itemName: suggestion?.name || suggestion?.label || suggestion?.targetRef?.name,
            category: suggestion?.type || suggestion?.domain || options.domain || 'suggestion',
            theme: suggestion?.suggestion?.primaryTheme
              || suggestion?.context?.allTags?.[0]
              || suggestion?.system?.tags?.[0]
              || suggestion?.tags?.[0]
              || suggestion?.suggestion?.scoring?.dominantHorizon
              || suggestion?.suggestion?.reasonCode
              || null,
          },
          {
            confidence: suggestion?.confidence ?? suggestion?.suggestion?.confidence ?? 0.5,
            level: suggestion?.suggestion?.confidence >= 0.8 ? 'high' : suggestion?.suggestion?.confidence >= 0.5 ? 'medium' : 'low',
          },
          {
            context,
            reasonCode: suggestion?.suggestion?.reasonCode || suggestion?.reasonCode || null,
            tier: suggestion?.suggestion?.tier ?? suggestion?.tier ?? 0,
            domain: options.domain || null,
          },
          { persist: false }
        );
      }
      // F-MEN-006: one flag write for the whole batch instead of one per suggestion.
      if (top.length) await PlayerHistoryTracker.persistHistory(actor);
    } catch (err) {
      SWSELogger.log('[SuggestionService] recordSuggestionShown skipped (non-fatal):', err?.message ?? err);
    }
  }

  static async _persistSuggestionState(actor, context, suggestions) {
    // Non-fatal: suggestion state persistence is optional (used for diff display only).
    // Direct actor.setFlag() is not routed through ActorEngine — skip silently.
    try {
      const ids = suggestions.map(s => s?.targetRef?.id || s?.id || s?.name).filter(Boolean);

      const state = (await actor.getFlag('foundryvtt-swse', 'suggestionState')) || {};
      state.lastShown = state.lastShown || {};
      state.lastShown[context] = {
        ids,
        at: Date.now()
      };
      // Store suggestion presentation state for UI consistency.
      await this._setSuggestionState(actor, state, 'suggestion-state-last-shown');
    } catch (err) {
      // Swallow mutation violations and other non-critical errors silently
      SWSELogger.log('[SuggestionService] _persistSuggestionState skipped (non-fatal):', err?.message ?? err);
    }
  }

  /**
   * Store the last mentor advice for a specific step to ensure consistency
   * When player re-opens a step, they hear the same advice unless inputs changed
   * @param {Actor} actor - The character actor
   * @param {string} step - The decision step (feats, talents, class, etc.)
   * @param {Object} advice - The advice object to store
   * @param {string} advice.suggestionId - ID or name of the suggested item
   * @param {string} advice.reasonCode - Machine-readable reason code
   * @param {string} advice.reason - Human-readable reason
   * @param {number} advice.tier - Suggestion tier
   * @param {string} inputsHash - Hash of inputs that produced this advice
   */
  static async storeMentorAdvice(actor, step, advice, inputsHash) {
    if (!actor?.id) {return;}

    const state = (await actor.getFlag('foundryvtt-swse', 'suggestionState')) || {};
    state.lastMentorAdvice = state.lastMentorAdvice || {};
    state.lastMentorAdvice[step] = {
      suggestionId: advice.suggestionId || advice.name,
      reasonCode: advice.reasonCode,
      reason: advice.reason,
      tier: advice.tier,
      confidence: advice.confidence,
      inputsHash,
      at: Date.now()
    };
    // Store last mentor advice for consistency (prevents duplicate advice on re-open).
    await this._setSuggestionState(actor, state, 'suggestion-state-mentor-advice');
  }

  /**
   * Get the last mentor advice for a step if inputs haven't changed
   * Returns null if inputs changed or no previous advice exists
   * @param {Actor} actor - The character actor
   * @param {string} step - The decision step
   * @param {string} currentInputsHash - Hash of current inputs
   * @returns {Object|null} Previous advice if still valid, null otherwise
   */
  static async getLastMentorAdvice(actor, step, currentInputsHash) {
    if (!actor?.id) {return null;}

    const state = await actor.getFlag('foundryvtt-swse', 'suggestionState');
    const lastAdvice = state?.lastMentorAdvice?.[step];

    if (!lastAdvice) {return null;}

    // Only return if inputs haven't changed
    if (lastAdvice.inputsHash === currentInputsHash) {
      return lastAdvice;
    }

    return null;
  }

  /**
   * Clear stored mentor advice for a step (call when inputs change significantly)
   * @param {Actor} actor - The character actor
   * @param {string} step - The decision step to clear, or null to clear all
   */
  static async clearMentorAdvice(actor, step = null) {
    if (!actor?.id) {return;}

    const state = (await actor.getFlag('foundryvtt-swse', 'suggestionState')) || {};

    if (step) {
      if (state.lastMentorAdvice?.[step]) {
        delete state.lastMentorAdvice[step];
        // Clear mentor advice for specific step (UI consistency).
        await this._setSuggestionState(actor, state, 'suggestion-state-clear-mentor-step');
      }
    } else {
      state.lastMentorAdvice = {};
      // Clear all mentor advice (UI state reset).
      await this._setSuggestionState(actor, state, 'suggestion-state-clear-mentor-all');
    }
  }


  static sortBySuggestion(items) {
    if (!Array.isArray(items)) {return items;}

    return items.slice().sort((a, b) => {
      const tierA = a?.suggestion?.tier ?? a?.tier ?? 0;
      const tierB = b?.suggestion?.tier ?? b?.tier ?? 0;
      if (tierB !== tierA) {
        return tierB - tierA;
      }

      const scoreA = this._extractSuggestionScalar(a);
      const scoreB = this._extractSuggestionScalar(b);
      if (Math.abs(scoreB - scoreA) > 0.0001) {
        return scoreB - scoreA;
      }

      const confidenceA = a?.suggestion?.confidence ?? a?.confidence ?? 0;
      const confidenceB = b?.suggestion?.confidence ?? b?.confidence ?? 0;
      if (confidenceB !== confidenceA) {
        return confidenceB - confidenceA;
      }

      const nameA = String(a?.name ?? '');
      const nameB = String(b?.name ?? '');
      return nameA.localeCompare(nameB);
    });
  }

  static _extractSuggestionScalar(item) {
    const candidates = [
      item?.suggestion?.scoring?.final,
      item?.suggestion?.finalScore,
      item?.suggestion?.scoring?.finalScore,
      item?.scoring?.final,
      item?.scoring?.finalScore,
      item?.suggestion?.score,
      item?.score,
      0,
    ];

    for (const value of candidates) {
      if (Number.isFinite(value)) {
        return Number(value);
      }
    }
    return 0;
  }

  /**
   * Analyze suggestions and return a summary with fallback messaging
   * Use this when displaying mentor advice to provide meaningful feedback even when no strong suggestions exist
   * @param {Array} suggestions - Array of suggestion objects
   * @param {Object} options - Analysis options
   * @param {number} options.strongThreshold - Tier threshold for "strong" suggestions (default: 4)
   * @returns {Object} Analysis result with hasSuggestions, reason code, and mentor message
   */
  static analyzeSuggestionStrength(suggestions, options = {}) {
    const threshold = options.strongThreshold ?? 4;
    const items = suggestions || [];

    const strongSuggestions = items.filter(s => {
      const tier = s?.suggestion?.tier ?? s?.tier ?? 0;
      return tier >= threshold;
    });

    const moderateSuggestions = items.filter(s => {
      const tier = s?.suggestion?.tier ?? s?.tier ?? 0;
      return tier >= 2 && tier < threshold;
    });

    const totalSuggestions = items.filter(s => {
      const tier = s?.suggestion?.tier ?? s?.tier ?? 0;
      return tier > 0;
    });

    // Determine the appropriate fallback reason and message
    if (strongSuggestions.length > 0) {
      const topSuggestion = strongSuggestions[0];
      const confidence = topSuggestion?.suggestion?.confidence ?? topSuggestion?.confidence ?? 0.75;
      return {
        hasSuggestions: true,
        hasStrongSuggestions: true,
        reasonCode: 'STRONG_FIT',
        confidence,
        count: strongSuggestions.length,
        suggestions: strongSuggestions,
        mentorMessage: confidence >= 0.85
          ? 'I have a strong recommendation for you.'
          : 'I have a suggestion that fits your path well.'
      };
    }

    if (moderateSuggestions.length > 0) {
      return {
        hasSuggestions: true,
        hasStrongSuggestions: false,
        reasonCode: 'MODERATE_FIT',
        confidence: 0.5,
        count: moderateSuggestions.length,
        suggestions: moderateSuggestions,
        mentorMessage: 'Several options could work for your build. Consider what feels right.'
      };
    }

    if (totalSuggestions.length > 0) {
      return {
        hasSuggestions: true,
        hasStrongSuggestions: false,
        reasonCode: 'WEAK_FIT',
        confidence: 0.3,
        count: totalSuggestions.length,
        suggestions: totalSuggestions,
        mentorMessage: 'All options are viable at this stage. Choose what resonates with your vision.'
      };
    }

    // No suggestions at all
    return {
      hasSuggestions: false,
      hasStrongSuggestions: false,
      reasonCode: 'NO_STRONG_FIT',
      confidence: 0,
      count: 0,
      suggestions: [],
      mentorMessage: 'At this point, any path is open to you. Trust your instincts and choose what feels right.'
    };
  }

  static countByTier(items) {
    const counts = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
    for (const it of items ?? []) {
      const tier = it?.suggestion?.tier ?? it?.tier ?? 0;
      counts[tier] = (counts[tier] || 0) + 1;
    }
    return counts;
  }

  static validateSuggestionDTO(suggestions, { context = null, domain = null } = {}) {
    let trace = false;
    try {
      trace = HouseRuleService.get('enableSuggestionTrace') ?? false;
    } catch (err) {
      // Setting not registered yet; default to false
      trace = false;
    }
    if (!trace) {return;}

    const bad = [];
    for (const s of suggestions ?? []) {
      const name = s?.name || s?.label || s?.targetRef?.name || '';
      const hasTarget = !!(s?.targetRef?.pack && s?.targetRef?.id);
      if (!hasTarget) {
        bad.push({
          name,
          type: s?.type || s?.domain || null,
          reason: s?.unresolvedTargetRefReason || 'missing_targetRef'
        });
      }
      if (!s?.explanation?.short) {
        bad.push({
          name,
          type: s?.type || s?.domain || null,
          reason: 'missing_explanation_short'
        });
      }
    }

    if (bad.length) {
      console.warn('[SuggestionService] Suggestion DTO issues', { context, domain, bad: bad.slice(0, 20) });
    }
  }

  static async _enrichSuggestions(actor, suggestions, options = {}) {
    if (!Array.isArray(suggestions)) {return [];}

    const out = [];
    for (const s of suggestions) {
      const domain = s?.type || s?.domain || (s?.item?.type) || null;
      const domainKey = domain === 'feat' ? 'feats' : domain === 'talent' ? 'talents' : domain === 'class' ? 'classes' : domain === 'power' ? 'forcepowers' : null;

      // Preserve existing structure
      const suggestion = { ...s };
      const requestedType = _domainToSuggestionType(options.domain);
      if (requestedType && !suggestion.type) suggestion.type = requestedType;
      if (options.domain && !suggestion.domain) suggestion.domain = requestedType || options.domain;
      if (suggestion.suggestion && requestedType && !suggestion.suggestion.domain) suggestion.suggestion.domain = requestedType;

      // Drift-safe targetRef
      if (!suggestion.targetRef) {
        const name = suggestion.name || suggestion?.item?.name || suggestion?.label;
        const resolverDomain = _domainToResolverDomain(domainKey);
        if (resolverDomain && name) {
          const ref = await CompendiumResolver.resolveByName({ domain: resolverDomain, name });
          if (ref) {suggestion.targetRef = ref;}
        }
      }

      // Ensure additive reason list exists
      if (!Array.isArray(suggestion.reasons)) {
        // Try to generate structured reasons
        try {
          suggestion.reasons = SuggestionExplainer.generateReasons(suggestion, actor, {
            includeOpportunityCosts: true
          });
        } catch (err) {
          suggestion.reasons = [];
        }
      }

      // Consolidate similar reasons to reduce noise
      if (Array.isArray(suggestion.reasons) && suggestion.reasons.length > 1) {
        // Deduplicate by code
        suggestion.reasons = ReasonFactory.deduplicate(suggestion.reasons);
      }

      // Compute confidence score alongside tier
      if (suggestion?.suggestion?.tier !== undefined) {
        try {
          suggestion.confidence = await ConfidenceScoring.computeConfidence(suggestion, actor);
          if (!suggestion.suggestion.confidence) {
            suggestion.suggestion.confidence = suggestion.confidence;
          }
        } catch (err) {
          suggestion.confidence = 0.5; // Default moderate confidence on error
        }
      }

      // PHASE 2: Apply mentor reason selection (SuggestionV2 signals → atoms + intensity)
      // Uses new selectFromSuggestionV2() with weighted multi-horizon signals
      if (suggestion?.suggestion?.signals && suggestion?.suggestion?.scoring) {
        try {
          const mentorSelection = MentorReasonSelector.selectFromSuggestionV2(
            suggestion.suggestion.signals,
            suggestion.suggestion.scoring,
            { mentorProfile: options.mentorProfile || null }
          );
          suggestion.mentorAtoms = mentorSelection.atoms;
          suggestion.mentorIntensity = mentorSelection.intensity;
        } catch (err) {
          SWSELogger.warn('[SuggestionService] MentorReasonSelector.selectFromSuggestionV2 failed:', err);
          // Fallback: use atoms from SuggestionEngine if selector fails
          suggestion.mentorAtoms = suggestion?.suggestion?.reason?.atoms || [];
          suggestion.mentorIntensity = 'medium';
        }
      }
      // Fallback to deprecated v1 format if v2 signals not available
      else if (suggestion?.suggestion?.reasonSignals) {
        try {
          const mentorSelection = MentorReasonSelector.select(
            suggestion.suggestion.reasonSignals,
            options.mentorProfile || null
          );
          suggestion.mentorAtoms = mentorSelection.atoms;
          suggestion.mentorIntensity = mentorSelection.intensity;
          suggestion.mentorSelectedReasons = mentorSelection.selectedReasons;
          SWSELogger.debug('[SuggestionService] Using v1 reasonSignals (v2 signals not available)');
        } catch (err) {
          SWSELogger.warn('[SuggestionService] MentorReasonSelector.select failed:', err);
          // Fallback: use atoms from SuggestionEngine if selector fails
          suggestion.mentorAtoms = suggestion?.suggestion?.reason?.atoms || [];
          suggestion.mentorIntensity = 'medium';
        }
      }

      if (options.epicAdvisory) {
        // Epic Advisory Mode: tolerate epic play without implying mechanical support.
        suggestion.isSuggested = false;
        if (suggestion?.suggestion) {
          suggestion.suggestion.tier = 0;
          suggestion.suggestion.reason = 'Epic advisory mode (no ranking)';
          suggestion.suggestion.confidence = 0.25;
        }
        suggestion.confidence = 0.25;
        suggestion.advisory = true;
      }

      // Build structured reasoning packet and synthesize concrete explanation text.
      try {
        const packet = SuggestionReasonEngine.buildPacket(suggestion, actor, options);
        suggestion.reasonPacket = packet;
        suggestion.reason = packet.fullReason;
        suggestion.reasonText = packet.fullReason;
        suggestion.reasonSummary = packet.shortReason;
        suggestion.reasonBullets = packet.bullets;
        suggestion.primaryReasons = packet.primary;
        suggestion.secondaryReasons = packet.secondary;
        suggestion.cautionReasons = packet.caution;
        suggestion.forecastReasons = packet.forecast;
        suggestion.opportunityReasons = packet.opportunity;
        if (packet.classDomainContext) {
          suggestion.classDomainContext = packet.classDomainContext;
          suggestion.classDomain = suggestion.classDomain || packet.classDomainContext;
        }
        if (!Array.isArray(suggestion.reasons) || suggestion.reasons.length === 0) {
          suggestion.reasons = packet.allReasons;
        } else {
          suggestion.reasons = ReasonFactory.limitByStrength(
            ReasonFactory.deduplicate([...(suggestion.reasons || []), ...(packet.allReasons || [])]),
            6
          );
        }
        suggestion.suggestion = suggestion.suggestion || {};
        if (!suggestion.suggestion.reason || suggestion.suggestion.reason === 'available') {
          suggestion.suggestion.reason = packet.shortReason;
        }
        suggestion.suggestion.reasonText = packet.fullReason;
        suggestion.suggestion.reasonSummary = packet.shortReason;
        if (packet.classDomainContext) {
          suggestion.suggestion.classDomainContext = packet.classDomainContext;
          suggestion.suggestion.classDomain = suggestion.suggestion.classDomain || packet.classDomainContext;
        }
        suggestion.explanation = {
          ...(suggestion.explanation || {}),
          short: packet.shortReason,
          full: packet.fullReason,
          bullets: packet.bullets
        };
      } catch (err) {
        if (!suggestion.explanation || !suggestion.explanation.short) {
          try {
            const explained = SuggestionExplainer.explain(suggestion, actor);
            if (explained?.explanation) {suggestion.explanation = explained.explanation;}
            if (explained?.tone) {suggestion.tone = explained.tone;}
          } catch (err2) {
            const tier = suggestion?.suggestion?.tier ?? suggestion?.tier ?? 0;
            suggestion.explanation = {
              short: suggestion?.suggestion?.reason || (tier >= 3 ? 'High-fit option for your build.' : tier === 2 ? 'Good-fit option for your build.' : 'Legal option.')
            };
          }
        }
      }

      out.push(suggestion);
    }

    if (options.trace) {
      SWSELogger.log('[SuggestionService] Enriched suggestions:', out.slice(0, 5));
    }
    return out;
  }

  /**
   * Filter reasons in suggestions by progression focus and apply relevance weighting
   *
   * This method:
   * 1. Gates visibility of reason domains (focus filtering)
   * 2. Annotates visible reasons with contextual relevance scores
   * 3. Filters to player-safe reasons only
   * 4. Limits display to top-N reasons by strength/relevance
   *
   * Relevance is ephemeral and applied ONLY to the explanatory reasons[] array.
   * It does NOT affect base tier assignment or suggestion scoring/ordering.
   *
   * @param {Array} suggestions - Array of enriched suggestion objects
   * @param {string|null} focus - Progression focus ("skills", "feats", "classes", etc.) or null for all
   * @param {Object} options - Filter options
   * @param {boolean} options.trace - Enable trace logging
   * @param {number} options.reasonLimit - Max reasons to show (default: 3)
   * @returns {Array} Suggestions with filtered and relevance-weighted reason lists
   */
  static _filterReasonsByFocus(suggestions, focus = null, { trace = false, reasonLimit = 3 } = {}) {
    if (!focus) {
      // No focus = show all reasons with equal weight (backward compatible)
      // But still apply safety filter and limit
      return suggestions.map(s => ({
        ...s,
        reasons: ReasonFactory.limitByStrength(
          ReasonFactory.filterBySafety(s.reasons ?? [], true),
          reasonLimit
        )
      }));
    }

    const allowedDomains = getAllowedReasonDomains(focus);
    if (!allowedDomains) {
      // Unknown focus = show no reasons (safe fail)
      if (trace) {
        SWSELogger.warn(`[SuggestionService] Unknown focus: "${focus}", filtering all reasons`);
      }
      return suggestions.map(s => ({
        ...s,
        reasons: []
      }));
    }

    const filtered = suggestions.map(s => {
      // Step 1: Filter the reasons array to only those with allowed domains
      const filteredReasons = (s.reasons ?? []).filter(r => {
        const reasonDomain = r?.domain ?? null;
        return reasonDomain && allowedDomains.includes(reasonDomain);
      });

      // Step 2: Filter to player-safe reasons only
      const safeReasons = ReasonFactory.filterBySafety(filteredReasons, true);

      // Step 3: Annotate each visible reason with relevance score
      // Relevance is contextual priority for ranking/display, not stored persistently
      const relevanceWeighted = safeReasons.map(r => ({
        ...r,
        relevanceScore: getReasonRelevance(focus, r, { focus })
      }));

      // Step 4: Sort by relevance and limit to top N
      const sortedByRelevance = [...relevanceWeighted].sort((a, b) =>
        (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0)
      );
      const limited = sortedByRelevance.slice(0, Math.max(1, reasonLimit));

      return {
        ...s,
        reasons: limited
      };
    });

    if (trace) {
      SWSELogger.log(
        `[SuggestionService] Filtered and weighted reasons by focus "${focus}"`,
        {
          allowedDomains,
          reasonLimit,
          suggestions: filtered.slice(0, 3).map(s => ({
            name: s.name,
            reasonCount: s.reasons?.length ?? 0,
            topRelevance: s.reasons?.[0]?.relevanceScore ?? null
          }))
        }
      );
    }

    return filtered;
  }
}
