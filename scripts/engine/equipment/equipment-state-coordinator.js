/**
 * Equipment state coordinator -- LOCAL EXECUTION FOUNDATION (E4-C1 WP3-A; owner context FC-002; NOT CONVERGED).
 *
 * The one writer of `system.weaponPosture`, `system.weaponOccupancy` and the posture-relevant grip choice (`flags.foundryvtt-swse.fireState.wielded`).
 * Callers submit an INTENT (stow / equip / ready with EXPLICIT appendages and grip); they never submit field updates. The coordinator creates no
 * game rule: physical occupancy, grips, species permissions and effective posture come from the E3 resolvers through the equipment-state reader,
 * the draw/holster action cost from resolveActionCost(), the spend from ActionEconomyConsumption. It never stows, selects hands or reassigns a
 * weapon on its own; a conflict or a missing choice is reported and nothing is written.
 *
 * Execution authority: an explicit LOCAL context only. GM_LOCAL_CONTEXT needs `game.user.isGM`. OWNER_LOCAL_CONTEXT (FC-002) lets a non-GM
 * client change posture of weapons on an actor the authenticated `game.user` OWNS (the actor must grant that user OWNER permission; Foundry also
 * enforces ownership on every document write). Without a context the outcome is NO_AUTHORITATIVE_EXECUTOR; a GM context on a non-GM client is
 * REJECTED_NOT_GM; an owner context for a non-owner is REJECTED_NOT_OWNER. A request carries no requester identity (unsupported fields are
 * refused) and there is no socket handler. Journal reconciliation and recovery stay GM-only. Independent clients and direct document edits remain
 * possible sources of races that this module can detect after the fact but cannot prevent; per-actor serialization is process-local.
 *
 * Pipeline (one actor at a time, FIFO): read -> resolve -> plan (hypothetical overlay through the SAME reader) -> require confirmation (the
 * caller echoes the plan digest) -> re-read and reject a changed plan (STALE_STATE) -> validate the exact field changes -> journal PREPARED ->
 * field-scoped Item update through ActorEngine -> verify persisted values -> journal APPLIED -> spend the action (existing authority, request id
 * in its metadata) -> journal FINALIZED. Readiness of the affected Items is withheld by the reader while the journal entry is unresolved, so a
 * write whose spend or finalization did not complete is never a free draw. Compensation is field-scoped, conditional (read-compare-restore, NOT an
 * atomic compare-and-swap) and never restores a path that no longer holds the planned value; ActionEconomyPersistence.undoLast() is never used.
 */
import { readActorEquipmentState } from '/systems/foundryvtt-swse/scripts/engine/equipment/equipment-state-reader.js';
import { loadActorSpeciesProfile } from '/systems/foundryvtt-swse/scripts/engine/equipment/species-evidence-adapter.js';
import { resolveDroidRulesProfile } from '/systems/foundryvtt-swse/scripts/domain/droids/droid-rules-profile.js';
import { fingerprintIntent, canonicalize } from '/systems/foundryvtt-swse/scripts/engine/equipment/intent-fingerprint.js';
import {
  readJournal, toStored, persistedAsWritten, proposeJournalRecovery, addPreparedEntry, transitionEntry, annotateEntry, classifyTransaction, findEntry, isUnresolved, JournalError, JOURNAL_STATUS, TXN_PHASE,
} from '/systems/foundryvtt-swse/scripts/engine/equipment/equipment-transaction-journal.js';
import { validateWeaponRecord, validateWeaponRecordTransition, WEAPON_RECORD_STATUS, WEAPON_OCCUPANCY_SCHEMA_VERSION } from '/systems/foundryvtt-swse/scripts/engine/equipment/weapon-record-invariants.js';
import { EQUIPMENT_POSTURE } from '/systems/foundryvtt-swse/scripts/engine/equipment/equipment-posture.js';
import { readFireState, planWielding } from '/systems/foundryvtt-swse/scripts/engine/combat/fire-state-store.js';

/** The explicit local GM execution context. A request is executed only when this exact object is supplied. */
export const GM_LOCAL_CONTEXT = Object.freeze({ kind: 'gm-local-execution', remote: false });
/**
 * FC-002: the owner-local execution context. A non-GM user may change posture of weapons on an actor they OWN, from their own client. Identity is
 * never taken from the request: the user is Foundry's authenticated `game.user` (Foundry also enforces document ownership on every write), and
 * the actor must grant that user OWNER permission. Journal reconciliation and recovery stay GM-only.
 */
export const OWNER_LOCAL_CONTEXT = Object.freeze({ kind: 'owner-local-execution', remote: false });
export const INTENT_TYPES = Object.freeze(['stow', 'equip', 'ready', 'ready-ignite']);
export const GRIPS = Object.freeze(['one-handed', 'two-handed']);
/** Field paths the coordinator may write on a weapon Item. Nothing else is ever sent. */
export const OWNED_PATHS = Object.freeze(['system.weaponPosture', 'system.weaponOccupancy', 'flags.foundryvtt-swse.fireState.wielded', 'flags.foundryvtt-swse.fireState.v']);
/**
 * Activation fields written ONLY by the combined `ready-ignite` intent (the published single-Swift Draw & Ignite). They are included in the same
 * journaled, verified, spend-last transaction as the posture record because igniting a drawn blade and drawing it are one action: two separately
 * committed transactions could leave a free ignition or a double spend. They mirror exactly what InventoryEngine.setActivated writes when it ignites
 * a lightsaber (activation flag, the legacy `active` mirror when present, and the emit-light/blade-color flags the light sync consumes).
 */
export const IGNITE_PATHS = Object.freeze(['system.activated', 'system.active', 'flags.foundryvtt-swse.emitLight', 'flags.foundryvtt-swse.bladeColor']);
export const COMBINED_DRAW_IGNITE_ACTION_ID = 'drawAndIgniteLightsaber';

export const OUTCOME = Object.freeze({
  COMMITTED: 'COMMITTED',
  DUPLICATE_REPLAYED: 'DUPLICATE_REPLAYED',
  DUPLICATE_UNRESOLVED: 'DUPLICATE_UNRESOLVED',
  REQUEST_ID_CONFLICT: 'REQUEST_ID_CONFLICT',
  PLANNED: 'PLANNED',
  CONFIRMATION_REQUIRED: 'CONFIRMATION_REQUIRED',
  CHOICE_REQUIRED: 'CHOICE_REQUIRED',
  CONFLICT_UNRESOLVED: 'CONFLICT_UNRESOLVED',
  NOT_ESTABLISHED: 'NOT_ESTABLISHED',
  NO_CHANGE: 'NO_CHANGE',
  DEFERRED_RULES_REVIEW: 'DEFERRED_RULES_REVIEW',
  REJECTED_PRECONDITION: 'REJECTED_PRECONDITION',
  REJECTED_NOT_GM: 'REJECTED_NOT_GM',
  REJECTED_NOT_OWNER: 'REJECTED_NOT_OWNER',
  NO_AUTHORITATIVE_EXECUTOR: 'NO_AUTHORITATIVE_EXECUTOR',
  STALE_STATE: 'STALE_STATE',
  UNRESOLVED_TRANSACTION: 'UNRESOLVED_TRANSACTION',
  JOURNAL_WRITE_FAILED: 'JOURNAL_WRITE_FAILED',
  FAILED_NOT_APPLIED: 'FAILED_NOT_APPLIED',
  FAILED_COMPENSATED: 'FAILED_COMPENSATED',
  FAILED_PARTIAL: 'FAILED_PARTIAL',
  UNRESOLVED_JOURNAL: 'UNRESOLVED_JOURNAL',
  UNRESOLVED_FINALIZE: 'UNRESOLVED_FINALIZE',
  INDETERMINATE: 'INDETERMINATE',
  // WP3-B: the executor's fence (lease/epoch) failed before a mutation step; it stopped and wrote nothing further (the journal may stay unresolved)
  EXECUTOR_FENCED: 'EXECUTOR_FENCED',
});

/** Decision register id for the unspecified EQUIPPED <-> READIED action cost (docs/audits/swse-rules-decisions-pending.md). */
export const DEFERRED_DECISION_ID = 'EQ-001';

/** Codes: INVALID_REQUEST, INVALID_INTENT, UNSUPPORTED_FIELD, INVALID_ACTOR, INVALID_DEPS. */
export class EquipmentIntentError extends Error {
  constructor(code, detail) {
    super(`${code}: ${detail}`);
    this.name = 'EquipmentIntentError';
    this.code = code;
  }
}

const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const nonEmpty = (v) => typeof v === 'string' && v.length > 0;
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const issue = (code, severity, message, details = {}) => ({ code, severity, message, details });
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const sameValue = (a, b) => (a === undefined || b === undefined) ? a === b : canonicalize(a) === canonicalize(b);
const HEX64 = /^[0-9a-f]{64}$/;

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) deepFreeze(value[key]);
  }
  return value;
}

