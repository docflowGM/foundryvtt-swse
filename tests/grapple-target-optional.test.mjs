// Grapple rolls without a target (owner direction 2026-12-22). Runs the production combat-tab grapple workflow, the real attack and grapple
// authorities and the real action catalogue; only dice, dialogs, chat rendering and Foundry globals are stubbed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SWSEGrappling, GrappleStateEngine, makeGrappler } from './helpers/grapple-maneuver-harness.mjs';

foundry.applications.handlebars ??= { renderTemplate: async () => '' };
foundry.utils ??= {};
foundry.utils.randomID ??= () => 'stub-id';
foundry.utils.mergeObject ??= Object.assign;
globalThis.CONST ??= {};
CONST.CHAT_MESSAGE_STYLES ??= { OTHER: 0 };

const load = (p) => import(`/systems/foundryvtt-swse/${p}`);
const { executeGrappleCombatWorkflow, grappleActionKind } = await load('scripts/sheets/v2/character-sheet/grapple-workflow.js');
const { registerGrappleRuntimePatches } = await load('scripts/engine/feats/grapple-runtime-patches.js');
const { RollEngine } = await load('scripts/engine/roll-engine.js');
const { SWSEChat } = await load('scripts/chat/swse-chat.js');
const { SWSEDialogV2 } = await load('scripts/apps/dialogs/swse-dialog-v2.js');
registerGrappleRuntimePatches();   // as at runtime

const catalogue = JSON.parse(fs.readFileSync(new URL('../data/combat-actions.json', import.meta.url), 'utf8'));
const rows = Array.isArray(catalogue) ? catalogue : Object.values(catalogue).flat();
const action = (name) => { const a = rows.find((r) => r?.name === name); assert.ok(a, name); return { id: grappleActionKind('', a) === 'grab' ? 'grapple' : `grapple-${a.ruleData.grappleMode}`, ...a }; };
const GRAB = 'Grapple / Grab', CHECK = 'Grapple Check / Maintain Grapple', PIN = 'Pin Grappled Opponent', TRIP = 'Trip Grappled Opponent', THROW = 'Throw Grappled Opponent', CRUSH = 'Crush Pinned Opponent', ESCAPE = 'Escape Grapple', RELEASE = 'Release Grapple';

/** Run one combat-tab grapple action and record everything it did. */
async function run(name, { actor = makeGrappler('Yarek'), targets = [], d20 = 12, permitted = true, choice, failRoll = false, escape = 'grapple' } = {}) {
  const log = { rolls: [], cards: [], warnings: [], states: [], spent: [], refunds: 0, prompts: 0 };
  const saved = [];
  const stub = (obj, key, fn) => { const had = Object.hasOwn(obj, key), old = obj[key]; saved.push(() => { if (had) obj[key] = old; else delete obj[key]; }); obj[key] = fn; };
  stub(RollEngine, 'safeRoll', async (formula) => {
    log.rolls.push(formula);
    if (failRoll) return null;
    const mod = [...String(formula).replace(/\s/g, '').matchAll(/([+-]+)(\d+)(?!d)/g)].reduce((s, [, sign, n]) => s + ((sign.split('-').length - 1) % 2 ? -n : +n), 0);
    return { formula, total: d20 + mod, dice: [{ faces: 20, results: [{ result: d20 }] }], toJSON: () => ({ formula }) };
  });
  stub(SWSEChat, 'postRoll', async () => { log.cards.push('ATTACK CARD'); return { id: 'm' }; });
  stub(SWSEChat, 'postHTML', async ({ content }) => { log.cards.push(content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()); return { id: 'm' }; });
  stub(SWSEDialogV2, 'prompt', async () => { log.prompts++; return choice; });
  stub(SWSEGrappling, '_resolveEscapeMode', async () => escape);
  for (const m of ['setState', 'advancePair', 'clearPair', 'clearState']) stub(GrappleStateEngine, m, async () => { log.states.push(m); });
  const live = new Set();
  for (const t of targets) { const token = { actor: t, setTarget: (on) => { if (!on) live.delete(token); } }; live.add(token); }
  live.first = () => [...live][0];
  stub(globalThis, 'game', { ...(globalThis.game ?? {}), combat: null, user: { id: 'u', targets: live }, actors: { get: () => null }, settings: { get: () => undefined } });
  stub(globalThis.ui, 'notifications', { warn: (m) => log.warnings.push(m), info() {}, error: (m) => log.warnings.push(m) });
  const spend = (type) => { log.spent.push(type); return { permitted, committed: permitted, rollback: async () => { log.refunds++; return true; } }; };
  const sheet = {
    actor,
    _deriveCombatActionEconomyType: (a) => a.actionCost,
    _applyActionEconomy: async (type) => spend(type).permitted,
    _spendActionEconomy: async (type) => spend(type),
    requestSurfaceRender: async () => {}
  };
  try { log.result = await executeGrappleCombatWorkflow(sheet, { action: action(name) }, {}, { prompt: (config) => SWSEDialogV2.prompt(config) }); } finally { saved.reverse().forEach((f) => f()); }
  log.targetsLeft = live.size;
  return log;
}
const withTalent = (name, talent) => { const a = makeGrappler(name); a.items.push({ type: 'talent', name: talent, system: {} }); return a; };
const noOutcome = (r) => {
  assert.deepEqual(r.states, [], 'no grapple state is touched');
  assert.doesNotMatch(r.cards.join(' '), /\b(hit|miss|wins?|won|grabs|grappled)\b/i);
  assert.match(r.cards[0], /Target: None Outcome: Awaiting GM adjudication/);
  assert.equal(r.cards.length, 1);
};

