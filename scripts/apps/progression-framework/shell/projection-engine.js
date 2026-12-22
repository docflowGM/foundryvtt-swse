/**
 * ProjectionEngine
 */

import { SchemaAdapters } from '/systems/foundryvtt-swse/scripts/utils/schema-adapters.js';
import { swseLogger } from '../../../utils/logger.js';
import { ProgressionContentAuthority } from '/systems/foundryvtt-swse/scripts/engine/progression/content/progression-content-authority.js';
import { buildClassGrantLedger } from '/systems/foundryvtt-swse/scripts/engine/progression/utils/class-grant-ledger-builder.js';

export class ProjectionEngine {
  static async buildProjection(progressionSession, actor) {
    try {
      if (!progressionSession || !progressionSession.draftSelections) {
        swseLogger.warn('[ProjectionEngine] No draft selections available');
        return this._buildEmptyProjection();
      }

      await ProgressionContentAuthority.initialize();
      const draftSelections = progressionSession.draftSelections;

      const projection = {
        identity: await this._projectIdentity(draftSelections),
        attributes: this._projectAttributes(draftSelections, actor),
        skills: await this._projectSkills(draftSelections),
        abilities: this._projectAbilities(draftSelections, actor, progressionSession.mode || 'chargen'),
        languages: await this._projectLanguages(draftSelections),
        droid: this._projectDroid(draftSelections),
        beast: this._projectBeast(draftSelections),
        nonheroic: this._projectNonheroic(draftSelections),
        derived: await this._projectDerived(draftSelections, progressionSession, actor),
      };

      projection.metadata = {
        projectedAt: Date.now(),
        fromSession: !!progressionSession,
        actorId: actor?.id || null,
        mode: progressionSession.mode || 'chargen',
      };

      const adapter = progressionSession.subtypeAdapter;
      const finalProjection = adapter ? await adapter.contributeProjection(projection, progressionSession, actor) : projection;

      swseLogger.debug('[ProjectionEngine] Projection built', {
        identity: finalProjection.identity,
        skillsCount: finalProjection.skills?.trained?.length || 0,
        featsCount: finalProjection.abilities?.feats?.length || 0,
        adapterContributed: !!adapter,
      });

      return finalProjection;
    } catch (err) {
      swseLogger.error('[ProjectionEngine] Error building projection:', err);
      return this._buildEmptyProjection();
    }
  }

  static async _projectIdentity(draftSelections) {
    const species = ProgressionContentAuthority.resolveSpecies(draftSelections.species);
    const classModel = ProgressionContentAuthority.resolveClass(draftSelections.class);
    const background = await ProgressionContentAuthority.resolveBackground(draftSelections.background);
    return {
      species: species?.name || draftSelections.species?.name || draftSelections.species?.id || null,
      class: classModel?.name || draftSelections.class?.name || draftSelections.class?.id || null,
      background: background?.name || draftSelections.background?.name || draftSelections.background?.id || null,
    };
  }

  static _projectAttributes(draftSelections, actor) {
    const attrSelection = draftSelections.attributes || {};
    // A species in the draft adds its modifiers below, so only then start from the bare base score.
    const speciesPending = !!ProgressionContentAuthority.resolveSpecies(draftSelections.species);

    const readScore = (key) => {
      const selected = attrSelection?.values?.[key] ?? attrSelection?.[key];
      if (Number.isFinite(Number(selected))) {
        return Number(selected);
      }

      const base = actor?.system?.attributes?.[key]?.base;
      const actorValue = speciesPending && Number.isFinite(Number(base ?? NaN))
        ? base
        : SchemaAdapters.getAbilityScore(actor, key);

      return Number(actorValue) || 10;
    };

    const scores = {
      str: readScore('str'),
      dex: readScore('dex'),
      con: readScore('con'),
      int: readScore('int'),
      wis: readScore('wis'),
      cha: readScore('cha'),
    };

    const species = ProgressionContentAuthority.resolveSpecies(draftSelections.species);
    const speciesAbilityScores = species?.abilityScores || species?.system?.abilityScores || {};
    const speciesKeyMap = {
      strength: 'str',
      dexterity: 'dex',
      constitution: 'con',
      intelligence: 'int',
      wisdom: 'wis',
      charisma: 'cha',
      str: 'str',
      dex: 'dex',
      con: 'con',
      int: 'int',
      wis: 'wis',
      cha: 'cha',
    };

    for (const [ability, mod] of Object.entries(speciesAbilityScores)) {
      const normalizedKey = speciesKeyMap[String(ability || '').toLowerCase()];
      if (normalizedKey && normalizedKey in scores) {
        scores[normalizedKey] += Number(mod || 0);
      }
    }

    const normalized = {};
    for (const [key, score] of Object.entries(scores)) {
      normalized[key] = { score, modifier: Math.floor((score - 10) / 2) };
    }
    return normalized;
  }


