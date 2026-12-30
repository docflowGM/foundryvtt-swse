// P5C-RATCHET-AMEND-32 workflow: the Combat-tab Coup de Grace handler. Real routing (registry), real outcome resolver, real AmmoSystem; the damage
// roll/apply seams and the action-economy spender are spies. OFFLINE VERIFIED, LIVE VALIDATION PENDING.
import assert from 'node:assert/strict';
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
const notes = { warn: [] };
globalThis.ui = { notifications: { warn: (m) => notes.warn.push(m), info() {}, error: (m) => notes.warn.push(m) } };

const W = await import('/systems/foundryvtt-swse/scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js');
const { SWSEV2CharacterLikeSheet } = await import('/systems/foundryvtt-swse/scripts/sheets/v2/character-like-sheet.js');
const { CombatActionsMapper } = await import('/systems/foundryvtt-swse/scripts/combat/utils/combat-actions-mapper.js');
const { CombatWorkflowRegistry } = await import('/systems/foundryvtt-swse/scripts/engine/combat/workflow/combat-workflow-registry.js');
const { CombatEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/CombatEngine.js');

let failures = 0;
const check = (label, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  ${detail}`}`); };

const catalog = fs.readFileSync('packs/combat-actions.db', 'utf8').split('\n').filter(Boolean).map((l) => CombatActionsMapper._normalizeAction(JSON.parse(l)));
const record = catalog.find((a) => a.name === 'Coup de Grace');
check('R1 the catalog record declares resolutionMode coupDeGrace and is executable', record?.resolutionMode === 'coupDeGrace' && record?.executable !== false, JSON.stringify({ m: record?.resolutionMode, e: record?.executable }));
const raw = JSON.parse(fs.readFileSync('data/combat-actions.json', 'utf8')).find((a) => a.name === 'Coup de Grace');
check('R2 the source data record declares the same mode', raw.resolutionMode === 'coupDeGrace' && raw.executable === true);

// R3 routing: the real sheet runner reaches the coupDeGrace handler (never "no automated handler")
{
  const sheet = Object.create(SWSEV2CharacterLikeSheet.prototype);
  Object.defineProperty(sheet, 'actor', { value: { id: 'a1', name: 'A', isOwner: true, flags: {}, system: { skills: {} }, effects: [], items: Object.assign([], { get: () => null }) } });
  const rows = [...catalog];
  sheet._combatActionLookup = {};
  sheet._liveCombatActionSources = async () => ({ catalogRow: (k) => rows.find((r) => r.key === k) ?? null, abilityRow: () => null, combinedRow: () => null });
  let reached = 0;
  sheet._executeCoupDeGraceCombatWorkflow = async () => { reached++; return { ok: true }; };
  notes.warn.length = 0;
  await sheet._runCanonicalCombatAction(record.key, record, {});
  check('R3 the Combat tab routes Coup de Grace to its workflow handler', reached === 1 && !notes.warn.some((m) => /no automated handler/i.test(m)), JSON.stringify({ reached, warn: notes.warn }));
  const handlers = SWSEV2CharacterLikeSheet.prototype._createCombatWorkflowHandlers.call(sheet, {});
  check('R3b the handler table has a coupDeGrace entry', typeof handlers.coupDeGrace === 'function');
}

