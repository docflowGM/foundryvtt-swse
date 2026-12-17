/**
 * Run ledger: append-only journal of every document-affecting step, plus ownership reconciliation and the
 * cleanup guard.
 *
 * TEST TOOLING ONLY. Owner decision O-2: the provenance tag is written after finalization, so a crash between
 * finalization and tagging could leave an untagged actor. The ledger records intent BEFORE each write, so such an
 * actor is still discoverable. Anything whose ownership cannot be proven is QUARANTINED or UNPROVEN and is never
 * eligible for automatic deletion.
 *
 * The journal is plain JSON entries; the live adapter persists them (one JSON line per entry) so a restarted runner can
 * recover provenance without re-running committed sessions.
 */

export const LEDGER_SCHEMA = 'swse-playtest-ledger-v1';

/** Journal entry kinds, in the order they happen for one scenario. */
export const LEDGER_EVENT = Object.freeze({
  SESSION_STARTED: 'SESSION_STARTED',             // shell opened; sessionId recorded
  FINALIZE_REQUESTED: 'FINALIZE_REQUESTED',       // about to press Finalize (world actor may be materialized after this)
  FINALIZE_RESULT: 'FINALIZE_RESULT',             // finalizer outcome + actorId if known
  TAGGED: 'TAGGED',                               // provenance flag written through ActorEngine
  VERIFIED: 'VERIFIED',                           // post-persist verification done
  DELETED: 'DELETED'                              // cleanup removed this document
});

export const OWNERSHIP = Object.freeze({
  OWNED_TAGGED: 'OWNED_TAGGED',                   // tag + ledger + completedSessionId agree: deletable on request
  QUARANTINED_UNTAGGED: 'QUARANTINED_UNTAGGED',   // ledger says we finalized it, but no tag: keep, report, never auto-delete
  UNPROVEN: 'UNPROVEN'                            // anything else: never touch
});

export function createLedger({ runId }) {
  if (!runId) throw new Error('ledger requires runId');
  const entries = [];
  let seq = 0;
  return {
    schema: LEDGER_SCHEMA,
    runId,
    entries,
    append(event, data) {
      if (!LEDGER_EVENT[event]) throw new Error(`unknown ledger event ${event}`);
      const entry = { seq: (seq += 1), runId, event, ...data };
      entries.push(entry);
      return entry;
    },
    /** Rebuild from persisted lines after a crash. */
    load(lines) {
      for (const line of lines) {
        const entry = typeof line === 'string' ? JSON.parse(line) : line;
        if (entry.runId !== runId) continue;
        entries.push(entry);
        seq = Math.max(seq, entry.seq ?? 0);
      }
    },
    forScenario(scenarioId) { return entries.filter((e) => e.scenarioId === scenarioId); },
    /** True once a session was finalized successfully; a resumed run must not finalize it again. */
    isCommitted(scenarioId) {
      return entries.some((e) => e.scenarioId === scenarioId && e.event === LEDGER_EVENT.FINALIZE_RESULT && e.success === true);
    }
  };
}

/**
 * Classify one world actor's ownership by this run.
 *
 * Three independent factors are all required for OWNED_TAGGED:
 *   1. a provenance tag naming this runId and scenarioId;
 *   2. a ledger FINALIZE_RESULT for that scenario naming this actorId;
 *   3. the actor's system.progression.completedSessionId equal to the sessionId the ledger recorded.
 * Name prefixes are never evidence.
 *
 * @param {{ id: string, tag?: {runId?: string, scenarioId?: string}|null, completedSessionId?: string|null }} actor
 * @param {ReturnType<typeof createLedger>} ledger
 */
