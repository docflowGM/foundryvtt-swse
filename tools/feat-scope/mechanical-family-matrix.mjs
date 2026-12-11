#!/usr/bin/env node
// Mechanical-family effect matrix for the 323 in-scope Combat + Skills feats (owner directive 2026-12-10).
//
// A rolling VIEW over existing evidence, never a competing database. Inputs (all existing, all generated or maintained elsewhere):
//   data/audits/feat-scope/combat-skill-feat-inventory.json                         scope, classification, source book/page
//   data/audits/architecture-census/implementation/feat-mechanical-matrix.json      per-effect carrier, consumers, convergence review
// Output (derived, regenerate with --write; verify with --check):
//   data/audits/feat-scope/mechanical-family-matrix.json
//   docs/audits/feat-mechanical-family-roadmap.md
//
// Facts vs inference: carrier, rule type, consumers, convergence status, gap and rules-question ids are read from the inputs (verified facts).
// The mechanical FAMILY of an effect is an inferred grouping from its carrier and rule type (FAMILY_RULES below); it is a planning label and
// never changes a feat's classification. Completion is never assigned here.
//
// Usage: node tools/feat-scope/mechanical-family-matrix.mjs --write | --check
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const INV = path.join(ROOT, 'data/audits/feat-scope/combat-skill-feat-inventory.json');
const MATRIX = path.join(ROOT, 'data/audits/architecture-census/implementation/feat-mechanical-matrix.json');
const OUT_JSON = path.join(ROOT, 'data/audits/feat-scope/mechanical-family-matrix.json');
const OUT_MD = path.join(ROOT, 'docs/audits/feat-mechanical-family-roadmap.md');

// Family id -> label. Order is the first-match order of FAMILY_RULES below; F16 is the fallback bucket for cross-domain/unclassified effects.
export const FAMILIES = {
  F01: 'HP, bonus HP, temporary HP and healing',
  F02: 'Resources: Force Points, Second Wind, Rage',
  F03: 'Grants: feat, proficiency, ability unlocks',
  F04: 'Prerequisites, training permissions, progression',
  F05: 'Skill bonuses, substitutions, special skill uses',
  F06: 'Skill rerolls, retries, outcome upgrades, team aid',
  F07: 'Attack bonuses, penalties, conditional attack modifiers',
  F08: 'Damage bonuses, extra dice, DR and damage thresholds',
  F09: 'Defense bonuses and conditional defenses',
  F10: 'Combat actions, action economy, multi-attack',
  F11: 'Conditions, Condition Track and recovery',
  F12: 'Reactions, triggers, attacks of opportunity, on-hit riders',
  F13: 'Movement, positioning, reach and tactical circumstances',
  F14: 'Equipment, armor, weapon properties',
  F15: 'Vehicle, starship and crew',
  F16: 'Cross-domain, stacking and unclassified',
};

// [familyId, regex over "carrier type key"]. First match wins. Planning labels only.
const FAMILY_RULES = [
  ['F15', /vehicle|starship|crew|skillChallenge|astrogat|shipwright|gunnery/i],
  ['F01', /bonusHitPoints|BONUS_H(IT_)?P|hitPoint|resource\.hitPointMax|tempHp|hp\.temp|healing|HEAL|surge.*hp|secondWind.*hp/i],
  ['F02', /forcePoint|FORCE_POINT|secondWind|SECOND_WIND|\bRAGE\b|rage|resource\.(secondWind|forcePoint)|destinyPoint/i],
  ['F06', /skillReroll|reroll|REROLL|retry|teamworkRules|teamBonus|aidAnother|AID_ANOTHER|TEAM_FEAT/i],
  ['F05', /skillUse|skillCheckBonuses|skillCheck|skill\.|SKILL_|substitution|Take(10|20)|skills\b|commerce|socialRules/i],
  ['F14', /weaponPropertyRules|equipment|customization|WEAPON_PROPERTY/i],
  ['F03', /proficiencyGrants|PROFICIENCY|grants\b|unlock|UNLOCK|FEAT_GRANT|startingFeat/i],
  ['F04', /prerequisite|training|trained|progression|selectedChoice|choiceMeta/i],
  ['F11', /conditionTrack|CONDITION|conditionNotes|persistent/i],
  ['F09', /defense|DEFENSE|reflex|fortitude|will\b|conditionalDefense|damageThreshold|DAMAGE_REDUCTION|\bDR\b|\bDT\b/i],
  ['F08', /damage|DAMAGE|dice|extraDice|multiplier|weapon\.rule.*damage/i],
  ['F10', /actionRules|combatActions|actionEconomy|ACTION_|swift|standard|fullAttack|multiAttack|MULTI_ATTACK|multiattack/i],
  ['F12', /reactionRules|reaction|REACTION|riderRules|ON_HIT|ON_DAMAGE|AOO|OPPORTUNITY|attackOfOpportunity|grappleRules/i],
  ['F13', /movementRules|movement|MOVE|position|reach|threatened|prone|cover|concealment|mounted|ride/i],
  ['F07', /ATTACK_OPTION|attack|ATTACK|weapon\.rule|attackRerolls|modifiers/i],
];