function getPath(obj, path) {
  let node = obj;
  for (const part of path.split('.')) {
    if (node === null || node === undefined || (typeof node !== 'object' && typeof node !== 'function')) return undefined;
    node = node[part];
  }
  return node;
}
const deletionPath = (path) => { const i = path.lastIndexOf('.'); return `${path.slice(0, i)}.-=${path.slice(i + 1)}`; };

// ------------------------------------------------------------------------------------------------------------------ intent validation
const INTENT_KEYS = { stow: ['type', 'itemId'], equip: ['type', 'itemId', 'purpose', 'appendageIds'], ready: ['type', 'itemId', 'appendageIds', 'grip'], 'ready-ignite': ['type', 'itemId', 'appendageIds', 'grip'] };

/** Validate and normalize an intent. Requester identity is NOT part of an intent: any unsupported field is refused. */
export function validateIntent(intent) {
  if (!isPlain(intent)) throw new EquipmentIntentError('INVALID_INTENT', 'intent must be an object');
  if (!INTENT_TYPES.includes(intent.type)) throw new EquipmentIntentError('INVALID_INTENT', `intent.type must be one of ${INTENT_TYPES.join(', ')}`);
  const extra = Object.keys(intent).filter((k) => !INTENT_KEYS[intent.type].includes(k));
  if (extra.length) throw new EquipmentIntentError('UNSUPPORTED_FIELD', `unsupported intent field(s): ${extra.sort().join(', ')} (no requester identity, field updates or hand selection rules are accepted)`);
  if (!nonEmpty(intent.itemId)) throw new EquipmentIntentError('INVALID_INTENT', 'intent.itemId must be a non-empty string');
  const out = { type: intent.type, itemId: intent.itemId };
  if (has(intent, 'appendageIds') && intent.appendageIds !== undefined) {
    if (!Array.isArray(intent.appendageIds) || !intent.appendageIds.length || !intent.appendageIds.every((id) => nonEmpty(id) && id.trim() === id) || new Set(intent.appendageIds).size !== intent.appendageIds.length) {
      throw new EquipmentIntentError('INVALID_INTENT', 'intent.appendageIds must be a non-empty array of distinct, non-empty strings');
    }
    out.appendageIds = [...intent.appendageIds];
  }
  if (intent.type === 'equip' && has(intent, 'purpose') && intent.purpose !== undefined) {
    if (!['hold', 'wield'].includes(intent.purpose)) throw new EquipmentIntentError('INVALID_INTENT', "intent.purpose must be 'hold' or 'wield'");
    out.purpose = intent.purpose;
  }
  if ((intent.type === 'ready' || intent.type === 'ready-ignite') && has(intent, 'grip') && intent.grip !== undefined) {
    if (!GRIPS.includes(intent.grip)) throw new EquipmentIntentError('INVALID_INTENT', `intent.grip must be one of ${GRIPS.join(', ')}`);
    out.grip = intent.grip;
  }
  return out;
}

// ------------------------------------------------------------------------------------------------------------------ dependencies
async function defaultWriteItems(actor, updates) {
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  return ActorEngine.updateOwnedItems(actor, updates, { meta: { guardKey: 'EquipmentStateCoordinator.items' } });
}
async function defaultWriteJournal(actor, stored) {
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  await ActorEngine.updateActor(actor, { 'flags.foundryvtt-swse.equipmentTxn': stored }, { meta: { guardKey: 'EquipmentStateCoordinator.journal' } });
  // a journal that does not read back as written is a failed write, not a recorded phase
  if (!persistedAsWritten(actor.flags?.['foundryvtt-swse']?.equipmentTxn, stored)) throw new JournalError('JOURNAL_NOT_PERSISTED', 'the persisted equipment journal does not read back as written');
}
async function defaultWriteRecovery(actor, stored, backup) {
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  await ActorEngine.updateActor(actor, { 'flags.foundryvtt-swse.equipmentTxn': stored, 'flags.foundryvtt-swse.equipmentTxnRecovery': backup }, { meta: { guardKey: 'EquipmentStateCoordinator.journalRecovery' } });
}
async function defaultResolveActionCost(actor, item, direction) {
  const { resolveActionCost } = await import('/systems/foundryvtt-swse/scripts/engine/feats/action-speed-runtime-patches.js');
  const mutation = resolveActionCost(actor, 'drawOrHolsterWeapon', { workflowValidated: true, weaponId: item.id, direction });
  // Draw/holster is a Move Action (Core Rulebook); a feat mutation (Quick Draw: Swift) overrides it. Same default the former InventoryEngine path used.
  return mutation?.mutatedActionCost ?? mutation?.baseActionCost ?? 'move';
}
async function defaultSpendAction(actor, actionType, metadata) {
  const { ActionEconomyConsumption } = await import('/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-consumption.js');
  return ActionEconomyConsumption.spend(actor, actionType, metadata, { notify: true });
}
async function defaultSpendMarkerPresent(actor, requestId) {
  const combatId = globalThis.game?.combat?.id ?? null;
  if (!combatId) return false; // out of combat the existing authority records nothing
  const { ActionEconomyPersistence } = await import('/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-persistence.js');
  const history = ActionEconomyPersistence.getTurnState(actor, combatId)?.history;
  return Array.isArray(history) && history.some((h) => h?.metadata?.requestId === requestId);
}
async function defaultResolveCombinedDrawIgnite(actor, item) {
  // the existing combined-action authority: the Quick Draw action-speed mutation's combined effect (its feat prerequisite is filtered by the
  // authority itself) names the action and its cost. The sheet view model reads the same effect to offer the action.
  const { resolveActionCost } = await import('/systems/foundryvtt-swse/scripts/engine/feats/action-speed-runtime-patches.js');
  const mutation = resolveActionCost(actor, 'drawOrHolsterWeapon', { workflowValidated: true, weaponId: item.id, direction: 'draw' });
  const effect = (Array.isArray(mutation?.combinedEffects) ? mutation.combinedEffects : []).find((e) => e?.actionId === COMBINED_DRAW_IGNITE_ACTION_ID);
  return effect ? { available: true, actionType: effect.actionCost ?? null } : { available: false, actionType: null };
}
async function defaultResolveBladeColor(actor, item) {
  const { WeaponVisualProfileResolver } = await import('/systems/foundryvtt-swse/scripts/engine/visuals/weapon-visual-profile-resolver.js');
  return WeaponVisualProfileResolver.resolve(item, { actor })?.bladeColor ?? null;
}
async function defaultIsLightsaber(item) {
  const { WeaponVisualProfileResolver } = await import('/systems/foundryvtt-swse/scripts/engine/visuals/weapon-visual-profile-resolver.js');
  return WeaponVisualProfileResolver.isLightsaber(item) === true;
}

function readDeps(deps) {
  if (deps === undefined || deps === null) return {};
  if (!isPlain(deps)) throw new EquipmentIntentError('INVALID_DEPS', 'deps must be an object');
  for (const k of ['writeItems', 'writeJournal', 'writeRecovery', 'resolveActionCost', 'spendAction', 'spendMarkerPresent', 'isLightsaber', 'resolveCombinedDrawIgnite', 'resolveBladeColor', 'isGm', 'currentUser', 'loadSpecies', 'readOwnedPaths', 'now', 'currentUserId']) {
    if (deps[k] !== undefined && typeof deps[k] !== 'function') throw new EquipmentIntentError('INVALID_DEPS', `deps.${k} must be a function`);
  }
  if (deps.ledger !== undefined && !(deps.ledger instanceof Map)) throw new EquipmentIntentError('INVALID_DEPS', 'deps.ledger must be a Map');
  if (deps.reader !== undefined && !isPlain(deps.reader)) throw new EquipmentIntentError('INVALID_DEPS', 'deps.reader must be an object of reader deps');
  if (deps.fence !== undefined && typeof deps.fence !== 'function') throw new EquipmentIntentError('INVALID_DEPS', 'deps.fence must be a function');
  if (deps.executor !== undefined && !(isPlain(deps.executor) && nonEmpty(deps.executor.userId) && Number.isInteger(deps.executor.epoch))) throw new EquipmentIntentError('INVALID_DEPS', 'deps.executor must be { userId, epoch }');
  return deps;
}

const itemOf = (actor, id) => {
  if (typeof actor.items?.get === 'function') { const hit = actor.items.get(id); if (hit) return hit; }
  return Array.from(actor.items ?? []).find((i) => i?.id === id) ?? null;
};

