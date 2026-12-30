import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as Svc from '../scripts/sheets/v2/character-sheet/character-reset-service.js';
import { makeActor, makeEngine, deps, snapshotAll, OWNER, GM } from './helpers/reset-sim-world.mjs';

// FC-143 recovery hardening (review findings 2, 3, 4). OFFLINE VERIFIED, LIVE VALIDATION PENDING.
const S = Svc.RESET_STATUS; const clone = (v) => JSON.parse(JSON.stringify(v));
const journalOf = (a) => a._source.flags['foundryvtt-swse'].characterReset;
const noJournal = (s) => { const c = clone(s); delete c.src.flags['foundryvtt-swse'].characterReset; c.items.sort((x, y) => x._id.localeCompare(y._id)); return c; };
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
let n = 0; const ok = (m) => console.log(`  [${++n}] ${m} OK`);

// 3. recovery is GM-only (active GM client); owner is refused for both decisions and nothing is mutated
{
  const a = makeActor(); await Svc.requestReset(a, { user: OWNER, confirmed: true, deps: deps(makeEngine(a, { failAt: 6 })) });
  const before = clone(snapshotAll(a));
  for (const decision of ['resume', 'restore']) {
    const e = makeEngine(a); const r = await Svc.reconcileReset(a, { decision, user: OWNER, deps: deps(e) });
    assert.equal(r.status, S.FORBIDDEN); assert.equal(e.calls, 0);
  }
  assert.deepEqual(snapshotAll(a), before);
  assert.equal((await Svc.reconcileReset(a, { decision: 'restore', user: GM, deps: deps(makeEngine(a)) })).status, S.RESTORED);
  ok('owner cannot resume or restore (FORBIDDEN, no mutation); GM can');
}
// 3b. default canRecover is the active-GM rule (source) and the sheet only offers the buttons to the responsible GM
{
  const svc = read('scripts/sheets/v2/character-sheet/character-reset-service.js');
  assert.ok(/isResponsibleGM/.test(svc) && /canRecover/.test(svc));
  const sheet = read('scripts/sheets/v2/character-like-sheet.js');
  assert.ok(/pending: st\.pending && gmRecover/.test(sheet) && /isResponsibleGM\(game\.user\)/.test(sheet), 'sheet gates the pending buttons on the responsible GM');
  ok('default recovery rule is isResponsibleGM; sheet buttons gated on it');
}
// 2. restore tolerates "already exists" and always clears the journal after a clean restore
{
  const a = makeActor(); const before = noJournal(snapshotAll(a));
  await Svc.requestReset(a, { user: OWNER, confirmed: true, deps: deps(makeEngine(a, { failAt: 6 })) });
  const e = makeEngine(a); const orig = e.createEmbeddedDocuments;
  let first = true;
  e.createEmbeddedDocuments = async (act, k, data, opts) => { if (first) { first = false; for (const d of data.slice(0, 1)) act._items.set(d._id, { id: d._id, type: d.type, name: d.name, toObject: () => clone(d), data: clone(d) }); } return orig(act, k, data, opts); };
  const r = await Svc.reconcileReset(a, { decision: 'restore', user: GM, deps: deps(e) });
  assert.equal(r.status, S.RESTORED, JSON.stringify(r)); assert.ok(!journalOf(a), 'journal cleared');
  assert.deepEqual(noJournal(snapshotAll(a)), before);
  ok('an id another client already restored counts as success; journal cleared');
}
// 2b. a failure after another client cleared the journal must not recreate a PENDING journal
{
  const a = makeActor();
  await Svc.requestReset(a, { user: OWNER, confirmed: true, deps: deps(makeEngine(a, { failAt: 3 })) });
  const e = makeEngine(a, { onCall: async (c) => { if (c === 1) { delete a._source.flags['foundryvtt-swse'].characterReset; throw new Error('boom'); } } });
  const r = await Svc.reconcileReset(a, { decision: 'resume', user: GM, deps: deps(e) });
  assert.ok(!journalOf(a), `journal must stay cleared (status ${r.status})`);
  ok('failure path never recreates a journal cleared by another client');
}
// 4. restore carries the guardKey, and the four hook files honor it; post-restore hook-created items are reported, not deleted
{
  const a = makeActor(); await Svc.requestReset(a, { user: OWNER, confirmed: true, deps: deps(makeEngine(a)) });
  const e = makeEngine(a); const seen = []; const orig = e.createEmbeddedDocuments;
  e.createEmbeddedDocuments = async (act, k, data, opts) => { seen.push(opts); const r = await orig(act, k, data, opts); act._items.set('hook1', { id: 'hook1', type: 'talent', name: 'Block', toObject: () => ({ _id: 'hook1', type: 'talent', name: 'Block', system: {} }) }); return r; };
  const r = await Svc.reconcileReset(a, { decision: 'restore', user: GM, deps: deps(e) });
  assert.ok(seen.length && seen.every((o) => o?.meta?.guardKey === Svc.RESET_RESTORE_GUARD_KEY && o.keepId === true));
  assert.deepEqual(r.hookCreated.map((x) => [x.id, x.duplicatesJournaledItem]), [['hook1', true]]);
  assert.ok(a._items.has('hook1'), 'reported, never deleted');
  ok('restore passes the guardKey; hook-created duplicate reported, not deleted');
}
{
  for (const f of ['follower-hooks', 'talent-effects-hooks', 'force-power-hooks', 'starship-maneuver-hooks']) {
    assert.ok(read(`scripts/infrastructure/hooks/${f}.js`).includes('character-reset-restore'), `${f} honors the restore guardKey`);
  }
  const m = JSON.parse(read('data/audits/phase-5c-ratchet/protected-combat-contracts.json'));
  assert.ok(!JSON.stringify(m).includes('infrastructure/hooks/'), 'hook files are not protected');
  ok('four createItem hook files honor the restore guardKey (none protected)');
}
console.log(`fc143-reset-recovery-hardening: ${n} checks passed`);
