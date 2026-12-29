// FC-001 damage-receipt amendment (P5C-RATCHET-AMEND-26): behavioral cases against the real chat-interaction-bridge handler.
// Executed offline: real bridge and real buildDamagePacket; only DamageSystem.applyPacketToActor, the message flag store and canvas are stubbed.
// This does not fix FC-029 (Force power spend) or FC-003 (unowned-actor writes).
// Self-registers the Foundry path loader/shims so the rolling runner (which only preloads a fixed list) can run this file directly.
await import('./helpers/foundry-shim/preload.mjs');
globalThis.HTMLElement = globalThis.HTMLElement ?? class {};
const warns = [];
globalThis.ui = { notifications: { warn: m => warns.push(String(m)), info: () => {}, error: () => {} } };
const hooks = {};
globalThis.Hooks = { on: (n, f) => { hooks[n] = f; }, once() {}, callAll() {} };

const { ChatInteractionBridge } = await import('/systems/foundryvtt-swse/scripts/ui/chat/chat-interaction-bridge.js');
const { DamageSystem } = await import('/systems/foundryvtt-swse/scripts/combat/damage-system.js');

const results = [];
function makeMessage({ failFlagWrite = false, receipts = [], noSetFlag = false } = {}) {
  const flags = { damageApplications: receipts };
  return {
    flags,
    getFlag: (_s, k) => flags[k],
    ...(noSetFlag ? {} : { setFlag: async (_s, k, v) => { if (failFlagWrite) throw new Error('flag write refused'); flags[k] = v; } })
  };
}
// uuid-bearing fake actors. linked=true tokens share the world actor (same object); unlinked tokens get synthetic actors that share id but not uuid.
const world = { id: 'A', uuid: 'Actor.A', name: 'World A', system: { hp: { value: 20 } } };
const synth = (n) => ({ id: 'A', uuid: `Scene.S.Token.T${n}.Actor.A`, name: `Synth ${n}`, system: { hp: { value: 20 } } });
const tok = (a) => ({ actor: a });
const other = (id) => ({ id, uuid: `Actor.${id}`, name: id, system: { hp: { value: 20 } } });

async function click(message, { target = null, controlled = [], actors = {}, gm = true } = {}) {
  game.actors = { get: id => actors[id] ?? null };
  game.user = { isGM: gm }; game.i18n = { localize: k => k };
  globalThis.canvas = { tokens: { controlled, placeables: [] } };
  const button = { dataset: { rawAmount: '10', weapon: 'w1', ...(target ? { target } : {}) } };
  const root = new HTMLElement();
  root.querySelector = () => null; root.classList = { add() {}, remove() {}, contains: () => false }; root.dataset = {};
  root.querySelectorAll = sel => (sel === '.swse-apply-damage-btn' ? [button] : []);
  button.addEventListener = (_e, fn) => { button.fire = fn; };
  button.dataset.swseApplyDamageBound = undefined;
  ChatInteractionBridge.bind(message, root);
  warns.length = 0;
  try { await button.fire({ preventDefault() {}, stopPropagation() {} }); } catch (err) { return { threw: err }; }
  return {};
}
let applied; // uuid -> count
function stubApply(plan) { // plan: uuid -> 'ok' | 'null' | 'throw'
  applied = {};
  DamageSystem.applyPacketToActor = async (actor) => {
    const mode = plan[actor.uuid] ?? 'ok';
    if (mode === 'throw') throw new Error('refused');
    if (mode === 'null') return null;
    applied[actor.uuid] = (applied[actor.uuid] ?? 0) + 1;
    return { success: true, applied: 10, newHP: 10, resolution: {} };
  };
}
const keys = m => (m.flags.damageApplications ?? []).map(r => r.key).sort();

