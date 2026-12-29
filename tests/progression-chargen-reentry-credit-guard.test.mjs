import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// Invariant (owner, 2026-12-28): a character must not regenerate starting credits by re-entering character creation after it has finished.
// The finalizer is the authoritative boundary (UI routing is a convenience): a chargen-mode finalization on an actor whose chargen completion is
// already recorded (or whose records conflict, or that is a pre-marker finished character) is refused BEFORE anything is compiled or applied.
for (const l of ['log', 'info', 'debug', 'warn', 'error']) console[l] = () => {};
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {}; globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.deepClone = (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.applications = { api: { ApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {}, DocumentSheetV2: class {}, DialogV2: class {} } };
globalThis.window = globalThis.window ?? { addEventListener() {}, removeEventListener() {}, __SWSE_CONTRACT_INITIALIZED__: false };
globalThis.localStorage = globalThis.localStorage ?? { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document = globalThis.document ?? { createElement: () => ({ style: {}, appendChild() {}, setAttribute() {} }), readyState: 'complete', addEventListener() {}, removeEventListener() {}, activeElement: null, body: { appendChild() {} }, head: { appendChild() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };

const { ProgressionFinalizer } = await import('../scripts/apps/progression-framework/shell/progression-finalizer.js');
const { ActorEngine } = await import(new URL('../scripts/governance/actor-engine/actor-engine.js', import.meta.url).href);
const calls = [];
const real = { compile: ProgressionFinalizer._compileMutationPlan, apply: ActorEngine.applyMutationPlan, legality: ProgressionFinalizer._assessChargenEntitlements };
ProgressionFinalizer._compileMutationPlan = async () => { calls.push('compile'); throw new Error('STOP: reached compile'); };
ActorEngine.applyMutationPlan = async () => { calls.push('apply'); throw new Error('STOP: reached apply'); };
ProgressionFinalizer._assessChargenEntitlements = async () => ({ ok: true, issues: [] });

const classItem = (level = 1) => ({ type: 'class', system: { level } });
const mk = (system, items = [], flags = {}) => ({ id: 'a1', name: 'Done', type: 'character', collection: {}, parent: null, system: { credits: 150, ...system }, flags, items });
const session = (id) => ({ mode: 'chargen', sessionId: id, progressionSession: { sessionId: id, mode: 'chargen', draftSelections: { class: { name: 'Soldier' }, attributes: { str: 10 }, survey: { startingCredits: 3000, startingCreditsResolved: true } } } });
const run = async (actor, s) => { calls.length = 0; s = { ...s, actor }; try { return await ProgressionFinalizer.finalize(s, actor); } catch (e) { return { threw: String(e.message) }; } };

try {
  // 1. Finished character (explicit completion marker), brand-new creation session id: must be refused, nothing compiled/applied.
  const finished = mk({ level: 1, progression: { chargenComplete: true, completedSessionId: 'sess-1', classLevels: [{ class: 'soldier', level: 1 }] } }, [classItem()]);
  let res = await run(finished, session('sess-NEW'));
  assert.equal(res.success, false, JSON.stringify(res)); assert.equal(res.code, 'CHARGEN_ALREADY_COMPLETE', JSON.stringify(res));
  assert.equal(res.committed, true, 'refusal must never let the draft lifecycle discard the real actor');
  assert.deepEqual(calls, [], 'nothing compiled or applied');

  // 2. Finalizer receipt flag only (flags.progression.chargen.completed) is also completion evidence.
  const receipt = mk({ level: 1 }, [classItem()], { 'foundryvtt-swse': { progression: { chargen: { completed: { completed: true } } } } });
  res = await run(receipt, session('sess-NEW'));
  assert.equal(res.code, 'CHARGEN_ALREADY_COMPLETE', JSON.stringify(res)); assert.deepEqual(calls, []);

  // 3. Pre-marker finished multi-level character (legacy-unverified) cannot re-run creation either.
  const legacy = mk({ level: 3, progression: { classLevels: [{ class: 'soldier', level: 3 }] } }, [classItem(3)]);
  res = await run(legacy, session('sess-NEW'));
  assert.equal(res.code, 'CHARGEN_ALREADY_COMPLETE', JSON.stringify(res)); assert.deepEqual(calls, []);

  // 4. Conflicting records are not an invitation to re-run creation.
  const conflict = mk({ level: 4, progression: { chargenComplete: true } }, [classItem(1)]);
  res = await run(conflict, session('sess-NEW'));
  assert.equal(res.code, 'CHARGEN_ALREADY_COMPLETE', JSON.stringify(res)); assert.deepEqual(calls, []);

  // 5. A genuinely unfinished character still reaches compilation (legitimate first creation is unaffected).
  const fresh = mk({ level: 0 }, []);
  res = await run(fresh, session('sess-FIRST'));
  assert.notEqual(res.code, 'CHARGEN_ALREADY_COMPLETE', JSON.stringify(res));
  assert.deepEqual(calls, ['compile'], 'first creation proceeds to the plan compiler');

  // 6. Level-up on a finished character is not touched by this guard (it never carries mode chargen).
  const lu = await run(finished, { mode: 'levelup', sessionId: 'sess-LU', progressionSession: { sessionId: 'sess-LU', mode: 'levelup' } });
  assert.notEqual(lu.code, 'CHARGEN_ALREADY_COMPLETE', JSON.stringify(lu));

  // 7. Same-session re-finalization keeps its existing, more specific refusal.
  res = await run(finished, session('sess-1'));
  assert.equal(res.alreadyFinalized, true, JSON.stringify(res));
} finally { ProgressionFinalizer._compileMutationPlan = real.compile; ActorEngine.applyMutationPlan = real.apply; ProgressionFinalizer._assessChargenEntitlements = real.legality; }
process.stdout.write('progression-chargen-reentry-credit-guard: ok\n');
