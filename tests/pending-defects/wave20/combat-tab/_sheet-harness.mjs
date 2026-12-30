// Shared offline harness for the combat-tab pending-defect contracts (NOT a rolling-suite test, NOT a Foundry acceptance test).
// Drives the PRODUCTION sheet runner (SWSEV2CharacterLikeSheet._runCanonicalCombatAction) with the real workflow registry, the real
// eligibility gate and the real shipped catalog records (packs/combat-actions.db). Only the sheet's own action-economy spender, the
// engine entry points and the roll/chat surfaces are replaced by recording spies, so each contract observes what the runner REACHED.
import fs from 'node:fs';
import { registerFoundryPathLoader } from '../../../helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../../../helpers/foundry-shim/globals.mjs';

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
export const notes = { warn: [], info: [], error: [] };
globalThis.ui = { notifications: { warn: (m) => notes.warn.push(String(m)), info: (m) => notes.info.push(String(m)), error: (m) => notes.error.push(String(m)) } };

export const { SWSEV2CharacterLikeSheet } = await import('/systems/foundryvtt-swse/scripts/sheets/v2/character-like-sheet.js');
export const { CombatEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/CombatEngine.js');
export const { CombatActionsMapper } = await import('/systems/foundryvtt-swse/scripts/combat/utils/combat-actions-mapper.js');
export const { SWSERoll } = await import('/systems/foundryvtt-swse/scripts/combat/rolls/enhanced-rolls.js');
export const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
export const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');

export const catalog = fs.readFileSync('packs/combat-actions.db', 'utf8').split('\n').filter(Boolean).map((l) => CombatActionsMapper._normalizeAction(JSON.parse(l)));
export const rec = (name) => { const r = catalog.find((a) => a.name === name); if (!r) throw new Error(`catalog record ${name}`); return r; };

const sword = { id: 'w1', type: 'weapon', name: 'Vibroblade', system: { combat: { range: 'melee', damage: { dice: '2d6' } }, schemaVersion: 2 } };
export const makeActor = () => ({ id: 'a1', name: 'Tester', type: 'character', isOwner: true, flags: {}, system: { skills: {}, hp: { value: 20, max: 40 }, secondWind: { uses: 1, max: 1 } }, effects: [], items: Object.assign([sword], { get: (id) => (id === 'w1' ? sword : null) }) });

export function makeSheet() {
  const sheet = Object.create(SWSEV2CharacterLikeSheet.prototype);
  const actor = makeActor();
  Object.defineProperty(sheet, 'actor', { value: actor });
  const log = { economy: [], engine: [], attack: [], chat: [], secondWind: [], skill: [] };
  sheet._combatActionLookup = {};
  sheet._liveCombatActionSources = async () => ({ catalogRow: (k) => catalog.find((r) => r.key === k) ?? null, abilityRow: () => null, combinedRow: () => null });
  sheet._applyActionEconomy = async (type, meta) => { log.economy.push(type); return true; };
  sheet._spendActionEconomy = async (type) => { log.economy.push(type); return { allowed: true, rollback: async () => {} }; };
  sheet._executeSkillActionCombatWorkflow = async (ctx) => { log.skill.push(ctx.action.id); return { ok: true }; };
  return { sheet, actor, log };
}

/** Install recording spies on the engine/roll/chat entry points; returns a restore function. */
export function spy(log) {
  const real = { exec: CombatEngine.executeAction, cdg: CombatEngine.executeCoupDeGrace, res: CombatEngine.resolveAttack, atk: SWSERoll.rollAttack, post: SWSEChat.postHTML, sw: ActorEngine.applySecondWind };
  CombatEngine.executeAction = async (p) => { log.engine.push(p?.actionId ?? p); return { success: true }; };
  CombatEngine.executeCoupDeGrace = async () => { log.engine.push('executeCoupDeGrace'); return { success: true }; };
  CombatEngine.resolveAttack = async () => { log.attack.push('resolveAttack'); return { hit: true }; };
  SWSERoll.rollAttack = async (a, w, o) => { log.attack.push({ weapon: w?.name, o }); return { total: 20 }; };
  SWSEChat.postHTML = async (m) => { log.chat.push(String(m?.content ?? '')); return { id: 'm' }; };
  ActorEngine.applySecondWind = async () => { log.secondWind.push(1); return { success: true }; };
  return () => { Object.assign(CombatEngine, { executeAction: real.exec, executeCoupDeGrace: real.cdg, resolveAttack: real.res }); SWSERoll.rollAttack = real.atk; SWSEChat.postHTML = real.post; ActorEngine.applySecondWind = real.sw; };
}

let failures = 0;
export function check(label, ok, detail = '') { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  ${detail}`}`); }
export function finish() { console.log(failures ? `\n${failures} contract(s) FAIL` : '\nall contracts pass'); process.exit(failures ? 1 : 0); }
