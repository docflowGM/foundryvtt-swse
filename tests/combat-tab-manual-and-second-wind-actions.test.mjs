// Combat tab: every clickable catalog row must do something honest. Rows that are resolved at the table now DECLARE resolutionMode `manual`
// (spend the published action cost where the pack gives one, then post a manual card that claims no automated effect) instead of being
// refused as "no automated handler". Second Wind forwards to ActorEngine.applySecondWind, the single authority. Offline harness only.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.localStorage ??= { getItem() { return null; }, setItem() {}, removeItem() {} };
globalThis.document ??= { addEventListener() {}, createElement: () => ({ style: {}, set textContent(v) {}, appendChild() {}, setAttribute() {} }), getElementById: () => null, head: { appendChild() {} }, body: { appendChild() {} }, querySelector: () => null };
globalThis.CONFIG ??= { SWSE: {}, Actor: {}, Item: {}, statusEffects: [] };
globalThis.Hooks ??= { callAll() {}, on() {}, once() {} };
globalThis.foundry.applications ??= {};
globalThis.foundry.applications.api ??= { ApplicationV2: class {}, DialogV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.foundry.applications.sheets ??= { ActorSheetV2: class {}, ItemSheetV2: class {} };
const notes = { warn: [], info: [], error: [] };
globalThis.ui = { notifications: { warn: (m) => notes.warn.push(m), info: (m) => notes.info.push(m), error: (m) => notes.error.push(m) } };

const { SWSEV2CharacterLikeSheet } = await import('/systems/foundryvtt-swse/scripts/sheets/v2/character-like-sheet.js');
const { CombatActionsMapper } = await import('/systems/foundryvtt-swse/scripts/combat/utils/combat-actions-mapper.js');
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');

const catalog = fs.readFileSync('packs/combat-actions.db', 'utf8').split('\n').filter(Boolean).map((l) => CombatActionsMapper._normalizeAction(JSON.parse(l)));
const rec = (name) => { const r = catalog.find((a) => a.name === name); assert.ok(r, name); return r; };

function makeSheet() {
  const sheet = Object.create(SWSEV2CharacterLikeSheet.prototype);
  Object.defineProperty(sheet, 'actor', { value: { id: 'a1', name: 'T', isOwner: true, flags: {}, system: { skills: {} }, effects: [], items: Object.assign([], { get: () => null }) } });
  const log = { economy: [], chat: [] };
  sheet._combatActionLookup = {};
  sheet._liveCombatActionSources = async () => ({ catalogRow: (k) => catalog.find((r) => r.key === k) ?? null, abilityRow: () => null, combinedRow: () => null });
  sheet._applyActionEconomy = async (type) => { log.economy.push(type); return true; };
  return { sheet, log };
}
const withChat = async (log, fn) => {
  const real = SWSEChat.postHTML;
  SWSEChat.postHTML = async (m) => { log.chat.push(String(m?.content ?? '')); return { id: 'm' }; };
  try { return await fn(); } finally { SWSEChat.postHTML = real; }
};

const SPEND = { 'Aid another': 'standard', 'Run': 'full-round', 'Stand up from prone': 'move', 'Switch Weapon Mode': 'swift', 'Draw or Holster Weapon': 'move',
  'Draw concealed item (conceal/seek)': 'standard', 'Disengage / Withdraw': 'move', 'Fall prone': 'swift', 'Drop an item': 'swift',
  'Manipulate an item': 'move', 'Ready an action (prepare)': 'standard', 'Activate an item': 'swift', 'Move your speed / Move action': 'move',
  'Create a Diversion to Hide': 'standard', 'Anticipate Enemy Strategy': 'move', 'Maiming Foes': 'standard', 'Treat Poison': 'full-round' }; // Feign Haywire is also manual but droid-gated by the eligibility authority (refused for a non-droid)
const NOTE = ['Brace Autofire-Only Weapon', 'Snipe', 'Use Computer / Access information', 'Use the Force (example: Move Light Object / Breath Control)', 'Ready or Recovery actions for vehicles',
  'Escape bonds / Escape net', 'Perception / Notice targets', 'Recover'];

test('table-resolved rows declare manual resolution and spend exactly their published action type', async () => {
  for (const [name, type] of Object.entries(SPEND)) {
    const row = rec(name);
    assert.equal(row.resolutionMode, 'manual', name);
    const { sheet, log } = makeSheet(); notes.warn.length = 0;
    const r = await withChat(log, () => sheet._runCanonicalCombatAction(row.key, row, {}));
    assert.equal(r.status, 'manual', `${name}: manual outcome, never claimed as applied`);
    assert.deepEqual(log.economy, [type], `${name} spends ${type}`);
    assert.equal(log.chat.length, 1, `${name} posts one card`);
    assert.deepEqual(notes.warn, [], `${name} is not refused`);
  }
});

test('rows whose cost varies in the printed rules post a card and spend nothing (no cost is invented)', async () => {
  for (const name of NOTE) {
    const row = rec(name);
    const { sheet, log } = makeSheet(); notes.warn.length = 0;
    const r = await withChat(log, () => sheet._runCanonicalCombatAction(row.key, row, {}));
    assert.equal(r.status, 'manual', name);
    assert.deepEqual(log.economy, [], `${name} spends no action`);
    assert.equal(log.chat.length, 1, name);
    assert.deepEqual(notes.warn, [], name);
  }
});

test('Coup de Grace stays an explicit refusal until its amendment (not silently made manual)', async () => {
  const row = rec('Coup de Grace');
  const { sheet, log } = makeSheet(); notes.warn.length = 0;
  const r = await sheet._runCanonicalCombatAction(row.key, row, {});
  assert.equal(r.status, 'refused'); assert.deepEqual(log.economy, []);
});

test('Second Wind row forwards to ActorEngine.applySecondWind and reports its outcome', async () => {
  const row = rec('Second Wind');
  const real = ActorEngine.applySecondWind;
  try {
    const calls = [];
    ActorEngine.applySecondWind = async (actor) => { calls.push(actor.id); return { success: true, healed: 7 }; };
    const { sheet, log } = makeSheet(); notes.info.length = 0;
    const r = await sheet._runCanonicalCombatAction(row.key, row, {});
    assert.equal(r.status, 'resolved'); assert.deepEqual(calls, ['a1']);
    assert.deepEqual(log.economy, [], 'the sheet spends nothing itself: ActorEngine owns the action-cost spend');
    assert.ok(notes.info.some((m) => /7 HP/.test(m)));
    ActorEngine.applySecondWind = async () => ({ success: false, reason: 'No Second Wind uses remaining' });
    notes.warn.length = 0;
    const r2 = await sheet._runCanonicalCombatAction(row.key, row, {});
    assert.equal(r2.status, 'refused'); assert.deepEqual(notes.warn, ['No Second Wind uses remaining']);
  } finally { ActorEngine.applySecondWind = real; }
});

test('feat/talent action cards with no declared mechanism register as manual; declared mechanisms and passives are untouched', async () => {
  const { AbilityCombatActionResolver } = await import('/systems/foundryvtt-swse/scripts/engine/combat/ability-combat-action-resolver.js');
  const { isUndeclaredAbilityCard } = await import('/systems/foundryvtt-swse/scripts/sheets/v2/character-sheet/combat-action-dispatch.js');
  const actor = { items: [
    { id: 'f1', type: 'feat', name: 'Rapid Shot', system: {} },
    { id: 'f2', type: 'feat', name: 'Cleave', system: {} },
    { id: 't1', type: 'talent', name: 'Battle Meditation', system: {} },
    { id: 'f3', type: 'feat', name: 'Toughness', system: {} }
  ] };
  const rows = AbilityCombatActionResolver.getActions(actor).map((r) => ({ ...r, origin: 'ability' }));
  const byName = (n) => rows.find((r) => r.name === n);
  for (const n of ['Rapid Shot', 'Cleave']) assert.equal(isUndeclaredAbilityCard(byName(n)), true, n);
  assert.equal(isUndeclaredAbilityCard(byName('Battle Meditation')), false, 'a declared handler keeps its route');
  const tough = byName('Toughness'); if (tough) assert.equal(isUndeclaredAbilityCard(tough), false, 'passive needs no activation');
  assert.equal(isUndeclaredAbilityCard({ origin: 'catalog' }), false);
});
