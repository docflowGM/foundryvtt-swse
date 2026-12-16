// F16 Wave 4: effect-level evidence for the previously UNREVIEWED F16 feats.
// Printed text: data/canonical/feats.json (legacySystemCapture). Nothing here invents a rule; pinned "no reader" assertions fail on purpose
// when an owner lands the missing contract.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import { actor, resolve } from './helpers/weapon-runtime-fixture.mjs';
import { resolveProficiency, getProfile } from '../scripts/items/weapon-runtime/index.js';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.Hooks = globalThis.Hooks ?? { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game ??= {};
const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const canon = JSON.parse(fs.readFileSync(`${root}/data/canonical/feats.json`, 'utf8'));
const cap = (n) => canon.identities.find((i) => i.displayName === n).production.legacySystemCapture;
const text = (v) => String(v ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const pack = (name) => JSON.parse(fs.readFileSync(`${root}/packs/feats.db`, 'utf8').split('\n').find((l) => l.includes(`"name":"${name}"`)));
let n = 0; const ok = (m) => { n++; console.log(`ok ${n} - ${m}`); };

// ---- 1. printed anchors
assert.match(text(cap('Weapon Proficiency').effect), /You are proficient with all weapons of the selected group/);
assert.match(text(cap('Weapon Proficiency').description), /-5 penalty to your attack rolls/);
assert.match(text(cap('Weapon Proficiency').description), /cannot take Exotic Weapons as a weapon group/);
assert.match(text(cap('Instinctive Defense').benefit), /spend a Force Point to increase all of your Defenses by 2 until the start of your next turn/);
assert.match(text(cap('Improvised Weapon Mastery').benefit), /additional 1d6 points of damage on a successful hit/);
assert.match(text(cap('Deep Sight').effect), /Darkvision, ignoring Concealment \(including Total Concealment \) from darkness/);
assert.match(text(cap('Sensor Link').effect), /both you and your ally have Sensor Link.*\+2 bonus to Perception/);
ok('printed-rule anchors');

// ---- 2. Weapon Proficiency: AUTO (weapon-runtime proficiency resolver) -- group grant, -5 normal, repeatable, exotic never a group
const prof = (key, a, ctx = {}) => { const w = resolve(key); return resolveProficiency(w, getProfile(w), a, ctx); };
const none = prof('weapon-blaster-pistol', actor());
assert.equal(none.proficient, false); assert.equal(none.penalty, -5, 'Normal: -5 when not proficient');
const one = actor({ feats: ['Weapon Proficiency (Pistols)'] });
assert.equal(prof('weapon-blaster-pistol', one).penalty, 0);
assert.equal(prof('weapon-targeting-blaster-rifle', one).penalty, -5, 'only the selected group');
const two = actor({ feats: ['Weapon Proficiency (Pistols)', 'Weapon Proficiency (Rifles)'] });
assert.equal(prof('weapon-targeting-blaster-rifle', two).penalty, 0, 'repeatable: a second group adds its group');
assert.equal(prof('weapon-blaster-pistol', two).penalty, 0, 'and keeps the first');
assert.equal(prof('weapon-stun-baton', actor({ feats: ['Weapon Proficiency (Simple Weapons)'] })).proficient, true);
assert.equal(prof('lightsaber-chassis-retrosaber', actor({ feats: ['Weapon Proficiency (Lightsabers)'] })).proficient, true);
assert.equal(prof('weapon-plx-2m-portable-missile-launcher', actor({ feats: ['Weapon Proficiency (Heavy Weapons)'] })).proficient, true);
assert.equal(prof('weapon-bowcaster', actor({ feats: ['Weapon Proficiency (Exotic)', 'Weapon Proficiency (Exotic Weapons)'] })).proficient, false, 'Exotic is not a valid weapon group');
assert.equal(prof('weapon-bowcaster', actor({ feats: ['Exotic Weapon Proficiency (Bowcaster)'] })).proficient, true, 'the specific exotic feat is the only route');
const dup = actor({ feats: ['Weapon Proficiency (Pistols)', 'Weapon Proficiency (Pistols)'] });
assert.equal(prof('weapon-blaster-pistol', dup).penalty, 0, 'duplicate selection never double-counts (penalty is a set membership, not additive)');
ok('Weapon Proficiency: AUTO via proficiency-resolver (-5 normal, groups, repeatable, exotic excluded)');

// ---- 3. Instinctive Defense: AUTO after declared own-turn activation; pack activeEffectTemplate is an unread orphan (no double apply)
const { MetaResourceFeatResolver: M } = await import('/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js');
const idPack = pack('Instinctive Defense');
const idItem = { id: 'idf', type: 'feat', name: 'Instinctive Defense', system: { abilityMeta: idPack.system.abilityMeta, resourceRules: idPack.system.resourceRules } };
const idActor = { id: 'a1', type: 'character', items: Object.assign([idItem], { get: () => idItem }), effects: [], system: {} };
const rules = M.getTemporaryDefenseRules(idActor).filter((r) => r.sourceName === 'Instinctive Defense');
assert.equal(rules.length, 1, 'exactly one temporary-defense rule is derived');
assert.equal(rules[0].value, 2); assert.equal(rules[0].cost, 'forcePoint');
assert.deepEqual([...rules[0].targets].sort(), ['defense.fortitude', 'defense.reflex', 'defense.will']);
assert.equal(M.buildTemporaryDefenseEffects(rules[0]).length, 3, 'one +2 effect per Defense, never doubled');
const readsTemplate = fs.readdirSync(`${root}/scripts`, { recursive: true }).filter((f) => f.endsWith('.js') && !f.startsWith('dev/'))
  .filter((f) => /activeEffectTemplate/.test(fs.readFileSync(`${root}/scripts/${f}`, 'utf8')) && /Instinctive/.test(fs.readFileSync(`${root}/scripts/${f}`, 'utf8')));
assert.deepEqual(readsTemplate, [], 'the pack activeEffectTemplate (legacy system.activeEffects) has no reader, so it cannot double-apply');
ok('Instinctive Defense: one FP-paid +2 untyped to each of Fort/Ref/Will, expiring at next turn start; own-turn timing declared');

// ---- 4. Improvised Weapon Mastery: blocked/partial, pinned
const featsDir = `${root}/scripts/engine/feats`;
const reg = fs.readFileSync(`${featsDir}/register-feat-runtime.js`, 'utf8');
assert.equal(reg.includes('unknown-regions-weapon-feat-normalization-hooks'), false, 'the hook that declares the improvised rules is not registered: its declarations never reach an item');
const { normalizeGroup } = await import('../scripts/items/weapon-runtime/proficiency-resolver.js');
assert.equal(normalizeGroup('improvised'), null, 'pack grant proficiencies:["improvised"] is not a group the proficiency resolver understands');
const iwm = pack('Improvised Weapon Mastery').system.abilityMeta;
assert.ok(iwm.ruleNotes.every((r) => r.gmEnforced === true), 'pack labels +1d6 and the feat/talent interaction as GM-enforced notes, not automation');
const files = fs.readdirSync(`${root}/scripts`, { recursive: true }).filter((f) => f.endsWith('.js') && !f.startsWith('dev/')).map((f) => `${root}/scripts/${f}`);
const readers = (re, except) => files.filter((f) => !except.test(f) && re.test(fs.readFileSync(f, 'utf8'))).map((f) => f.slice(root.length + 1));
assert.deepEqual(readers(/'extra-damage-dice'|"extra-damage-dice"/, /normalization-hooks|combat-target-effect-adapter/), [], 'no consumer applies a fixed extra-damage die on hit');
ok('Improvised Weapon Mastery: +1d6 on hit and treat-as-Simple have no executing consumer (BLOCKED_ENGINE_CONTRACT)');

// ---- 5. Deep Sight: display-only note; nothing reads IGNORE_CONCEALMENT
assert.deepEqual(readers(/IGNORE_CONCEALMENT/, /rule-definitions|rule-enum|^$/).filter((f) => !/data\/authority/.test(f)), [], 'nothing consumes IGNORE_CONCEALMENT');
const dsNote = pack('Deep Sight').system.abilityMeta.conditionNotes[0];
assert.equal(dsNote.severity, 'info');
ok('Deep Sight: SENSE_GRANT / IGNORE_CONCEALMENT are display notes only; concealment is a caller-declared miss chance');

// ---- 6. Sensor Link: action listed as executable but nothing executes it; +2 mutual Perception has no Skill Engine contract
assert.deepEqual(readers(/sensorBroadcast/, /droid-combat-action-adapter/), [], 'no executor for resolutionMode sensorBroadcast');
assert.deepEqual(readers(/mutualSensorLinkPerceptionBonus/, /droid-combat-/), [], 'nothing applies the +2 mutual Perception bonus to a skill check');
ok('Sensor Link: broadcast/+2 are unexecuted declarations (BLOCKED_ENGINE_CONTRACT; adapter claims executable:true)');

console.log(`# ${n} evidence groups passed`);