test('Grab with no target: one unarmed attack roll with the -5 Grab penalty, one card, no outcome', async () => {
  const r = await run(GRAB);
  assert.equal(r.rolls.length, 1);
  noOutcome(r);
  assert.match(r.cards[0], /Action: Grab Attack d20: 12 Modifier: [+-]\d+ Total: -?\d+/);
  assert.deepEqual(r.spent, ['standard']);
  assert.equal(r.refunds, 0);
  assert.deepEqual(r.warnings, []);
});

test('Grab penalty follows the talents: Entangler -2, Grabber none', async () => {
  const base = (await run(GRAB)).result.modifier;
  assert.equal((await run(GRAB, { actor: withTalent('Yarek', 'Entangler') })).result.modifier, base + 3);
  assert.equal((await run(GRAB, { actor: withTalent('Yarek', 'Grabber') })).result.modifier, base + 5);
});

test('a natural 20 or natural 1 still declares no hit or miss without a target', async () => {
  for (const d20 of [20, 1]) noOutcome(await run(GRAB, { d20 }));
});

test('Grapple Check with no target rolls 1d20 + the canonical modifier once', async () => {
  const actor = makeGrappler('Yarek');
  const bonus = await SWSEGrappling._rollGrappleBonus(actor, { mode: 'attackGrapple' });
  const r = await run(CHECK, { actor });
  assert.deepEqual(r.rolls, [`1d20 + ${bonus}`]);
  assert.equal(r.result.modifier, bonus);
  noOutcome(r);
});

test('contextual modifiers apply by mode and same-type bonuses do not stack', async () => {
  const rule = (bonus, modes) => ({ type: 'talent', name: `T${bonus}`, id: `t${bonus}`, system: { abilityMeta: { grappleRules: [{ type: 'GRAPPLE_BONUS', bonus, bonusType: 'competence', modes }] } } });
  const plain = (await run(CHECK)).result.modifier;
  const actor = makeGrappler('Yarek'); actor.items.push(rule(2, ['attackGrapple']), rule(4, ['attackGrapple']), rule(9, ['resistGrapple']));
  assert.equal((await run(CHECK, { actor })).result.modifier, plain + 4);
});

test('Pin, Trip and Throw: feat still required; with it, a check only', async () => {
  for (const [name, feat] of [[PIN, 'Pin'], [TRIP, 'Trip'], [THROW, 'Throw']]) {
    const locked = await run(name);
    assert.deepEqual([locked.rolls.length, locked.spent.length, locked.result], [0, 0, null], feat);
    assert.match(locked.warnings[0], new RegExp(`lacks the ${feat} feat`));
    const r = await run(name, { actor: makeGrappler('Yarek', [feat]) });
    assert.equal(r.rolls.length, 1, feat);
    noOutcome(r);
  }
});