export function classifyActor(actor, ledger) {
  const finalizations = ledger.entries.filter((e) => e.event === LEDGER_EVENT.FINALIZE_RESULT && e.actorId === actor.id);
  const tag = actor.tag ?? null;
  const tagMatches = !!tag && tag.runId === ledger.runId;

  if (tagMatches) {
    // The actor's latest completed session must be one this run finalized ON THIS ACTOR: its chargen (the tagged
    // scenario) or any later level-up of the same actor recorded in the same ledger (Mode B continues the chargen run).
    const fin = finalizations.find((e) => isSessionEvidence(e.sessionId) && actor.completedSessionId === e.sessionId);
    const chargenOfTag = finalizations.some((e) => e.scenarioId === tag.scenarioId);
    if (fin && chargenOfTag) {
      return { ownership: OWNERSHIP.OWNED_TAGGED, scenarioId: tag.scenarioId, lastScenarioId: fin.scenarioId };
    }
    return { ownership: OWNERSHIP.UNPROVEN, scenarioId: tag.scenarioId, reason: 'tag present but ledger/session evidence does not match' };
  }

  // A tag naming a different run is conflicting evidence: never claim the actor.
  if (tag) return { ownership: OWNERSHIP.UNPROVEN, reason: 'tagged by a different run' };

  // No tag at all. If the ledger says we finalized it and the session id matches, we created it but never tagged it
  // (crash window). Quarantine: report it, never delete it automatically.
  const fin = finalizations.find((e) => isSessionEvidence(e.sessionId) && e.sessionId === actor.completedSessionId);
  if (fin) {
    return { ownership: OWNERSHIP.QUARANTINED_UNTAGGED, scenarioId: fin.scenarioId, reason: 'finalized by this run but never tagged' };
  }
  return { ownership: OWNERSHIP.UNPROVEN, reason: 'no evidence of ownership' };
}

/**
 * Ledger entries that reached FINALIZE_REQUESTED but have no matching TAGGED entry. These are the crash windows the
 * live runner must search the world for on restart (by completedSessionId), before doing anything else.
 */
export function pendingRecoveries(ledger) {
  const out = [];
  const byScenario = new Map();
  for (const e of ledger.entries) {
    if (!byScenario.has(e.scenarioId)) byScenario.set(e.scenarioId, []);
    byScenario.get(e.scenarioId).push(e);
  }
  for (const [scenarioId, events] of byScenario) {
    const requested = events.find((e) => e.event === LEDGER_EVENT.FINALIZE_REQUESTED);
    if (!requested) continue;
    const tagged = events.some((e) => e.event === LEDGER_EVENT.TAGGED);
    if (!tagged) {
      const result = events.find((e) => e.event === LEDGER_EVENT.FINALIZE_RESULT);
      out.push({ scenarioId, sessionId: requested.sessionId, actorId: result?.actorId ?? null, finalizeKnown: !!result, success: result?.success ?? null });
    }
  }
  return out;
}

/**
 * Session ids that production may stamp without identifying a session. Defect candidate D-10: the shell passes
 * `this.element?.dataset.sessionId || 'unknown'`, so a shell-driven finalization can stamp 'unknown'. Such a value
 * matches every actor finalized the same way and is therefore never ownership evidence.
 */
export const PLACEHOLDER_SESSION_IDS = Object.freeze(['unknown', 'null', 'undefined', '']);
export function isSessionEvidence(id) {
  return typeof id === 'string' && !PLACEHOLDER_SESSION_IDS.includes(id.trim().toLowerCase());
}

export const CLEANUP_POLICY = Object.freeze({ NONE: 'none', PASSED_ONLY: 'passed-only', ALL_OWNED: 'all-owned' });

/**
 * Decide whether cleanup may delete an actor. Only OWNED_TAGGED actors are ever deletable; QUARANTINED and UNPROVEN
 * actors are always refused. Failures are retained by default.
 *
 * @param {{ ownership: string, scenarioId?: string }} classification
 * @param {{ policy: string, scenarioStatus?: string, retainFailures?: boolean }} options
 */
export function canDelete(classification, { policy = CLEANUP_POLICY.NONE, scenarioStatus = null, retainFailures = true } = {}) {
  if (classification?.ownership !== OWNERSHIP.OWNED_TAGGED) return { allowed: false, reason: `ownership ${classification?.ownership ?? 'unknown'} is not proven` };
  if (policy === CLEANUP_POLICY.NONE) return { allowed: false, reason: 'cleanup policy is none' };
  const passed = scenarioStatus === 'PASS';
  if (policy === CLEANUP_POLICY.PASSED_ONLY && !passed) return { allowed: false, reason: 'policy passed-only and scenario did not pass' };
  if (policy === CLEANUP_POLICY.ALL_OWNED && !passed && retainFailures) return { allowed: false, reason: 'retainFailures is on' };
  if (!Object.values(CLEANUP_POLICY).includes(policy)) return { allowed: false, reason: `unknown policy ${policy}` };
  return { allowed: true, reason: 'owned and tagged by this run' };
}
