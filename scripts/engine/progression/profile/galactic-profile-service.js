/**
 * GalacticProfileService — the Foundry-runtime wiring for the unified Galactic Profile pipeline.
 *
 *   registry (catalog / validated profiles)  →  compileProfile (pure)  →  applyCompiledProfile (atomic)  →  shell
 *
 * Everything with logic lives in the pure modules (registry, compiler, resolvers, apply) which are tested offline.
 * This file only assembles the REAL V2 authorities into the resolver dependencies and drives the shell:
 *   ClassesRegistry, SpeciesRegistry (+ publication policy, SPECIES-RD-001), SkillRegistry, FeatChoiceResolver,
 *   FeatGrantEntitlementResolver, ProgressionContentAuthority, ProgressionRules, ProgressionSubtypeAdapterRegistry,
 *   compendium indexes. It adds NO rules. Anything it cannot establish returns an explicit blocked/unresolved result.
 *
 * Foundry-only: exercised by Foundry v13 runtime tests, not by offline Node tests.
 */
import { GalacticProfileRegistry } from './galactic-profile-registry.js';
import { compileProfile } from './galactic-profile-compiler.js';
import { createGalacticProfileResolvers } from './galactic-profile-resolvers.js';
import { applyCompiledProfile, getProfileApplication, revalidateRetainedSelections } from './galactic-profile-apply.js';
import { ProgressionSubtypeAdapterRegistry } from '/systems/foundryvtt-swse/scripts/apps/progression-framework/adapters/progression-subtype-adapter-registry.js';
import { ClassesRegistry } from '/systems/foundryvtt-swse/scripts/engine/registries/classes-registry.js';
import { SpeciesRegistry } from '/systems/foundryvtt-swse/scripts/engine/registries/species-registry.js';
import { checkPublicationSelection } from '/systems/foundryvtt-swse/scripts/species/species-publication-selection.js';
import { buildPendingSpeciesContext } from '/systems/foundryvtt-swse/scripts/engine/progression/helpers/build-pending-species-context.js';
import { buildPendingBackgroundContext } from '/systems/foundryvtt-swse/scripts/engine/progression/backgrounds/background-pending-context-builder.js';
import { SkillRegistry } from '/systems/foundryvtt-swse/scripts/engine/progression/skills/skill-registry.js';
import { FeatRegistry } from '/systems/foundryvtt-swse/scripts/registries/feat-registry.js';
import { AbilityEngine } from '/systems/foundryvtt-swse/scripts/engine/abilities/AbilityEngine.js';
import { buildClassGrantLedger, mergeLedgerIntoPending } from '/systems/foundryvtt-swse/scripts/engine/progression/utils/class-grant-ledger-builder.js';
import { resolveCanonicalSkillKey } from '/systems/foundryvtt-swse/scripts/engine/progression/prerequisites/legacy-prereq-registry.js';
import { getChargenGeneralFeatCount } from '/systems/foundryvtt-swse/scripts/engine/progression/feats/chargen-feat-entitlement.js';
import { TalentCadenceEngine } from '/systems/foundryvtt-swse/scripts/engine/progression/talents/talent-cadence-engine.js';
import { combineDroidAbilityMods } from '/systems/foundryvtt-swse/scripts/engine/progression/droids/droid-trait-rules.js';
import { FeatChoiceResolver } from '/systems/foundryvtt-swse/scripts/engine/progression/feats/feat-choice-resolver.js';
import { FeatGrantEntitlementResolver } from '/systems/foundryvtt-swse/scripts/engine/progression/feats/feat-grant-entitlement-resolver.js';
import { ProgressionContentAuthority } from '/systems/foundryvtt-swse/scripts/engine/progression/content/progression-content-authority.js';
import { ProgressionRules } from '/systems/foundryvtt-swse/scripts/engine/progression/ProgressionRules.js';
import { ChargenRules } from '/systems/foundryvtt-swse/scripts/engine/chargen/ChargenRules.js';
import { ProgressionSession } from '/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/progression-session.js';
import { ActiveStepComputer } from '/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/active-step-computer.js';
import { swseLogger } from '/systems/foundryvtt-swse/scripts/utils/logger.js';
import { logProfileEvent, logCompileVerdict, nextCorrelationId } from './galactic-profile-diagnostics.js';

