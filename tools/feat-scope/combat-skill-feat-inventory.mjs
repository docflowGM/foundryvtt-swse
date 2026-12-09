#!/usr/bin/env node
// Combat + Skills feat inventory (owner scope 2026-12-08: "SWSE V2 — REVISED OWNER SCOPE: COMBAT + SKILLS COMPLETION").
//
// Built entirely from existing evidence; it does not recreate the feat database:
//   data/audits/architecture-census/implementation/feat-mechanical-matrix.json  (353 canonical feats: identity, published rule shape,
//   certified semantic tags, pack carriers, effects, consumers, convergence review, rules coverage, test evidence)
//
// Domain membership (a feat may be in both): certified semantic tags, pack carriers and effect rule types, plus a short list of overrides
// read from the published rule shape (DOMAIN_OVERRIDES). Feats in neither domain form the deferred backlog; they stay in the registry and
// keep every integrity and regression check.
//
// Classification is derived, never assigned by hand:
//   VERIFIED          fully runtime-implemented and verified        rulesCoverage COMPLETE_AUTO or COMPLETE_HYBRID
//   ADVISORY          metadata/advisory only (tabletop resolution)  rulesCoverage COMPLETE_MANUAL
//   BLOCKED           blocked by unresolved rules evidence          convergence RULES_DECISION_REQUIRED
//   NEEDS_CORRECTION  implemented but requires correction           confirmed defect, data migration, or contract gap with live code
//   MISSING           missing implementation                        not implemented, or contract gap with no live reader
//   PARTIAL           partially implemented                         any other reviewed partial coverage
//   PENDING_REVIEW    not yet rules-reviewed (provisional hint from automation evidence only; never counted as complete)
//
// Usage: node tools/feat-scope/combat-skill-feat-inventory.mjs --write | --check
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MATRIX = path.join(ROOT, 'data/audits/architecture-census/implementation/feat-mechanical-matrix.json');
const OUT_JSON = path.join(ROOT, 'data/audits/feat-scope/combat-skill-feat-inventory.json');
const OUT_MD = path.join(ROOT, 'docs/audits/combat-skill-feat-inventory.md');

const SKILL_TAGS = new Set(('skills skill_substitution skill_mastery acrobatics climb deception endurance gather_information initiative jump ' +
  'knowledge mechanics perception persuasion pilot ride stealth survival swim treat_injury use_computer use_the_force galactic_lore tactics').split(' '));
const COMBAT_TAGS = new Set(('melee ranged attack_of_opportunity damage_bonus damage defense grapple grab restrain unarmed martial_arts critical_hit ' +
  'full_attack weapon_training dual_wield double_weapon lightsaber lightsaber_polearm sniper pistol ion heavy_weapon exotic_weapon improvised_weapon ' +
  'cover damage_threshold condition_track burst_damage sustained_damage counterattack fighting_defensively feint ranged_defense melee_defense ' +
  'damage_reduction evasion armor surprise_round ambush_defense precision weapon_specialization weapon_empowerment critical_success stun nonlethal').split(' '));
const COMBAT_CARRIERS = new Set(('attackRerolls multiAttackRules grappleRules damageRerolls weaponPropertyRules defenseRiders defenseAbilityRules ' +
  'defenseArmorRules defenseRules hitRiderRules damageResolutionRules dodgeRules conditionalDefenseBonuses starshipManeuverRules vehicleDefenseRules ' +
  'proficiencyGrants proficiencyRules').split(' '));
const COMBAT_TYPE = /ATTACK|DAMAGE|DEFENSE|REFLEX|CRIT|WEAPON|GRAPPLE|AUTOFIRE|CHARGE|PROFICIENCY/;
const COMBAT_FAMILY = /attack|weapon|grapple|damage|defense|critical|resource-(rage|second|damage|hit)/;

