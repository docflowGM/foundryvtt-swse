/**
 * FC-052 (WP-38, NPC half): an NPC never enters the heroic `actor` lane. One entry resolver (resolveNpcProgressionEntry) decides the
 * NPC track for launchProgression AND the holopad Home tile / surface registry. Offline only; not a live Foundry result.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals();

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const sys = (rel) => import(`/systems/foundryvtt-swse/${rel}`);

const { resolveNpcProgressionEntry, resolveNpcProgressionSubtype } = await sys('scripts/actors/npc/npc-mode-adapter.js');
const { ProgressionDocumentTargetPolicy } = await sys('scripts/apps/progression-framework/policies/progression-document-target-policy.js');

const npc = (npcProfile = null, extra = {}) => ({
  id: 'npc-1', name: 'Test NPC', type: 'npc',
  items: Object.assign([], { filter: Array.prototype.filter, find: Array.prototype.find }),
  system: { level: 0, ...(npcProfile ? { npcProfile } : {}), ...(extra.system || {}) }, flags: extra.flags || {},
});

test('FC-052: a blank NPC with no declared identity is stopped at entry and sent to the NPC level-up entry (no silent heroic lane)', () => {
  const entry = resolveNpcProgressionEntry(npc());
  assert.equal(entry.blocked, true);
  assert.equal(entry.stage, 'identity');
  assert.equal(entry.reason, 'identity-ambiguous');
  assert.equal(entry.subtype, null);
  assert.equal(entry.opensNpcEntry, true);
});

test('FC-052: an explicit NPC track resolves to an npc-document subtype, never "actor"', () => {
  for (const subtype of ['heroic', 'nonheroic']) {
    const entry = resolveNpcProgressionEntry(npc(), { subtype });
    assert.equal(entry.blocked, false, subtype);
    assert.equal(entry.subtype, subtype);
    assert.equal(ProgressionDocumentTargetPolicy.resolveActorDocumentType(entry.subtype), 'npc');
  }
});

test('FC-052: a declared npcProfile resolves its own track; the caller subtype is not required', () => {
  const entry = resolveNpcProgressionEntry(npc({ kind: 'nonheroic', legalProfile: 'nonheroic', mode: 'progression', sourceAuthority: 'progression' }));
  assert.equal(entry.blocked, false);
  assert.equal(entry.subtype, 'nonheroic');
});

test('FC-052: the heroic character lane ("actor") and the droid lane are refused for an NPC document at entry', () => {
  for (const subtype of ['actor', 'droid']) {
    const entry = resolveNpcProgressionEntry(npc(), { subtype });
    assert.equal(entry.blocked, true, subtype);
    assert.equal(entry.stage, 'document-type');
    assert.equal(entry.reason, 'document-type-mismatch');
  }
});

test('FC-052: non-NPC documents are not this resolver\'s concern', () => {
  const entry = resolveNpcProgressionEntry({ type: 'character', items: [], system: {}, flags: {} });
  assert.equal(entry.applicable, false);
  assert.equal(entry.blocked, false);
  assert.equal(resolveNpcProgressionSubtype({ type: 'character' }), null);
});

test('FC-052: every subtype the entry resolver treats as an NPC track maps to the npc document type in the canonical policy', () => {
  const src = read('scripts/actors/npc/npc-mode-adapter.js');
  const list = src.match(/NPC_DOCUMENT_SUBTYPES = new Set\(\[([^\]]+)\]\)/)[1].match(/'([^']+)'/g).map(s => s.slice(1, -1));
  assert.ok(list.length > 5);
  for (const subtype of list) assert.equal(ProgressionDocumentTargetPolicy.resolveActorDocumentType(subtype), 'npc', subtype);
  // and the policy has no npc-document subtype missing from the entry list
  for (const subtype of ProgressionDocumentTargetPolicy.getSupportedProgressionSubtypes()) {
    if (ProgressionDocumentTargetPolicy.resolveActorDocumentType(subtype) === 'npc') assert.ok(list.includes(subtype), `${subtype} missing`);
  }
});

test('FC-052: launchProgression, the Home tile and the surface registry all consume the one resolver (wiring)', () => {
  const entry = read('scripts/apps/progression-framework/progression-entry.js');
  assert.match(entry, /resolveNpcProgressionEntry\(/);
  assert.match(entry, /await evaluateNpcEntryForLaunch\(actor, options\)/);
  assert.match(entry, /registerUiPort\('npcProgressionEntry', evaluateNpcEntryForLaunch\)/);
  assert.doesNotMatch(entry, /function _resolveNpcProgressionSubtype/, 'the duplicate resolver is gone');
  assert.doesNotMatch(entry, /evaluateNpcProgressionGuard\(/, 'the guard is only reached through the single resolver');

  const sheet = read('scripts/sheets/v2/actor-sheet-base.js');
  const tile = sheet.slice(sheet.indexOf("this.actor?.type === 'npc' && (routeId === 'chargen'"));
  assert.ok(tile.indexOf('evaluateNpcProgressionEntryPort') > -1 && tile.indexOf('evaluateNpcProgressionEntryPort') < tile.indexOf('await this.setSurface(routeId'),
    'the NPC entry is resolved before the Home tile opens the surface');

  const registry = read('scripts/ui/shell/ShellSurfaceRegistry.js');
  assert.match(registry, /_resolveNpcSurfaceBlock\(actor, options, 'chargen'\)/);
  assert.match(registry, /_resolveNpcSurfaceBlock\(actor, options, 'progression'\)/);
  assert.match(registry, /options\?\.npcEntryResolved === true/);
});