const EXCLUDED_OPEN_STEPS = new Set(['intro', 'profile-class', 'profile-archetype', 'profile-review', 'confirm', 'summary']);

/**
 * Foundry's compendium index is often a Collection whose stable document ID
 * is the Collection key, not a repeated `_id` property on each entry.
 * Never fall back to item names or invent IDs: conflicting/missing identity
 * makes the snapshot untrusted and remains retryable.
 */
export function snapshotIndexEntriesWithIdentity(index, packKey = '(unknown pack)') {
  const pairs = Array.isArray(index) ? index.map(entry => [null, entry])
    : (typeof index?.entries === 'function'
      ? Array.from(index.entries())
      : Array.from(index ?? []).map(entry => [null, entry]));
  return pairs.map(([key, entry]) => {
    if (!entry || typeof entry !== 'object')
      throw new Error(`PROFILE_INDEX_ENTRY_MALFORMED: ${packKey}`);
    const ids = [entry._id, entry.id].filter(id => typeof id === 'string' && id.length > 0);
    const fromKey = typeof key === 'string' && /^[A-Za-z0-9_.-]+$/.test(key) ? key : null;
    const candidates = new Set([...ids, ...(fromKey ? [fromKey] : [])]);
    if (candidates.size === 0)
      throw new Error(`PROFILE_INDEX_ENTRY_WITHOUT_ID: ${packKey} (${entry.name ?? 'unnamed'})`);
    if (candidates.size !== 1)
      throw new Error(`PROFILE_INDEX_IDENTITY_CONFLICT: ${packKey} (${entry.name ?? 'unnamed'})`);
    const rawId = [...candidates][0];
    if (typeof entry.uuid === 'string' && entry.uuid && !entry.uuid.endsWith(`.${rawId}`))
      throw new Error(`PROFILE_INDEX_IDENTITY_CONFLICT: ${packKey} uuid does not match ${rawId}`);
    return { entry, rawId };
  });
}

/** Canonical compendium documents used for IDENTITY resolution. Cached: pack contents are immutable per world load. */
let _snapshotPromise = null;
async function loadSnapshot() {
  if (!_snapshotPromise) {
    _snapshotPromise = (async () => {
      const keys = Array.from(game.packs.keys()).filter(k => k.startsWith('foundryvtt-swse.'));
      const read = async (matcher, fields = []) => {
        const out = [];
        for (const key of keys.filter(k => matcher.test(k.slice('foundryvtt-swse.'.length)))) {
          const index = await game.packs.get(key).getIndex({ fields });
          for (const { entry: e, rawId } of snapshotIndexEntriesWithIdentity(index, key)) {
            out.push({ _id: rawId, pack: key, name: e.name, system: e.system
              ? { treeId: e.system.treeId ?? null, talent_tree: e.system.talent_tree ?? null }
              : undefined });
          }
        }
        return out;
      };
      return {
        feats: await read(/^feats$/),
        talents: await read(/^talents$/, ['system.treeId', 'system.talent_tree']),
        forcepowers: await read(/^forcepowers$/),
        items: await read(/^(equipment|weapons|armor)/)
      };
    })().catch(err => { _snapshotPromise = null; throw err; });
  }
  return _snapshotPromise;
}

async function ensureAuthorities() {
  if (!ClassesRegistry.isInitialized?.()) await ClassesRegistry.initialize();
  if (!SpeciesRegistry.isInitialized?.()) await SpeciesRegistry.initialize();
  if (SkillRegistry.isBuilt === false) await SkillRegistry.build();
  if (!FeatRegistry.isInitialized?.() && FeatRegistry.count?.() === 0) await FeatRegistry.initialize();
  await ProgressionContentAuthority.initialize?.();
}

