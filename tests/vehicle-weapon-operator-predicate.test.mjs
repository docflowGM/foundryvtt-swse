import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stationCanOperateMount, resolveWeaponOperatorStation, isResolvedOperatorStation } from '../scripts/actors/vehicle/weapon-station-mapping.js';
// VC-10: one role-and-weapon predicate shared by the resolver, the sheet selector and the mapping service.
const st = (k, role) => ({ storageKey: k, key: k, role });
const stations = [st('pilot', 'pilot'), st('copilot', 'copilot'), st('gunner', 'gunner'), st('gunner-2', 'gunner')];
assert.equal(stationCanOperateMount(st('gunner', 'gunner'), 'gunner'), true);
assert.equal(stationCanOperateMount(st('pilot', 'pilot'), 'gunner'), false, 'a sealed gunner mount cannot be mapped to the pilot');
assert.equal(stationCanOperateMount(st('gunner-2', 'gunner'), 'gunner'), false, 'preflight forces the sealed station, so gunner-2 is not offered');
assert.equal(stationCanOperateMount(st('pilot', 'pilot'), null), true, 'no sealed role: no invented restriction');
assert.equal(stationCanOperateMount(st('pilot', 'pilot'), ''), true);
assert.equal(stationCanOperateMount(st('Gunner', 'gunner'), ' GUNNER '), true, 'same trim/lowercase comparison as the preflight');
// resolver: forbidden explicit mapping is not resolved (no Fire button), allowed one is
let r = resolveWeaponOperatorStation({ stations, role: 'gunner', explicitStationKey: 'pilot', certifiedOperatorRole: 'gunner' });
assert.equal(r.source, 'forbidden'); assert.equal(r.stationKey, null); assert.match(r.reason, /gunner station only/); assert.equal(isResolvedOperatorStation(r), false);
r = resolveWeaponOperatorStation({ stations, role: 'gunner', explicitStationKey: 'gunner', certifiedOperatorRole: 'gunner' });
assert.equal(r.source, 'explicit'); assert.equal(r.stationKey, 'gunner');
// unchanged behaviour without a sealed role
r = resolveWeaponOperatorStation({ stations, role: 'gunner', explicitStationKey: 'pilot' });
assert.equal(r.source, 'explicit'); assert.equal(r.stationKey, 'pilot');
assert.equal(resolveWeaponOperatorStation({ stations, role: 'gunner' }).source, 'ambiguous');
assert.equal(resolveWeaponOperatorStation({ stations, role: 'gunner', explicitStationKey: 'zz', certifiedOperatorRole: 'gunner' }).source, 'broken');
// all three consumers use the one predicate
const ctx = readFileSync('scripts/sheets/v2/vehicle-sheet/vehicle-context-builder.js', 'utf8');
const svc = readFileSync('scripts/engine/crew/vehicle-weapon-station-service.js', 'utf8');
assert.match(ctx, /stationOptions\.filter\(\(option\) => stationCanOperateMount\(option, mount\.certifiedOperatorRole\)\)/);
assert.match(svc, /stationCanOperateMount\(match, sealedRole\)/);
// the sealed role comes from the same classifier as the attack preflight
const sealed = readFileSync('scripts/actors/vehicle/sealed-operator-role.js', 'utf8');
assert.match(sealed, /classifyInstalledVehicleWeapon/); assert.match(sealed, /CERTIFIED_INSTALLATION/);
const evidence = readFileSync('scripts/domain/vehicles/vehicle-crew-station-evidence.js', 'utf8');
assert.match(evidence, /certifiedStation\) station=String\(certifiedStation\)/, 'preflight forces the sealed station (the rule the predicate mirrors)');
console.log('vehicle weapon operator predicate: ok');
