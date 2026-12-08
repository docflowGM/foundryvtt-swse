import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {}, once: () => {} };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };

// PKG-E2: ForceExecutor.executeForcePower wrapper chain (rollback, phase5, phase6, final integration) is an ordered middleware registry.
const { ForceExecutor } = await import('/systems/foundryvtt-swse/scripts/engine/force/force-executor.js');
assert.equal(typeof ForceExecutor._executeForcePowerBase, 'function');

const savedChain = ForceExecutor._executeMiddleware;
const savedBase = ForceExecutor._executeForcePowerBase;
ForceExecutor._executeMiddleware = [];
const trace = [];
ForceExecutor._executeForcePowerBase = async (actor, powerId, options) => { trace.push(['base', JSON.stringify(options)]); return { success: true, roll: 20 }; };
assert.equal(ForceExecutor.registerExecuteMiddleware('inner', async (next, a, p, o) => { trace.push(['inner-pre']); const r = await next(a, p, { ...o, inner: 1 }); trace.push(['inner-post']); return { ...r, inner: true }; }), true);
assert.equal(ForceExecutor.registerExecuteMiddleware('outer', async (next, a, p, o) => { trace.push(['outer-pre']); const r = await next(a, p, o); trace.push(['outer-post']); return { ...r, outer: true }; }), true);
assert.equal(ForceExecutor.registerExecuteMiddleware('inner', async () => { throw new Error('must not replace'); }), false, 'idempotent by id');
assert.equal(ForceExecutor.registerExecuteMiddleware('', async () => {}), false);
assert.deepEqual(ForceExecutor.getExecuteMiddlewareIds(), ['inner', 'outer']);
const result = await ForceExecutor.executeForcePower({}, 'p1', { x: 1 });
assert.deepEqual(result, { success: true, roll: 20, inner: true, outer: true });
assert.deepEqual(trace.map(t => t[0]), ['outer-pre', 'inner-pre', 'base', 'inner-post', 'outer-post'], 'first registered is innermost');
assert.equal(trace.find(t => t[0] === 'base')[1], JSON.stringify({ x: 1, inner: 1 }), 'options pre-processing reaches the base');
const noOpts = await ForceExecutor.executeForcePower({}, 'p1');
assert.equal(noOpts.success, true, 'options default to {}');
ForceExecutor._executeMiddleware = savedChain;
ForceExecutor._executeForcePowerBase = savedBase;

const root = new URL('..', import.meta.url).pathname;
const hits = []; const ids = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { walk(p); continue; }
    if (!p.endsWith('.js')) continue;
    const src = fs.readFileSync(p, 'utf8');
    if (/ForceExecutor\.executeForcePower\s*=[^=]/.test(src)) hits.push(path.relative(root, p));
    for (const m of src.matchAll(/registerExecuteMiddleware\('([a-z0-9-]+)'/g)) ids.push(m[1]);
  }
})(path.join(root, 'scripts'));
assert.deepEqual(hits, [], 'no monkey-patch assignment of ForceExecutor.executeForcePower');
assert.deepEqual([...ids].sort(), ['final-force-integration', 'force-power-error-rollback', 'phase5-force-healing', 'phase6-force-damage']);
console.log('force-execute-middleware-chain: ok');
