import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
// Consolidation 2026-12-31: six store keys are edited in GM Datapad > Store Control, so they leave Foundry's settings sheet.
// Registration, defaults and saved values are unchanged; only the config display flag is cleared.
const registered = new Map();
globalThis.game = { settings: { settings: new Map(), register: (ns, k, d) => { registered.set(k, d); globalThis.game.settings.settings.set(`${ns}.${k}`, d); } } };
const { registerHouseruleSettings } = await import('../scripts/houserules/houserule-settings.js');
registerHouseruleSettings();
for (const k of ['storeMarkup', 'storeDiscount', 'autoAcceptItemSales', 'automaticSalePercentage', 'disallowAutoSellNoPrice', 'storeApprovalThreshold']) {
  assert.equal(registered.get(k)?.config, false, `${k} hidden from the settings sheet`);
}
for (const k of ['storeOpen', 'resaleBasis']) assert.equal(registered.get(k)?.config, true, `${k} stays visible`);
console.log('houserule-store-sheet-visibility OK');
