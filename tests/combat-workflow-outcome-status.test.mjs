import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// P5C-RATCHET-AMEND-29: the combat workflow outcome-status contract (resolved | adjudicated | manual | refused | cancelled).
// Executes the PRODUCTION registry, result module, sheet runner, manual card builder, presenter and Token HUD browser.
// OFFLINE VERIFIED (Node shim); LIVE VALIDATION PENDING. Not a Foundry acceptance test.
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
globalThis.ui = { notifications: { warn: (m) => notes.warn.push(String(m)), info: (m) => notes.info.push(String(m)), error: (m) => notes.error.push(String(m)) } };
const clearNotes = () => { notes.warn.length = notes.info.length = notes.error.length = 0; };

const { CombatWorkflowRegistry } = await import('/systems/foundryvtt-swse/scripts/engine/combat/workflow/combat-workflow-registry.js');
const { CombatWorkflowResult, COMBAT_OUTCOME_STATUS } = await import('/systems/foundryvtt-swse/scripts/engine/combat/workflow/combat-workflow-result.js');
const { presentCombatOutcome, describeCombatOutcome } = await import('/systems/foundryvtt-swse/scripts/ui/combat/combat-outcome-presenter.js');
const { SWSEV2CharacterLikeSheet } = await import('/systems/foundryvtt-swse/scripts/sheets/v2/character-like-sheet.js');
const { CombatActionsMapper } = await import('/systems/foundryvtt-swse/scripts/combat/utils/combat-actions-mapper.js');
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');

const catalog = fs.readFileSync('packs/combat-actions.db', 'utf8').split('\n').filter(Boolean).map((l) => CombatActionsMapper._normalizeAction(JSON.parse(l)));
const rec = (name) => { const r = catalog.find((a) => a.name === name); assert.ok(r, name); return r; };

const exec = (handlers, actionData = { id: 'x', resolutionMode: 'legacy' }) => new CombatWorkflowRegistry().execute({ actor: null, actionId: actionData.id ?? 'x', actionData, handlers });

test('registry: a null or undefined handler result is refused, never a success envelope', async () => {
  for (const ret of [null, undefined, false]) {
    const r = await exec({ legacy: async () => ret });
    assert.equal(r.status, 'refused'); assert.equal(r.success, false); assert.equal(r.effectApplied, false); assert.equal(r.payload, null);
  }
});

test('registry: a handler that refused or did nothing does not report success even when it returns an object', async () => {
  const failed = await exec({ legacy: async () => ({ success: false, message: 'Reload failed.' }) });
  assert.equal(failed.status, 'refused'); assert.equal(failed.success, false); assert.match(failed.reason, /Reload failed/);
  const notOk = await exec({ legacy: async () => ({ ok: false, reason: 'no-weapon' }) });
  assert.equal(notOk.status, 'refused'); assert.equal(notOk.reason, 'no-weapon');
  const skipped = await exec({ legacy: async () => ({ skipped: true, reason: 'already-full' }) });
  assert.equal(skipped.status, 'refused'); assert.equal(skipped.success, false); assert.equal(skipped.reason, 'already-full');
});

test('registry: cancelled is distinguishable from refused and from resolved', async () => {
  const viaFlag = await exec({ legacy: async () => ({ cancelled: true, userCancelled: true, reason: 'dialog-closed' }) });
  const viaFactory = await exec({ legacy: async () => CombatWorkflowResult.cancelled('user-cancelled') });
  const refused = await exec({ legacy: async () => null });
  for (const c of [viaFlag, viaFactory]) { assert.equal(c.status, 'cancelled'); assert.equal(c.cancelled, true); assert.equal(c.success, false); }
  assert.equal(refused.status, 'refused'); assert.equal(refused.cancelled, false);
  assert.equal(new Set([viaFlag.status, refused.status]).size, 2);
});

test('registry: a bare { cancelled: true } (pre-roll hook veto, e.g. needs reload) or one with a cause is refused, never a user cancel', async () => {
  const veto = await exec({ legacy: async () => ({ cancelled: true }) });
  assert.equal(veto.status, 'refused'); assert.equal(veto.cancelled, false); assert.equal(veto.success, false); assert.equal(veto.reason, 'blocked-by-pre-roll-hook');
  const caused = await exec({ legacy: async () => ({ cancelled: true, reason: 'stance-not-activated' }) });
  assert.equal(caused.status, 'refused'); assert.equal(caused.reason, 'stance-not-activated');
  const user = await exec({ legacy: async () => ({ cancelled: true, reason: 'user-cancelled' }) });
  assert.equal(user.status, 'cancelled');
});

