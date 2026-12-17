/**
 * Chargen driver: walks one fresh chargen session step by step through a port, using production candidate pools and
 * production commit paths only.
 *
 * TEST TOOLING ONLY. Port-agnostic: the offline port (Phase A) and the Fast Mode live port (Phase B) expose the same
 * methods (open, currentStepId, currentPlugin, stepData, focus, details, commitItem, action, domControl, next,
 * preflight/finalize). The level-up driver is separate (drivers/levelup-driver.mjs); they share only core/ and report/.
 *
 * The driver never retries a failed scenario with different picks and never skips a step that production says is
 * blocking. A refusal from Next after the adapter believed the step was complete is a FAIL_DEAD_END with the exact
 * blocking text production produced.
 */

import { createRng } from '../core/prng.mjs';
import { createTrace } from '../core/trace.mjs';
import { statusForReason, STATUS } from '../core/scenario.mjs';
import { adapterFor, installDialogResponder, remainingPicks } from './chargen-adapters.mjs';

const MAX_STEPS = 40;

/**
 * @param {object} args
 * @param {object} args.scenario   catalog slot (suite chargen)
 * @param {object} args.port       offline or live port
 * @param {object} args.env        environment (dialog responder, notifications)
 * @param {object} args.coverage   coverage counters (snapshot is recorded before the run)
 */
export async function runChargenScenario(args) {
  return runProgressionScenario({ ...args, resolveAdapter: adapterFor });
}

/**
 * Shared step loop for every progression workflow driver. Workflow drivers (chargen, level-up) differ only in which
 * adapter handles which step; acceptance gates, reports and denominators stay separate per suite.
 * @param {object} args
 * @param {(stepId: string) => Function|null} args.resolveAdapter
 */
export async function runProgressionScenario({ scenario, port, env, coverage, resolveAdapter }) {
  const started = Date.now();
  const coverageSnapshot = coverage.snapshot();
  const rng = createRng(scenario.seed);
  const trace = createTrace(scenario);
  const ctx = { scenario, port, env, rng, coverage, trace };
  const steps = [];
  let outcome = null;

  try {
    installDialogResponder(ctx);
    await port.open();
    trace.note('step-list', { at: 'open', steps: port.stepIds(), skippedOffline: port.skippedOffline?.() ?? [] });

    for (let i = 0; i < MAX_STEPS; i += 1) {
      const stepId = port.currentStepId();
      if (!stepId) { outcome = { reason: 'FAIL_HARNESS', detail: 'no current step' }; break; }
      const listBefore = port.stepIds().join('|');
      const adapter = resolveAdapter(stepId);
      const record = { stepId, remainingBefore: remainingPicks(port.currentPlugin()) };
      steps.push(record);

      if (adapter) {
        const r = await adapter(ctx);
        record.adapter = r.ok ? 'ok' : r.reason;
        if (!r.ok) { outcome = { reason: r.reason, detail: r.detail, stepId }; break; }
      } else {
        record.adapter = 'none';
        const issues = port.blockingIssues();
        if (issues.length) { outcome = { reason: 'NOT_IMPLEMENTED', detail: `no adapter for blocking step ${stepId}: ${issues[0]}`, stepId }; break; }
      }

      const listAfter = port.stepIds().join('|');
      if (listAfter !== listBefore) trace.note('step-list', { at: stepId, steps: port.stepIds() });

      const nav = await port.next(stepId);
      record.next = nav.refused ? 'refused' : nav.atEnd ? 'end' : 'moved';
      if (nav.refused) {
        outcome = { reason: 'FAIL_DEAD_END', detail: `Next refused on ${stepId}: ${nav.issues[0]}`, stepId, issues: nav.issues };
        break;
      }
      if (nav.atEnd) break;
    }
    if (!outcome && steps.length >= MAX_STEPS) outcome = { reason: 'FAIL_HARNESS', detail: `exceeded ${MAX_STEPS} steps` };

    let preflight = null;
    if (!outcome) {
      preflight = port.preflight ? await port.preflight() : null;
      if (preflight && !preflight.ok) {
        outcome = {
          reason: 'FAIL_FINALIZATION',
          detail: preflight.error
            || (preflight.validation && !preflight.validation.isValid ? `plan invalid: ${(preflight.validation.errors ?? []).join('; ')}` : null)
            || (preflight.prereq && !preflight.prereq.ok ? `prerequisite re-check: ${(preflight.prereq.errors ?? []).join('; ')}` : 'preflight failed')
        };
      }
    }

    const status = outcome ? statusForReason(outcome.reason) : STATUS.PASS;
    return {
      scenarioId: scenario.scenarioId,
      suite: scenario.suite,
      status,
      reason: outcome?.reason ?? null,
      detail: outcome?.detail ?? null,
      failedStep: outcome?.stepId ?? null,
      steps,
      coverageSnapshot,
      trace: trace.toJSON(),
      preflight: preflight ? summarizePreflight(preflight) : null,
      plan: preflight?.plan ?? null,
      session: port.session?.draftSelections ?? null,
      durationMs: Date.now() - started
    };
  } catch (err) {
    return {
      scenarioId: scenario.scenarioId,
      suite: scenario.suite,
      // Live ports throw typed errors (LivePortError.reason, e.g. BLOCKED_ENVIRONMENT when the shell never settles).
      status: statusForReason(err?.reason ?? 'FAIL_HARNESS'),
      reason: err?.reason ?? 'FAIL_HARNESS',
      detail: `${err?.name ?? 'Error'}: ${err?.message ?? err}`,
      errorDetail: err?.detail ?? null,
      stack: String(err?.stack ?? '').split('\n').slice(0, 6),
      failedStep: port.currentStepId?.() ?? null,
      steps,
      coverageSnapshot,
      trace: trace.toJSON(),
      durationMs: Date.now() - started
    };
  }
}

function summarizePreflight(p) {
  return {
    ok: p.ok,
    dryRunSuccess: p.dryRunSuccess,
    error: p.error,
    planValid: p.validation?.isValid ?? null,
    planErrors: p.validation?.errors ?? [],
    planWarnings: p.validation?.warnings ?? [],
    prereqOk: p.prereq?.ok ?? null,
    prereqErrors: p.prereq?.errors ?? [],
    prereqWarnings: p.prereq?.warnings ?? []
  };
}
