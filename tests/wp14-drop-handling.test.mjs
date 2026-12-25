import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/session-harness.mjs';

// WP-14 (FC-145, FC-146): class drops never grant levels; same-actor item drops are no-ops.
const { DropResolutionEngine } = await import('../scripts/engine/interactions/drop-resolution-engine.js');
const { resolveClassDropAction } = await import('../scripts/engine/progression/utils/chargen-completion.js');

const actor = (over = {}) => ({
  id: 'a1', uuid: 'Actor.a1', documentName: 'Actor', type: 'character', name: 'Aria', isOwner: true, flags: {},
  items: [], system: { level: 1, progression: { chargenComplete: true } }, ...over
});
const soldier = () => ({ type: 'class', name: 'Soldier', system: { level: 1 } });
const completeActor = (over = {}) => actor({ items: [soldier()], ...over });
const owned = (parent, type, name, system = {}) => ({ id: 'i1', type, name, system, parent, toObject() { return { type, name, system }; } });

test('FC-145: the engine never turns a class drop into a level grant (new class or existing class)', () => {
  const a = completeActor();
  const world = { id: 'w', type: 'class', name: 'Jedi', system: {}, parent: null, toObject() { return { type: 'class', name: 'Jedi', system: {} }; } };
  const existing = { ...world, name: 'Soldier' };
  assert.equal(DropResolutionEngine._handleItemDrop(a, world), null);
  assert.equal(DropResolutionEngine._handleItemDrop(a, existing), null);
});

test('FC-145: class drop opens Level Up only when Level Up is available', () => {
  assert.deepEqual(resolveClassDropAction(completeActor(), { user: { isGM: false } }), { action: 'open-levelup', surfaceId: 'progression' });
  const unfinished = resolveClassDropAction(actor({ system: { level: 0, progression: {} } }), { user: { isGM: false } });
  assert.equal(unfinished.action, 'refuse');
  assert.match(unfinished.message, /character creation/i);
});

test('FC-145: class drop is refused without permission, even for a finished character', () => {
  const r = resolveClassDropAction(completeActor({ isOwner: false }), { user: { isGM: false } });
  assert.equal(r.action, 'refuse');
  assert.equal(resolveClassDropAction(completeActor({ isOwner: false }), { user: { isGM: true } }).action, 'open-levelup');
});

test('FC-146: an item owned by the same actor dropped on its own sheet yields no plan', () => {
  const a = actor();
  for (const [type, name] of [['weapon', 'Blaster'], ['feat', 'Dodge'], ['talent', 'Armor Specialization'], ['gear', 'Medpac']]) {
    assert.equal(DropResolutionEngine._handleItemDrop(a, owned(a, type, name)), null, type);
  }
  // matched by uuid when the parent is a different object for the same actor (token/synthetic actor)
  assert.equal(DropResolutionEngine.isOwnedByActor(a, owned({ documentName: 'Actor', uuid: 'Actor.a1', id: 'a1' }, 'gear', 'Medpac')), true);
});

test('FC-146: world items and other actors\' items keep their existing drop semantics', () => {
  const a = actor();
  const other = actor({ id: 'a2', uuid: 'Actor.a2' });
  const world = owned(null, 'gear', 'Medpac', { quantity: 1 });
  const fromOther = owned(other, 'gear', 'Medpac', { quantity: 1 });
  assert.equal(DropResolutionEngine.isOwnedByActor(a, world), false);
  assert.equal(DropResolutionEngine.isOwnedByActor(a, fromOther), false);
  assert.ok(DropResolutionEngine._handleItemDrop(a, world)?.mutationPlan, 'world drop still yields a plan');
  assert.ok(DropResolutionEngine._handleItemDrop(a, fromOther)?.mutationPlan, 'cross-actor drop unchanged');
});

test('same-actor drops: the only in-sheet drag interaction (equipment workspace weapon-to-hand) is separate and unaffected', async () => {
  const fs = await import('node:fs');
  const ws = fs.readFileSync(new URL('../scripts/sheets/v2/character-sheet/equipment-workspace-ui.js', import.meta.url), 'utf8');
  // its own drag type, its own drop handler, and it stops propagation so it never reaches the sheet-level _onDrop
  assert.match(ws, /setData\(EQW_DRAG_TYPE/);
  assert.match(ws, /if \(!isWeaponDrag\(event\)\) return;\s*event\.preventDefault\(\); event\.stopPropagation\(\);/);
  assert.ok(!/DropResolutionEngine/.test(ws));
  // there is no inventory sort-by-drag path on the sheet (none existed on main), so the same-actor no-op removes no behavior
  const sheet = fs.readFileSync(new URL('../scripts/sheets/v2/character-like-sheet.js', import.meta.url), 'utf8');
  assert.ok(!/sortRelative|_onSortItem/.test(sheet));
});
