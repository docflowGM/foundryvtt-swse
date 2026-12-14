// Owner-authorized source corrections (2026-12-11):
//  - Starship Tactics (Starships of the Galaxy p.20): printed permanent-Wisdom-increase clause restored; the Gunnery Specialist
//    restriction (Clone Wars Campaign Guide p.31) removed from this feat's text; maneuver-count / repeatable / minimum-1 text preserved.
//  - Make a Break for It (Scum and Villainy p.16): the action card is a swift action, not a move action (TCA-04).
// Gunnery Specialist's own restriction is untouched here (AUD-RQ-EEW-002 stays open).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jl = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
let n = 0; const ok = (m) => console.log(`ok - ${++n} ${m}`);

const feats = jl('packs/feats.db');
const st = feats.find((f) => f.name === 'Starship Tactics');
const gs = feats.find((f) => f.name === 'Gunnery Specialist');
const flat = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

assert.equal(st.system.source, 'Starships of the Galaxy'); assert.equal(st.system.sourcebook, 'Starships of the Galaxy'); assert.equal(st.system.page, 20);
ok('Starship Tactics is attributed to Starships of the Galaxy p.20');

for (const text of [st.system.special, flat(st.system.description)]) {
  assert.match(text, /If your Wisdom modifier permanently increases, you immediately gain a number of Starship Maneuvers equal to the number of Starship Tactics Feats you have taken\./);
  assert.doesNotMatch(text, /Gunnery Specialist|\[\s*Gunner/);
}
ok('permanent-Wisdom-increase clause restored; no Gunnery Specialist restriction in special or description');

assert.match(st.system.benefit, /1 \+ your Wisdom modifier \(minimum 1\)/); assert.match(st.system.benefit, /add the same Starship Maneuver more than once/);
assert.match(st.system.special, /take this Feat more than once/); assert.match(st.system.special, /new Starship Maneuvers equal to 1 \+ your Wisdom modifier \(minimum 1\)/);
assert.equal(st.system.prerequisites, 'Vehicular Combat, Trained in Pilot');
ok('maneuver selection, repeatable and minimum-1 text and prerequisites preserved');

assert.match(gs.system.special, /Starship Tactics/); assert.match(gs.system.special, /\[Gunner \] Maneuvers/); assert.equal(gs.system.page, 31);
ok("Gunnery Specialist's own text (Clone Wars Campaign Guide p.31) is unchanged");

const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/feat-catalog.json'), 'utf8')).find((f) => f.name === 'Starship Tactics');
assert.deepEqual(cat.system, st.system); ok('generated catalog matches the pack');

const talents = jl('packs/talents.db');
const mb = talents.find((t) => t.name === 'Make a Break for It');
assert.equal(mb.system.abilityMeta.combatActions.length, 1);
const act = mb.system.abilityMeta.combatActions[0];
assert.equal(act.actionType, 'swift'); assert.equal(act.manualResolution, true); assert.equal(act.cost, 1); assert.equal(act.id, 'make-a-break-for-it');
assert.match(mb.system.benefit, /as a swift action/); assert.ok(mb.system.tags.includes('swift_action'));
assert.equal(mb.system.prerequisites, 'Spacehound, Stellar Warrior');
ok('Make a Break for It action card is swift; remaining metadata and text unchanged');

assert.equal(talents.filter((t) => t.system?.abilityMeta?.combatActions?.some((a) => a.id === 'make-a-break-for-it')).length, 1);
ok('no other talent record carries the card');
console.log(`# ${n} passed`);
