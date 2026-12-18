import test from 'node:test';
import assert from 'node:assert/strict';
import { commandCoverLimit, evaluateCommandCover, declaredCommandCoverBonus, sceneCommandCoverBonus }
  from '../scripts/engine/combat/class-command-cover.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const actor = (id='def', officer=0, crime=0, declared=null) => ({
  id, flags: { 'foundryvtt-swse': { combatStatus: declared === null ? {} : { commandCoverAdjacentAllies: declared } } },
  items: [
    ...(officer ? [{ type:'class', name:'Officer', system:{ level:officer } },
      { type:'feat', system:{ sourceType:'class-feature', featureKey:'officer.commandCover' } }] : []),
    ...(crime ? [{ type:'class', name:'Crime Lord', system:{ level:crime } },
      { type:'feat', system:{ sourceType:'class-feature', featureKey:'crimeLord.commandCover' } }] : [])
  ]
});

test('Command Cover cap is floor(class level/2), maximum +5, and cannot add two class benefits', () => {
  assert.equal(commandCoverLimit(actor('def')), 0);
  assert.equal(commandCoverLimit(actor('def', 2)), 1);
  assert.equal(commandCoverLimit(actor('def', 7)), 3);
  assert.equal(commandCoverLimit(actor('def', 10)), 5);
  assert.equal(commandCoverLimit(actor('def', 10, 4)), 5);
  assert.equal(evaluateCommandCover({ defender: actor('def', 2), adjacentAllies: 4 }).bonus, 1);
  assert.equal(evaluateCommandCover({ defender: actor('def', 6), adjacentAllies: 6 }).bonus, 3);
  assert.equal(evaluateCommandCover({ defender: actor('def', 10), adjacentAllies: 3 }).bonus, 3);
});

test('GM/player declarations, not token geometry, determine qualifying ally count', () => {
  const def = actor('def', 10, 0, 2);
  assert.equal(declaredCommandCoverBonus(def), 2);
  assert.equal(declaredCommandCoverBonus(def, { adjacentAllies: 4 }), 4);
  assert.equal(sceneCommandCoverBonus(def, { canvasRef: { tokens: { placeables: [{x:0,y:0}] } } }), 2,
    'legacy name must ignore all scene geometry');
  assert.equal(declaredCommandCoverBonus(actor('def', 10)), 0, 'no declaration never invents adjacency');
  assert.equal(evaluateCommandCover({ defender: def, adjacentAllies: null }).unresolved, true);
  assert.equal(evaluateCommandCover({ defender: def, adjacentAllies: -1 }).bonus, 0);
  assert.equal(evaluateCommandCover({ defender: def, adjacentAllies: 2.5 }).bonus, 0);
  assert.equal(evaluateCommandCover({ defender: def, adjacentAllies: 100 }).bonus, 0);
});

test('Without the exact Command Cover class feature, a declaration creates no bonus', () => {
  const a = actor('def', 10, 0, 5);
  a.items = a.items.filter(item => item.type === 'class');
  assert.equal(declaredCommandCoverBonus(a), 0);
  a.items.push({ type:'feat', name:'Command Cover', system:{ sourceType:'other' } });
  assert.equal(declaredCommandCoverBonus(a), 0);
});

test('Attack path merges declared Command Cover with other cover and never reads token placement', () => {
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
  const attacks=fs.readFileSync(path.join(root,'scripts/combat/rolls/attacks.js'),'utf8');
  const helper=fs.readFileSync(path.join(root,'scripts/engine/combat/class-command-cover.js'),'utf8');
  const sheet=fs.readFileSync(path.join(root,'scripts/sheets/v2/character-like-sheet.js'),'utf8');
  assert.match(attacks, /import \{ declaredCommandCoverBonus \} from/);
  assert.match(attacks, /Math\.max\(commandCover, ordinaryCover, declared\.coverBonus\)/);
  assert.match(attacks, /declaredCommandCoverBonus\(target\)/);
  assert.doesNotMatch(helper, /\.x\s*\+|gridSize|canvasRef\?\./, 'no geometry parser');
  assert.match(sheet, /data-action="swse-combat-command-cover-allies"/);
});
