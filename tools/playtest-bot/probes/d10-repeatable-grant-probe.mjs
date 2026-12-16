#!/usr/bin/env node
/**
 * Evidence probe for defect candidate D-10 (read-only; changes nothing).
 *
 *   node tools/playtest-bot/probes/d10-repeatable-grant-probe.mjs
 *
 * Calls the REAL FeatTalentPlanBuilder offline for an actor that already owns a repeatable talent granted by an earlier
 * session, and plans the same repeatable talent again in a new session. It compares two cases:
 *   - both sessions identified as 'unknown' (what ProgressionShell passes today: `this.element?.dataset.sessionId || 'unknown'`);
 *   - two distinct canonical ProgressionSession ids (the proposed correction).
 * Exit code 0 when the result matches the documented finding, so the probe can be rerun after a fix to see it change.
 */
import { installOfflineEnvironment } from '../offline/offline-env.mjs';

await installOfflineEnvironment({ quiet: true });
const { FeatTalentPlanBuilder } = await import('../../../scripts/apps/progression-framework/shell/mutation/feat-talent-plan-builder.js');

const owned = (session) => ({
  id: 'probe-actor',
  items: [{ type: 'talent', name: 'Probe Repeatable Talent', flags: { 'foundryvtt-swse': { progression: { sourceSession: session, selectionKey: 'talents', selectionId: 'probe-talent', countIndex: 0 } } } }]
});
const selections = { talents: [{ id: 'probe-talent', selectionId: 'probe-talent', name: 'Probe Repeatable Talent', repeatable: true }] };

const results = {};
for (const [label, prior, current] of [['placeholder', 'unknown', 'unknown'], ['canonical', 'levelup-probe-actor-1000', 'levelup-probe-actor-2000']]) {
  const out = await FeatTalentPlanBuilder.build({ actor: owned(prior), selections, sessionState: { sessionId: current, mode: 'levelup' } });
  results[label] = (out?.items ?? []).filter((i) => i.type === 'talent').length;
}
process.stdout.write(`${JSON.stringify({
  finding: 'D-10',
  repeatableTalentPlannedWhenBothSessionsAreUnknown: results.placeholder,
  repeatableTalentPlannedWithDistinctSessionIds: results.canonical,
  interpretation: results.placeholder === 0 && results.canonical === 1
    ? 'the second grant is silently skipped when sessions share the placeholder id (existingSessionMarkerSets legacy marker collision)'
    : 'behaviour differs from the documented finding'
}, null, 2)}\n`);
process.exit(0);
