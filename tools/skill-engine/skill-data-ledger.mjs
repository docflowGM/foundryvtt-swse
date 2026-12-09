#!/usr/bin/env node
// Skill Engine hard cutover, stage 6: the skill data ledger. One traceable row for each of the 25 skills and each Skill Use source
// entries (pack records + 2 source-only), plus the registry's virtual uses, the published applications with no record (gaps), and an
// accounting of every application method in the unimported legacy module scripts/skills/skill-uses.js.
//
// Evidence: docs/audits/SWSE_Skill_Ecosystem_Canonical_Audit_Master.md (section 1A Table 4-2 matrix, P0 findings). That audit's proposed
// V2 schema (checkpoints 11-13) is NOT approved and is not implemented here. Only verified facts are encoded; anything unverified is a gap.
//
// Usage: node tools/skill-engine/skill-data-ledger.mjs --write | --check
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_JSON = path.join(ROOT, 'data/audits/skill-engine/skill-data-ledger.json');
const OUT_MD = path.join(ROOT, 'docs/audits/skill-engine-skill-data-ledger.md');
const readDb = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

// Core Rulebook Table 4-2 (printed p.62) as corrected by the October 2008 errata; Knowledge disciplines per printed p.68. Master audit 1A.
const KN = ['Jedi', 'Noble', 'Scoundrel', 'Scout'];
const ALL = ['Jedi', 'Noble', 'Scoundrel', 'Scout', 'Soldier'];
export const TABLE_4_2 = Object.freeze({
  acrobatics: { ability: 'dex', untrained: true, acp: true, classes: ['Jedi', 'Scoundrel'] },
  climb: { ability: 'str', untrained: true, acp: true, classes: ['Scout', 'Soldier'] },
  deception: { ability: 'cha', untrained: true, acp: false, classes: ['Noble', 'Scoundrel'] },
  endurance: { ability: 'con', untrained: true, acp: true, classes: ['Jedi', 'Scout', 'Soldier'] },
  gatherInformation: { ability: 'cha', untrained: true, acp: false, classes: ['Noble', 'Scoundrel'] },
  initiative: { ability: 'dex', untrained: true, acp: true, classes: ALL },
  jump: { ability: 'str', untrained: true, acp: true, classes: ['Jedi', 'Scout', 'Soldier'] },
  knowledgeBureaucracy: { ability: 'int', untrained: true, acp: false, classes: KN },
  knowledgeGalacticLore: { ability: 'int', untrained: true, acp: false, classes: KN },
  knowledgeLifeSciences: { ability: 'int', untrained: true, acp: false, classes: KN },
  knowledgePhysicalSciences: { ability: 'int', untrained: true, acp: false, classes: KN },
  knowledgeSocialSciences: { ability: 'int', untrained: true, acp: false, classes: KN },
  knowledgeTactics: { ability: 'int', untrained: true, acp: false, classes: ALL },
  knowledgeTechnology: { ability: 'int', untrained: true, acp: false, classes: KN },
  mechanics: { ability: 'int', untrained: false, untrainedAidAnother: true, acp: false, classes: ['Jedi', 'Scoundrel', 'Scout', 'Soldier'] },
  perception: { ability: 'wis', untrained: true, acp: false, classes: ALL },
  persuasion: { ability: 'cha', untrained: true, acp: false, classes: ['Noble', 'Scoundrel'] },
  pilot: { ability: 'dex', untrained: true, acp: false, classes: ALL },
  ride: { ability: 'dex', untrained: true, acp: true, classes: ['Noble', 'Scout'] },
  stealth: { ability: 'dex', untrained: true, acp: true, classes: ['Scoundrel', 'Scout'] },
  survival: { ability: 'wis', untrained: true, acp: false, classes: ['Scout'] },
  swim: { ability: 'str', untrained: true, acp: true, classes: ['Scout', 'Soldier'] },
  treatInjury: { ability: 'wis', untrained: true, acp: false, classes: ['Noble', 'Soldier'] },
  useComputer: { ability: 'int', untrained: true, acp: false, classes: ['Noble', 'Scoundrel', 'Soldier'] },
  useTheForce: { ability: 'cha', untrained: 'feat-gated', acp: false, classes: ['Jedi'] }
});