// Read from the published rule shape where the tags miss the domain.
export const DOMAIN_OVERRIDES = Object.freeze({
  'Fortifying Recovery': ['combat'], // Recover action bonus HP
  'Pitiless Warrior': ['combat'], // bonus HP on reducing a target to 0 HP
  'Quick Draw': ['combat'], // draw/holster a weapon as a swift action
  'Rapid Reaction': ['combat'], // two reactions to one trigger
  'Multi-Targeting': ['combat'], // aim spread across rounds, attacks before finishing aim
  'Vehicular Surge': ['combat'], // piloted vehicle bonus HP
  'Wroshyr Rage': ['combat'], // rage bonus HP
  'Imperial Military Training': ['combat'], // free-action negation of a mind-affecting effect on your turn
  'Deep Sight': ['combat'], // ignore concealment from darkness
  'Strong in the Force': ['combat', 'skill'] // Force Point die on attack rolls and skill checks
});

// Scope validation (owner direction 2026-12-09: "verify the classification ... use canonical printed benefits and certified mechanical
// effects, not semantic tags alone"). Each feat's printed benefit is scanned for combat, skill and other-subsystem signals; every feat whose
// benefit names another subsystem, or whose text does not show the tagged domain, was read and decided here. Feats listed below keep their
// registry entry and every integrity check but are not mandatory Combat + Skills targets: INCIDENTAL feats only use a combat or skill event
// as a trigger or procedure for a benefit owned by another system; OTHER_SYSTEM feats belong primarily to another system. DIRECT entries
// record flagged feats that were read and kept mandatory.
export const SCOPE_REVIEW = Object.freeze({
  'Confident Success': ['INCIDENTAL', 'Force Point resource gain; a Gather Information success is only the trigger.'],
  'Forceful Recovery': ['INCIDENTAL', 'returns an expended Force power to the Force suite; catching a second wind is only the trigger.'],
  "Spacer's Surge": ['INCIDENTAL', 'temporary Force Point; a natural 20 on a Pilot check is only the trigger.'],
  'Tactical Genius': ['INCIDENTAL', 'starship maneuver recovery; a natural 20 on an attack roll is only the trigger.'],
  'Fast Swimmer': ['INCIDENTAL', 'swim speed +2 squares (movement); the printed benefit changes no check, attack or defense.'],
  'Sure Climber': ['INCIDENTAL', 'natural climb speed (movement mode); the printed benefit changes no check, attack or defense.'],
  'Hasty Modification': ['OTHER_SYSTEM', 'Tech Specialist trait exchange (equipment customization); the Mechanics check is the customization procedure.'],
  'Signature Device': ['OTHER_SYSTEM', 'Tech Specialist signature item (equipment customization); Take 10 and DC 30 apply to the customization procedure.'],
  'Tech Specialist': ['OTHER_SYSTEM', 'equipment, droid and vehicle customization traits.'],
  'Superior Tech': ['OTHER_SYSTEM', 'advanced customization traits in place of Tech Specialist traits.'],
  'Biotech Specialist': ['OTHER_SYSTEM', 'Yuuzhan Vong biotech customization traits.'],
  'Starship Designer': ['OTHER_SYSTEM', 'starship design and construction procedure.'],
  'Starship Tactics': ['OTHER_SYSTEM', 'starship maneuver suite entitlement (its own subsystem, like Force powers).'],
  'Linguist': ['OTHER_SYSTEM', 'bonus languages.'],
  'Instinctive Perception': ['INCIDENTAL', 'temporary Force Point; a worse Perception reroll is only the trigger.'],
  // Flagged by the signals and read: these stay mandatory because the printed benefit itself changes a combat or skill mechanic.
  'A Few Maneuvers': ['DIRECT', 'dodge bonus to the piloted vehicle\'s Reflex Defense; missile/torpedo miss rider.'],
  'Acrobatic Strike': ['DIRECT', 'competence bonus on an attack after a successful tumble (Acrobatics).'],
  'Bad Feeling': ['DIRECT', 'surprise-round action economy.'],
  'Biotech Surgery': ['DIRECT', 'enables a Treat Injury surgery application (DC 20, -5 self-installation).'],
  'Bowcaster Marksman': ['DIRECT', 'damage bonus on a bowcaster hit equal to the Force Point added to the attack.'],
  'Combat Trickery': ['DIRECT', 'Deception check against Will Defense makes the target flat-footed.'],
  'Disturbing Presence': ['DIRECT', 'Deception check to move through threatened squares without provoking.'],
  'Droid Focus': ['DIRECT', 'skill bonuses and defense bonuses against a chosen droid degree.'],
  'Droid Shield Mastery': ['DIRECT', 'automatic Endurance success and fewer swift actions to restore shield rating.'],
  'Expert Briber': ['DIRECT', 'Persuasion Haggle DC change (printed-text conflict tracked separately).'],
  'Force Sensitivity': ['DIRECT', 'Use the Force check permission and class skill.'],
  'Friends in Low Places': ['DIRECT', 'Gather Information substitution for Knowledge (Bureaucracy) on licenses; the cost-multiplier part is outside scope.'],
  'Gungan Weapon Master': ['DIRECT', 'Force Point die step on attack rolls with an atlatl or cesta.'],
  'Hold Together': ['DIRECT', 'reaction that delays damage to a vehicle until the end of the round.'],
  'Imperceptible Liar': ['DIRECT', 'Force Point die step on Deception checks.'],
  'Instinctive Attack': ['DIRECT', 'attack reroll, keep better, when a Force Point is spent on the attack.'],
  'Instinctive Defense': ['DIRECT', '+2 to all Defenses for a Force Point.'],
  'Knife Trick': ['DIRECT', 'threaten with a concealed weapon; draw and make an attack of opportunity.'],
  'Master Tracker': ['DIRECT', 'Force Point die step on Survival checks.'],
  'Nature Specialist': ['DIRECT', 'Force Point die step on Knowledge (Life Sciences) checks.'],
  'Rapid Assault': ['DIRECT', 'two attacks as a standard action for a Force Point.'],
  'Risk Taker': ['DIRECT', 'Climb fall threshold and Jump distance after a failed Jump.'],
  'Scavenger': ['DIRECT', 'enables a Perception scavenging application.'],
  'Sharp Senses': ['DIRECT', 'Force Point die step on Perception checks.'],
  'Strong in the Force': ['DIRECT', 'Force Point die on attack rolls, skill checks and ability checks.'],
  'Trample': ['DIRECT', 'mount attack during a Mounted Charge against each enemy charged through.'],
  'Turn and Burn': ['DIRECT', 'Withdraw movement and threatened-square rider.']
});