  static async _projectSkills(draftSelections) {
    const trained = ProgressionContentAuthority.normalizeSkillSelection(draftSelections.skills);
    const granted = await ProgressionContentAuthority.getGrantedSkillEntries({ classSelection: draftSelections.class, backgroundSelection: draftSelections.background });
    const grantedNormalized = granted.map((entry) => ({ id: entry.id || entry._id || entry.key || entry.name, key: entry.key || entry.id || entry.name, name: entry.name, ability: entry.ability || entry.system?.ability || null, source: 'grant' }));
    const total = {};
    for (const entry of [...trained, ...grantedNormalized]) {
      total[entry.key || entry.id || entry.name] = entry;
    }
    return { trained, granted: grantedNormalized, total };
  }

  static _projectAbilities(draftSelections, actor = null, mode = 'chargen') {
    const selectedFeats = ProgressionContentAuthority.normalizeSelectionList('feat', draftSelections.feats);
    const classGrantedFeats = mode === 'chargen' ? this._getClassGrantedFeatProjectionEntries(draftSelections, actor) : [];

    return {
      feats: this._uniqueAbilityEntries([...classGrantedFeats, ...selectedFeats]),
      talents: ProgressionContentAuthority.normalizeSelectionList('talent', draftSelections.talents),
      forcePowers: ProgressionContentAuthority.normalizeSelectionList('forcePower', draftSelections.forcePowers),
      forceRegimens: ProgressionContentAuthority.normalizeSelectionList('forceRegimen', draftSelections.forceRegimens),
      forceTechniques: ProgressionContentAuthority.normalizeSelectionList('forceTechnique', draftSelections.forceTechniques),
      forceSecrets: ProgressionContentAuthority.normalizeSelectionList('forceSecret', draftSelections.forceSecrets),
      medicalSecrets: ProgressionContentAuthority.normalizeSelectionList('medicalSecret', draftSelections.medicalSecrets),
      starshipManeuvers: Array.isArray(draftSelections.starshipManeuvers) ? draftSelections.starshipManeuvers.map((m) => typeof m === 'string' ? { id: m, name: m, source: 'selection' } : { id: m.id || m.name, name: m.name || m.id, source: m.source || 'selection' }) : [],
    };
  }


  static _getClassGrantedFeatProjectionEntries(draftSelections, actor = null) {
    if (!draftSelections?.class || !actor) return [];

    try {
      const pendingState = {
        selectedClass: draftSelections.class,
        selectedFeats: draftSelections.feats || [],
        selectedTalents: draftSelections.talents || [],
        selectedSkills: draftSelections.skills || [],
        pendingSpeciesContext: draftSelections.pendingSpeciesContext || draftSelections.species?.pendingContext || null,
      };
      const ledger = buildClassGrantLedger(actor, draftSelections.class, pendingState);
      const grants = [
        ...(Array.isArray(ledger?.grantedFeats) ? ledger.grantedFeats : []),
        ...(Array.isArray(ledger?.grantedProficiencies) ? ledger.grantedProficiencies : []),
      ];

      return grants
        .map((grant) => this._formatClassGrantedFeatProjectionEntry(grant, ledger))
        .filter(Boolean);
    } catch (err) {
      swseLogger.debug('[ProjectionEngine] Class grant projection failed; continuing with selected feats only', {
        error: err?.message || String(err),
      });
      return [];
    }
  }

  static _formatClassGrantedFeatProjectionEntry(grant, ledger = null) {
    const name = grant?.name || grant?.target || grant?.id || null;
    if (!name) return null;

    const resolved = ProgressionContentAuthority.resolveFeat({ name, id: grant?.id || name })
      || ProgressionContentAuthority.resolveFeat(name);

    return {
      id: resolved?.id || grant?.id || name,
      name: resolved?.name || name,
      source: 'class-auto-grant',
      category: resolved?.category || grant?.category || grant?.type || null,
      tags: Array.isArray(resolved?.tags) ? [...resolved.tags] : [],
      description: resolved?.description || '',
      pack: resolved?.pack || null,
      choiceMeta: resolved?.system?.choiceMeta || null,
      grantedByClass: true,
      autoGranted: true,
      locked: true,
      sourceClass: ledger?.className || null,
    };
  }

  static _uniqueAbilityEntries(entries = []) {
    const out = [];
    const seen = new Set();
    for (const entry of entries || []) {
      if (!entry) continue;
      const key = String(entry.name || entry.id || '')
        .trim()
        .toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(entry);
    }
    return out;
  }