async function run(name, tag, fn) {
  try { await fn(); results.push([name, tag, true]); } catch (e) { results.push([name, tag, false, e.message]); }
}
const eq = (a, b, msg) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`); };

const B = other('B');
await run('1 targeted: null result writes no receipt; retry succeeds once', '[MAIN-FAILS]', async () => {
  const m = makeMessage(); stubApply({ 'Actor.B': 'null' });
  await click(m, { target: 'B', actors: { B } });
  eq(keys(m), [], 'no receipt after refused apply');
  stubApply({}); await click(m, { target: 'B', actors: { B } });
  eq(keys(m), ['w1:B'], 'one receipt after success'); eq(applied, { 'Actor.B': 1 }, 'applied once');
});
await run('2 targeted: throwing apply writes no receipt', '[MAIN-PASSES]', async () => {
  const m = makeMessage(); stubApply({ 'Actor.B': 'throw' });
  await click(m, { target: 'B', actors: { B } });
  eq(keys(m), [], 'no receipt after thrown apply');
});
await run('3 targeted: success -> one receipt; second click refused, no re-damage', '', async () => {
  const m = makeMessage(); stubApply({});
  await click(m, { target: 'B', actors: { B } }); await click(m, { target: 'B', actors: { B } });
  eq(keys(m), ['w1:B'], 'one receipt'); eq(applied, { 'Actor.B': 1 }, 'damage once');
});
await run('4 selected: 3 tokens, one fails -> receipts for successes only; retry hits only the failed one', '[MAIN-FAILS]', async () => {
  const [x, y, z] = [other('X'), other('Y'), other('Z')]; const m = makeMessage();
  stubApply({ 'Actor.Y': 'null' });
  await click(m, { controlled: [tok(x), tok(y), tok(z)] });
  eq(keys(m), ['w1:selected:Actor.X', 'w1:selected:Actor.Z'], 'receipts for X and Z only');
  stubApply({}); await click(m, { controlled: [tok(x), tok(y), tok(z)] });
  eq(applied, { 'Actor.Y': 1 }, 'retry damages only Y');
});
await run('5 selected: no token -> warning, no receipt, no apply', '[MAIN-FAILS]', async () => {
  const m = makeMessage(); stubApply({});
  // main: DamageSystem._getSelectedTokens warns, applyPacketToSelected returns null, receipt still written
  await click(m, { controlled: [] });
  eq(keys(m), [], 'no receipt'); eq(applied, {}, 'no apply');
});
await run('6 receipt write failure after successful apply keeps damage applied', '', async () => {
  const m = makeMessage({ failFlagWrite: true }); stubApply({});
  const r = await click(m, { target: 'B', actors: { B } });
  if (r.threw) throw r.threw; eq(applied, { 'Actor.B': 1 }, 'damage stays applied');
});
await run('7 legacy <weapon>:selected receipt: fail closed, no damage, GM reconciliation message', '[MAIN-FAILS: wording only]', async () => {
  const m = makeMessage({ receipts: [{ key: 'w1:selected', targetId: null, amount: 10, appliedAt: 1 }] }); stubApply({});
  await click(m, { controlled: [tok(other('X')), tok(other('Y'))] });
  eq(applied, {}, 'no damage on legacy-receipted message'); eq(keys(m), ['w1:selected'], 'legacy receipt untouched, none added');
  if (!warns.some(w => /GM/.test(w) && /reconcil/i.test(w))) throw new Error('warning must direct the GM to reconcile; got ' + JSON.stringify(warns));
});
await run('7a linked tokens of one actor: damaged once, one receipt (uuid Actor.A)', '[MAIN-FAILS]', async () => {
  const m = makeMessage(); stubApply({});
  await click(m, { controlled: [tok(world), tok(world)] });
  eq(applied, { 'Actor.A': 1 }, 'deduplicated BEFORE applying'); eq(keys(m), ['w1:selected:Actor.A'], 'one receipt');
  await click(m, { controlled: [tok(world), tok(world)] }); eq(applied, { 'Actor.A': 1 }, 'retry does not double-apply');
});
await run('7a unlinked tokens sharing a base actor id: each damaged and receipted separately', '[MAIN-FAILS]', async () => {
  const m = makeMessage(); stubApply({}); const [s1, s2, s3] = [synth(1), synth(2), synth(3)];
  await click(m, { controlled: [tok(s1), tok(s2), tok(s3)] });
  eq(Object.values(applied), [1, 1, 1], 'three applications'); eq(keys(m).length, 3, 'three distinct receipts');
  await click(m, { controlled: [tok(s1), tok(s2), tok(s3)] }); eq(Object.values(applied), [1, 1, 1], 'no double-apply on retry');
});
await run('7b partial failure, new-format receipts, retry: only missing actors damaged', '[MAIN-FAILS]', async () => {
  const [x, y, z] = [other('X'), other('Y'), other('Z')]; const m = makeMessage();
  stubApply({ 'Actor.Y': 'null', 'Actor.Z': 'null' });
  await click(m, { controlled: [tok(x), tok(y), tok(z)] });
  stubApply({}); await click(m, { controlled: [tok(x), tok(y), tok(z)] });
  eq(applied, { 'Actor.Y': 1, 'Actor.Z': 1 }, 'X not re-damaged');
});
await run('7b-corrected legacy receipt present (recipient set unknowable): NO selective retry, fail closed', '[MAIN-PASSES-PARTIAL]', async () => {
  const m = makeMessage({ receipts: [{ key: 'w1:selected', amount: 10, appliedAt: 1 }] }); stubApply({});
  await click(m, { controlled: [tok(other('X')), tok(other('Y')), tok(other('Z'))] });
  eq(applied, {}, 'nobody is damaged: legacy receipts do not record which tokens were hit');
});

await run('8 receipt persistence failure after landed damage: explicit may-have-applied / reconcile warning (targeted)', '[MAIN-FAILS]', async () => {
  const m = makeMessage({ failFlagWrite: true }); stubApply({});
  await click(m, { target: 'B', actors: { B } });
  eq(applied, { 'Actor.B': 1 }, 'damage landed');
  if (!warns.some(w => /may already have applied/i.test(w) && /reconcile/i.test(w) && /before retrying/i.test(w))) throw new Error('warning must say damage may already have applied and must be reconciled before retrying; got ' + JSON.stringify(warns));
  if (warns.some(w => /exactly.once/i.test(w))) throw new Error('must not claim exactly-once');
});
await run('8b receipt persistence failure (selected path): same warning, names the actor, damage not repeated by the handler', '[MAIN-FAILS]', async () => {
  const m = makeMessage({ failFlagWrite: true }); stubApply({});
  await click(m, { controlled: [tok(other('X'))] });
  eq(applied, { 'Actor.X': 1 }, 'damage landed once');
  if (!warns.some(w => /\bX\b/.test(w) && /may already have applied/i.test(w) && /reconcile/i.test(w))) throw new Error('got ' + JSON.stringify(warns));
});
await run('9 success:false result is a failed application (no receipt)', '[MAIN-FAILS]', async () => {
  const m = makeMessage(); applied = {};
  DamageSystem.applyPacketToActor = async () => ({ success: false });
  await click(m, { target: 'B', actors: { B } });
  eq(keys(m), [], 'no receipt');
});
await run('10 fully absorbed hit (success:true, applied 0) counts as applied', '', async () => {
  const m = makeMessage();
  DamageSystem.applyPacketToActor = async () => ({ success: true, applied: 0, newHP: 20, resolution: {} });
  await click(m, { target: 'B', actors: { B } });
  eq(keys(m), ['w1:B'], 'receipt written');
});

await run('11 message without setFlag: receipt not persisted is a failure (reconcile warning), damage not repeated (targeted)', '[MAIN-FAILS]', async () => {
  const m = makeMessage({ noSetFlag: true }); stubApply({});
  await click(m, { target: 'B', actors: { B } });
  eq(applied, { 'Actor.B': 1 }, 'damage landed once');
  if (!warns.some(w => /may already have applied/i.test(w) && /reconcile/i.test(w) && /before retrying/i.test(w))) throw new Error('missing-setFlag must raise the reconcile warning; got ' + JSON.stringify(warns));
  eq(keys(m), [], 'no receipt exists');
});
await run('11b message without setFlag: same failure and warning on the selected-token path', '[MAIN-FAILS]', async () => {
  const m = makeMessage({ noSetFlag: true }); stubApply({});
  await click(m, { controlled: [tok(other('X'))] });
  eq(applied, { 'Actor.X': 1 }, 'damage landed once');
  if (!warns.some(w => /\bX\b/.test(w) && /may already have applied/i.test(w) && /reconcile/i.test(w))) throw new Error('got ' + JSON.stringify(warns));
});

let failed = 0;
for (const [n, tag, ok, why] of results) { console.log(`${ok ? 'PASS' : 'FAIL'} ${tag.padEnd(24)} ${n}${ok ? '' : '  -> ' + why}`); if (!ok) failed++; }
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
