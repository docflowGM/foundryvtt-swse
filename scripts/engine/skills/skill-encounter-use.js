/**
 * Skill Engine once-per-encounter use recording (F05-AMEND-QS, P5C-RATCHET-AMEND-20).
 *
 * `SkillEnforcementEngine.evaluate` is pure. When the exception it applies carries a once-per-encounter limit it reports the use in
 * `result.encounterUse` ({ featureKey, sourceName, oncePer }); the canonical caller (scripts/rolls/skills.js) hands that to this module,
 * which asks the one encounter-use authority (EncounterUseTracker) before the roll and records the use BEFORE rolling.
 *
 * Hybrid Tabletop Adjudication Policy: the limit is enforced and recorded only in a started combat; outside combat the table tracks it
 * and nothing is blocked or recorded. A check that does not complete releases the use (`release`).
 */
import { EncounterUseTracker } from "/systems/foundryvtt-swse/scripts/engine/feats/encounter-use-tracker.js";

/**
 * @returns {Promise<{ ok: boolean, reason?: string, recorded: boolean, release: () => Promise<void> }>}
 */
export async function beginSkillEncounterUse({ actor, permission, inCombat = !!globalThis.game?.combat?.started, tracker = EncounterUseTracker } = {}) {
  const use = permission?.encounterUse ?? null;
  const none = { ok: true, recorded: false, release: async () => {} };
  if (!use || use.oncePer !== 'encounter' || !inCombat) return none;
  if (!tracker.canUse(actor, use.featureKey, { oncePer: 'encounter' })) {
    return { ok: false, recorded: false, reason: `${use.sourceName} was already used this encounter.`, release: async () => {} };
  }
  let marked = false;
  try { marked = (await tracker.markUsed(actor, use.featureKey, { oncePer: 'encounter' })) === true; } catch (_err) { marked = false; }
  if (!marked) return { ok: false, recorded: false, reason: `${use.sourceName} encounter use could not be recorded; check not performed.`, release: async () => {} };
  return {
    ok: true,
    recorded: true,
    release: async () => { try { await tracker.clearUse?.(actor, use.featureKey); } catch (_err) { /* use stays recorded; GM review */ } }
  };
}
