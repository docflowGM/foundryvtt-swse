import fs from 'node:fs';
import assert from 'node:assert/strict';
const s = fs.readFileSync('scripts/engine/talent/sith-talent-actions.js', 'utf8');
assert(!/conditionTrack\.current'\s*:/.test(s), 'sith talents must not write system.conditionTrack.current directly');
for (const src of ['wicked-strike', 'channel-anger-end'])
  assert(s.includes(`applyConditionShift(`) && s.includes(`'${src}'`), `${src} routes via ActorEngine.applyConditionShift`);
assert(/declaredGroupConditionShift\(actor,\s*\{\s*name: 'Focus Terror'/.test(s), 'focus terror routes via the shared group Condition Track executor (ActorEngine.applyConditionShift inside)');
console.log('sith talent condition-track routing OK');
