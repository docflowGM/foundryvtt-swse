// FC-088 fixed-behavior test (executed offline, NOT Foundry-tested).
import assert from 'node:assert/strict';
import fs from 'node:fs';

const calls = { created: [], assigned: [], used: [], attacks: [], warns: [] };
const mk = (type) => {
  const it = { name: 'Thing', img: 'x.png', type, actor: null };
  it.actor = {
    useItem: async (i) => { calls.used.push(i); return 'used'; },
    sheet: { _runCanonicalAttackWithPreroll: async (i, o) => { calls.attacks.push([i, o]); return 'atk'; } }
  };
  return it;
};
let current = mk('weapon');
globalThis.fromUuid = async () => current;
globalThis.game = { macros: [], user: { assignHotbarMacro: (m, s) => calls.assigned.push([m, s]) } };
globalThis.Macro = { create: async (d) => { calls.created.push(d); game.macros.push(d); return d; } };
globalThis.ui = { notifications: { warn: (m) => calls.warns.push(m), error() {} } };

const { createItemMacro } = await import('../scripts/macros/item-macro.js');
const { useHotbarItem } = await import('../scripts/macros/use-item-from-hotbar.js');

await createItemMacro({ type: 'Item', uuid: 'Actor.a.Item.b' }, 3);
await createItemMacro({ type: 'Item', uuid: 'Actor.a.Item.b' }, 4);
assert.equal(calls.created.length, 1, 'deduped by item UUID flag');
assert.equal(calls.created[0].flags['foundryvtt-swse'].itemUuid, 'Actor.a.Item.b');
assert.deepEqual(calls.assigned.map(a => a[1]), [3, 4]);

// Production routing
assert.equal(await useHotbarItem(current), 'atk');
assert.equal(calls.attacks[0][1].source, 'hotbar');
assert.equal(calls.used.length, 0, 'weapon does not use the null stub');
current = mk('poison');
assert.equal(await useHotbarItem(current), 'used');
current = mk('medpac');
assert.equal(await useHotbarItem(current), null);
assert.match(calls.warns.at(-1), /no hotbar use yet/);
await useHotbarItem({ name: 'Loose', type: 'weapon', actor: null });
assert.match(calls.warns.at(-1), /not owned/);

// Hook handler: synchronous false for Item drops, undefined otherwise
const src = fs.readFileSync(new URL('../scripts/infrastructure/hooks/ui-hooks.js', import.meta.url), 'utf8');
assert.doesNotMatch(src, /async function handleHotbarDrop/);
const body = src.match(/function handleHotbarDrop[\s\S]*?\n}\n/)[0];
const handler = new Function('createItemMacro', 'ui', 'console', `${body}; return handleHotbarDrop;`)(
  () => Promise.reject(new Error('boom')), globalThis.ui, { error() {} });
assert.equal(handler({}, { type: 'Item', uuid: 'u' }, 1), false);
assert.equal(handler({}, { type: 'Macro' }, 1), undefined);
console.log('fc-088 fixed-behavior: OK');