test('Crush and Release have no roll of their own: they ask for the target and spend nothing', async () => {
  for (const name of [CRUSH, RELEASE]) {
    const r = await run(name, { actor: makeGrappler('Yarek', ['Crush']) });
    assert.deepEqual([r.rolls.length, r.spent.length, r.states.length, r.cards.length], [0, 0, 0, 0], name);
    assert.match(r.warnings[0], /target/i);
  }
});

test('Escape with no target rolls the escape check; cancelling the method spends nothing', async () => {
  const r = await run(ESCAPE);
  assert.equal(r.rolls.length, 1);
  noOutcome(r);
  const cancelled = await run(ESCAPE, { escape: null });
  assert.deepEqual([cancelled.rolls.length, cancelled.spent.length], [0, 0]);
});

test('action economy: a refused action does not roll; a roll that fails gives the action back', async () => {
  const refused = await run(CHECK, { permitted: false });
  assert.deepEqual([refused.rolls.length, refused.cards.length, refused.spent.length], [0, 0, 1]);
  const failed = await run(CHECK, { failRoll: true });
  assert.deepEqual([failed.spent.length, failed.refunds, failed.cards.length, failed.result], [1, 1, 0, null]);
});

test('one target: the automated workflow still resolves and applies state', async () => {
  const target = makeGrappler('Target');
  const grab = await run(GRAB, { targets: [target], d20: 20 });
  assert.equal(grab.result.hit, true);
  assert.deepEqual(grab.states, ['advancePair']);
  const check = await run(CHECK, { targets: [target] });
  assert.equal(check.rolls.length, 2, 'both sides roll');
  assert.equal(check.result.attackerWins, true, 'an equal result still goes to the attacker');
  assert.deepEqual(check.spent, ['standard']);
  assert.equal(check.prompts, 0);
});

test('one target: Grab uses the talent penalty, not a fixed -5', async () => {
  const total = async (actor) => (await run(GRAB, { actor, targets: [makeGrappler('Target')] })).result.total;
  assert.equal(await total(withTalent('Yarek', 'Grabber')), await total(makeGrappler('Yarek')) + 5);
});

test('several targets: choose one, roll manually, or cancel', async () => {
  const targets = [makeGrappler('A'), makeGrappler('B')];
  const picked = await run(CHECK, { targets, choice: '1' });
  assert.equal(picked.result.defender, targets[1]);
  const manual = await run(GRAB, { targets, choice: 'manual' });
  noOutcome(manual);
  assert.equal(manual.targetsLeft, 0, 'no targeted creature can influence the roll');
  const cancelled = await run(CHECK, { targets, choice: null });
  assert.deepEqual([cancelled.prompts, cancelled.rolls.length, cancelled.spent.length], [1, 0, 0]);
});

test('NPC and Droid actors roll through the same workflow', async () => {
  for (const type of ['npc', 'droid']) {
    const actor = { ...makeGrappler('Yarek'), type };
    noOutcome(await run(GRAB, { actor }));
    noOutcome(await run(CHECK, { actor }));
  }
});

test('the shared sheet class routes its grapple handler here, and NPC and Droid sheets do not override it', () => {
  const read = (p) => fs.readFileSync(new URL(`../scripts/sheets/v2/${p}`, import.meta.url), 'utf8');
  assert.match(read('character-like-sheet.js'), /async _executeGrappleCombatWorkflow\(context = \{\}, options = \{\}\) \{\s*return executeGrappleCombatWorkflow\(this, context, options, \{ prompt: \(config\) => SWSEDialogV2\.prompt\(config\) \}\);/);
  for (const f of ['npc-actor-sheet.js', 'droid-actor-sheet.js', 'character-sheet.js']) {
    const url = new URL(`../scripts/sheets/v2/${f}`, import.meta.url);
    if (fs.existsSync(url)) assert.doesNotMatch(fs.readFileSync(url, 'utf8'), /_executeGrappleCombatWorkflow/);
  }
});
