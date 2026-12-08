/**
 * Skill contribution ledger — Skill Engine V2, Stage B1 (pipeline steps 5–6).
 *
 * Owner decision OD-4 (2026-12-08): the canonical derived skill representation may carry a typed contribution ledger
 * alongside the final total. It is computed data, never persisted source data.
 *
 * One stacking pass over the whole ledger, delegated to the existing authority (ModifierUtils.resolveStacking with
 * ModifierTypes.STACKING_RULES). This module adds no stacking rule of its own; it only records, per entry, whether the
 * authority applied or suppressed it, so every total can be explained.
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
 * @param {string} data.sourceName - display label
 * @param {string} data.type       - ModifierTypes type
 * @param {number} data.value      - signed contribution
 * @param {string} [data.origin]   - which collector produced it (e.g. 'ability', 'training', 'modifierEngine', 'situational')
 * @param {Array<{fact:string, provenance:string}>} [data.facts] - context facts that made a conditional entry apply
 * @param {string} [data.circumstance] - the circumstance a circumstance-type entry arises from (required for that type)
 * @returns {Readonly<object>}
 */
export function createLedgerEntry({ sourceId, ruleId = null, sourceName, type, value, origin = 'static', facts = [], circumstance = null } = {}) {
  if (typeof sourceId !== 'string' || !sourceId) throw new TypeError('ledger entry: sourceId is required');
  if (!TYPES.has(type)) throw new TypeError(`ledger entry: '${type}' is not a ModifierTypes type`);
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new TypeError('ledger entry: value must be a finite number');
  // Signed semantics (AUD-RQ-SKL-004): penalties are negative; named bonus types are not. Untyped contributions stay signed (an ability
  // modifier can be negative). Restriction caps and dexterityLoss are not additive bonuses and are not sign-checked here.
  if (type === 'penalty' && value > 0) throw new TypeError('ledger entry: a penalty is not positive');
  if (!SIGNED_TYPES.has(type) && value < 0) throw new TypeError(`ledger entry: a negative '${type}' value is ambiguous; record an actual penalty as type 'penalty'`);
  if (type === 'circumstance' && (typeof circumstance !== 'string' || !circumstance)) throw new TypeError('ledger entry: a circumstance entry names its circumstance');
  if (type !== 'circumstance' && circumstance != null) throw new TypeError('ledger entry: circumstance is only used by circumstance entries');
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
    facts: Object.freeze(facts.map(f => Object.freeze({ fact: f.fact, provenance: f.provenance })))
  });
}

/**
 * Resolve a ledger with one stacking pass.
 * @param {object[]} entries - ledger entries (createLedgerEntry)
 * @returns {{ total: number, entries: Array<object & { applied: boolean, suppressedBy: string|null }> }}
 */
export function resolveSkillLedger(entries) {
  if (!Array.isArray(entries)) throw new TypeError('resolveSkillLedger: entries must be a list');
  // Duplicate application of one mechanical effect (same source + same published rule) is removed BEFORE stacking (AUD-RQ-SKL-004):
  // stacking rules never decide identity. An entry without a ruleId has no mechanical identity and is never merged. One identity with two
  // different values or types is a conflict, not a duplicate, and fails closed.
  const firstByIdentity = new Map();
  const duplicateOf = entries.map((e, index) => {
    if (!e.ruleId) return null;
    const id = `${e.sourceId}\u0000${e.ruleId}`;
    const first = firstByIdentity.get(id);
    if (first == null) { firstByIdentity.set(id, index); return null; }
    const f = entries[first];
    if (f.type !== e.type || f.value !== e.value || f.circumstance !== e.circumstance) {
      throw new TypeError(`resolveSkillLedger: conflicting entries for one mechanical identity (${e.sourceId} / ${e.ruleId})`);
    }
    return first;
  });
  // Adapt to the modifier shape the stacking authority reads; the index keeps entries distinct and traceable.
  const asModifiers = entries.map((e, index) => ({
    id: `ledger:${index}`,
    sourceId: e.sourceId,
    sourceName: e.sourceName,
    type: e.type,
    value: e.value,
    enabled: true,
    index
  })).filter((m) => duplicateOf[m.index] == null);
  const applied = ModifierUtils.resolveStacking(asModifiers);
  const appliedIdx = new Set(applied.map(m => m.index));
  // Explain each suppression: the applied entry of the same type (same source first, for same-source rules) that won.
  const winnerFor = (e) => applied.find(m => m.type === e.type && m.sourceId === e.sourceId) || applied.find(m => m.type === e.type);

  let total = 0;
  const resolved = entries.map((e, index) => {
    const isApplied = appliedIdx.has(index);
    if (isApplied) total += e.value;
    if (duplicateOf[index] != null) return Object.freeze({ ...e, applied: false, suppressedBy: 'duplicate' });
    const winner = isApplied ? null : winnerFor(e);
    return Object.freeze({
      ...e,
      applied: isApplied,
      suppressedBy: isApplied ? null : (winner ? winner.sourceId : 'stacking')
    });
  });
  return Object.freeze({ total, entries: Object.freeze(resolved) });
}
