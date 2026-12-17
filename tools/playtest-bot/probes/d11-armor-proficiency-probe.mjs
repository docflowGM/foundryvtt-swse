#!/usr/bin/env node
/**
 * Evidence probe for defect candidate D-11 (read-only; changes nothing).
 *
 *   node tools/playtest-bot/probes/d11-armor-proficiency-probe.mjs
 *
 * Found by the offline level-up chain: a level-2 Jedi without Armor Proficiency (Light) was offered and took Armor
 * Proficiency (Medium), whose own prerequisite (pack data and data/canonical/feats.json) is Armor Proficiency (Light).
 * Root cause: PrerequisiteChecker collects EVERY owned feat name as a possible armor-proficiency label and
 * _normalizeArmorProficiencyTarget matches bare substrings, so "Weapon Proficiency (Lightsabers)" (every Jedi) and
 * "Lightning Reflexes" read as light-armor proficiency, and "Weapon Proficiency (Heavy Weapons)" as heavy.
 */
import { readFileSync } from 'node:fs';
import { installOfflineEnvironment } from '../offline/offline-env.mjs';

await installOfflineEnvironment({ quiet: true });
const { PrerequisiteChecker } = await import('../../../scripts/data/prerequisite-checker.js');
const { AbilityEngine } = await import('../../../scripts/engine/abilities/AbilityEngine.js');

const feats = readFileSync(new URL('../../../packs/feats.db', import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const feat = (name) => feats.find((f) => f.name === name);
const actorWith = (featNames) => ({
  id: 'd11-probe', name: 'Probe', type: 'character', flags: {}, system: { level: 1, attributes: {}, skills: {} },
  items: [{ type: 'class', name: 'Jedi', system: { level: 1 } }, ...featNames.map((name) => ({ type: 'feat', name, system: {} }))],
  getFlag() { return undefined; }
});

const labels = {};
for (const label of ['Weapon Proficiency (Lightsabers)', 'Lightning Reflexes', 'Weapon Proficiency (Heavy Weapons)', 'Armor Proficiency (Light)']) {
  labels[label] = { readAs: PrerequisiteChecker._normalizeArmorProficiencyTarget(label) || null, coversLight: PrerequisiteChecker._armorProficiencyCovers(label, 'light'), coversMedium: PrerequisiteChecker._armorProficiencyCovers(label, 'medium') };
}
const evaluate = (owned, target) => {
  const a = AbilityEngine.evaluateAcquisition(actorWith(owned), feat(target), {}) || {};
  return { owned, target, prerequisiteText: feat(target)?.system?.prerequisite ?? null, legal: a.legal ?? null, missing: a.missingPrereqs ?? [] };
};
process.stdout.write(`${JSON.stringify({
  finding: 'D-11',
  labelMatching: labels,
  acquisition: [
    evaluate(['Force Sensitivity', 'Weapon Proficiency (Lightsabers)', 'Weapon Proficiency (Simple Weapons)'], 'Armor Proficiency (Medium)'),
    evaluate(['Force Sensitivity', 'Weapon Proficiency (Simple Weapons)'], 'Armor Proficiency (Medium)'),
    evaluate(['Weapon Proficiency (Heavy Weapons)'], 'Armor Proficiency (Heavy)')
  ]
}, null, 2)}\n`);
