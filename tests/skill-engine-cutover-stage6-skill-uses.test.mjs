// Skill Engine hard cutover, stage 6: the Skill Use records carry their source DC and action time faithfully, and only a fixed DC reaches
// the skill check as its DC. Source text: data/extraskilluses.json. Runtime records: packs/extraskilluses.db (reconciled in place by
// tools/skill-engine/reconcile-extra-skill-uses.mjs; the populator's first-number DC extraction gave opposed checks false fixed DCs).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import { reconcileExtraSkillUses, reconcileDcFields } from '../tools/skill-engine/reconcile-extra-skill-uses.mjs';

globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.utils.randomID ??= () => Math.random().toString(36).slice(2, 10);
globalThis.ui = globalThis.ui ?? { notifications: { warn: () => {}, info: () => {}, error: () => {} } };

let checks = 0;
const ok = (name) => { checks++; console.log(`ok - ${name}`); };
const root = new URL('../', import.meta.url);
const pack = fs.readFileSync(new URL('packs/extraskilluses.db', root), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const source = JSON.parse(fs.readFileSync(new URL('data/extraskilluses.json', root), 'utf8'));
const bySource = new Map(source.map((e) => [e.application, e]));

// 1. The pack is reconciled with its source text (the tool would change nothing)
{
  const packText = fs.readFileSync(new URL('packs/extraskilluses.db', root), 'utf8');
  const result = reconcileExtraSkillUses({ packText, source });
  assert.equal(result.text, packText, 'run tools/skill-engine/reconcile-extra-skill-uses.mjs --write');
  assert.equal(result.records, 145, '138 reconciled records + 7 published applications added 2026-12-09');
  assert.deepEqual(result.sourceOnly, ['Situational modifiers', 'Saber Lock (Requires Block Talent)']);
  ok('extraskilluses pack reconciled with data/extraskilluses.json (145 records; 2 source-only entries recorded)');
}

// 2. Field rules: a number is a fixed DC; any other wording has no fixed DC and is carried verbatim
{
  assert.deepEqual(reconcileDcFields(15), { dc: 15, dcText: undefined });
  assert.deepEqual(reconcileDcFields('20'), { dc: 20, dcText: undefined });
  assert.deepEqual(reconcileDcFields('opposed: target Perception +5'), { dc: null, dcText: 'opposed: target Perception +5' });
  for (const doc of pack) {
    const src = bySource.get(doc.system.application);
    if (typeof src.DC === 'number') { assert.equal(doc.system.dc, src.DC, doc.name); assert.equal(doc.system.dcText, undefined, doc.name); }
    else { assert.equal(doc.system.dc, null, doc.name); assert.equal(doc.system.dcText, String(src.DC).trim(), doc.name); }
    assert.equal(doc.system.time, src.time, `${doc.name}: source action time`);
  }
  assert.equal(pack.filter((d) => d.system.dc != null).length, 65, '64 + Fast Mount or Dismount (DC 20), added 2026-12-09');
  ok('every record: fixed DC only where the source states one number; source DC wording and action time verbatim');
}

// 3. Records that previously carried false fixed DCs no longer pass a number to the check
const { ExtraSkillUseRegistry } = await import('../scripts/utils/extra-skill-use-registry.js');
const { SkillUseFilter } = await import('../scripts/utils/skill-use-filter.js');
const checkDc = (use) => SkillUseFilter._parseDc(use.dc ?? use.DC ?? use.system?.dc ?? use._source?.system?.dc); // rollSkillUseApplication's read
{
  const named = (application) => ExtraSkillUseRegistry._normalize(pack.find((d) => d.system.application === application));
  for (const [application, wording] of [
    ['Pick pocket (standard)', 'opposed: target Perception +5'],
    ['Conceal item on self (standard)', 'size-based'],
    ['Dogfight (standard)', 'opposed Pilot vs Pilot'],
    ['Jump long (DC formula)', 'distance_meters'],
  ]) {
    const use = named(application);
    assert.equal(use.dc, null, `${application}: no fixed DC`);
    assert.ok(String(use.dcText).includes(wording), `${application}: source wording shown`);
    assert.equal(checkDc(use), null, `${application}: the skill check receives no DC`);
    assert.ok(use.time, `${application}: action time label present`);
  }
  const fixed = named('Disable Device — Complex');
  assert.equal(fixed.dc, 25); assert.equal(checkDc(fixed), 25); assert.equal(fixed.dcText, null);
  ok('opposed and variable uses send no false DC to the check; fixed DCs unchanged');
}

// 4. The JSON fallback (used only when the compendium cannot load) applies the same rule
{
  assert.deepEqual(ExtraSkillUseRegistry._dcFields('opposed Perception'), { dc: null, dcText: 'opposed Perception' });
  assert.deepEqual(ExtraSkillUseRegistry._dcFields(15), { dc: 15, dcText: null });
  assert.deepEqual(ExtraSkillUseRegistry._dcFields('20'), { dc: 20, dcText: null });
  for (const e of source) {
    const a = ExtraSkillUseRegistry._dcFields(e.DC); const b = reconcileDcFields(e.DC);
    assert.equal(a.dc, b.dc, e.application); assert.equal(a.dcText, b.dcText ?? null, e.application);
  }
  ok('registry and reconciler agree on every source entry');
}

// 5. The Skill tab shows the source wording where it showed the number (no layout change)
{
  for (const rel of ['templates/actors/character/v2/partials/skills-panel.hbs', 'templates/actors/character/v2-concept/partials/panels/skills-panel.hbs', 'templates/actors/character/v2-concept/partials/tabs/skills-tab.hbs']) {
    assert.match(fs.readFileSync(new URL(rel, root), 'utf8'), /\{\{else if use\.dcText\}\}/, rel);
  }
  assert.match(fs.readFileSync(new URL('scripts/sheets/v2/character-like-sheet.js', root), 'utf8'), /dcText: use\.dcText \?\? null/);
  ok('Skill tab rows display dcText in the existing DC slot');
}

// 6. Knowledge (Core printed p.68, AUD-RQ-SKL-003): each discipline is usable untrained for Common Knowledge (DC 10); Expert Knowledge
//    is trained-only. The seven definitions used to say untrained: false, which refused every untrained Knowledge check.
{
  const { CANONICAL_SKILL_DEFS } = await import('../scripts/utils/skill-normalization.js');
  const { SkillEnforcementEngine } = await import('../scripts/engine/skills/skill-enforcement-engine.js');
  const keys = Object.keys(CANONICAL_SKILL_DEFS).filter((k) => k.startsWith('knowledge'));
  assert.equal(keys.length, 7);
  for (const k of keys) assert.equal(CANONICAL_SKILL_DEFS[k].untrained, true, k);
  const uses = await ExtraSkillUseRegistry._appendKnowledgeCoreUses([], 'knowledgeTechnology', null);
  const common = uses.find((u) => u.key === 'knowledgeTechnology-common-knowledge');
  const expert = uses.find((u) => u.key === 'knowledgeTechnology-expert-knowledge');
  assert.equal(common.dc, 10); assert.equal(checkDc(common), 10);
  assert.equal(expert.dc, null); assert.equal(expert.dcText, '15-25'); assert.equal(checkDc(expert), null, 'a DC range is never sent as DC 15');
  const tactics = (await ExtraSkillUseRegistry._appendKnowledgeCoreUses([], 'knowledgeTactics', null)).find((u) => u.key === 'knowledge-tactics-anticipate-enemy-strategy');
  assert.equal(checkDc(tactics), null, 'Anticipate Enemy Strategy is opposed by Will Defense, not DC 10');
  const untrained = { id: 'a', name: 'Untrained', items: [], system: { skills: { knowledgeTechnology: { trained: false } },
    derived: { skills: { knowledgeTechnology: { trained: false, canUseUntrained: CANONICAL_SKILL_DEFS.knowledgeTechnology.untrained } } } } };
  assert.equal(SkillEnforcementEngine.evaluate({ actor: untrained, skillKey: 'knowledgeTechnology', context: { skillUse: common } }).allowed, true, 'untrained Common Knowledge allowed');
  const refused = SkillEnforcementEngine.evaluate({ actor: untrained, skillKey: 'knowledgeTechnology', context: { skillUse: expert } });
  assert.equal(refused.allowed, false); assert.equal(refused.diagnostics?.blockedBy ?? 'ApplicationRequiresTraining', 'ApplicationRequiresTraining');
  ok('Knowledge: untrained Common Knowledge DC 10 allowed; Expert Knowledge trained-only; ranges and opposed DCs not fixed');
}

// 7. Mechanics (Core Table 4-2, October 2008 errata, master audit 1A / P0-143): trained-only, with the published untrained Aid Another
//    exception. The definition used to say untrained: true. Aid Another's values mirror aid-another-action-adapter.js (DC 10, standard).
{
  const { CANONICAL_SKILL_DEFS } = await import('../scripts/utils/skill-normalization.js');
  const { SkillEnforcementEngine } = await import('../scripts/engine/skills/skill-enforcement-engine.js');
  assert.equal(CANONICAL_SKILL_DEFS.mechanics.untrained, false);
  assert.equal(CANONICAL_SKILL_DEFS.mechanics.untrainedAidAnother, true);
  const mk = (trained) => ({ id: 'm', name: 'M', items: [], system: { skills: { mechanics: { trained } },
    derived: { skills: { mechanics: { trained, canUseUntrained: CANONICAL_SKILL_DEFS.mechanics.untrained } } } } });
  const aid = (await ExtraSkillUseRegistry._appendMechanicsAidAnotherUse([], null))[0];
  assert.equal(aid.key, 'mechanics-aid-another'); assert.equal(aid.aidAnother, true); assert.equal(aid._source.system.aidAnother, true);
  assert.equal(checkDc(aid), 10); assert.equal(aid.trainedOnly, false); assert.equal(aid.time, 'standard action');
  assert.equal(SkillEnforcementEngine.evaluate({ actor: mk(false), skillKey: 'mechanics', context: {} }).allowed, false, 'untrained Mechanics refused');
  assert.equal(SkillEnforcementEngine.evaluate({ actor: mk(false), skillKey: 'mechanics', context: { skillUse: aid } }).allowed, true, 'untrained Aid Another allowed');
  assert.equal(SkillEnforcementEngine.evaluate({ actor: mk(false), skillKey: 'mechanics', context: { aidAnother: true } }).allowed, true, 'aidAnother option allowed');
  assert.equal(SkillEnforcementEngine.evaluate({ actor: mk(true), skillKey: 'mechanics', context: {} }).allowed, true, 'trained Mechanics allowed');
  // the exception is Mechanics-only: another trained-only check is not opened by an aidAnother flag
  const utf = { id: 'u', name: 'U', items: [], system: { skills: { useComputer: { trained: false } },
    derived: { skills: { useComputer: { trained: false, canUseUntrained: false } } } } };
  assert.equal(SkillEnforcementEngine.evaluate({ actor: utf, skillKey: 'useComputer', context: { aidAnother: true } }).allowed, false, 'no exception without untrainedAidAnother');
  const twice = await ExtraSkillUseRegistry._appendMechanicsAidAnotherUse([aid], null);
  assert.equal(twice.length, 1, 'no duplicate Aid Another use');
  ok('Mechanics: untrained refused, untrained Aid Another (DC 10, standard) allowed, trained allowed; exception scoped to Mechanics');
}

// 8. Armor check penalty (Core Table 4-2 ACP column, master audit 1A): eight skills including Ride; one authority list.
{
  const { ACP_AFFECTED_SKILLS } = await import('../scripts/engine/effects/armor-usage-resolver.js');
  assert.deepEqual([...ACP_AFFECTED_SKILLS], ['acrobatics', 'climb', 'endurance', 'initiative', 'jump', 'ride', 'stealth', 'swim']);
  const { CANONICAL_SKILL_DEFS } = await import('../scripts/utils/skill-normalization.js');
  const flagged = Object.entries(CANONICAL_SKILL_DEFS).filter(([, d]) => d.armorPenalty === true && !d._consolidated).map(([k]) => k).sort();
  assert.deepEqual(flagged, [...ACP_AFFECTED_SKILLS].sort(), 'skill definitions and the ACP authority agree');
  const { isAffectedByArmorCheckPenalty } = await import('../scripts/apps/progression-framework/skills-mechanics-resolver.js');
  for (const k of Object.keys(CANONICAL_SKILL_DEFS).filter((k) => !CANONICAL_SKILL_DEFS[k]._consolidated)) assert.equal(isAffectedByArmorCheckPenalty(k), ACP_AFFECTED_SKILLS.includes(k), k);
  ok('ACP: eight Table 4-2 skills (Ride included); skill definitions and progression display read the one authority');
}

// 9. Verified check-ownership and training corrections (master audit P0-149, P0-152, P0-154), applied through the source text and the
//    reconciler (explicit `skill` / `trainedOnly`), never by hand-editing the pack.
{
  const rec = (a) => pack.find((d) => d.system.application === a).system;
  const expect = {
    'Avoid Feint': { skill: 'initiative', skillLabel: 'Initiative', trainedOnly: false },
    'Create a diversion to hide (standard)': { skill: 'deception', skillLabel: 'Deception', trainedOnly: false },
    'Create a diversion to hide item (standard)': { skill: 'deception', skillLabel: 'Deception', trainedOnly: false },
    'Start battle while piloting (use Pilot for Initiative)': { skill: 'pilot', skillLabel: 'Pilot', trainedOnly: true },
    'Increase vehicle speed (trained, swift)': { skill: 'pilot', skillLabel: 'Pilot', trainedOnly: true },
    'Knowledge (expert/trained)': { skill: 'knowledge', skillLabel: 'Knowledge', trainedOnly: true },
    'Identify item function': { skill: 'gatherInformation', skillLabel: 'Gather Information', trainedOnly: false }, // P0-037, Scum p.20
    'Create defensive position (trained)': { skill: 'survival', skillLabel: 'Survival', trainedOnly: true }, // P0-029, Clone Wars p.28
    'Reduce Falling Damage (Trained Only)': { skill: 'acrobatics', skillLabel: 'Acrobatics', trainedOnly: true }, // P0-026, Core p.63
    'Cross Difficult Terrain (Trained Only)': { skill: 'acrobatics', skillLabel: 'Acrobatics', trainedOnly: true }, // P0-027, Core p.63
    'Anticipate Enemy Strategy (Knowledge Tactics, trained)': { skill: 'knowledge', skillLabel: 'Knowledge', trainedOnly: true }, // P0-030
  };
  for (const [a, e] of Object.entries(expect)) {
    const r = rec(a);
    assert.deepEqual({ skill: r.skill, skillLabel: r.skillLabel, trainedOnly: r.trainedOnly }, e, a);
    assert.ok(r.tags.includes(r.skill), `${a}: tags follow the owning skill`);
  }
  // every explicit source skill / trainedOnly is honored by the pack
  for (const src of source) {
    const r = pack.find((d) => d.system.application === src.application)?.system;
    if (!r) continue;
    if (typeof src.skill === 'string') assert.equal(r.skill, src.skill, src.application);
    if (typeof src.trainedOnly === 'boolean') assert.equal(r.trainedOnly, src.trainedOnly, src.application);
  }
  ok('ownership/training corrections: Avoid Feint -> Initiative, diversions -> Deception, Engage via Pilot trained-only, speed and Expert Knowledge trained-only');
}

// 10. Hyperspace Savant (talent record in packs/talents.db): Pilot substitutes for Use Computer to astrogate or use sensors while
//     you pilot a vehicle. No character data verifies "piloting", so the Skill Use seam asks the player to declare it (Hybrid Tabletop
//     Adjudication Policy) and marks the substitution player-declared. Declining, or a use the talent does not cover, changes nothing.
{
  const { SkillFeatResolver } = await import('../scripts/engine/skills/skill-feat-resolver.js');
  const { SkillUseFilter } = await import('../scripts/utils/skill-use-filter.js');
  const talents = fs.readFileSync(new URL('packs/talents.db', root), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const savant = talents.find((t) => t.name === 'Hyperspace Savant');
  const actor = { id: 'p', name: 'Pilot', items: [{ ...savant, id: savant._id }], system: { skills: {} } };
  const astro = pack.find((d) => d.system.application === 'Astrogate (plot hyperspace route)');
  const astroUse = { ...astro.system, key: astro._id, label: astro.system.application, _source: astro };
  assert.equal(SkillFeatResolver.resolveSkillUseSubstitution(actor, astroUse, 'useComputer', {}), null, 'undeclared: no substitution');
  const pending = SkillFeatResolver.getUndeclaredSubstitutionContexts(actor, astroUse, 'useComputer', {});
  assert.equal(pending.length, 1); assert.deepEqual(pending[0].flags, ['pilotOfVehicle']); assert.equal(pending[0].toSkill, 'pilot');
  let asked = 0;
  const yes = await SkillUseFilter._collectDeclaredSubstitutionContext(actor, astroUse, 'useComputer', { confirmDeclaredContext: async () => { asked++; return true; } });
  assert.equal(asked, 1); assert.deepEqual(yes.contextFlags, ['pilotOfVehicle']); assert.deepEqual(yes.declaredContextFlags, ['pilotOfVehicle']);
  const sub = SkillFeatResolver.resolveSkillUseSubstitution(actor, astroUse, 'useComputer', yes);
  assert.equal(sub.skillKey, 'pilot'); assert.equal(sub.sourceName, 'Hyperspace Savant');
  const no = await SkillUseFilter._collectDeclaredSubstitutionContext(actor, astroUse, 'useComputer', { confirmDeclaredContext: async () => false });
  assert.equal(no.contextFlags, undefined, 'declined: nothing declared');
  assert.equal(SkillFeatResolver.resolveSkillUseSubstitution(actor, astroUse, 'useComputer', no), null);
  const skipped = await SkillUseFilter._collectDeclaredSubstitutionContext(actor, astroUse, 'useComputer', { promptDeclaredContext: false, confirmDeclaredContext: async () => { throw new Error('must not ask'); } });
  assert.equal(skipped.contextFlags, undefined);
  const other = pack.find((d) => d.system.skill === 'useComputer' && !/astrogat|sensor/i.test(d.system.application));
  const otherUse = { ...other.system, key: other._id, label: other.system.application, _source: other };
  assert.deepEqual(SkillFeatResolver.getUndeclaredSubstitutionContexts(actor, otherUse, 'useComputer', {}), [], `${other.system.application}: not covered`);
  const without = { id: 'n', name: 'No talent', items: [], system: { skills: {} } };
  assert.deepEqual(SkillFeatResolver.getUndeclaredSubstitutionContexts(without, astroUse, 'useComputer', {}), [], 'no talent: never asked');
  ok('Hyperspace Savant: pilotOfVehicle is player-declared at the Skill Use seam; declined or uncovered uses are unchanged');
}

// 11. The skill data ledger (tools/skill-engine/skill-data-ledger.mjs) is current, accounts for every skill, Skill Use and legacy method, and
//     its Table 4-2 reference agrees with the runtime skill definitions (ability, untrained, ACP).
{
  const { buildSkillDataLedger, renderMarkdown, TABLE_4_2 } = await import('../tools/skill-engine/skill-data-ledger.mjs');
  const ledger = buildSkillDataLedger();
  assert.equal(fs.readFileSync(new URL('data/audits/skill-engine/skill-data-ledger.json', root), 'utf8'), JSON.stringify(ledger, null, 2) + '\n', 'run tools/skill-engine/skill-data-ledger.mjs --write');
  assert.equal(fs.readFileSync(new URL('docs/audits/skill-engine-skill-data-ledger.md', root), 'utf8'), renderMarkdown(ledger));
  const t = ledger.totals;
  assert.equal(t.skills, 25); assert.equal(t.skillUseSourceEntries, 147); assert.equal(t.packRecords + t.sourceOnly, 147);
  assert.equal(t.legacyMethods, 68); assert.equal(t.legacyResolved, 68, 'every skill-uses.js application is accounted for');
  assert.deepEqual(t.classAccessDisagreements, [], 'packs/classes.db matches Table 4-2 with the October 2008 errata (owner ruling SKL-CUT-RD-004)');
  const { CANONICAL_SKILL_DEFS } = await import('../scripts/utils/skill-normalization.js');
  const { ACP_AFFECTED_SKILLS } = await import('../scripts/engine/effects/armor-usage-resolver.js');
  const defs = Object.keys(CANONICAL_SKILL_DEFS).filter((k) => !CANONICAL_SKILL_DEFS[k]._consolidated);
  assert.deepEqual(defs.sort(), Object.keys(TABLE_4_2).sort());
  for (const [k, ref] of Object.entries(TABLE_4_2)) {
    assert.equal(CANONICAL_SKILL_DEFS[k].defaultAbility, ref.ability, `${k} ability`);
    if (typeof ref.untrained === 'boolean') assert.equal(CANONICAL_SKILL_DEFS[k].untrained, ref.untrained, `${k} untrained`);
    assert.equal(ACP_AFFECTED_SKILLS.includes(k), ref.acp, `${k} ACP`);
  }
  ok(`skill data ledger current: 25 skills, 147 Skill Use entries, ${t.virtualUses} virtual uses, ${t.gaps} gaps, 68/68 legacy methods accounted for`);
}

console.log(`skill engine cutover stage 6 skill uses: ${checks} checks passed`);
