import fs from 'node:fs';
import assert from 'node:assert/strict';
const s = fs.readFileSync('scripts/engine/talent/sith-talent-actions.js', 'utf8');
assert(!/conditionTrack\.current'\s*:/.test(s), 'sith talents must not write system.conditionTrack.current directly');
for (const src of ['wicked-strike', 'channel-anger-end', 'focus-terror'])
  assert(s.includes(`applyConditionShift(`) && s.includes(`'${src}'`), `${src} routes via ActorEngine.applyConditionShift`);
console.log('sith talent condition-track routing OK');
