import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../scripts/domain/vehicles/custom-vehicle-construction.js';

const frames = JSON.parse(readFileSync('data/canonical/vehicles/construction/stock-frames.json', 'utf8')).frames;
const stock = JSON.parse(readFileSync('data/stock-ships.json', 'utf8'));
const stockList = Array.isArray(stock) ? stock : (stock.ships ?? Object.values(stock));
const claims = { kind: 'rules-legal', designerActorId: 'a1', starshipDesigner: true, shipyardAidApprovedBy: 'gm1' };
const resolvers = { getActor: id => (id === 'a1' ? { id, items: [{ type: 'feat', name: 'Starship Designer' }] } : null), getUser: id => (id === 'gm1' ? { id, isGM: true } : null) };

function actorFor(frame) {
  const authority = C.verifyConstructionAuthority(claims, resolvers);
  const validation = C.validateDesign({ designId: 'd1', name: 'T', frame, authorship: claims, crewQuality: 'skilled', rules: { ...C.DEFAULT_CONSTRUCTION_RULES, designRounding: 'floor' }, authority });
  const record = C.buildConstructionRecord({ designId: 'd1', name: 'T', frame, validation, authorship: claims, crewQuality: 'skilled' });
  return C.buildCustomVehicleActorData({ record, frame });
}

test('designed Light Freighter carries its frame speed (12 / 2) through the canonical contract', () => {
  const sys = actorFor(frames.find(f => f.id === 'light-freighter')).system;
  assert.equal(sys.characterScaleSpeed, 12);
  assert.equal(sys.starshipScaleSpeed, 2);
  // the fields parseVehicleSpeed / the sheet read
  assert.equal(sys.characterScaleSpeedLabel, '12 squares');
  assert.equal(sys.starshipScaleSpeedLabel, '2 squares');
  assert.equal(sys.speed, '12 squares');
  assert.equal(sys.starshipSpeed, '2 squares');
  assert.ok(sys.vehicleHasStarshipScaleSpeed);
});

test('every frame maps to the speeds the project stock-ships data records for the same ship', () => {
  for (const f of frames) {
    const sys = actorFor(f).system;
    const [c, s] = f.speed.split('/');
    assert.equal(sys.characterScaleSpeed, c === '-' ? null : Number(c), f.id);
    assert.equal(sys.starshipScaleSpeed, s === '-' ? null : Number(s), f.id);
    const ref = stockList.find(x => x.name?.toLowerCase() === f.class.toLowerCase());
    if (ref?.speedCharacter) assert.equal(String(sys.characterScaleSpeed), ref.speedCharacter.replace(/\D/g, ''), f.id);
    if (ref?.speedStarship) assert.equal(String(sys.starshipScaleSpeed), ref.speedStarship.replace(/\D/g, ''), f.id);
  }
});

test('absent or unrecognised printed speed yields no invented movement', () => {
  for (const v of [undefined, null, '', 'fast', '-/-', '12']) assert.deepEqual(C.frameSpeedToMovementFields(v), {});
});
