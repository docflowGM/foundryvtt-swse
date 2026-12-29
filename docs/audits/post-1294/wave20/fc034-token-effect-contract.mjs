// FC-034 executable contract (investigation, NOT in the rolling suite). Run from repo root:
//   node docs/audits/post-1294/wave20/fc034-token-effect-contract.mjs
// Executes PRODUCTION SWSEActiveEffectsManager.applyCombatActionEffect / removeConditionEffects against a
// "strict-v13" token fake that provides ONLY surfaces whose presence is not in question (actor.effects, token.document.update,
// actor.toggleStatusEffect) and deliberately omits Token#toggleEffect. Assertion A models the hypothesis; assertion B is the
// contract any repair must satisfy. Exit 1 on main = defect reproducible under the strict-v13 model. It does NOT prove
// Foundry v13 lacks the method (see fc034-live-verification-plan.md) -- it proves the production code has no fallback.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from '../../../../tests/helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../../../../tests/helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.utils ??= {}; globalThis.foundry.utils.randomID ??= () => 'x'; globalThis.foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.applications ??= { api: { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => B } };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() {} };
globalThis.SWSE = {}; globalThis.CONFIG = { statusEffects: [] };
globalThis.game = { user: { id: 'u1', isGM: false }, users: { activeGM: { id: 'gm1' } }, actors: { get: () => null } };

const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { SWSEActiveEffectsManager: M } = await import('/systems/foundryvtt-swse/scripts/combat/active-effects-manager.js');

const effects = [];
ActorEngine.createEmbeddedDocuments = async (_a, _t, docs) => { effects.push(...docs.map((d, i) => ({ ...d, id: `e${effects.length + i}` }))); };
ActorEngine.deleteEmbeddedDocuments = async (_a, _t, ids) => { for (const id of ids) { const i = effects.findIndex((e) => e.id === id); if (i >= 0) effects.splice(i, 1); } };
const docUpdates = [];
// strict-v13 token: no toggleEffect; TokenDocument has no `effects` array (statuses live on actor ActiveEffects).
const token = { document: { texture: { src: 'x' }, update: async (d) => { docUpdates.push(d); } } };
const actor = Object.assign(Object.create(null), {
  id: 'a1', uuid: 'Actor.a1', system: { skills: {} }, getActiveTokens: () => [token],
  get effects() { return Object.assign([...effects], { filter: (f) => effects.filter(f), find: (f) => effects.find(f) }); }
});

let thrown = null;
try { await M.applyCombatActionEffect(actor, 'fighting-defensively'); } catch (e) { thrown = e; }
let thrown2 = null;
try { await M.removeConditionEffects(actor); } catch (e) { thrown2 = e; }

const report = {
  A_activation_threw: thrown ? String(thrown.message) : null,
  A_effects_after_failed_activation: effects.length,
  B_remove_threw: thrown2 ? String(thrown2.message) : null,
  B_token_document_update_payloads: docUpdates
};
console.log(JSON.stringify(report, null, 1));
// CONTRACT (what a repair must satisfy): activation on an actor with a placed token succeeds with exactly one effect, and
// no write to the removed TokenDocument `effects` field is attempted.
assert.equal(thrown, null, `activation must not throw on a token lacking Token#toggleEffect: ${thrown?.message}`);
assert.equal(effects.length, 1, 'exactly one effect after one activation');
assert.ok(!docUpdates.some((d) => 'effects' in d), 'must not write the legacy TokenDocument.effects field');
console.log('fc034 contract: ok');