function buildDeps(shell, snapshot) {
  const actor = shell.actor;
  const subtype = shell.progressionSession.subtype;
  return {
    adapterRegistry: ProgressionSubtypeAdapterRegistry.getInstance(),
    snapshot,
    // resolveModel accepts the pack document _id (our authored id), the registry id, or a name — getById alone does not.
    classLookup: id => ClassesRegistry.resolveModel(id) ?? null,
    backgroundsEnabled: () => ChargenRules.backgroundsEnabled(),
    // V2 keeps ONE 'Knowledge' skill document but canonical keys per specialization; the canonical resolver is the authority.
    skillExists: key => !!resolveCanonicalSkillKey(key),
    // V2's allowance is class base + INT MODIFIER: use the FINAL Int (base + species/droid modifiers), as the Skills step does.
    skillAllowance: (classModel, base, { draft, speciesCtx } = {}) => {
      const mods = subtype === 'droid'
        ? combineDroidAbilityMods(draft?.droid?.droidDegree, draft?.droid?.droidSize)
        : (speciesCtx ? (speciesCtx?.identity?.doc?.abilityMods ?? speciesCtx?.identity?.abilityMods ?? {}) : {});
      const attributes = { int: { score: Number(base?.int) + (Number(mods.int) || 0) } };
      return Number(ProgressionContentAuthority.getClassSkillAllowance(classModel, attributes, actor));
    },

    async speciesLookup(ref) {
      const entry = SpeciesRegistry.getById?.(ref?.sourceId) || SpeciesRegistry.getByName?.(ref?.name) || null;
      if (!entry) return { status: 'missing' };
      // SPECIES-RD-001: a species with several verified publications is NEVER defaulted; the player chooses.
      if (!checkPublicationSelection(entry, null).ok) return { status: 'needsVersion', identity: entry };
      const pendingContext = await buildPendingSpeciesContext(actor, entry, { source: 'galactic-profile' });
      return { status: 'resolved', identity: pendingContext?.identity ?? entry, pendingContext };
    },
    async backgroundLookup(ref) {
      try {
        const pendingContext = await buildPendingBackgroundContext(ref?.sourceId || ref?.name, { multiMode: false, source: 'galactic-profile' });
        if (!pendingContext) return { status: 'missing' };
        return { status: 'resolved', id: ref.sourceId ?? ref.name, name: ref.name, pendingContext };
      } catch (err) {
        swseLogger.warn('[GalacticProfileService] background unresolved', { ref, error: err?.message });
        return { status: 'missing' };
      }
    },

    /**
     * The pending state V2's feat/talent evaluators read (same shape FeatStep builds): selected class/feats/talents/skills,
     * class-granted feats from the grant ledger, pending species, and pending ability scores incl. species/droid modifiers.
     */
    buildPending({ draft, speciesCtx, acceptedFeats = [], acceptedTalents = [] }) {
      const values = draft.attributes?.values || {};
      const mods = subtype === 'droid'
        ? combineDroidAbilityMods(draft.droid?.droidDegree, draft.droid?.droidSize)
        : (speciesCtx ? (speciesCtx?.identity?.doc?.abilityMods ?? speciesCtx?.identity?.abilityMods ?? {}) : {});
      const finalValues = Object.fromEntries(Object.keys(values).map(k => [k, Number(values[k]) + (Number(mods[k]) || 0)]));
      const base = {
        selectedClass: draft.class || null,
        selectedFeats: acceptedFeats,
        selectedTalents: acceptedTalents,
        selectedSkills: (draft.skills?.trained || []).map(key => ({ key })),
        skillRanks: {},
        grantedFeats: [],
        pendingSpeciesContext: draft.pendingSpeciesContext || null,
        attributes: { values, speciesMods: mods, finalValues }
      };
      const ledger = draft.class ? buildClassGrantLedger(actor, draft.class, base) : null;
      return ledger ? { ...mergeLedgerIntoPending(base, ledger), attributes: base.attributes } : base;
    },

    /**
     * Parameterized feat ("Skill Focus (Mechanics)"): V2's own FeatChoiceResolver on the REGISTRY feat with the pending
     * shape it reads. The authored label must match exactly one V2 option AND validate; otherwise unresolved (fail closed).
     */
    async featChoice(featDoc, label, ctx = {}) {
      try {
        const feat = FeatRegistry.getById(featDoc._id) ?? featDoc;
        const pending = this.buildPending({ draft: ctx.draft || {}, speciesCtx: ctx.speciesCtx, acceptedFeats: ctx.acceptedFeats || [] });
        const options = await FeatChoiceResolver.resolveOptions(actor, feat, { pending });
        const want = String(label).trim().toLowerCase();
        const matches = (Array.isArray(options) ? options : []).filter(o => [o?.label, o?.name, o?.value, o?.id, o?.key].some(v => String(v ?? '').trim().toLowerCase() === want));
        if (matches.length !== 1) return { ok: false, errors: [`choice "${label}" matched ${matches.length} of ${(options || []).length} V2 option(s)`] };
        const selected = matches[0].value ?? matches[0].id ?? matches[0].key;
        const verdict = await FeatChoiceResolver.validateSelectedChoice(actor, feat, selected, { pending });
        if (!verdict?.valid) return { ok: false, errors: verdict?.errors ?? ['choice not legal'] };
        return { ok: true, system: FeatChoiceResolver.buildChoicePatch(feat, selected)?.system ?? { selectedChoice: selected } };
      } catch (err) {
        return { ok: false, errors: [err?.message || String(err)] };
      }
    },

    /**
     * Acquisition legality = V2's AbilityEngine (PrerequisiteChecker) on the REGISTRY-normalized document, evaluated
     * against a pending draft shaped exactly like FeatStep's (selected class/feats/talents/skills, class-granted feats
     * from the grant ledger, pending species, and pending ability scores incl. species/droid modifiers).
     */
    async prerequisites({ kind, id, system, draft, speciesCtx, acceptedFeats = [], acceptedTalents = [] }) {
      try {
        const candidate = kind === 'feat' ? FeatRegistry.getById(id) : (await game.packs.get('foundryvtt-swse.talents')?.getDocument(id))?.toObject?.();
        if (!candidate) return { legal: false, missing: [`${kind} ${id} is not in the canonical registry`], unresolved: [] };
        const pending = this.buildPending({ draft, speciesCtx, acceptedFeats, acceptedTalents });
        const assessed = AbilityEngine.evaluateAcquisition(actor, { ...candidate, type: kind, system: { ...(candidate.system || {}), ...(system || {}) } }, pending);
        return { legal: assessed.legal === true, missing: assessed.missing || [], unresolved: assessed.unresolved || [] };
      } catch (err) {
        return { legal: false, missing: [`acquisition evaluation failed: ${err?.message || err}`], unresolved: [] };   // fail closed
      }
    },
    speciesAbilityModsFor: speciesCtx => speciesCtx?.identity?.doc?.abilityMods ?? speciesCtx?.identity?.abilityMods ?? null,

    // ONE rule each: the Feat step's chargen count and the Talent cadence authority.
    featEntitlement: ({ draft }) => getChargenGeneralFeatCount({ draft, actor, subtype }),
    talentEntitlement: () => TalentCadenceEngine.calculateChargenTalentsRequired(),

    /**
     * V2's own Force Power entitlement — the SAME authority the manual Force Power step uses (resolveForcePowerEntitlements) —
     * evaluated against a TRANSIENT chargen session holding only the compiled draft. Three outcomes, never conflated:
     * a verified zero, a verified positive count, or { ok:false } when the authority could not be evaluated (an
     * unavailable resolver is not evidence of zero entitlement).
     */
    async forceEntitlement({ draft }) {
      try {
        const { resolveForcePowerEntitlements } = await import('/systems/foundryvtt-swse/scripts/engine/progression/utils/force-suite-resolution.js');
        const transient = { mode: 'chargen', subtype, actor, sessionId: 'galactic-profile-compile', draftSelections: { ...draft } };
        const result = await resolveForcePowerEntitlements(transient, actor);
        const d = result?.diagnostics || {};
        const failures = [
          result?.source === 'error' ? (result.reasons || []).join('; ') || 'resolver failed' : null,
          d.classResolution?.success === false ? `class resolution: ${d.classResolution.error || d.classResolution.message}` : null,
          d.engineDetection?.success === false ? `force power engine: ${d.engineDetection.error || d.engineDetection.message}` : null,
          d.forceTrainingEntitlements?.error ? `force training: ${d.forceTrainingEntitlements.error}` : null,
          d.forceSensitivityAccess?.error ? `force sensitivity: ${d.forceSensitivityAccess.error}` : null,
        ].filter(Boolean);
        if (failures.length) return { ok: false, slots: null, error: failures.join('; ') };
        return { ok: true, slots: Math.max(0, Number(result?.total) || 0) };
      } catch (err) {
        return { ok: false, slots: null, error: err?.message || String(err) };
      }
    },

    /** Steps still active for the compiled draft (excluding steps the profile locks). */
    async openSteps({ draft, locks }) {
      const preview = new ProgressionSession({ actor, mode: 'chargen', subtype });
      for (const [key, value] of Object.entries(draft)) preview.commitSelection('galactic-profile-preview', key, value, { replace: true });
      const computer = new ActiveStepComputer();
      const active = await computer.computeActiveSteps(actor, 'chargen', preview, { subtype });
      const lockSet = new Set(locks || []);
      return active.filter(id => !EXCLUDED_OPEN_STEPS.has(id) && !lockSet.has(id)).map(stepId => ({ stepId, reason: 'PLAYER_CHOICE_OR_CONFIRMATION' }));
    }
  };
}

