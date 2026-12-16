// F05-AMEND-QS (P5C-RATCHET-AMEND-20): Quick Skill (KOTOR CG p.34) once-per-encounter limit shared by Take 10 when rushed and the
// declared half-time Take 20. The engine reports the use; the canonical caller records it before rolling via EncounterUseTracker.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const P = await import('./helpers/feat-v2-probes.mjs');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const { SkillEnforcementEngine } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-enforcement-engine.js');
const { beginSkillEncounterUse } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-encounter-use.js');

const actor = (feats, skills = { perception: { trained: true }, mechanics: { trained: false } }) => { const a = P.makeActor({ feats: feats.map((f) => P.packFeat(f)) }); a.system.skills = skills; return a; };
const ev = (a, skillKey, actionType, facts = {}) => SkillEnforcementEngine.evaluate({ actor: a, skillKey, actionType, context: { facts } });
const d = (v) => ({ value: v, provenance: 'player-declared' });

// 1. The engine reports the use only when Quick Skill's exception is what permits the check.
const qs = actor(['Quick Skill']);
const rushed = ev(qs, 'perception', 'take10', { rushed: d(true) });
assert.equal(rushed.allowed, true);
assert.equal(rushed.encounterUse?.oncePer, 'encounter');
assert.match(rushed.encounterUse.featureKey, /^skill-quick-skill-/);
assert.equal(ev(qs, 'perception', 'take10', {}).encounterUse, undefined, 'a Take 10 that is not rushed does not spend Quick Skill');
assert.equal(ev(qs, 'perception', 'take10', { rushed: d(true), threatened: d(true) }).allowed, false);
const half = ev(qs, 'perception', 'take20', { quickSkill: d(true) });
assert.equal(half.allowed, true);
assert.equal(half.encounterUse.featureKey, rushed.encounterUse.featureKey, 'Take 10 and Take 20 alternatives share ONE use key');
assert.equal(ev(qs, 'perception', 'take20', {}).encounterUse, undefined, 'an ordinary Take 20 spends nothing');
assert.equal(ev(actor([]), 'perception', 'take20', { quickSkill: d(true) }).allowed, false, 'declaring Quick Skill without the feat is refused');
assert.equal(ev(actor(['Quick Skill']), 'mechanics', 'take20', { quickSkill: d(true) }).allowed, false, 'half-time Take 20 needs a trained skill');
assert.equal(ev(qs, 'acrobatics', 'take20', { quickSkill: d(true) }).allowed, false, 'a skill that forbids Take 20 still forbids it');

// 2. Recording through the canonical helper (failure-first: module did not exist).
const store = new Map();
const tracker = {
  canUse: (a, k) => !store.has(k),
  markUsed: async (a, k) => { store.set(k, 'c1'); return true; },
  clearUse: async (a, k) => { store.delete(k); return true; }
};
const first = await beginSkillEncounterUse({ actor: qs, permission: rushed, inCombat: true, tracker });
assert.equal(first.ok, true); assert.equal(first.recorded, true);
const second = await beginSkillEncounterUse({ actor: qs, permission: half, inCombat: true, tracker });
assert.equal(second.ok, false, 'second alternative in the same encounter is refused');
assert.match(second.reason, /already used/);
await first.release(); // the first check did not complete
assert.equal((await beginSkillEncounterUse({ actor: qs, permission: half, inCombat: true, tracker })).ok, true, 'a canceled or failed check does not consume the use');

// 3. Outside a started combat the table tracks it: nothing blocked or recorded.
store.clear();
const out = await beginSkillEncounterUse({ actor: qs, permission: rushed, inCombat: false, tracker });
assert.deepEqual([out.ok, out.recorded, store.size], [true, false, 0]);
// A refused write rolls nothing.
const bad = await beginSkillEncounterUse({ actor: qs, permission: rushed, inCombat: true, tracker: { ...tracker, markUsed: async () => false } });
assert.equal(bad.ok, false);
// No encounterUse (ordinary check) is a no-op.
assert.equal((await beginSkillEncounterUse({ actor: qs, permission: { allowed: true }, inCombat: true, tracker })).recorded, false);

// 4. The canonical caller wires it before the roll and releases on failure.
const src = fs.readFileSync('scripts/rolls/skills.js', 'utf8');
assert.ok(src.indexOf('SkillEnforcementEngine.beginEncounterUse({ actor, permission })') > 0 && src.indexOf('SkillEnforcementEngine.beginEncounterUse({ actor, permission })') < src.indexOf('RollCore.execute({'), 'recorded before RollCore.execute');
assert.ok(src.indexOf('SkillEnforcementEngine.beginEncounterUse({ actor, permission })') < src.indexOf('spendMasterOfMovement({ actor, choice'), 'recorded before any other spend, so a refused use spends nothing');
assert.equal((src.match(/encounterUse\.release\(\)/g) ?? []).length, 3, 'released when Master of Movement is refused, on a thrown roll and on an unsuccessful roll');
console.log('skill-quick-skill-encounter-use OK');
