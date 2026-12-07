// Shared offline harness for the real SWSEGrappling maneuvers (same setup as opposed-grapple-tie-authority.test.mjs): the production
// grappling-system.js, GrappleStateEngine and the real feat catalog, with fixed opposed-roll totals. Damage application and status writes
// are recorded (not executed) so a test can assert which consequences a maneuver produces. Read-only with respect to production code.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerFoundryPathLoader } from './foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {};
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.window = globalThis.window ?? globalThis;
globalThis.ChatMessage = globalThis.ChatMessage ?? { getSpeaker: () => ({}), create: async () => ({ id: 'stub-message' }) };
globalThis.ui = globalThis.ui ?? { notifications: { warn: () => {}, info: () => {}, error: () => {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const { FeatRegistry } = await import('/systems/foundryvtt-swse/scripts/registries/feat-registry.js');
FeatRegistry._resetIndexes();
FeatRegistry._indexDocuments(JSON.parse(fs.readFileSync(path.join(root, 'data', 'feat-catalog.json'), 'utf8')));
FeatRegistry._initialized = true;
export const { SWSEGrappling } = await import('/systems/foundryvtt-swse/scripts/combat/systems/grappling-system.js');
export const { GrappleStateEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/grapple-state-engine.js');
const { RollEngine } = await import('/systems/foundryvtt-swse/scripts/engine/roll-engine.js');
const { CombatStatusResolver } = await import('/systems/foundryvtt-swse/scripts/combat/combat-status.js');
globalThis.SWSE = globalThis.SWSE ?? {};
globalThis.SWSE.RollEngine = RollEngine;

export function makeGrappler(name, featNames = []) {
  return {
    id: name.toLowerCase(), name, type: 'character', effects: [],
    items: featNames.map((n) => ({ type: 'feat', name: n })),
    system: { level: 8, size: 'medium', attributes: { str: { base: 14, racial: 0, enhancement: 0, temp: 0 }, dex: { base: 10, racial: 0, enhancement: 0, temp: 0 } },
      derived: { grappleBonus: 0, grappleBonusParts: { core: 0, staticModifiers: 0, total: 0 }, modifiers: { breakdown: {} } } },
    async createEmbeddedDocuments(kind, data) { if (kind === 'ActiveEffect') for (const e of data) this.effects.push({ ...e, id: `${this.id}-e${this.effects.length}` }); return data; },
    async deleteEmbeddedDocuments(kind, ids) { if (kind === 'ActiveEffect') this.effects = this.effects.filter((e) => !ids.includes(e.id) && !ids.includes(e._id)); return ids; },
    async update() {}
  };
}
const grappled = (src) => ({ id: `g-${src.id}`, flags: { 'foundryvtt-swse': { grappleState: { state: 'grappled', sourceId: src.id } } } });

/** Runs one maneuver with the attacker winning the opposed check; returns the recorded consequences. */
export async function runManeuver(method, { attackerFeats = [], pinned = false } = {}) {
  const attacker = makeGrappler('Attacker', attackerFeats); const defender = makeGrappler('Defender');
  attacker.effects.push(grappled(defender)); defender.effects.push(grappled(attacker));
  if (pinned) await GrappleStateEngine.advancePair(attacker, defender, 'pinned', { actionId: 'pin' });
  const statuses = []; const damage = [];
  const saved = { setStatus: CombatStatusResolver.setStatus, dmg: SWSEGrappling._rollAndApplyGrappleDamage, roll: RollEngine.safeRoll };
  CombatStatusResolver.setStatus = async (actor, status) => { statuses.push({ actor: actor.name, ...status }); };
  SWSEGrappling._rollAndApplyGrappleDamage = async (a, d, o) => { damage.push({ target: d.name, source: o.source }); return { total: 0 }; };
  const totals = [30, 5]; RollEngine.safeRoll = async () => ({ total: totals.length ? totals.shift() : 10 });
  try {
    const result = await SWSEGrappling[method](attacker, defender, { skipLegalityConfirm: true });
    return { result, statuses, damage, attacker, defender,
      defenderGrappled: GrappleStateEngine.hasState(defender, 'grappled'), defenderPinned: GrappleStateEngine.hasState(defender, 'pinned'),
      defenderProne: statuses.some((s) => s.actor === 'Defender' && s.prone === true) };
  } finally {
    CombatStatusResolver.setStatus = saved.setStatus; SWSEGrappling._rollAndApplyGrappleDamage = saved.dmg; RollEngine.safeRoll = saved.roll;
  }
}
