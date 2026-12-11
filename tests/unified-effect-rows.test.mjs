// Derived F01/F11 effect rows (feats + talents) must stay fresh, keep their parent canonical id, and never claim verification.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from '../tools/talent-scope/effect-rows.mjs';
const b = build();
const ids = new Set([...fs.readFileSync('packs/talents.db', 'utf8').split('\n'), ...fs.readFileSync('packs/feats.db', 'utf8').split('\n')].filter(Boolean).map((l) => JSON.parse(l)._id));
const seen = new Set();
for (const r of b.rows) {
  assert.ok(ids.has(r.canonicalId), `${r.name}: parent canonical id exists`);
  assert.ok(!seen.has(r.effectId), 'effect ids unique'); seen.add(r.effectId);
  assert.equal(r.status, 'EXTRACTED_NOT_VERIFIED', 'extraction never claims verified behavior');
  assert.ok(r.evidence.length > 0 && ['F01', 'F11'].includes(r.family));
}
assert.equal(fs.readFileSync('data/audits/talent-scope/effect-rows-F01-F11.json', 'utf8'), JSON.stringify(b, null, 1) + '\n', 'run: node tools/talent-scope/effect-rows.mjs --write');
console.log('unified-effect-rows OK');
