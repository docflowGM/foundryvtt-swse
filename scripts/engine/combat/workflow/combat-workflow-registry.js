import { normalizeCombatAction } from "/systems/foundryvtt-swse/scripts/engine/combat/workflow/combat-action-normalizer.js";
import { buildCombatWorkflowContext } from "/systems/foundryvtt-swse/scripts/engine/combat/workflow/combat-context-builder.js";
import { CombatWorkflowResult } from "/systems/foundryvtt-swse/scripts/engine/combat/workflow/combat-workflow-result.js";

// Internal-routing trust. A nested `_runCanonicalCombatAction` call made by the workflow's own handlers is not gated a second time, but that
// trust must not be something a caller can claim: it is held by IDENTITY of an options object this module created (a private WeakSet), so a literal
// `{ __combatWorkflowRouted: true }`, a copy of a marked object, or a replayed one is not trusted.
const TRUSTED_ROUTED_OPTIONS = new WeakSet();
export function markWorkflowRouted(options = {}) {
  const marked = { ...options, __combatWorkflowRouted: true };
  TRUSTED_ROUTED_OPTIONS.add(marked);
  return marked;
}
export function isWorkflowRouted(options) {
  return !!options && typeof options === 'object' && options.__combatWorkflowRouted === true && TRUSTED_ROUTED_OPTIONS.has(options);
}

/**
 * Map what a handler returned to ONE outcome status (P5C-RATCHET-AMEND-29). A truthy return is not assumed to mean "completed":
 * a null/false return, an explicit failure, or a skipped no-op is `refused`; a handler-declared outcome is preserved as is;
 * `manual`/`reference` modes can only ever be `manual`; everything else that returned a real result is `resolved`.
 */
function classifyHandlerReturn(payload, meta) {
  const { mode } = meta;
  if (CombatWorkflowResult.isOutcome(payload)) {
    return { ...payload, ...meta, action: meta.action, context: meta.context };
  }
  if (payload?.cancelled === true) {
    // Only an explicit user back-out is `cancelled`. A bare { cancelled: true } from the roll path is a pre-roll hook VETO (for example a weapon that
    // must be reloaded first) and { cancelled: true, reason } from a feature handler is a refusal with a cause; nobody cancelled anything, so
    // both are `refused` with the reason kept (never silently relabelled as a user cancel).
    if (payload.userCancelled === true || payload.reason === 'user-cancelled') return CombatWorkflowResult.cancelled('user-cancelled', { ...meta, payload });
    return CombatWorkflowResult.refused(payload.reason ?? 'blocked-by-pre-roll-hook', { ...meta, detail: payload });
  }
  if (payload === null || payload === undefined || payload === false) return CombatWorkflowResult.refused('no-effect', meta);
  if (typeof payload === 'object' && (payload.success === false || payload.ok === false)) {
    return CombatWorkflowResult.refused(payload.reason ?? payload.message ?? 'handler-reported-failure', { ...meta, detail: payload });
  }
  if (typeof payload === 'object' && payload.skipped === true) {
    return CombatWorkflowResult.refused(payload.reason ?? 'skipped', { ...meta, detail: payload });
  }
  if (mode === 'manual' || mode === 'reference') return CombatWorkflowResult.manual(payload, meta);
  return CombatWorkflowResult.resolved(payload, meta);
}

/**
 * CombatWorkflowRegistry
 *
 * Thin routing shim for sheet combat actions. It normalizes the action and
 * preserves context, then delegates to the existing sheet/engine handlers.
 */
export class CombatWorkflowRegistry {
  constructor() {
    this.handlers = new Map();
  }

  static getDefault() {
    if (!globalThis.__swseCombatWorkflowRegistry) {
      globalThis.__swseCombatWorkflowRegistry = new CombatWorkflowRegistry();
    }
    return globalThis.__swseCombatWorkflowRegistry;
  }

  register(mode, handler) {
    if (!mode || typeof handler !== 'function') return this;
    this.handlers.set(String(mode), handler);
    return this;
  }

  getHandler(mode, providedHandlers = {}) {
    const key = String(mode || 'legacy');
    return providedHandlers?.[key]
      ?? this.handlers.get(key)
      ?? providedHandlers?.legacy
      ?? this.handlers.get('legacy')
      ?? null;
  }

  async execute({ actor = null, actionId = null, actionData = {}, options = {}, sheet = null, handlers = {} } = {}) {
    const action = normalizeCombatAction(actionId, actionData);
    if (action.executable === false) {
      return CombatWorkflowResult.refused('combat-action-not-executable', { action });
    }

    const context = buildCombatWorkflowContext({ actor, action, actionId, options, sheet });
    const mode = action.manualResolution === true
      ? 'manual'
      : (action.resolutionMode ?? 'legacy');
    const handler = this.getHandler(mode, handlers);

    if (!handler) {
      return CombatWorkflowResult.failed(`No combat workflow handler for ${mode}`, { action, context });
    }

    try {
      const payload = await handler({
        actor,
        action,
        actionId: action.id ?? actionId,
        options,
        sheet,
        context,
        workflowContext: context
      });
      return classifyHandlerReturn(payload, { action, context, mode });
    } catch (err) {
      console.error('[SWSE] Combat workflow execution failed:', err);
      ui?.notifications?.error?.('Combat action failed. Check console for details.');
      return CombatWorkflowResult.failed(err?.message ?? 'handler-failed', { action, context, error: err });
    }
  }
}

export default CombatWorkflowRegistry;