// Verified findings per record (master audit). status: corrected = applied through data/extraskilluses.json + the reconciler;
// recorded = known divergence kept as data, no correction applied (reason in note).
const AUDIT = {
  'Knowledge (expert/trained)': [['P0-014', 'P0-152'], 'corrected', 'trainedOnly true. Source time "instant" vs printed swift action is recorded; the record sits in the unreachable generic Knowledge bucket and the per-discipline virtual Expert Knowledge (swift) is the live authority.'],
  'Anticipate Enemy Strategy (Knowledge Tactics, trained)': [['P0-015', 'P0-030'], 'corrected', 'trainedOnly true. Unreachable generic bucket; the Knowledge (Tactics) virtual use is the live authority.'],
  'Knowledge (common)': [['P0-152'], 'recorded', 'Unreachable generic bucket; each discipline has a virtual Common Knowledge use (DC 10, untrained).'],
  'Reduce Falling Damage (Trained Only)': [['P0-026'], 'corrected', 'Climb -> Acrobatics (Core p.63).'],
  'Cross Difficult Terrain (Trained Only)': [['P0-027'], 'corrected', 'Survival -> Acrobatics (Core p.63).'],
  'Fighting Defensively (Trained Only)': [['P0-028', 'P0-139'], 'recorded', 'Combat-owned (Core p.152 Fight Defensively); the audit directs not to move it into a skill. Reference only.'],
  'Create defensive position (trained)': [['P0-029'], 'corrected', 'Stealth -> Survival, trained-only (Clone Wars Campaign Guide p.28).'],
  'Identify item function': [['P0-037'], 'corrected', 'Generic Knowledge -> Gather Information (Scum and Villainy p.20).'],
  'Increase vehicle speed (trained, swift)': [['P0-145', 'P0-154'], 'corrected', 'trainedOnly true. The errata free-action variant during all-out movement is not represented (table resolves it).'],
  'Jump long (DC formula)': [['P0-147'], 'recorded', 'DC depends on distance and run-up; no fixed DC is sent to the check.'],
  'Deceptive Information': [['P0-148'], 'corrected', 'The +5 difficulty modifier is no longer stored as DC 5; compared against Will Defense at the table.'],
  'Avoid Feint': [['P0-149'], 'corrected', 'Deception -> Initiative (defender rolls Initiative against the Deception result).'],
  'Create a diversion to hide (standard)': [['P0-149'], 'corrected', 'Stealth -> Deception.'],
  'Create a diversion to hide item (standard)': [['P0-149'], 'corrected', 'Stealth -> Deception.'],
  'Swim/Tread Water': [['P0-150'], 'recorded', 'Conflates hourly Endurance DC 15 exhaustion with Swim movement DCs; splitting needs authored values for both records.'],
  'Start Battle': [['P0-151'], 'corrected', 'No fixed DC 10: an order-setting roll, not a difficulty check.'],
  'Catch self when falling': [['P0-153'], 'recorded', 'Printed DC is surface DC +10 or +20 by case; the record states +20 only.'],
  'Climb at full speed (accelerated)': [['P0-153'], 'recorded', 'Printed rule is a -5 check penalty; the record says +5 DC (same pass/fail outcome). Shown as text, not applied.'],
  'Start battle while piloting (use Pilot for Initiative)': [['P0-154'], 'corrected', 'Initiative -> Pilot, trained-only (Pilot substitutes for Initiative).']
};

const COMBAT_ADJACENT = new Set(['Feint (standard)', 'Group Feint (full-round)', 'Avoid Feint', 'Dogfight (standard)', 'Start Battle',
  'Initiative (take 10 when appropriate)', 'Start battle while piloting (use Pilot for Initiative)', 'Snipe (from hiding, standard+move)']);

