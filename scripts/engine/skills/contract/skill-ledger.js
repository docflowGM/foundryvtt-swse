/**
 * Skill contribution ledger — Skill Engine V2, Stage B1 (pipeline steps 5–6).
 *
 * Owner decision OD-4 (2026-12-08): the canonical derived skill representation may carry a typed contribution ledger
 * alongside the final total. It is computed data, never persisted source data.
 *
 * One stacking pass over the whole ledger, delegated to the existing authority (ModifierUtils.resolveStacking with
 * ModifierTypes.STACKING_RULES). This module adds no stacking rule of its own; it only records, per entry, whether the
 * authority applied or suppressed it, so every total can be explained.
 *
 * Three things happen outside stacking, because they are not stacking rules (B2 integration review, 2026-12-08):
 *  - identity: duplicate application of one contribution is removed before stacking, by a scope-aware contribution key;
 *  - one target: a ledger resolves one target; entries for different targets are refused, never merged;
 *  - constraints: a restriction is a cap on a named component, never an additive value. Every cap the authority selects is applied as a
 *    minimum to the entries of the component it constrains. Applying all selected caps equals applying the lowest, so the result is the
 *    same whether the authority returns every cap or only the most restrictive one.
 */

import { ModifierType } from "/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierTypes.js";
import { ModifierUtils } from "/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierUtils.js";
import { FactProvenance } from "/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-effect-schema.js";

const TYPES = new Set(Object.values(ModifierType));
const PROVENANCE = new Set(Object.values(FactProvenance));
/** Types whose values may be negative: untyped contributions (e.g. ability modifiers), penalties, and the cap / meta types. */
const SIGNED_TYPES = new Set(['untyped', 'penalty', 'restriction', 'dexterityLoss']);

/**
 * Create one ledger entry.
 * @param {object} data
 * @param {string} data.sourceId   - stable id of the contributing source (item id, condition id, 'ability', ...)
 * @param {string|null} [data.ruleId] - stable published-mechanic id of the declaration that produced it, when there is one
 * @param {string} data.sourceName - display label (never used for identity)
 * @param {string} data.type       - ModifierTypes type
 * @param {number} data.value      - signed contribution; for a restriction, the cap
 * @param {string} [data.origin]   - which collector produced it (e.g. 'ability', 'training', 'modifierEngine', 'situational')
 * @param {Array<{fact:string, provenance:string}>} [data.facts] - context facts that made a conditional entry apply
 * @param {string} [data.circumstance] - the circumstance a circumstance-type entry arises from (required for that type)
 * @param {string} [data.target]      - the target this contribution is for (e.g. 'skill.perception'); one ledger resolves one target
 * @param {string} [data.application] - the application of the rule (e.g. a skill-use identity) when one rule applies separately per use
 * @param {string} [data.instance]    - the effect instance (e.g. a grant or activation id) when one rule applies more than once legitimately
 * @param {string} [data.component]   - the component this contribution is (e.g. 'ability.dex'), so a cap can name what it constrains
 * @param {string} [data.constrains]  - restriction only (required): the component the cap constrains
 * @returns {Readonly<object>}
 */
export function createLedgerEntry({ sourceId, ruleId = null, sourceName, type, value, origin = 'static', facts = [], circumstance = null,
  target = null, application = null, instance = null, component = null, constrains = null, note = null } = {}) {
  if (typeof sourceId !== 'string' || !sourceId) throw new TypeError('ledger entry: sourceId is required');
  if (!TYPES.has(type)) throw new TypeError(`ledger entry: '${type}' is not a ModifierTypes type`);
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new TypeError('ledger entry: value must be a finite number');
  // dexterityLoss is a meta-modifier with its own owner; it is never an additive ledger value.
  if (type === 'dexterityLoss') throw new TypeError('ledger entry: dexterityLoss is a meta-modifier handled by its owning authority, not a ledger value');
  // Signed semantics (AUD-RQ-SKL-004): penalties are negative; named bonus types are not. Untyped contributions stay signed (an ability
  // modifier can be negative). A restriction value is a cap, not a bonus, and is not sign-checked.
  if (type === 'penalty' && value > 0) throw new TypeError('ledger entry: a penalty is not positive');
  if (!SIGNED_TYPES.has(type) && value < 0) throw new TypeError(`ledger entry: a negative '${type}' value is ambiguous; record an actual penalty as type 'penalty'`);
  if (type === 'circumstance' && (typeof circumstance !== 'string' || !circumstance)) throw new TypeError('ledger entry: a circumstance entry names its circumstance');
  if (type !== 'circumstance' && circumstance != null) throw new TypeError('ledger entry: circumstance is only used by circumstance entries');
  if (type === 'restriction' && (typeof constrains !== 'string' || !constrains)) throw new TypeError('ledger entry: a restriction names the component it constrains');
  if (type !== 'restriction' && constrains != null) throw new TypeError('ledger entry: constrains is only used by restriction entries');
  for (const [k, v] of Object.entries({ target, application, instance, component })) {
    if (v != null && (typeof v !== 'string' || !v)) throw new TypeError(`ledger entry: ${k} must be a non-empty string when present`);
  }
  if (!Array.isArray(facts) || !facts.every(f => f && typeof f.fact === 'string' && PROVENANCE.has(f.provenance))) {
    throw new TypeError('ledger entry: facts must be { fact, provenance } with a known provenance');
  }
  return Object.freeze({
    sourceId,
    ruleId,
    sourceName: sourceName || sourceId,
    type,
    value,
    origin,
    circumstance,
    target,
    application,
    instance,
    component,
    constrains,
    note,
    facts: Object.freeze(facts.map(f => Object.freeze({ fact: f.fact, provenance: f.provenance })))
  });
}

