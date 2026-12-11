// Feat workstream 1: Master of Disguise (Galaxy of Intrigue p.28): +5 insight on Deception checks to create a deceptive appearance or a forged document;
// rush either at -2 instead of the normal -10. Data correction (certified DESCRIPTION_ERROR) + what the engine does and does not carry.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
const { SkillFeatResolver: S } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');
const rd = (f) => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const feat = rd('packs/feats.db').find((d) => d.name === 'Master of Disguise');
assert.match(feat.system.benefit, /deceptive appearance or a forged document/i, 'benefit now covers forged documents (certified shape)');
assert.match(feat.system.benefit, /penalty of -2/); assert.match(feat.system.benefit, /-10 penalty/);
const actor = { id: 'a', items: [{ id: 'f', type: 'feat', ...structuredClone(feat) }], system: { skills: { deception: { trained: true } } } };
const use = rd('packs/extraskilluses.db').find((u) => u.system.application === 'Deceptive Appearance (disguise)');
const ctx = { skillUse: { ...use.system, key: use._id, label: use.system.application, _source: use } };
const total = (c) => S.getSkillCheckBonuses(actor, 'deception', c).bonuses.reduce((s, b) => s + Number(b.value ?? 0), 0);
assert.equal(total(ctx), 5, '+5 on a Deceptive Appearance check');
const other = rd('packs/extraskilluses.db').find((u) => u.system.application === 'Deceptive Information');
assert.equal(total({ skillUse: { ...other.system, key: other._id, label: other.system.application, _source: other } }), 0, 'not on other Deception uses');
// No engine code applies a rush penalty (-10 or -2) to these uses, so the rush clause is table-resolved and nothing here claims otherwise.
const src = fs.readFileSync('scripts/engine/skills/skill-feat-resolver.js', 'utf8');
assert.ok(!/rushPenalty|RUSH_PENALTY/i.test(src), 'no rush-penalty consumer exists');
console.log('master-of-disguise: ok');
