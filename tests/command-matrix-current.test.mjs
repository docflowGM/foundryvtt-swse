import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildMatrix } from '../tools/command-matrix.mjs';
// The per-command implementation matrix is generated from the registry and bound handlers; the committed copy must be current.
assert.equal(fs.readFileSync('docs/audits/command-implementation-matrix.md', 'utf8'), buildMatrix(), 'stale: run node tools/command-matrix.mjs --write');
console.log('command-matrix-current OK');