  static async _projectLanguages(draftSelections) {
    const selected = await ProgressionContentAuthority.normalizeLanguageSelection(draftSelections.languages);
    const granted = await ProgressionContentAuthority.getGrantedLanguageEntries({ speciesSelection: draftSelections.species, backgroundSelection: draftSelections.background });
    const grantedNormalized = granted.map((entry) => ({ id: entry.id || entry._id || entry.internalId || entry.slug || entry.name, name: entry.name, source: 'grant' }));
    const deduped = new Map();
    for (const entry of [...grantedNormalized, ...selected]) {
      deduped.set(String(entry.name || entry.id).toLowerCase(), entry);
    }
    return Array.from(deduped.values());
  }

  static _projectDroid(draftSelections) {
    const droidSelection = draftSelections.droid;
    if (!droidSelection) return null;
    const systems = droidSelection.droidSystems || droidSelection.systems || null;
    return {
      degree: droidSelection.droidDegree || null,
      size: droidSelection.droidSize || null,
      credits: droidSelection.droidCredits?.total || droidSelection.droidCredits?.base || 0,
      remaining: droidSelection.droidCredits?.remaining || 0,
      droidSystems: systems,
      systems: Array.isArray(systems)
        ? systems
        : [
            systems?.locomotion,
            systems?.processor,
            ...(systems?.appendages || []),
            ...(systems?.accessories || []),
            ...(systems?.locomotionEnhancements || []),
            ...(systems?.appendageEnhancements || []),
          ].filter(Boolean),
      buildState: droidSelection.buildState || {},
    };
  }

  static _projectBeast(draftSelections) {
    const beastSelection = draftSelections.beast;
    if (!beastSelection) return null;
    return { type: beastSelection.type || null, buildState: beastSelection.buildState || {} };
  }

  static _projectNonheroic(draftSelections) {
    const nonheroicSelection = draftSelections.nonheroic;
    if (!nonheroicSelection) return null;
    return { profession: nonheroicSelection.profession || null, buildState: nonheroicSelection.buildState || {} };
  }

  static async _projectDerived(draftSelections, session, actor) {
    const warnings = await this._computeProjectionWarnings(draftSelections, session);
    const grantedSkills = await ProgressionContentAuthority.getGrantedSkillEntries({ classSelection: draftSelections.class, backgroundSelection: draftSelections.background });
    const grantedLanguages = await ProgressionContentAuthority.getGrantedLanguageEntries({ speciesSelection: draftSelections.species, backgroundSelection: draftSelections.background });
    const classGrantedFeats = session?.mode === 'chargen' ? this._getClassGrantedFeatProjectionEntries(draftSelections, actor) : [];
    return {
      warnings,
      grants: {
        skills: grantedSkills.map((entry) => entry.name),
        languages: grantedLanguages.map((entry) => entry.name),
        feats: classGrantedFeats.map((entry) => entry.name),
      },
      credits: ProgressionContentAuthority.getStartingCredits({ classSelection: draftSelections.class, backgroundSelection: draftSelections.background }),
      projectStatus: warnings.length === 0 ? 'complete' : 'incomplete',
    };
  }

  static async _computeProjectionWarnings(draftSelections, session) {
    const warnings = [];
    if (session.mode === 'chargen') {
      if (!draftSelections.species && !draftSelections.droid) warnings.push('Missing species selection');
      if (!draftSelections.class) warnings.push('Missing class selection');
      if (!draftSelections.attributes) warnings.push('Missing attribute assignment');
    }
    if (session.dirtyNodes && session.dirtyNodes.size > 0) warnings.push(`${session.dirtyNodes.size} node(s) require re-validation`);

    const background = draftSelections.background ? await ProgressionContentAuthority.resolveBackground(draftSelections.background) : null;
    if (draftSelections.background && !background) warnings.push('Selected background could not be resolved from BackgroundRegistry');
    return warnings;
  }

  static _buildEmptyProjection() {
    return {
      identity: { species: null, class: null, background: null },
      attributes: {
        str: { score: 10, modifier: 0 },
        dex: { score: 10, modifier: 0 },
        con: { score: 10, modifier: 0 },
        int: { score: 10, modifier: 0 },
        wis: { score: 10, modifier: 0 },
        cha: { score: 10, modifier: 0 },
      },
      skills: { trained: [], granted: [], total: {} },
      abilities: { feats: [], talents: [], forcePowers: [], forceRegimens: [], forceTechniques: [], forceSecrets: [], starshipManeuvers: [] },
      languages: [],
      droid: null,
      derived: { warnings: ['No selections yet'], grants: {}, projectStatus: 'incomplete' },
      metadata: { projectedAt: Date.now(), fromSession: false, actorId: null, mode: 'chargen' },
    };
  }
}
