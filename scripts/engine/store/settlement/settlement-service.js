/**
 * WP-23 settlement service: the only entry to the slot chain. Called by TransactionEngine.executeSettlementOperation (the existing credit/XP authority).
 * Gate off or self-test failed => REFUSED. There is no fallback to the old write path: a caller that wants the old behavior calls the old API explicitly.
 */
import { applyOperation, healPool, STATUS } from '/systems/foundryvtt-swse/scripts/engine/store/settlement/slot-chain.js';
import { foundryDocStore, foundryActorPort, evaluateGate } from '/systems/foundryvtt-swse/scripts/engine/store/settlement/foundry-adapters.js';

/** One id per browser page load: two tabs of one GM are two executors. */
export const PAGE_SESSION_ID = `s${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;

export const REFUSED = 'REFUSED';

export async function executeSettlementOperation(input = {}, deps = {}) {
  const gate = await (deps.evaluateGate ?? evaluateGate)(deps.gateDeps);
  if (!gate.enabled) return { status: REFUSED, reason: gate.reason, error: `Settlement chain unavailable (${gate.reason}); nothing was changed.` };

  const user = deps.user?.() ?? globalThis.game?.user;
  // Authority comes from the authenticated user, never from caller-supplied flags.
  if (user?.isGM !== true) return { status: REFUSED, reason: 'not-a-gm', error: 'Only a GM may issue a settlement operation.' };
  const op = {
    ...input,
    requester: { userId: user.id, role: 'GM', source: input.source ?? 'gm-tool' },
    executor: { userId: user.id, sessionId: deps.sessionId ?? PAGE_SESSION_ID }
  };
  const ctx = {
    docs: deps.docs ?? foundryDocStore(),
    port: deps.port ?? foundryActorPort(),
    fence: deps.fence ?? (async () => true), // lease-epoch fence is wired in slice 2 (reuses equipment-executor-lease.js)
    now: deps.now ?? (() => Date.now()),
    sleep: deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)))
  };
  try {
    return { ...(await applyOperation(ctx, op)), evidence: gate.evidence };
  } catch (error) {
    // An unknown failure is never reported as an ordinary failure a caller could safely retry blindly: the operation id makes the retry safe, say so.
    return { status: STATUS.INDETERMINATE, operationId: op.operationId, error: error?.message ?? String(error), retrySafe: true };
  }
}

export async function healSettlementPool(actorId, pool, deps = {}) {
  const ctx = { docs: deps.docs ?? foundryDocStore(), port: deps.port ?? foundryActorPort(), fence: async () => true, now: () => Date.now(), sleep: async () => {} };
  return healPool(ctx, actorId, pool);
}
