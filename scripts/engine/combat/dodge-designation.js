/**
 * SWSE Core: Dodge designated-opponent record (ECG-025 part C).
 *
 *   Dodge (Core Rulebook p.84): "During your turn, you designate an opponent and receive a +1 dodge bonus to your Reflex Defense against attacks
 *   from that opponent. You can select a new opponent on any action."
 *   Slippery Maneuver (Scum and Villainy p.24): "You can apply the effects of the Dodge Feat against attacks made from two opponents."
 *
 * Defender-side record, same pattern as Familiar Foe's observer record (class-target-observation.js): it lives on the DEFENDER, keyed by
 * encounter, and nothing is written to derived defenses. The +1 itself is the Dodge feat's own contextual Reflex modifier, read by
 * DefenseCalculator.getContextualReflexBonus at attack time; this module only answers "is this attacker a designated opponent?".
 *
 * Hybrid policy: designation is a declared fact (player-declared or GM-confirmed). No canvas, token, target or running combat is required;
 * with no started combat the record is kept in the 'table' scope.
 * Owner ruling AUD-RQ-FEA-018 (2026-12-11): the designation is made on the defender's own turn (a new one may replace it with any action, no extra
 * action cost), stays in effect between turns until replaced or the encounter ends, and is NOT expired at the end of the owner's turn. When a started
 * combat reliably names another actor as the current combatant, a player-declared change fails closed; a GM-confirmed change is accepted (GM authority).
 */
import { observationIdentity } from '/systems/foundryvtt-swse/scripts/engine/combat/class-target-observation.js';

export const DODGE_FLAG_SCOPE = 'foundryvtt-swse';
export const DODGE_FLAG_KEY = 'dodgeDesignations';
export const DODGE_TABLE_SCOPE = 'table';
export const DODGE_SOURCES = Object.freeze(['player-declared', 'gm-confirmed']);

const arrayOf = (c) => Array.isArray(c) ? c : Array.isArray(c?.contents) ? c.contents : (c && typeof c[Symbol.iterator] === 'function' ? Array.from(c) : []);
const norm = (v) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');

function ownsFeat(actor, name) {
  const wanted = norm(name);
  return arrayOf(actor?.items).some((i) => i?.type === 'feat' && norm(i?.name) === wanted);
}

/** 0 without Dodge; 1 with Dodge; 2 with Dodge and Slippery Maneuver (Scum and Villainy p.24). */
export function dodgeDesignationCapacity(actor) {
  if (!ownsFeat(actor, 'Dodge')) return 0;
  return ownsFeat(actor, 'Slippery Maneuver') ? 2 : 1;
}

/** Encounter scope: the started combat's id, otherwise the table scope (no combat tracker is required). */
export function dodgeScopeKey(combat = globalThis.game?.combat) {
  return combat?.started === true && combat?.id ? String(combat.id) : DODGE_TABLE_SCOPE;
}

function readStore(actor) {
  const raw = actor?.flags?.[DODGE_FLAG_SCOPE]?.[DODGE_FLAG_KEY] ?? actor?.getFlag?.(DODGE_FLAG_SCOPE, DODGE_FLAG_KEY);
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
}

/** Designated opponents for this scope only; a record is ignored if the defender no longer owns Dodge or exceeds its capacity. */
export function activeDodgeDesignations(defender, combat = globalThis.game?.combat) {
  const capacity = dodgeDesignationCapacity(defender);
  if (!capacity) return [];
  const list = readStore(defender)[dodgeScopeKey(combat)];
  return (Array.isArray(list) ? list.filter((r) => r && r.targetId) : []).slice(0, capacity);
}

/** True when the attacker is one of the defender's declared Dodge opponents. Fails closed on any missing input. */
export function isDesignatedDodgeOpponent(defender, attacker, combat = globalThis.game?.combat) {
  const id = observationIdentity(attacker);
  if (!id || !defender) return false;
  return activeDodgeDesignations(defender, combat).some((r) => r.targetId === id);
}

/** Pure validation. The declared list REPLACES the scope's designations ("select a new opponent on any action"). */
export function planDodgeDesignation({ defender, opponents, source, combat = globalThis.game?.combat, isGM = globalThis.game?.user?.isGM === true } = {}) {
  const errors = [];
  const capacity = dodgeDesignationCapacity(defender);
  if (!defender) errors.push('A defending actor is required');
  else if (!capacity) errors.push('Dodge is not owned');
  if (!DODGE_SOURCES.includes(source)) errors.push('The designation must be declared by the player or confirmed by the GM');
  // a `gm-confirmed` source is authenticated by the acting user being a GM, never by the string alone (owner decision 2026-12-11)
  if (source === 'gm-confirmed' && isGM !== true) errors.push('Only a GM can confirm a designation');
  const turnActor = combat?.started === true ? combat?.combatant?.actor : null;
  const turnId = observationIdentity(turnActor);
  if (source === 'player-declared' && turnId && defender && turnId !== observationIdentity(defender)) errors.push('Dodge can be designated only on your own turn');
  const list = arrayOf(opponents);
  if (!list.length) errors.push('At least one opponent is required');
  if (capacity && list.length > capacity) errors.push(`Dodge allows ${capacity} designated opponent${capacity === 1 ? '' : 's'}`);
  const selfId = observationIdentity(defender);
  const seen = new Set();
  const records = [];
  for (const o of list) {
    const targetId = observationIdentity(o);
    if (!targetId) { errors.push('Every designated opponent needs an identity'); continue; }
    if (targetId === selfId) { errors.push('An actor cannot designate itself'); continue; }
    if (seen.has(targetId)) { errors.push('An opponent can be designated only once'); continue; }
    seen.add(targetId);
    records.push({ targetId, targetName: o?.name ?? '', source });
  }
  return errors.length ? { ok: false, errors, records: [], scope: dodgeScopeKey(combat) } : { ok: true, errors: [], records, scope: dodgeScopeKey(combat) };
}

async function engineOf(deps) {
  if (deps?.actorEngine) return deps.actorEngine;
  return (await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js')).ActorEngine;
}

/** Declare (replace) the designated opponents. Persisted through ActorEngine; nothing is written on a rejected plan. */
export async function designateDodgeOpponents({ defender, opponents, source, combat = globalThis.game?.combat, deps = {}, isGM = globalThis.game?.user?.isGM === true } = {}) {
  const plan = planDodgeDesignation({ defender, opponents, source, combat, isGM });
  if (!plan.ok) throw new Error(plan.errors.join('; '));
  const engine = await engineOf(deps);
  const store = { ...readStore(defender), [plan.scope]: plan.records };
  await engine.updateActorFlags(defender, DODGE_FLAG_SCOPE, DODGE_FLAG_KEY, store, { meta: { origin: 'dodge-designation' } });
  return { success: true, scope: plan.scope, records: plan.records };
}

export async function clearDodgeDesignations(defender, combat = globalThis.game?.combat, deps = {}) {
  const scope = dodgeScopeKey(combat);
  const store = readStore(defender);
  if (!(scope in store)) return false;
  const engine = await engineOf(deps);
  const next = { ...store };
  delete next[scope];
  if (Object.keys(next).length) await engine.updateActorFlags(defender, DODGE_FLAG_SCOPE, DODGE_FLAG_KEY, next, { meta: { origin: 'dodge-designation-clear' } });
  else await engine.unsetActorFlag(defender, DODGE_FLAG_SCOPE, DODGE_FLAG_KEY, { meta: { origin: 'dodge-designation-clear' } });
  return true;
}
