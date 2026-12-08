// Skill Engine — failure-first spec S6 (AUD-RQ-SKL-001 ruling, dialog side).
// Owner ruling 2026-12-08 (Core p.77, Use the Force, Special): Use the Force checks may take 10 under the normal Take 10 conditions
// (Core p.60). The roll dialog's getTake10State() (scripts/rolls/roll-config.js, ratchet-protected) disables Take 10 for every
// Use the Force check with an unsourced note ("Usually unavailable for active Force power use in combat"). The function is module-private,
// so this spec evaluates its source text in isolation; it reads no actor and renders nothing. The fix belongs to the B3 permission model
// (the dialog then shows the gate's decision) under OD-1 governance. NOT in the rolling suite; guarded by the Stage A guard. Non-mutating.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../../scripts/rolls/roll-config.js', import.meta.url), 'utf8');
const start = src.indexOf('function getTake10State(model)');
assert.ok(start >= 0, 'precondition: getTake10State exists in roll-config.js');
const end = src.indexOf('\n}\n', start);
const getTake10State = new Function(`${src.slice(start, end + 2)}; return getTake10State;`)();
assert.equal(getTake10State({ rollType: 'skill', skillKey: 'perception' }).available, true, 'precondition: an ordinary skill check may take 10');
assert.equal(getTake10State({ rollType: 'skill', skillKey: 'useTheForce' }).available, true, 'a Use the Force skill check may take 10 under normal conditions (Core p.77): no blanket restriction');
console.log('S6 no blanket Use the Force Take 10 restriction OK');