// ------------------------------------------------------------------------------------------------------------------ evidence + planning
async function gather(actor, deps, readerExtra = {}) {
  const species = await (deps.loadSpecies ?? loadActorSpeciesProfile)(actor);
  const state = readActorEquipmentState(actor, {
    ...(deps.reader ?? {}),
    ...(species?.status === 'resolved' ? { resolveSpeciesProfile: () => species.profile } : {}),
    ...readerExtra,
  });
  return { species, state };
}

function basisOf(actor, state, species) {
  return fingerprintIntent(clone({
    weapons: state.weapons.map((w) => {
      const item = itemOf(actor, w.itemId);
      const fs = item ? readFireState(item) : null;
      return { id: w.itemId, record: w.record.status, posture: w.record.posture ?? null, occupancy: w.record.occupancy ?? null, wielded: fs?.wielded ?? null, activated: item?.system?.activated ?? null, gates: w.gates.map((g) => g.code) };
    }),
    anatomy: { status: state.anatomy.status, kind: state.anatomy.anatomyKind, appendages: state.anatomy.appendages.map((a) => ({ id: a.id, state: a.functionalState, caps: a.capabilities })) },
    species: { status: species?.status ?? 'unavailable', name: species?.evidence?.speciesName ?? null, variantId: species?.evidence?.variantId ?? null },
    journal: state.transactions,
  }));
}

const planResult = (status, extra = {}) => deepFreeze({ status, intentDigest: null, basisDigest: null, planDigest: null, itemWrites: [], action: null, choices: [], conflicts: [], issues: [], hypothetical: null, ...extra });

async function buildPlan(actor, intent, deps, requestIntentDigest) {
  const { species, state } = await gather(actor, deps);
  const intentDigest = requestIntentDigest;
  const basisDigest = basisOf(actor, state, species);
  const base = { intentDigest, basisDigest };
  const reject = (code, message, details = {}) => planResult(OUTCOME.REJECTED_PRECONDITION, { ...base, issues: [issue(code, 'blocking', message, { itemId: intent.itemId, ...details })] });

  const entry = state.weapons.find((w) => w.itemId === intent.itemId);
  const item = itemOf(actor, intent.itemId);
  if (!entry || !item) return reject('not-a-weapon-of-this-actor', 'The intent names no weapon Item of this actor.');
  if (entry.pending) return reject('weapon-identity-uncertified', 'Natural and integrated weapons have no certified Item identity; the coordinator does not manage their posture.', { kind: entry.pending.kind });
  if (state.transactions.journalStatus === JOURNAL_STATUS.INVALID) return reject('equipment-journal-unreadable', 'The equipment transaction journal is malformed; no new transaction may start.');
  if (entry.gates.some((g) => g.code === 'unresolved-equipment-transaction')) return planResult(OUTCOME.UNRESOLVED_TRANSACTION, { ...base, issues: [issue('unresolved-equipment-transaction', 'blocking', 'An earlier transaction covering this weapon is unresolved; it must be reconciled before another change.', { itemId: intent.itemId, transactions: entry.gates.find((g) => g.code === 'unresolved-equipment-transaction').details.transactions })] });
  if (entry.record.status === WEAPON_RECORD_STATUS.INVALID) return reject('weapon-record-invalid', 'The weapon record is malformed. It is never silently replaced; an explicit repair is a separate, unauthorized operation.');

  const currentPosture = entry.record.status === WEAPON_RECORD_STATUS.VALID ? entry.record.posture : null;
  const ignite = intent.type === 'ready-ignite';
  const kind = ignite ? 'ready' : intent.type;
  const targetPosture = kind === 'stow' ? EQUIPMENT_POSTURE.STOWED : kind === 'equip' ? EQUIPMENT_POSTURE.EQUIPPED : EQUIPMENT_POSTURE.READIED;
  let combined = null;
  if (ignite) {
    // Draw & Ignite is a DRAW (from STOWED) plus an ignition, priced as the combined feat action. Activation stays distinct from posture:
    // a weapon that is already drawn is ignited through the plain activation path, never through this intent.
    if (!(await (deps.isLightsaber ?? defaultIsLightsaber)(item))) return reject('not-a-lightsaber', 'Draw & Ignite applies to lightsabers only.');
    if (item.system?.activated === true || item.system?.active === true) return reject('already-activated', 'The lightsaber is already activated; there is nothing to ignite.');
    if (currentPosture !== EQUIPMENT_POSTURE.STOWED) return reject('combined-action-requires-stowed-weapon', 'Draw & Ignite draws a STOWED weapon; a weapon that is already drawn is activated through the ordinary activation action.', { posture: currentPosture });
    combined = await (deps.resolveCombinedDrawIgnite ?? defaultResolveCombinedDrawIgnite)(actor, item);
    if (!combined?.available || !nonEmpty(combined.actionType)) return reject('combined-action-not-available', 'The combined Draw & Ignite action is not available to this actor (Quick Draw and Weapon Proficiency (Lightsabers) are required); no cost is assumed.');
  }
  if (currentPosture === null && targetPosture !== EQUIPMENT_POSTURE.STOWED) return reject('weapon-record-absent', 'The weapon has no record. It must first be initialized explicitly with a stow intent; no posture is assumed.');
  if (currentPosture && currentPosture !== EQUIPMENT_POSTURE.STOWED && targetPosture !== EQUIPMENT_POSTURE.STOWED) {
    return planResult(OUTCOME.DEFERRED_RULES_REVIEW, { ...base, issues: [issue('equipped-readied-transition-cost-unspecified', 'blocking', `Changing a drawn weapon between EQUIPPED, READIED or other appendages has no established action cost. Decision ${DEFERRED_DECISION_ID} is deferred for rules review; nothing is written.`, { decisionId: DEFERRED_DECISION_ID, from: currentPosture, to: targetPosture })] });
  }

  // explicit target record (no hand is chosen here: the caller names the appendages)
  const choices = [];
  let targetRecord;
  let grip = null;
  if (targetPosture === EQUIPMENT_POSTURE.STOWED) targetRecord = { weaponPosture: 'STOWED', weaponOccupancy: { schemaVersion: WEAPON_OCCUPANCY_SCHEMA_VERSION, purpose: null, appendageIds: [] } };
  else {
    const purpose = kind === 'ready' ? 'wield' : intent.purpose;
    if (!purpose) choices.push({ id: 'purpose', options: ['hold', 'wield'] });
    if (!intent.appendageIds) choices.push({ id: 'appendageIds', options: state.anatomy.appendages.map((a) => ({ id: a.id, functionalState: a.functionalState })) });
    if (kind === 'ready') { grip = intent.grip ?? null; if (!grip) choices.push({ id: 'grip', options: [...GRIPS] }); }
    if (choices.length) return planResult(OUTCOME.CHOICE_REQUIRED, { ...base, choices, issues: [issue('explicit-choice-required', 'info', 'The coordinator never selects appendages, a purpose or a grip; the caller must supply them.', { itemId: intent.itemId })] });
    targetRecord = { weaponPosture: targetPosture, weaponOccupancy: { schemaVersion: WEAPON_OCCUPANCY_SCHEMA_VERSION, purpose, appendageIds: [...intent.appendageIds] } };
  }

  const currentRecord = { weaponPosture: item.system?.weaponPosture, weaponOccupancy: clone(item.system?.weaponOccupancy) };
  const transition = validateWeaponRecordTransition(currentRecord, targetRecord);
  if (!transition.allowed) return planResult(OUTCOME.REJECTED_PRECONDITION, { ...base, issues: transition.issues });
  if (currentPosture === targetPosture && !transition.changed && (!grip || readFireState(item)?.wielded === grip)) return planResult(OUTCOME.NO_CHANGE, { ...base, issues: [issue('no-change', 'info', 'The weapon already holds the requested record.', { itemId: intent.itemId })] });

  // preserved activation rule: a lit lightsaber is not stowed (existing InventoryEngine behavior); detection stays with the visual-profile authority
  const direction = currentPosture === EQUIPMENT_POSTURE.STOWED && targetPosture !== EQUIPMENT_POSTURE.STOWED ? 'draw' : currentPosture && currentPosture !== EQUIPMENT_POSTURE.STOWED && targetPosture === EQUIPMENT_POSTURE.STOWED ? 'holster' : null;
  if (direction === 'holster' && item.system?.activated === true && await (deps.isLightsaber ?? defaultIsLightsaber)(item)) return reject('deactivate-before-stowing', 'An activated lightsaber must be deactivated before it is stowed.');
  let action = { required: false, actionType: null, direction: null };
  if (ignite) action = { required: true, actionType: combined.actionType, direction: 'draw' };
  else if (direction) {
    const actionType = await (deps.resolveActionCost ?? defaultResolveActionCost)(actor, item, direction);
    if (!nonEmpty(actionType)) return reject('action-cost-unavailable', 'The existing action-cost authority returned no cost; none is assumed.', { direction });
    action = { required: true, actionType, direction };
  }

  // Evidence contract. A posture that holds appendages is established only from certified anatomy; stowing needs none.
  //  - Contradictory Droid classification fails closed (never treated as either kind).
  //  - An actor that follows Droid rules (the Droid rules profile decides, an NPC-type Droid Follower included) has no biological species: its
  //    anatomy is the confirmed installed-component evidence, which the reader and the anatomy/occupancy/grip authorities certify (an unresolved
  //    appendage or unknown capability still yields no posture). It is exempt from species evidence only, nothing else.
  //  - Every other actor must still present resolved species evidence: without it the anatomy resolver would apply its provisional two-arm default.
  const droidProfile = resolveDroidRulesProfile(actor);
  if (droidProfile.confidence === 'CONTRADICTORY' && targetPosture !== EQUIPMENT_POSTURE.STOWED) {
    return planResult(OUTCOME.NOT_ESTABLISHED, { ...base, issues: [issue('droid-classification-contradictory', 'blocking', 'The actor carries contradictory Droid classification evidence, so neither biological nor Droid anatomy is certified and nothing is written.', { droid: droidProfile.droidRules.evidence, notDroid: droidProfile.droidRules.conflicting })] });
  }
  const speciesRequired = droidProfile.droidRules.isDroid !== true;
  if (speciesRequired && species.status !== 'resolved' && targetPosture !== EQUIPMENT_POSTURE.STOWED) {
    return planResult(OUTCOME.NOT_ESTABLISHED, { ...base, issues: [issue('species-evidence-unavailable', 'blocking', 'The actor\'s species evidence could not be obtained from the registry authorities, so no appendage is certified and nothing is written.', { itemId: intent.itemId, reason: species.reason })] });
  }

  // hypothetical evaluation through the SAME reader, with the proposed record/grip overlaid (planning only; nothing persisted)
  const overlay = { [intent.itemId]: { system: targetRecord, ...(grip ? { fireState: { wielded: grip } } : {}) } };
  const hyp = (await gather(actor, deps, { overlay, evaluatePendingTransactions: false })).state;
  const hypEntry = hyp.weapons.find((w) => w.itemId === intent.itemId);
  const hypothetical = { status: hypEntry.status, effectivePosture: hypEntry.effectivePosture, gates: hypEntry.gates.map((g) => g.code) };
  const issues = [...transition.issues];
  const otherChanged = state.weapons.filter((w) => w.itemId !== intent.itemId && w.effectivePosture && hyp.weapons.find((x) => x.itemId === w.itemId)?.effectivePosture !== w.effectivePosture).map((w) => w.itemId);
  const newConflicts = hyp.conflicts.filter((c) => !state.conflicts.some((o) => canonicalize(o) === canonicalize(c)));
  const targetEstablished = hypEntry.status === 'established' && hypEntry.effectivePosture === targetPosture;
  if (newConflicts.length || (targetEstablished && otherChanged.length) || hyp.occupancyEvidence.uncertainCollisions.some((c) => c.itemId === intent.itemId)) {
    return planResult(OUTCOME.CONFLICT_UNRESOLVED, { ...base, conflicts: [...newConflicts, ...hyp.occupancyEvidence.uncertainCollisions.filter((c) => c.itemId === intent.itemId).map((c) => ({ kind: 'uncertain', ...c }))], hypothetical, issues: [issue('conflict-requires-explicit-resolution', 'blocking', 'The change would collide with another weapon\'s appendages or change another weapon\'s state. Nothing is stowed, moved or reassigned automatically; the caller must submit explicit intents.', { itemId: intent.itemId, affectedItemIds: otherChanged })] });
  }
  if (hypEntry.status !== 'established' || hypEntry.effectivePosture !== targetPosture) {
    const reasons = [...(hypEntry.effective?.issues ?? []), ...hypEntry.issues].filter((i) => i.severity !== 'info').map((i) => i.code);
    if (speciesRequired && species.status !== 'resolved' && targetPosture !== EQUIPMENT_POSTURE.STOWED) reasons.push(`species-evidence-unavailable:${species.reason}`);
    return planResult(OUTCOME.NOT_ESTABLISHED, { ...base, hypothetical, issues: [issue('target-posture-not-established', 'blocking', 'The canonical resolvers do not establish the requested posture for this explicit configuration; nothing is written.', { itemId: intent.itemId, reasons: [...new Set(reasons)].sort() })] });
  }

  // exact owned-field changes with their current values (journal before-values)
  const set = { 'system.weaponPosture': targetRecord.weaponPosture, 'system.weaponOccupancy': targetRecord.weaponOccupancy };
  if (grip) {
    // the hands choice is a FireStateStore operating-state rule; the plan builder validates it and names the exact fields. This module writes them.
    const wielding = planWielding(item, grip);
    if (!wielding.ok) return reject('invalid-grip', 'FireStateStore does not accept this hands choice.', { grip });
    Object.assign(set, wielding.patch);
  }
  if (ignite) {
    set['system.activated'] = true;
    // the legacy `active` mirror is kept in step only where the Item already carries it (same rule as InventoryEngine.setActivated)
    if (item.system?.active !== undefined) set['system.active'] = true;
    set['flags.foundryvtt-swse.emitLight'] = true;
    set['flags.foundryvtt-swse.bladeColor'] = await (deps.resolveBladeColor ?? defaultResolveBladeColor)(actor, item);
  }
  const before = {}; const beforeAbsent = [];
  for (const p of Object.keys(set)) { const v = getPath(item, p); if (v === undefined) beforeAbsent.push(p); else before[p] = clone(v); }
  const itemWrites = [{ id: intent.itemId, set: clone(set), before, beforeAbsent }];
  const planDigest = fingerprintIntent(clone({ intentDigest, basisDigest, itemWrites, action }));
  return planResult(OUTCOME.PLANNED, { ...base, planDigest, itemWrites, action, hypothetical, issues });
}

