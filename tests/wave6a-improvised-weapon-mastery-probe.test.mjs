// Wave 6A probe (test-only): Improvised Weapon Mastery (Unknown Regions p.27). Printed: improvised weapons count as simple weapons (no penalty, usable with
// simple-weapon feats and talents) and deal an additional 1d6 damage on a hit. Prerequisite: Weapon Proficiency (simple weapons).
// The pack record declares only a `grants` weapon proficiency "improvised"; the treat-as-simple override and the +1d6 hit rider are injected at createItem by
// unknown-regions-weapon-feat-normalization-hooks.js. This probe does NOT import the hook module: it has no production importer (census: orphan-unreferenced), so the Hooks.on registration never runs in the system, and a test-only import would trip the architecture ratchet (testOnlyRuntimeModules). It pins the pack carrier split and the hook source text, and records that the hook is unregistered.
// It does NOT certify the feat: no combat-resolution assertion is made here (see docs/audits/wave6a-f03-f09-armor-defense-audit-2026-12-15.md, 2.4).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const pack = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const rec = pack.find((d) => d.name === 'Improvised Weapon Mastery');
const am = rec.system.abilityMeta;
assert.deepEqual(am.grants.map((g) => [g.category, g.proficiencyType, g.proficiencies]), [['PROFICIENCY', 'weapon', ['improvised']]], 'pack declares only the proficiency grant');
assert.equal(am.rules, undefined, 'pack declares no rules: the +1d6 and the treat-as-simple override live only in the hook');

const HOOK = 'scripts/engine/feats/unknown-regions-weapon-feat-normalization-hooks.js';
const src = fs.readFileSync(HOOK, 'utf8');
for (const needle of ['WEAPON_PROPERTY_OVERRIDE', "'proficiency'", "'simple'", 'HIT_RIDER', 'extra-damage-dice', '1d6', 'improvised', 'Improvised Weapon Mastery']) {
  assert.ok(src.includes(needle), `hook source still contains ${needle}`);
}

// Dead-hook finding: no production file imports or registers the hook module.
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f, out); else if (/\.m?js$/.test(e.name)) out.push(f);
  }
  return out;
}
const importers = [...walk('scripts'), 'index.js'].filter((f) => f !== HOOK && fs.existsSync(f) && fs.readFileSync(f, 'utf8').includes('weapon-feat-normalization-hooks'));
assert.deepEqual(importers, [], 'FINDING: the Improvised Weapon Mastery hook has no production importer, so its createItem rules are never injected at runtime. If this assertion starts failing the hook was wired: replace this probe with a behavioural one.');
console.log('wave6a Improvised Weapon Mastery probe OK');
