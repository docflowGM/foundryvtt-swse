// EVIDENCE ONLY — not an operational feat authority: nothing under scripts/, templates/ or the generator may read this tool's output (enforced by tests/feat-mechanical-matrix-current.test.mjs).
// Phase 5C-M0: 353-feat mechanical authority and implementation matrix. READ-ONLY evidence generator: it changes no feat data, hook, or rule and makes
// no rules ruling. Dispositions are PROPOSED by deterministic evidence rules and carry an evidence level; they are not certified decisions.
//   node tools/architecture-census/feat-mechanical-matrix.mjs --write | --check
import fs from 'node:fs';
import path from 'node:path';
import { buildFeatNormalizationDiff, registeredHookModules } from '../../tests/helpers/feat-normalization-diff.mjs';
import { registerFoundryPathLoader } from '../../tests/helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../../tests/helpers/foundry-shim/globals.mjs';
import { simulateProduction } from '../../tests/helpers/feat-live-simulation.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT_JSON = `${root}/data/audits/architecture-census/implementation/feat-mechanical-matrix.json`;
const OUT_MD = `${root}/docs/audits/feat-mechanical-matrix.md`;
const META_ONLY = new Set(['mechanicsMode', 'applicationScope', 'staticSheetPolicy', 'requiresRuntimeContext', 'requiresSelectedChoice', 'conditionSummary', 'predicateRequirements', 'metadataPhase', 'metadataNotes', 'description', 'implementationStatus', 'executionModel', 'subType', 'status']);


// Feats whose printed text was compared with the shipped declaration and runtime in this investigation (reference/sourcebooks OCR; PDF page confirmation owed).
// Everything not listed is UNVERIFIED by design: no bulk source verification is claimed.
const VERIFIED = {
  'Power Attack': { status: 'DEFECT_CONFIRMED', evidence: 'Core Rulebook p.87: cap is BAB (approved ruling); pack max 5 + resolver default/clamp min(BAB,5) (trace #4). Not fixable feat-side: the ATTACK_OPTION slider contract cannot express a BAB bound without a sentinel or arbitrary constant; ENGINE_CONTRACT_GAP ECG-001 (tests/feat-m1b-power-attack-contract-gap.test.mjs), owner approval required' },
  'Melee Defense': { status: 'CONSISTENT_WITH_PRINT', evidence: 'Core Rulebook p.86: up to -5, not above BAB; hook max 99 is skipped in production (trace #5)' },
  'Improved Charge': { status: 'CONSISTENT_WITH_PRINT', evidence: 'Core Rulebook p.85: non-straight charge, direction change; pack matches; divergent hook claim has no printed support and does not run' },
  'Controlled Rage': { status: 'RULES_QUESTION', evidence: 'Force Unleashed p.33; activation consistent; end-of-rage timing representation = AUD-RQ-FEA-004 (DEFERRED_RULES_REVIEW)' },
  'Extra Rage': { status: 'CONSISTENT_WITH_PRINT', evidence: 'Core Rulebook p.85 certified shape (+1 use per selection). M0 found two RAGE_USES_BONUS rules summed (3); corrected in M1B-2a (approved ruling): feat-side hook guards by rule type, RageEngine counts one contribution per item instance (tests/feat-m1b-extra-rage.test.mjs; trace #1)' },
  'Dreadful Rage': { status: 'DUPLICATE_HARMLESS', evidence: 'Core Rulebook p.84; duplicate override rule, engine takes max()' },
  'Targeted Area': { status: 'DEFECT_CODE_TRACED', evidence: 'Unknown Regions (page to confirm): +5 to one selected target; roll-level +5 applies to all targets; per-target packet path has no producer (trace #3)' },
  'Point-Blank Shot': { status: 'CONSISTENT_WITH_PRINT', evidence: 'Core Rulebook: +1 ranged attack and +1 damage within point-blank. M1A probe found damage +2 (typed pool + ScopedCombatFeatResolver); corrected in M1B-1 feat-side: the name-keyed fallback defers to the typed pool when the record declares a pool-owned damage modifier (tests/feat-m1b-point-blank-shot.test.mjs). Attack +1 remains name-keyed: the typed attack modifier has no sanctioned reader (ECG-002)' },
  'Rapid Shot': { status: 'DEFECT_CONFIRMED', evidence: 'Core Rulebook p.88: -2 attack, +1 die; alone matches. Owner ruling AUD-RQ-FEA-005 (2026-12-05): only the greatest applicable extra-dice contribution in a non-stacking group applies; combined probes currently stack. Fix owned by the general workstream (ECG-004; spec tests/contract-gap-specs/ecg-004-extra-damage-non-stacking.spec.mjs). Str<13 and ammo clauses FOUNDRY_TEST_REQUIRED' },
  'Rapid Strike': { status: 'DEFECT_CONFIRMED', evidence: 'Core Rulebook p.88: -2 attack, +1 die; alone matches. Rapid Strike + Mighty Swing gives +2 dice. Owner ruling AUD-RQ-FEA-005 (2026-12-05): only the greatest applicable extra-dice contribution in a non-stacking group applies; combined probes currently stack. Fix owned by the general workstream (ECG-004; spec tests/contract-gap-specs/ecg-004-extra-damage-non-stacking.spec.mjs)' },
  'Burst Fire': { status: 'DEFECT_CONFIRMED', evidence: 'Core Rulebook: -5 attack, +2 dice, autofire; alone matches. Owner ruling AUD-RQ-FEA-005 (2026-12-05): only the greatest applicable extra-dice contribution in a non-stacking group applies; combined probes currently stack. Fix owned by the general workstream (ECG-004; spec tests/contract-gap-specs/ecg-004-extra-damage-non-stacking.spec.mjs). Joint declaration with Rapid Shot needs attack-declaration/ammunition validation (not assumed legal)' },
  'Dual Weapon Mastery II': { status: 'CONSISTENT_WITH_PRINT', evidence: 'Core Rulebook: -2 instead of -10 full-attack penalty; implemented name-keyed in scripts/combat/multi-attack.js getDualWeaponPenalty; hook rule DUAL_WEAPON_MASTERY_PENALTY has no reader' },
  'Martial Arts II': { status: 'CONSISTENT_WITH_PRINT', evidence: 'Core Rulebook p.86: one unarmed die step and +1 dodge Reflex (stacking); pack rule + modifier match; orphan hook unregistered. M1C: shipped PASSIVE/STATE so DefenseCalculator applies the dodge once and flat-footed strips it (tests/feat-m1c-passive-defense-family.test.mjs)' },
  'Martial Arts I': { status: 'CONSISTENT_WITH_PRINT', evidence: 'Core Rulebook p.86: one unarmed die step and +1 dodge Reflex. M1C: PASSIVE/STATE; Reflex +1 once, lost when flat-footed (established: v2 math-integrity ledger, Flat-Footed Reflex domain); orphan hook unregistered' },
  'Martial Arts III': { status: 'CONSISTENT_WITH_PRINT', evidence: 'Core Rulebook p.86: another unarmed die step and +1 dodge Reflex stacking with I and II. M1C: PASSIVE/STATE; I-III total +3 Reflex, all lost when flat-footed' },
  'Improved Defenses': { status: 'CONSISTENT_WITH_PRINT', evidence: 'Core Rulebook p.85: +1 Reflex, Fortitude and Will. M1C: three untyped modifiers via PassiveAdapter -> ModifierEngine -> DefenseCalculator adjustments, +1 each, once; hp-recompute-hooks supplies them only when an item has no modifiers' },
  'Deadeye': { status: 'DEFECT_CONFIRMED', evidence: 'Core Rulebook p.84: after aiming, +1 weapon die; alone matches. Owner ruling AUD-RQ-FEA-005 (2026-12-05): only the greatest applicable extra-dice contribution in a non-stacking group applies; combined probes currently stack. Fix owned by the general workstream (ECG-004; spec tests/contract-gap-specs/ecg-004-extra-damage-non-stacking.spec.mjs)' },
  'Careful Shot': { status: 'CONSISTENT_WITH_PRINT', evidence: 'Core Rulebook p.82: +1 ranged attack after aiming. M1C: real resolver + production middleware; +1 only with aim, selection and a ranged weapon; live hook is a no-op for the shipped record' },
  'Powerful Charge': { status: 'CONSISTENT_WITH_PRINT', evidence: 'Core Rulebook p.87: charging, additional +2 melee attack and +1/2 level damage. M1C: real resolver + production middleware; only when charging, selected, melee' },
  'Force Boon': { status: 'CONSISTENT_WITH_PRINT', evidence: 'Core Rulebook p.85: +3 Force Points each level. M1C: ForcePointsService.getMax and progression calculateMaxForcePointsForBuildPlan add +3 to the per-level allotment at L1/4/10; duplicate record counted once (feat-side resolver dedupe, M1C). Daily-FP house-rule mode not certified' },
  'Strong in the Force': { status: 'CONSISTENT_WITH_PRINT', evidence: 'Core Rulebook p.88: d8s instead of d6s when a Force Point adjusts an attack, skill or ability check. M1C: ForcePointsService.getDieSize d8 for those contexts, dice count unchanged. Scope: the die path is not context-gated (pinned; no non-qualifying caller identified)' },
  'Extra Second Wind': { status: 'DEFECT_CONFIRMED', evidence: 'Core Rulebook p.85: +1 Second Wind/day per selection, encounter cap kept, repeatable; nonheroic first selection grants 1/day. M1C: heroic 1/2/3 correct, cap kept; acquisition repeatability fixed (FeatEngine.repeatables). Nonheroic counts wrong (0/1/2/3 ruled; engine gives 1/2/3/4): ECG-006 APPROVED 2026-12-05 for the general workstream (protected SecondWindRules)' },
  'Toughness': { status: 'CONSISTENT_WITH_PRINT', evidence: 'Core Rulebook p.88: +1 HP per character level. M1C: MetaResourceFeatResolver.getHitPointMaxBonus = level; hp-accounting ledger delta +level on acquisition, +1 per level-up; legacy hp.max +5 disabled; duplicate record counted once (feat-side dedupe, M1C)' },
  'Weapon Focus': { status: 'DEFECT_CONFIRMED', evidence: 'Core Rulebook p.89: +1 attack with the chosen group; repeatable for different selections; benefits do not stack. M1C: legal selections correct (single typed applicator, independent groups, duplicate choice rejected at acquisition). Duplicate same-choice records reaching the engine give +2 (owner ruling 2026-12-05: must be +1): ECG-005, protected consumer change' },
  'Mighty Swing': { status: 'DEFECT_CONFIRMED', evidence: 'Alone +1 weapon die (probe). Rapid Strike + Mighty Swing gives +2 dice. Owner ruling AUD-RQ-FEA-005 (2026-12-05): only the greatest applicable extra-dice contribution in a non-stacking group applies; combined probes currently stack. Fix owned by the general workstream (ECG-004; spec tests/contract-gap-specs/ecg-004-extra-damage-non-stacking.spec.mjs). Swift-action cost not certified' },
};
const CARRIER_OWNER_HINT = { modifiers: 'ModifierEngine', skillCheckBonuses: 'SkillFeatResolver', skillRerolls: 'SkillFeatResolver', resourceRules: 'MetaResourceFeatResolver / resource adapters', actionRules: 'combat action eligibility / reaction engine', reactionRules: 'reaction engine', conditionalDefenseBonuses: 'ForceExecutor' };

