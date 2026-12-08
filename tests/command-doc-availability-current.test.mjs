import assert from 'node:assert/strict';
import fs from 'node:fs';
import { availabilityOf } from '../scripts/commands/command-registry.js';
import { ALL_COMMANDS } from '../scripts/commands/command-definitions.js';
// The architecture doc's availability counts are computed from the bound handlers; the doc must carry the current numbers.
const counts = {};
for (const def of ALL_COMMANDS) { const a = availabilityOf(def).availability; counts[a] = (counts[a] ?? 0) + 1; }
const doc = fs.readFileSync('docs/audits/command-system-architecture.md', 'utf8');
const m = doc.match(/<!-- availability-counts: AVAILABLE=(\d+) LAUNCHER=(\d+) NOT_YET_AVAILABLE=(\d+) -->/);
assert.ok(m, 'doc must carry the availability-counts marker');
assert.deepEqual({ AVAILABLE: +m[1], LAUNCHER: +m[2], NOT_YET_AVAILABLE: +m[3] }, { AVAILABLE: counts.AVAILABLE, LAUNCHER: counts.LAUNCHER, NOT_YET_AVAILABLE: counts.NOT_YET_AVAILABLE }, 'doc counts are stale: update docs/audits/command-system-architecture.md');
assert.equal(m[1] * 1 + m[2] * 1 + m[3] * 1, 150);
console.log('command-doc-availability-current OK');
