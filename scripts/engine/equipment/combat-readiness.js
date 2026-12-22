/**
 * Combat readiness -- the ONE interface combat, reaction, effect and selection code uses to ask "is this weapon ready?" (E4-C1 WP5).
 *
 * It owns no rule and no state. It composes the existing authorities per call:
 *   species evidence   resolveActorSpeciesProfile()   live, synchronous read of the SpeciesRegistry authority (fails closed when unavailable)
 *   equipment state    readActorEquipmentState()      persisted record + FireStateStore grip choice -> anatomy -> species permissions ->
 *                                                     physical occupancy -> canonical grip -> effective posture, plus the pending-transaction,
 *                                                     incomplete-occupancy and species-evidence gates
 *   activation         isItemActivated()              independent of posture
 *
 * Nothing is cached or prepared ahead: every call re-reads the live actor and registry, so a result can never outlive a change to equipment,
 * anatomy, grip or species. Synchronous callers therefore get the same answer as asynchronous ones, and there is no hidden fallback to a legacy
 * `equipped` flag, an `isOffhand` marker, an activation flag, a weapon name or a default anatomy.
 *
 * HELD MEANS DRAWN (owner ruling 2026-12-22): a weapon verified in the hand is drawn; the player is never asked to draw it again. An EQUIPPED weapon is
 * therefore ready when the SAME reader establishes READIED for exactly the appendages and grip it already has. Nothing is written or spent.
 *
 * A weapon is READY (`ready: true`) only when ALL hold: it is an ordinary Item whose identity is not pending (natural and integrated weapons
 * stay pending until their identity is certified), its effective posture is READIED (or held as above), and no gate withholds it (unresolved transaction,
 * incomplete or uncertain occupancy, unavailable species evidence). Whether an attack is then legal is decided by the applicable existing
 * combat rules, not here.
 */
import { readActorEquipmentState, heldReadyItemIds } from '/systems/foundryvtt-swse/scripts/engine/equipment/equipment-state-reader.js';
import { resolveActorSpeciesProfile } from '/systems/foundryvtt-swse/scripts/engine/equipment/species-evidence-adapter.js';
import { isItemActivated } from '/systems/foundryvtt-swse/scripts/engine/inventory/item-activation-state.js';
import { isGenuineVirtualUnarmed } from '/systems/foundryvtt-swse/scripts/engine/combat/unarmed-attack-helper.js';

const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const itemList = (actor) => (Array.isArray(actor?.items) ? actor.items : actor?.items && typeof actor.items[Symbol.iterator] === 'function' ? Array.from(actor.items) : []);

/**
 * Live equipment readiness of an actor.
 * @param {object} actor Actor-like (read only)
 * @param {{resolveSpecies?:Function, reader?:object}} [deps] test seams; defaults are the production authorities
 * @returns {{actorId:string|null, speciesEvidence:{status:string, reason:string|null}, state:object}} deep-frozen by the reader
 */
export function readCombatReadiness(actor, deps = {}) {
  if (!actor || typeof actor !== 'object') return Object.freeze({ actorId: null, speciesEvidence: Object.freeze({ status: 'unavailable', reason: 'no-actor' }), state: null });
  const species = (deps.resolveSpecies ?? resolveActorSpeciesProfile)(actor);
  const readerDeps = {
    ...(isPlain(deps.reader) ? deps.reader : {}),
    ...(species?.status === 'resolved' ? { resolveSpeciesProfile: () => species.profile } : {}),
  };
  const state = readActorEquipmentState(actor, readerDeps);
  return Object.freeze({ actorId: state.actorId, speciesEvidence: Object.freeze({ status: species?.status ?? 'unavailable', reason: species?.reason ?? null }), state, heldReadyIds: heldReadyItemIds(actor, state, readerDeps) });
}

/** The separate facts about one weapon (declared, verified, occupancy, grip, activation, identity, gates). `ready` is their conjunction. */
export function describeWeaponReadiness(readiness, itemId, item = null) {
  const entry = readiness?.state?.weapons?.find((w) => w.itemId === itemId) ?? null;
  if (!entry) return null;
  const assignment = readiness.state.occupancy.assignments.find((a) => a.itemId === itemId) ?? null;
  const gripAssessment = readiness.state.grip.assessments.find((a) => a.itemId === itemId) ?? null;
  const heldAsDrawn = readiness.heldReadyIds?.includes(itemId) === true;
  const ready = (entry.effectivePosture === 'READIED' || heldAsDrawn) && !entry.pending && entry.gates.length === 0;
  return Object.freeze({
    itemId,
    declaredPosture: entry.record.status === 'valid' ? entry.record.posture : null,
    recordStatus: entry.record.status,
    effectivePosture: entry.effectivePosture,
    status: entry.status,
    occupancy: assignment ? Object.freeze({ status: assignment.status, purpose: assignment.purpose, appendageIds: Object.freeze([...assignment.appendageIds]) }) : null,
    grip: gripAssessment ? Object.freeze({ status: gripAssessment.status, requiredHands: gripAssessment.requiredHands ?? null }) : null,
    activation: Object.freeze({ activated: item ? isItemActivated(item) === true : null, independentOfPosture: true }),
    pending: entry.pending,
    gates: Object.freeze(entry.gates.map((g) => g.code)),
    speciesEvidence: readiness.speciesEvidence.status,
    heldAsDrawn,
    ready,
  });
}