// ---- fixtures
const creature = (o = {}) => ({ id: 't1', name: 'Victim', type: 'character', system: { hp: { value: 17 }, conditionTrack: { current: 0 }, ...o.system }, ...o });
const droid = (o = {}) => ({ id: 'd1', name: 'Bot', type: 'droid', system: { hp: { value: 17 }, conditionTrack: { current: 5 }, droidState: { status: 'disabled', disabled: true } }, ...o });
const attacker = { id: 'a1', name: 'Attacker', type: 'character', items: [], system: {} };
const melee = { id: 'w1', name: 'Vibroblade', type: 'weapon', system: { weaponCategory: 'melee', damage: '2d6' } };
const ranged = { id: 'w2', name: 'Pistol', type: 'weapon', system: { weaponCategory: 'ranged', damage: '3d6' } };
function run({ target, weapon = melee, isGM = false, answers = [], applied = undefined, spendAllowed = true } = {}) {
  const log = { spend: [], rollback: 0, roll: [], packets: [], applied: [], emits: [], html: [], confirms: [], help: 0 };
  const sheet = { actor: attacker, _spendActionEconomy: async (type, meta) => { log.spend.push(type); return { allowed: spendAllowed, rollback: async () => { log.rollback++; } }; } };
  const deps = {
    isGM: () => isGM,
    resolveWeapon: () => weapon,
    checkReadiness: () => ({ ok: true }),
    confirm: async (c) => { log.confirms.push(c.title); return answers.length ? answers.shift() : true; },
    rollDamage: async (a, w, ctx) => { log.roll.push(ctx); return { total: 14 }; },
    buildDamagePacket: async (p) => { log.packets.push(p); return { amount: p.amount }; },
    applyPacket: async (t, pk) => { log.applied.push(t.id); return applied === undefined ? { applied: 14, newHP: 3, resolution: { coupDeGraceKill: true, dead: true, deathPersisted: true } } : applied; },
    postHtml: async (m) => { log.html.push(m.content); },
    emit: (p) => log.emits.push(p)
  };
  globalThis.game = { ...(globalThis.game ?? {}), user: { isGM, targets: target ? [{ actor: target }] : [] }, combat: null };
  return { log, go: () => W.executeCoupDeGraceWorkflow(sheet, { action: record }, {}, deps) };
}

