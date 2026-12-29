// WP-31 (FC-104, FC-108): open surfaces repaint on the sync events that change what they show.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const rules = await import(pathToFileURL(path.join(ROOT, 'scripts/ui/shell/shell-redraw-rules.js')).href);

test('FC-104: the Games surface repaints on game events, not on unrelated sync', () => {
  const r = rules.sheetSurfaceRedrawsOnHolonetSync;
  assert.equal(r('games', { type: 'game-session-updated', sessionId: 's1' }), true);
  assert.equal(r('games', { type: 'game-invite-updated' }), true);
  assert.equal(r('games', { source: 'games', type: 'anything' }), true, 'socket sync carries source: games');
  assert.equal(r('games', { type: 'thread-updated' }), false);
  assert.equal(r('games', {}), false);
});

test('FC-104: existing home and messenger behavior is unchanged; other surfaces stay quiet', () => {
  const r = rules.sheetSurfaceRedrawsOnHolonetSync;
  for (const surface of ['home', 'messenger']) assert.equal(r(surface, { type: 'x' }), true);
  for (const surface of ['sheet', 'store', 'mentor', 'settings', 'progression', 'workbench']) assert.equal(r(surface, { type: 'game-session-updated' }), false, surface);
});

test('FC-108: the GM Datapad repaints Home and Healing on actor system changes only', () => {
  const r = rules.datapadPageRedrawsOnActorUpdate;
  assert.equal(r('healing', { system: { hp: { value: 13 } } }), true);
  assert.equal(r('home', { system: { hp: { value: 13 } } }), true);
  assert.equal(r('healing', { flags: { x: 1 } }), false, 'flag-only updates do not repaint');
  assert.equal(r('healing', { name: 'x' }), false);
  assert.equal(r('healing', { system: {} }), false);
  assert.equal(r('approvals', { system: { hp: {} } }), false);
  assert.equal(r('store', { system: { hp: {} } }), false);
});

test('FC-108: the GM Datapad repaints Home and Approvals on holonet sync', () => {
  const r = rules.datapadPageRedrawsOnHolonetSync;
  assert.equal(r('home', { type: 'x' }), true);
  assert.equal(r('approvals', { type: 'x' }), true);
  assert.equal(r('healing', { type: 'x' }), false);
});

test('wiring: ShellHost uses the shared rule; the Datapad registers and removes its hooks, one listener set', () => {
  const host = read('scripts/ui/shell/ShellHost.js');
  assert.match(host, /sheetSurfaceRedrawsOnHolonetSync\(this\._shellSurface, syncData\)/);
  assert.equal((host.match(/Hooks\.on\('swseHolonetUpdated'/g) || []).length, 1, 'ShellHost keeps its single sync listener');
  const dp = read('scripts/apps/gm-datapad.js');
  assert.match(dp, /if \(this\._gmSyncHooks\) return;/, 'registered once per instance, not once per render');
  assert.match(dp, /Hooks\.on\(name, fn\)/);
  assert.match(dp, /Hooks\.off\(name, fn\)/);
  assert.match(dp, /this\._teardownGmDatapadSyncHooks\(\);\n    if \(this\.constructor\._activeInstance === this\)/, 'removed on close');
  assert.match(dp, /requestSurfaceRender\(\{ reason: 'gm-datapad-sync'/, 'repaints through the coalesced seam');
  assert.doesNotMatch(read('scripts/ui/shell/shell-redraw-rules.js'), /ActorEngine|\.update\(|setFlag/);
});

test('FC-108: Allies and Mentor repaint on related actor updates only', () => {
  const r = rules.sheetSurfaceRedrawsOnActorUpdate;
  assert.equal(r('allies', { system: { hp: { value: 3 } } }, 'related'), true);
  assert.equal(r('allies', { flags: { 'foundryvtt-swse': { followerSlots: [] } } }, 'self'), true);
  assert.equal(r('allies', { name: 'x' }, 'related'), true);
  assert.equal(r('allies', { system: { hp: {} } }, 'unrelated'), false);
  assert.equal(r('allies', {}, 'self'), false);
  assert.equal(r('mentor', { system: { level: 2 } }, 'self'), true);
  assert.equal(r('mentor', { system: { hp: {} } }, 'related'), false);
  for (const s of ['sheet', 'home', 'store', 'messenger']) assert.equal(r(s, { system: { a: 1 } }, 'self'), false, s);
});

test('FC-108: actor relation covers self, assigned allies, beasts and follower slots', () => {
  const rel = rules.actorUpdateRelation;
  const owner = { id: 'o', flags: { 'foundryvtt-swse': { followerSlots: [{ actorId: 'f1' }] } } };
  assert.equal(rel(owner, { id: 'o' }), 'self');
  assert.equal(rel(owner, { id: 'f1' }), 'related');
  assert.equal(rel(owner, { id: 'a', flags: { 'foundryvtt-swse': { assignedAllyOwnerId: 'o' } } }), 'related');
  assert.equal(rel(owner, { id: 'b', flags: { 'foundryvtt-swse': { beast: { ownerId: 'o' } } } }), 'related');
  assert.equal(rel(owner, { id: 'z' }), 'unrelated');
});

test('FC-108: ShellHost registers one updateActor listener and removes it on close', () => {
  const src = read('scripts/ui/shell/ShellHost.js');
  assert.equal((src.match(/Hooks\.on\('updateActor'/g) || []).length, 1);
  assert.match(src, /Hooks\.off\('updateActor'/);
});

test('FC-016: concept feats panel exposes the resolve-feat-choice control and context carries choice state', () => {
  assert.match(read('templates/actors/character/v2-concept/partials/panels/feats-panel.hbs'), /data-action="resolve-feat-choice"[\s\S]*choiceEditable|choiceEditable[\s\S]*data-action="resolve-feat-choice"/);
  assert.match(read('scripts/sheets/v2/character-sheet/concept-context.js'), /choiceEditable: feat\?\.choiceEditable === true/);
});
