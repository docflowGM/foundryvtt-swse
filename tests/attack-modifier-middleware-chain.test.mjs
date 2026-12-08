import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {}, once: () => {} };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };

// PKG-E2: the collectAttackModifiers monkey-patch wrapper chain is an ordered middleware registry on CombatOptionResolver.
const { CombatOptionResolver } = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-option-resolver.js');

// 1. Parity with the old wrapper semantics, using a stub base: pre-processing (options), post-processing (result), registration order == wrap order.
class Old { static base(a, w, o = {}) { return { trace: ['base'], seen: JSON.stringify(o) }; } }
const wrappers = [
  ['A', (n, a, w, o) => { const r = n(a, w, o); r.trace.push('A'); return r; }],
  ['B', (n, a, w, o) => { const r = n(a, w, { ...o, b: 1 }); r.trace.push('B'); return r; }],
  ['C', (n, a, w, o) => { const r = n(a, w, o) ?? {}; r.trace.push('C'); return r; }],
];
let oldFn = Old.base.bind(Old);
for (const [, fn] of wrappers) { const inner = oldFn; oldFn = (a, w, o = {}) => fn(inner, a, w, o); }
class Stub {
  static registerAttackModifierMiddleware = CombatOptionResolver.registerAttackModifierMiddleware;
  static _registerMiddleware = CombatOptionResolver._registerMiddleware;
  static _runMiddleware = CombatOptionResolver._runMiddleware;
  static _collectAttackModifiersBase(a, w, o = {}) { return Old.base(a, w, o); }
  static getAttackModifierMiddlewareIds = CombatOptionResolver.getAttackModifierMiddlewareIds;
  static collectAttackModifiers = CombatOptionResolver.collectAttackModifiers;
}
for (const [id, fn] of wrappers) assert.equal(Stub.registerAttackModifierMiddleware(id, fn), true);
assert.equal(Stub.registerAttackModifierMiddleware('A', () => { throw new Error('must not replace'); }), false, 'idempotent by id');
assert.deepEqual(Stub.getAttackModifierMiddlewareIds(), ['A', 'B', 'C']);
assert.deepEqual(Stub.collectAttackModifiers({}, {}, { x: 1 }), oldFn({}, {}, { x: 1 }));
assert.deepEqual(Stub.collectAttackModifiers({}, {}), oldFn({}, {}), 'options default to {}');
assert.deepEqual(Stub.collectAttackModifiers({}, {}).trace, ['base', 'A', 'B', 'C']);
assert.equal(Stub.registerAttackModifierMiddleware('', () => {}), false);
assert.equal(Stub.registerAttackModifierMiddleware('z', null), false);

// 2. Real resolver still works with no middleware registered and with a registered one (restored afterwards).
assert.equal(typeof CombatOptionResolver._collectAttackModifiersBase, 'function');
const before = CombatOptionResolver._middlewareChains;
CombatOptionResolver._middlewareChains = {};
const plain = CombatOptionResolver.collectAttackModifiers({ items: [] }, {}, {});
assert.deepEqual(plain, CombatOptionResolver._collectAttackModifiersBase({ items: [] }, {}, {}));
CombatOptionResolver.registerAttackModifierMiddleware('probe', (next, a, w, o) => { const r = next(a, w, o); r.flags.probe = true; return r; });
assert.equal(CombatOptionResolver.collectAttackModifiers({ items: [] }, {}, {}).flags.probe, true);
assert.deepEqual(CombatOptionResolver.getAvailableAttackOptions({ items: [] }, {}, {}), CombatOptionResolver._getAvailableAttackOptionsBase({ items: [] }, {}, {}));
CombatOptionResolver.registerAttackOptionsMiddleware('probe', (next, a, w, c) => [...next(a, w, c), { id: 'probe' }]);
assert.equal(CombatOptionResolver.getAvailableAttackOptions({ items: [] }, {}, {}).at(-1).id, 'probe');
assert.deepEqual(CombatOptionResolver.summarizeAttackOptions({ items: [] }, {}, {}).map(o => o.id).includes('probe'), CombatOptionResolver._summarizeAttackOptionsBase({ items: [] }, {}, {}).map(o => o.id).includes('probe'));
CombatOptionResolver._middlewareChains = before;

// 3. No module may reassign CombatOptionResolver.collectAttackModifiers any more; the registered ids are pinned to the former wrap order.
const root = new URL('..', import.meta.url).pathname;
const hits = [];
const ids = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { walk(p); continue; }
    if (!p.endsWith('.js')) continue;
    const src = fs.readFileSync(p, 'utf8');
    if (/CombatOptionResolver\.(collectAttackModifiers|getAvailableAttackOptions|summarizeAttackOptions)\s*=[^=]/.test(src)) hits.push(path.relative(root, p));
    for (const m of src.matchAll(/registerAttackModifierMiddleware\('([a-z-]+)'/g)) ids.push(m[1]);
  }
})(path.join(root, 'scripts'));
assert.deepEqual(hits, [], 'no monkey-patch assignment of collectAttackModifiers');
assert.deepEqual([...ids].sort(), ['attack-dialog-combat-corrections', 'combat-feat-damage', 'core-attack-option', 'defense-avoidance', 'droid-combat', 'dual-wield', 'pistoleer', 'riflemaster', 'sniper', 'sport-hunter', 'weapon-armor-rider', 'weapon-autofire-rider'], 'twelve contributors, each registered once');
console.log('attack-modifier-middleware-chain: ok');