export function familyOf(...parts) {
  const text = parts.filter(Boolean).join(' ');
  for (const [id, re] of FAMILY_RULES) if (re.test(text)) return id;
  return 'F16';
}

const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

function executionMode(e) {
  if (e.status === 'MANUAL_RESOLUTION') return 'MANUAL';
  if (e.adjudication === 'DECLARED_CONTEXT') return 'DECLARED_CONTEXT';
  if (['CERTIFIED_OFFLINE', 'CORRECTED_AND_TESTED'].includes(e.status)) return 'AUTOMATED';
  if (e.status === 'PARTIALLY_CERTIFIED') return 'AUTOMATED_PARTIAL';
  return 'UNRESOLVED';
}

function missingFor(e) {
  if (executionMode(e) === 'MANUAL' || executionMode(e) === 'AUTOMATED' || executionMode(e) === 'DECLARED_CONTEXT') return null;
  if (e.status === 'UNREVIEWED') return 'not yet reviewed against the printed rule';
  if (e.status === 'RULES_DECISION_REQUIRED') return 'owner rules ruling';
  if (e.status === 'ENGINE_CONTRACT_GAP') return 'engine contract / consumer or certification contract type';
  if (e.status === 'DATA_MIGRATION_REQUIRED') return 'canonical data correction';
  if (e.status === 'AUTOMATABLE_NOT_IMPLEMENTED') return 'runtime implementation';
  if (e.status === 'FOUNDRY_TEST_REQUIRED') return 'live Foundry acceptance';
  return 'remaining scope on a partially certified effect';
}