// Published applications with no Skill Use record, each with the reason it is not authored. Owner direction 2026-12-09: implement
// legitimate gaps through the existing Skill Use interfaces. Seven were added from verified master-audit values (High Jump, Fast Mount or
// Dismount, Find a Good Score, Hot Shot, Improvised Communication, Use Communications: Hail and Secure; packIds in data/extraskilluses.json).
// The rest stay here: a value the record needs is not verified in the repository, or the rule needs an interface the Skill Use contract
// does not have yet. None is silently treated as implemented.
// Gap categories (owner direction 2026-12-09: distinguish missing executable Skill Uses from modifiers, actions owned elsewhere and
// table-resolved applications; never inflate or conceal the count). Every gap carries exactly one category.
//   EXECUTABLE_BLOCKED_SOURCE  a real Skill Use roll; a value the record needs (DC, time, formula) is not in the verified evidence.
//   EXECUTABLE_BLOCKED_ENGINE  a real Skill Use roll, fully verified; the Skill Use contract lacks an input it needs.
//   SKILL_MODIFIER             not a roll: a substitution or a situational modifier on another check.
//   DOMAIN_WORKFLOW            a roll owned by another domain's workflow (vehicle crew), not a generic Skill Use.
// Until authored, each is resolved at the table with the printed rule; none claims automation.
export const GAP_CATEGORIES = Object.freeze(['EXECUTABLE_BLOCKED_SOURCE', 'EXECUTABLE_BLOCKED_ENGINE', 'SKILL_MODIFIER', 'DOMAIN_WORKFLOW']);
const RIDE_REASON = 'Core pp.72-73 per-task Ride DC table: the per-task DCs and actions are not transcribed in the verified evidence.';
export const GAPS = [
  { application: 'Jump Down', category: 'EXECUTABLE_BLOCKED_SOURCE', skill: 'jump', source: 'Core p.68 + errata', audit: ['P0-147'], reason: 'DC 15 and the margin rule are verified; the action time is not.' },
  ...['Guide with Knees', 'Stay in Saddle', 'Use Mount as Cover', 'Soft Fall', 'Leap', 'Control Mount in Battle']
    .map((application) => ({ application, category: 'EXECUTABLE_BLOCKED_SOURCE', skill: 'ride', source: 'Core pp.72-73', audit: ['P0-146'], reason: RIDE_REASON })),
  { application: 'Know Direction', category: 'EXECUTABLE_BLOCKED_SOURCE', skill: 'survival', source: 'Core pp.73-74', audit: [], reason: 'DC and time are not transcribed in the verified evidence.' },
  { application: 'Fly Casual', category: 'SKILL_MODIFIER', skill: 'pilot', source: 'Scum and Villainy p.20', audit: ['P0-036', 'P0-042'], reason: 'an alternate-skill authorization (Pilot for a Deception check), not a roll of its own; needs a substitution declaration, and the Deception basis values are not transcribed.' },
  { application: 'Booby Trap', category: 'EXECUTABLE_BLOCKED_SOURCE', skill: 'mechanics', source: 'Scum and Villainy pp.19-20', audit: ['P0-036'], reason: 'the DC formula from desired damage dice is not verified (master audit: exact formula must be verified before use).' },
  { application: 'Quick Search', category: 'EXECUTABLE_BLOCKED_ENGINE', skill: 'perception', source: 'Scum and Villainy pp.19-20', audit: ['P0-036', 'P0-042'], reason: 'verified (trained, full-round, -10 on the check); the canonical skill check has no Skill Use check-modifier input yet, and showing -10 without applying it would be false automation.' },
  { application: 'Extended Survival', category: 'EXECUTABLE_BLOCKED_SOURCE', skill: 'survival', source: 'Force Unleashed Campaign Guide p.31', audit: ['P0-045'], reason: 'DC 20 and the effect are verified; the setup time is not.' },
  { application: 'Extreme Conditions (situational modifier)', category: 'SKILL_MODIFIER', skill: 'climb', source: 'Force Unleashed Campaign Guide p.29', audit: ['P0-046'], reason: 'a declared situational DC modifier (+5 per condition), not a roll; needs a declared-context modifier on the Climb check.' },
  { application: 'Use Sensors', category: 'DOMAIN_WORKFLOW', skill: 'useComputer', source: 'Starships of the Galaxy p.19', audit: ['P0-056'], reason: 'a sensor-operator family with range and power-state penalties; belongs to the crew/operator workflow (master audit P0-056), not a generic roll.' }
];

