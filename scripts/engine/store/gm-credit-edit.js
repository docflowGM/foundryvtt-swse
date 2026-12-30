import { TransactionEngine } from "/systems/foundryvtt-swse/scripts/engine/store/transaction-engine.js";
import { settlementChainSettingOn } from "/systems/foundryvtt-swse/scripts/engine/store/settlement/foundry-adapters.js";

/**
 * A credit field edited on the sheet (owner ruling D-3): players cannot set their own balance; a GM edit is recorded as a TransactionEngine
 * credit adjustment (delta against the current balance, permission-checked and ledgered). Returns { status, result? } and never writes credits directly.
 */
export async function applyGovernedCreditEdit(actor, rawValue, { user = globalThis.game?.user, seen = null } = {}) {
  const next = Math.max(0, Math.floor(Number(rawValue)));
  if (!actor || !Number.isFinite(next)) return { status: 'ignored' };
  if (user?.isGM !== true) return { status: 'denied' };
  const current = Math.floor(Number(actor.system?.credits ?? 0) || 0);
  const delta = next - current;
  if (delta === 0) return { status: 'noop' };
  // WP-23: with the gate on, an absolute edit is a SET that rejects a stale assumption instead of overwriting an intervening change.
  // `seen` is the value the GM's field showed; it defaults to the current local copy, which is weaker (a sheet that was not re-rendered is not detected).
  if (settlementChainSettingOn()) {
    const seq = Number(actor.flags?.['foundryvtt-swse']?.chain?.credits?.seq) || 0;
    const result = await TransactionEngine.executeSettlementOperation({
      operationId: `sheet-credit-set:${actor.id}:${globalThis.foundry?.utils?.randomID?.(16) ?? Math.random().toString(36).slice(2, 18)}`, actorId: actor.id, pool: 'credits',
      kind: 'SET', target: next, expected: { seq, balance: Math.floor(Number(seen ?? current)) }, reason: 'GM credit edit on the character sheet', source: 'character-sheet-gm-credit-field',
      audit: { context: 'gm-credit-adjustment', reason: 'GM credit edit on the character sheet' }
    });
    return { status: result.status === 'APPLIED' ? 'adjusted' : (result.reason === 'CONFLICT' ? 'conflict' : 'failed'), result };
  }
  const result = await TransactionEngine.executeCreditAdjustment({
    actor,
    amount: delta,
    reason: 'GM credit edit on the character sheet',
    transactionContext: 'gm-credit-adjustment'
  }, { source: 'character-sheet-gm-credit-field' });
  return { status: result?.success ? 'adjusted' : 'failed', result };
}
