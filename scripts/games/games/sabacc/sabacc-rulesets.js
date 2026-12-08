/**
 * Sabacc ruleset registry. A table's ruleset id is fixed when the table is created and never changes (ensureState only fills it in when absent),
 * so a saved or running table keeps the rules it started with. Unknown or not-yet-implemented ids are rejected with an error and no side effects.
 *
 *  - corellian-spike-holopad-wagered : the original Holopad house profile (frozen, unchanged).
 *  - corellian-spike-orsl-v1.1       : Outer Rim Sabacc League v1.1, p.2 "ORSL Rules" only (owner ruling SAB-RD-015).
 *  - traditional-weg-1989            : West End Games 1989; NOT implemented (source original unverified, SAB-RD-003).
 */
import { ORSL_RULESET_ID } from './sabacc-orsl-rules.js';

export const SABACC_LEGACY_RULESET_ID = 'corellian-spike-holopad-wagered';
export const SABACC_WEG_RULESET_ID = 'traditional-weg-1989';
export { ORSL_RULESET_ID };

export const SABACC_RULESETS = Object.freeze({
  [SABACC_LEGACY_RULESET_ID]: Object.freeze({
    id: SABACC_LEGACY_RULESET_ID, label: 'Corellian Spike — Holopad Wagered Variant', shortLabel: 'Holopad house rules', implemented: true, selectable: true, legacy: true
  }),
  [ORSL_RULESET_ID]: Object.freeze({
    id: ORSL_RULESET_ID, label: 'Corellian Spike — Outer Rim Sabacc League v1.1', shortLabel: 'ORSL v1.1', implemented: true, selectable: true, legacy: false,
    // p.2 "ORSL Rules": ante 20 to the Pot and 10 to the Sabacc Pot; buy from the deck 10; buy from the discard 20; fold (junk) penalty 10 into the pot.
    ante: 20, sabaccAnte: 10, buyDeckCost: 10, buyDiscardCost: 20, junkPenalty: 10, startingHandSize: 2, rounds: 3, market: false
  }),
  [SABACC_WEG_RULESET_ID]: Object.freeze({
    id: SABACC_WEG_RULESET_ID, label: 'Traditional Sabacc — West End Games 1989', shortLabel: 'WEG 1989', implemented: false, selectable: false, legacy: false
  })
});

export function getSabaccRuleset(id) { return SABACC_RULESETS[String(id || '')] || null; }
export function listSelectableSabaccRulesets() { return Object.values(SABACC_RULESETS).filter(r => r.implemented && r.selectable); }

/** Resolves the id for a NEW table. Missing = the legacy profile (existing behaviour); unknown or unimplemented ids fail with a useful message. */
export function validateNewSabaccRuleset(raw) {
  const id = String(raw || '').trim() || SABACC_LEGACY_RULESET_ID;
  const ruleset = getSabaccRuleset(id);
  if (!ruleset) return { ok: false, error: `Unknown Sabacc ruleset "${id}".` };
  if (!ruleset.implemented) return { ok: false, error: `${ruleset.label} is not available yet.` };
  return { ok: true, id, ruleset };
}
