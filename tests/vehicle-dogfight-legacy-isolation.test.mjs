import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
// VC-12: the legacy dogfight path stays unreachable from any UI / crew surface until a source-accurate replacement exists.
const surfaces = execSync(`git ls-files scripts templates | grep -E "\\.(js|hbs)$"`, { encoding: 'utf8' }).split('\n').filter(Boolean)
  .filter((f) => !/engine\/combat\/(CombatEngine\.js|subsystems\/vehicle\/)/.test(f));
const callers = surfaces.filter((f) => /initiateDogfight|VehicleDogfighting/.test(readFileSync(f, 'utf8')));
assert.deepEqual(callers, [], `no sheet/crew/catalog surface may call the legacy dogfight: ${callers.join(', ')}`);
const engine = readFileSync('scripts/engine/combat/CombatEngine.js', 'utf8');
assert.equal((engine.match(/VehicleDogfighting\.initiateDogfight\(/g) || []).length, 1, 'one pass-through only');
for (const f of ['scripts/engine/combat/CombatEngine.js', 'scripts/engine/combat/subsystems/vehicle/vehicle-dogfighting.js']) {
  assert.match(readFileSync(f, 'utf8'), /@deprecated VC-12/, `${f} is marked deprecated`);
}
const catalog = readFileSync('scripts/engine/crew/vehicle-crew-action-catalog.js', 'utf8');
assert.doesNotMatch(catalog, /dogfight/i, 'the crew action catalog offers no uncertified Dogfight action');
console.log('vehicle dogfight legacy isolation: ok');
