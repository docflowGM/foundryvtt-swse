import { TransactionEngine } from "/systems/foundryvtt-swse/scripts/engine/store/transaction-engine.js";

/**
 * A credit field edited on the sheet (owner ruling D-3): players cannot set their own balance; a GM edit is recorded as a TransactionEngine
 * credit adjustment (delta against the current balance, permission-checked and ledgered). Returns { status, result? } and never writes credits directly.
 */
export async function applyGovernedCreditEdit(actor, rawValue, { user = globalThis.game?.user } = {}) {
  const next = Math.max(0, Math.floor(Number(rawValue)));
  if (!actor || !Number.isFinite(next)) return { status: 'ignored' };
  if (user?.isGM !== true) return { status: 'denied' };
  const current = Math.floor(Number(actor.system?.credits ?? 0) || 0);
  const delta = next - current;
  if (delta === 0) return { status: 'noop' };
  const result = await TransactionEngine.executeCreditAdjustment({
    actor,
    amount: delta,
    reason: 'GM credit edit on the character sheet',
    transactionContext: 'gm-credit-adjustment'
  }, { source: 'character-sheet-gm-credit-field' });
  return { status: result?.success ? 'adjusted' : 'failed', result };
}
