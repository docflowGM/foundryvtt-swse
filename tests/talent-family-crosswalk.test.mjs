// The talent family crosswalk is a derived planning view: it must stay fresh, cover every published talent exactly once, and use only the feat matrix's F01-F16 ids.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from '../tools/talent-scope/talent-family-crosswalk.mjs';
import { FAMILIES } from '../tools/feat-scope/mechanical-family-matrix.mjs';
const b = build();
const packIds = fs.readFileSync('packs/talents.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)._id);
assert.equal(b.talents.length, packIds.length);
assert.deepEqual(b.talents.map((t) => t.id).sort(), [...packIds].sort(), 'every published talent exactly once');
for (const t of b.talents) { assert.ok(FAMILIES[t.primaryFamily], t.name); for (const f of t.families) assert.ok(FAMILIES[f]); }
assert.equal(fs.readFileSync('data/audits/talent-scope/talent-family-crosswalk.json', 'utf8'), JSON.stringify(b, null, 1) + '\n', 'derived file is current (node tools/talent-scope/talent-family-crosswalk.mjs --write)');
console.log('talent-family-crosswalk OK');