/**
 * Read-only plan for an intent. The returned `planDigest` is what a caller echoes back as its confirmation. Never writes, never spends.
 * @returns {Promise<object>} frozen plan: { status, intentDigest, basisDigest, planDigest, itemWrites, action, choices, conflicts, issues, hypothetical }
 */
export async function planEquipmentIntent(actor, intent, deps) {
  if (!actor || typeof actor !== 'object') throw new EquipmentIntentError('INVALID_ACTOR', 'actor must be an Actor-like object');
  const d = readDeps(deps);
  const normalized = validateIntent(intent);
  return buildPlan(actor, normalized, d, fingerprintIntent({ schema: 1, actorId: actor.id ?? null, intent: normalized }));
}

// ------------------------------------------------------------------------------------------------------------------ execution
const queues = new Map();
function enqueue(actorId, task) {
  const key = String(actorId ?? '');
  const tail = queues.get(key) ?? Promise.resolve();
  const run = tail.catch(() => {}).then(task);
  const guard = run.catch(() => {});
  queues.set(key, guard);
  guard.then(() => { if (queues.get(key) === guard) queues.delete(key); });
  return run;
}

const defaultLedger = new Map();
const LEDGER_MAX = 256;
function remember(ledger, requestId, intentDigest, outcome) {
  ledger.set(requestId, { intentDigest, outcome });
  while (ledger.size > LEDGER_MAX) ledger.delete(ledger.keys().next().value);
}

const outcomeOf = (status, ctx, extra = {}) => deepFreeze({ status, requestId: ctx.requestId, intentDigest: ctx.intentDigest, planDigest: ctx.planDigest ?? null, phase: ctx.phase ?? null, verified: false, finalized: false, issues: [], ...extra });

async function observe(actor, entry, deps) {
  const reader = deps.readOwnedPaths ?? ((a, id, paths) => { const it = itemOf(a, id); return it ? Object.fromEntries(paths.map((p) => [p, getPath(it, p)])) : null; });
  const observed = {};
  for (const it of entry.items) observed[it.id] = await reader(actor, it.id, Object.keys(it.target)) ?? undefined;
  return observed;
}

async function markerPresent(actor, requestId, deps) {
  try { return !!(await (deps.spendMarkerPresent ?? defaultSpendMarkerPresent)(actor, requestId)); } catch { return null; }
}

