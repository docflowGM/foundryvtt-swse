// F04 (prerequisites / eligibility / training) evidence test. Offline, data-only: no new runtime, no engine call.
// Pins (a) the four matrix-F04 training feats' printed rules vs their declarations, (b) owner rulings that the Shield Surge data link
// is NOT compiled into the static prerequisite grammar and Cyborg Hybrid is NOT substituted for "cyborg", (c) the Starship Tactics
// canonical clause that the production description still omits, (d) that the Mandalorian Will Defense bonus is not falsely declared.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const canon = read('../data/canonical/feats.json');
const matrix = read('../data/audits/feat-scope/mechanical-family-matrix.json');
const prereqIndex = read('../data/generated/canonical-prerequisite-index.json');

const id = (name) => {
  const hits = canon.identities.filter((i) => i.displayName === name);
  assert.equal(hits.length, 1, `${name}: exactly one canonical identity`);
  return hits[0];
};
const content = (name) => id(name).certifiedPublications[0].content;
const rules = (name) => id(name).production.legacySystemCapture.abilityMeta.rules ?? [];
const rule = (name, pred) => rules(name).find(pred);

// ---- matrix membership (no inflated counts) ----
const f04 = matrix.effects.filter((e) => e.family === 'F04');
assert.deepEqual(f04.map((e) => e.feat).sort(), ['Mandalorian Training', 'Rebel Military Training', 'Separatist Military Training', 'Stava Training']);
assert.equal(matrix.families.F04.effects, 4);

// ---- Separatist Military Training: +1 circumstance, one attack, adjacent ally (declared) ----
assert.equal(content('Separatist Military Training').canonicalPrerequisites, 'None.');
{
  const r = rule('Separatist Military Training', (x) => x.option === 'separatistMilitaryTraining');
  assert.equal(r.attackModifier, 1, 'printed +1, not +2');
  assert.deepEqual(r.requiresContextFlags, ['allyAdjacent'], 'adjacency is a declared context flag');
}

// ---- Mandalorian Training: prerequisite Charging Fire, +2 attack; Will Defense bonus must NOT be falsely declared ----
assert.equal(content('Mandalorian Training').canonicalPrerequisites, 'Charging Fire.');
{
  const r = rule('Mandalorian Training', (x) => x.id === 'mandalorianTrainingChargingFire');
  assert.equal(r.attackModifier, 2);
  assert.equal(r.requiresOption, 'chargingFire');
  assert.equal(r.defenseModifier, undefined, 'no Will Defense declaration without an executor (ECG-016 part A: defenseModifier is forwarded, never applied)');
  assert.ok(content('Mandalorian Training').canonicalRulesShape.some((s) => /\+2 morale Will Defense/.test(s)), 'printed Will bonus is recorded as unimplemented');
}

// ---- Rebel Military Training: prerequisite Running Attack; +2 dodge Reflex until start of next turn (declared, not applied: ECG-016) ----
assert.equal(content('Rebel Military Training').canonicalPrerequisites, 'Running Attack.');
{
  const r = rule('Rebel Military Training', (x) => x.option === 'rebelMilitaryTraining');
  assert.deepEqual(r.defenseModifier, { target: 'defense.reflex', type: 'dodge', value: 2, duration: 'untilStartOfNextTurn' });
  assert.equal(r.requiresOption, 'runningAttack');
}

// ---- Stava Training: prerequisites; grapple size +1 and charge grab declared; light/no-armor clause still undeclared ----
assert.equal(content('Stava Training').canonicalPrerequisites, 'Martial Arts I, Running Attack.');
{
  assert.equal(rule('Stava Training', (x) => x.type === 'GRAPPLE_SIZE_CATEGORY_BONUS').value, 1);
  const r = rule('Stava Training', (x) => x.option === 'stavaTrainingChargeGrab');
  assert.equal(r.targetEffectsOnHit[0].type, 'IMMEDIATE_GRAB');
  assert.equal(JSON.stringify(rules('Stava Training')).includes('armor'), false, 'light/no-armor requirement is not declared (ECG-024 dependency)');
}

// ---- Shield Surge: owner ruling. Printed prerequisite includes the data link; it is not compiled; Cyborg Hybrid is not "cyborg" ----
{
  const c = content('Shield Surge');
  assert.match(c.canonicalPrerequisites, /^Droid or cyborg with scomp link or similar direct data link with the vehicle, trained in Mechanics\.$/);
  const entry = Object.values(prereqIndex.entries).find((e) => e.name === 'Shield Surge' && e.domain === 'feat');
  assert.equal(entry.state, 'UNRESOLVED', 'the data-link prerequisite stays explicitly unresolved, not compiled');
  assert.equal(entry.structure, null);
  const cap = id('Shield Surge').production.legacySystemCapture.prerequisites;
  assert.match(cap, /Cyborg Hybrid/, 'production capture still reads "Cyborg Hybrid" (recorded discrepancy; not authority)');
  assert.doesNotMatch(c.canonicalPrerequisites, /hybrid/i, 'canonical printed prerequisite says cyborg, not Cyborg Hybrid');
  assert.equal(rules('Shield Surge').some((r) => /prereq/i.test(JSON.stringify(r))), false);
}

// ---- Starship Tactics: owner-approved correction (2026-12-14, AUD-RQ-FEA-023) applied to the production capture ----
{
  const c = content('Starship Tactics');
  assert.ok(c.canonicalRulesShape.some((s) => /permanently increases/.test(s) && /number of Starship Tactics feats possessed/.test(s)));
  assert.equal(c.status, 'DESCRIPTION_ERROR');
  assert.equal(c.canonicalPrerequisites, 'Vehicular Combat, trained in the Pilot skill.');
  const cap = id('Starship Tactics').production.legacySystemCapture;
  assert.match(cap.special, /permanently increases/i, 'the permanent-Wisdom clause is restored');
  assert.doesNotMatch(cap.benefit + cap.special + cap.description, /Gunnery Specialist/, 'the misplaced Gunnery Specialist restriction is removed (it belongs to Gunnery Specialist\'s own identity)');
  // #1205 owns the page correction through the certified publication (the legacy capture keeps its historical page); the shipped pack record carries p.20
  const shipped = fs.readFileSync(new URL('../packs/feats.db', import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).find((d) => d.name === 'Starship Tactics');
  assert.equal(shipped.system.page, 20, 'printed page corrected (Starships of the Galaxy p.20) in the shipped pack record');
}

// ---- Gunnery Specialist prerequisite substitution: certified printed rule; satisfies Starship Tactics prerequisites ----
{
  const c = content('Gunnery Specialist');
  assert.ok(c.canonicalRulesShape.includes('This feat satisfies Starship Tactics prerequisites.'));
  assert.ok(c.canonicalRulesShape.some((s) => /limited to \[gunner\] maneuvers/.test(s)));
}

console.log('feat-f04-prerequisites-eligibility-evidence: OK');
