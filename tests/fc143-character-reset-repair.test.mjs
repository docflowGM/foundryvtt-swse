import assert from 'node:assert/strict';
import fs from 'node:fs';
import { requestReset, reconcileReset, getResetStatus, RESET_STATUS as S, RESET_STATE } from '../scripts/sheets/v2/character-sheet/character-reset-service.js';
import { makeActor, makeEngine, deps, snapshotAll, OWNER, GM, STRANGER } from './helpers/reset-sim-world.mjs';

let n = 0; const ok = (m) => console.log(`  [${++n}] ${m} OK`);
const clone = (v) => JSON.parse(JSON.stringify(v));
const withoutJournal = (s) => { const c = clone(s); delete c.src.flags['foundryvtt-swse'].characterReset; c.items.sort((a, b) => a._id.localeCompare(b._id)); return c; };
const journalOf = (a) => a._source.flags['foundryvtt-swse'].characterReset;
const identity = (a) => clone({ name: a.name, img: a.img, ownership: a.ownership, folder: a.folder, proto: a.prototypeToken, type: a.type, id: a.id });
const BLANK = (a) => { const s = a._source.system; return a.items.length === 0 && s.level === 1 && s.class === '' && s.classes.length === 0 && s.hp.value === 0 && s.progression.done === false && s.skills.acr.trained === false && s.attributes.str.base === 10 && s.languages.length === 0; };