/** Conditional, field-scoped compensation: restore a path only if it still holds the planned value. NOT an atomic compare-and-swap. */
async function compensate(actor, entry, deps) {
  const restore = []; const skippedConcurrentPaths = []; const unrestoredPaths = []; const restoredPaths = [];
  const observed = await observe(actor, entry, deps);
  for (const it of entry.items) {
    const obs = observed[it.id];
    for (const p of Object.keys(it.target)) {
      const cur = obs?.[p];
      const wasAbsent = !has(it.before, p);
      const beforeVal = wasAbsent ? undefined : it.before[p];
      if (!obs) { unrestoredPaths.push(`${it.id}:${p}`); continue; }
      if (sameValue(cur, it.target[p])) restore.push({ id: it.id, p, beforeVal, wasAbsent });
      else if (sameValue(cur, beforeVal)) restoredPaths.push(`${it.id}:${p}`);
      else skippedConcurrentPaths.push(`${it.id}:${p}`);
    }
  }
  if (restore.length) {
    const byItem = new Map();
    for (const r of restore) { const u = byItem.get(r.id) ?? { _id: r.id }; if (r.wasAbsent) u[deletionPath(r.p)] = null; else u[r.p] = clone(r.beforeVal); byItem.set(r.id, u); }
    try { await (deps.writeItems ?? defaultWriteItems)(actor, [...byItem.values()]); } catch { /* verified below */ }
    const after = await observe(actor, entry, deps);
    for (const r of restore) {
      if (sameValue(after[r.id]?.[r.p], r.beforeVal)) restoredPaths.push(`${r.id}:${r.p}`);
      else unrestoredPaths.push(`${r.id}:${r.p}`);
    }
  }
  return { restoredPaths: restoredPaths.sort(), skippedConcurrentPaths: skippedConcurrentPaths.sort(), unrestoredPaths: unrestoredPaths.sort(), clean: !skippedConcurrentPaths.length && !unrestoredPaths.length };
}

/**
 * Execute one confirmed intent in the explicit GM-local context.
 * @param {object} actor
 * @param {{requestId:string, intent:object, planDigest?:string}} request `planDigest` echoes a plan the caller received (the confirmation)
 * @param {{context?:object}} [options] `context` must be GM_LOCAL_CONTEXT
 * @param {object} [deps]
 * @returns {Promise<object>} frozen outcome { status, requestId, intentDigest, planDigest, phase, verified, finalized, issues, ... }
 * @throws {EquipmentIntentError} for malformed API input
 */
export async function executeEquipmentIntent(actor, request, options = {}, deps) {
  if (!actor || typeof actor !== 'object') throw new EquipmentIntentError('INVALID_ACTOR', 'actor must be an Actor-like object');
  if (!isPlain(request)) throw new EquipmentIntentError('INVALID_REQUEST', 'request must be { requestId, intent, planDigest? }');
  const extra = Object.keys(request).filter((k) => !['requestId', 'intent', 'planDigest'].includes(k));
  if (extra.length) throw new EquipmentIntentError('UNSUPPORTED_FIELD', `unsupported request field(s): ${extra.sort().join(', ')} (requester identity is never accepted from a payload)`);
  if (!nonEmpty(request.requestId) || request.requestId.length > 128) throw new EquipmentIntentError('INVALID_REQUEST', 'requestId must be a non-empty string of at most 128 characters');
  if (request.planDigest !== undefined && !(typeof request.planDigest === 'string' && HEX64.test(request.planDigest))) throw new EquipmentIntentError('INVALID_REQUEST', 'planDigest must be a sha-256 hex digest');
  if (!isPlain(options)) throw new EquipmentIntentError('INVALID_REQUEST', 'options must be an object');
  const d = readDeps(deps);
  const intent = validateIntent(request.intent);
  const intentDigest = fingerprintIntent({ schema: 1, actorId: actor.id ?? null, intent });
  const ctx = { requestId: request.requestId, intentDigest };

  // authority: an explicit local context only. GM_LOCAL_CONTEXT needs a GM client; OWNER_LOCAL_CONTEXT (FC-002) needs the authenticated local
  // user to own this actor. Neither accepts identity from the request, and there is no remote route here.
  if (options.context === OWNER_LOCAL_CONTEXT) {
    const denied = ownerDenial(actor, d);
    if (denied) return outcomeOf(OUTCOME.REJECTED_NOT_OWNER, ctx, { issues: [issue('not-the-owner', 'blocking', denied)] });
  } else {
    if (options.context !== GM_LOCAL_CONTEXT) return outcomeOf(OUTCOME.NO_AUTHORITATIVE_EXECUTOR, ctx, { issues: [issue('no-authoritative-executor', 'blocking', 'Equipment-state changes run only in an explicitly authorized local execution context (GM or the actor owner). Requester identity is never accepted from a request.')] });
    const isGm = d.isGm ? d.isGm() : globalThis.game?.user?.isGM === true;
    if (!isGm) return outcomeOf(OUTCOME.REJECTED_NOT_GM, ctx, { issues: [issue('not-a-gm', 'blocking', 'The local user is not a GM; nothing is executed.')] });
  }

  const ledger = d.ledger ?? defaultLedger;
  return enqueue(actor.id, () => runExecution(actor, request, intent, ctx, ledger, d));
}

/**
 * FC-002: why the local user may NOT act as owner of this actor, or null. The user is the authenticated `game.user` (a test may inject
 * `deps.currentUser`); an actor that does not grant that user OWNER permission is refused. A GM is not special-cased here (use GM_LOCAL_CONTEXT).
 */
function ownerDenial(actor, deps) {
  let user = null;
  try { user = deps.currentUser ? deps.currentUser() : globalThis.game?.user ?? null; } catch { user = null; }
  if (!user || !nonEmpty(user.id)) return 'There is no authenticated local user; nothing is executed.';
  let owns = false;
  try {
    if (typeof actor.testUserPermission === 'function') owns = actor.testUserPermission(user, 'OWNER') === true;
    else owns = Number(actor.ownership?.[user.id] ?? actor.ownership?.default) >= 3;
  } catch { owns = false; }
  return owns ? null : 'The local user does not own this actor; nothing is executed.';
}

