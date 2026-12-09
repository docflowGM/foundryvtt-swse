// Skill Engine hard cutover, stage 4a: talent, grapple, reaction, Atlas and weapon-mount skill checks are canonical skill checks.
// They call rollSkill / rollSkillWithConfig (permission gate, typed ledger, roll-time bonuses, Force Points, rerolls and the final
// result apply once) instead of rolling `1d20 + <skill total>` themselves or calling the retired SWSERoll.rollSkill wrapper.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
let checks = 0;
const ok = (name) => { checks++; console.log(`ok - ${name}`); };

// 1. rollSkill offers a caller-owned keep-better (one check, two d20s) and names the caller on the card
const skills = read('scripts/rolls/skills.js');
assert.match(skills, /const keepBetterSource = skillCheckMode === 'roll' && typeof options\?\.keepBetterSource === 'string'/);
assert.match(skills, /\.\.\.\(keepBetterSource \? \{ baseDice: '2d20kh1' \} : \{\}\)/, 'keep-better uses the RollCore keep-higher primitive');
assert.match(skills, /flavor: `\$\{sourcePrefix\}\$\{flavor\}`/);
assert.match(skills, /rollSkill\(actor, skillKey, \{ \.\.\.options, \.\.\.chosen,/, 'rollSkillWithConfig keeps the caller options (DC, Skill Use, source)');
ok('rollSkill: keep-better and source naming; the dialog path keeps caller options');

// 2. Talent skill checks go through rollSkill; no raw `1d20 + <skill total>` remains for them
const forceAdept = read('scripts/engine/talent/force-adept-talent-actions.js');
assert.match(forceAdept, /async function rollTalentSkill\(actor, skillKey, title/);
assert.match(forceAdept, /return \(await rollTalentSkill\(actor, 'persuasion', title, \{ dc \}\)\)\?\.roll \?\? null;/);
assert.match(forceAdept, /const result = await rollTalentSkill\(actor, 'useTheForce', title, \{ dc, keepBetter \}\);/);
assert.doesNotMatch(forceAdept, /function (useTheForceTotal|persuasionTotal|skillTotal)\(/, 'the raw skill-total readers are gone');
assert.doesNotMatch(forceAdept, /closed-mind\.sample/, "Closed Mind no longer rolls the defender's own Use the Force as a stand-in for the attacker's roll");
// every contracted Force Point use refunds when the check was blocked
const guards = forceAdept.match(/if \(!result\) return null;/g) ?? [];
assert.equal(guards.length, 7, 'each rollUseTheForce caller stops (and refunds a contracted Force Point) when the check was blocked');
ok('Force Adept: Persuasion and Use the Force talent checks are canonical skill checks');

const sith = read('scripts/engine/talent/sith-talent-actions.js');
for (const [title, skill] of [['Dark Healing Field', 'useTheForce'], ['Charm Beast', 'useTheForce'], ['Entreat Beast', 'useTheForce'], ['Wild Sense', 'perception']]) {
  assert.match(sith, new RegExp(`rollTalentSkill\\((actor|target), '${skill}', '${title}'`), `${title} uses the canonical skill check`);
}
assert.doesNotMatch(sith, /function skillTotal\(/);
assert.doesNotMatch(sith, /dark-healing-field'\s*\}\)|wild-sense\.perception|Charm Beast — Use the Force as Persuasion', `1d20/);
// Force-power activation rerolls (Dark Side Adept/Master, Embrace the Dark Side) stay with the Force domain (not converted here)
assert.match(sith, /domain: 'sith-talent\.dark-side-reroll'/);
ok('Sith / Beastwarden talent skill checks are canonical; Force-power activation rerolls stay with the Force domain');

const jedi = read('scripts/engine/talent/jedi-prestige-talent-actions.js');
assert.match(jedi, /const kept = await rollSkill\(actor, skillKey, \{ sourceName: title, resultConsumer: title, keepBetterSource: title, sourceElement \}\);/);
assert.doesNotMatch(jedi, /RollEngine\.safeRoll\(`1d20 \+ \$\{total\}`\)/);
ok('Jedi keep-better talents (Difficult to Sense, Scholarly Knowledge) are one canonical check with two d20s');

// 3. SWSERoll.rollSkill is retired; its callers use the canonical entry
assert.equal(read('scripts/combat/rolls/enhanced-rolls.js').includes('static async rollSkill('), false);
const grapple = read('scripts/combat/systems/grappling-system.js');
assert.match(grapple, /static async _rollSkillCheck\(actor, skillKey, \{ showDialog = true, \.\.\.options \} = \{\}\)/);
assert.match(grapple, /return showDialog \? rollSkillWithConfig\(actor, skillKey, rollOptions\) : rollSkill\(actor, skillKey, rollOptions\);/);
assert.equal((grapple.match(/this\._rollSkillCheck\(escaper, 'acrobatics'/g) ?? []).length, 2);
const reactions = read('scripts/engine/combat/reactions/reaction-registry.js');
assert.equal((reactions.match(/await rollSkill\(defender, "useTheForce", \{ sourceName: "(Block|Deflect)", resultConsumer: "\1" \}\)/g) ?? []).length, 2);
assert.match(reactions, /title: "Block Not Rolled"/, 'a blocked check is not reported as an attempted Block');
const atlas = read('scripts/ui/shell/AtlasSurfaceController.js');
assert.match(atlas, /await rollSkill\(this\.actor, resolvedSkill, \{ dc: resolvedDc, sourceName:/);
assert.doesNotMatch(atlas, /new Roll\('1d20'\)/, 'no unmodified 1d20 fallback');
const mount = read('scripts/engine/combat/fire-state-store.js');
assert.match(mount, /return dialog \? rollSkillWithConfig\(a, skill, opts\) : rollSkill\(a, skill, opts\);/);
for (const [file, src] of [['grappling-system', grapple], ['reaction-registry', reactions], ['AtlasSurfaceController', atlas], ['fire-state-store', mount]]) {
  assert.doesNotMatch(src, /SWSERoll\??\.rollSkill\(/, `${file}: no call to the retired wrapper`);
}
ok('grapple escape, Block/Deflect, Atlas research and weapon mount call the canonical skill check');

console.log(`skill-engine-cutover-stage4a-consumers OK (${checks})`);
