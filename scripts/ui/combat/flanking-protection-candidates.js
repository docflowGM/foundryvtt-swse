/**
 * Watch Your Back holder candidates for the attack pre-roll dialog (AMEND-45 preparation, unprotected).
 *
 * Owner ruling (2026-12-30): the GM may name a Watch Your Back holder only from CURRENT ENCOUNTER PARTICIPANTS:
 *   1. the defender,
 *   2. combatants of the active combat,
 *   3. actors represented by tokens on the active scene,
 *   4. participants the GM declared for tokenless combat (resolved by the caller from an actor UUID).
 * The world actor collection is never enumerated. Candidates are deduplicated: a linked actor appears once however
 * many tokens represent it; an unlinked token is identified by its own token document (its synthetic actor), never
 * by its base actor. Only an authenticated GM receives candidates, so a player never sees hidden GM actors.
 *
 * Pure: every source is passed in. `defaultCandidateSources()` reads Foundry globals for production.
 */
import { ResolutionContext } from "/systems/foundryvtt-swse/scripts/engine/resolution/resolution-context.js";
import { RULES } from "/systems/foundryvtt-swse/scripts/engine/execution/rules/rule-enum.js";

const identityOf = (actor, tokenDoc) => {
  if (tokenDoc && tokenDoc.actorLink === false) return `token:${tokenDoc.uuid ?? tokenDoc.id}`;
  return `actor:${actor?.id ?? actor?.uuid}`;
};

/**
 * @param {object} p
 * @param {object|null} p.user              authenticated user (game.user)
 * @param {object|null} p.defenderActor     the attack's target actor
 * @param {object|null} [p.defenderToken]   the target's token document, when one exists
 * @param {Iterable<{actor:object, token?:object}>} [p.combatParticipants]
 * @param {Iterable<{actor:object, token?:object}>} [p.sceneParticipants]
 * @param {Iterable<{actor:object, token?:object}>} [p.declaredParticipants] GM-declared (tokenless)
 * @returns {Array<{key:string, actor:object, token:object|null, source:string, label:string}>}
 */
export function collectWatchYourBackCandidates({ user = null, defenderActor = null, defenderToken = null, combatParticipants = [], sceneParticipants = [], declaredParticipants = [] } = {}) {
  if (user?.isGM !== true) return [];
  const out = new Map();
  const add = (entry, source) => {
    const actor = entry?.actor ?? null;
    if (!actor) return;
    const token = entry?.token ?? null;
    const key = identityOf(actor, token);
    if (out.has(key)) return;
    if (!new ResolutionContext(actor).hasRule(RULES.NEGATE_ENEMY_FLANKING_BENEFITS)) return;
    out.set(key, { key, actor, token, source, label: actor.name ?? key });
  };
  if (defenderActor) add({ actor: defenderActor, token: defenderToken }, 'defender');
  for (const e of combatParticipants ?? []) add(e, 'combat');
  for (const e of sceneParticipants ?? []) add(e, 'scene');
  for (const e of declaredParticipants ?? []) add(e, 'declared');
  return [...out.values()];
}

/** Production sources from Foundry globals; nothing here reads game.actors. */
export function defaultCandidateSources() {
  const combat = globalThis.game?.combat ?? null;
  const scene = globalThis.canvas?.scene ?? globalThis.game?.scenes?.active ?? null;
  const fromToken = (t) => (t?.actor ? { actor: t.actor, token: t.document ?? t } : null);
  const combatParticipants = [...(combat?.combatants ?? [])]
    .map((c) => (c.actor ? { actor: c.actor, token: c.token ?? null } : null)).filter(Boolean);
  const sceneParticipants = [...(scene?.tokens ?? [])].map(fromToken).filter(Boolean);
  return { combatParticipants, sceneParticipants };
}
