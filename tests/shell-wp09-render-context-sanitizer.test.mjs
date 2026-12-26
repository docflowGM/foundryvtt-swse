import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
registerFoundryPathLoader();
// WP-09 / FC-026: shared (non-circular) objects must survive the render-context sanitizer.
const { sanitizeSheetRenderContext: clean } = await import('/systems/foundryvtt-swse/scripts/sheets/v2/shared/sheet-render-context.js');
const shared = { label: 'Join', n: 1 };
const out = clean({ a: shared, b: shared, list: [shared, shared], deep: { c: { d: shared } } });
assert.deepEqual(out.a, shared); assert.deepEqual(out.b, shared);
assert.deepEqual(out.list, [shared, shared]); assert.deepEqual(out.deep.c.d, shared);
const loop = { name: 'loop' }; loop.self = loop; loop.kid = { parent: loop, ok: 1 };
const o2 = clean(loop);
assert.equal(o2.name, 'loop'); assert.equal('self' in o2, false); assert.equal(o2.kid.ok, 1); assert.equal('parent' in o2.kid, false);
assert.deepEqual(clean({ actor: { x: 1 }, keep: shared, again: shared }, { skipKeys: ['actor'] }), { keep: shared, again: shared });
const cls = readFileSync(new URL('../scripts/sheets/v2/character-like-sheet.js', import.meta.url), 'utf8');
assert.doesNotMatch(cls, /const seen = new WeakSet\(\)/, 'one sanitizer, no private seen-set copy');
assert.match(cls, /documentMode: 'stub'/);
console.log('shell-wp09-render-context-sanitizer OK');
