import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// WP-23 slice 2: GM credit and XP edits route through the chain ONLY when the test gate is on; gate off is untouched; a failing self-test refuses (no fallback).
// Real adapters (JournalEntry world documents, actor port) run over an in-memory Foundry fake. Offline evidence only.
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {}; globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.randomID ??= (n = 8) => Math.random().toString(36).slice(2, 2 + n).padEnd(n, 'x');
globalThis.foundry.utils.setProperty ??= (o, k, v) => { const parts = k.split('.'); let t = o; for (let i = 0; i < parts.length - 1; i++) t = (t[parts[i]] ??= {}); t[parts.at(-1)] = v; return true; };
globalThis.foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.applications = globalThis.foundry.applications ?? { api: { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => B } };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
const levelHooks = [];
globalThis.Hooks = { callAll: () => {}, on: () => {}, call: (name, ...a) => { if (name === 'swseXPLevelGained') levelHooks.push(a[1]); } };

const SeamAE = (await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js')).ActorEngine;
const { TransactionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/store/transaction-engine.js');
const { applyXP } = await import('/systems/foundryvtt-swse/scripts/engine/progression/xp-engine.js');
const { applyGovernedCreditEdit } = await import('/systems/foundryvtt-swse/scripts/engine/store/gm-credit-edit.js');
const { swseLogger } = await import('/systems/foundryvtt-swse/scripts/utils/logger.js');
for (const l of ['info', 'warn', 'error', 'debug', 'log']) if (swseLogger[l]) swseLogger[l] = () => {};

const setPath = (o, p, v) => { const parts = p.split('.'); let t = o; for (let i = 0; i < parts.length - 1; i++) t = (t[parts[i]] ??= {}); t[parts.at(-1)] = JSON.parse(JSON.stringify(v)); };
let n = 0; const ok = (m) => console.log(`  [${++n}] ${m} OK`);

function install({ gate, duplicatesAccepted = false, isGM = true }) {
  const actors = new Map(); const journal = new Map(); const calls = { plan: [], update: [], create: 0 };
  const actor = { id: 'ZZ', name: 'ZZ-X', isOwner: true, type: 'character', system: { credits: 600, xp: { total: 0 } }, flags: {}, items: [], effects: [], getFlag(s, k) { return this.flags?.[s]?.[k]; }, toObject() { return JSON.parse(JSON.stringify({ system: this.system, flags: this.flags })); } };
  actors.set('ZZ', actor);
  class JE { static async create(data, { keepId } = {}) {
      if (journal.has(data._id) && !duplicatesAccepted) throw new Error(`Journal Entry id [${data._id}] already exists`);
      calls.create++;
      const doc = { id: data._id, flags: JSON.parse(JSON.stringify(data.flags)), async update(u) { for (const [k, v] of Object.entries(u)) setPath(doc, k, v); return doc; }, async delete() { journal.delete(doc.id); } };
      journal.set(data._id, doc); return doc; } }
  globalThis.JournalEntry = JE;
  const store = {}; globalThis.game = { settings: { get: (s, k) => (k === 'wp23-settlement-chain' ? gate : (k === 'enableExperienceSystem' ? true : store[k])), set: async (s, k, v) => { store[k] = JSON.parse(JSON.stringify(v)); } }, user: { id: 'gm1', isGM, name: 'GM' }, actors: { get: (id) => actors.get(id) }, journal: { get: (id) => journal.get(id) } };
  SeamAE.applyMutationPlan = async (a, plan) => { calls.plan.push(plan); for (const [k, v] of Object.entries(plan.set ?? {})) setPath(a, k, v); return { success: true }; };
  SeamAE.updateActor = async (a, data) => { calls.update.push(data); for (const [k, v] of Object.entries(data)) setPath(a, k, v); return a; };
  return { actor, journal, calls };
}

// 1. gate OFF: applyXP uses the old direct update; no chain document is created
{
  const w = install({ gate: false });
  const r = await applyXP(w.actor, 500);
  assert.equal(r.applied, true); assert.equal(w.actor.system.xp.total, 500);
  assert.equal(w.calls.update.length, 1); assert.equal(w.journal.size, 0); assert.equal(w.calls.create, 0);
  assert.equal(w.actor.flags['foundryvtt-swse']?.chain, undefined);
  ok('gate off: applyXP takes the existing path; no settlement document and no chain flag');
}
// 1b. gate OFF (the default): a GM credit adjustment and the sheet GM credit edit behave exactly as before: they SUCCEED on the old path and create no chain document
{
  const w = install({ gate: false });
  const r = await TransactionEngine.executeCreditAdjustment({ actor: w.actor, amount: 400, transactionContext: 'gm-credit-adjustment', reason: 'bonus', idempotencyKey: 'gm-off-1' });
  assert.equal(r.success, true, 'gate off: the GM edit is not refused'); assert.ok(!r.chained && !r.refused);
  assert.equal(w.actor.system.credits, 1000); assert.equal(w.journal.size, 0); assert.equal(w.calls.create, 0);
  assert.equal(w.actor.flags['foundryvtt-swse']?.chain, undefined);
  const e = await applyGovernedCreditEdit(w.actor, 1500, { user: globalThis.game.user });
  assert.equal(e.status, 'adjusted'); assert.equal(w.actor.system.credits, 1500); assert.equal(w.journal.size, 0);
  ok('gate off (default): GM credit adjustment and the sheet GM credit edit succeed on the existing path with no settlement document and no refusal');
}
// 2. gate ON: XP via the chain; duplicate key is a duplicate (applied:false), level hook once
{
  const w = install({ gate: true });
  levelHooks.length = 0;
  const r = await applyXP(w.actor, 1000, { idempotencyKey: 'job-9:xp:actor:ZZ' });
  assert.equal(r.applied, true); assert.equal(w.actor.system.xp.total, 1000); assert.equal(w.actor.flags['foundryvtt-swse'].chain.xp.seq, 1);
  assert.equal(w.calls.update.length, 0, 'no direct updateActor on the chain path');
  assert.equal(levelHooks.length, 1, 'level-gained hook fired once');
  const again = await applyXP(w.actor, 1000, { idempotencyKey: 'job-9:xp:actor:ZZ' });
  assert.equal(again.applied, false); assert.equal(again.duplicate, true); assert.equal(w.actor.system.xp.total, 1000); assert.equal(levelHooks.length, 1);
  ok('gate on: XP award goes through the chain exactly once; a replay reports applied:false, duplicate:true and changes nothing (no false "awarded")');
}
// 3. gate ON but self-test fails: refuse, no fallback to the old path
{
  const w = install({ gate: true, duplicatesAccepted: true });
  const r = await applyXP(w.actor, 500);
  assert.equal(r, null); assert.equal(w.actor.system.xp.total, 0); assert.equal(w.calls.update.length, 0);
  const c = await TransactionEngine.executeCreditAdjustment({ actor: w.actor, amount: 100, transactionContext: 'gm-credit-adjustment', reason: 't' });
  assert.equal(c.success, false); assert.equal(c.refused, true); assert.equal(w.actor.system.credits, 600); assert.equal(w.calls.plan.length, 0);
  ok('gate on + failing self-test: XP and credit operations REFUSE; nothing written, no fallback to the old path');
}
// 4. gate ON: GM credit adjustment via chain with ledger entry, retry by idempotency key, insufficient refused
{
  const w = install({ gate: true });
  const r = await TransactionEngine.executeCreditAdjustment({ actor: w.actor, amount: 400, transactionContext: 'gm-credit-adjustment', reason: 'bonus', idempotencyKey: 'gm-bonus-1' });
  assert.equal(r.success, true); assert.equal(r.chained, true); assert.equal(r.creditsAfter, 1000); assert.equal(w.actor.system.credits, 1000);
  const tx = Object.values(w.actor.flags['foundryvtt-swse'].transactions ?? {});
  assert.equal(tx.length, 1); assert.equal(tx[0].amount, 400); assert.equal(tx[0].context, 'gm-credit-adjustment'); assert.equal(tx[0].creditsBefore, 600);
  const dup = await TransactionEngine.executeCreditAdjustment({ actor: w.actor, amount: 400, transactionContext: 'gm-credit-adjustment', reason: 'bonus', idempotencyKey: 'gm-bonus-1' });
  assert.equal(dup.success, true); assert.equal(dup.duplicate, true); assert.equal(w.actor.system.credits, 1000);
  assert.equal(Object.values(w.actor.flags['foundryvtt-swse'].transactions).length, 1, 'no second ledger entry');
  const over = await TransactionEngine.executeCreditAdjustment({ actor: w.actor, amount: -5000, transactionContext: 'gm-credit-adjustment', reason: 'too much' });
  assert.equal(over.success, false); assert.equal(w.actor.system.credits, 1000);
  ok('gate on: GM credit adjustment goes through the chain with its ledger entry written in the same update; replay is a no-op; overdraw rejected');
}
// 5. non-GM with the gate on: refused
{
  const w = install({ gate: true, isGM: false });
  const r = await TransactionEngine.executeCreditAdjustment({ actor: w.actor, amount: 10, transactionContext: 'gm-credit-adjustment', reason: 'x' });
  assert.equal(r.success, false); assert.equal(w.actor.system.credits, 600);
  ok('gate on + non-GM: refused (authority is the authenticated user)');
}
// 6. sheet GM edit: SET with stale-assumption rejection
{
  const w = install({ gate: true });
  const a = await applyGovernedCreditEdit(w.actor, 1500, { user: globalThis.game.user });
  assert.equal(a.status, 'adjusted'); assert.equal(w.actor.system.credits, 1500);
  const stale = await applyGovernedCreditEdit(w.actor, 900, { user: globalThis.game.user, seen: 600 }); // the GM's sheet still showed 600
  assert.equal(stale.status, 'conflict'); assert.equal(w.actor.system.credits, 1500);
  const gmOffPlayer = await applyGovernedCreditEdit(w.actor, 10, { user: { isGM: false } });
  assert.equal(gmOffPlayer.status, 'denied');
  ok('gate on: sheet GM credit edit is a SET; an edit based on a stale view is a conflict and does not overwrite; players are denied as before');
}
console.log(`wp23-settlement-routing: ${n} checks passed (offline, in-memory Foundry fake)`);
