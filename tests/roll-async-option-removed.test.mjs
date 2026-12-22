// Foundry 14 removed the `async` option of Roll#evaluate / Roll#roll. The files below are protected Phase 5C contracts awaiting owner approval; no other file may use it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AWAITING_APPROVAL = new Set(['scripts/combat/rolls/enhanced-rolls.js', 'scripts/engine/combat/recurring-damage-engine.js', 'scripts/engine/combat/SWSEInitiative.js', 'scripts/rolls/skills.js']);
const found = [];
for (const f of fs.readdirSync(path.join(root, 'scripts'), { recursive: true })) {
  if (!f.endsWith('.js')) continue;
  const rel = `scripts/${f.split(path.sep).join('/')}`;
  const code = fs.readFileSync(path.join(root, rel), 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*)/.test(l)).join('\n');
  if (/\.(evaluate|roll)\(\{\s*async:/.test(code)) found.push(rel);
}
assert.deepEqual(found.filter((f) => !AWAITING_APPROVAL.has(f)), []);
process.stdout.write('PASS roll async option\n');
