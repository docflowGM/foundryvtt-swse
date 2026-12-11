// Freshness guard: the mechanical family matrix / roadmap must match the maintained review + inventory it is derived from.
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const out = execFileSync('node', ['tools/feat-scope/mechanical-family-matrix.mjs', '--check'], { encoding: 'utf8' });
assert.match(out, /mechanical family matrix OK/);
console.log('feat mechanical family matrix is fresh');
