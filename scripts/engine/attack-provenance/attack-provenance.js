/**
 * Committed attack-result provenance and shared weapon-context resolution (EXT-8, P5C-RATCHET-AMEND-09).
 *
 * The attack flow rolls a Force Point die, spends it through the Force Point transaction (commit/rollback semantics unchanged) and posts the
 * attack message. Nothing recorded WHICH actor, execution, weapon and committed Force Point result produced that message, so a later reroll had to
 * trust the editable button dataset and resolve the weapon with `actor.items.get`, which fails for vehicle-mounted and virtual weapons.
 *
 * This module owns two things and no rule:
 *   1. a small, versioned, serializable projection of what was COMMITTED (never the transaction object, which is deliberately excluded from
 *      serialized roll options), written on the attack message flags by the attack authorities;
 *   2. one weapon resolver for every consumer. It fails closed: when identity or context cannot be established it returns null.
 */
import { isGenuineVirtualUnarmed as defaultIsGenuineVirtualUnarmed, buildVirtualUnarmedWeapon as defaultBuildVirtualUnarmedWeapon } from "/systems/foundryvtt-swse/scripts/engine/combat/unarmed-attack-helper.js";

export const ATTACK_PROVENANCE_VERSION = 1;
export const ATTACK_PROVENANCE_FLAG = 'attackProvenance';

const WEAPON_KINDS = Object.freeze(['owned', 'vehicle', 'virtual-unarmed']);

export function newAttackExecutionId(actor) {
  const rand = globalThis.foundry?.utils?.randomID?.(10) ?? Math.random().toString(36).slice(2, 12);
  return `atk-${actor?.id ?? 'actor'}-${Date.now().toString(36)}-${rand}`;
}

/** Describes the weapon the attack used, or null when it cannot be identified (consumers then fail closed). */
export function describeAttackWeapon(actor, weapon, { isGenuineVirtualUnarmed = defaultIsGenuineVirtualUnarmed } = {}) {
  if (!actor || !weapon) return null;
  const parent = weapon.parent ?? weapon.actor ?? null;
  const isItem = typeof weapon.uuid === 'string' && parent && typeof parent === 'object' && parent.id;
  if (isItem) {
    const kind = parent.id === actor.id ? 'owned' : (parent.type === 'vehicle' ? 'vehicle' : null);
    if (!kind) return null;
    return { kind, id: weapon.id, uuid: weapon.uuid, ownerActorId: parent.id, ownerActorUuid: parent.uuid ?? null, name: weapon.name ?? null };
  }
  if (typeof isGenuineVirtualUnarmed === 'function' && isGenuineVirtualUnarmed(actor, weapon)) {
    return { kind: 'virtual-unarmed', id: weapon.id ?? null, uuid: null, ownerActorId: actor.id, ownerActorUuid: actor.uuid ?? null, name: weapon.name ?? null };
  }
  return null;
}

/**
 * @param {object} p
 * @param {object} p.actor attacker
 * @param {object} p.weapon
 * @param {string} [p.executionId]
 * @param {object|null} [p.forcePointTransaction] the transaction THIS attack committed; only its committed state and numeric result are read
 * @param {boolean} [p.forcePointIncludedInTotal] whether the committed Force Point die is already part of this attack's recorded total
 */
/** The ONE validity rule for a Force Point die result (provenance and the attack total share it): a positive integer NUMBER, never coerced. */
export const isDieResult = (v) => typeof v === 'number' && Number.isInteger(v) && v >= 1;
/** A stored Force Point record: committed true needs a real die result; committed false must carry bonus 0. Nothing is coerced. */
const isStoredBonus = (fp) => typeof fp.bonus === 'number' && (fp.committed === true ? isDieResult(fp.bonus) : fp.bonus === 0);

export function buildAttackProvenance({ actor, weapon, executionId = null, forcePointTransaction = null, forcePointIncludedInTotal = false, isGenuineVirtualUnarmed = defaultIsGenuineVirtualUnarmed } = {}) {
  const tx = forcePointTransaction;
  // Only an actual die result counts: a positive integer NUMBER. null, '', strings, arrays and booleans are never coerced (Number(null) is 0).
  const bonus = isDieResult(tx?.result) ? tx.result : NaN;
  const committed = !!tx && tx.committed === true && tx.rollbackAccepted !== true && Number.isFinite(bonus);
  return {
    version: ATTACK_PROVENANCE_VERSION,
    attackExecutionId: executionId ?? newAttackExecutionId(actor),
    attackerActorId: actor?.id ?? null,
    attackerActorUuid: actor?.uuid ?? null,
    weapon: describeAttackWeapon(actor, weapon, { isGenuineVirtualUnarmed }),
    forcePoint: { committed, bonus: committed ? bonus : 0, includedInTotal: committed && forcePointIncludedInTotal === true }
  };
}

/** Returns the provenance of an attack message only when it is structurally valid and belongs to this actor; otherwise null. */
export function readAttackProvenance(message, actor) {
  const flags = message?.flags?.['foundryvtt-swse'] ?? message?.getFlag?.('foundryvtt-swse', ATTACK_PROVENANCE_FLAG) ?? null;
  const p = flags?.[ATTACK_PROVENANCE_FLAG] ?? (message?.getFlag ? message.getFlag('foundryvtt-swse', ATTACK_PROVENANCE_FLAG) : null);
  return verifyAttackProvenance(p, actor);
}

export function verifyAttackProvenance(p, actor) {
  if (!p || typeof p !== 'object' || p.version !== ATTACK_PROVENANCE_VERSION) return null;
  if (typeof p.attackExecutionId !== 'string' || !p.attackExecutionId) return null;
  if (!actor?.id || p.attackerActorId !== actor.id) return null;
  const fp = p.forcePoint;
  if (!fp || typeof fp.committed !== 'boolean' || !isStoredBonus(fp) || typeof fp.includedInTotal !== 'boolean') return null;
  if (p.weapon !== null && p.weapon !== undefined && !WEAPON_KINDS.includes(p.weapon?.kind)) return null;
  return p;
}

/**
 * Resolves the weapon recorded in verified provenance. Never reads a button dataset. Fails closed (null) for any kind or identity it cannot prove.
 * @param {object} deps injected for tests and for the virtual strike builder: { fromUuidSync, buildVirtualUnarmedWeapon }
 */
export function resolveAttackWeapon(provenance, actor, deps = {}) {
  const w = provenance?.weapon;
  if (!w || !actor?.id || provenance.attackerActorId !== actor.id) return null;
  const lookup = deps.fromUuidSync ?? globalThis.fromUuidSync;
  if (w.kind === 'owned') {
    const item = actor.items?.get?.(w.id) ?? null;
    return item && (item.parent?.id ?? actor.id) === actor.id && w.ownerActorId === actor.id ? item : null;
  }
  if (w.kind === 'vehicle') {
    if (typeof lookup !== 'function' || !w.uuid) return null;
    let item = null;
    try { item = lookup(w.uuid); } catch { item = null; }
    const owner = item?.parent ?? null;
    if (!item || item.id !== w.id || !owner || owner.id !== w.ownerActorId || owner.type !== 'vehicle') return null;
    return item;
  }
  if (w.kind === 'virtual-unarmed') {
    const build = deps.buildVirtualUnarmedWeapon ?? defaultBuildVirtualUnarmedWeapon;
    if (typeof build !== 'function') return null;
    let built = null;
    try { built = build(actor); } catch { built = null; }
    return built && (built.id ?? null) === (w.id ?? null) ? built : null;
  }
  return null;
}
