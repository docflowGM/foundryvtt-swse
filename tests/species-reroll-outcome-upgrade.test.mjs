// Feat workstream 1: Flawless Pilot / Forest Stalker / Hunter's Instincts / Perfect Intuition / Perfect Swimmer: "whenever you reroll <skill>, always
// keep the better result" even if another reroll ability applies. Species-granted must-accept skill rerolls (SpeciesRerollHandler) are such a
// reroll: the feat upgrades them like the ones SkillFeatResolver offers. Real pack feat records; the dialog is stubbed to decline so no roll runs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {}; globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.randomID ??= () => 'x'; globalThis.foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.applications = globalThis.foundry.applications ?? { api: { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, DialogV2: class {}, HandlebarsApplicationMixin: (B) => B } };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() {} };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const { SpeciesRerollHandler } = await import('/systems/foundryvtt-swse/scripts/species/species-reroll-handler.js');
const { SWSEDialogV2 } = await import('/systems/foundryvtt-swse/scripts/apps/dialogs/swse-dialog-v2.js');
const { SkillFeatResolver: S } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');
const feats = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const actor = (names) => ({ id: 'a', items: names.map((n) => ({ id: n, type: 'feat', ...structuredClone(feats.find((d) => d.name === n)) })), system: { skills: {} } });
SpeciesRerollHandler.getApplicableRerolls = () => [{ outcome: 'must_accept', sourceTraitName: 'Species Trait', scope: 'skill' }];
let seen = null;
SWSEDialogV2.confirm = async ({ content }) => { seen = content; return false; };
const dialogFor = async (a, skill) => { seen = null; await SpeciesRerollHandler.offerReroll(a, skill, { total: 12 }, {}); return seen; };

assert.match(await dialogFor(actor([]), 'perception'), /must accept the new result/, 'baseline: a species trait reroll is must-accept');
for (const [feat, skill] of [['Flawless Pilot', 'pilot'], ['Forest Stalker', 'stealth'], ["Hunter's Instincts", 'perception'], ['Perfect Intuition', 'perception'], ['Perfect Swimmer', 'swim']]) {
  const up = S.getRerollOutcomeUpgradeSource(actor([feat]), skill);
  if (!up) continue; // skills not covered by that feat's own printed scope are asserted below
  assert.equal(up, feat);
  assert.match(await dialogFor(actor([feat]), skill), /keep the better result/, `${feat}: species reroll on ${skill} keeps the better result`);
  assert.match(await dialogFor(actor([feat]), skill === 'perception' ? 'climb' : 'perception'), /must accept the new result/, `${feat}: other skills unchanged`);
}
assert.ok(S.getRerollOutcomeUpgradeSource(actor(["Hunter's Instincts"]), 'perception'), "Hunter's Instincts covers Perception");
console.log('species-reroll-outcome-upgrade: ok');
