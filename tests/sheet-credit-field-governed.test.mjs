import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
// D-3 / F-STO-005 / F-UIS-001: the character-sheet credit FIELD no longer writes the wallet. The generic direct-field and bulk-submit paths exclude
// system.credits; a GM edit becomes a TransactionEngine adjustment (delta), a player edit is denied.
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll() {}, on() {} };
const { applyGovernedCreditEdit, filterSSotProtectedFields, isDirectFieldMutationPath } = await import(new URL('../scripts/sheets/v2/character-sheet/form.js', import.meta.url).href);
const { TransactionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/store/transaction-engine.js');

assert.equal(isDirectFieldMutationPath('system.credits'), false, 'credits never take the direct-field route');
assert.equal(isDirectFieldMutationPath('system.speed'), true, 'other system fields are unchanged');
assert.deepEqual(filterSSotProtectedFields({ system: { credits: 99999, speed: 6 } }), { 'system.speed': 6 }, 'the bulk submit drops credits');

const npc = await import(new URL('../scripts/sheets/v2/npc/npc-sheet-helpers.js', import.meta.url).href);
assert.equal(npc.isNpcSheetWritablePath('system.credits'), false, 'the NPC sheet no longer writes credits directly');
assert.equal(npc.isNpcStatblockAuthorityPath('system.credits'), false, 'credits are not a statblock-authority field');
assert.equal(npc.isNpcSheetWritablePath('system.speed'), true, 'other NPC fields are unchanged');

const calls = [];
const saved = TransactionEngine.executeCreditAdjustment;
TransactionEngine.executeCreditAdjustment = async (ctx, opts) => { calls.push({ amount: ctx.amount, context: ctx.transactionContext, source: opts.source }); return { success: true }; };
try {
  const actor = { id: 'a', system: { credits: 100 } };
  assert.deepEqual(await applyGovernedCreditEdit(actor, 5000, { user: { isGM: false } }), { status: 'denied' });
  assert.equal(calls.length, 0, 'a player edit never reaches the wallet');
  assert.deepEqual(await applyGovernedCreditEdit(actor, 100, { user: { isGM: true } }), { status: 'noop' });
  assert.equal(calls.length, 0);
  let r = await applyGovernedCreditEdit(actor, 250, { user: { isGM: true } });
  assert.equal(r.status, 'adjusted'); assert.deepEqual(calls[0], { amount: 150, context: 'gm-credit-adjustment', source: 'character-sheet-gm-credit-field' });
  r = await applyGovernedCreditEdit(actor, 40, { user: { isGM: true } });
  assert.equal(calls[1].amount, -60, 'a lower value is a negative adjustment');
  assert.equal((await applyGovernedCreditEdit(actor, 'abc', { user: { isGM: true } })).status, 'ignored');
  TransactionEngine.executeCreditAdjustment = async () => ({ success: false, error: 'refused' });
  assert.equal((await applyGovernedCreditEdit(actor, 7, { user: { isGM: true } })).status, 'failed');
  console.log('sheet credit field governed: ok');
} finally { TransactionEngine.executeCreditAdjustment = saved; }