const SKILL_NAMES = 'Acrobatics|Climb|Deception|Endurance|Gather Information|Initiative|Jump|Knowledge|Mechanics|Perception|Persuasion|Pilot|Ride|Stealth|Survival|Swim|Treat Injury|Use Computer|Use the Force';
const BENEFIT_SKILL = new RegExp(`\\b(${SKILL_NAMES})\\b|\\bskills?\\b|Take 10|Take 20|\\btrained\\b|class skill|Intimidate|Change Attitude|surgery|Repair Droid`, 'i');
const BENEFIT_COMBAT = /\battack|damage|Defense\b|Defenses\b|threshold|condition track|hit points|\bHP\b|full attack|\bcharg|grapple|\bgrab|autofire|critical|\brage|second wind|proficien|weapon|armor|\bcover\b|concealment|reaction|surprise round|\baim|dodge|prone|flat-footed|unarmed|Withdraw|Bantha Rush|Cleave|mind-affecting/i;
const BENEFIT_OTHER = /Force power|Force suite|Force talent|\blicen[cs]e|Black Market|organization|language|Tech Specialist|biotech|starship maneuver|credits|\bcost\b|follower|droid degree|Force Point/i;
export function benefitSignals(text) {
  return { combat: BENEFIT_COMBAT.test(text), skill: BENEFIT_SKILL.test(text), otherSystem: BENEFIT_OTHER.test(text) };
}