/**
 * Ledger entry for a modifier produced by an existing collector (ModifierEngine, species passive bonuses, passive state). Records that do
 * not meet the ledger contract are kept and counted exactly as their declared signed value (as untyped), with a visible `note`, until
 * repository data conversion (cutover step 6) corrects them: a transitional data tolerance, not a stacking rule. Returns null for a zero
 * value, a meta-modifier, or a cap that names no component (it cannot add to a total).
 * @param {object} mod - { sourceId, ruleId?, sourceName?, type, value, circumstance?, application?, instance?, constrains? }
 * @param {object} [opts] - { target, origin, component }
 * @returns {Readonly<object>|null}
 */
export function ledgerEntryFromModifier(mod, { target = null, origin = 'modifierEngine', component = null } = {}) {
  const value = Number(mod?.value);
  if (!Number.isFinite(value) || value === 0) return null;
  let type = String(mod?.type || 'untyped');
  let note = null;
  if (type === 'dexterityLoss') return null;
  if (type === 'restriction') {
    if (!mod.constrains) return null;
  } else if (!TYPES.has(type)) {
    note = `declared type '${type}' is not a ModifierTypes type; counted as untyped`;
    type = 'untyped';
  } else if (type === 'penalty' && value > 0) {
    note = 'positive value declared as a penalty; counted as untyped';
    type = 'untyped';
  } else if (!SIGNED_TYPES.has(type) && value < 0) {
    note = `negative '${type}' value; counted as untyped pending source verification`;
    type = 'untyped';
  }
  const sourceId = String(mod.sourceId || mod.source || mod.id || origin);
  const circumstance = type === 'circumstance'
    ? (mod.circumstance || `unidentified:${ModifierUtils.contributionKey({ ...mod, target }) ?? mod.id ?? sourceId}`)
    : null;
  return createLedgerEntry({
    sourceId,
    ruleId: mod.ruleId || null,
    sourceName: mod.sourceName || mod.label || sourceId,
    type, value, origin, circumstance, target,
    application: mod.application || null,
    instance: mod.instance || null,
    component,
    constrains: type === 'restriction' ? mod.constrains : null,
    note
  });
}

/**
 * Canonical contribution identity: source + published rule + target + application + effect instance. Two entries with the same key are
 * one contribution applied twice. Entries that differ in any part are distinct contributions (one species trait for two skills, one feat
 * with two independent modifiers, two legitimate instances). An entry without a ruleId has no mechanical identity: null, never merged.
 * Display names are never part of identity.
 * @param {object} e - ledger entry
 * @returns {string|null}
 */
export function contributionKey(e) {
  return ModifierUtils.contributionKey(e); // the one identity function, owned by the stacking authority
}

/**
 * The modifier records handed to the stacking authority. Every identity the authority may need travels with them: rule identity,
 * circumstance, target and the constrained component.
 * @param {object[]} entries - ledger entries (already free of duplicates)
 * @returns {object[]}
 */
export function toStackingModifiers(entries) {
  return entries.map((e, index) => ({
    id: `ledger:${index}`,
    sourceId: e.sourceId,
    sourceName: e.sourceName,
    ruleId: e.ruleId,
    circumstance: e.circumstance,
    target: e.target,
    application: e.application,
    instance: e.instance,
    constrains: e.constrains,
    type: e.type,
    value: e.value,
    enabled: true,
    index
  }));
}

/**
 * Resolve a ledger: identity, then one stacking pass, then constraints.
 * @param {object[]} entries - ledger entries (createLedgerEntry)
 * @returns {{ total: number, constraints: object[], entries: Array<object & { applied: boolean, suppressedBy: string|null,
 *   effectiveValue: number, cappedBy: string|null, role: 'additive'|'constraint' }> }}
 */