async function runExecution(actor, request, intent, ctx, ledger, deps) {
  // ---- duplicate / identity binding: durable journal first, then the local ledger. A duplicate is never executed again. ----
  const journal = readJournal(actor.flags?.['foundryvtt-swse']?.equipmentTxn);
  const journaled = journal.status === JOURNAL_STATUS.VALID ? findEntry(journal.entries, ctx.requestId) : null;
  if (journaled) {
    if (journaled.intentDigest !== ctx.intentDigest) return outcomeOf(OUTCOME.REQUEST_ID_CONFLICT, ctx, { issues: [issue('request-id-reused-with-different-intent', 'blocking', 'This request id is already journaled for a different intent.')] });
    if (journaled.phase === TXN_PHASE.FINALIZED) return outcomeOf(OUTCOME.DUPLICATE_REPLAYED, ctx, { planDigest: journaled.planDigest, phase: journaled.phase, verified: true, finalized: true, replayedFrom: 'journal' });
    const classification = classifyTransaction(journaled, await observe(actor, journaled, deps), { spendMarkerPresent: await markerPresent(actor, ctx.requestId, deps) });
    return outcomeOf(OUTCOME.DUPLICATE_UNRESOLVED, ctx, { planDigest: journaled.planDigest, phase: journaled.phase, classification: classification.classification, spend: classification.spend, reasons: [...classification.reasons], issues: [issue('duplicate-request-unresolved', 'blocking', 'This request id is journaled and not finalized. It is never replayed automatically.', { phase: journaled.phase })] });
  }
  const seen = ledger.get(ctx.requestId);
  if (seen) {
    if (seen.intentDigest !== ctx.intentDigest) return outcomeOf(OUTCOME.REQUEST_ID_CONFLICT, ctx, { issues: [issue('request-id-reused-with-different-intent', 'blocking', 'This request id was already used for a different intent.')] });
    return outcomeOf(OUTCOME.DUPLICATE_REPLAYED, ctx, { planDigest: seen.outcome.planDigest, replayedStatus: seen.outcome.status, verified: seen.outcome.verified, finalized: seen.outcome.finalized, replayedFrom: 'ledger' });
  }

  const finish = (outcome) => { remember(ledger, ctx.requestId, ctx.intentDigest, outcome); return outcome; };

  // ---- read, resolve, plan, confirm, re-plan under serialization ----
  const plan = await buildPlan(actor, intent, deps, ctx.intentDigest);
  ctx.planDigest = plan.planDigest;
  if (plan.status !== OUTCOME.PLANNED) return finish(outcomeOf(plan.status, ctx, { planDigest: plan.planDigest, choices: plan.choices, conflicts: plan.conflicts, issues: [...plan.issues] }));
  if (!request.planDigest) return outcomeOf(OUTCOME.CONFIRMATION_REQUIRED, ctx, { planDigest: plan.planDigest, plan, issues: [issue('confirmation-required', 'info', 'Echo the plan digest to confirm exactly this change.')] });
  if (request.planDigest !== plan.planDigest) return finish(outcomeOf(OUTCOME.STALE_STATE, ctx, { planDigest: plan.planDigest, issues: [issue('plan-changed-since-confirmation', 'blocking', 'The confirmed plan no longer matches the freshly read state; nothing was written.')] }));

  // ---- validate exact field changes ----
  const write = plan.itemWrites[0];
  const allowedPaths = intent.type === 'ready-ignite' ? [...OWNED_PATHS, ...IGNITE_PATHS] : OWNED_PATHS;
  const badPaths = Object.keys(write.set).filter((p) => !allowedPaths.includes(p));
  if (badPaths.length) return finish(outcomeOf(OUTCOME.REJECTED_PRECONDITION, ctx, { issues: [issue('field-not-coordinator-owned', 'blocking', 'A planned field is not coordinator-owned.', { paths: badPaths })] }));

  // ---- journal PREPARED (before any Item is modified) ----
  const spendRequired = plan.action.required;
  let entries = journal.status === JOURNAL_STATUS.VALID ? clone(journal.entries) : [];
  if (journal.status === JOURNAL_STATUS.INVALID) return finish(outcomeOf(OUTCOME.REJECTED_PRECONDITION, ctx, { issues: [issue('equipment-journal-unreadable', 'blocking', 'The equipment transaction journal is malformed.')] }));
  const at = d_now(deps);
  const journalEntry = { requestId: ctx.requestId, intentDigest: ctx.intentDigest, planDigest: plan.planDigest, at, items: [{ id: write.id, before: write.before, target: write.set, beforeAbsent: write.beforeAbsent }], spend: { state: spendRequired ? 'pending' : 'not-required', actionType: plan.action.actionType } };
  if (deps.executor) journalEntry.executor = clone(deps.executor);
  const persist = async (next) => { await (deps.writeJournal ?? defaultWriteJournal)(actor, toStored(next)); entries = next; };
  if (!(await fenceHolds(deps))) return finish(fencedOutcome(ctx, 'journal-prepared'));
  try { await persist(addPreparedEntry(entries, journalEntry)); } catch (err) {
    return finish(outcomeOf(OUTCOME.JOURNAL_WRITE_FAILED, ctx, { phase: null, issues: [issue(err instanceof JournalError ? err.code : 'journal-write-failed', 'blocking', 'The PREPARED journal entry could not be written; no Item was modified.')] }));
  }
  ctx.phase = TXN_PHASE.PREPARED;
  const phaseTo = async (phase, patch) => { try { await persist(transitionEntry(entries, ctx.requestId, phase, patch)); ctx.phase = phase; return true; } catch { return false; } };
  const current = () => findEntry(entries, ctx.requestId);

  // ---- field-scoped Item update, then verify persisted values ----
  let writeError = null;
  if (!(await fenceHolds(deps))) return finish(fencedOutcome(ctx, 'item-write'));
  try { await (deps.writeItems ?? defaultWriteItems)(actor, [{ _id: write.id, ...write.set }]); } catch (err) { writeError = err; }
  const classified = classifyTransaction(current(), await observe(actor, current(), deps), { spendMarkerPresent: null });
  if (classified.classification === 'NOT_APPLIED') {
    const ok = await phaseTo(TXN_PHASE.NOT_APPLIED, { notes: ['item write did not take effect'] });
    return finish(outcomeOf(OUTCOME.FAILED_NOT_APPLIED, ctx, { issues: [issue('item-write-not-applied', 'blocking', writeError ? 'The Item write failed and nothing was changed.' : 'The Item write reported success but the persisted values are unchanged.', { error: writeError?.message ?? null }), ...(ok ? [] : [issue('journal-not-closed', 'blocking', 'The journal could not be closed; readiness stays withheld.')])] }));
  }
  if (classified.classification === 'INDETERMINATE') {
    await phaseTo(TXN_PHASE.INDETERMINATE, { notes: classified.reasons });
    return finish(outcomeOf(OUTCOME.INDETERMINATE, ctx, { reasons: [...classified.reasons], issues: [issue('item-state-indeterminate', 'blocking', 'The persisted Item values are neither the before- nor the planned values; the evidence is preserved and nothing is restored.')] }));
  }
  if (classified.classification === 'PARTIAL' || writeError) {
    return finish(await failWithCompensation(actor, ctx, current(), deps, phaseTo, 'item-write-partial', writeError));
  }

  // ---- APPLIED (verified), then the action spend, then FINALIZED ----
  if (!(await phaseTo(TXN_PHASE.APPLIED, {}))) {
    return finish(outcomeOf(OUTCOME.UNRESOLVED_JOURNAL, ctx, { verified: true, issues: [issue('journal-applied-not-recorded', 'blocking', 'The Items are verified but the journal still reads PREPARED; readiness stays withheld and the transaction is unresolved.')] }));
  }
  let spendState = 'not-required';
  if (!(await fenceHolds(deps))) return finish(fencedOutcome(ctx, 'action-spend'));
  if (spendRequired) {
    let spendOk = false; let ambiguous = false; let spendError = null;
    try {
      if (await (deps.spendMarkerPresent ?? defaultSpendMarkerPresent)(actor, ctx.requestId)) { spendOk = true; spendState = 'committed'; }
      else {
        const result = await (deps.spendAction ?? defaultSpendAction)(actor, plan.action.actionType, { source: 'equipment-coordinator', requestId: ctx.requestId, itemId: write.id, direction: plan.action.direction });
        if (result?.allowed === false || result?.permitted === false) spendOk = false;
        else { spendOk = true; spendState = result?.committed === true ? 'committed' : 'not-required'; }
      }
    } catch (err) {
      spendError = err;
      const marker = await markerPresent(actor, ctx.requestId, deps);
      if (marker === true) { spendOk = true; spendState = 'committed'; } else if (marker === null) ambiguous = true;
    }
    if (ambiguous) {
      await phaseTo(TXN_PHASE.INDETERMINATE, { spend: { state: 'unknown', actionType: plan.action.actionType }, notes: ['the action spend could not be established'] });
      return finish(outcomeOf(OUTCOME.INDETERMINATE, ctx, { verified: true, issues: [issue('action-spend-indeterminate', 'blocking', 'The action spend threw and its marker could not be read. The Items stay applied but unfinalized; readiness is withheld and nothing is replayed.', { error: spendError?.message ?? null })] }));
    }
    if (!spendOk) return finish(await failWithCompensation(actor, ctx, current(), deps, phaseTo, 'action-spend-failed', spendError));
  }
  if (!(await fenceHolds(deps))) return finish(fencedOutcome(ctx, 'journal-finalize'));
  const finalized = await phaseTo(TXN_PHASE.FINALIZED, { spend: { state: spendState, actionType: plan.action.actionType }, outcome: { status: OUTCOME.COMMITTED } });
  if (!finalized) {
    return finish(outcomeOf(OUTCOME.UNRESOLVED_FINALIZE, ctx, { verified: true, phase: TXN_PHASE.APPLIED, spend: spendState, issues: [issue('journal-finalize-failed', 'blocking', 'The Items are verified and the action is settled, but the journal could not be finalized. The transaction stays unresolved and readiness stays withheld.')] }));
  }
  return finish(outcomeOf(OUTCOME.COMMITTED, ctx, { verified: true, finalized: true, spend: spendState, action: plan.action }));
}

const d_now = (deps) => { try { const v = deps.now ? deps.now() : null; return typeof v === 'number' ? v : null; } catch { return null; } };

/**
 * WP3-B executor fence: re-checked before every mutation step when a remote-request executor supplies one. It is advisory (a world-setting lease
 * has no compare-and-swap): it narrows the window in which a superseded executor could act, it does not close it. A fence that throws fails closed.
 */
async function fenceHolds(deps) {
  if (!deps.fence) return true;
  try { return (await deps.fence()) === true; } catch { return false; }
}
const fencedOutcome = (ctx, step) => outcomeOf(OUTCOME.EXECUTOR_FENCED, ctx, { issues: [issue('executor-fenced', 'blocking', `The executor lost its lease before "${step}"; it stopped and wrote nothing further. Any unresolved journal entry is left for GM reconciliation.`, { step })] });

