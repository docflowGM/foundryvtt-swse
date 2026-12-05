import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
// PKG-H1: the committed ledger review, evidence file and report must match what tools/architecture-census/h1-module-review.mjs derives from the tree, so the
// dispositions cannot silently go stale when modules are wired in or removed. Regenerate with --write.
const r = spawnSync(process.execPath, ['tools/architecture-census/h1-module-review.mjs', '--check'], { encoding: 'utf8' });
assert.equal(r.status, 0, r.stderr || r.stdout);
const ledger = JSON.parse((await import('node:fs')).readFileSync('data/audits/architecture-census/implementation/module-disposition-ledger.json', 'utf8'));
assert.equal(ledger.rows.length, 475);
assert.ok(ledger.rows.every((x) => x.executionAuthorized !== true), 'no disposition authorizes execution (D-2)');
assert.ok(ledger.rows.filter((x) => x.disposition === 'RETIRE').every((x) => x.review.uniqueBehaviorOrData?.startsWith('none')), 'RETIRE requires a recorded no-unique-behavior check');
console.log('h1-module-review-current: ok');