// Virtual uses the registry builds at read time (scripts/utils/extra-skill-use-registry.js). Actor-dependent feat/talent virtual uses
// (Medical Secrets, survival feat enhancements) are owned by their grants and listed in the cutover document, not here.
const KNOWLEDGE_KEYS = Object.keys(TABLE_4_2).filter((k) => k.startsWith('knowledge'));
export const VIRTUAL_USES = [
  ...KNOWLEDGE_KEYS.map((k) => ({ key: `${k}-common-knowledge`, skill: k, label: 'Common Knowledge', dc: 10, trainedOnly: false, time: 'no action / GM adjudicated', source: 'Core p.68' })),
  ...KNOWLEDGE_KEYS.map((k) => ({ key: `${k}-expert-knowledge`, skill: k, label: 'Expert Knowledge (Trained Only)', dc: null, dcText: '15-25', trainedOnly: true, time: 'swift action', source: 'Core p.68' })),
  { key: 'knowledge-tactics-anticipate-enemy-strategy', skill: 'knowledgeTactics', label: 'Anticipate Enemy Strategy (Trained Only)', dc: null, dcText: "target's Will Defense or 10 + target CL", trainedOnly: true, time: 'move action', source: 'Clone Wars Campaign Guide p.27' },
  { key: 'knowledge-tactics-battlefield-tactics', skill: 'knowledgeTactics', label: 'Battlefield Tactics (Trained Only)', dc: 20, trainedOnly: true, time: '3 swift actions on consecutive rounds', source: 'Clone Wars Campaign Guide' },
  { key: 'mechanics-aid-another', skill: 'mechanics', label: 'Aid Another (Mechanics)', dc: 10, trainedOnly: false, time: 'standard action', source: 'Core Aid Another + October 2008 errata (untrained Aid Another)' }
];