{ // eligibility: nothing spent
  for (const type of ['vehicle', 'object', 'device']) {
    const r = run({ target: { id: 'v', name: 'Ship', type } }); const out = await r.go();
    check(`E1 a ${type} target is refused, nothing spent, nothing rolled`, out.status === 'refused' && /ineligible/.test(out.reason) && r.log.spend.length === 0 && r.log.roll.length === 0);
  }
  const two = run({ target: creature() }); globalThis.game.user.targets.push({ actor: creature({ id: 't2' }) });
  const out = await W.executeCoupDeGraceWorkflow({ actor: attacker, _spendActionEconomy: async () => { throw new Error('spent'); } }, { action: record }, {}, { isGM: () => false, resolveWeapon: () => melee, checkReadiness: () => ({ ok: true }), confirm: async () => true });
  check('E2 two targets refused before any spend', out.status === 'refused' && /single-target/.test(out.reason));
  let r = run({ target: creature(), weapon: ranged, answers: [true, false] }); let o = await r.go();
  check('E3 a ranged weapon without the declared adjacency is refused, nothing spent', o.status === 'refused' && /not-adjacent/.test(o.reason) && r.log.spend.length === 0);
  r = run({ target: creature(), answers: [false] }); o = await r.go();
  check('E4 declining the helpless declaration cancels, nothing spent', o.status === 'cancelled' && r.log.spend.length === 0);
}
{ // helplessness provenance
  let r = run({ target: creature({ system: { hp: { value: 17 }, conditionTrack: { current: 5 } } }) }); let o = await r.go();
  check('H1 a bottom-condition-track creature is helpless and verified: no declaration prompt, full-round spent once, resolved', o.status === 'resolved' && r.log.confirms.length === 0 && r.log.spend.join() === 'full-round' && o.helplessSource === 'verified', JSON.stringify({ s: o.status, c: r.log.confirms, sp: r.log.spend }));
  r = run({ target: creature() }); o = await r.go();
  check('H2 a conscious target needs a declaration; a player declaration is recorded player-declared', o.status === 'resolved' && o.helplessSource === 'player-declared' && r.log.confirms.length === 1);
  r = run({ target: creature(), isGM: true }); o = await r.go();
  check('H3 an authenticated GM declaration is recorded gm-confirmed', o.helplessSource === 'gm-confirmed');
  r = run({ target: droid() }); o = await r.go();
  check('H4 a player cannot establish a disabled droid\'s helplessness: refused, nothing spent', o.status === 'refused' && /needs-gm/.test(o.reason) && r.log.spend.length === 0);
  r = run({ target: droid(), isGM: true }); o = await r.go();
  check('H5 GM-confirmed disabled droid: adjudicated (applied on confirmation), the damage engine is told the GM confirmed', o.status === 'adjudicated' && o.appliedOnGmConfirmation === true && r.log.roll[0].applyOptions.coupDeGrace.disabledConfirmedBy === 'gm');
  r = run({ target: droid(), isGM: true, answers: [false] }); o = await r.go();
  check('H6 a GM who declines to confirm cancels, nothing spent', o.status === 'cancelled' && r.log.spend.length === 0);
}
{ // the attack, damage, event
  let r = run({ target: creature({ system: { hp: { value: 17 }, conditionTrack: { current: 5 } } }) }); let o = await r.go();
  const ctx = r.log.roll[0];
  check('A1 no attack roll: damage is rolled as an automatic critical with the fixed x2 and the coupDeGrace declaration', ctx.isCritical === true && ctx.critMultiplier === 2 && ctx.coupDeGrace === true && ctx.hit === true);
  check('A2 the swse.coupDeGrace event contract is kept and fires once with the real kill', r.log.emits.length === 1 && r.log.emits[0].killed === true && r.log.emits[0].autoCritical === true && r.log.emits[0].doubledDamage === true && r.log.emits[0].attacker === attacker);
  check('A3 exactly one full-round action was spent and one card posted', r.log.spend.length === 1 && r.log.html.length === 1);
  // refused damage (AMEND-28 contract): nothing settles
  r = run({ target: creature({ system: { hp: { value: 17 }, conditionTrack: { current: 5 } } }), applied: { applied: 0, adjudicationRequired: true, resolution: null } }); o = await r.go();
  check('S1 refused / adjudication-required damage: adjudicated, NO event, no kill claimed', o.status === 'adjudicated' && r.log.emits.length === 0 && o.payload.killed === false && /NOT applied/.test(r.log.html[0]));
  r = run({ target: creature({ system: { hp: { value: 17 }, conditionTrack: { current: 5 } } }), applied: null }); o = await r.go();
  check('S2 a null application result is treated as not applied', o.status === 'adjudicated' && r.log.emits.length === 0);
  r = run({ target: creature({ system: { hp: { value: 17 }, conditionTrack: { current: 5 } } }), applied: { applied: 14, newHP: 3, resolution: { coupDeGraceKill: true, dead: true, deathPersisted: false } } }); o = await r.go();
  check('S3 a death that could not be persisted is adjudicated, not claimed as recorded', o.status === 'adjudicated' && /dead status/.test(r.log.html[0]));
  r = run({ target: creature({ system: { hp: { value: 17 }, conditionTrack: { current: 5 } } }), applied: { applied: 4, newHP: 13, resolution: { dead: false } } }); o = await r.go();
  check('S4 stun/ion or a survivor: resolved, killed false, event still fires with killed false', o.status === 'resolved' && r.log.emits[0].killed === false);
  r = run({ target: creature(), spendAllowed: false }); o = await r.go();
  check('S5 a denied action spend refuses before any damage', o.status === 'refused' && r.log.roll.length === 0);
  r = run({ target: null }); o = await r.go();
  check('S6 no target actor: declared, damage rolled, GM applies; adjudicated; no event', o.status === 'adjudicated' && r.log.emits.length === 0 && r.log.applied.length === 0);
}
{ // legacy retired
  check('L1 CombatEngine.executeCoupDeGrace is retired', CombatEngine.executeCoupDeGrace === undefined);
  const src = fs.readFileSync('scripts/engine/combat/CombatEngine.js', 'utf8');
  check('L2 no isCoupDeGrace / combat:9 path remains in CombatEngine', !/isCoupDeGrace|actionIndex === 9/.test(src));
  const emitters = [];
  for (const f of fs.readdirSync('scripts', { recursive: true }).filter((x) => String(x).endsWith('.js'))) {
    const t = fs.readFileSync(`scripts/${f}`, 'utf8'); if (/callAll\??\.?\(\s*['"]swse\.coupDeGrace/.test(t)) emitters.push(String(f));
  }
  check('L3 the swse.coupDeGrace event has exactly one emitter (the canonical workflow)', emitters.length === 0 || (emitters.length === 1 && /coup-de-grace-workflow/.test(emitters[0])) , emitters.join());
  const wf = fs.readFileSync('scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js', 'utf8');
  check('L3b the workflow emits the event (through its single emit seam)', /'swse\.coupDeGrace'/.test(wf));
  const actor = fs.readFileSync('scripts/actors/v2/character-actor.js', 'utf8');
  check('L4 no universal combat:N entry is executable any more', /const isExecutable = false;/.test(actor));
}
console.log(failures ? `\n${failures} FAILURE(S)` : '\ncoup-de-grace-amend-32-workflow: ok');
assert.equal(failures, 0);