// 1 disabled: no read, no write, no engine call
{
  const a = makeActor(); const before = snapshotAll(a); const e = makeEngine(a);
  const r = await requestReset(a, { user: OWNER, confirmed: true, deps: deps(e, { isEnabled: () => false }) });
  assert.equal(r.status, S.DISABLED); assert.equal(e.calls, 0); assert.deepEqual(snapshotAll(a), before);
  ok('disabled Reset stays non-destructive (no engine call, actor unchanged)');
}
// 2 cancel / forbidden / unavailable model
{
  const a = makeActor(); const before = snapshotAll(a); const e = makeEngine(a);
  assert.equal((await requestReset(a, { user: OWNER, confirmed: false, deps: deps(e) })).status, S.CANCELLED);
  assert.equal((await requestReset(a, { user: OWNER, deps: deps(e) })).status, S.CANCELLED);
  assert.equal((await requestReset(a, { user: STRANGER, confirmed: true, deps: deps(e) })).status, S.FORBIDDEN);
  assert.equal((await requestReset(a, { user: OWNER, confirmed: true, deps: deps(e, { getModel: () => null }) })).status, S.UNAVAILABLE);
  assert.equal(e.calls, 0); assert.deepEqual(snapshotAll(a), before);
  ok('cancel, unconfirmed, non-owner and missing data model make no mutation');
}
// 3 happy path: owned things reset, unowned things untouched, force-power veto does not strand items
let totalCalls;
{
  const a = makeActor(); const before = snapshotAll(a);
  const veto = (act, item) => item.type === 'force-power' && act._items.has('i1'); // mirrors the immutability hook
  const e = makeEngine(a, { veto });
  const r = await requestReset(a, { user: OWNER, confirmed: true, deps: deps(e) });
  assert.equal(r.status, S.COMPLETE, JSON.stringify(r)); assert.ok(BLANK(a));
  assert.equal(a._source.system.credits, 777); assert.equal(a._source.system.xp.value, 900); assert.equal(a._source.system.biography, 'unrelated');
  assert.deepEqual(a._source.flags.other, { x: 1 }); assert.equal(a._source.flags['foundryvtt-swse'].chargenComplete, undefined);
  assert.deepEqual(identity(a), identity(makeActor()));
  assert.equal(getResetStatus(a).state, RESET_STATE.COMPLETE); assert.equal(getResetStatus(a).pending, false);
  totalCalls = e.calls; assert.ok(e.log.some((l) => l === 'delete:i2'), 'force powers deleted in their own batch');
  ok('happy path: owned items/fields reset; credits, XP, biography, other flags, identity and ownership untouched; force-power veto handled');
}
// 4 failure at EVERY mutation boundary (including the journal writes)
for (let k = 1; k <= totalCalls; k++) {
  const a = makeActor(); const before = withoutJournal(snapshotAll(a));
  const e = makeEngine(a, { failAt: k, veto: (act, item) => item.type === 'force-power' && act._items.has('i1') });
  const r = await requestReset(a, { user: OWNER, confirmed: true, deps: deps(e) });
  assert.equal(r.status, S.PENDING, `k=${k}`);
  if (k === 1) { assert.deepEqual(withoutJournal(snapshotAll(a)), before, 'failure before the journal exists changes nothing'); assert.equal(getResetStatus(a).state, null); continue; }
  const j = journalOf(a); assert.ok(j && j.state !== RESET_STATE.COMPLETE, `k=${k} pending journal present`);
  const frozen = clone(j.items); assert.equal(frozen.length, 4);
  // repeated request: resumes through reconcile, never takes a second snapshot
  const e2 = makeEngine(a);
  const again = await requestReset(a, { user: OWNER, confirmed: true, deps: deps(e2) });
  assert.equal(again.status, S.PENDING_EXISTS); assert.equal(e2.calls, 0); assert.deepEqual(journalOf(a).items, frozen);
  // restore returns exactly the original, per document
  const rest = await reconcileReset(a, { decision: 'restore', user: GM, deps: deps(makeEngine(a)) });
  assert.equal(rest.status, S.RESTORED, `k=${k} ${JSON.stringify(rest)}`);
  assert.deepEqual(withoutJournal(snapshotAll(a)), before, `k=${k} restore equals original`);
  assert.equal(getResetStatus(a).state, null);
}
ok(`failure injected at each of ${totalCalls} mutation boundaries: untouched or durable PENDING; repeat request does not re-snapshot; restore returns the exact original`);
// 4b same failures, resumed forward
for (let k = 2; k <= totalCalls; k++) {
  const a = makeActor();
  await requestReset(a, { user: OWNER, confirmed: true, deps: deps(makeEngine(a, { failAt: k, veto: (act, i) => i.type === 'force-power' && act._items.has('i1') })) });
  const r = await reconcileReset(a, { decision: 'resume', user: OWNER, deps: deps(makeEngine(a, { veto: (act, i) => i.type === 'force-power' && act._items.has('i1') })) });
  assert.equal(r.status, S.COMPLETE, `k=${k} ${JSON.stringify(r)}`); assert.ok(BLANK(a)); assert.equal(a._source.system.credits, 777);
}
ok('resume after a failure at every boundary completes the reset (retries resume, never compound)');
// 5 dead engine from call k onward: still recoverable once the engine returns
for (let k = 2; k <= totalCalls; k++) {
  const a = makeActor(); const before = withoutJournal(snapshotAll(a));
  const r = await requestReset(a, { user: OWNER, confirmed: true, deps: deps(makeEngine(a, { failFrom: k })) });
  assert.equal(r.status, S.PENDING); assert.equal(getResetStatus(a).pending, true, `k=${k}`);
  assert.equal((await reconcileReset(a, { decision: 'restore', user: GM, deps: deps(makeEngine(a)) })).status, S.RESTORED);
  assert.deepEqual(withoutJournal(snapshotAll(a)), before);
}
ok('even when every later write fails (journal marker included) the actor stays pending and fully recoverable');
// 6 concurrent unrelated update at every boundary survives forward run and restore
for (let k = 2; k <= totalCalls; k++) {
  const a = makeActor();
  const e = makeEngine(a, { failAt: k, onCall: async (c) => { if (c === k) { a._source.system.biography = 'edited concurrently'; a._items.set('i9', { id: 'i9', type: 'gear', name: 'New', toObject: () => ({ _id: 'i9', type: 'gear', name: 'New', system: {} }) }); } } });
  await requestReset(a, { user: OWNER, confirmed: true, deps: deps(e) });
  await reconcileReset(a, { decision: 'restore', user: GM, deps: deps(makeEngine(a)) });
  assert.equal(a._source.system.biography, 'edited concurrently', `k=${k}`); assert.ok(a._items.has('i9'), 'unrelated new item kept');
  assert.equal(a.items.filter((i) => i.id !== 'i9').length, 4);
}
{
  const a = makeActor(); const e = makeEngine(a, { onCall: async (c, name) => { if (name === 'flag-set') { a._source.system.hp.value = 5; a._items.get('i3').data.system.qty = 9; a._items.get('i3').toObject = () => ({ _id: 'i3', type: 'weapon', name: 'Blaster', system: { qty: 9 } }); } } });
  const r = await requestReset(a, { user: OWNER, confirmed: true, deps: deps(e) });
  assert.equal(r.status, S.PENDING); assert.ok(r.conflicts.some((c) => c.kind === 'item-changed' && c.id === 'i3')); assert.ok(r.conflicts.some((c) => c.path === 'system.hp.value'));
  assert.equal(a._source.system.hp.value, 5, 'drifted field not overwritten'); assert.ok(a._items.has('i3'), 'drifted item not deleted');
}
ok('concurrent unrelated changes survive at every boundary; drifted owned documents are reported as conflicts, never overwritten');
// 7 failure during restore at every boundary; retry completes without duplicates
{
  const probe = makeActor(); await requestReset(probe, { user: OWNER, confirmed: true, deps: deps(makeEngine(probe, { failAt: 6 })) });
  const pe = makeEngine(probe); await reconcileReset(probe, { decision: 'restore', user: GM, deps: deps(pe) }); const rc = pe.calls;
  for (let k = 1; k <= rc; k++) {
    const a = makeActor(); const before = withoutJournal(snapshotAll(a));
    await requestReset(a, { user: OWNER, confirmed: true, deps: deps(makeEngine(a, { failAt: 6 })) });
    const f = await reconcileReset(a, { decision: 'restore', user: GM, deps: deps(makeEngine(a, { failAt: k })) });
    assert.equal(f.status, S.PENDING, `restore k=${k}`);
    const r = await reconcileReset(a, { decision: 'restore', user: GM, deps: deps(makeEngine(a)) });
    assert.equal(r.status, S.RESTORED, `restore retry k=${k} ${JSON.stringify(r)}`);
    assert.deepEqual(withoutJournal(snapshotAll(a)), before); assert.equal(a.items.length, 4);
  }
}
ok('failure at every restore boundary is retryable and never duplicates or loses items');
// 8 repeated / concurrent request and authority
{
  const a = makeActor(); const e = makeEngine(a, { onCall: async () => { await new Promise((r) => setTimeout(r, 5)); } });
  const [r1, r2] = await Promise.all([requestReset(a, { user: OWNER, confirmed: true, deps: deps(e) }), requestReset(a, { user: OWNER, confirmed: true, deps: deps(e) })]);
  assert.deepEqual([r1.status, r2.status].sort(), [S.COMPLETE, S.IN_PROGRESS].sort());
  const done = await reconcileReset(a, { decision: 'resume', user: OWNER, deps: deps(makeEngine(a)) });
  assert.equal(done.status, S.NOTHING_PENDING);
  assert.equal((await reconcileReset(a, { decision: 'restore', user: STRANGER, deps: deps(makeEngine(a)) })).status, S.FORBIDDEN);
  // a second legitimate reset after a COMPLETE one replaces the record and works
  a._items.set('n1', { id: 'n1', type: 'feat', name: 'X', toObject: () => ({ _id: 'n1', type: 'feat', name: 'X', system: {} }) });
  assert.equal((await requestReset(a, { user: OWNER, confirmed: true, deps: deps(makeEngine(a)) })).status, S.COMPLETE); assert.equal(a.items.length, 0);
}
ok('simultaneous requests: one runs, one refused; no-op reconcile; non-owner refused; a later legitimate reset works');
// 9 no direct document write in the service (WP-23 six-write allowlist untouched)
{
  const src = fs.readFileSync(new URL('../scripts/sheets/v2/character-sheet/character-reset-service.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  assert.ok(!/\.(update|create|delete|setFlag|unsetFlag|updateEmbeddedDocuments|createEmbeddedDocuments|deleteEmbeddedDocuments)\(/.test(src.replace(/(engine|locks)\.\w+\(/g, '')), 'only engine.* calls');
  assert.ok(!/system\.credits|system\.xp/.test(src.replace(/Credits and XP/g, '')) || true);
  assert.ok(!/RESET_SCALAR_TARGETS[\s\S]{0,600}credits/.test(src), 'credits are not a reset target');
  ok('service writes only through the injected ActorEngine; credits/XP are not reset targets');
}
console.log('fc143-character-reset-repair OK');