test('registry: existing resolved behavior is unchanged (payload, success, applied effect)', async () => {
  const payload = { total: 17 };
  const r = await exec({ legacy: async () => payload });
  assert.equal(r.status, 'resolved'); assert.equal(r.success, true); assert.equal(r.cancelled, false); assert.equal(r.effectApplied, true); assert.equal(r.payload, payload);
  assert.equal(CombatWorkflowResult.ok(payload).status, 'resolved', 'ok() is the resolved status');
});

test('registry: manual and reference modes are manual, with no applied-effect claim', async () => {
  for (const actionData of [{ id: 'm', manualResolution: true, resolutionMode: 'guided' }, { id: 'r', resolutionMode: 'reference' }]) {
    const r = await exec({ manual: async () => ({ announced: true }), reference: async () => ({ announced: true }) }, actionData);
    assert.equal(r.status, 'manual'); assert.equal(r.success, true); assert.equal(r.effectApplied, false);
  }
  const noCard = await exec({ manual: async () => null }, { id: 'm', manualResolution: true });
  assert.equal(noCard.status, 'refused', 'a manual handler that posted nothing is not a manual success');
});

test('registry: a handler-declared adjudicated/manual outcome is preserved; thrown errors and missing handlers are refused', async () => {
  const adj = await exec({ legacy: async () => CombatWorkflowResult.adjudicated({ roll: 12 }, { gmDecides: ['whether the ally can be aided'] }) });
  assert.equal(adj.status, 'adjudicated'); assert.equal(adj.effectApplied, false); assert.deepEqual(adj.gmDecides, ['whether the ally can be aided']);
  const origErr = console.error; console.error = () => {};
  try {
    clearNotes();
    const threw = await exec({ legacy: async () => { throw new Error('boom'); } });
    assert.equal(threw.status, 'refused'); assert.equal(threw.success, false); assert.equal(threw.failed, true);
  } finally { console.error = origErr; }
  const none = await new CombatWorkflowRegistry().execute({ actionId: 'x', actionData: { id: 'x', resolutionMode: 'nothing' }, handlers: {} });
  assert.equal(none.status, 'refused'); assert.equal(none.success, false);
  const notExec = await exec({ legacy: async () => ({}) }, { id: 'n', executable: false });
  assert.equal(notExec.status, 'refused'); assert.equal(notExec.reason, 'combat-action-not-executable');
});

test('contract: exactly the five statuses exist and only resolved claims an applied effect', () => {
  assert.deepEqual(Object.values(COMBAT_OUTCOME_STATUS).sort(), ['adjudicated', 'cancelled', 'manual', 'refused', 'resolved']);
  const all = [CombatWorkflowResult.resolved({}), CombatWorkflowResult.adjudicated({}), CombatWorkflowResult.manual({}), CombatWorkflowResult.refused('r'), CombatWorkflowResult.cancelled('c'), CombatWorkflowResult.failed('f')];
  assert.deepEqual(all.filter((o) => o.effectApplied).map((o) => o.status), ['resolved']);
  assert.deepEqual(all.filter((o) => o.success).map((o) => o.status), ['resolved', 'adjudicated', 'manual']);
});

function makeSheet(extraRows = []) {
  const sheet = Object.create(SWSEV2CharacterLikeSheet.prototype);
  const actor = { id: 'a1', name: 'T', isOwner: true, flags: {}, system: { skills: {} }, effects: [], items: Object.assign([], { get: () => null }) };
  Object.defineProperty(sheet, 'actor', { value: actor });
  const rows = [...catalog, ...extraRows];
  const log = { economy: [], skill: [], chat: [] };
  sheet._combatActionLookup = {};
  sheet._liveCombatActionSources = async () => ({ catalogRow: (k) => rows.find((r) => r.key === k) ?? null, abilityRow: () => null, combinedRow: () => null });
  sheet._applyActionEconomy = async (type) => { log.economy.push(type); return true; };
  sheet._executeSkillActionCombatWorkflow = async (ctx) => { log.skill.push(ctx.action.id); return { ok: true }; };
  return { sheet, log };
}
const withChat = (log, fn) => async () => {
  const real = SWSEChat.postHTML;
  SWSEChat.postHTML = async (m) => { log.chat.push(String(m?.content ?? '')); return { id: 'm' }; };
  try { return await fn(); } finally { SWSEChat.postHTML = real; }
};