async function failWithCompensation(actor, ctx, entry, deps, phaseTo, code, error) {
  const result = await compensate(actor, entry, deps);
  const report = { restoredPaths: result.restoredPaths, skippedConcurrentPaths: result.skippedConcurrentPaths, unrestoredPaths: result.unrestoredPaths };
  const issues = [issue(code, 'blocking', code === 'action-spend-failed' ? 'The action could not be paid; the Item change is being undone field by field.' : 'The Item write was incomplete; the owned fields are being restored field by field.', { error: error?.message ?? null })];
  if (result.clean) {
    const closed = await phaseTo(TXN_PHASE.NOT_APPLIED, { notes: [code] });
    return outcomeOf(closed ? OUTCOME.FAILED_COMPENSATED : OUTCOME.UNRESOLVED_JOURNAL, ctx, { ...report, issues: closed ? issues : [...issues, issue('journal-not-closed', 'blocking', 'The Items are restored but the journal could not be closed; readiness stays withheld.')] });
  }
  await phaseTo(TXN_PHASE.PARTIAL, { notes: [code, ...result.skippedConcurrentPaths.map((p) => `concurrent:${p}`)] });
  return outcomeOf(OUTCOME.FAILED_PARTIAL, ctx, { ...report, issues: [...issues, issue('compensation-incomplete', 'blocking', 'Some fields could not be restored or were changed by someone else; they were left untouched and the evidence is preserved. Compensation is conditional, not atomic.')] });
}

/**
 * Read-only classification of a journaled request (never mutates, never replays, no GM requirement).
 * @returns {Promise<object>} { found, phase, classification, spend, reasons }
 */
export async function inspectEquipmentTransaction(actor, requestId, deps) {
  if (!actor || typeof actor !== 'object') throw new EquipmentIntentError('INVALID_ACTOR', 'actor must be an Actor-like object');
  if (!nonEmpty(requestId)) throw new EquipmentIntentError('INVALID_REQUEST', 'requestId must be a non-empty string');
  const d = readDeps(deps);
  const journal = readJournal(actor.flags?.['foundryvtt-swse']?.equipmentTxn);
  if (journal.status === JOURNAL_STATUS.INVALID) return deepFreeze({ found: false, journalStatus: journal.status, issues: journal.issues });
  const entry = findEntry(journal.entries, requestId);
  if (!entry) return deepFreeze({ found: false, journalStatus: journal.status, issues: [] });
  const c = classifyTransaction(entry, await observe(actor, entry, d), { spendMarkerPresent: await markerPresent(actor, requestId, d) });
  return deepFreeze({ found: true, journalStatus: journal.status, phase: entry.phase, unresolved: isUnresolved(entry), classification: c.classification, spend: c.spend, reasons: [...c.reasons], perItem: c.perItem.map((p) => ({ ...p })) });
}

// ------------------------------------------------------------------------------------------------------------------ journal diagnosis and recovery
const COORDINATOR_PATHS = Object.freeze([...OWNED_PATHS, ...IGNITE_PATHS]);
const rawJournal = (actor) => actor.flags?.['foundryvtt-swse']?.equipmentTxn;

/**
 * Read-only diagnosis of the actor's equipment journal: status, the exact validation issue, one row per stored entry and, when it is unreadable,
 * the recovery dry run. `digest` names exactly this stored value; recoverEquipmentJournal() must be given it back. Writes nothing.
 */
export async function diagnoseEquipmentJournal(actor, deps) {
  if (!actor || typeof actor !== 'object') throw new EquipmentIntentError('INVALID_ACTOR', 'actor must be an Actor-like object');
  const d = readDeps(deps);
  const raw = rawJournal(actor);
  const journal = readJournal(raw);
  const proposal = proposeJournalRecovery(raw, COORDINATOR_PATHS);
  const readable = proposal.entries ?? journal.entries;
  const entries = [];
  for (const [index, e] of (Array.isArray(raw?.entries) ? raw.entries : []).entries()) {
    const known = readable[index] ?? null;
    const row = { index, requestId: e?.requestId ?? null, phase: e?.phase ?? null, spend: e?.spend?.state ?? null, itemIds: Array.isArray(e?.items) ? e.items.map((it) => it?.id ?? null) : [], unresolved: known ? isUnresolved(known) : null, items: known ? clone(known.items) : null, observed: null, spendMarker: null };
    if (known) { row.observed = clone(classifyTransaction(known, await observe(actor, known, d))).classification; row.spendMarker = await markerPresent(actor, known.requestId, d); }
    entries.push(row);
  }
  return deepFreeze(clone({ actorId: actor.id ?? null, status: journal.status, schemaVersion: raw?.schemaVersion ?? null, issues: journal.issues, digest: raw === undefined || raw === null ? null : fingerprintIntent(clone({ journal: canonicalize(raw) })), entries, recovery: { status: proposal.status, repaired: proposal.repaired, blockers: proposal.blockers } }));
}

/**
 * GM-only: rewrite an unreadable journal as its proven reconstruction. The original value is kept verbatim (as a string, so no later update can
 * alter it) with a before/after receipt. Items, action spends and transaction phases are untouched: an entry that was unresolved is still
 * unresolved afterwards and goes through reconcileEquipmentTransaction. Without a proven reconstruction nothing is written.
 * @param {{context?:object, digest?:string}} options `digest` from the diagnosis the GM reviewed
 */
export async function recoverEquipmentJournal(actor, options = {}, deps) {
  if (!actor || typeof actor !== 'object') throw new EquipmentIntentError('INVALID_ACTOR', 'actor must be an Actor-like object');
  const d = readDeps(deps);
  if (options.context !== GM_LOCAL_CONTEXT) return deepFreeze({ status: 'NO_AUTHORITATIVE_EXECUTOR' });
  if (!(d.isGm ? d.isGm() : globalThis.game?.user?.isGM === true)) return deepFreeze({ status: 'REJECTED_NOT_GM' });
  return enqueue(actor.id, async () => {
    const before = await diagnoseEquipmentJournal(actor, deps);
    if (!options.digest || before.digest !== options.digest) return deepFreeze({ status: 'STALE_STATE', diagnosis: before });
    const raw = rawJournal(actor);
    const proposal = proposeJournalRecovery(raw, COORDINATOR_PATHS);
    if (proposal.status !== 'recoverable') return deepFreeze({ status: proposal.status === 'not-needed' ? 'NOT_NEEDED' : 'UNRECOVERABLE', diagnosis: before });
    const stored = toStored(proposal.entries);
    const previous = actor.flags?.['foundryvtt-swse']?.equipmentTxnRecovery;
    const receipt = { at: d_now(d) ?? Date.now(), by: (() => { try { return d.currentUserId ? d.currentUserId() : globalThis.game?.user?.id ?? null; } catch { return null; } })(), beforeDigest: before.digest, original: JSON.stringify(raw), recovered: JSON.stringify(stored), repairedRequestIds: proposal.repaired.map((r) => r.requestId) };
    const backup = { receipts: [...(Array.isArray(previous?.receipts) ? clone(previous.receipts) : []), receipt] };
    try { await (d.writeRecovery ?? defaultWriteRecovery)(actor, stored, backup); } catch (err) { return deepFreeze({ status: 'RECOVERY_WRITE_FAILED', message: err?.message ?? String(err) }); }
    if (!persistedAsWritten(rawJournal(actor), stored)) return deepFreeze({ status: 'RECOVERY_WRITE_FAILED', message: 'The recovered journal does not read back as written.' });
    return deepFreeze({ status: 'RECOVERED', receipt, diagnosis: await diagnoseEquipmentJournal(actor, deps) });
  });
}

// ------------------------------------------------------------------------------------------------------------------ G36 reconciliation
export const RECONCILE_STATUS = Object.freeze({
  REVIEW: 'REVIEW', RECONCILED: 'RECONCILED', RESOLUTION_NOT_ALLOWED: 'RESOLUTION_NOT_ALLOWED', NOT_FOUND: 'NOT_FOUND', ALREADY_RESOLVED: 'ALREADY_RESOLVED',
  JOURNAL_UNREADABLE: 'JOURNAL_UNREADABLE', NO_AUTHORITATIVE_EXECUTOR: 'NO_AUTHORITATIVE_EXECUTOR', REJECTED_NOT_GM: 'REJECTED_NOT_GM',
  RECONCILE_WRITE_FAILED: 'RECONCILE_WRITE_FAILED', EXECUTOR_FENCED: 'EXECUTOR_FENCED',
});
export const RECONCILE_RESOLUTIONS = Object.freeze(['close-not-applied', 'finalize', 'finalize-without-spend', 'compensate']);

/**
 * Which GM decisions a freshly observed entry admits. Nothing here replays the intent or spends/refunds an action:
 *   NOT_APPLIED                         -> close-not-applied (a recorded spend stays recorded; it is reported, never undone)
 *   APPLIED + spend present/not needed  -> finalize
 *   APPLIED + spend absent (required)   -> compensate | finalize-without-spend (spend 'waived': the GM's explicit call, nothing is paid)
 *   APPLIED + spend unknown, PARTIAL, INDETERMINATE -> compensate (conditional, field-scoped restore of paths still at their planned value)
 */
