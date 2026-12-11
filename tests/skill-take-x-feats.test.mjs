// Feat workstream 1 (Skill feats): Take 10 / Take 20 exceptions through the single permission gate (SkillEnforcementEngine / take-x-rule.js).
// Quick Skill (KOTOR CG p.34): Take 10 when rushed on one TRAINED skill check unless that skill forbids it. Once per encounter and the
// half-time Take 20 are table-tracked (MANUAL_RESOLUTION); the engine lifts only the rushed prohibition and never trained-ness.
// Feat of Strength (Legacy Era CG): Take 20 only (never Take 10), trained, even if distracted/threatened; the pack declaration must say so.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const P = await import('./helpers/feat-v2-probes.mjs');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const { SkillEnforcementEngine } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-enforcement-engine.js');

const actor = (skills, ...feats) => { const a = P.makeActor({ feats: feats.map((f) => P.packFeat(f)) }); a.system.skills = skills; return a; };
const ev = (a, skillKey, actionType, facts = {}) => SkillEnforcementEngine.evaluate({ actor: a, skillKey, actionType, context: { facts } });
const declared = (value) => ({ value, provenance: 'player-declared' });
const trained = { perception: { trained: true }, acrobatics: { trained: true } };

const plain = actor(trained);
assert.equal(ev(plain, 'perception', 'take10', { rushed: declared(true) }).allowed, false, 'baseline: no Take 10 while rushed');
const qs = actor(trained, 'Quick Skill');
assert.equal(ev(qs, 'perception', 'take10', { rushed: declared(true) }).allowed, true, 'Quick Skill: Take 10 when rushed on a trained skill');
assert.equal(ev(qs, 'perception', 'take10', { threatened: declared(true) }).allowed, false, 'Quick Skill: threatened is not lifted');
assert.equal(ev(qs, 'perception', 'take10', { distracted: declared(true) }).allowed, false, 'Quick Skill: distracted is not lifted');
assert.equal(ev(actor({ perception: { trained: false } }, 'Quick Skill'), 'perception', 'take10', { rushed: declared(true) }).allowed, false, 'Quick Skill: trained skill only (untrained still refuses)');
assert.equal(ev(qs, 'acrobatics', 'take10', { rushed: declared(true) }).allowed, false, 'Quick Skill: "unless that skill forbids it" (Acrobatics cannot Take 10)');

// Feat of Strength: the declaration must match the printed text; Take 10 was never part of it.
const fos = P.packFeat('Feat of Strength');
const rules = fos.system.abilityMeta.skillUseRules;
assert.equal(rules.length, 1);
const r = rules[0];
assert.equal(r.type, 'TAKE_20_ON_STRENGTH_CHECK');
assert.equal(r.requiresTrained, true); assert.equal(r.ignoresDistractedOrThreatened, true); assert.equal(r.action, 'full-round');
assert.deepEqual(r.secondUse, { check: 'endurance', dc: 15, action: 'free' });
assert.ok(!/take 10/i.test(JSON.stringify(fos.system.abilityMeta.skillUseRules) + fos.system.description), 'Feat of Strength never grants Take 10');
// No runtime may claim to automate it: the clause is table-resolved (nothing reads the type).
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(`${d}/${e.name}`) : /\.(js|mjs)$/.test(e.name) ? [`${d}/${e.name}`] : []);
assert.deepEqual(walk(new URL('../scripts', import.meta.url).pathname).filter((f) => /TAKE_(10_OR_)?20_ON_STRENGTH_CHECK/.test(fs.readFileSync(f, 'utf8'))), [], 'no runtime reads Feat of Strength');
console.log('skill-take-x-feats OK');