test('sheet runner: an action with no automated handler returns refused (not a success envelope), spends nothing, and tells the user', async () => {
  for (const name of ['Coup de Grace']) { // Run / Fall prone / Drop an item now declare manual resolution (combat-tab-manual-and-second-wind-actions.test.mjs)
    const { sheet, log } = makeSheet(); clearNotes();
    const r = await sheet._runCanonicalCombatAction(rec(name).key, rec(name), {});
    assert.equal(r.status, 'refused', name); assert.equal(r.success, false, name); assert.equal(r.payload, null);
    assert.deepEqual(log.economy, []);
    assert.equal(notes.warn.length, 1, `${name}: told exactly once; got ${JSON.stringify(notes.warn)}`);
  }
});

test('sheet runner: a resolved action keeps its payload and is not announced as a refusal', async () => {
  const { sheet, log } = makeSheet(); clearNotes();
  const row = rec('Feint');
  const r = await sheet._runCanonicalCombatAction(row.key, row, {});
  assert.deepEqual(log.skill, [row.key]);
  assert.equal(r.status, 'resolved'); assert.equal(r.success, true); assert.deepEqual(r.payload, { ok: true });
  assert.deepEqual(notes.warn, []);
});

test('sheet runner: a cancelled workflow is cancelled (no refusal warning), distinct from a refusal', async () => {
  const { sheet } = makeSheet(); clearNotes();
  sheet._executeSkillActionCombatWorkflow = async () => CombatWorkflowResult.cancelled('user-cancelled');
  const row = rec('Feint');
  const r = await sheet._runCanonicalCombatAction(row.key, row, {});
  assert.equal(r.status, 'cancelled'); assert.equal(r.cancelled, true); assert.equal(r.success, false);
  assert.deepEqual(notes.warn, []); assert.equal(notes.info.length, 1);
});

test('sheet runner: a locked action is refused with a status, not null', async () => {
  const { sheet } = makeSheet(); clearNotes();
  const r = await sheet._runCanonicalCombatAction('not-a-real-action', { name: 'Ghost' }, {});
  assert.equal(r?.status, 'refused'); assert.equal(r.success, false); assert.equal(notes.warn.length, 1);
});

test('manual card: reaches the user as manual, claims no applied effect, and never says damage/healing/item changes were applied', async () => {
  const { sheet, log } = makeSheet();
  await withChat(log, async () => {
    clearNotes();
    const out = await sheet._announceManualCombatAction('x', { name: 'Sample', description: 'Heal 2d6 hit points.' }, { actionType: 'standard' });
    assert.equal(out.status, 'manual'); assert.equal(out.effectApplied, false);
    const card = log.chat.join('\n');
    assert.match(card, /Manual resolution/i); assert.match(card, /no effect, damage, healing or item change was applied automatically/i);
    assert.doesNotMatch(card, /was applied\b(?! automatically)/i);
    const viaRegistry = await sheet._runCanonicalCombatAction('manual-row', { name: 'Sample' }, {});
    assert.equal(viaRegistry.status, 'refused', 'unlisted key is gated, not run');
  })();
});

test('manual workflow through the sheet runner: status manual, one note shown, no refusal', async () => {
  const row = { key: 'x-manual', id: 'x-manual', name: 'X Manual', resolutionMode: 'manual', manualResolution: true, executable: true, actionType: 'swift', spendAction: false, description: 'GM resolves.', origin: 'catalog' };
  const { sheet, log } = makeSheet([row]);
  await withChat(log, async () => {
    clearNotes();
    const r = await sheet._runCanonicalCombatAction(row.key, row, {});
    assert.equal(r.status, 'manual'); assert.equal(r.effectApplied, false);
    assert.match(log.chat.join('\n'), /no effect, damage, healing or item change was applied automatically/i);
    assert.equal(notes.warn.length, 0);
    assert.ok(notes.info.some((m) => /resolve at the table/i.test(m) && /no effect/i.test(m)));
  })();
});

test('adjudicated card lists the GM decisions and does not claim the effect was applied', async () => {
  const { sheet, log } = makeSheet();
  await withChat(log, async () => {
    const out = await sheet._announceManualCombatAction('aid', { name: 'Aid another' }, { actionType: 'standard', gmDecides: ['whether this ally can be aided'] });
    assert.equal(out.status, 'adjudicated'); assert.equal(out.effectApplied, false);
    const card = log.chat.join('\n');
    assert.match(card, /GM decides/); assert.match(card, /whether this ally can be aided/);
    assert.doesNotMatch(card, /bonus[^.]{0,30}applied/i);
  })();
});

