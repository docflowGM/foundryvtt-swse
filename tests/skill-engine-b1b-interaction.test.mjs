// Skill Engine V2 Stage B1b — representative SkillEffect declarations (feat, talent, species, equipment) and their data parity.
// The staged SkillInteraction / SkillCheck contract modules were retired on 2026-12-09 (owner architecture ruling); see
// docs/audits/skill-engine-v2-stage-a-architecture.md K.2a for where their requirements now live.
// Owner Stage B1 review (2026-12-08). Pure unit tests; non-mutating; no actor documents.
import assert from 'node:assert/strict';
import { preMigrationText } from '../tools/lib/pre-migration-view.mjs';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import { REPRESENTATIVE_DECLARATIONS } from './fixtures/skill-engine/representative-declarations.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };

const S = await import('/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-effect-schema.js');

let n = 0;
const t = (name, fn) => { fn(); n++; };
// ---- Representative declarations: one per source type, all valid SkillEffect v1 ------------------------------------------
t('representative feat, talent, species and equipment declarations validate', () => {
  const types = REPRESENTATIVE_DECLARATIONS.map(d => d.source.documentType).sort();
  assert.deepEqual(types, ['equipment', 'feat', 'species', 'talent']);
  assert.deepEqual(S.validateSkillEffects(REPRESENTATIVE_DECLARATIONS), { valid: true, errors: [] });
});

t('fixture values match their repository records (data parity, not rules certification)', () => {
  const rec = (file, id) => preMigrationText(fs.readFileSync(file, 'utf8')).split('\n').filter(Boolean).map(l => JSON.parse(l)).find(r => r._id === id);
  const feat = rec('packs/feats.db', '0053d97632b02e4a');
  // Phase 5C (#1191) moved the bonus into a TEAM_FEAT_SKILL_BONUS rule (+3 base, +1 per ally, max +7 total)
  const b = feat.system.abilityMeta.rules.find(r => r.id === REPRESENTATIVE_DECLARATIONS[0].source.ruleId);
  assert.deepEqual([b.skillKeys[0], b.bonusType, b.baseValue, b.perMatchingAllyWithinRange, b.maxValue - b.baseValue],
    ['perception', 'competence', 3, REPRESENTATIVE_DECLARATIONS[0].scaling.per, REPRESENTATIVE_DECLARATIONS[0].scaling.max]);
  assert.match(rec('packs/talents.db', '073115894cad8cf9').system.benefit, /reroll any Stealth check, but the result of the reroll must be accepted/);
  const trait = rec('packs/species.db', 'species-advozse').system.canonicalTraits.find(x => x.id === 'heightened-awareness');
  assert.deepEqual([trait.rules[0].id, trait.rules[0].outcome, trait.rules[0].triggeredBy.skillId], ['heightened-awareness-rule-0', 'mustAccept', 'perception']);
  const hook = rec('packs/equipment-security.db', 'detect-aural-amplifier').system.skillHooks.find(h => h.useKey === 'listen');
  assert.deepEqual([hook.skill, hook.bonus.type, hook.bonus.value, hook.bonus.requiresEquipped], ['perception', 'equipment', 5, true]);
});

t('no source type is identified by display name: every fixture identity is its record id', () => {
  for (const d of REPRESENTATIVE_DECLARATIONS) assert.ok(!/\s|[A-Z]/.test(d.source.identity), `${d.source.identity} is an id, not a name`);
});

console.log(`skill-engine B1b representative declarations OK (${n})`);
