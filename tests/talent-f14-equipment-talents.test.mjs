// F14 (equipment / armor / weapon-item talents) effect-level evidence, 2026-12-11. For each talent: the printed benefit still ships in the pack
// (canonical accuracy), and the runtime reality is asserted so no document can claim automation that does not exist (no false automation, no
// conflicting handler). Gap assertions FAIL when an engine owner adds the consumer, forcing a re-review (evidence, not endorsement).
// Real behavior of the armor-specialist talents is proven in tests/talent-f14-armor-talents.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const talents = fs.readFileSync('packs/talents.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const T = (n, re) => { const r = talents.find((d) => d.name === n && (!re || re.test(d.system.benefit ?? ''))); assert.ok(r, `pack talent ${n}`); return r; };
const walk = (d, out = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, out); else if (p.endsWith('.js')) out.push(p); } return out; };
const files = walk('scripts').map((f) => [f, fs.readFileSync(f, 'utf8')]);
// production readers of a talent NAME outside identity/suggestion/prerequisite/progression data (these never execute the benefit)
const IDENT = /\/data\/|suggestion|progression|prerequisite|TalentNormalizerEngine|mentor|class-tag|capability|icon/;
const readers = (name) => files.filter(([f, s]) => !IDENT.test(f) && (s.includes(`'${name}'`) || s.includes(`"${name}"`))).map(([f]) => f);

// ---- Section 1: printed text present (standard 1) ----
const PRINT = {
  'Weapons Power Surge': /Once per encounter, as a free action.*1 or 2 damage dice.*-1 step on the condition track for each die/,
  'Armored Spacer': /armored spacesuits as if you had the Armor Proficiency \(heavy\)/,
  'Quick Modifications': /Field-Created Weapon.*Tech Specialist/,
  'Hidden Weapons': /flat-footed against you.*move action.*Quick Draw.*swift action/s,
  'Shield Gauntlet Redirect': /immediate ranged attack against another target within 6 squares/,
  'Prepared Explosive': /Burst radius of the Explosive become Difficult Terrain/,
  'Improved Armored Defense': /Heroic Level plus one-half your Armor bonus/,
  'Jet Pack Withdraw': /Once per encounter, as a reaction when an opponent moves adjacent/,
  'Juggernaut': /does not reduce your Speed or the distance you can move while Running/,
  'Quick Cuffs': /bind one of the target's arms.*-2 to attack rolls and Reflex Defense/,
  'Cortosis Gauntlet Block': /use the Block talent, even when not armed with a lightsaber/,
  'Breaching Explosive': /ignore the Damage Threshold of doors and walls/,
  "Vahl's Brand": /additional damage you deal with an empowered weapon.*fire damage/,
  'Only the Finest': /Black Market.*without increasing the base value/,
  'Custom Model': /one modification granted by the Tech Specialist Feat/,
  'Burning Assault': /expend one of your jet pack.s charges.*flame thrower/,
  'Black Market Buyer': /automatically succeed/,
  'Transfer Essence': /dark side spirit/,
  'Bigger Bang': /additional die of damage/,
  'Extreme Explosion': /increase the blast radius of any mines or explosives by 1 square/,
  'Lightsaber Throw': /hurl a lightsaber as a standard action/,
  'Connections': /level x 1,000 credits/,
  'Seize Object': /Disarm attack, with a \+10 bonus/,
  'Second Skin': /Armor bonus to your Reflex Defense and Equipment bonus to your Fortitude Defense each increases by \+1/,
  'Disarm and Engage': /immediate free attack with the disarmed weapon at a -5 penalty/,
  'Improved Trajectory': /increase your fly speed by 2 squares when using a jet pack/
};
for (const [n, re] of Object.entries(PRINT)) assert.match(T(n).system.benefit.replace(/\s+/g, ' '), re, `${n}: printed benefit ships`);
assert.equal(Object.keys(PRINT).length, 26, '26 distinct names (Armor Mastery has two printed rules, covered below): 27 crosswalk talents');
assert.match(T('Armor Mastery', /maximum Dexterity/).system.benefit, /maximum Dexterity bonus of your Armor improves by \+1/);
assert.match(T('Armor Mastery', /heroic level plus one-half/i).system.benefit, /counts as both the Armored Defense and Improved Armored Defense/);

