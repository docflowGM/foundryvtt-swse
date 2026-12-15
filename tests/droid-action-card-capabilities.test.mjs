// P5C-RATCHET-AMEND-14: droid combat-action cards must not claim an automated executor that does not exist.
// Failure-first: before the amendment these five cards carried automationBoundary 'runtime-helper' with manualResolution false (or unset),
// so CombatWorkflowRegistry dispatched them to a handler for a resolutionMode nobody registers.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(ROOT, 'scripts/engine/combat/droid-combat-action-adapter.js'), 'utf8');

const FIVE = ['droid-aiming-accuracy', 'droid-turn-and-burn-withdraw', 'droid-sensor-link', 'droid-distracting-droid', 'droid-shield-mastery-recharge'];
const chunks = new Map();
for (const part of src.split(/(?=\n  \{\n    _id: ')/)) {
  const m = part.match(/_id: '([^']+)'/);
  if (m) chunks.set(m[1], part);
}

for (const id of FIVE) {
  const c = chunks.get(id);
  assert.ok(c, `${id}: card present`);
  assert.match(c, /manualResolution: true/, `${id}: declares manual resolution`);
  assert.match(c, /automationBoundary: 'guided'/, `${id}: guided boundary, not runtime-helper`);
  assert.doesNotMatch(c, /automationBoundary: 'runtime-helper'/, `${id}: no runtime-helper claim`);
  assert.doesNotMatch(c, /manualResolution: false/, `${id}: no manualResolution false`);
  assert.match(c, /executable: true/, `${id}: still a usable Use / Note card`);
}

// No executor is registered for any of the descriptive resolution modes, and no script calls the helper getters named in the cards.
const scripts = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) scripts.push(p); } })(path.join(ROOT, 'scripts'));
const registered = (mode) => scripts.filter((f) => !f.endsWith('droid-combat-action-adapter.js')
  && new RegExp(`register\\(\\s*['"]${mode}['"]|handlers?\\s*[.\\[]\\s*['"]${mode}['"]|\\b${mode}\\s*:\\s*(async\\s*)?\\(`).test(fs.readFileSync(f, 'utf8')));
for (const mode of ['stateSetup', 'movementRider', 'sensorBroadcast', 'areaSkillAttack', 'shieldRecharge']) {
  assert.deepEqual(registered(mode), [], `no workflow handler is registered for resolutionMode ${mode}`);
}

// The workflow registry routes manualResolution cards to the 'manual' handler regardless of resolutionMode.
const reg = fs.readFileSync(path.join(ROOT, 'scripts/engine/combat/workflow/combat-workflow-registry.js'), 'utf8');
assert.match(reg, /action\.manualResolution === true\s*\?\s*'manual'/, 'manualResolution routes to the manual handler');

console.log('droid-action-card-capabilities: OK');