// Every application method of the unimported legacy module scripts/skills/skill-uses.js, and where that application now lives.
// pack:<application> | virtual:<key> | gap:<application> | generic:<skill> (the skill's ordinary check).
export const LEGACY_METHODS = {
  'JumpUses.longJump': 'pack:Jump long (DC formula)', 'JumpUses.highJump': 'pack:High Jump', 'JumpUses.jumpDown': 'gap:Jump Down',
  'KnowledgeUses.commonKnowledge': 'virtual:<knowledge>-common-knowledge', 'KnowledgeUses.expertKnowledge': 'virtual:<knowledge>-expert-knowledge',
  'KnowledgeUses.anticipateEnemyStrategy': 'virtual:knowledge-tactics-anticipate-enemy-strategy', 'KnowledgeUses.battlefieldTactics': 'virtual:knowledge-tactics-battlefield-tactics',
  'MechanicsUses.disableDevice': 'pack:Disable Device — Simple', 'MechanicsUses.handleExplosives': 'pack:Handle Explosives / Set Detonator',
  'MechanicsUses.juryRig': 'pack:Jury-rig (trained, temporary repair)', 'MechanicsUses.repair': 'pack:Repair object (trained)',
  'PerceptionUses.avoidSurprise': 'pack:Avoid Surprise', 'PerceptionUses.eavesdrop': 'pack:Eavesdrop', 'PerceptionUses.noticeTargets': 'pack:Notice Targets',
  'PerceptionUses.search': 'pack:Search Area', 'PerceptionUses.senseDeception': 'pack:Sense Deception', 'PerceptionUses.senseInfluence': 'pack:Sense Influence',
  'PerceptionUses.longRangeSpotter': 'pack:Long-Range Spotter (Trained Only)',
  'PersuasionUses.changeAttitude': 'pack:Persuasion (change attitude, full-round)', 'PersuasionUses.haggle': 'pack:Haggle (reduce or add 50% price)',
  'PersuasionUses.intimidate': 'pack:Intimidate to coerce (full-round)', 'PersuasionUses.bribery': 'pack:Bribery (officials)',
  'PersuasionUses.improvisedCommunication': 'pack:Improvised Communication',
  'PilotUses.engageTheEnemy': 'pack:Start battle while piloting (use Pilot for Initiative)', 'PilotUses.increaseVehicleSpeed': 'pack:Increase vehicle speed (trained, swift)',
  'PilotUses.flyCasual': 'gap:Fly Casual', 'PilotUses.starshipStealth': 'unverified:Starship Stealth (no verified source in the repository; not authored)',
  'RideUses.guideWithKnees': 'gap:Guide with Knees', 'RideUses.stayInSaddle': 'gap:Stay in Saddle', 'RideUses.useMountAsCover': 'gap:Use Mount as Cover',
  'RideUses.softFall': 'gap:Soft Fall', 'RideUses.leap': 'gap:Leap', 'RideUses.controlMountInBattle': 'gap:Control Mount in Battle',
  'RideUses.fastMountOrDismount': 'pack:Fast Mount or Dismount',
  'SurvivalUses.basicSurvival': 'pack:Basic survival (24h)', 'SurvivalUses.endureExtremeTemperatures': 'pack:Endure Extreme Temperatures (Requires Field Kit)',
  'SurvivalUses.knowDirection': 'gap:Know Direction', 'SurvivalUses.track': 'pack:Track (trained)',
  'SurvivalUses.createDefensivePosition': 'pack:Create defensive position (trained)', 'SurvivalUses.extendedSurvival': 'gap:Extended Survival',
  'SwimUses.swim': 'pack:Swim/Tread Water', 'SwimUses.holdBreach': 'pack:Hold Breath',
  'TreatInjuryUses.firstAid': 'pack:First Aid (requires medpac)', 'TreatInjuryUses.longTermCare': 'pack:Long-Term Care (8 hours per day max)',
  'TreatInjuryUses.performSurgery': 'pack:Perform Surgery (trained, surgery kit, 1 hour)', 'TreatInjuryUses.revivify': 'pack:Revivify (trained, medkit, within 1 round of death)',
  'TreatInjuryUses.treatDisease': 'pack:Treat Disease (trained, medical kit, 8 hours)', 'TreatInjuryUses.treatPoison': 'pack:Treat Poison (trained, medical kit)',
  'UseComputerUses.accessInformation': 'pack:Access information — General', 'UseComputerUses.improveAccess': 'pack:Improve Access (trained)',
  'UseComputerUses.issueRoutineCommand': 'pack:Issue Routine Command', 'UseComputerUses.backtrail': 'pack:Backtrail (trained)',
  'UseTheForceUses.forceTrance': 'pack:Force Trance (Use the Force, Trained Only)', 'UseTheForceUses.moveLightObject': 'pack:Move Light Object (Use the Force, Trained Only)',
  'UseTheForceUses.searchYourFeelings': 'pack:Search Your Feelings (Use the Force)', 'UseTheForceUses.senseForce': 'pack:Sense Force — Disturbances (Use the Force, Trained Only, Automatic)',
  'UseTheForceUses.senseSurroundings': 'pack:Sense Surroundings (Use the Force)', 'UseTheForceUses.telepathy': 'pack:Telepathy — Same Planet (Use the Force)',
  'UseTheForceUses.placeOtherInForceTrance': 'pack:Place Other in Force Trance (Use the Force, Trained Only)', 'UseTheForceUses.breathControl': 'pack:Breath Control (Use the Force, Trained Only)',
  'AcrobaticsUses.balance': 'pack:Balance', 'AcrobaticsUses.tumble': 'pack:Tumble (Trained Only)', 'ClimbUses.climbSurface': 'pack:Surface with handholds/footholds',
  'DeceptionUses.makeDeceptionCheck': 'pack:Deceptive Appearance (disguise)', 'EnduranceUses.forcedMarch': 'pack:Forced March', 'EnduranceUses.holdBreathe': 'pack:Hold Breath',
  'GatherInformationUses.learnNewsAndRumors': 'pack:Gather Information (general)',
  'GatherInformationUses.locateIndividual': 'unverified:Locate Individual (no verified source text in the repository; covered by the general Gather Information check at the table)'
};

function requirementsOf(sys) {
  const out = [];
  if (sys.requiresForceSensitivity) out.push('Force Sensitivity (Use the Force access)');
  if (sys.requiresDroid) out.push('roller is a droid');
  if (sys.requiresShieldGenerator) out.push('shield generator installed');
  const paren = /\(([^)]*(?:requires|kit|medpac|medkit|talent)[^)]*)\)/i.exec(sys.application);
  if (paren) out.push(`as named: ${paren[1]}`);
  return out;
}

