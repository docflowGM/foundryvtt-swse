// F05 (skill bonuses / substitutions / skill uses) family pass 2: effect-level evidence for the FEAT rows that already have a Skill Engine
// consumer (Droid Focus) and for the TALENT skill declarations (Heuristic Mastery, Extreme Effort, Vehicle Sneak, Engineer, Force Persuasion,
// Distracting Droid card). Real pack records, real Skill Engine; classification of "consumer exists / no consumer" so nothing claims automation
// it does not have and nothing double-applies. Skill Engine, packs and combat adapters are read-only for this workstream: no rule is invented.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const P = await import('./helpers/feat-v2-probes.mjs');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const { SkillFeatResolver: S } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');
const { SkillEnforcementEngine } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-enforcement-engine.js');

const rd = (f) => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const TALENTS = rd('packs/talents.db');
const talent = (n) => { const d = TALENTS.find((x) => x.name === n); assert.ok(d, `${n} present`); return { id: d._id, name: d.name, type: 'talent', system: d.system }; };
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.m?js$/.test(e.name) ? [path.join(d, e.name)] : []));
const SRC = walk('scripts').map((f) => [f, fs.readFileSync(f, 'utf8')]);
const readers = (needle) => SRC.filter(([, t]) => t.includes(needle)).map(([f]) => f);
const actorWith = (...items) => { const a = P.makeActor({ feats: [] }); a.items = [...items]; a.items.get = (id) => a.items.find((i) => i.id === id); a.system.skills = { perception: { trained: false }, stealth: { trained: true }, climb: { trained: true } }; return a; };

// ---- Droid Focus (Scavenger's Guide to Droids p.22): skill half has a consumer (declared target degree), defense half does not ----
const droidFocus = (degree) => { const f = P.packFeat('Droid Focus'); f.system.selectedChoice = degree; return { id: `df-${degree}`, name: 'Droid Focus', type: 'feat', system: f.system }; };
const droidTarget = (degree) => ({ type: 'npc', name: 'Droid', system: { droidDegree: degree, actorType: 'droid' } });
const total = (a, skill, ctx) => S.getSkillCheckBonuses(a, skill, ctx).bonuses.reduce((s, b) => s + Number(b.value ?? 0), 0);
const second = actorWith(droidFocus('2nd-Degree'));
for (const skill of ['deception', 'mechanics', 'perception', 'persuasion', 'useComputer']) {
  assert.equal(total(second, skill, { target: droidTarget('2nd-Degree') }), 1, `Droid Focus: +1 ${skill} against the selected degree`);
}
for (const skill of ['stealth', 'pilot', 'climb']) assert.equal(total(second, skill, { target: droidTarget('2nd-Degree') }), 0, `Droid Focus: no bonus on unlisted ${skill}`);
assert.equal(total(second, 'perception', { target: droidTarget('3rd-Degree') }), 0, 'Droid Focus: other degree gets nothing');
assert.equal(total(second, 'perception', { target: { type: 'character', name: 'Human', system: {} } }), 0, 'Droid Focus: non-droid gets nothing');
assert.equal(total(second, 'perception', {}), 0, 'Droid Focus: with no target actor nothing is applied (fail closed; there is NO declared-degree flag in the Skill Engine, see blocked list)');
const two = actorWith(droidFocus('2nd-Degree'), droidFocus('3rd-Degree'));
assert.equal(total(two, 'perception', { target: droidTarget('3rd-Degree') }), 1, 'Droid Focus held for two degrees: only the matching degree applies, once');
assert.equal(total(two, 'perception', { target: droidTarget('1st-Degree') }), 0, 'Droid Focus: an unselected degree gets nothing');
// Defense half: the declaration (riderRules CONDITIONAL_DEFENSE_BONUS requiresAttackerType) has no reader in any runtime module; the
// attack-modifier middleware only attaches `result.droidFocus` and nothing consumes it. BLOCKED_ENGINE_CONTRACT (no attacker-keyed defense reader).
assert.deepEqual(readers('requiresAttackerSelectedChoice'), [], 'no runtime reads the Droid Focus defense rider');
assert.ok(readers('.droidFocus').every((f) => f === 'scripts/engine/feats/droid-combat-runtime-patches.js'), 'result.droidFocus is produced only by the droid runtime patch and read by no combat resolver');
assert.deepEqual(readers('getDroidFocusBonuses').filter((f) => !f.endsWith('droid-combat-runtime-patches.js')), [], 'getDroidFocusBonuses has no external caller (defense +1 never reaches a defense comparison)');

