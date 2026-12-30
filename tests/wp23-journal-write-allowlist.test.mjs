import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeWorld } from './helpers/wp23-sim-world.mjs';
import { applyOperation, STATUS, OP_STATE, opDocId } from '../scripts/engine/store/settlement/slot-chain.js';

// WP-23: owner approval 2026-12-30 raised the direct-document-write baseline 144 -> 150 for EXACTLY these six transaction-journal writes (world JournalEntry records
// owned by the settlement authority, never actor state). This test fails on a seventh write, on any other file using the allowance, and on any actor-state write in the settlement code.
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIR = 'scripts/engine/store/settlement';
let n = 0; const ok = (m) => console.log(`  [${++n}] ${m} OK`);

const INVENTORY = [
  { site: 'operation claim', call: 'docs.create', doc: 'settlement operation record (world JournalEntry)', owner: 'TransactionEngine.executeSettlementOperation / slot-chain applyOperation' },
  { site: 'slot create', call: 'docs.create', doc: 'immutable settlement slot (world JournalEntry)', owner: 'slot-chain applyOperation' },
  { site: 'operation record REJECTED', call: 'docs.update', doc: 'settlement operation record', owner: 'slot-chain applyOperation' },
  { site: 'operation record SETTLED', call: 'docs.update', doc: 'settlement operation record', owner: 'slot-chain applyOperation' },
  { site: 'uniqueness self-test probe create #1', call: 'docs.create', doc: 'permanent self-test probe record, fixed id, never deleted', owner: 'slot-chain verifySlotUniqueness' },
  { site: 'uniqueness self-test probe create #2', call: 'docs.create', doc: 'probe document (the duplicate that must be refused)', owner: 'slot-chain verifySlotUniqueness' }
];

const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const files = fs.readdirSync(path.join(ROOT, DIR)).filter((f) => f.endsWith('.js'));

// 1. exactly six journal write sites in slot-chain.js, matching the inventory
{
  const src = strip(fs.readFileSync(path.join(ROOT, DIR, 'slot-chain.js'), 'utf8'));
  const sites = [...src.matchAll(/\bdocs\.(create|update)\(/g)].map((m) => `docs.${m[1]}`);
  assert.equal(sites.length, INVENTORY.length, `slot-chain.js has ${sites.length} journal write sites; exactly ${INVENTORY.length} are approved`);
  assert.deepEqual(sites.slice().sort(), INVENTORY.map((i) => i.call).sort());
  ok('slot-chain.js has exactly the six approved journal write sites (4 create, 2 update), matching the inventory');
}
// 2. no other settlement file uses the allowance; no actor-state or document writes anywhere else in the settlement code
{
  const forbidden = /\.(setFlag|unsetFlag|update|updateEmbeddedDocuments|createEmbeddedDocuments|deleteEmbeddedDocuments|create|delete)\(|\bactor\.(update|setFlag)/;
  for (const f of files) {
    if (f === 'slot-chain.js') continue;
    const lines = strip(fs.readFileSync(path.join(ROOT, DIR, f), 'utf8')).split('\n');
    lines.forEach((l, i) => {
      if (!forbidden.test(l)) return;
      // the only permitted pattern outside slot-chain: the adapter creating its own journal record through the injected class
      const allowed = f === 'foundry-adapters.js' && /JournalEntryClass\(\)\.create\(/.test(l);
      assert.ok(allowed, `${f}:${i + 1} direct write outside the approved allowance: ${l.trim()}`);
    });
  }
  const adapters = fs.readFileSync(path.join(ROOT, DIR, 'foundry-adapters.js'), 'utf8');
  assert.match(adapters, /ActorEngine\.applyMutationPlan/, 'actor credits and XP change only through ActorEngine');
  assert.ok(!/system\.credits[^\n]*\.update\(/.test(adapters));
  ok('no other settlement file has a direct write; actor credits and XP change only through ActorEngine.applyMutationPlan');
}
// 2b. a DELETE counts against the allowance too: no delete of any kind anywhere in the settlement code (uncounted by the detector, but not approved)
{
  for (const f of files) {
    const src = strip(fs.readFileSync(path.join(ROOT, DIR, f), 'utf8'));
    assert.ok(!/\b(docs\.remove|discard|deleteDocuments|deleteEmbeddedDocuments|unsetFlag)\b|\.delete\(/.test(src), `${f} contains a delete operation; only the six approved creates/updates are allowed`);
  }
  ok('no delete of any kind in the settlement code (a delete counts against the six-write allowance)');
}
// 3. the ratchet baseline carries exactly this allowance and no other new file
{
  const b = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/audits/architecture-census/implementation/ratchet-baseline.json'), 'utf8'));
  assert.equal(b.perKey['P-A02']['scripts/engine/store/settlement/slot-chain.js'], 6);
  const settle = Object.keys(b.perKey['P-A02']).filter((k) => k.startsWith(DIR));
  assert.deepEqual(settle, ['scripts/engine/store/settlement/slot-chain.js']);
  assert.equal(b.aggregate.runtimeDirectDocumentWriteSites, 150);
  ok('ratchet baseline: aggregate 150 and only slot-chain.js (6) is allowed under the settlement directory');
}
// 4. requirement 7: a record never claims a committed actor change after a failed or suppressed actor write
{
  const w = makeWorld({ seed: 11, actors: { A: { credits: 100 } } }); const c = w.client('g1');
  const who = { requester: { userId: 'u', role: 'GM', source: 't' }, executor: { userId: 'u', sessionId: 's' } };
  const op = { actorId: 'A', pool: 'credits', operationId: 'op-fail', kind: 'DELTA', amount: 50, ...who };
  const failingPort = (actorId, pool) => ({ ...c.port(actorId, pool), async apply() { throw new Error('actor write failed'); } });
  await assert.rejects(() => applyOperation(c.ctx({ port: failingPort }), op));
  const rec = w.server.docs.get(await opDocId('op-fail'));
  assert.notEqual(rec.state, OP_STATE.SETTLED, 'a failed actor write must not leave a SETTLED record');
  assert.equal(w.server.actors.A.credits, 100);
  // an apply that silently does nothing (returns false) must not be settled either: the chain verifies the cache reached the slot
  const silent = (actorId, pool) => ({ ...c.port(actorId, pool), async apply() { return false; } });
  const w2 = makeWorld({ seed: 12, actors: { A: { credits: 100 } } }); const c2 = w2.client('g1');
  const silentPort = (actorId, pool) => ({ ...c2.port(actorId, pool), async apply() { return false; } });
  const r = await applyOperation(c2.ctx({ port: silentPort }), { ...op, operationId: 'op-silent' });
  assert.equal(r.status, STATUS.INDETERMINATE); assert.equal(r.retrySafe, true);
  assert.notEqual(w2.server.docs.get(await opDocId('op-silent')).state, OP_STATE.SETTLED);
  // retry with a working port completes without repeating the slot or the deduction
  const again = await applyOperation(c2.ctx(), { ...op, operationId: 'op-silent' });
  await w2.settle();
  assert.equal(again.status, STATUS.APPLIED); assert.equal(w2.server.actors.A.credits, 150);
  assert.equal(w2.server.actors.A.seq.credits, 1);
  void silent;
  ok('requirement 7: a failed or suppressed actor write never leaves a SETTLED record; retry completes it exactly once');
}
console.log(`wp23-journal-write-allowlist: ${n} checks passed (offline)`);
