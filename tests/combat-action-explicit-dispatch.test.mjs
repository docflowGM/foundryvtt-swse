import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// WP-25 (FC-005 / FC-033 / FC-136): the Combat tab runner routes by EXPLICIT action identity. Executes the production sheet runner
// (SWSEV2CharacterLikeSheet._runCanonicalCombatAction), the real workflow registry, the real eligibility gate and the real catalog records.
// Offline Node harness only; NOT a Foundry acceptance test.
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
const { CombatEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/CombatEngine.js');
const { CombatActionsMapper } = await import('/systems/foundryvtt-swse/scripts/combat/utils/combat-actions-mapper.js');
const D = await import('/systems/foundryvtt-swse/scripts/sheets/v2/character-sheet/combat-action-dispatch.js');
const { SWSERoll } = await import('/systems/foundryvtt-swse/scripts/combat/rolls/enhanced-rolls.js');
const { SWSEActiveEffectsManager } = await import('/systems/foundryvtt-swse/scripts/combat/active-effects-manager.js');

const catalog = fs.readFileSync('packs/combat-actions.db', 'utf8').split('\n').filter(Boolean).map((l) => CombatActionsMapper._normalizeAction(JSON.parse(l)));
const rec = (name) => { const r = catalog.find((a) => a.name === name); assert.ok(r, `catalog record ${name}`); return r; };

const speciesItem = { id: 'rage1', type: 'combat-action', name: 'Rage', flags: { 'foundryvtt-swse': { isSpeciesAbility: true } }, system: { executionModel: 'species-activated-ability', actionType: 'swift', description: 'Rage' } };
const makeActor = () => ({ id: 'a1', name: 'T', isOwner: true, flags: {}, system: { skills: {} }, effects: [], items: Object.assign([speciesItem], { get: (id) => (id === 'rage1' ? speciesItem : null) }) });

function makeSheet(extraRows = []) {
  const sheet = Object.create(SWSEV2CharacterLikeSheet.prototype);
  const actor = makeActor();
  Object.defineProperty(sheet, 'actor', { value: actor });
  const rows = [...catalog, ...extraRows];
  const log = { economy: [], skillWorkflow: [], engine: [], attack: [] };
  sheet._combatActionLookup = {};
  sheet._liveCombatActionSources = async () => ({ catalogRow: (k) => rows.find((r) => r.key === k) ?? null, abilityRow: () => null, combinedRow: () => null });
  sheet._applyActionEconomy = async (type, meta) => { log.economy.push([type, meta.actionId]); return true; };
  sheet._executeSkillActionCombatWorkflow = async (ctx) => { log.skillWorkflow.push(ctx.action.id); return { ok: true }; };
  return { sheet, actor, log, rows };
}

const patch = (log) => {
  const real = { exec: CombatEngine.executeAction, atk: SWSERoll.rollAttack, state: SWSEActiveEffectsManager.applyCombatActionEffect };
  CombatEngine.executeAction = async (payload) => { log.engine.push(payload.actionId); return { success: true }; };
  SWSERoll.rollAttack = async (a, w) => { log.attack.push(w?.name ?? 'weapon'); return { total: 1 }; };
  return () => { CombatEngine.executeAction = real.exec; SWSERoll.rollAttack = real.atk; };
};

// the species row exactly as the Combat tab builds it (character-like-sheet.js: actor-item rows)
const speciesRow = { key: 'item:rage1:use', itemId: 'rage1', name: 'Rage', actionType: 'swift', cost: 1, executable: true, origin: 'actor-item', useLabel: 'Use', sourceName: 'Species' };

test('FC-136: a species ability row reaches the engine by its item key, never a weapon attack', async () => {
  const { sheet, log } = makeSheet([speciesRow]);
  const restore = patch(log);
  notes.warn.length = 0;
  try {
    await sheet._runCanonicalCombatAction('item:rage1:use', speciesRow, {});
  } finally { restore(); }
  assert.deepEqual(log.engine, ['item:rage1:use'], 'the engine received the explicit item action key');
  assert.deepEqual(log.attack, [], 'no weapon attack was rolled');
  assert.deepEqual(log.economy.map((e) => e[0]), ['swift'], 'its own swift action was spent exactly once');
});

test('FC-033: records with no declared handler fail explicitly, spend nothing, and substitute no attack or skill roll', async () => {
  const unsupported = ['Fall prone', 'Run', 'Draw or Holster Weapon', 'Coup de Grace', 'Maiming Foes', 'Drop an item', 'Switch Weapon Mode', 'Manipulate an item', 'Ready an action (prepare)', 'Stand up from prone'];
  for (const name of unsupported) {
    const row = rec(name);
    const { sheet, log } = makeSheet();
    const restore = patch(log);
    notes.warn.length = 0;
    let result;
    try { result = await sheet._runCanonicalCombatAction(row.key, row, {}); } finally { restore(); }
    assert.equal(result?.payload ?? null, null, `${name} returns no payload`);
    assert.ok(notes.warn.some((m) => /no automated handler/i.test(m) && /no action was spent/i.test(m)), `${name} explains the refusal; got ${JSON.stringify(notes.warn)}`);
    assert.deepEqual(log.economy, [], `${name} spent no action economy`);
    assert.deepEqual(log.engine, [], `${name} reached no engine action`);
    assert.deepEqual(log.attack, [], `${name} rolled no attack`);
    assert.deepEqual(log.skillWorkflow, [], `${name} rolled no skill`);
  }
});

test('explicitly declared skill actions still reach the skill workflow handler (Feint, Tumble, First Aid)', async () => {
  for (const name of ['Feint', 'Tumble', 'First Aid / Revivify / Treat Injury']) {
    const row = rec(name);
    const { sheet, log } = makeSheet();
    const restore = patch(log);
    try { await sheet._runCanonicalCombatAction(row.key, row, {}); } finally { restore(); }
    assert.deepEqual(log.skillWorkflow, [row.key], `${name} dispatched as its own skill action`);
  }
});

test('classifier over the whole shipped catalog: only declared identities route; names and skill lists never select a route', () => {
  const actor = makeActor();
  const routes = Object.fromEntries(catalog.map((r) => [r.name, D.classifyCombatActionDispatch(actor, r.key, r).route]));
  for (const n of ['Attack (single)', 'Charge', 'Disarm', 'Burst Fire', 'Area Attack (burst/splash/cone)', 'Autofire']) assert.equal(routes[n], 'attack', n);
  for (const n of ['Feint', 'Tumble', 'First Aid / Revivify / Treat Injury']) assert.equal(routes[n], 'skill', n);
  for (const n of ['Fall prone', 'Run', 'Coup de Grace', 'Maiming Foes', 'Draw or Holster Weapon', 'Drop an item']) assert.equal(routes[n], 'unsupported', n);
  assert.equal(D.classifyCombatActionDispatch(actor, 'item:rage1:use', speciesRow).route, 'actor-item');
});

test('an item id that is not a weapon is not a weapon id; a weapon item id is', () => {
  const weapon = { id: 'w1', type: 'weapon' };
  const actor = { items: Object.assign([speciesItem, weapon], { get: (id) => [speciesItem, weapon].find((i) => i.id === id) ?? null }) };
  assert.equal(D.resolveExplicitWeaponId(actor, { itemId: 'rage1' }), null);
  assert.equal(D.resolveExplicitWeaponId(actor, { itemId: 'w1' }), 'w1');
});

test('FC-005: the Token HUD browser routes to the sheet runner by action key and fails explicitly without one', async () => {
  const src = fs.readFileSync('scripts/apps/combat-action-browser.js', 'utf8');
  assert.ok(!/SWSECombat\.runCombatAction/.test(src.replace(/\/\/.*$/gm, '')), 'no call to the undefined SWSECombat.runCombatAction');
  const { SWSECombatActionBrowser } = await import('/systems/foundryvtt-swse/scripts/apps/combat-action-browser.js');
  const calls = [];
  const row = rec('Feint');
  const actor = { name: 'T', sheet: { _runCanonicalCombatAction: async (k, a, o) => { calls.push([k, a.name, o.source]); return { ok: true }; } } };
  const origGet = CombatActionsMapper.getAllCombatActions;
  CombatActionsMapper.getAllCombatActions = () => [row];
  globalThis.canvas = { tokens: { controlled: [{ actor }] } };
  try {
    await SWSECombatActionBrowser.prototype._executeAction.call({}, row.key, 'character');
    assert.deepEqual(calls, [[row.key, 'Feint', 'combat-action-browser']]);
    notes.warn.length = 0;
    actor.sheet = {};
    await SWSECombatActionBrowser.prototype._executeAction.call({}, row.key, 'vehicle');
    assert.ok(notes.warn.some((m) => /no combat action runner/.test(m) && /no action was spent/.test(m)));
  } finally { CombatActionsMapper.getAllCombatActions = origGet; }
});