function domainsOf(row) {
  if (DOMAIN_OVERRIDES[row.name]) return { domains: [...DOMAIN_OVERRIDES[row.name]], basis: ['published rule shape (override)'] };
  const tags = row.semanticTags ?? [], carriers = row.packCarriers ?? [], types = (row.effects ?? []).map((e) => e.type ?? '');
  const basis = [];
  const skillTags = tags.filter((t) => SKILL_TAGS.has(t)), skillCarriers = carriers.filter((c) => /^skill/.test(c)), skillTypes = types.filter((t) => /^SKILL_/.test(t));
  const combatTags = tags.filter((t) => COMBAT_TAGS.has(t)), combatCarriers = carriers.filter((c) => COMBAT_CARRIERS.has(c)), combatTypes = types.filter((t) => COMBAT_TYPE.test(t));
  const combatFamily = COMBAT_FAMILY.test(row.convergence?.family ?? '');
  const domains = [];
  if (combatTags.length || combatCarriers.length || combatTypes.length || combatFamily) {
    domains.push('combat');
    basis.push(...combatTags.slice(0, 3).map((t) => `tag:${t}`), ...combatCarriers.slice(0, 2).map((c) => `carrier:${c}`), ...combatTypes.slice(0, 2).map((t) => `rule:${t}`), ...(combatFamily ? [`family:${row.convergence.family}`] : []));
  }
  if (skillTags.length || skillCarriers.length || skillTypes.length) {
    domains.push('skill');
    basis.push(...skillTags.slice(0, 3).map((t) => `tag:${t}`), ...skillCarriers.slice(0, 2).map((c) => `carrier:${c}`), ...skillTypes.slice(0, 2).map((t) => `rule:${t}`));
  }
  return { domains, basis };
}

const LIVE_CODE = new Set(['DECLARED_WITH_CONSUMER_CORRECTNESS_UNVERIFIED', 'HOOK_DEPENDENT', 'DUPLICATED']);
const DEFECT = new Set(['DEFECT_CONFIRMED', 'DEFECT_CODE_TRACED']);

export function classify(row) {
  const c = row.convergence ?? {};
  if (!c.reviewed) {
    const hint = { INACTIVE_NO_READER: 'MISSING', PARTIAL_UNCONSUMED_DECLARATION: 'PARTIAL', DUPLICATED: 'NEEDS_CORRECTION', MANUAL_ADJUDICATED: 'ADVISORY',
      DECLARED_WITH_CONSUMER_CORRECTNESS_UNVERIFIED: 'IMPLEMENTED_UNVERIFIED', HOOK_DEPENDENT: 'IMPLEMENTED_UNVERIFIED' }[row.automationStatus] ?? 'UNKNOWN';
    return { classification: 'PENDING_REVIEW', provisional: hint };
  }
  if (c.rulesCoverage === 'COMPLETE_AUTO' || c.rulesCoverage === 'COMPLETE_HYBRID') return { classification: 'VERIFIED' };
  if (c.rulesCoverage === 'COMPLETE_MANUAL') return { classification: 'ADVISORY' };
  if (c.status === 'RULES_DECISION_REQUIRED') return { classification: 'BLOCKED' };
  if (DEFECT.has(row.verification?.status) || c.status === 'DATA_MIGRATION_REQUIRED') return { classification: 'NEEDS_CORRECTION' };
  if (c.status === 'ENGINE_CONTRACT_GAP') return { classification: LIVE_CODE.has(row.automationStatus) ? 'NEEDS_CORRECTION' : 'MISSING' };
  if (c.status === 'AUTOMATABLE_NOT_IMPLEMENTED') return { classification: 'MISSING' };
  return { classification: 'PARTIAL' };
}

const uniq = (a) => [...new Set(a.filter(Boolean))];