export function build() {
  const inv = read(INV);
  const matrix = read(MATRIX);
  const rowById = new Map(matrix.rows.map((r) => [r.canonicalId, r]));
  const effects = [];
  for (const f of inv.feats) {
    const row = rowById.get(f.canonicalId);
    if (!row) throw new Error(`no census row for ${f.name}`);
    const conv = row.convergence?.effects ?? [];
    for (const ce of conv) {
      const key = ce.key;
      const carrier = String(key).split(/[.:]/)[0];
      const type = (String(key).match(/:([A-Z0-9_]{4,})/) ?? [])[1] ?? null;
      const carrierEffects = (row.effects ?? []).filter((x) => x.carrier === carrier || key.startsWith(`${x.carrier}.`));
      const owners = [...new Set(carrierEffects.flatMap((x) => x.owners ?? []))].sort();
      const family = familyOf(carrier, type, key, ...(f.domainBasis ?? []).filter((t) => /rule:|carrier:/.test(t)));
      effects.push({
        canonicalId: f.canonicalId,
        feat: f.name,
        book: f.source?.book ?? null,
        page: f.source?.page ?? null,
        effectKey: key,
        carrier,
        ruleType: type,
        family,
        familyBasis: 'inferred from carrier and rule type',
        featClassification: f.classification,
        effectStatus: ce.status,
        executionMode: executionMode(ce),
        consumers: owners,
        consumerPresent: carrierEffects.some((x) => (x.owners ?? []).length > 0),
        missing: missingFor(ce),
        gaps: ce.gaps ?? [],
        rulesQuestions: ce.rules ?? [],
        requiredTests: row.requiredTests ?? [],
        liveFoundryValidation: row.convergence?.liveFoundryValidation ?? 'NOT_PERFORMED',
      });
    }
  }
  effects.sort((a, b) => (a.family + a.canonicalId + a.effectKey).localeCompare(b.family + b.canonicalId + b.effectKey));

  // Shared capability = same family + same rule type or carrier; counts of other feats that depend on it (inferred dependency).
  const capKey = (e) => `${e.family}|${e.ruleType ?? e.carrier}`;
  const capFeats = new Map();
  for (const e of effects) { if (!capFeats.has(capKey(e))) capFeats.set(capKey(e), new Set()); capFeats.get(capKey(e)).add(e.canonicalId); }
  for (const e of effects) e.featsSharingCapability = capFeats.get(capKey(e)).size - 1;

  const families = {};
  for (const id of Object.keys(FAMILIES)) {
    const es = effects.filter((e) => e.family === id);
    const feats = new Set(es.map((e) => e.canonicalId));
    const count = (pred) => es.filter(pred).length;
    families[id] = {
      label: FAMILIES[id],
      feats: feats.size,
      effects: es.length,
      byMode: { AUTOMATED: count((e) => e.executionMode === 'AUTOMATED'), AUTOMATED_PARTIAL: count((e) => e.executionMode === 'AUTOMATED_PARTIAL'), DECLARED_CONTEXT: count((e) => e.executionMode === 'DECLARED_CONTEXT'), MANUAL: count((e) => e.executionMode === 'MANUAL'), UNRESOLVED: count((e) => e.executionMode === 'UNRESOLVED') },
      openGaps: [...new Set(es.flatMap((e) => e.gaps))].sort(),
      openRulesQuestions: [...new Set(es.flatMap((e) => e.rulesQuestions))].sort(),
      unreviewedEffects: count((e) => e.effectStatus === 'UNREVIEWED'),
      effectsWithConsumer: count((e) => e.consumerPresent),
      topCarriers: Object.entries(es.reduce((m, e) => ((m[e.carrier] = (m[e.carrier] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6),
    };
  }
  const totals = {
    scopedFeats: inv.feats.length,
    effects: effects.length,
    byClassification: inv.totals?.byClassification ?? null,
    byMode: effects.reduce((m, e) => ((m[e.executionMode] = (m[e.executionMode] ?? 0) + 1), m), {}),
  };
  return { schema: 'swse-feat-mechanical-family-matrix/1', generatedBy: 'tools/feat-scope/mechanical-family-matrix.mjs', note: 'Derived view; the inputs remain the only sources of truth. Family labels are inferred planning groups; completion is never assigned here.', totals, families, effects };
}

// ---- batch plan (maintained; impact figures are computed from the data above) ----
const BATCHES = [
  { id: 'B1', title: 'Certification-only contract types (Amendment Proposal 01 A1-A3)', families: ['F05', 'F09', 'F03'], status: 'AWAITING_PROTECTED_AMENDMENT',
    scope: 'Skill Force Point die upgrades (4), best-of-two-abilities defense (3), armor proficiency (3).',
    authority: 'SkillFeatResolver/RollCore/ForcePointsService; DefenseCalculator; collectActorArmorProficiencies/resolveArmorUsageEffects.',
    missing: 'validator contract types skill.forcePointDie, defense.betterAbility, proficiency.armor; then append declarations.',
    blockers: 'Protected feat-contract validator and append-only registry: exact amendments prepared in docs/audits/feat-validator-amendment-proposal-01.md; not authorized for governance-file change yet.',
    rulesAuthority: 'Certified canonical records (ECG-027/028/029).', tests: 'tests/skill-force-point-die-upgrade, defense-best-ability-feats, armor-proficiency-feats; feat-contract validator; rolling suite.',
    acceptance: 'each declaration conforms to its contract, names its consumer and test; no runtime change.', impact: 'up to 10 feats complete (per-feat check of other open effects).', pr: 'one governance PR (validator + declarations).' },
  { id: 'B2', title: 'Bonus Hit Points authority (ECG-033)', families: ['F01'], status: 'NEEDS_OWNER_ARCHITECTURE_DECISION',
    scope: 'Pitiless Warrior, Fortifying Recovery, Vehicular Surge, Wroshyr Rage; shared with existing talent actions.',
    authority: 'ActorEngine for the grant; one HP pool (see ECG-033 trace); damage pipeline for absorption (protected).',
    missing: 'single bonus-HP carrier, shared grant helper, encounter-end expiry, trigger inputs.',
    blockers: 'Protected damage path; AUD-RQ-FEA-016 (Fortifying Recovery timing).', rulesAuthority: 'Certified shapes: damage removes bonus HP first, expires at encounter end, does not stack.',
    tests: 'grant/absorb/expire/non-stack tests per feat + talent regression.', acceptance: 'one carrier, no parallel executor, talents unchanged in behavior.', impact: '3-4 feats; reusable by talents (Vital Encouragement, Consular\'s Vitality).', pr: 'one PR after approval.' },
  { id: 'B3', title: 'Conditional and timed defense integration (ECG-025)', families: ['F09'], status: 'NEEDS_PROTECTED_AMENDMENT',
    scope: 'Dodge, Mobility, Moving Target, Resolute Stance, Slippery Maneuver, Unwavering Resolve, Wary Defender, Instinctive Defense, Conditioning (Fortitude clause), Channel Rage follow-ups, Bothan Will/Warrior Heritage context supply.',
    authority: 'DefenseCalculator + a production context supplier at the attack/defense comparison.', missing: 'context supply into live defense totals; timed-effect expiry; declared attacker/movement inputs.',
    blockers: 'Protected defense and attack authorities.', rulesAuthority: 'Certified shapes; owner hybrid policy for declared circumstances.', tests: 'defense-context tests per feat, typed stacking, expiry.', acceptance: 'conditional bonuses reach final Reflex/Fortitude/Will comparison once.', impact: 'about 10 feats; highest reuse for talents.', pr: 'one PR after approval.' },
  { id: 'B4', title: 'Aid Another and team feats (ECG-011, AUD-RQ-SKL-004)', families: ['F06'], status: 'BLOCKED_ON_INPUT_AND_RULING',
    scope: 'Technical Experts, Slicer Team, Tireless Squad, Wilderness Specialists (+4), Medical Team healing; movement clauses of four others are a manual-designation question.',
    authority: 'SkillFeatResolver.buildAidAnotherBonuses (+ protected aid-another adapter).', missing: 'aidedByAlly roll-prompt input, contract type, stacking ruling.',
    blockers: 'AUD-RQ-SKL-004; protected adapter/validator.', rulesAuthority: 'Certified team-feat records.', tests: 'skill-team-aid-another.', acceptance: 'declared aid reaches the skill total once.', impact: '4-5 feats.', pr: 'after ruling.' },
  { id: 'B5', title: 'Action-speed, multi-attack and Force-Point-reroll contract types (ECG-030/031/032)', families: ['F10', 'F07'], status: 'NEEDS_PROTECTED_AMENDMENT',
    scope: 'Quick Draw, Double Attack, Triple Attack, Instinctive Attack.', authority: 'resolveActionCost; buildFullAttackSequence; enhanced-rolls (protected).',
    missing: 'contract types; Quick Draw declaration parity; Instinctive Attack Force Point die and gates.', blockers: 'Protected validator and enhanced-rolls; PRQ-SRC-002 for Triple Attack.', rulesAuthority: 'Certified records; owner ruling F-CMB-007.', tests: 'quick-draw-shipped-record, double-triple-attack-shipped-records.', acceptance: 'declaration matches live consumer.', impact: '3-4 feats.', pr: 'after approval.' },
  { id: 'B6', title: 'On-hit riders, attack-context conditions, grapple outcomes (ECG-014/018/019/020)', families: ['F12', 'F07', 'F10'], status: 'ENGINEERING_AFTER_FAMILY_REVIEW',
    scope: 'ECG-014 (25 feats), ECG-018 (13), ECG-019 (6), ECG-020 (7).', authority: 'Combat option resolver, damage packet builder, grapple authority.', missing: 'shared on-hit/context consumers.', blockers: 'Protected combat authorities for some effects.', rulesAuthority: 'Certified records.', tests: 'per-family failure-first tests.', acceptance: 'single consumer per rule type, no duplicate application.', impact: 'largest remaining family; needs per-effect review first.', pr: 'one PR per ECG.' },
  { id: 'B7', title: 'Table-resolved manual closures (ongoing)', families: ['F13', 'F12', 'F05'], status: 'EXECUTABLE_NOW',
    scope: 'Feats whose certified rule is timing, positioning or ordinary-procedure resolution and that no handler reads.', authority: 'the table; declarations stay inert.', missing: 'five-standards record per effect.', blockers: 'none for qualifying feats.', rulesAuthority: 'Certified canonical record.', tests: 'grep-based no-false-automation test.', acceptance: 'five standards recorded; no consumer reads the declaration.', impact: 'a handful more; diminishing.', pr: 'ride along with other batches.' },
];

function renderMd(d) {
  const L = [];
  L.push('# Feat mechanical-family roadmap (generated)');
  L.push('');
  L.push('> Generated by `tools/feat-scope/mechanical-family-matrix.mjs` from the combat/skill inventory and the feat mechanical census. A rolling view, not a database: family labels are inferred planning groups and never change a feat\'s classification. Do not hand-edit; regenerate with `--write`.');
  L.push('');
  L.push(`Scope: ${d.totals.scopedFeats} feats, ${d.totals.effects} reviewed or unreviewed effects. Execution modes: ${Object.entries(d.totals.byMode).map(([k, v]) => `${k} ${v}`).join(', ')}.`);
  L.push('');
  L.push('## Families');
  L.push('');
  L.push('| Family | Feats | Effects | Automated | Declared | Manual | Unresolved | Unreviewed | Open gaps | Open rulings |');
  L.push('|---|---:|---:|---:|---:|---:|---:|---:|---|---|');
  for (const [id, f] of Object.entries(d.families)) {
    if (!f.effects) continue;
    L.push(`| ${id} ${f.label} | ${f.feats} | ${f.effects} | ${f.byMode.AUTOMATED + f.byMode.AUTOMATED_PARTIAL} | ${f.byMode.DECLARED_CONTEXT} | ${f.byMode.MANUAL} | ${f.byMode.UNRESOLVED} | ${f.unreviewedEffects} | ${f.openGaps.join(', ') || '-'} | ${f.openRulesQuestions.join(', ') || '-'} |`);
  }
  L.push('');
  L.push('## Implementation batches (dependency order)');
  L.push('');
  for (const b of BATCHES) {
    L.push(`### ${b.id} — ${b.title}`);
    L.push(`- **Status:** ${b.status} · **Families:** ${b.families.join(', ')}`);
    L.push(`- **Scope:** ${b.scope}`);
    L.push(`- **Shared runtime authority:** ${b.authority}`);
    L.push(`- **Missing functionality:** ${b.missing}`);
    L.push(`- **Dependencies and blockers:** ${b.blockers}`);
    L.push(`- **Rules authority:** ${b.rulesAuthority}`);
    L.push(`- **Regression tests:** ${b.tests}`);
    L.push(`- **Acceptance:** ${b.acceptance}`);
    L.push(`- **Expected certification impact:** ${b.impact}`);
    L.push(`- **PR boundary:** ${b.pr}`);
    L.push('');
  }
  L.push('## Largest shared capabilities (inferred reuse)');
  L.push('');
  L.push('| Family | Capability | Feats | Unresolved effects |');
  L.push('|---|---|---:|---:|');
  const caps = new Map();
  for (const e of d.effects) {
    const k = `${e.family}|${e.ruleType ?? e.carrier}`;
    const c = caps.get(k) ?? { family: e.family, cap: e.ruleType ?? e.carrier, feats: new Set(), unresolved: 0 };
    c.feats.add(e.canonicalId); if (e.executionMode === 'UNRESOLVED') c.unresolved++; caps.set(k, c);
  }
  for (const c of [...caps.values()].sort((a, b) => b.feats.size - a.feats.size || a.cap.localeCompare(b.cap)).slice(0, 25)) L.push(`| ${c.family} | ${c.cap} | ${c.feats.size} | ${c.unresolved} |`);
  L.push('');
  L.push('Per-effect rows (feat id, page, family, consumers, mode, missing functionality, gap and ruling ids, required tests, sharing count) are in `data/audits/feat-scope/mechanical-family-matrix.json`.');
  L.push('');
  return L.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2];
  const d = build();
  const json = JSON.stringify(d, null, 2) + '\n';
  const md = renderMd(d);
  if (mode === '--write') {
    fs.writeFileSync(OUT_JSON, json); fs.writeFileSync(OUT_MD, md);
    console.log(JSON.stringify({ feats: d.totals.scopedFeats, effects: d.totals.effects, byMode: d.totals.byMode, families: Object.fromEntries(Object.entries(d.families).map(([k, v]) => [k, `${v.feats}f/${v.effects}e`])) }));
  } else if (mode === '--check') {
    const stale = !fs.existsSync(OUT_JSON) || fs.readFileSync(OUT_JSON, 'utf8') !== json || !fs.existsSync(OUT_MD) || fs.readFileSync(OUT_MD, 'utf8') !== md;
    if (stale) { console.error('STALE: run node tools/feat-scope/mechanical-family-matrix.mjs --write'); process.exit(1); }
    console.log(`mechanical family matrix OK: ${d.totals.scopedFeats} feats, ${d.totals.effects} effects`);
  } else { console.error('usage: --write | --check'); process.exit(2); }
}
