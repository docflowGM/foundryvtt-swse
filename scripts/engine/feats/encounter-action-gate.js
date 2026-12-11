/**
 * Encounter action gate (F10): shared enforcement for printed "once per encounter, as a <action>" features.
 *
 * What is deterministic and therefore enforced here: the printed action cost (ActionEconomyConsumption) and the once-per-encounter limit
 * (EncounterUseTracker). What the table establishes stays DECLARED_CONTEXT: every printed circumstance the engine cannot verify (holstered weapon,
 * aboard a vehicle, line of sight, free hand ...) must be declared by the player or confirmed by the GM, and the source is recorded and shown.
 * Nothing here moves a token, rolls a check the printed rule does not make, or claims a benefit it did not apply: the chat card lists
 * exactly what was enforced and what the table resolves.
 *
 * Authorities reused, nothing new: ActionEconomyConsumption (spend + own rollback), EncounterUseTracker (flag per combat id, clearUse on rollback).
 * Outside an active combat there is no encounter: the action spend is a no-op (the Consumption helper says so) and the use is NOT recorded, so a
 * later combat is never locked out by a use made before it started.
 */
import { EncounterUseTracker } from "/systems/foundryvtt-swse/scripts/engine/feats/encounter-use-tracker.js";
import { SWSEChat } from "/systems/foundryvtt-swse/scripts/chat/swse-chat.js";

export const ENCOUNTER_ACTION_SOURCES = Object.freeze(['player-declared', 'gm-confirmed']);

// Injectable for offline tests (same pattern as TREAT_INJURY_TALENT_IO).
export const ENCOUNTER_ACTION_IO = {
  async spendAction(actor, actionType, metadata) {
    const { ActionEconomyConsumption } = await import('/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-consumption.js');
    return ActionEconomyConsumption.spend(actor, actionType, metadata);
  },
  inCombat: () => !!globalThis.game?.combat?.started,
  canUse: (actor, key) => EncounterUseTracker.canUse(actor, key, { oncePer: 'encounter' }),
  markUsed: (actor, key) => EncounterUseTracker.markUsed(actor, key, { oncePer: 'encounter' }),
  clearUse: (actor, key) => EncounterUseTracker.clearUse(actor, key),
  async postCard(actor, title, html, flags = {}) {
    return SWSEChat.postHTML({ actor, content: `<section class="swse-chat-card"><header><strong>${esc(title)}</strong></header>${html}</section>`, flags: { 'foundryvtt-swse': { encounterAction: true, ...flags } } });
  }
};

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const hasItem = (actor, type, name) => !!actor?.items?.some?.(i => i?.type === type && i?.system?.disabled !== true && String(i.name).toLowerCase() === String(name).toLowerCase());

/** Normalise `{ key: true | { value, source } }` declarations; a declaration is satisfied only by an explicit true from a known source. */
export function readDeclarations(required = [], given = {}) {
  const missing = [], accepted = [];
  for (const key of required) {
    const raw = given?.[key];
    const value = raw && typeof raw === 'object' ? raw.value === true : raw === true;
    const source = raw && typeof raw === 'object' ? raw.source : 'player-declared';
    if (!value || !ENCOUNTER_ACTION_SOURCES.includes(source)) { missing.push(key); continue; }
    accepted.push({ key, source });
  }
  return { missing, accepted };
}

/** Read-only availability (safe for UI rendering): never spends anything. */
export function canUseEncounterAction(actor, featureKey, io = ENCOUNTER_ACTION_IO) {
  if (!io.inCombat()) return { available: true, tracked: false };
  return { available: io.canUse(actor, featureKey) === true, tracked: true };
}

/**
 * Gate one use: declarations -> encounter limit -> action spend -> record use -> card. `run` (optional) performs the action's own mechanic
 * between the spend and the record (Accelerated Strike runs the Full Attack there); when it reports nothing happened the use is returned.
 */
export async function useEncounterAction(actor, def, { declared = {}, io = ENCOUNTER_ACTION_IO, details = '' } = {}) {
  const { key, label, actionType, requires = [], tableResolved = [], summary = '' } = def;
  const { missing, accepted } = readDeclarations(requires.map(r => r.key), declared);
  if (missing.length) {
    return { success: false, reason: 'declaration-required', missing: requires.filter(r => missing.includes(r.key)).map(r => r.label) };
  }
  const tracked = io.inCombat();
  if (tracked && io.canUse(actor, key) !== true) return { success: false, reason: 'already-used-this-encounter' };

  const action = await io.spendAction(actor, actionType, { actionName: label, abilitySourceRef: `encounter-action:${key}` });
  if (action?.permitted === false || action?.allowed === false) return { success: false, reason: 'insufficient-action' };

  let marked = !tracked;
  if (tracked) {
    marked = await io.markUsed(actor, key);
    if (!marked) { await action?.rollback?.(); return { success: false, reason: 'use-not-recorded' }; }
  }
  const outcome = { success: true, action, encounterUseTracked: tracked, declarations: accepted };
  try {
    const decl = accepted.map(a => `${esc(requires.find(r => r.key === a.key)?.label)} (${esc(a.source)})`).join('; ');
    await io.postCard(actor, label, `<p>${esc(actor.name)} uses ${esc(label)} as a ${esc(actionType)} action${tracked ? ' (once per encounter recorded)' : ' (no active encounter: use not recorded)'}.</p>`
      + (summary ? `<p>${esc(summary)}</p>` : '')
      + (decl ? `<p><em>Declared: ${decl}</em></p>` : '')
      + (tableResolved.length ? `<p><strong>Resolved at the table (not applied by Foundry):</strong> ${tableResolved.map(esc).join('; ')}.</p>` : '')
      + (details ? `<p>${esc(details)}</p>` : ''), { featureKey: key });
  } catch (_err) { outcome.cardFailed = true; }
  return outcome;
}

export default useEncounterAction;
