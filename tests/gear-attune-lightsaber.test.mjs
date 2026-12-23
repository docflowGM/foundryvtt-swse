/** The Gear inspector offers Attune for a lightsaber this character built and has not attuned, and only to someone who may edit. Offline only. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader(); installFoundryShimGlobals();
const { awaitsAttunement } = await import('/systems/foundryvtt-swse/scripts/applications/lightsaber/attunement-status.js');
const saber = (flags) => ({ type: 'weapon', system: { subtype: 'lightsaber' }, flags: { 'foundryvtt-swse': flags } });
const me = { id: 'me' };
assert.equal(awaitsAttunement(me, saber({ builtBy: 'me', attunedBy: null })), true);
assert.equal(awaitsAttunement(me, saber({ builtBy: 'me', attunedBy: 'me' })), false, 'already attuned');
assert.equal(awaitsAttunement(me, saber({ builtBy: 'other' })), false, 'built by someone else');
assert.equal(awaitsAttunement(me, saber({ builtBy: null })), false, 'bought or found');
assert.equal(awaitsAttunement(me, { ...saber({ builtBy: 'me' }), system: { subtype: 'pistols' } }), false);

const read = (f) => fs.readFileSync(f, 'utf8');
const sheet = read('scripts/sheets/v2/character-like-sheet.js');
const bound = sheet.match(/html\.querySelectorAll\('(\[data-action="delete"\][^']*)'\)/)[1];
assert.ok(bound.includes('[data-action="attune-lightsaber"]'), 'the click is bound');
assert.ok(sheet.indexOf('case "attune-lightsaber"') > sheet.indexOf('do not have permission to change'), 'after the edit permission check');
assert.match(read('templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs'), /\{\{#if it\.canAttune\}\}<button[^>]*data-action="attune-lightsaber"/);
assert.match(read('scripts/sheets/v2/character-sheet/equipment-workspace-context.js'), /canAttune: row\.canAttune === true && row\.canEdit === true/);
console.log('gear-attune-lightsaber OK');