/** Resolvers built by the last compile for a shell (same V2 dependencies), reused for retained-edit revalidation. */
const _resolversByShell = new WeakMap();

export class GalacticProfileService {
  /** Compile without touching the session or actor. */
  static async compileForShell(shell, profileId, { correlationId = null } = {}) {
    const cid = correlationId ?? nextCorrelationId(profileId);
    const session = shell?.progressionSession;
    if (!session || !shell.actor) {
      logProfileEvent('warn', 'compile.refused', { profileId, code: 'NO_SESSION', correlationId: cid }, `compile.refused|NO_SESSION|${profileId}`);
      return { ok: false, verdict: 'unsupported', pending: [], blocked: [{ code: 'NO_SESSION', path: '', detail: 'no active progression session' }] };
    }
    logProfileEvent('debug', 'compile.start', { profileId, subtype: session.subtype, correlationId: cid });
    await ensureAuthorities();
    const profile = await GalacticProfileRegistry.getProfile(profileId);
    if (!profile) {
      logProfileEvent('warn', 'compile.refused', { profileId, code: 'PROFILE_NOT_FOUND_OR_INVALID', path: 'profileId', correlationId: cid }, `compile.refused|NOT_FOUND|${profileId}`);
      return { ok: false, verdict: 'unsupported', profileId, pending: [], blocked: [{ code: 'PROFILE_NOT_FOUND_OR_INVALID', path: 'profileId', detail: String(profileId) }] };
    }
    const resolvers = createGalacticProfileResolvers(buildDeps(shell, await loadSnapshot()));
    _resolversByShell.set(shell, resolvers);
    const compiled = await compileProfile(profile, {
      sessionSubtype: session.subtype,
      resolvers,
      settings: { droidConstructionCredits: ProgressionRules.getDroidConstructionCredits() }
    });
    logCompileVerdict(compiled, cid);
    return compiled;
  }

