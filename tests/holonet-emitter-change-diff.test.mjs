import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hasChangedPath, hasAnyChangedPath } from '../scripts/holonet/emitters/changed-path.js';
// F-HOL-004: Foundry's updateActor hook passes an EXPANDED diff; the emitters must detect changes in it (and in a flattened diff).
const expanded = { system: { hp: { value: 0 } } };
const flattened = { 'system.hp.value': 12 };
assert.equal(hasChangedPath(expanded, 'system.hp.value'), true, 'expanded diff: HP change detected');
assert.equal(hasChangedPath(expanded, 'system.hp.value') && expanded.system.hp.value === 0, true, 'a drop to 0 HP counts as a change (the old truthy test missed it)');
assert.equal(hasChangedPath(flattened, 'system.hp.value'), true, 'flattened diff still works');
assert.equal(hasChangedPath(flattened, 'system.hp'), true, 'a flattened child answers a question about its parent');
assert.equal(hasChangedPath({ system: { shields: { max: 5 } } }, 'system.hp.value'), false);
assert.equal(hasChangedPath({}, 'system.hp.value'), false); assert.equal(hasChangedPath(null, 'x'), false); assert.equal(hasChangedPath(undefined, 'x'), false);
assert.equal(hasAnyChangedPath({ system: { conditions: { dead: true } } }, ['system.deadState', 'system.conditions.dead']), true);
assert.equal(hasAnyChangedPath({ name: 'x' }, ['system.hp.value', 'system']), false);
assert.equal(hasAnyChangedPath({ system: { foo: 1 } }, ['system']), true, 'any system change (ship emitter fallback)');
// the old lookup shape never matched an expanded diff (the defect)
assert.equal(expanded['system.hp']?.value, undefined);
// all three emitters use the helper and no flattened `changes['system.…']` lookup remains
for (const f of ['droid', 'follower', 'ship']) {
  const src = readFileSync(`scripts/holonet/emitters/${f}-emitter.js`, 'utf8');
  assert.match(src, /from '\.\/changed-path\.js'/, `${f} imports the helper`);
  assert.doesNotMatch(src, /changes\['system\./, `${f} has no flattened lookup`);
}
assert.match(readFileSync('scripts/holonet/emitters/droid-emitter.js', 'utf8'), /actor\.type !== 'droid' && !actor\.system\?\.isDroid/, 'droid actors are recognised by type like the calculators do');
console.log('holonet emitter change diff: ok');