function domainOf(sys) {
  if (AUDIT[sys.application]?.[0]?.includes('P0-028')) return 'combat-owned (reference only)';
  if (sys.restoreShieldRating) return 'shields: ActorEngine.rechargeShields via SkillUseFilter dispatch';
  if (sys.skill === 'useTheForce') return 'Force: Use the Force check; any power effect stays Force-domain';
  if (COMBAT_ADJACENT.has(sys.application)) return 'combat-adjacent: rolled here, consequence resolved by the combat workflow or the table';
  if (/^Disable Device/.test(sys.application)) return 'skill check; Quick Sabotage action economy via the shared planner';
  return 'skill check; outcome resolved at the table';
}

export function buildSkillDataLedger() {
  const pack = readDb('packs/extraskilluses.db');
  const source = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/extraskilluses.json'), 'utf8'));
  const skillsDb = readDb('packs/skills.db');
  const classes = readDb('packs/classes.db').filter((c) => c.system.base_class === true);
  const skillById = new Map(skillsDb.map((s) => [s._id, s.name]));
  const keyOfName = (name) => name.replace(/\s+(\w)/g, (_, c) => c.toUpperCase()).replace(/^\w/, (c) => c.toLowerCase());
  const classAccess = (key) => classes.filter((c) => c.system.class_skills.some((ref) => {
    const name = skillById.get(ref);
    if (name) return keyOfName(name) === key;
    if (!key.startsWith('knowledge')) return false;
    return /all skills/i.test(ref) || (key === 'knowledgeTactics' && /Tactics/.test(ref));
  })).map((c) => c.name).sort();
  const packKeys = new Set(Object.keys(TABLE_4_2));

  const skills = Object.entries(TABLE_4_2).map(([key, ref]) => {
    const classesNow = classAccess(key);
    const missing = ref.classes.filter((c) => !classesNow.includes(c));
    const extra = classesNow.filter((c) => !ref.classes.includes(c));
    return {
      key, ability: ref.ability, untrained: ref.untrained, untrainedAidAnother: ref.untrainedAidAnother ?? false, armorCheckPenalty: ref.acp,
      classAccess: { table42: ref.classes, classesDb: classesNow, agrees: !missing.length && !extra.length, missing, extra },
      skillUses: pack.filter((d) => d.system.skill === key).length,
      virtualUses: VIRTUAL_USES.filter((v) => v.skill === key).length,
      gaps: GAPS.filter((g) => g.skill === key).map((g) => g.application)
    };
  });

  const bySource = new Map(source.map((e) => [e.application, e]));
  const skillUses = pack.map((doc) => {
    const sys = doc.system;
    const src = bySource.get(sys.application);
    const audit = AUDIT[sys.application];
    return {
      id: doc._id, application: sys.application,
      source: { sourcebook: sys.sourcebook ?? null, page: sys.page ?? null, sourceText: 'data/extraskilluses.json' },
      skill: sys.skill, skillLabel: sys.skillLabel,
      training: sys.trainedOnly ? 'trained-only' : 'untrained allowed (subject to the skill)',
      requirements: requirementsOf(sys),
      timing: sys.time ?? null,
      dc: typeof sys.dc === 'number' ? { mode: 'fixed', value: sys.dc } : { mode: 'table', value: null, text: sys.dcText ?? null },
      modifiers: 'canonical skill total (ModifierEngine typed stacking); no use-specific modifier is applied',
      rerolls: 'skill-level grants only (SkillFeatResolver.getSkillRerollOptions for the owning skill)',
      take10or20: sys.take10 === false ? 'Take 10 prohibited (enforced by takeXRule)' : sys.take20 === false ? 'Take 20 prohibited (enforced by takeXRule)'
        : sys.skill === 'acrobatics' ? 'Take 10 and Take 20 prohibited for Acrobatics (enforced by takeXRule)' : 'general Take 10/20 rules (enforced by takeXRule)',
      resources: sys.restoreShieldRating ? [`restores ${sys.restoreShieldRating} shield rating`] : [],
      owningDomain: domainOf(sys),
      runtimeStatus: packKeys.has(sys.skill) ? 'reachable (Skill Uses panel of the owning skill)' : 'unreachable bucket (superseded by per-discipline virtual uses)',
      sourceMatches: Boolean(src),
      audit: audit ? { refs: audit[0], status: audit[1], note: audit[2] } : null
    };
  });
  const sourceOnly = source.filter((e) => !pack.some((d) => d.system.application === e.application))
    .map((e) => ({ application: e.application, DC: e.DC ?? null, note: 'source text only; no pack record (not a rollable application: a modifier note and a talent-gated Use the Force option)' }));

  const legacy = Object.entries(LEGACY_METHODS).map(([method, home]) => {
    const [kind, target] = home.split(/:(.*)/s);
    const resolved = kind === 'pack' ? pack.some((d) => d.system.application === target)
      : kind === 'virtual' ? (target.startsWith('<knowledge>') || VIRTUAL_USES.some((v) => v.key === target))
      : kind === 'gap' ? GAPS.some((g) => g.application === target) : kind === 'unverified';
    return { method, kind, target, resolved };
  });

  const totals = {
    skills: skills.length,
    skillUseSourceEntries: source.length,
    packRecords: pack.length,
    sourceOnly: sourceOnly.length,
    fixedDc: skillUses.filter((u) => u.dc.mode === 'fixed').length,
    tableDc: skillUses.filter((u) => u.dc.mode === 'table').length,
    trainedOnly: skillUses.filter((u) => u.training === 'trained-only').length,
    unreachable: skillUses.filter((u) => u.runtimeStatus.startsWith('unreachable')).length,
    auditCorrected: skillUses.filter((u) => u.audit?.status === 'corrected').length,
    auditRecorded: skillUses.filter((u) => u.audit?.status === 'recorded').length,
    virtualUses: VIRTUAL_USES.length,
    gaps: GAPS.length,
    gapsByCategory: Object.fromEntries(GAP_CATEGORIES.map((c) => [c, GAPS.filter((g) => g.category === c).length])),
    classAccessDisagreements: skills.filter((s) => !s.classAccess.agrees).map((s) => s.key),
    legacyMethods: legacy.length,
    legacyResolved: legacy.filter((l) => l.resolved).length,
    legacyByKind: legacy.reduce((acc, l) => ({ ...acc, [l.kind]: (acc[l.kind] ?? 0) + 1 }), {})
  };
  return { schemaVersion: 1, generator: 'tools/skill-engine/skill-data-ledger.mjs', totals, skills, skillUses, sourceOnly, virtualUses: VIRTUAL_USES, gaps: GAPS, legacyMethods: legacy };
}