  /**
   * Explicit Apply: compile, apply atomically, recompute steps once. Never touches the actor.
   * Only an `unsupported` verdict refuses; `needsChoices` applies the verified portion and leaves the rest to V2's steps.
   */
  static async applyForShell(shell, profileId) {
    const cid = nextCorrelationId(profileId);
    logProfileEvent('debug', 'apply.attempt', { profileId, correlationId: cid });
    const compiled = await this.compileForShell(shell, profileId, { correlationId: cid });
    if (!compiled.ok) {
      logProfileEvent('warn', 'apply.refused', { profileId, code: 'COMPILE_BLOCKED', blocked: (compiled.blocked || []).map(b => ({ code: b.code, path: b.path })), correlationId: cid }, `apply.refused|${profileId}|${compiled.digest ?? ''}`);
      return { ok: false, code: 'COMPILE_BLOCKED', compiled };
    }
    const session = shell.progressionSession;
    // Revalidate the player's retained edits against the NEW character with the same V2 authorities the compiler
    // used (async; the verdicts are then read synchronously by the atomic apply).
    const resolvers = _resolversByShell.get(shell) ?? createGalacticProfileResolvers(buildDeps(shell, await loadSnapshot()));
    const verdicts = await revalidateRetainedSelections(session, compiled, resolvers);
    const revalidate = key => verdicts.get(key)?.legal !== false;

    // One selection transaction spans the draft writes AND the step rebuild: observers and the autosave queue see the
    // result only once it is consistent, and a failure anywhere restores the previous draft with no side effects.
    const txn = typeof session.beginSelectionTransaction === 'function' ? session.beginSelectionTransaction() : null;
    const priorFlags = { profilePickerMode: session.profilePickerMode, profileStepsComplete: session.profileStepsComplete };
    const result = applyCompiledProfile(session, compiled, { revalidate });
    if (!result.ok) {
      if (txn) session.rollbackSelectionTransaction(txn);
      logProfileEvent('warn', 'apply.refused', { profileId, code: result.code, detail: result.detail, correlationId: cid });
      return { ...result, compiled, changed: false };
    }
    if (result.changed) {
      session.profilePickerMode = false;
      session.profileStepsComplete = true;
      try {
        await shell._initializeSteps?.();
      } catch (err) {
        if (txn) session.rollbackSelectionTransaction(txn);
        session.profilePickerMode = priorFlags.profilePickerMode;
        session.profileStepsComplete = priorFlags.profileStepsComplete;
        let stepsRestored = true;
        try { await shell._initializeSteps?.(); } catch (_restoreErr) { stepsRestored = false; }
        const restoredDraft = !!txn;
        logProfileEvent('error', 'apply.rolled-back', { profileId, code: 'STEP_INIT_FAILED', detail: err?.message || String(err), draftRestored: restoredDraft, stepsRestored, correlationId: cid });
        return {
          ok: false, code: 'STEP_INIT_FAILED', compiled, changed: !restoredDraft, draftRestored: restoredDraft, stepsRestored,
          detail: err?.message || String(err),
          // Honest outcome: the draft is back to the previous character, but the step list may need a reload.
          error: restoredDraft
            ? (stepsRestored ? 'The profile could not be applied; your previous selections are unchanged.' : 'The profile could not be applied; your previous selections were restored, but the step list could not be rebuilt. Reopen character creation to continue.')
            : 'The profile could not be applied and your previous selections could not be restored.',
        };
      }
    }
    if (txn) session.commitSelectionTransaction(txn);   // one net observer notification + one autosave pass
    let persisted = true;
    if (result.changed) {
      try {
        await shell._persistSessionSnapshot?.('galactic-profile-apply');
      } catch (err) {
        // The in-memory draft is applied and consistent; only the resume snapshot failed. Surface it, never swallow it.
        persisted = false;
        logProfileEvent('error', 'persist.failed', { profileId, code: 'SNAPSHOT_PERSIST_FAILED', detail: err?.message || String(err), correlationId: cid });
      }
    }
    if (verdicts.size) logProfileEvent('info', 'apply.revalidated', { profileId, kept: result.kept, replaced: result.replaced, verdicts: Object.fromEntries([...verdicts].map(([k, v]) => [k, { legal: v.legal, reasons: v.reasons.slice(0, 5) }])), correlationId: cid });
    logProfileEvent('info', 'apply.accepted', {
      profileId, revision: compiled.revision, verdict: compiled.verdict, changed: result.changed,
      applied: result.applied?.length ?? 0, kept: result.kept?.length ?? 0, replaced: result.replaced?.length ?? 0,
      pending: (compiled.pending || []).map(p => p.code), persisted, correlationId: cid
    });
    return { ...result, compiled, persisted, revalidation: Object.fromEntries(verdicts), correlationId: cid, application: getProfileApplication(shell.progressionSession) };
  }
}
