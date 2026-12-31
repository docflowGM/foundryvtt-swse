// WP-32 / S-1: store launchers route to the canonical Holopad Store; legacy SWSEStore.open is never called.
// Executes the production launcher, follower Gear handler and header-control handler with stubs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
globalThis.window = globalThis.window || {};
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
registerFoundryPathLoader();
globalThis.foundry ??= {}; globalThis.foundry.utils ??= {};
globalThis.foundry.utils.deepClone ??= v => JSON.parse(JSON.stringify(v));
globalThis.foundry.utils.mergeObject ??= (a, b) => ({ ...a, ...b });
globalThis.foundry.utils.randomID ??= () => Math.random().toString(36).slice(2, 10);
globalThis.foundry.applications ??= {};
globalThis.foundry.applications.api ??= { ApplicationV2: class {}, HandlebarsApplicationMixin: B => class extends B {}, DialogV2: class {} };
const notes = { warn: [], error: [] };
globalThis.ui = { notifications: { warn: m => notes.warn.push(m), error: m => notes.error.push(m), info() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll() {}, on() {}, once() {}, off() {} };
globalThis.Hooks.once ??= () => {}; globalThis.Hooks.on ??= () => {};
globalThis.CONST ??= { DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 } };

const { openStoreForActor } = await import('/systems/foundryvtt-swse/scripts/ui/shell/store-launcher.js');
const { ShellRouter } = await import('/systems/foundryvtt-swse/scripts/ui/shell/ShellRouter.js');
const { SWSEStore } = await import('/systems/foundryvtt-swse/scripts/apps/store/store-main.js');

let legacyCalls = 0; const origOpen = SWSEStore.open; SWSEStore.open = () => { legacyCalls++; };
const opened = [];
const origSurface = ShellRouter.openSurface; ShellRouter.openSurface = async (a, s) => { opened.push([a?.id, s]); return { shell: true }; };
const reset = () => { opened.length = 0; notes.warn.length = 0; notes.error.length = 0; };
const pc = { id: 'pc1', name: 'Zed', type: 'character', isOwner: true };
const pc2 = { id: 'pc2', name: 'Bo', type: 'character', isOwner: true };
const follower = { id: 'f1', name: 'Fol', type: 'npc', isOwner: true };

// Explicit character -> Holopad store, no legacy window.
reset(); await openStoreForActor(pc);
assert.deepEqual(opened, [['pc1', 'store']]);

// game.swse.openStore wiring is the launcher.
assert.match(fs.readFileSync('index.js', 'utf8'), /game\.swse\.openStore = actor => openStoreForActor\(actor \?\? null\)/);

// Player without explicit actor: assigned character is used; no assignment -> prompt; cancel -> nothing opens.
reset(); await openStoreForActor(null, { deps: { user: { isGM: false, character: pc }, actors: [pc, pc2] } });
assert.deepEqual(opened, [['pc1', 'store']]);
reset(); let prompted = null;
await openStoreForActor(null, { deps: { user: { isGM: false, character: null }, actors: [pc, pc2, { ...follower }], chooseActor: async (c, o) => { prompted = { n: c.map(x => x.id), gm: o.isGM }; return pc2; } } });
assert.deepEqual(prompted, { n: ['pc1', 'pc2'], gm: false });
assert.deepEqual(opened, [['pc2', 'store']]);
reset(); await openStoreForActor(null, { deps: { user: { isGM: false, character: null }, actors: [pc], chooseActor: async () => null } });
assert.equal(opened.length, 0); assert.ok(notes.warn.length);
reset(); await openStoreForActor(null, { deps: { user: { isGM: false, character: null }, actors: [{ ...pc, isOwner: false }] } });
assert.equal(opened.length, 0, 'player never sees or shops as a character they do not own'); assert.match(notes.warn.join(), /no character/i);

