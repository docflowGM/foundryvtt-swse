// F05 follow-up (owner rulings F05-RQ-002/-004; printed text read from reference/sourcebooks 2026-12-15): truthful manual closures.
// Every manual declaration is marked manual, no runtime handler reads it (no false automation, no double application), and a disabled
// Quick Skill grants no Take 10 exception.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const P = await import('./helpers/feat-v2-probes.mjs');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const { SkillEnforcementEngine } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-enforcement-engine.js');

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.(js|mjs)$/.test(e.name) ? [`${d}/${e.name}`] : []));
const SRC = walk('scripts').map((f) => [f, fs.readFileSync(f, 'utf8')]);
const readers = (needle) => SRC.filter(([, t]) => t.includes(needle)).map(([f]) => f);
const meta = (n) => P.packFeat(n).system.abilityMeta;

// Informer companions (FUCG p.33; F05-RQ-004)
const inf = meta('Informer').skillUseRules;
for (const r of inf) assert.equal(r.automation, 'manual', `Informer ${r.type} is manual`);
const trainedRule = inf.find((r) => r.type === 'CONSIDERED_TRAINED');
assert.equal(trainedRule.scope, 'substituted-check-only');
assert.equal(trainedRule.unlocksTrainedOnlyApplications, false);
for (const t of ['CONSIDERED_TRAINED', 'TIME_REDUCTION', 'REROLL_SUBSTITUTION']) assert.deepEqual(readers(`'${t}'`).concat(readers(`"${t}"`)), [], `no runtime reads ${t}`);
assert.ok(meta('Informer').skillUseSubstitutions?.length === 1, 'the Perception substitution stays automated');

// Ample Foraging (Rebellion Era CG p.31)
const af = meta('Ample Foraging').skillUseEffects[0];
assert.equal(af.automation, 'manual'); assert.equal(af.bonus.value, 2); assert.equal(af.bonus.type, 'morale'); assert.equal(af.bonus.target, 'defense.fortitude');
assert.deepEqual(readers('ALLY_FOOD_BUFF_NOTE'), []);

// Hyperblazer (Unknown Regions p.26; F05-RQ-002)
const hb = meta('Hyperblazer').skillUseRules[0];
assert.equal(hb.automation, 'manual'); assert.equal(hb.penaltyMultiplier, 0.5); assert.equal(hb.penaltyRounding, 'down');
assert.deepEqual(readers('ASTROGATION_HYPERSPACE_TANGLE_BONUS'), []);

// Quick Skill half-time Take 20 (KOTOR CG p.34)
const qsRules = meta('Quick Skill').skillUseRules;
assert.equal(qsRules.find((r) => r.type === 'TAKE_20_HALF_TIME').automation, 'manual');
assert.equal(qsRules.find((r) => r.type === 'TAKE_10_WHEN_RUSHED').automation, undefined, 'Take 10 when rushed stays automated');

// Feat of Strength stays manual with no reader
assert.equal(meta('Feat of Strength').skillUseRules[0].automation, 'manual');
assert.deepEqual(readers('TAKE_20_ON_STRENGTH_CHECK'), []);

// Disabled Quick Skill grants no exception
const mk = (disabled) => { const a = P.makeActor({ feats: [P.packFeat('Quick Skill')] }); a.system.skills = { perception: { trained: true } }; if (disabled) for (const i of a.items) i.system.disabled = true; return a; };
const ev = (a) => SkillEnforcementEngine.evaluate({ actor: a, skillKey: 'perception', actionType: 'take10', context: { facts: { rushed: { value: true, provenance: 'player-declared' } } } });
assert.equal(ev(mk(false)).allowed, true);
assert.equal(ev(mk(true)).allowed, false, 'a disabled Quick Skill gives no Take 10 when rushed');
console.log('feat-f05-followup-manual-closures OK');