export function renderMarkdown(ledger) {
  const t = ledger.totals;
  const esc = (s) => String(s ?? '').replace(/\|/g, '\\|');
  const lines = [
    '# Skill Engine — Skill Data Ledger (stage 6)', '',
    `Generated by \`${ledger.generator}\` (\`--write\`); do not edit by hand. Machine-readable form: \`data/audits/skill-engine/skill-data-ledger.json\`.`,
    'Evidence: `docs/audits/SWSE_Skill_Ecosystem_Canonical_Audit_Master.md` (1A, P0 findings). Its proposed V2 schema is not approved and not implemented.', '',
    '## Totals', '',
    `- Skills: ${t.skills} (18 Table 4-2 rows with seven Knowledge disciplines). Class-access disagreements with Table 4-2: ${t.classAccessDisagreements.join(', ') || 'none'}.`,
    `- Skill Use source entries: ${t.skillUseSourceEntries} = ${t.packRecords} pack records + ${t.sourceOnly} source-only.`,
    `- Pack records: ${t.fixedDc} fixed DC, ${t.tableDc} table/opposed/variable DC; ${t.trainedOnly} trained-only; ${t.unreachable} in the unreachable generic Knowledge bucket.`,
    `- Audit findings on records: ${t.auditCorrected} corrected, ${t.auditRecorded} recorded without correction.`,
    `- Virtual uses: ${t.virtualUses}. Published applications with no record (gaps): ${t.gaps} (${Object.entries(t.gapsByCategory).map(([c, n]) => `${c} ${n}`).join(', ')}).`,
    `- Legacy \`scripts/skills/skill-uses.js\` methods: ${t.legacyMethods}, all accounted for (${Object.entries(t.legacyByKind).map(([k, v]) => `${k} ${v}`).join(', ')}).`, '',
    '## Skills', '',
    '| Skill | Ability | Untrained | ACP | Table 4-2 classes | classes.db agrees | Uses | Virtual | Gaps |', '|---|---|---|---|---|---|---|---|---|',
    ...ledger.skills.map((s) => `| ${s.key} | ${s.ability} | ${s.untrained === true ? 'yes' : s.untrained === false ? (s.untrainedAidAnother ? 'no (Aid Another yes)' : 'no') : s.untrained} | ${s.armorCheckPenalty ? 'yes' : 'no'} | ${s.classAccess.table42.join(', ')} | ${s.classAccess.agrees ? 'yes' : `no (missing ${s.classAccess.missing.join(', ') || '-'}; extra ${s.classAccess.extra.join(', ') || '-'})`} | ${s.skillUses} | ${s.virtualUses} | ${s.gaps.join(', ') || '-'} |`), '',
    '## Skill Uses (pack records)', '',
    'Common to every row: modifiers are the canonical skill total (ModifierEngine typed stacking) with no use-specific modifier; rerolls are the owning skill\'s grants; Take 10/20 is table-adjudicated.', '',
    '| Application | Skill | Training | Timing | DC | Requirements / resources | Owning domain | Runtime | Audit |', '|---|---|---|---|---|---|---|---|---|',
    ...ledger.skillUses.map((u) => `| ${esc(u.application)} | ${u.skill} | ${u.training === 'trained-only' ? 'trained' : 'untrained ok'} | ${esc(u.timing)} | ${u.dc.mode === 'fixed' ? u.dc.value : `table: ${esc(u.dc.text)}`} | ${esc([...u.requirements, ...u.resources].join('; ') || '-')} | ${esc(u.owningDomain)} | ${u.runtimeStatus.startsWith('reachable') ? 'reachable' : 'unreachable bucket'} | ${u.audit ? `${u.audit.refs.join('/')} ${u.audit.status}: ${esc(u.audit.note)}` : '-'} |`), '',
    '## Source-only entries', '', ...ledger.sourceOnly.map((s) => `- ${s.application} — ${s.note}`), '',
    '## Virtual uses (registry, read time)', '', ...ledger.virtualUses.map((v) => `- \`${v.key}\` (${v.skill}): ${v.label}; DC ${v.dc ?? v.dcText}; ${v.trainedOnly ? 'trained-only' : 'untrained allowed'}; ${v.time}; ${v.source}`), '',
    '## Gaps (published, no record; not authored)', '', ...ledger.gaps.map((g) => `- ${g.application} [${g.category}] (${g.skill}; ${g.source}${g.audit.length ? `; ${g.audit.join(', ')}` : ''}): ${g.reason}`), '',
    '## Legacy `scripts/skills/skill-uses.js` accounting', '', '| Method | Now | Target | Resolved |', '|---|---|---|---|',
    ...ledger.legacyMethods.map((l) => `| ${l.method} | ${l.kind} | ${esc(l.target)} | ${l.resolved ? 'yes' : 'NO'} |`), ''
  ];
  return lines.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ledger = buildSkillDataLedger();
  const json = JSON.stringify(ledger, null, 2) + '\n';
  const md = renderMarkdown(ledger);
  if (process.argv.includes('--write')) {
    fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true });
    fs.writeFileSync(OUT_JSON, json); fs.writeFileSync(OUT_MD, md);
    console.log(`skill data ledger written: ${JSON.stringify(ledger.totals)}`);
  } else {
    const stale = [[OUT_JSON, json], [OUT_MD, md]].filter(([f, c]) => !fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== c).map(([f]) => path.relative(ROOT, f));
    if (stale.length) { console.error(`stale: ${stale.join(', ')}; run with --write`); process.exit(1); }
    console.log('skill data ledger current');
  }
}