// ---- Section 2: AUTOMATED through an existing authority (behavior in talent-f14-armor-talents.test.mjs) ----
const dc = fs.readFileSync('scripts/actors/derived/defense-calculator.js', 'utf8');
const me = fs.readFileSync('scripts/engine/effects/modifiers/ModifierEngine.js', 'utf8');
for (const n of ['Second Skin', 'Improved Armored Defense', 'Armored Spacer']) assert.ok(dc.includes(`'${n}'`), `${n}: DefenseCalculator consumer`);
assert.ok(me.includes("hasNamedTalent('Second Skin')"), 'ModifierEngine consumer (Armor Mastery max-Dex / Second Skin)');
// SPD-RD-001: Juggernaut's movement effect is consumed by the single movement resolver (armor restriction negated while proficient).
const mr = fs.readFileSync('scripts/engine/encumbrance/movement-resolver.js', 'utf8');
assert.ok(/=== 'juggernaut'/.test(mr) && /actorHasArmorProficiencyForArmor\(actor, armor\) && hasJuggernaut\(actor\)/.test(mr), 'movement resolver consumes Juggernaut (proficient only)');
// No second implementation in the feat/talent layer (single application): the talent module only carries descriptive entries.
const tal = fs.readFileSync('scripts/engine/talent/talents.js', 'utf8');
for (const n of ['Second Skin', 'Juggernaut', 'Armor Mastery', 'Improved Armored Defense']) {
  const m = tal.match(new RegExp(`'${n}': \\{\\s+effects: \\[\\],`));
  assert.ok(m, `${n}: TALENT_EFFECTS entry carries no ActiveEffect (no double application)`);
}
// Armor Mastery (Imperial Knight, Legacy Era CG): reference-only carrier, the defense math runs in DefenseCalculator (hasKnightArmorMastery).
assert.ok(/hasKnightArmorMastery/.test(dc));
assert.equal(T('Armor Mastery', /heroic level plus one-half/i).system.abilityMeta.rules[0].type, 'RUNTIME_CONTEXT_REFERENCE');

// ---- Section 3: runtime handlers that exist (verified reading, not claimed beyond what they do) ----
const lst = fs.readFileSync('scripts/engine/talent/lightsaber-talent-actions.js', 'utf8');
// Lightsaber Throw: prompt + card; the thrown attack itself is an ordinary attack roll; the swift pull-back is a real DC 20 Use the Force check through the roller.
assert.ok(/source: 'lightsaber-throw-pullback'/.test(lst) && /dc: 20/.test(lst), 'Lightsaber Throw pull-back rolls DC 20 Use the Force');
assert.ok(/may throw a lightsaber as a Standard Action using normal thrown-weapon range penalties/.test(lst), 'card states availability, not an applied attack');
// Cortosis Gauntlet Block: DECLARED_CONTEXT checkbox (wearing is not verified) + the deactivation rider is card text only.
assert.ok(/I am using a Cortosis Gauntlet for Block/.test(lst) && /reactionWeaponFor\(actor, 'block', \{ skip: choice\.cortosis === true \}\)/.test(lst), 'declared gauntlet skips the lightsaber requirement');
assert.ok(!/deactivate\w*\s*\(|setActive|lightsaberActive\s*[:=]/.test(lst.slice(lst.indexOf('static async promptBlock'), lst.indexOf('static async promptBlock') + 6000)), 'nothing deactivates the attacking lightsaber (rider is text)');

// ---- Section 4: no runtime handler exists (records only; manual or blocked) ----
const NONE = ['Weapons Power Surge', 'Quick Modifications', 'Hidden Weapons', 'Shield Gauntlet Redirect', 'Prepared Explosive', 'Jet Pack Withdraw', 'Quick Cuffs', 'Breaching Explosive', "Vahl's Brand", 'Only the Finest', 'Custom Model', 'Burning Assault', 'Black Market Buyer', 'Transfer Essence', 'Bigger Bang', 'Extreme Explosion', 'Connections', 'Seize Object', 'Disarm and Engage', 'Improved Trajectory'];
for (const n of NONE) assert.deepEqual(readers(n), [], `${n}: no production handler reads this talent (no false automation, no conflicting code)`);
// the pack records carry no executable carrier either (nothing to double-apply)
for (const n of NONE) { const r = T(n).system; assert.deepEqual(r.abilityMeta?.rules ?? [], [], `${n}: no rules carrier`); assert.deepEqual((r.abilityMeta?.combatActions ?? []).filter((a) => a.automation), [], `${n}: no automated action`); }

// ---- Section 5: engine dependencies the BLOCKED talents wait on (evidence) ----
// Armored Spacer ACP: the Armor Check Penalty resolver has no suit awareness (proven behaviorally in talent-f14-armor-talents).
assert.ok(!/Armored Spacer/.test(fs.readFileSync('scripts/items/armor-data-resolver.js', 'utf8')));
// Vahl's Brand: the Empower Weapon extra die is an untyped formula term (no per-term damage type), so "additional damage is fire" has no carrier.
const dice = fs.readFileSync('scripts/engine/combat/damage-item-dice-contributions.js', 'utf8');
assert.ok(/return firstWeaponDamageDieFormula\(weapon\);/.test(dice) && !/damageType/.test(dice.slice(dice.indexOf('export function forceItemExtraDamageFormula'), dice.indexOf('function targetActorFromDamageContext'))), 'Empower Weapon extra die is an untyped formula string');
// Jet pack, field-created weapon, improvised device, black-market flow: no item/runtime model exists in scripts/.
for (const re of [/jet.?pack.?charge/i, /field.?created.?weapon/i, /improvised.?device/i]) {
  assert.deepEqual(files.filter(([f, s]) => !IDENT.test(f) && !/\/engine\/(feats?|talent)\//.test(f) && re.test(s)).map(([f]) => f).filter((f) => !/store|equipment|inventory|economy|restricted/i.test(f)), [], `no runtime model for ${re} (jet pack charges, Field-Created Weapon builder, Improvised Device builder)`);
}
console.log('talent-f14-equipment-talents OK');
