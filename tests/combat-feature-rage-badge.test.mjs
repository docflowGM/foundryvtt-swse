// The Rage badge follows ownership (RageEngine.hasRageTrait), not activity: never shown to an actor without Rage, always to one with it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals();
foundry.applications ??= {};
foundry.applications.api ??= { ApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.window ??= globalThis;

const load = (p) => import(`/systems/foundryvtt-swse/${p}`);
const { CombatFeatureSheetAdapter } = await load('scripts/sheets/v2/character-sheet/combat-feature-sheet-adapter.js');
const { RageEngine } = await load('scripts/engine/species/rage-engine.js');

const packFeat = (() => {
  const all = fs.readFileSync(new URL('../packs/feats.db', import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  return (name) => { const f = all.find((d) => d.name === name); assert.ok(f, name); return structuredClone(f); };
})();
const actor = ({ type = 'character', species = 'Human', items = [], flags = {} } = {}) => ({
  id: 'a', name: 'A', type, items, effects: [], system: { species, level: 1, details: { species } }, flags: { 'foundryvtt-swse': flags },
  getFlag(scope, key) { return this.flags[scope]?.[key]; }
});
const badge = (a) => { const { showRage, hasRageActive, rageLabel } = CombatFeatureSheetAdapter.build(a).badges; return [Boolean(showRage), hasRageActive, rageLabel]; };

test('no Rage: no badge, for a Human, a soldier, an NPC and an empty sheet', () => {
  assert.equal(badge(actor())[0], false);
  assert.equal(badge(actor({ items: [{ id: 'c', type: 'class', name: 'Soldier', system: {} }] }))[0], false);
  assert.equal(badge(actor({ type: 'npc' }))[0], false);
  assert.equal(badge(null)[0], false);
});

test('Rage-enhancing feats from the compendium do not grant ownership', () => {
  for (const name of ['Channel Rage', 'Controlled Rage', 'Dreadful Rage', 'Extra Rage', 'Powerful Rage']) assert.equal(badge(actor({ items: [packFeat(name)] }))[0], false, name);
});

test('owner states: inactive, active, exhausted, channeling', () => {
  assert.deepEqual(badge(actor({ species: 'Wookiee' })), [true, false, 'Rage Inactive']);
  assert.deepEqual(badge(actor({ species: 'Wookiee', flags: { rageActive: true } })), [true, true, 'Rage Active']);
  const today = new Date().toISOString().slice(0, 10);
  const spent = actor({ species: 'Wookiee', flags: { rageUsesSpent: 1, rageUsesSpentDate: today } });
  assert.equal(RageEngine.canStartRage(spent).allowed, false, 'uses really are exhausted');
  assert.deepEqual(badge(spent), [true, false, 'Rage Inactive']);
  assert.deepEqual(badge(actor({ species: 'Wookiee', items: [packFeat('Channel Rage')], flags: { rageChannelActive: true } })), [true, false, 'Channeling Rage']);
});

test('the badge follows gaining and losing Rage on re-render, but a Rage still running stays visible', () => {
  const a = actor();
  a.flags['foundryvtt-swse'].hasRage = true;
  assert.deepEqual(badge(a), [true, false, 'Rage Inactive']);
  a.flags['foundryvtt-swse'].rageActive = true;
  a.flags['foundryvtt-swse'].hasRage = false;
  assert.deepEqual(badge(a), [true, true, 'Rage Active']);
  a.flags['foundryvtt-swse'].rageActive = false;
  assert.equal(badge(a)[0], false);
});

test('NPCs and droids use the same rule', () => {
  for (const type of ['npc', 'droid']) assert.equal(badge(actor({ type, flags: { hasRage: true } }))[0], true, type);
});

test('universal counters are unchanged', () => {
  const strip = (b) => Object.fromEntries(Object.entries(b).filter(([k]) => !/rage/i.test(k)));
  assert.deepEqual(strip(CombatFeatureSheetAdapter.build(actor({ species: 'Wookiee' })).badges), strip(CombatFeatureSheetAdapter.build(actor()).badges));
});

test('the template renders the whole chip only when showRage is true', () => {
  const hbs = fs.readFileSync(new URL('../templates/actors/character/v2-concept/partials/panels/combat-features-panel.hbs', import.meta.url), 'utf8');
  assert.match(hbs, /\{\{#if combatFeatures\.badges\.showRage\}\}<div class="swse-concept-command-chip"[^>]*><strong>\{\{combatFeatures\.badges\.rageLabel\}\}<\/strong><span>Rage<\/span><\/div>\{\{\/if\}\}/);
  assert.equal(hbs.match(/rageLabel/g).length, 1);
  for (const label of ['Favorites', 'Active', 'Actions', 'Triggers', 'Auto Riders']) assert.match(hbs, new RegExp(`</strong><span>${label}</span></div>`));
});