// ---- runtime source index (excludes feat normalization hooks and scripts/patches so a literal reader must be a real consumer) ----
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) files.push(p); } })(`${root}/scripts`);
const consumerText = files.filter((f) => !/normalization-hooks\.js$/.test(f) && !f.includes('/scripts/patches/')).map((f) => [path.relative(root, f), fs.readFileSync(f, 'utf8')]);
const HANDLER_DIRS = ['scripts/engine/combat/', 'scripts/engine/feats/', 'scripts/engine/effects/', 'scripts/engine/force/', 'scripts/engine/abilities/', 'scripts/engine/actions/', 'scripts/engine/roll/', 'scripts/engine/skills/', 'scripts/governance/', 'scripts/rolls/', 'scripts/combat/'];
const litCache = new Map();
function consumersOf(lit) {
  if (!lit) return [];
  if (litCache.has(lit)) return litCache.get(lit);
  const hit = consumerText.filter(([, t]) => t.includes(`'${lit}'`) || t.includes(`"${lit}"`) || t.includes(`\`${lit}\``) || new RegExp(`\\.${lit}\\b`).test(t)).map(([f]) => f).sort();
  litCache.set(lit, hit); return hit;
}
const nameLit = (n) => String(n).replace(/'/g, "\\'");
function namedConsumers(name) { // engine files (not hooks/patches) naming the feat literally
  const lower = name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const re = [`'${nameLit(name)}'`, `"${name}"`, ...(lower.includes(' ') ? [`'${lower}'`, `"${lower}"`] : [])];
  return consumerText.filter(([f, t]) => HANDLER_DIRS.some((d) => f.startsWith(d)) && re.some((r) => t.includes(r))).map(([f]) => f).sort();
}


// ---- engine-contract evidence: which fields of a declaration does the designated V2 consumer actually read, and which function reads it ----
const DISPLAY_KEYS = new Set(['label', 'summary', 'description', 'source', 'note', 'notes', 'title', 'text', 'conditionSummary']);
const CONTRACT_FILES = {
  ATTACK_OPTION: ['scripts/engine/combat/combat-option-resolver.js', 'scripts/engine/combat/combat-roll-math.js', 'scripts/engine/combat/damage-packet-rules.js', 'scripts/engine/abilities/attack-option/', 'scripts/engine/roll/expression/', 'scripts/engine/feats/core-attack-option-runtime-patches.js', 'scripts/engine/feats/core-attack-option-action-economy.js', 'scripts/engine/feats/combat-feat-damage-rule-resolver.js'],
  modifiers: ['scripts/engine/effects/modifiers/', 'scripts/engine/abilities/passive/', 'scripts/engine/combat/combat-option-resolver.js', 'scripts/actors/derived/'],
};
const CONTRACT_NAME = (carrier, type) => carrier === 'modifiers' ? 'abilityMeta.modifiers contract (subtype-routed: PASSIVE/MODIFIER -> PassiveAdapter+ModifierEngine; PASSIVE/STATE -> per-target-family readers)' : type === 'ATTACK_OPTION' ? 'CombatOptionResolver attack-option contract (attack/damage bonus -> combat-roll-math; target-specific -> damage-packet-rules)' : /^RAGE_/.test(type ?? '') ? 'RageEngine rule contract' : carrier === 'rules' ? `rule type ${type} (owner = its literal consumers)` : `${carrier} carrier (owner = its literal consumers)`;
const filesByPrefix = (prefixes) => consumerText.filter(([f]) => prefixes.some((pre) => f === pre || f.startsWith(pre)));
const readCache = new Map();
function fieldReadable(key, fileSet) {
  const ck = `${key}|${fileSet.map(([f]) => f).join(',')}`;
  if (readCache.has(ck)) return readCache.get(ck);
  const re = new RegExp(`(?:\\.|\\?\\.|'|"|\`|\\{\\s*|,\\s*)${key}\\b`);
  const ok = fileSet.some(([, t]) => re.test(t));
  readCache.set(ck, ok); return ok;
}
function enclosingFunction(file, literal) {
  const t = consumerText.find(([f]) => f === file)?.[1]; if (!t) return null;
  const i = Math.max(t.indexOf(`'${literal}'`), t.indexOf(`"${literal}"`), t.indexOf(`.${literal}`));
  if (i < 0) return null;
  const before = t.slice(0, i); let m; let last = null; const re = /(?:function\s+(\w+)|static\s+(?:async\s+)?(\w+)\s*\()/g;
  while ((m = re.exec(before))) last = m[1] ?? m[2];
  return last;
}
const testCorpus = fs.readdirSync(`${root}/tests`).filter((f) => /\.(mjs|js)$/.test(f)).map((f) => [f, fs.readFileSync(`${root}/tests/${f}`, 'utf8')]);

// ---- production-faithful hook simulation: pack rules INTACT, registered hooks fire in registration order, each stamped update is applied to the item ----


// Per-module disposition: each normalization hook module fired ALONE against every feat, once with the pack's rules intact (what it would append in production) and
// once with them withheld (what it would supply if the pack carried nothing). Registration comes from the same evidence helper the registration report uses.
async function simulatePerModule(packs) {
  const reg = registeredHookModules(root);
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  let item = null;
  const apply = (u) => { for (const [k, v] of Object.entries(u)) { if (!k.startsWith('system.')) continue; const parts = k.slice(7).split('.'); let o = item.system; while (parts.length > 1) { const p = parts.shift(); o[p] = o[p] && typeof o[p] === 'object' ? o[p] : {}; o = o[p]; } o[parts[0]] = JSON.parse(JSON.stringify(v)); } };
  ActorEngine.updateEmbeddedDocuments = async (_a, _t, updates) => { for (const u of updates) apply(u); };
  const out = [];
  for (const f of reg.hooks.filter((h) => /normalization-hooks\.js$/.test(h))) {
    const cbs = [];
    globalThis.Hooks = { on: (ev, fn) => cbs.push({ ev, fn }), once: () => {}, callAll: () => {}, call: () => {} };
    let loadError = null;
    try { const m = await import(`/systems/foundryvtt-swse/scripts/engine/feats/${f}`); const r = m.default ?? Object.values(m).find((v) => typeof v === 'function' && /^register/.test(v.name)); if (typeof r === 'function') r(); else loadError = 'no registrar'; } catch (e) { loadError = String(e.message).slice(0, 80); }
    const run = async (rec, withhold) => {
      const system = JSON.parse(JSON.stringify(rec.system || {}));
      if (withhold && system.abilityMeta) delete system.abilityMeta.rules;
      const actor = { id: 'A', items: [], system: {}, update: async () => {}, updateEmbeddedDocuments: async () => {}, setFlag: async () => {}, getFlag: () => undefined };
      item = { id: 'I1', _id: 'I1', name: rec.name, type: 'feat', actor, parent: actor, system, flags: {}, img: rec.img, getFlag() { return undefined; }, update: async (u) => { apply(u); } };
      const before = JSON.stringify(system.abilityMeta?.rules ?? []);
      for (const c of cbs.filter((x) => x.ev === 'createItem')) { try { await c.fn(item, {}, 'me'); } catch { /* ignore */ } }
      return JSON.stringify(item.system.abilityMeta?.rules ?? []) !== before;
    };
    const intact = []; const withheld = [];
    for (const rec of packs) { if (await run(rec, false)) intact.push(rec.name); if (await run(rec, true)) withheld.push(rec.name); }
    out.push({ module: f, registered: reg.registered.has(f), loadError, featsAppendedWithPackRulesIntact: intact.sort(), featsSuppliedIfPackRulesAbsent: withheld.sort() });
  }
  return out;
}


// ---------------------------------------------------------------------------------------------------------------------------------------
// Phase 5C convergence ledger (owner addendum 2026-12-05). Derived, never hand-maintained per effect:
//   certified effects  <- data/audits/phase-5c-ratchet/executable-feat-declarations.json (the certified-executable registry, Layer B)
//   blockers / corrections / Foundry requirements <- data/audits/phase-5c-ratchet/feat-convergence-review.json (review input)
// Effect keys: modifiers:<target> | rules:<type>:<id|option|-> | hook:<type>:<id|-> | resourceRules.<key>:<type> | <carrier> | manual:benefit
// A review key ending in '*' matches every derived key with that prefix that is not otherwise certified.
// Owner batch-2 directive and correction (2026-12-05): an effect is (1) automated through a V2 engine (registry certification);
// (2) MANUAL_RESOLUTION (renamed from MANUAL_BY_RULE under the owner's Hybrid Tabletop Adjudication Policy, 2026-12-05; CLAUDE.md) — an
// intentional table-resolved outcome. Needs a note, the accepted `workflow` (the player/GM action), and `authorizedBy` (the owner policy or
// decision that designates it), so an unresolved defect can never be silently relabelled manual; displayed text is never counted
// complete; (3)
// AUTOMATABLE_NOT_IMPLEMENTED — deterministic, executable without a protected change, but no runtime consumer exists yet; (4)
// ENGINE_CONTRACT_GAP — automation needs an extension to a protected execution authority; or (5) RULES_DECISION_REQUIRED.
// Optional per-effect `adjudication` (same policy): AUTO | DECLARED_CONTEXT | MANUAL_RESOLUTION — who establishes the circumstances. It
// annotates; it never certifies (certification comes only from the registry).
export const CONVERGENCE_STATUSES = Object.freeze(['CERTIFIED_OFFLINE', 'CORRECTED_AND_TESTED', 'PARTIALLY_CERTIFIED', 'DATA_MIGRATION_REQUIRED', 'ENGINE_CONTRACT_GAP', 'RULES_DECISION_REQUIRED', 'AUTOMATABLE_NOT_IMPLEMENTED', 'FOUNDRY_TEST_REQUIRED', 'MANUAL_RESOLUTION', 'UNREVIEWED']);
const ADJUDICATION = new Set(['AUTO', 'DECLARED_CONTEXT', 'MANUAL_RESOLUTION']);
const REVIEW_EFFECT_STATUSES = new Set(['DATA_MIGRATION_REQUIRED', 'ENGINE_CONTRACT_GAP', 'RULES_DECISION_REQUIRED', 'AUTOMATABLE_NOT_IMPLEMENTED', 'FOUNDRY_TEST_REQUIRED', 'MANUAL_RESOLUTION']);
// Owner rules-coverage certification model (2026-12-07, CLAUDE.md "Rules coverage, not automation"). Each effect is classified by HOW the
// published rule is satisfied: AUTOMATED (registry-certified execution), DECLARED_CONTEXT (registry-certified, the table establishes
// eligibility), MANUAL_RESOLUTION (the table performs it with the published rule), or UNRESOLVED (missing, incorrect, unverified, or
// lacking evidence). The first three are valid implementations. A feat status is DERIVED from its effects, never assigned:
// COMPLETE_AUTO / COMPLETE_HYBRID / COMPLETE_MANUAL / PARTIAL / BLOCKED (NOT_ASSESSED = no review yet). Live Foundry validation is a
// separate evidence dimension and never changes these statuses.
export const RESOLUTION_CATEGORIES = Object.freeze(['AUTOMATED', 'DECLARED_CONTEXT', 'MANUAL_RESOLUTION', 'UNRESOLVED', 'NOT_ASSESSED']);
export const RULES_COVERAGE_STATUSES = Object.freeze(['COMPLETE_AUTO', 'COMPLETE_HYBRID', 'COMPLETE_MANUAL', 'PARTIAL', 'BLOCKED', 'NOT_ASSESSED']);
// Standard 1 (canonical accuracy): the canonical record's source status says the complete published Benefit (with errata) is present and
// matches the rule. Any other status needs an explicit `sourceVerification` (owner reference) on the review effect.
// The four statuses below are census classes whose finding concerns only the prerequisite line or the short summary while the detailed
// Benefit is faithful (e.g. Improved Bantha Rush, Mighty Throw: "Detailed description is faithful"). A PREREQUISITE_* class still holds the
// FEAT at PARTIAL (featOpenItems) until the prerequisite census reconciles it. Every other class (incomplete description, source conflict, description error, ...) needs `sourceVerification`.
export const SOURCE_VERIFIED_STATUSES = Object.freeze(['CANONICAL_TEXT_MATCHES_RULE', 'CANONICAL_ERRATA_MATCHES_RULE', 'CANONICAL_ERRATA_APPLIED', 'CANONICAL_BASE_TEXT_MATCHES_RULE',
  'PREREQUISITE_ERROR', 'PREREQUISITE_LINE_ERROR', 'SUMMARY_ERROR', 'SUMMARY_PARTIAL']);
const MANUAL_STANDARDS = [
  ['canonicalAccuracy', (rv, src) => SOURCE_VERIFIED_STATUSES.includes(src) || !!String(rv.sourceVerification ?? '').trim()],
  ['explicitResolution', (rv) => !!String(rv.workflow ?? '').trim()],
  ['noFalseAutomation', (rv) => !!String(rv.noFalseAutomation ?? '').trim()],
  ['noConflictingCode', (rv) => !!String(rv.noConflictingCode ?? '').trim()],
  ['recordedAuthority', (rv) => !!String(rv.authorizedBy ?? '').trim()]
];
export const manualStandardsMissing = (rv, sourceStatus) => MANUAL_STANDARDS.filter(([, ok]) => !ok(rv ?? {}, sourceStatus)).map(([k]) => k);
const REGISTRY = JSON.parse(fs.readFileSync(`${root}/data/audits/phase-5c-ratchet/executable-feat-declarations.json`, 'utf8'));
const REVIEW_PATH = `${root}/data/audits/phase-5c-ratchet/feat-convergence-review.json`;
const REVIEW = fs.existsSync(REVIEW_PATH) ? JSON.parse(fs.readFileSync(REVIEW_PATH, 'utf8')) : { feats: {} };
const GAP_DOC = fs.readFileSync(`${root}/docs/audits/phase-5c-engine-contract-gaps.md`, 'utf8');
const RULES_DOC = fs.readFileSync(`${root}/docs/audits/swse-rules-decisions-pending.md`, 'utf8');
// A rules question is open until the append-only register carries an owner resolution record for it (the original entry is preserved).
const RESOLVED_RULES = new Set([...RULES_DOC.matchAll(/^## Resolution record — (AUD-RQ-[A-Z]+-\d+)/gm)].map((m) => m[1]));
const modKey = (m) => `modifiers:${[].concat(m?.target ?? '?').join('+')}`;
const ruleKey = (r, prefix = 'rules') => `${prefix}:${r?.type ?? '?'}:${r?.id ?? r?.option ?? '-'}`;
// A hook either APPENDS to the pack rules (live list starts with them, unchanged) or REPLACES the whole list. Hook-written rules are the
// live rules after the preserved pack prefix, or ALL live rules when the pack rules were replaced (then the pack declarations do not run live).
const packPrefixKept = (liveRules, packRules) => packRules.every((r, i) => JSON.stringify(liveRules[i]) === JSON.stringify(r));
const hookWritten = (liveRules, packRules) => (packPrefixKept(liveRules, packRules) ? liveRules.slice(packRules.length) : liveRules);
function convergenceEffectKeys(am, liveRules, packRules, inert) {
  const keys = [];
  for (const m of Array.isArray(am.modifiers) ? am.modifiers : []) if (!inert(m)) keys.push(modKey(m));
  for (const r of packRules) keys.push(ruleKey(r));
  for (const r of hookWritten(liveRules, packRules)) keys.push(ruleKey(r, 'hook'));
  for (const [k, list] of Object.entries(am.resourceRules ?? {})) for (const r of Array.isArray(list) ? list : []) keys.push(`resourceRules.${k}:${r?.type ?? '?'}`);
  for (const c of Object.keys(am)) {
    if (META_ONLY.has(c) || ['modifiers', 'rules', 'resourceRules'].includes(c) || am[c] == null) continue;
    if (Array.isArray(am[c]) ? am[c].length : typeof am[c] === 'object' ? Object.keys(am[c]).length : false) keys.push(c);
  }
  return [...new Set(keys)];
}
// A registry entry's effect key is derived from the pack declaration its selector picks (as the Layer B validator does), so an entry selected
// by any field (id, option, damage type...) keys exactly like the generated effect. Falls back to the selector when nothing matches.
const selectorPicks = (decl, sel) => Object.entries(sel).every(([k, v]) => JSON.stringify(decl?.[k]) === JSON.stringify(v));
function registryKey(e, packRules = []) {
  const sel = e.selector ?? {};
  if (e.carrier === 'modifiers') return `modifiers:${[].concat(sel.target ?? '?').join('+')}`;
  if (e.carrier === 'rules') { const hits = packRules.filter((r) => selectorPicks(r, sel)); if (hits.length === 1) return ruleKey(hits[0]); }
  if (e.carrier === 'rules') return `rules:${sel.type ?? (sel.option ? 'ATTACK_OPTION' : '?')}:${sel.option ?? sel.id ?? '-'}`;
  if (String(e.carrier).startsWith('resourceRules.')) return `${e.carrier}:${sel.type ?? '?'}`;
  return e.carrier;
}
export function buildConvergence(canonicalId, name, derivedKeys, packRules = [], sourceStatus = null) {
  const review = REVIEW.feats?.[canonicalId] ?? null;
  const problems = [];
  if (review && review.name !== name) problems.push(`review record ${canonicalId} names "${review.name}", canonical feat is "${name}"`);
  const certified = (REGISTRY.entries ?? []).filter((e) => e.canonicalId === canonicalId);
  const keys = derivedKeys.length ? [...derivedKeys] : ['manual:benefit'];
  // A registry selector for rules may omit the option/id (e.g. {type: RAGE_USES_BONUS}); match it to the derived key by type prefix.
  const certFor = (key) => certified.find((e) => { const rk = registryKey(e, packRules); return rk === key || (rk.endsWith(':-') && key.startsWith(rk.slice(0, -1))); });
  for (const e of certified) if (!keys.some((k) => certFor(k) === e)) keys.push(registryKey(e, packRules)); // certified effect outside the pack carriers
  for (const [k, v] of Object.entries(review?.effects ?? {})) if (v?.adjudication && !ADJUDICATION.has(v.adjudication)) problems.push(`${name}: review effect "${k}" adjudication "${v.adjudication}" is not one of ${[...ADJUDICATION].join('/')}`);
  for (const k of Object.keys(review?.effects ?? {})) if (!k.endsWith('*') && !keys.includes(k)) {
    if (review.effects[k].extra === true) keys.push(k); else problems.push(`${name}: review effect "${k}" matches no derived effect (mark extra:true for an effect outside the pack carriers)`);
  }
  const effects = keys.map((key) => {
    const e = certFor(key);
    if (e) {
      const partial = /^PARTIAL/i.test(e.scope ?? '');
      const corrected = (review?.corrected ?? []).includes(key);
      return { key, status: partial ? 'PARTIALLY_CERTIFIED' : corrected ? 'CORRECTED_AND_TESTED' : 'CERTIFIED_OFFLINE', evidence: e.test, scope: e.scope ?? null, foundryTestRequired: e.foundryTestRequired ?? null, gaps: review?.effects?.[key]?.gaps ?? [], rules: review?.effects?.[key]?.rules ?? [], ...(review?.effects?.[key]?.adjudication ? { adjudication: review.effects[key].adjudication } : {}) };
    }
    const rv = review?.effects?.[key] ?? Object.entries(review?.effects ?? {}).find(([k]) => k.endsWith('*') && key.startsWith(k.slice(0, -1)))?.[1];
    if (rv) {
      if (!REVIEW_EFFECT_STATUSES.has(rv.status)) problems.push(`${name}: review effect "${key}" status "${rv.status}" is not a blocker status (${[...REVIEW_EFFECT_STATUSES].join('/')}); certification comes only from the registry`);
      if ((rv.status === 'MANUAL_RESOLUTION' || rv.status === 'AUTOMATABLE_NOT_IMPLEMENTED') && !String(rv.note ?? '').trim()) problems.push(`${name}: review effect "${key}" is ${rv.status} without a note (say which adjudication the rule requires / which authority could execute it)`);
      if (rv.status === 'MANUAL_RESOLUTION' && (!String(rv.workflow ?? '').trim() || !String(rv.authorizedBy ?? '').trim())) problems.push(`${name}: review effect "${key}" is MANUAL_RESOLUTION without a documented workflow and authorizedBy (owner policy/decision)`);
      for (const g of rv.gaps ?? []) if (!GAP_DOC.includes(`## ${g} `)) problems.push(`${name}: gap ${g} not registered in docs/audits/phase-5c-engine-contract-gaps.md`);
      for (const q of rv.rules ?? []) if (!RULES_DOC.includes(q)) problems.push(`${name}: rules question ${q} not in docs/audits/swse-rules-decisions-pending.md`);
      return { key, status: rv.status, evidence: rv.evidence ?? null, note: rv.note ?? null, gaps: rv.gaps ?? [], rules: rv.rules ?? [], ...(rv.adjudication ? { adjudication: rv.adjudication } : {}), ...(rv.workflow ? { workflow: rv.workflow } : {}) };
    }
    return { key, status: 'UNREVIEWED', gaps: [], rules: [] };
  });
  const st = effects.map((e) => e.status);
  const done = (x) => x === 'CERTIFIED_OFFLINE' || x === 'CORRECTED_AND_TESTED';
  let status;
  if (st.every(done)) status = st.includes('CORRECTED_AND_TESTED') ? 'CORRECTED_AND_TESTED' : 'CERTIFIED_OFFLINE';
  else if (st.some((x) => done(x) || x === 'PARTIALLY_CERTIFIED')) status = 'PARTIALLY_CERTIFIED';
  else status = ['RULES_DECISION_REQUIRED', 'ENGINE_CONTRACT_GAP', 'DATA_MIGRATION_REQUIRED', 'AUTOMATABLE_NOT_IMPLEMENTED', 'FOUNDRY_TEST_REQUIRED', 'UNREVIEWED', 'MANUAL_RESOLUTION'].find((x) => st.includes(x));
  const reviewed = status !== 'UNREVIEWED' || !!review;
  // Rules coverage (owner model). A certified effect with remaining PARTIAL scope is accepted only for its certified part unless the review
  // records how the remainder is resolved (`remainderResolution`, held to the same manual standards); gaps/rules on the effect keep it open.
  for (const e of effects) {
    const rv = review?.effects?.[e.key] ?? {};
    if (e.status === 'UNREVIEWED') { e.resolution = { category: 'NOT_ASSESSED' }; continue; }
    if (['CERTIFIED_OFFLINE', 'CORRECTED_AND_TESTED', 'PARTIALLY_CERTIFIED'].includes(e.status)) {
      const base = e.adjudication === 'DECLARED_CONTEXT' ? 'DECLARED_CONTEXT' : 'AUTOMATED';
      const open = [...e.gaps, ...e.rules];
      if (e.status !== 'PARTIALLY_CERTIFIED' && !open.length) { e.resolution = { category: base }; continue; }
      const rem = rv.remainderResolution;
      const missing = rem ? manualStandardsMissing(rem, sourceStatus) : ['remainderResolution'];
      e.resolution = (!open.length && !missing.length)
        ? { category: base, remainder: 'MANUAL_RESOLUTION' }
        : { category: 'UNRESOLVED', acceptedPart: base, openItems: open, ...(missing.length ? { remainderStandardsMissing: missing } : {}) };
      continue;
    }
    if (e.status === 'MANUAL_RESOLUTION') {
      const missing = manualStandardsMissing(rv, sourceStatus);
      e.resolution = missing.length ? { category: 'UNRESOLVED', manualStandardsMissing: missing } : { category: 'MANUAL_RESOLUTION' };
      continue;
    }
    e.resolution = { category: 'UNRESOLVED', blocker: e.status };
  }
  const cats = effects.map((e) => e.resolution.category);
  const accepted = (e) => ['AUTOMATED', 'DECLARED_CONTEXT', 'MANUAL_RESOLUTION'].includes(e.resolution.category) || !!e.resolution.acceptedPart;
  // A feat whose census class is a prerequisite error is not complete until the prerequisite census reconciles the production prerequisite
  // (the Benefit may be fully covered; the feat's published rule includes its prerequisites).
  const featOpenItems = /^PREREQUISITE/.test(String(sourceStatus ?? '')) ? ['PREREQUISITE_UNRECONCILED (prerequisite census)'] : [];
  let rulesCoverage;
  if (!reviewed || cats.every((c) => c === 'NOT_ASSESSED')) rulesCoverage = 'NOT_ASSESSED';
  else if (cats.some((c) => c === 'UNRESOLVED' || c === 'NOT_ASSESSED') || featOpenItems.length) rulesCoverage = effects.some(accepted) ? 'PARTIAL' : 'BLOCKED';
  // An automated effect whose remainder is resolved manually is hybrid, not fully automated.
  else if (cats.every((c) => c === 'AUTOMATED') && !effects.some((e) => e.resolution.remainder)) rulesCoverage = 'COMPLETE_AUTO';
  else if (cats.every((c) => c === 'MANUAL_RESOLUTION')) rulesCoverage = 'COMPLETE_MANUAL';
  else rulesCoverage = 'COMPLETE_HYBRID';
  return {
    status, reviewed, family: review?.family ?? null, rulesCoverage, featOpenItems, sourceStatus, liveFoundryValidation: 'NOT_PERFORMED', effects,
    gaps: [...new Set(effects.flatMap((e) => e.gaps))].sort(), rulesQuestions: [...new Set(effects.flatMap((e) => e.rules))].sort(),
    foundryTestsRequired: [...new Set([...effects.map((e) => e.foundryTestRequired).filter(Boolean), ...(review?.foundryTests ?? [])])],
    nextAction: review?.nextAction ?? (status === 'UNREVIEWED' ? 'review: verify printed rule, trace consumer, probe with the real V2 engine' : null),
    problems
  };
}

export async function buildMatrix() {
  const canon = JSON.parse(fs.readFileSync(`${root}/data/canonical/feats.json`, 'utf8'));
  const packs = fs.readFileSync(`${root}/packs/feats.db`, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const packById = new Map(packs.map((p) => [p._id, p]));
  const live = await simulateProduction(root, packs, true);
  const modules = await simulatePerModule(packs);
  const regAll = registeredHookModules(root);
  const rows = [];
  for (const id of canon.identities) {
    const pub = id.certifiedPublications?.[0] ?? {};
    const name = id.displayName;
    const pack = packById.get(id.production?.id ?? id.canonicalId);
    const am = pack?.system?.abilityMeta ?? {};
    const inertModifier = (m) => m?.target === 'metadata' || m?.enabled === false || m?.mechanicsMode === 'metadata_only';
    const carriers = Object.keys(am).filter((k) => !META_ONLY.has(k) && am[k] != null && (k === 'modifiers' ? (Array.isArray(am[k]) && am[k].some((m) => !inertModifier(m))) : Array.isArray(am[k]) ? am[k].length : typeof am[k] === 'object' ? Object.keys(am[k]).length : true));
    const packRules = Array.isArray(am.rules) ? am.rules : [];
    const sim = pack ? live.get(pack._id) : null;
    const liveRules = sim?.rules ?? [];
    const idKey = (r) => `${r?.type ?? '?'}::${String(r?.id ?? r?.option ?? r?.key ?? r?.name ?? '').toLowerCase()}`;
    const keys = liveRules.map(idKey);
    const duplicateRuleKeys = [...new Set(keys.filter((k, i) => keys.indexOf(k) !== i))];
    const packReplacedLive = packRules.length > 0 && !packPrefixKept(liveRules, packRules);
    const hookAdded = hookWritten(liveRules, packRules).length;
    const typeSet = [...new Set(liveRules.map((r) => r?.type).filter(Boolean))].sort();
    const typesWithoutLiteralConsumer = typeSet.filter((t) => consumersOf(t).length === 0);
    // passiveStateRules is a shared carrier whose rule types have different readers: a literal `.passiveStateRules` in any runtime file proves
    // nothing about THIS feat's rule types, so its consumption is the union of readers of the types it actually declares (never the carrier name).
    const carrierReaders = (c) => c === 'passiveStateRules'
      ? [...new Set((Array.isArray(am[c]) ? am[c] : []).map((r) => r?.type).filter(Boolean).flatMap((t) => consumersOf(t)))]
      : consumersOf(c);
    const carrierConsumers = Object.fromEntries(carriers.map((c) => [c, carrierReaders(c).length]));
    const carriersWithoutConsumer = carriers.filter((c) => carrierConsumers[c] === 0);
    const named = namedConsumers(name);
    const structured = id.structure?.structuralStatus ?? null;
    const hasAuto = (id.production?.automation && Object.keys(id.production.automation).length > 0) || (id.production?.effects?.length ?? 0) > 0;
    let disposition; let basis;
    const mechanical = carriers.length > 0 || liveRules.length > 0 || named.length > 0 || hasAuto;
    if (!mechanical) { disposition = 'MANUAL'; basis = 'no mechanical carrier, named handler or effect; printed benefit is player/GM-adjudicated or prerequisite-only'; }
    else if (duplicateRuleKeys.length) { disposition = 'MERGE'; basis = `registered hook appends a rule that duplicates a pack rule key (${duplicateRuleKeys.join(', ')}); one authority must carry it`; }
    else if (named.length && (hookAdded > 0 || typesWithoutLiteralConsumer.length)) { disposition = 'MERGE'; basis = `an engine handler keyed on the feat's name (${named.slice(0, 2).join(', ')}) is the working authority; the hook/pack rule type is redundant data with no literal reader`; }
    else if (hookAdded > 0) { disposition = 'MIGRATE'; basis = `${hookAdded} rule(s) exist only because a registered hook stamps them on acquisition; move into the canonical definition`; }
    else if (typesWithoutLiteralConsumer.length || carriersWithoutConsumer.length) { disposition = 'IMPLEMENT'; basis = `declared but no literal runtime consumer found: ${[...typesWithoutLiteralConsumer, ...carriersWithoutConsumer].join(', ')} (static scan; generic dispatch unproven)`; }
    else { disposition = 'KEEP'; basis = 'single pack-carried declaration with literal runtime consumers; no live hook competes'; }
    const featsSuppliedByRegisteredHooks = new Set(modules.filter((h) => h.registered).flatMap((h) => h.featsSuppliedIfPackRulesAbsent));
    const enrich = (carrier, rule, source) => {
      const type = rule?.type ?? null; const rid = rule?.id ?? rule?.option ?? null;
      const prefixes = CONTRACT_FILES[carrier === 'rules' && type === 'ATTACK_OPTION' ? 'ATTACK_OPTION' : carrier === 'modifiers' ? 'modifiers' : null];
      const fileSet = prefixes ? filesByPrefix(prefixes) : consumersOf(type ?? carrier).map((f) => consumerText.find(([g]) => g === f)).filter(Boolean);
      const keys = rule && typeof rule === 'object' && !Array.isArray(rule) ? Object.keys(rule).filter((k) => !DISPLAY_KEYS.has(k) && k !== 'type' && k !== 'id') : [];
      const unreadFields = fileSet.length ? keys.filter((k) => !fieldReadable(k, fileSet)) : keys;
      let owners = (type ? consumersOf(type) : consumersOf(carrier)).slice(0, 3);
      let fn = owners[0] ? enclosingFunction(owners[0], type ?? carrier) : null;
      if (carrier === 'rules' && type === 'ATTACK_OPTION') { owners = ['scripts/engine/combat/combat-option-resolver.js', 'scripts/engine/combat/combat-roll-math.js', 'scripts/engine/combat/damage-packet-rules.js']; fn = 'CombatOptionResolver._getAvailableAttackOptionsBase / _collectAttackModifiersBase (option + attack/damage bonus) -> combat-roll-math damage composition -> damage-packet-rules (target-specific, pre-Evasion)'; }
      if (carrier === 'modifiers') { const sub = `${pack?.system?.executionModel}/${pack?.system?.subType}`; if (sub === 'PASSIVE/MODIFIER') { owners = ['scripts/engine/abilities/passive/passive-adapter.js', 'scripts/engine/effects/modifiers/ModifierEngine.js']; fn = 'PassiveAdapter.handleModifier -> actor._passiveModifiers -> ModifierEngine._getPassiveModifiers'; } else if (sub === 'PASSIVE/STATE') { owners = ['scripts/engine/combat/combat-option-resolver.js', 'scripts/actors/derived/defense-calculator.js', 'scripts/actors/derived/derived-calculator.js']; fn = 'by target family: attack/damage -> CombatOptionResolver.collectModifierRollBonuses; defense.* -> DefenseCalculator._getStateModifiers; skill.* -> DerivedCalculator._getPassiveStateSkillModifiers (NOT ModifierEngine._getBaseFeatModifiers)'; } else { owners = []; fn = null; } }
      return { effectId: `${id.canonicalId}:${carrier}:${type ?? 'carrier'}:${rid ?? '-'}`, carrier, type, id: rid, source, contract: CONTRACT_NAME(carrier, type), owners, consumerFunction: fn, ownerHint: CARRIER_OWNER_HINT[carrier] ?? null, fieldsDeclared: keys, fieldsUnreadByContract: unreadFields };
    };
    const effects = [
      ...packRules.map((r) => enrich('rules', r, 'pack')),
      ...hookWritten(liveRules, packRules).map((r) => enrich('rules', r, 'registered-hook')),
      ...carriers.filter((c) => c !== 'rules').map((c) => enrich(c, Array.isArray(am[c]) ? am[c].find((x) => c !== 'modifiers' || !inertModifier(x)) : am[c], 'pack')),
    ];
    const noReaderAnywhere = carriers.filter((c) => carrierConsumers[c] === 0);
    let automationStatus;
    if (!mechanical) automationStatus = id.certifiedPublications?.[0]?.content?.canonicalRulesShape?.length ? 'MANUAL_ADJUDICATED' : 'PREREQUISITE_OR_IDENTITY_ONLY';
    else if (duplicateRuleKeys.length) automationStatus = 'DUPLICATED';
    else if (noReaderAnywhere.length && noReaderAnywhere.length === carriers.length && !liveRules.length) automationStatus = 'INACTIVE_NO_READER';
    else if (typesWithoutLiteralConsumer.length || noReaderAnywhere.length) automationStatus = 'PARTIAL_UNCONSUMED_DECLARATION';
    else if (hookAdded > 0) automationStatus = 'HOOK_DEPENDENT';
    else automationStatus = 'DECLARED_WITH_CONSUMER_CORRECTNESS_UNVERIFIED';
    const ver = VERIFIED[name] ?? { status: 'UNVERIFIED', evidence: 'no printed-text comparison or execution proof performed for this feat' };
    const hasPackMechanics = carriers.length > 0;
    rows.push({
      canonicalId: id.canonicalId, name, book: pub.canonicalPublication?.source ?? id.primaryPublication?.source ?? null, page: pub.canonicalPublication?.page ?? id.primaryPublication?.page ?? null,
      contentStatus: pub.content?.status ?? null, rulesShape: pub.content?.canonicalRulesShape ?? [],
      structuralStatus: structured, certifiedAutomationRecord: !!hasAuto,
      packCarriers: carriers, packRuleTypes: [...new Set(packRules.map((r) => r?.type).filter(Boolean))].sort(), packRuleCount: packRules.length,
      liveHookModules: sim?.stampSources ?? [], liveRuleCount: liveRules.length, hookAddedRuleCount: hookAdded, packRulesReplacedLive: packReplacedLive, duplicateRuleKeys,
      typesWithoutLiteralConsumer, carriersWithoutConsumer, namedEngineConsumers: named,
      prerequisites: pub.content?.canonicalPrerequisites ?? null, semanticTags: id.semantic?.finalTags ?? [], semanticCertified: id.semantic?.certified ?? null,
      effects, automationStatus, verification: ver,
      convergence: buildConvergence(id.canonicalId, name, convergenceEffectKeys(am, liveRules, packRules, inertModifier), packRules, pub.content?.status ?? null),
      certification: (() => {
        const bad = ['DEFECT_CONFIRMED', 'DEFECT_CODE_TRACED'].includes(ver.status);
        const unread = effects.some((e) => e.fieldsUnreadByContract.length); const noConsumer = effects.some((e) => e.owners.length === 0);
        const rules = ver.status === 'UNVERIFIED' ? 'UNVERIFIED' : bad ? 'FAIL' : ver.status === 'RULES_QUESTION' ? 'DEFERRED_RULES_REVIEW' : 'PASS_PROVISIONAL_OCR';
        const schema = !mechanical ? 'N/A_MANUAL' : (unread || noConsumer) ? 'FAIL_STATIC' : 'PASS_STATIC';
        const exec = bad ? 'FAIL' : 'UNVERIFIED';
        const life = duplicateRuleKeys.length ? 'FAIL' : 'UNVERIFIED';
        return { rulesCorrectness: rules, schemaCompliance: schema, executionCorrectness: exec, lifecycleCorrectness: life, MECHANICALLY_CERTIFIED: false, rule: 'requires all four PASS with a verified execution test and Foundry acceptance; none is granted by this census' };
      })(),
      engineContract: {
        designatedExecutionAuthority: [...new Set(effects.map((e) => e.ownerHint ?? e.contract))].sort(),
        everyEffectHasConsumer: effects.every((e) => e.owners.length > 0),
        effectsWithUnreadFields: effects.filter((e) => e.fieldsUnreadByContract.length).map((e) => ({ effectId: e.effectId, unread: e.fieldsUnreadByContract })),
        dualPathRisk: named.length > 0 && effects.some((e) => e.type && e.owners.length > 0 && !e.owners.every((f) => named.includes(f))) ? 'LAYERED_HANDLERS_AND_DECLARED_RULE_CONSUMER (verify single application)' : (duplicateRuleKeys.length ? 'DUPLICATE_DECLARATION' : 'NONE_DETECTED'),
        testsNamingFeat: testCorpus.filter(([, t]) => t.includes(name)).map(([f]) => f).slice(0, 4),
        mechanicallyComplete: false,
        completenessNote: 'false for every feat until the designated engine consumes the structure AND execution is verified against the printed rule and a test; structured data alone never certifies a feat',
      },
      materialization: { chargenLevelupDragDropGmGrant: hasPackMechanics ? 'full pack system (declared carriers present)' : 'full pack system (no mechanical carrier)', npcStatblockImport: featsSuppliedByRegisteredHooks.has(name) ? 'description+choiceMeta only; carries ONLY registered-hook rules' : hasPackMechanics ? 'description+choiceMeta only; pack mechanics NOT carried (statblock-authority design suspected)' : 'description+choiceMeta only (no mechanics to lose)', parityAcrossPaths: hasPackMechanics || featsSuppliedByRegisteredHooks.has(name) ? 'DIVERGES_NPC_STATBLOCK' : 'EQUIVALENT' },
      requiredTests: ['canonical identity/provenance stability', 'generator determinism', ...(hasPackMechanics || liveRules.length ? ['single-application (no duplicate carrier) test', 'acquisition-path parity test', `owner-engine behavior test (${[...new Set(effects.flatMap((e) => e.owners))].slice(0, 2).join(', ') || 'owner to be designated'})`] : ['manual/advisory status declared in canonical record']), ...(duplicateRuleKeys.length ? ['duplicate-rule regression pin'] : [])],
      liveAcceptance: hasPackMechanics || liveRules.length ? 'Foundry v13: acquire via chargen and drag/drop, exercise the effect in a roll/combat/chat, verify applied once and by the correct user permission' : 'none beyond sheet display',
      disposition, dispositionStatus: 'PROPOSED', dispositionBasis: basis, evidenceLevel: 'CODE_VERIFIED_STATIC_AND_OFFLINE_SIMULATION', rulesVerification: ver.status === 'UNVERIFIED' ? 'UNVERIFIED' : 'PARTIAL_SEE_VERIFICATION'
    });
  }
  rows.sort((a, b) => a.name.localeCompare(b.name));
  const count = (f) => rows.filter(f).length;
  const dispo = {}; for (const r of rows) dispo[r.disposition] = (dispo[r.disposition] ?? 0) + 1;
  return { schema: 'feat-mechanical-matrix/1', generatedBy: 'tools/architecture-census/feat-mechanical-matrix.mjs', note: 'Proposed dispositions are evidence-derived, NOT certified rulings.', registeredHookModules: [...regAll.registered].sort(), hookModules: modules,
    summary: { feats: rows.length, convergence: (() => {
      const by = {}; const eff = {}; for (const r of rows) { by[r.convergence.status] = (by[r.convergence.status] ?? 0) + 1; for (const e of r.convergence.effects) eff[e.status] = (eff[e.status] ?? 0) + 1; }
      return { byFeatStatus: Object.fromEntries(CONVERGENCE_STATUSES.filter((k) => by[k]).map((k) => [k, by[k]])), byEffectStatus: Object.fromEntries(CONVERGENCE_STATUSES.filter((k) => eff[k]).map((k) => [k, eff[k]])),
        rulesCoverage: Object.fromEntries(RULES_COVERAGE_STATUSES.map((k) => [k, rows.filter((r) => r.convergence.rulesCoverage === k).length])),
        rulesCoverageComplete: rows.filter((r) => String(r.convergence.rulesCoverage).startsWith('COMPLETE_')).length,
        effectResolution: Object.fromEntries(RESOLUTION_CATEGORIES.map((k) => [k, rows.reduce((n, r) => n + r.convergence.effects.filter((e) => e.resolution.category === k).length, 0)])),
        manualEffectsFailingStandards: rows.flatMap((r) => r.convergence.effects.filter((e) => e.resolution.manualStandardsMissing).map((e) => `${r.name} ${e.key}: ${e.resolution.manualStandardsMissing.join('/')}`)),
        reviewedFeats: rows.filter((r) => r.convergence.reviewed).length, unreviewedFeats: rows.filter((r) => !r.convergence.reviewed).length,
        effects: rows.reduce((n, r) => n + r.convergence.effects.length, 0), openGaps: [...new Set(rows.flatMap((r) => r.convergence.gaps))].sort(), openRulesQuestions: [...new Set(rows.flatMap((r) => r.convergence.rulesQuestions))].filter((id) => !RESOLVED_RULES.has(id)).sort(), resolvedRulesQuestionsReferenced: [...new Set(rows.flatMap((r) => r.convergence.rulesQuestions))].filter((id) => RESOLVED_RULES.has(id)).sort(),
        problems: rows.flatMap((r) => r.convergence.problems) };
    })(), byDisposition: dispo, withAnyPackCarrier: count((r) => r.packCarriers.length), withPackRules: count((r) => r.packRuleCount), liveRuleBearing: count((r) => r.liveRuleCount), liveDuplicateRuleCarriers: count((r) => r.duplicateRuleKeys.length), hookAddsRules: count((r) => r.hookAddedRuleCount > 0), structuralCertified: count((r) => r.structuralStatus && r.structuralStatus !== 'PENDING_PHASE_1C'), withNamedEngineConsumer: count((r) => r.namedEngineConsumers.length), byAutomationStatus: Object.fromEntries([...new Set(rows.map((r) => r.automationStatus))].sort().map((k) => [k, count((r) => r.automationStatus === k)])), byVerification: Object.fromEntries([...new Set(rows.map((r) => r.verification.status))].sort().map((k) => [k, count((r) => r.verification.status === k)])), certification: { rulesPassProvisional: count((r) => r.certification.rulesCorrectness === 'PASS_PROVISIONAL_OCR'), schemaFailStatic: count((r) => r.certification.schemaCompliance === 'FAIL_STATIC'), schemaPassStatic: count((r) => r.certification.schemaCompliance === 'PASS_STATIC'), executionFail: count((r) => r.certification.executionCorrectness === 'FAIL'), lifecycleFail: count((r) => r.certification.lifecycleCorrectness === 'FAIL'), mechanicallyCertified: count((r) => r.certification.MECHANICALLY_CERTIFIED) }, engineContract: { effectsTotal: rows.reduce((n, r) => n + r.effects.length, 0), effectsWithUnreadFields: rows.reduce((n, r) => n + r.engineContract.effectsWithUnreadFields.length, 0), featsWithUnreadFields: count((r) => r.engineContract.effectsWithUnreadFields.length), featsWithoutAnyConsumerForSomeEffect: count((r) => !r.engineContract.everyEffectHasConsumer), featsWithDualPathRisk: count((r) => r.engineContract.dualPathRisk === 'LAYERED_HANDLERS_AND_DECLARED_RULE_CONSUMER (verify single application)'), featsMechanicallyComplete: count((r) => r.engineContract.mechanicallyComplete), featsWithATestNamingThem: count((r) => r.engineContract.testsNamingFeat.length) }, paritySplit: { equivalent: count((r) => r.materialization.parityAcrossPaths === 'EQUIVALENT'), divergesNpcStatblock: count((r) => r.materialization.parityAcrossPaths !== 'EQUIVALENT') } }, rows };
}

function render(m) {
  const L = ['# Feat mechanical authority matrix (Phase 5C-M0)', '', 'Generated by `tools/architecture-census/feat-mechanical-matrix.mjs --write`. Read-only evidence; **dispositions are proposals derived from code evidence, not certified rulings**, and no printed-rule verification is implied by a row (see `feat-mechanical-convergence-audit.md` for source-verified case studies).', '',
    'Method: for each of the 353 canonical feats the tool reads `packs/feats.db` (all `abilityMeta` mechanical carriers, not only `rules`), then fires the **registered** normalization hooks in production order against a synthetic embedded copy with the pack rules left **intact** (the earlier diff report withheld them, which hid append/duplicate behavior), and statically scans the runtime for literal consumers (excluding hooks and patches).', '', '## Summary', '', '| Measure | Count |', '| --- | ---: |'];
  const s = m.summary;
  const cv = s.convergence;
  L.push('## Rules coverage (owner certification model, 2026-12-07)', '', 'Success is measured by feats that faithfully implement their published rules through an approved execution method, not by feats that run custom code. Effect categories: **AUTOMATED** (registry-certified execution), **DECLARED_CONTEXT** (registry-certified; the table establishes eligibility), **MANUAL_RESOLUTION** (the table performs the published rule; must meet all five standards: canonicalAccuracy, explicitResolution, noFalseAutomation, noConflictingCode, recordedAuthority), **UNRESOLVED**. Feat status is derived from its effects. Live Foundry validation is a separate dimension (not performed for any feat).', '',
    `Complete (rules coverage): **${cv.rulesCoverageComplete}** of ${s.feats}.`, '',
    '| Feat rules coverage | Feats |', '| --- | ---: |', ...Object.entries(cv.rulesCoverage).map(([k, v]) => `| ${k} | ${v} |`), '',
    '| Effect resolution | Effects |', '| --- | ---: |', ...Object.entries(cv.effectResolution).map(([k, v]) => `| ${k} | ${v} |`), '',
    `Manual effects held back by a missing standard: ${cv.manualEffectsFailingStandards.length}.`, '', ...cv.manualEffectsFailingStandards.map((x) => `- ${x.replace(/\|/g, '/')}`), '',
    '| Feat | Rules coverage | Source status | Effects (resolution) |', '| --- | --- | --- | --- |',
    ...m.rows.filter((r) => r.convergence.rulesCoverage !== 'NOT_ASSESSED').map((r) => `| ${r.name} | ${r.convergence.rulesCoverage} | ${r.convergence.sourceStatus ?? 'none'} | ${r.convergence.effects.map((e) => `${e.key}=${e.resolution.category}${e.resolution.acceptedPart ? `(accepted ${e.resolution.acceptedPart})` : ''}${e.resolution.remainder ? '+manual remainder' : ''}`).join('; ').replace(/\|/g, '/')} |`), '');
  L.push('## Phase 5C convergence ledger', '', 'Derived per effect: certified effects come only from the Layer B registry (`data/audits/phase-5c-ratchet/executable-feat-declarations.json`); blockers, corrections and Foundry requirements from `data/audits/phase-5c-ratchet/feat-convergence-review.json`. A feat status is derived from its effects. Offline certification never implies live Foundry acceptance.', '',
    `Reviewed feats: **${cv.reviewedFeats}** of ${s.feats} (unreviewed ${cv.unreviewedFeats}); convergence effects: ${cv.effects}. Open engine-contract gaps: ${cv.openGaps.join(', ') || 'none'}. Open rules questions: ${cv.openRulesQuestions.join(', ') || 'none'}; resolved questions still cited by review entries: ${cv.resolvedRulesQuestionsReferenced.join(', ') || 'none'}.`, '',
    '| Feat status | Feats |', '| --- | ---: |', ...Object.entries(cv.byFeatStatus).map(([k, v]) => `| ${k} | ${v} |`), '', '| Effect status | Effects |', '| --- | ---: |', ...Object.entries(cv.byEffectStatus).map(([k, v]) => `| ${k} | ${v} |`), '',
    '| Feat | Convergence | Family | Effects (status) | Gaps | Rules | Next action |', '| --- | --- | --- | --- | --- | --- | --- |',
    ...m.rows.filter((r) => r.convergence.reviewed).map((r) => `| ${r.name} | ${r.convergence.status} | ${r.convergence.family ?? ''} | ${r.convergence.effects.map((e) => `${e.key}=${e.status}`).join('; ').replace(/\|/g, '/')} | ${r.convergence.gaps.join(', ')} | ${r.convergence.rulesQuestions.join(', ')} | ${String(r.convergence.nextAction ?? '').replace(/\|/g, '/')} |`), '');
  L.push(`| Canonical feats | ${s.feats} |`, `| With any pack mechanical carrier (modifiers, rules, resourceRules, actionRules, ...) | ${s.withAnyPackCarrier} |`, `| With pack \`abilityMeta.rules\` | ${s.withPackRules} |`, `| Embedded copy carries rules after registered hooks | ${s.liveRuleBearing} |`, `| Registered hook APPENDS rules to the pack's rules | ${s.hookAddsRules} |`, `| ...of which the embedded copy carries a duplicate rule key (type+id) | ${s.liveDuplicateRuleCarriers} |`, `| Structurally certified in canonical corpus (not PENDING_PHASE_1C) | ${s.structuralCertified} |`, `| Named literally by an engine consumer (outside hooks/patches/UI/progression) | ${s.withNamedEngineConsumer} |`, '');
  L.push(`Engine-contract evidence: ${s.engineContract.effectsTotal} effect entries; ${s.engineContract.featsWithUnreadFields} feats declare at least one field the designated consumer never reads (\`fieldsUnreadByContract\`); ${s.engineContract.featsWithoutAnyConsumerForSomeEffect} feats have an effect with no literal consumer; ${s.engineContract.featsWithDualPathRisk} feats show a name-keyed handler AND a declared-rule consumer (double-application risk); **${s.engineContract.featsMechanicallyComplete} feats are marked mechanically complete** (structure alone never certifies a feat; ${s.engineContract.featsWithATestNamingThem} are named by any test).`, '');
  L.push(`Four-condition certification (rules / schema / execution / lifecycle): **${s.certification.mechanicallyCertified} feats MECHANICALLY_CERTIFIED**; schema static pass ${s.certification.schemaPassStatic}, schema static fail ${s.certification.schemaFailStatic} (declares a field its engine never reads, or no consumer); rules provisional pass ${s.certification.rulesPassProvisional}; execution fail ${s.certification.executionFail}; lifecycle fail ${s.certification.lifecycleFail}.`, '');
  L.push('| Automation status | Feats |', '| --- | ---: |'); for (const [k, v] of Object.entries(s.byAutomationStatus)) L.push(`| ${k} | ${v} |`); L.push('', '| Verification status | Feats |', '| --- | ---: |'); for (const [k, v] of Object.entries(s.byVerification)) L.push(`| ${k} | ${v} |`); L.push('', `Acquisition parity: ${s.paritySplit.equivalent} feats equivalent across paths; ${s.paritySplit.divergesNpcStatblock} diverge on the NPC statblock path (effect-level entries, owners and required tests are in the JSON).`, '');
  L.push('| Proposed disposition | Feats |', '| --- | ---: |'); for (const [k, v] of Object.entries(s.byDisposition).sort()) L.push(`| ${k} | ${v} |`);
  L.push('', 'Disposition legend: **KEEP** single declaration with consumers; **MERGE** two live authorities for one rule key; **MIGRATE** hook-only live rule to move into the canonical definition; **IMPLEMENT** declared with no literal consumer; **MANUAL** no mechanical carrier (adjudicated). RETIRE applies to hook modules (see the registered/unregistered table in the audit), not to feats.', '', '## Normalization hook module disposition', '', 'Each module fired alone. "Changes rules, pack as shipped" = feats whose embedded `abilityMeta.rules` differ after this module runs (appended or added); "Would supply if pack absent" = feats it would stamp if the pack carried no rules (e.g. a statblock-imported NPC feat that carries only a description).', '', '| Module | Registered | Changes rules, pack as shipped | Would supply if pack absent | Proposed disposition |', '| --- | --- | ---: | ---: | --- |', ...m.hookModules.map((h) => { const dsp = h.loadError ? `HOLD (module does not load offline: ${h.loadError})` : h.registered ? (h.featsAppendedWithPackRulesIntact.length ? 'MERGE/MIGRATE rules into the canonical definition, then retire' : 'REVIEW: registered but stamps no rules in this harness (non-rule fields or context-gated); classify its non-rule stamps before any retirement') : (h.featsSuppliedIfPackRulesAbsent.length ? 'HOLD: orphan; recover any unique mechanic via owner-approved IMPLEMENT/MIGRATE, never register as-is' : 'RETIRE candidate (orphan, stamps no rules) after parity review'); return `| ${h.module} | ${h.registered ? 'yes' : 'no'} | ${h.featsAppendedWithPackRulesIntact.length} | ${h.featsSuppliedIfPackRulesAbsent.length} | ${dsp} |`; }), '', '## Matrix', '', '| Feat | Book p. | Disposition | Carriers | Live hooks | Basis |', '| --- | --- | --- | --- | --- | --- |');
  for (const r of m.rows) L.push(`| ${r.name} | ${String(r.book ?? '').replace('Saga Edition Core Rulebook', 'Core').replace(' Campaign Guide', '')} ${r.page ?? ''} | ${String(r.prerequisites ?? '').replace(/\|/g, '/')} | ${r.disposition} | ${r.automationStatus} | ${r.verification.status} | ${r.packCarriers.join(', ') || '-'} | ${r.engineContract.designatedExecutionAuthority.join('; ').replace(/\|/g, '/') || '-'} | ${r.engineContract.effectsWithUnreadFields.map((e) => e.unread.join(',')).join(' / ') || '-'} | ${r.liveHookModules.join(', ') || '-'} | ${r.materialization.parityAcrossPaths} | ${r.dispositionBasis} |`);
  L.push('');
  return L.join('\n');
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const m = await buildMatrix();
  if (m.summary.convergence.problems.length) { console.error('convergence review problems:\n  ' + m.summary.convergence.problems.join('\n  ')); process.exit(1); }
  const json = JSON.stringify(m, null, 1) + '\n'; const md = render(m);
  if (process.argv.includes('--write')) { fs.writeFileSync(OUT_JSON, json); fs.writeFileSync(OUT_MD, md); console.log('written', m.summary); }
  else { const ok = fs.existsSync(OUT_JSON) && fs.readFileSync(OUT_JSON, 'utf8') === json && fs.readFileSync(OUT_MD, 'utf8') === md; if (!ok) { console.error('feat mechanical matrix out of date; run with --write'); process.exit(1); } console.log('feat mechanical matrix current', m.summary); }
  process.exit(0);
}