// ---- Feat of Strength (Legacy Era CG p.35): Take 20 is never refused by the engine for threatened/distracted, so nothing contradicts the manual rule ----
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const declared = (value) => ({ value, provenance: 'player-declared' });
const ev = (a, skillKey, actionType, facts = {}) => SkillEnforcementEngine.evaluate({ actor: a, skillKey, actionType, context: { facts } });
const plain = actorWith();
assert.equal(ev(plain, 'climb', 'take20', { threatened: declared(true), distracted: declared(true) }).allowed, true, 'engine does not gate Take 20 on threatened/distracted; the once-per-encounter/full-round/Endurance clauses are table-tracked');
assert.deepEqual(readers('TAKE_20_ON_STRENGTH_CHECK'), [], 'no runtime reads TAKE_20_ON_STRENGTH_CHECK (nothing can double-apply)');

// ---- Talent skill declarations: which have a Skill Engine reader and which are table-resolved/blocked ----
// Heuristic Mastery (Elite Droid): declared under `rerolls` (not `skillRerolls`); the Skill Engine reads only skillRerolls => no automated reroll option.
const hm = actorWith(talent('Heuristic Mastery'));
assert.deepEqual(S.getSkillRerollOptions(hm, 'perception', {}, { includeUndeclared: true }), [], 'Heuristic Mastery: no reroll option is offered (declaration `rerolls` has no Skill Engine reader)');
assert.ok(!readers('abilityMeta?.rerolls').length && !readers("meta.rerolls").length, 'no module reads abilityMeta.rerolls');
// Extreme Effort / Vehicle Sneak (`skillRules`): declared types are read by nothing; the Skill Engine never adds +5 / size shifts for them.
assert.deepEqual(readers('SKILL_CHECK_CONTEXT_BONUS'), [], 'Extreme Effort rule type has no reader');
assert.deepEqual(readers('VEHICLE_SKILL_CONTEXT'), [], 'Vehicle Sneak rule type has no reader');
const ee = actorWith(talent('Extreme Effort'));
assert.equal(total(ee, 'climb', { contextFlags: ['extremeEffort'] }), 0, 'Extreme Effort adds no skill bonus through the Skill Engine (manual: two swift actions, +5 once)');
assert.equal(talent('Extreme Effort').system.abilityMeta.combatActions[0].manualResolution, true, 'Extreme Effort card says manual');
assert.equal(talent('Vehicle Sneak').system.abilityMeta.combatActions[0].resolutionMode, 'reference', 'Vehicle Sneak card is reference only');
// Engineer (`skillTrainingRules`): no runtime reader in scripts.
assert.deepEqual(readers('skillTrainingRules'), [], 'Engineer skillTrainingRules has no reader (training grant belongs to progression/derived authorities)');
// Force Persuasion: the substitution + considered-trained is a name-keyed DerivedCalculator branch, not a declaration consumer; the
// "reroll your Use the Force check instead" clause has no reader anywhere (REROLL_SUBSTITUTION dependency, same as Informer / Cut the Red Tape).
assert.deepEqual(readers('skillSubstitutions'), [], 'abilityMeta.skillSubstitutions has no reader');
assert.ok(readers("hasTalentNamed('Force Persuasion')").includes('scripts/actors/derived/derived-calculator.js'), 'Force Persuasion substitution/trained lives in DerivedCalculator');
assert.ok(!SRC.some(([f, t]) => f.startsWith('scripts/engine/skills') && /forcePersuasion|Force Persuasion/.test(t)), 'Skill Engine reroll path has no Force Persuasion reroll substitution');

// ---- Distracting Droid (Scavenger's Guide p.22): action card claims a runtime helper; no executor exists for resolutionMode areaSkillAttack ----
assert.deepEqual(readers('areaSkillAttack').sort(), ['scripts/engine/combat/droid-combat-action-adapter.js', 'scripts/engine/feats/droid-combat-runtime-patches.js'], 'areaSkillAttack appears only in the card definition and the helper type label; no executor');
console.log('feat-f05-skill-clause-coverage OK');