/** Readiness description of one weapon (an Item or an id), or `null` when the actor has no such weapon. */
export function getWeaponReadiness(actor, itemOrId, deps = {}) {
  const id = typeof itemOrId === 'string' ? itemOrId : itemOrId?.id;
  if (!id) return null;
  const item = itemList(actor).find((i) => i?.id === id) ?? null;
  return describeWeaponReadiness(readCombatReadiness(actor, deps), id, item);
}

/** True only for a weapon verified drawn (READIED, or held in hands and grip that establish it) and ungated. Activated, flagged or merely declared weapons are not ready. */
export function isWeaponReadied(actor, itemOrId, deps = {}) {
  return getWeaponReadiness(actor, itemOrId, deps)?.ready === true;
}

/**
 * True when the weapon is VERIFIED held (effective EQUIPPED or READIED, ungated). Held in an unusable grip it is still not ready; this answers the physical
 * question ("is it in hand?") for preconditions and visuals such as igniting a blade, while combat code asks isWeaponReadied().
 */
export function isWeaponHeld(actor, itemOrId, deps = {}) {
  const r = getWeaponReadiness(actor, itemOrId, deps);
  return !!r && !r.pending && r.gates.length === 0 && (r.effectivePosture === 'EQUIPPED' || r.effectivePosture === 'READIED');
}

/** The actor's READY weapon Items, in stable id order. Never ordered, filtered or guessed from legacy markers. */
export function getReadiedWeapons(actor, deps = {}) {
  const readiness = readCombatReadiness(actor, deps);
  if (!readiness.state) return [];
  const items = itemList(actor);
  return readiness.state.weapons
    .filter((w) => describeWeaponReadiness(readiness, w.itemId)?.ready === true)
    .map((w) => items.find((i) => i?.id === w.itemId))
    .filter(Boolean);
}

/** Readiness descriptions of every weapon the actor owns (for presentation layers). */
export function listWeaponReadiness(actor, deps = {}) {
  const readiness = readCombatReadiness(actor, deps);
  if (!readiness.state) return [];
  const items = itemList(actor);
  return readiness.state.weapons.map((w) => describeWeaponReadiness(readiness, w.itemId, items.find((i) => i?.id === w.itemId) ?? null));
}

/** Plain wording of the gates that withhold a weapon. A journal problem is never described as a grip or anatomy problem. */
export const GATE_TEXT = Object.freeze({
  'equipment-journal-unreadable': 'this character\'s equipment history is unreadable and needs GM review (Gear tab)',
  'unresolved-equipment-transaction': 'an earlier draw or stow did not finish and the GM must resolve it (Gear tab)',
  'species-evidence-unavailable': 'the character\'s species could not be read, so no hands are confirmed',
  'droid-classification-contradictory': 'the character carries contradictory droid records, so no hands are confirmed',
  'occupancy-completeness-unestablished': 'another weapon\'s hand record cannot be read',
  'uncertain-occupancy-collision': 'another weapon with an uncertain record claims the same hand',
});

/** Why this owned weapon cannot attack now, in plain words; null when it is ready. Read-only advice: the attack gate still decides at execution. */
export function describeAttackBlock(actor, item, deps = {}) {
  const r = getWeaponReadiness(actor, item, deps);
  if (!r) return 'it is not one of this character\'s weapons';
  if (r.ready) return null;
  if (r.pending) return 'natural and integrated weapons are not yet confirmed as attack sources';
  if (r.gates.length) return r.gates.map((g) => GATE_TEXT[g] ?? String(g).replace(/-/g, ' ')).join('; ');
  if (r.recordStatus === 'absent') return 'it has not been set up yet; set it up, then draw it into a hand';
  if (r.effectivePosture === 'STOWED') return 'it is stowed; draw it into a hand first';
  return 'its current hands or grip do not allow it to be used; stow it and draw it again';
}

/** Id of the virtual unarmed strike produced by the unarmed attack helper. */
export const VIRTUAL_UNARMED_ID = 'swse-virtual-unarmed';

/**
 * The owner-approved unarmed-strike exception. An unarmed strike is a VIRTUAL ATTACK SOURCE, not a weapon Item: it needs no posture, occupancy or
 * grip record. It is authenticated through the unarmed-attack authority (R2): the record must have been built by `buildVirtualUnarmedWeapon` for
 * THIS actor and be unaltered, and it must not be (or share an id with) any Item the actor owns. The virtual+unarmed flags alone prove nothing, so
 * a fabricated marker, an edited damage record, a copy or another actor's strike is refused. The source authorizes nothing else: damage, Martial
 * Arts, proficiency, reaction and style effects, and the prerequisites of every maneuver (grapple, trip, ...) keep their own rules.
 */
export function isVirtualUnarmedAttack(actor, weapon) {
  if (!isGenuineVirtualUnarmed(actor, weapon)) return false;
  if (typeof weapon.id !== 'string' || !weapon.id) return false;
  return !itemList(actor).some((i) => i === weapon || i?.id === weapon.id);
}

/** Whether a weapon (an owned Item or the virtual unarmed strike) may act as a ready attack source. */
export function isCombatSourceReady(actor, weapon, deps = {}) {
  return isVirtualUnarmedAttack(actor, weapon) || isWeaponReadied(actor, weapon, deps);
}

export default { readCombatReadiness, describeWeaponReadiness, getWeaponReadiness, isWeaponReadied, isWeaponHeld, getReadiedWeapons, listWeaponReadiness, isVirtualUnarmedAttack, isCombatSourceReady, VIRTUAL_UNARMED_ID };