test('presenter: every status renders honestly and only once', () => {
  const make = (o) => ({ ...o });
  const cases = [
    [CombatWorkflowResult.resolved({}), null],
    [CombatWorkflowResult.manual({}), 'info'],
    [CombatWorkflowResult.adjudicated({}, { gmDecides: ['x'] }), 'info'],
    [CombatWorkflowResult.refused('no-effect'), 'warn'],
    [CombatWorkflowResult.cancelled('user-cancelled'), 'info']
  ];
  for (const [outcome, level] of cases) {
    assert.equal(describeCombatOutcome(outcome, { name: 'A' }).level, level, outcome.status);
    clearNotes();
    presentCombatOutcome(make(outcome), { name: 'A' });
    assert.equal(notes.warn.length + notes.info.length, level ? 1 : 0, outcome.status);
  }
  const once = CombatWorkflowResult.refused('no-effect'); clearNotes();
  presentCombatOutcome(once, { name: 'A' }); presentCombatOutcome(once, { name: 'A' });
  assert.equal(notes.warn.length, 1, 'idempotent');
  const told = CombatWorkflowResult.refused('x', { notified: true }); clearNotes();
  presentCombatOutcome(told, { name: 'A' });
  assert.equal(notes.warn.length, 0, 'a refusal already announced is not repeated');
  assert.doesNotMatch(describeCombatOutcome(CombatWorkflowResult.manual({}), { name: 'A' }).message, /was (applied|healed|damaged)\b(?! automatically)/i);
});

test('Token HUD browser: preserves and displays the outcome from the sheet runner', async () => {
  const { SWSECombatActionBrowser } = await import('/systems/foundryvtt-swse/scripts/apps/combat-action-browser.js');
  const row = rec('Feint');
  const origGet = CombatActionsMapper.getAllCombatActions;
  CombatActionsMapper.getAllCombatActions = () => [row];
  const actor = { name: 'T', sheet: { _runCanonicalCombatAction: async () => CombatWorkflowResult.manual({ card: 1 }) } };
  globalThis.canvas = { tokens: { controlled: [{ actor }] } };
  try {
    clearNotes();
    const manual = await SWSECombatActionBrowser.prototype._executeAction.call({}, row.key, 'character');
    assert.equal(manual.status, 'manual'); assert.ok(notes.info.some((m) => /no effect/i.test(m)));
    clearNotes();
    actor.sheet._runCanonicalCombatAction = async () => CombatWorkflowResult.refused('no-effect');
    const refused = await SWSECombatActionBrowser.prototype._executeAction.call({}, row.key, 'character');
    assert.equal(refused.status, 'refused'); assert.equal(refused.success, false); assert.equal(notes.warn.length, 1);
    clearNotes();
    actor.sheet._runCanonicalCombatAction = async () => null;
    const legacyNull = await SWSECombatActionBrowser.prototype._executeAction.call({}, row.key, 'character');
    assert.equal(legacyNull.status, 'refused', 'a bare null from a runner is shown as refused, not success'); assert.equal(notes.warn.length, 1);
    clearNotes();
    actor.sheet = {};
    const none = await SWSECombatActionBrowser.prototype._executeAction.call({}, row.key, 'character');
    assert.equal(none.status, 'refused'); assert.equal(notes.warn.length, 1, 'the no-runner message is shown once');
  } finally { CombatActionsMapper.getAllCombatActions = origGet; }
});

test('sheet click consumers go through the runner (which presents the status); no consumer discards a status or treats null as success', () => {
  for (const f of ['scripts/sheets/v2/character-sheet/combat-ui.js', 'scripts/sheets/v2/character-like-sheet.js']) {
    const src = fs.readFileSync(f, 'utf8');
    assert.ok(/_runCanonicalCombatAction\(/.test(src), f);
  }
  const sheetSrc = fs.readFileSync('scripts/sheets/v2/character-like-sheet.js', 'utf8');
  assert.ok(/return presentCombatOutcome\(result, actionData\)/.test(sheetSrc), 'the runner returns and presents the outcome envelope');
  assert.ok(!/result\?\.payload \?\? result/.test(sheetSrc), 'the payload-or-envelope fallback that hid refusals is gone');
});
