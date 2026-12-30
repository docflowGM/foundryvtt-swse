/**
 * D1 (owner 2026-12-30): the standalone legacy Store window is retired; every entry point opens the Holopad Store, and the nonfunctional
 * "Customize Before Buying" option is gone. SWSEStore stays only as the headless catalog/cart model the shell instantiates.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const read = (f) => readFileSync(join(root, f), 'utf8');
const walk = (d, out = []) => { for (const n of readdirSync(join(root, d))) { const p = `${d}/${n}`; const st = statSync(join(root, p)); if (st.isDirectory()) { if (n !== 'node_modules') walk(p, out); } else out.push(p); } return out; };

// 1. no way left to open the window
const store = read('scripts/apps/store/store-main.js');
assert.ok(!/static\s+async\s+open\s*\(/.test(store), 'SWSEStore has no static open()');
const callers = walk('scripts').concat(['index.js']).filter(f => f.endsWith('.js') && !f.endsWith('store-main.js')).filter(f => /SWSEStore\s*\.\s*open\s*\(|SWSEStore\.open|new\s+SWSEStore\(/.test(read(f)));
assert.deepEqual(callers, ['scripts/ui/shell/StoreSurfaceService.js'].filter(f => /new\s+SWSEStore\(/.test(read(f))), 'only the shell service constructs SWSEStore (as the headless model); nothing calls SWSEStore.open');
assert.ok(!/SWSEStore\s*\.\s*open/.test(read('scripts/apps/progression-framework/steps/confirm-step.js')), 'chargen confirm no longer opens the window');
assert.match(read('scripts/apps/progression-framework/steps/confirm-step.js'), /store-launcher\.js/, 'chargen confirm opens the Holopad Store through the launcher');

// 2. Customize Before Buying is gone from every user-facing surface and handler
assert.ok(!/detail-customize-item/.test(store), 'no legacy handler');
assert.ok(!/item-customization-router/.test(store), 'store model no longer imports the customization router');
for (const f of ['templates/shell/partials/surface-store.hbs']) assert.ok(!/detail-customize|customize-before|stage-to-cart/i.test(read(f)), `${f} offers no customize-before-buying`);
// the working customization authorities are untouched
for (const f of ['scripts/apps/customization/item-customization-router.js']) assert.ok(read(f).length > 0);

// 2b. step 2: the window surface itself is gone; SWSEStore is a plain headless model
for (const f of ['templates/apps/store/store-card-grid.hbs', 'templates/apps/store/store.hbs', 'scripts/apps/store/store-card-interactions.js']) assert.ok(!existsSync(join(root, f)), `${f} deleted`);
assert.match(store, /export class SWSEStore \{/, 'SWSEStore is not an Application subclass');
for (const re of [/BaseSWSEAppV2/, /DEFAULT_OPTIONS/, /static PARTS/, /_onRender/, /detail-save-for-later|storeSavedForLater/, /storeSkipLoadingOverlay/]) assert.doesNotMatch(store, re, `store-main.js has no ${re}`);
assert.doesNotMatch(read('scripts/core/settings.js'), /storeSkipLoadingOverlay/, 'dead setting retired (client scope; no orphan world-setting warning)');
assert.doesNotMatch(read('tools/check-appv2-declarations.mjs'), /store-main\.js::SWSEStore/, 'no AppV2 allowlist exception for the retired window');
for (const m of ['_initialize', '_prepareContext', '_loadCartFromActor', '_persistCart', 'animateCreditReconciliation', '_handleCheckoutCompletion']) assert.match(store, new RegExp(`\\s${m}\\(`), `the shell still gets ${m}`);
assert.ok(existsSync(join(root, 'scripts/apps/store/store-vehicle-ammunition.js')), 'ammunition surface logic is kept');

// 3. the checkout still refuses an uncertified customized purchase (no replacement transaction was invented)
assert.match(read('scripts/apps/store/store-checkout.js'), /no certified modification quote exists/);
console.log('legacy-store-window-retired OK');
