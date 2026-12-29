import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
const api = { ApplicationV2: class {}, DialogV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.foundry = { ...(globalThis.foundry ?? {}), applications: { ...(globalThis.foundry?.applications ?? {}), api, sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} }, apps: {} } };
globalThis.Hooks = globalThis.Hooks ?? { on() {}, once() {}, callAll() {} };
globalThis.localStorage = globalThis.localStorage ?? { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document = globalThis.document ?? { addEventListener() {}, removeEventListener() {} };

// D8 / FC-067: run production scene-control initialisation; the 7 placeholder tools must not be registered, working tools must.
const { initializeSceneControls } = await import('/systems/foundryvtt-swse/scripts/scene-controls/init.js');
const { sceneControlRegistry } = await import('/systems/foundryvtt-swse/scripts/scene-controls/api.js');
initializeSceneControls();
const ids = new Set();
for (const g of sceneControlRegistry.groups.values()) for (const t of g.tools.keys()) ids.add(t);
for (const [, h] of sceneControlRegistry.hostTools) for (const t of h.tools.keys()) ids.add(t);
for (const hidden of ['force-push', 'force-move', 'force-sense', 'slice-terminal', 'deploy-gadget', 'aim', 'full-attack']) assert(!ids.has(hidden), `${hidden} must not be offered`);
assert(ids.has('swse-dice-console'), 'working Dice Console tool remains');
assert(ids.size >= 2, 'GM Datapad and Dice Console tools remain');

// D8 / FC-068: the 12 legacy typed commands are not registered by any production caller (hook never installed).
const { readFileSync, readdirSync, statSync } = await import('node:fs');
const { join } = await import('node:path');
const callers = [];
(function walk(d) { for (const n of readdirSync(d)) { if (n === 'node_modules' || n === '.git') continue; const p = join(d, n); const st = statSync(p); if (st.isDirectory()) walk(p); else if (/\.(m?js)$/.test(n) && !p.endsWith('chat-commands.js') && /registerChatCommands\s*\(/.test(readFileSync(p, 'utf8'))) callers.push(p); } })('scripts');
assert.deepEqual(callers, [], 'no production code installs the legacy typed commands');
console.log('d8-unfinished-features-hidden OK');