function allowedResolutions(entry, c) {
  const spendNeeded = entry.spend.state !== 'not-required';
  if (c.classification === 'NOT_APPLIED') return ['close-not-applied'];
  if (c.classification === 'APPLIED') {
    const canFinalize = [TXN_PHASE.PREPARED, TXN_PHASE.APPLIED, TXN_PHASE.INDETERMINATE].includes(entry.phase);
    if (!spendNeeded || c.spend === 'present') return canFinalize ? ['finalize'] : [];
    if (c.spend === 'absent') return canFinalize ? ['compensate', 'finalize-without-spend'] : ['compensate'];
    return ['compensate'];
  }
  return ['compensate'];
}

/** Legal path from the entry's phase to `target` through APPLIED when needed (PREPARED/INDETERMINATE -> APPLIED -> FINALIZED). */
function transitionChain(entries, requestId, from, target, patch) {
  if (target === TXN_PHASE.FINALIZED && from !== TXN_PHASE.APPLIED) return transitionEntry(transitionEntry(entries, requestId, TXN_PHASE.APPLIED, {}), requestId, target, patch);
  return transitionEntry(entries, requestId, target, patch);
}

/**
 * GM-only reconciliation of one unresolved journal entry (TI4-B G36).
 *
 * Without `resolution` it is a REVIEW: it re-reads the journal, the Items' owned fields and the action-economy marker, classifies the entry
 * (NOT_APPLIED / APPLIED / PARTIAL / INDETERMINATE) and returns the evidence plus the decisions it admits. It writes nothing.
 * With a `resolution` the GM chose, it re-observes under the actor's serialization, refuses a decision the fresh evidence does not admit, and
 * records the decision as a forensic note on the entry (the original phases, digests and before/target values are kept). It never re-runs the
 * intent, never calls the action spend and never uses undoLast; compensation is the same conditional, field-scoped restore the executor uses.
 *
 * @param {object} actor
 * @param {string} requestId
 * @param {{context?:object, resolution?:string, note?:string}} [options] `context` must be GM_LOCAL_CONTEXT
 * @param {object} [deps] coordinator deps (+ `currentUserId()`, optional `fence`)
 */
export async function reconcileEquipmentTransaction(actor, requestId, options = {}, deps) {
  if (!actor || typeof actor !== 'object') throw new EquipmentIntentError('INVALID_ACTOR', 'actor must be an Actor-like object');
  if (!nonEmpty(requestId)) throw new EquipmentIntentError('INVALID_REQUEST', 'requestId must be a non-empty string');
  if (!isPlain(options)) throw new EquipmentIntentError('INVALID_REQUEST', 'options must be an object');
  if (options.resolution !== undefined && !RECONCILE_RESOLUTIONS.includes(options.resolution)) throw new EquipmentIntentError('INVALID_REQUEST', `resolution must be one of ${RECONCILE_RESOLUTIONS.join(', ')}`);
  if (options.note !== undefined && typeof options.note !== 'string') throw new EquipmentIntentError('INVALID_REQUEST', 'note must be a string');
  const d = readDeps(deps);
  const base = { requestId, resolution: options.resolution ?? null };
  if (options.context !== GM_LOCAL_CONTEXT) return deepFreeze({ ...base, status: RECONCILE_STATUS.NO_AUTHORITATIVE_EXECUTOR });
  const isGm = d.isGm ? d.isGm() : globalThis.game?.user?.isGM === true;
  if (!isGm) return deepFreeze({ ...base, status: RECONCILE_STATUS.REJECTED_NOT_GM });
  return enqueue(actor.id, () => runReconcile(actor, requestId, options, d, base));
}

async function runReconcile(actor, requestId, options, deps, base) {
  const journal = readJournal(actor.flags?.['foundryvtt-swse']?.equipmentTxn);
  if (journal.status === JOURNAL_STATUS.INVALID) return deepFreeze({ ...base, status: RECONCILE_STATUS.JOURNAL_UNREADABLE, issues: journal.issues });
  const entry = findEntry(journal.entries, requestId);
  if (!entry) return deepFreeze({ ...base, status: RECONCILE_STATUS.NOT_FOUND });
  if (!isUnresolved(entry)) return deepFreeze({ ...base, status: RECONCILE_STATUS.ALREADY_RESOLVED, phase: entry.phase, intentDigest: entry.intentDigest });

  const c = classifyTransaction(entry, await observe(actor, entry, deps), { spendMarkerPresent: await markerPresent(actor, requestId, deps) });
  const allowed = allowedResolutions(entry, c);
  const evidence = { phase: entry.phase, intentDigest: entry.intentDigest, planDigest: entry.planDigest, executor: entry.executor ?? null, journaledSpend: entry.spend, classification: c.classification, spend: c.spend, perItem: c.perItem.map((p) => ({ ...p })), reasons: [...c.reasons], items: clone(entry.items), notes: clone(entry.notes ?? []) };
  if (!options.resolution) return deepFreeze({ ...base, status: RECONCILE_STATUS.REVIEW, evidence, allowedResolutions: allowed });
  if (!allowed.includes(options.resolution)) return deepFreeze({ ...base, status: RECONCILE_STATUS.RESOLUTION_NOT_ALLOWED, evidence, allowedResolutions: allowed });
  if (!(await fenceHolds(deps))) return deepFreeze({ ...base, status: RECONCILE_STATUS.EXECUTOR_FENCED, evidence });

  const note = { kind: 'gm-reconcile', by: (() => { try { return deps.currentUserId ? deps.currentUserId() : globalThis.game?.user?.id ?? null; } catch { return null; } })(), at: d_now(deps) ?? Date.now(), phaseBefore: entry.phase, classification: c.classification, spend: c.spend, resolution: options.resolution, perItem: evidence.perItem, reasons: evidence.reasons, ...(options.note ? { gmNote: options.note } : {}) };
  let entries = clone(journal.entries);
  let compensation = null;
  let phaseAfter;
  try {
    if (options.resolution === 'close-not-applied') {
      phaseAfter = TXN_PHASE.NOT_APPLIED;
      entries = transitionEntry(entries, requestId, phaseAfter, { notes: [...(entry.notes ?? []), note] });
    } else if (options.resolution === 'finalize' || options.resolution === 'finalize-without-spend') {
      phaseAfter = TXN_PHASE.FINALIZED;
      const spend = options.resolution === 'finalize-without-spend' ? { state: 'waived', actionType: entry.spend.actionType ?? null }
        : { state: entry.spend.state === 'not-required' ? 'not-required' : 'committed', actionType: entry.spend.actionType ?? null };
      entries = transitionChain(entries, requestId, entry.phase, phaseAfter, { spend, outcome: { status: OUTCOME.COMMITTED, reconciled: true }, notes: [...(entry.notes ?? []), note] });
    } else {
      compensation = await compensate(actor, entry, deps);
      note.compensation = { restoredPaths: compensation.restoredPaths, skippedConcurrentPaths: compensation.skippedConcurrentPaths, unrestoredPaths: compensation.unrestoredPaths };
      if (c.spend === 'present') note.spendLeftInPlace = true; // never refunded or undone here
      const target = compensation.clean ? TXN_PHASE.NOT_APPLIED : TXN_PHASE.PARTIAL;
      const notes = [...(entry.notes ?? []), note];
      if (target === entry.phase) { phaseAfter = entry.phase; entries = annotateEntry(entries, requestId, note); }
      else {
        try { entries = transitionEntry(entries, requestId, target, { notes }); phaseAfter = target; }
        catch { phaseAfter = entry.phase; entries = annotateEntry(entries, requestId, note); }
      }
    }
    await (deps.writeJournal ?? defaultWriteJournal)(actor, toStored(entries));
  } catch (err) {
    return deepFreeze({ ...base, status: RECONCILE_STATUS.RECONCILE_WRITE_FAILED, evidence, ...(compensation ? { compensation: note.compensation } : {}), message: err?.message ?? String(err) });
  }
  return deepFreeze({ ...base, status: RECONCILE_STATUS.RECONCILED, phaseBefore: entry.phase, phaseAfter, resolved: phaseAfter === TXN_PHASE.FINALIZED || phaseAfter === TXN_PHASE.NOT_APPLIED, evidence, ...(compensation ? { compensation: note.compensation } : {}) });
}

export default { OWNER_LOCAL_CONTEXT, IGNITE_PATHS, planEquipmentIntent, executeEquipmentIntent, inspectEquipmentTransaction, diagnoseEquipmentJournal, recoverEquipmentJournal, reconcileEquipmentTransaction, RECONCILE_STATUS, RECONCILE_RESOLUTIONS, validateIntent, GM_LOCAL_CONTEXT, OUTCOME, OWNED_PATHS, INTENT_TYPES, GRIPS, EquipmentIntentError, DEFERRED_DECISION_ID };