// GM with no actor: opens the GM-only browse window (no checkout); never infers a purchaser; purchaser chosen explicitly afterwards.
let browseOpened = 0;
reset(); await openStoreForActor(null, { deps: { user: { isGM: true, character: pc }, actors: [pc, pc2], openBrowse: async () => { browseOpened++; return 'browse'; }, chooseActor: async () => { throw new Error('GM must not be prompted before browse'); } } });
assert.equal(browseOpened, 1, 'GM with no explicit purchaser opens the browse-only window');
assert.equal(opened.length, 0, 'GM assigned character is not silently used as purchaser');
// Explicit "choose purchaser" from the browse window still prompts and opens the normal per-actor store.
reset(); await openStoreForActor(null, { choosePurchaser: true, deps: { user: { isGM: true, character: pc }, actors: [pc, pc2], chooseActor: async (c, o) => { assert.equal(o.isGM, true); return null; } } });
assert.equal(opened.length, 0, 'declined chooser opens nothing');
reset(); await openStoreForActor(null, { choosePurchaser: true, deps: { user: { isGM: true }, actors: [pc, pc2], chooseActor: async c => c[1] } });
assert.deepEqual(opened, [['pc2', 'store']]);
reset(); await openStoreForActor(null, { choosePurchaser: true, deps: { user: { isGM: true }, actors: [] } });
assert.equal(opened.length, 0); assert.match(notes.warn.join(), /No purchasing character/);
// Players are never routed to the GM browse window.
reset(); browseOpened = 0; await openStoreForActor(null, { deps: { user: { isGM: false, character: null }, actors: [], openBrowse: async () => { browseOpened++; } } });
assert.equal(browseOpened, 0, 'a player never opens the GM browse window');

// Production follower Gear handler.
const { injectGearControls } = await import('/systems/foundryvtt-swse/scripts/sheets/v2/npc/follower-sheet-parity.js');
const makeEl = () => { const el = { dataset: {}, children: [], listeners: {}, appendChild(c) { this.children.push(c); }, addEventListener(t, f) { this.listeners[t] = f; }, querySelector() { return null; }, querySelectorAll() { return []; } }; return el; };
const badges = makeEl(); const header = makeEl(); header.querySelector = () => badges; const gear = makeEl(); gear.querySelector = s => (s.includes('eqw-strip') ? header : null);
const root = { querySelector: s => (s.includes('data-tab="gear"') ? gear : null) };
const realCreate = globalThis.document?.createElement;
globalThis.document = { createElement: () => makeEl() };
reset();
injectGearControls({ actor: follower, render() {} }, root, new AbortController().signal);
const btn = badges.children.find(c => c.dataset.action === 'open-follower-store');
assert.ok(btn, 'follower store button injected');
await btn.listeners.click({ preventDefault() {}, stopPropagation() {} });
assert.deepEqual(opened, [['f1', 'store']]);

// Production header-control handler.
const { registerStoreSheetHooks } = await import('/systems/foundryvtt-swse/scripts/infrastructure/hooks/store-sheet-hooks.js');
const { HooksRegistry } = await import('/systems/foundryvtt-swse/scripts/infrastructure/hooks/hooks-registry.js');
let headerFn = null; const origReg = HooksRegistry.register; HooksRegistry.register = (n, fn) => { headerFn = fn; };
registerStoreSheetHooks(); HooksRegistry.register = origReg;
const controls = []; headerFn({ actor: { ...pc, documentName: 'Actor' } }, controls);
reset(); await controls[0].handler(); await new Promise(r => setTimeout(r, 0));
assert.deepEqual(opened, [['pc1', 'store']]);

// No launcher source references the legacy window open.
for (const f of ['scripts/sheets/v2/npc/follower-sheet-parity.js', 'scripts/infrastructure/hooks/store-sheet-hooks.js', 'scripts/infrastructure/hooks/actor-sidebar-controls.js', 'index.js', 'scripts/sheets/v2/character-like-sheet.js'])
  assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /SWSEStore/, `${f} no longer references the legacy window`);

assert.equal(legacyCalls, 0, 'SWSEStore.open (legacy window) was never called');
SWSEStore.open = origOpen; ShellRouter.openSurface = origSurface;
console.log('store-launcher-routing-wp32: ok');