export function resolveSkillLedger(entries) {
  if (!Array.isArray(entries)) throw new TypeError('resolveSkillLedger: entries must be a list');
  const targets = new Set(entries.map((e) => e.target).filter((t) => t != null));
  if (targets.size > 1) throw new TypeError(`resolveSkillLedger: one ledger resolves one target; got ${[...targets].join(', ')}`);

  // Duplicate application of one contribution is removed BEFORE stacking (AUD-RQ-SKL-004): stacking rules never decide identity. One key
  // with different values, types, circumstances or components is a conflict, not a duplicate, and fails closed.
  const firstByKey = new Map();
  const duplicateOf = entries.map((e, index) => {
    const key = contributionKey(e);
    if (key == null) return null;
    const first = firstByKey.get(key);
    if (first == null) { firstByKey.set(key, index); return null; }
    const f = entries[first];
    if (f.type !== e.type || f.value !== e.value || f.circumstance !== e.circumstance || f.component !== e.component || f.constrains !== e.constrains) {
      throw new TypeError(`resolveSkillLedger: conflicting entries for one contribution (${e.sourceId} / ${e.ruleId})`);
    }
    return first;
  });

  const modifiers = toStackingModifiers(entries).filter((m) => duplicateOf[m.index] == null);
  const applied = ModifierUtils.resolveStacking(modifiers);
  const appliedIdx = new Set(applied.map((m) => m.index));
  // Explain each suppression: the applied entry that won, matched by circumstance for circumstance entries, else by same source first.
  const winnerFor = (e) => (e.type === 'circumstance' && applied.find((m) => m.type === e.type && m.circumstance === e.circumstance))
    || applied.find((m) => m.type === e.type && m.sourceId === e.sourceId) || applied.find((m) => m.type === e.type);

  // Constraints: every selected cap, applied as a minimum to the component it names.
  const caps = applied.filter((m) => m.type === 'restriction');
  const capFor = (e) => {
    let bound = null;
    for (const c of caps) if (e.component != null && c.constrains === e.component && (bound == null || c.value < bound.value)) bound = c;
    return bound && e.value > bound.value ? bound : null;
  };

  let total = 0;
  const resolved = entries.map((e, index) => {
    const role = e.type === 'restriction' ? 'constraint' : 'additive';
    if (duplicateOf[index] != null) return Object.freeze({ ...e, role, applied: false, suppressedBy: 'duplicate', effectiveValue: 0, cappedBy: null });
    const isApplied = appliedIdx.has(index);
    const winner = isApplied ? null : winnerFor(e);
    const base = { ...e, role, applied: isApplied, suppressedBy: isApplied ? null : (winner ? winner.sourceId : 'stacking') };
    if (role === 'constraint') return Object.freeze({ ...base, effectiveValue: 0, cappedBy: null });
    const cap = isApplied ? capFor(e) : null;
    const effectiveValue = !isApplied ? 0 : (cap ? cap.value : e.value);
    total += effectiveValue;
    return Object.freeze({ ...base, effectiveValue, cappedBy: cap ? cap.sourceId : null });
  });
  const constraints = resolved.filter((e) => e.role === 'constraint' && e.applied);
  return Object.freeze({ total, constraints: Object.freeze(constraints), entries: Object.freeze(resolved) });
}

/**
 * Resolve the total of one skill check: the actor's static contributions (DerivedCalculator `derived.skills[key].contributions`, plain
 * receipts) plus the contributions that exist only at roll time (situational feat bonuses, equipment hooks, class riders, the player's
 * custom modifier), stacked ONCE together. This is the single place a skill check's bonus is decided.
 * @param {object} args
 * @param {string} args.target - 'skill.<key>'
 * @param {object[]|null} args.staticContributions - derived receipts; when absent (no derived data), `fallbackTotal` is one untyped entry
 * @param {number} [args.fallbackTotal]
 * @param {object[]} [args.rollTime] - modifier-shaped contributions ({ sourceId, ruleId?, sourceName, type, value, origin? })
 * @returns {{ total: number, entries: object[], constraints: object[] }}
 */
export function resolveSkillCheckLedger({ target, staticContributions = null, fallbackTotal = 0, rollTime = [] } = {}) {
  const entries = [];
  if (Array.isArray(staticContributions)) {
    for (const c of staticContributions) {
      if (c.suppressedBy === 'duplicate') continue; // a duplicate receipt is not a second contribution
      entries.push(createLedgerEntry({ sourceId: c.sourceId, ruleId: c.ruleId ?? null, sourceName: c.sourceName, type: c.type, value: c.value,
        origin: c.origin ?? 'static', circumstance: c.circumstance ?? null, target, application: c.application ?? null, instance: c.instance ?? null,
        component: c.component ?? null, constrains: c.constrains ?? null, note: c.note ?? null }));
    }
  } else if (Number(fallbackTotal)) {
    entries.push(createLedgerEntry({ sourceId: 'derived-total', sourceName: 'Skill total', type: 'untyped', value: Number(fallbackTotal), origin: 'static', target }));
  }
  for (const mod of rollTime) {
    const e = ledgerEntryFromModifier(mod, { target, origin: mod?.origin ?? 'rollTime' });
    if (e) entries.push(e);
  }
  return resolveSkillLedger(entries);
}