function packBenefits() {
  const lines = fs.readFileSync(path.join(ROOT, 'packs/feats.db'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const byId = new Map(), byName = new Map();
  for (const d of lines) {
    const text = String(d.system?.benefit || d.system?.description?.value || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    byId.set(d._id, text); byName.set(d.name, text);
  }
  return { byId, byName };
}

export function buildInventory(matrix = JSON.parse(fs.readFileSync(MATRIX, 'utf8'))) {
  const feats = [], deferred = [];
  const benefits = packBenefits();
  for (const row of matrix.rows) {
    const { domains, basis } = domainsOf(row);
    const c = row.convergence ?? {};
    const behavior = (row.rulesShape ?? []).length ? row.rulesShape : [benefits.byId.get(row.canonicalId) || benefits.byName.get(row.name) || ''].filter(Boolean);
    const signals = benefitSignals(behavior.join(' '));
    const review = SCOPE_REVIEW[row.name];
    const scope = !domains.length ? { tier: 'OUTSIDE_DOMAINS', basis: 'no combat or skill domain evidence' }
      : review ? { tier: review[0], basis: `scope review: ${review[1]}` }
        : { tier: 'DIRECT', basis: signals.combat || signals.skill ? 'printed benefit modifies combat or skill mechanics' : 'printed benefit reviewed: direct (see domain basis)' };
    const { classification, provisional } = classify(row);
    const entry = {
      canonicalId: row.canonicalId, name: row.name, source: { book: row.book ?? null, page: row.page ?? null, contentStatus: row.contentStatus ?? null },
      domains, domainBasis: basis,
      // certified rule shape where the matrix has one; otherwise the shipped benefit text, flagged as uncertified
      scope, benefitSignals: signals,
      publishedBehavior: behavior,
      publishedBehaviorSource: (row.rulesShape ?? []).length ? 'certified rule shape (matrix)' : 'pack benefit text (no certified rule shape)',
      runtimeOwners: uniq([...(row.namedEngineConsumers ?? []), ...(row.effects ?? []).flatMap((e) => [...(e.owners ?? []), e.consumerFunction])]),
      implementation: { packCarriers: row.packCarriers ?? [], liveHookModules: row.liveHookModules ?? [], automationStatus: row.automationStatus },
      testEvidence: uniq((c.effects ?? []).map((e) => e.evidence)),
      classification, ...(provisional ? { provisional } : {}),
      review: { reviewed: Boolean(c.reviewed), family: c.family ?? null, convergenceStatus: c.status ?? null, rulesCoverage: c.rulesCoverage ?? null, verification: row.verification?.status ?? null },
      openItems: { gaps: c.gaps ?? [], rulesQuestions: c.rulesQuestions ?? [], featOpenItems: c.featOpenItems ?? [], foundryTestsRequired: (c.foundryTestsRequired ?? []).length, liveFoundryValidation: c.liveFoundryValidation ?? 'NOT_PERFORMED' },
      nextAction: c.nextAction ?? null
    };
    (scope.tier === 'DIRECT' ? feats : deferred).push(entry);
  }
  const count = (list, key) => list.reduce((acc, f) => ({ ...acc, [f[key]]: (acc[f[key]] ?? 0) + 1 }), {});
  const scoped = (d) => feats.filter((f) => f.domains.includes(d));
  const totals = {
    registry: matrix.rows.length, scoped: feats.length, deferred: deferred.length,
    deferredByTier: count(deferred.map((f) => ({ tier: f.scope.tier })), 'tier'),
    combat: scoped('combat').length, skill: scoped('skill').length, both: feats.filter((f) => f.domains.length === 2).length,
    byClassification: count(feats, 'classification'),
    combatByClassification: count(scoped('combat'), 'classification'), skillByClassification: count(scoped('skill'), 'classification'),
    pendingReviewProvisional: count(feats.filter((f) => f.provisional), 'provisional'),
    complete: feats.filter((f) => f.classification === 'VERIFIED' || f.classification === 'ADVISORY').length,
    withoutCertifiedRuleShape: feats.filter((f) => f.publishedBehaviorSource.startsWith('pack')).length,
    liveFoundryValidated: feats.filter((f) => f.openItems.liveFoundryValidation !== 'NOT_PERFORMED').length,
    // only items the matrix itself reports as still open (a feat may cite a question that has since been ruled)
    openGaps: uniq(feats.flatMap((f) => f.openItems.gaps)).filter((g) => (matrix.summary?.convergence?.openGaps ?? []).includes(g)).sort(),
    openRulesQuestions: uniq(feats.flatMap((f) => f.openItems.rulesQuestions)).filter((q) => (matrix.summary?.convergence?.openRulesQuestions ?? []).includes(q)).sort()
  };
  return { schemaVersion: 1, generator: 'tools/feat-scope/combat-skill-feat-inventory.mjs', source: path.relative(ROOT, MATRIX), totals, feats, deferredBacklog: deferred };
}

export function renderMarkdown(inv) {
  const t = inv.totals;
  const esc = (s) => String(s ?? '').replace(/\|/g, '\\|');
  const order = ['VERIFIED', 'ADVISORY', 'PARTIAL', 'NEEDS_CORRECTION', 'MISSING', 'BLOCKED', 'PENDING_REVIEW'];
  const row = (f) => `| ${esc(f.name)} | ${f.domains.join('+')} | ${f.classification}${f.provisional ? ` (hint: ${f.provisional})` : ''} | ${esc(f.review.family ?? '-')} | ${esc(f.runtimeOwners.slice(0, 2).join(', ') || '-')} | ${esc(f.testEvidence.slice(0, 2).join(', ') || '-')} | ${esc([...f.openItems.gaps, ...f.openItems.rulesQuestions].join(', ') || '-')} |`;
  return [
    '# Combat + Skills feat inventory', '',
    `Generated by \`${inv.generator}\` from \`${inv.source}\` (\`--write\`); do not edit by hand. JSON: \`data/audits/feat-scope/combat-skill-feat-inventory.json\`.`,
    'Classification is derived from the matrix\'s convergence review and rules coverage, never assigned by hand. `PENDING_REVIEW` feats have not been rules-reviewed; their hint comes from automation evidence only and is never counted as complete.', '',
    '## Totals', '',
    `- Registry ${t.registry}: ${t.scoped} mandatory in scope (combat ${t.combat}, skill ${t.skill}, both ${t.both}); ${t.deferred} in the deferred backlog (${Object.entries(t.deferredByTier).map(([k, v]) => `${k} ${v}`).join(', ')}).`,
    '- Scope is validated against the printed benefit: `DIRECT` feats modify combat or skill mechanics; `INCIDENTAL` feats only use a combat or skill event as a trigger or procedure for a benefit owned by another system; `OTHER_SYSTEM` feats belong primarily to another system; `OUTSIDE_DOMAINS` feats show no combat or skill evidence. Only `DIRECT` feats are mandatory targets.',
    `- In scope by classification: ${order.filter((k) => t.byClassification[k]).map((k) => `${k} ${t.byClassification[k]}`).join(', ')}.`,
    `- Combat: ${order.filter((k) => t.combatByClassification[k]).map((k) => `${k} ${t.combatByClassification[k]}`).join(', ')}.`,
    `- Skill: ${order.filter((k) => t.skillByClassification[k]).map((k) => `${k} ${t.skillByClassification[k]}`).join(', ')}.`,
    `- Complete (VERIFIED + ADVISORY): ${t.complete} of ${t.scoped}. Live Foundry validated: ${t.liveFoundryValidated}.`,
    `- Without a certified rule shape (published behavior taken from the pack benefit text, uncertified): ${t.withoutCertifiedRuleShape}.`,
    `- PENDING_REVIEW hints: ${Object.entries(t.pendingReviewProvisional).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}.`,
    `- Open engine-contract gaps referenced: ${t.openGaps.join(', ') || 'none'}. Open rules questions: ${t.openRulesQuestions.join(', ') || 'none'}.`, '',
    '## In-scope feats', '', '| Feat | Domains | Classification | Family | Runtime owner | Test evidence | Open items |', '|---|---|---|---|---|---|---|',
    ...order.flatMap((k) => inv.feats.filter((f) => f.classification === k).map(row)), '',
    '## Deferred backlog (outside Combat and Skills)', '',
    'Kept in the registry; still subject to every integrity and regression check. Not implemented in this scope.', '',
    '| Feat | Scope | Why not mandatory | Classification | Published behavior |', '|---|---|---|---|---|',
    ...inv.deferredBacklog.map((f) => `| ${esc(f.name)} | ${f.scope.tier} | ${esc(f.scope.basis)} | ${f.classification}${f.provisional ? ` (hint: ${f.provisional})` : ''} | ${esc(f.publishedBehavior[0] ?? '')} |`), ''
  ].join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const inv = buildInventory();
  const json = JSON.stringify(inv, null, 2) + '\n', md = renderMarkdown(inv);
  if (process.argv.includes('--write')) {
    fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true });
    fs.writeFileSync(OUT_JSON, json); fs.writeFileSync(OUT_MD, md);
    console.log(JSON.stringify(inv.totals));
  } else {
    const stale = [[OUT_JSON, json], [OUT_MD, md]].filter(([f, c]) => !fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== c).map(([f]) => path.relative(ROOT, f));
    if (stale.length) { console.error(`stale: ${stale.join(', ')}; run with --write`); process.exit(1); }
    console.log('combat + skills feat inventory current');
  }
}
