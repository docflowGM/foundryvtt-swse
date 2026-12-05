import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
// VC-11: no competing crew authorities or duplicate skill math remain.
assert(!existsSync('scripts/engine/crew/crew-interaction-engine.js'), 'CrewInteractionEngine (separate system.crew.roles writer, +1/crew bonus) is gone');
const src = readFileSync('scripts/actors/vehicle/vehicle-crew-positions.js', 'utf8');
for (const dead of ['_calculateSkillBonus', 'getAvailableSkillsForPosition', 'getCrewManeuvers', 'canFillMultiplePositions', 'buildCrewRoster', 'getPilotSoloMode', 'isForceSensitive', 'SKILL_KEY_MAP']) {
  assert(!src.includes(`static ${dead}`) && !src.includes(`static async ${dead}`), `${dead} stays removed`);
}
for (const kept of ['POSITION_SKILLS', '_formatSkillName', 'getPositionDisplayName']) assert(src.includes(kept), `${kept} is still used by crew-resolver`);
assert(!/\bsystem\.crew\.(roles|gunners)\b/.test(src), 'no writer of the legacy system.crew.* mirror');
const { VehicleCrewPositions } = await import('../scripts/actors/vehicle/vehicle-crew-positions.js');
assert.equal(VehicleCrewPositions.getPositionDisplayName('pilot'), 'Pilot');
assert.equal(VehicleCrewPositions.getPositionDisplayName('zzz'), 'zzz');
assert.equal(VehicleCrewPositions._formatSkillName('knowledge_tactics'), 'Knowledge (Tactics)');
console.log('vehicle crew legacy cleanup: ok');
