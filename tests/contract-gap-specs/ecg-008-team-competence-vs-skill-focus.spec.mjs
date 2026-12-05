// ECG-008 failure-first SPECIFICATION (general architectural workstream; not a rolling-suite file until the contract lands).
// Owner ruling (Phase 5C batch 2a review, 2026-12-05): Galaxy at War Team Feats grant a COMPETENCE bonus (+3, +1 per other ally with the
// feat within 12 squares, maximum +7) and normal competence stacking with Skill Focus must be enforced. Skill Focus (Saga Edition Core
// Rulebook p.88) is +5 competence (data/canonical/feats.json canonicalRulesShape). Competence bonuses do not stack: only the highest applies
// (ModifierTypes: competence = highestOnly).
// Gap: the protected skill roll (scripts/rolls/skills.js) adds SkillFeatResolver.getSkillCheckBonuses().total UNTYPED on top of the derived
// skill total (DerivedCalculator), which already contains Skill Focus as an untyped "focus" breakdown row. Neither side can compare the two
// competence bonuses, so Team Feat +3 and Skill Focus +5 sum to +8. Required contract (owner approval needed, protected change): the skill
// roll resolves feat skill bonuses by type against the derived breakdown (Skill Focus = competence), keeping only the highest competence.
// When it lands, move this spec into the rolling suite, delete tests/feat-ecg008-spec-is-failure-first.test.mjs, and lift the ECG-008
// clause from the 13 team-feat registry scopes / convergence review.
// Expected today: FAILS at "Skill Focus +5 and team +3 (no allies) => only +5 competence applies".
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from '../helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry ??= {}; globalThis.foundry.applications ??= {}; globalThis.foundry.applications.api ??= { ApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {}, DialogV2: class {} };
globalThis.Roll ??= class Roll { constructor(f) { this.formula = String(f); this.total = Number(f); } async evaluate() { return this; } };
globalThis.CONFIG ??= { SWSE: { skills: {} } };
globalThis.ui ??= { notifications: { warn() {}, error() {}, info() {} } };
const { WeaponAuthorityRegistry, setSharedWeaponAuthorityRegistry } = await import('/systems/foundryvtt-swse/scripts/items/weapon-runtime/index.js');
setSharedWeaponAuthorityRegistry(new WeaponAuthorityRegistry(JSON.parse(fs.readFileSync(new URL('../../data/weapons/canonical-weapon-registry.json', import.meta.url), 'utf8'))));
game.swse ??= {}; game.swse.utils ??= {};
const { rollSkill } = await import('/systems/foundryvtt-swse/scripts/rolls/skills.js');
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
SWSEChat.postRoll = async () => ({});
const PACK = fs.readFileSync(new URL('../../packs/feats.db', import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const feat = (name, i) => ({ id: `f${i}`, type: 'feat', ...structuredClone(PACK.find((d) => d.name === name)) , _id: undefined });

// Perception: Wis +2, trained +5, half level +1, and (when focused) Skill Focus +5 — as DerivedCalculator emits the row.
const mk = (focused, ...names) => {
  const items = names.map(feat); items.get = (id) => items.find((x) => x.id === id);
  const breakdown = [{ key: 'ability', value: 2 }, { key: 'trained', value: 5 }, { key: 'halfLevel', value: 1 }, { key: 'focus', label: 'Skill Focus', value: focused ? 5 : 0, source: 'focus' }];
  const total = breakdown.reduce((s, b) => s + b.value, 0);
  const actor = { id: 'a', name: 'Tester', isOwner: true, items, flags: {}, system: { skills: { perception: { trained: true, focused } }, derived: { skills: { perception: { key: 'perception', total, trained: true, focused, ability: 'wis', breakdown } }, identity: { halfLevel: 1 } } } };
  items.forEach((x) => { x.actor = actor; });
  return actor;
};
const take10 = async (actor, allies = 0) => (await rollSkill(actor, 'perception', { take10: true, skipEquipmentSkillPrompt: true, skipTeamFeatPrompt: true, teamFeatAllyCount: allies }))?.total;

// Fixtures: no double counting outside the gap.
assert.equal(await take10(mk(false)), 18, 'fixture: 10 + 8 base');
assert.equal(await take10(mk(true, 'Skill Focus')), 23, 'fixture: Skill Focus alone adds +5');
assert.equal(await take10(mk(false, 'Wary Sentries')), 21, 'fixture: team feat alone adds +3');
// The contract.
assert.equal(await take10(mk(true, 'Skill Focus', 'Wary Sentries')), 23, 'Skill Focus +5 and team +3 (no allies) => only +5 competence applies');
assert.equal(await take10(mk(true, 'Skill Focus', 'Wary Sentries'), 2), 23, 'team +5 (two allies) ties Skill Focus +5 => +5');
assert.equal(await take10(mk(true, 'Skill Focus', 'Wary Sentries'), 4), 25, 'team +7 (four allies) exceeds Skill Focus => +7 replaces +5');
console.log('ECG-008 spec OK');
