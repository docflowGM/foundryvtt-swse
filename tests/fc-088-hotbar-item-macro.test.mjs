// FC-088 characterization test (executed offline, NOT Foundry-tested).
// Runs the real production createItemMacro (scripts/macros/item-macro.js, no imports) with stubbed Foundry globals,
// then executes the generated macro command. Documents the two defects on main:
//   D1 handleHotbarDrop is async, so Hooks.call("hotbarDrop") sees a Promise, never `false` (checked statically below).
//   D2 the command routes to actor.useItem, whose non-poison base stub returns null with no message.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const calls = { created: [], assigned: [], used: [] };
const item = { name: 'Blaster Pistol', img: 'x.png', type: 'weapon', actor: null };
item.actor = { useItem: async (i) => { calls.used.push(i); return null; } };
globalThis.fromUuid = async () => item;
globalThis.game = { macros: [], user: { assignHotbarMacro: (m, s) => calls.assigned.push([m, s]) } };
globalThis.Macro = { create: async (d) => { calls.created.push(d); return d; } };
globalThis.ui = { notifications: { warn() {} } };

const { createItemMacro } = await import('../scripts/macros/item-macro.js');
await createItemMacro({ type: 'Item', uuid: 'Actor.a.Item.b' }, 3);
assert.equal(calls.created.length, 1);
assert.equal(calls.assigned[0][1], 3);

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
await new AsyncFunction(calls.created[0].command)();
assert.equal(calls.used.length, 1, 'macro reaches actor.useItem');

// D1: the registered handler is async -> returns a Promise, so Foundry's `=== false` check never prevents default.
const hooks = fs.readFileSync(new URL('../scripts/infrastructure/hooks/ui-hooks.js', import.meta.url), 'utf8');
assert.match(hooks, /async function handleHotbarDrop/, 'D1 present on main: async hotbarDrop handler');

// D2: the base-class stub (what non-poison items reach) returns null and warns nothing.
const base = fs.readFileSync(new URL('../scripts/actors/base/swse-actor-base.js', import.meta.url), 'utf8');
assert.match(base, /async useItem\(item, options = \{\}\) \{\s*\/\/ Stub[^\n]*\n\s*return null;/, 'D2 present on main: useItem stub returns null');
console.log('fc-088 characterization: OK (defects D1, D2 reproduced offline)');
