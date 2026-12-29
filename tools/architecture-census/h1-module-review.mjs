#!/usr/bin/env node
// PKG-H1: evidence-based review of the 475-module disposition ledger. READ-ONLY with respect to scripts/: it never deletes or edits a module. It (1) recomputes static
// reachability from index.js, (2) gathers per-module evidence (live reachability, registrations, globals, hooks, settings, mutations, export-name collisions with live
// modules), (3) groups modules into import components, and (4) applies explicit, documented rules to record a PROPOSED disposition with a rule id. D-2 applies: no rule
// authorizes deletion; `RETIRE` here means "proposed for retirement after the owner confirms", and a module only gets a disposition when a rule's evidence is conclusive.
// Modules that need a product/rules decision or a functionality comparison keep UNREVIEWED and are listed in the review queue with the exact question.
// Usage: node tools/architecture-census/h1-module-review.mjs [--write]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const LEDGER = 'data/audits/architecture-census/implementation/module-disposition-ledger.json';
const EVIDENCE = 'data/audits/architecture-census/implementation/module-disposition-evidence.json';
const REPORT = 'docs/audits/h1-module-disposition-review.md';
const ledger = JSON.parse(fs.readFileSync(LEDGER, 'utf8'));
const rows = ledger.rows;
const byPath = new Map(rows.map((r) => [r.path, r]));

// ---- file universe ---------------------------------------------------------------------------------------------------------------------------------------
const scriptFiles = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (['node_modules', '.git', 'packs', 'assets'].includes(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (/\.(js|mjs)$/.test(e.name)) scriptFiles.push(p.replace(/^\.\//, ''));
  }
})('.');
const text = new Map(scriptFiles.map((f) => [f, fs.readFileSync(f, 'utf8')]));

// ---- static reachability from index.js (static + literal dynamic imports) --------------------------------------------------------------------------------
const IMPORT = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;
const resolve = (spec, from) => (spec.startsWith('/systems/foundryvtt-swse/') ? spec.slice('/systems/foundryvtt-swse/'.length) : spec.startsWith('.') ? path.normalize(path.join(path.dirname(from), spec)) : null);
const live = new Set();
const stack = ['index.js'];
// Runtime templates may import scripts inline (e.g. onpointerenter="import('/systems/foundryvtt-swse/scripts/...js')"); those modules are live
// even though no JS file imports them (found for progression-rail-resizer.js). Only literal import('...') calls inside templates count.
(function walkTemplates(d) {
  if (!fs.existsSync(d)) return;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walkTemplates(p);
    else if (/\.hbs$/.test(e.name)) for (const m of fs.readFileSync(p, 'utf8').matchAll(/import\(\s*['"]\/systems\/foundryvtt-swse\/(scripts\/[^'"]+\.js)['"]\s*\)/g)) stack.push(m[1]);
  }
})('templates');
while (stack.length) {
  const f = stack.pop();
  if (live.has(f) || !text.has(f)) continue;
  live.add(f);
  for (const m of text.get(f).matchAll(IMPORT)) { const r = resolve(m[1] ?? m[2] ?? m[3] ?? '', f); if (r && r.endsWith('.js')) stack.push(r); }
}

// ---- hooks fired by live code (custom hook names only) ------------------------------------------------------------------------------------------------------
const FOUNDRY_CORE_HOOKS = new Set('init setup ready canvasReady createActor updateActor deleteActor preCreateActor preUpdateActor createItem updateItem deleteItem preCreateItem preUpdateItem createChatMessage preCreateChatMessage renderChatMessage renderChatMessageHTML renderApplicationV2 renderApplication renderActorSheet renderItemSheet updateCombat combatStart combatTurn combatRound combatTurnChange combatRoundChange deleteCombat createCombatant preCreateCombatant updateToken createToken deleteToken updateCombatant closeActorSheet chatMessage error getActorDirectoryEntryContext renderActorDirectory renderSidebarTab updateSetting userConnected createActiveEffect deleteActiveEffect updateActiveEffect preCreateActiveEffect combatEnd updateScene canvasInit renderSettings getSceneControlButtons renderTokenHUD preDeleteItem preDeleteActor renderDocumentSheetV2 preRenderApplicationV2'.split(' '));
const firedByLive = new Set();
for (const f of live) for (const m of (text.get(f) ?? '').matchAll(/Hooks\.(?:call|callAll)\(\s*['"`]([^'"`]+)/g)) firedByLive.add(m[1]);

// ---- export-name collisions with live modules -------------------------------------------------------------------------------------------------------------
const defs = new Map();
for (const [f, t] of text) {
  if (!f.startsWith('scripts/')) continue;
  for (const m of t.matchAll(/export\s+(?:default\s+)?(?:async\s+)?(?:class|function\*?|const|let|var)\s+([A-Za-z_$][\w$]*)/g)) {
    if (!defs.has(m[1])) defs.set(m[1], []);
    defs.get(m[1]).push(f);
  }
}

// ---- import components ------------------------------------------------------------------------------------------------------------------------------------
const parent = new Map(rows.map((r) => [r.path, r.path]));
const find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
for (const r of rows) for (const i of r.importers) if (byPath.has(i)) parent.set(find(i), find(r.path));
const comps = new Map();
for (const r of rows) { const k = find(r.path); if (!comps.has(k)) comps.set(k, []); comps.get(k).push(r.path); }
const compOf = new Map();
let ci = 0;
for (const members of [...comps.values()].sort((a, b) => b.length - a.length || a[0].localeCompare(b[0]))) {
  ci++;
  const roots = members.filter((p) => !byPath.get(p).importers.some((i) => byPath.has(i)));
  for (const m of members) compOf.set(m, { id: `C${String(ci).padStart(3, '0')}`, size: members.length, roots });
}

// ---- live-equivalent probes (reproducible): for modules with unique player-facing behavior, does ANY live module contain the distinguishing hook/identifier? ------------
const PROBES = {
  'scripts/chat/chat-commands.js': /Hooks\.on\(\s*['"]chatMessage['"]/,
  'scripts/combat/combat-automation.js': /Hooks\.(?:on|once)\(\s*['"]combatStart['"]/,
  'scripts/core/effect-sanitizer.js': /EffectSanitizer|sanitiz\w*Effect|preCreateActiveEffect/,
  'scripts/core/error-handler.js': /Hooks\.on\(\s*['"]error['"]/,
  'scripts/core/flag-registry.js': /FlagRegistry/,
  'scripts/ui/cursor-authority.js': /cursor-authority|cursorAuthority/,
  'scripts/components/condition-track.js': /ConditionTrackComponent|components\/condition-track/,
  'scripts/components/combat-action-bar.js': /CombatActionBar|combat-action-bar/,
  'scripts/apps/modifier-inspector-app.js': /ModifierInspector/,
  'scripts/apps/house-rules-app.js': /HouseRulesApp|house-rules-app/,
  'scripts/engine/mentor/mentor-selector.js': /MentorSelector|mentor-selector/,
  'scripts/export/swse-export-model.js': /swse-export-model|buildExportModel|SWSEExport/,
  'scripts/apps/xp-calculator.js': /XPCalculator|XpCalculator|xp-calculator/,
  'scripts/apps/damage-app.js': /DamageApp|damage-app/,
  'scripts/visual/energy-shield-visual-service.js': /EnergyShieldVisual|shieldAura/,
  'scripts/engine/progression/hooks/immutability-hook.js': /immutability-hook|ImmutabilityHook/,
  'scripts/infrastructure/hooks/directory-hooks.js': /directory-hooks|renderActorDirectory/,
  'scripts/automation/upkeep.js': /SWSE_UPKEEP/,
  'scripts/engine/abilities/AbilityExecutionRouter.js': /AbilityExecutionRouter/,
  'scripts/engine/chargen/CharacterGenerationEngine.js': /CharacterGenerationEngine/,
  'scripts/houserules/houserule-flanking.js': /flankingEnabled|getFlankingBonus/,
  'scripts/houserules/houserule-condition-track.js': /ConditionTrackRules|conditionTrack/,
  'scripts/houserules/houserule-healing.js': /HealingRules/,
  'scripts/infrastructure/hooks/talent-effects-hooks.js': /talent-effects-hooks|SWSETalentNormalizer/
};
function probeFor(p) {
  const re = PROBES[p];
  if (!re) return null;
  const hits = [...live].filter((f) => f !== p && re.test(text.get(f) ?? ''));
  return { pattern: String(re), liveHits: hits.length, examples: hits.slice(0, 3) };
}

// ---- per-module evidence ----------------------------------------------------------------------------------------------------------------------------------
const evidence = {};
for (const r of rows) {
  const src = text.get(r.path) ?? '';
  const base = path.basename(r.path);
  const stringRefs = [];
  for (const [f, t] of text) if (f !== r.path && (t.includes(r.path) || t.includes(`/${base}`)) && !f.startsWith('tests/')) stringRefs.push(f);
  const collisions = {};
  for (const e of r.exports ?? []) {
    if (e.length < 4 || e === 'default') continue;
    const lv = (defs.get(e) ?? []).filter((d) => live.has(d) && d !== r.path);
    if (lv.length) collisions[e] = lv.slice(0, 2);
  }
  evidence[r.path] = {
    component: compOf.get(r.path).id,
    componentSize: compOf.get(r.path).size,
    componentRoots: compOf.get(r.path).roots,
    live: live.has(r.path),
    liveImporters: r.importers.filter((i) => live.has(i)),
    testImporters: r.importers.filter((i) => i.startsWith('tests/')).length,
    toolImporters: r.importers.filter((i) => i.startsWith('tools/')).length,
    runtimeStringRefs: stringRefs.filter((f) => live.has(f)).slice(0, 4),
    hooks: [...src.matchAll(/Hooks\.(?:on|once)\(\s*['"`]([^'"`]+)['"`]/g)].map((m) => m[1]),
    globals: [...new Set([...src.matchAll(/(?:globalThis|window)\.([A-Za-z_]\w*)\s*=/g)].map((m) => m[1]).concat([...src.matchAll(/game\.swse\.([A-Za-z_]\w*)\s*=/g)].map((m) => `game.swse.${m[1]}`)))],
    settingsRegistered: (src.match(/game\.settings\.register\(/g) ?? []).length,
    documentMutations: (src.match(/\.(update|updateEmbeddedDocuments|createEmbeddedDocuments|deleteEmbeddedDocuments|setFlag|unsetFlag)\(/g) ?? []).length,
    deadHooks: [...src.matchAll(/Hooks\.(?:on|once)\(\s*['"`]([^'"`]+)['"`]/g)].map((m) => m[1]).filter((h) => !FOUNDRY_CORE_HOOKS.has(h) && !firedByLive.has(h)),
    exportNameCollisionsWithLive: collisions,
    liveEquivalentProbe: probeFor(r.path),
    deprecatedHeader: /deprecated[\s\S]{0,40}(wrapper|shim)|compatibility (wrapper|shim)/i.test(src.slice(0, 1200)),
    reexportOnly: /^\s*export\s*(\{[^}]*\}|\*)\s*from/m.test(src) && r.sloc <= 40
  };
}

// ---- curated, evidence-checked dispositions (second H1 pass) ------------------------------------------------------------------------------------------------
// Each group states WHY the evidence is conclusive. The tool re-verifies the machine-checkable preconditions on every run, so a group whose premise
// stops being true (a module becomes live, a named replacement disappears) makes --write/--check fail instead of silently going stale.
//   notLive      : the module is not reachable from index.js (always asserted)
//   noLiveCode   : no live module references the module's path or imports it (comments excluded)
//   replacement  : a live module that must exist (named V2 authority / duplicate)
const sortKeys = (o) => Array.isArray(o) ? o.map(sortKeys) : (o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, sortKeys(o[k])])) : o);
const stripComments = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const CURATED = [
  {
    id: 'R-DUPLICATE-OF-LIVE', proposed: 'RETIRE', confidence: 'HIGH', ownerDecision: false,
    paths: ['scripts/engine/progression/xp-constants.js'], replacement: 'scripts/engine/shared/xp-system.js',
    v2: 'scripts/engine/shared/xp-system.js (live) exports the same XP_LEVEL_THRESHOLDS, XP_MAX_LEVEL and getXPFromCL; threshold values were compared and are identical',
    unique: 'none: byte-for-byte equal threshold table already exported by the live authority',
    question: 'Confirm no world macro imports the old path before deletion; deletion is never performed by this tool.'
  },
  {
    id: 'R-DEPRECATED-SUPERSEDED', proposed: 'RETIRE', confidence: 'MEDIUM', ownerDecision: false,
    paths: ['scripts/engine/abilities/passive/rule-types.js'], replacement: 'scripts/engine/execution/rules/rule-enum.js',
    v2: "its own header: 'DEPRECATED: Use RULES from rule-enum.js instead'; engine/execution/rules/rule-enum.js (RULES) is live and imported by combat-roll-math and passive-contract",
    unique: 'none: declared a backwards-compatibility whitelist superseded by rule-enum.js (no live importer)',
    question: 'Confirm no world macro imports it before deletion; deletion is never performed by this tool.'
  },
  {
    id: 'R-DEPRECATED-SUPERSEDED', proposed: 'RETIRE', confidence: 'MEDIUM', ownerDecision: false,
    paths: ['scripts/houserules/houserule-condition-track.js'], replacement: 'scripts/engine/combat/ConditionEngine.js',
    v2: "its own header: 'Deprecated ... compatibility facade'; the canonical authority is ConditionEngine / system.conditionTrack (live)",
    unique: 'none: retained only as a facade for older callers; the parallel flag-based authority it described has been retired',
    question: 'Confirm no world macro or house-rule hook calls the facade before deletion; deletion is never performed by this tool.'
  },
  {
    id: 'R-DEPRECATED-SUPERSEDED', proposed: 'RETIRE', confidence: 'HIGH', ownerDecision: false,
    paths: ['scripts/ui/theme/theme-init.js'], replacement: 'scripts/ui/ui-manager.js',
    v2: "its header declares it a LEGACY ADAPTER; UIManager.init (index.js) runs applyThemeAndMotion on 'ready', which calls ThemeResolutionService.applyToRoot, and applyToRoot falls back to the same legacy uiTheme object (applyLegacyDisplayControls) when no settings are passed, so the 'ready' re-application is redundant",
    unique: 'none: the only behavior is ThemeManager.loadFromSettings() on ready; the live boot path produces the same root theme/motion/display-control state',
    question: 'Confirm no module imports theme-init before deletion; deletion is never performed by this tool.'
  },
  {
    id: 'R-DUPLICATE-OF-LIVE', proposed: 'RETIRE', confidence: 'HIGH', ownerDecision: false,
    paths: ['scripts/utils/calc-conditions.js'], replacement: 'scripts/utils/condition-track-penalty.js',
    v2: 'conditionTrackPenaltyForStep (live, used by defense-calculator, base-actor, combat-utils, tooltip) is the canonical penalty; the module only assigned ad-hoc actor.conditionPenalty/isHelpless/isUnconscious/isDisabled properties, and no live code reads any of them',
    unique: 'none: writes transient properties with no reader anywhere in scripts/',
    question: 'Confirm no world macro reads actor.conditionPenalty/isHelpless before deletion; deletion is never performed by this tool.'
  },
  {
    id: 'R-INTEGRATE-GM-WORKSPACE', proposed: 'INTEGRATE', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/apps/xp-calculator.js'],
    v2: 'GM workspace (GMWorkspaceSurfaceController) already grants per-actor and party XP through xp-engine.applyXP, but offers no encounter calculator; the standalone SWSEXPCalculator (calculateEncounterXP over multi-CL enemies with per-CL reduction and GM multiplier) has no launcher',
    unique: 'multi-enemy encounter XP calculator and distribution UI (xp-engine.calculateEncounterXP is live but has no caller from a UI); it imports the RETIRE candidate xp-constants, so repoint to engine/shared/xp-system.js when integrated',
    question: 'Should an encounter XP calculator ship as a GM workspace surface? If yes, integrate there and import xp-system rather than xp-constants.'
  },
  {
    id: 'R-HOLD-DESTINY-EFFECTS', proposed: 'HOLD_FOR_RULES_REVIEW', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/apps/destiny-spending-dialog.js', 'scripts/infrastructure/hooks/destiny-hooks.js', 'scripts/utils/destiny-effects.js'],
    v2: 'live Destiny Point accounting is ActorEngine point-ledgers; no live module implements Destiny spend effects (swse.destinyPointSpent has no live emitter)',
    unique: 'Destiny Point spend effects (e.g. an Auto Crit handler) and a spending dialog: mechanics content that has never been rules-reviewed',
    question: 'Which Destiny Point spend effects are authorised by the printed rules? The Auto Crit handler in particular needs a ruling before any wiring (CLAUDE.md: no unauthorised rules decisions).'
  },
  {
    id: 'R-REPLACED-BY-ACTOR-SIDEBAR-LAUNCHERS', proposed: 'REPLACE', confidence: 'HIGH', ownerDecision: false,
    paths: ['scripts/infrastructure/hooks/directory-hooks.js'], replacement: 'scripts/infrastructure/hooks/actor-sidebar-controls.js',
    v2: 'registerDirectoryHooks() has no caller; its Chargen button called launchNewProgression({ actorType: character }), which the live actor-sidebar-controls.js already invokes from the Actor Directory launchers (launchNewProgression, including the profile-picker variant)',
    unique: 'none: a Chargen launcher button on the Actor Directory header that the live sidebar controls already provide through the same progression entry point',
    question: '',
    // Dated addition (the original proposal above is kept as written). The premise "nothing is lost" was incomplete: the module also
    // draws the GM Heroic NPC, Nonheroic NPC and Nonheroic-from-profile creation buttons, which actor-sidebar-controls.js does not provide.
    reconnected: { on: '2026-12-28', by: 'PR #1316 (WP-29, FC-050; owner-authorized restricted Wave 2)', note: 'registerDirectoryHooks() is now called once from registerUIHooks; the module draws only the GM NPC creation buttons (Chargen and Galactic Profile launchers stay with actor-sidebar-controls.js).' }
  },
  {
    id: 'R-HOLD-TALENT-EFFECTS-TABLE', proposed: 'HOLD_FOR_RULES_REVIEW', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/infrastructure/hooks/talent-effects-hooks.js', 'scripts/engine/talent/talents.js', 'scripts/engine/talent/TalentNormalizerEngine.js'],
    v2: 'initializeTalentEffectsHooks() has no caller, so the TALENT_EFFECTS table (188 talent definitions, 138 with ActiveEffect changes: Skill Focus +5 misc, Devastating/Penetrating Attack, Multiattack Proficiency, Force Resistance, Damage Reduction) is never applied; live talent/feat mechanics flow through abilityMeta modifiers and ModifierEngine',
    unique: 'a hand-written effect-key table for 138 talents/feats: mechanics content with no rules review, overlapping Phase 5C feat convergence and the live ModifierEngine (activating it risks double-counting)',
    question: 'Is any of the TALENT_EFFECTS table authoritative, or is it fully superseded by abilityMeta/ModifierEngine and the Phase 5C feat definitions? Coordinate with the Phase 5C owner before wiring or retiring; no wiring without a ruling.'
  },
  {
    id: 'R-INTEGRATE-CHAT-COMMANDS', proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: true,
    paths: ['scripts/chat/chat-commands.js'],
    v2: 'registerChatCommands() has no caller: the /damage /heal /sethp /temphp /force /xp /levelup /condition /recalc /rollswse /rest /stamina chat commands are not registered; the live equivalents are sheet and GM-workspace controls routed through ActorEngine/TransactionEngine',
    unique: 'selected-token chat shortcuts for damage, healing, HP, Force Points, XP, level-up, conditions, rolls and rests; several write directly (actor.applyDamage, direct HP updates) without GM gating or the damage engine',
    question: 'Do you want slash commands at all? If so they must be GM-gated and routed through the existing damage, HP, XP and Force Point authorities (not the direct writes in the legacy file), and the commands that duplicate sheet actions may be dropped.'
  },
  {
    id: 'R-REPLACED-BY-DROP-RESOLUTION-ENGINE', proposed: 'REPLACE', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/drag-drop/drop-handler.js', 'scripts/services/drop-service.js', 'scripts/sheets/v2/character-sheet/drop-ui.js'],
    replacement: 'scripts/engine/interactions/drop-resolution-engine.js',
    v2: 'the live sheet _onDrop (character-like-sheet.js) resolves drops through DropResolutionEngine and applies the plan with ActorEngine.apply, with _handleActorDrop/_handleBackgroundDrop/_gateItemAcquisition; none of the three modules is reachable. The droid-chassis and vehicle-template item types the legacy DropHandler switches on are declared in neither system.json nor template.json, so those branches cannot fire',
    unique: 'legacy DropHandler.handleSpeciesDrop applies a canonical species (publication selection, ability choice, plan transaction with rollback), whereas the live DropResolutionEngine handleSpecies only sets system.race/species and the species flags',
    question: 'Is rename-only the intended live behavior for a species item dropped on a sheet, or should the drop route into the species-application pipeline (species overhaul workstream, PR #1037)? A rules-bearing species application is not decided here; the legacy DropHandler species path is the only evidence of the older behavior.'
  },
  {
    id: 'R-INTEGRATE-MANUAL-DAMAGE-APP', proposed: 'INTEGRATE', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/apps/damage-app.js'], replacement: 'scripts/engine/combat/damage-engine.js',
    v2: 'no live code opens DamageApp; its own template path is wrong (modules/foundryvtt-swse/templates/apps/damage-app.hbs instead of systems/...), so it could not render even if launched. The authority it calls (DamageEngine.applyDamage/getHPStatus/getDamageThreshold) is live',
    unique: 'manual damage dialog for an actor: damage input, apply/half/double, bypass-DT toggle, heal and restore-temp, with a threshold/HP readout (source tagged manual-damage-app)',
    question: 'Should a GM/player manual damage-and-heal control exist on a live surface (GM workspace or sheet)? If so it should call DamageEngine directly through a presenter; the legacy class is not to be revived and its broken template path confirms it has not been usable.'
  },
  {
    id: 'R-INTEGRATE-MODIFIER-INSPECTOR', proposed: 'INTEGRATE', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/apps/modifier-inspector-app.js'], replacement: 'scripts/engine/effects/modifiers/ModifierEngine.js',
    v2: 'ModifierInspectorApp reads ModifierEngine.getAllModifiers/aggregateAll (live) but nothing opens it; the sheets expose per-skill breakdowns only through other panels',
    unique: 'a system-wide modifier transparency view (all modifier sources and aggregates for an actor, filterable by source)',
    question: 'Should modifier transparency ship as a GM/dev inspector or a sheet panel? The data comes from ModifierEngine; only a surface decision is needed.'
  },
  {
    id: 'R-INTEGRATE-COSMETIC-SERVICES', proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: true,
    paths: ['scripts/visual/energy-shield-visual-service.js', 'scripts/ui/cursor-authority.js'],
    v2: 'EnergyShieldVisualService.registerAutoShieldHooks() and CursorAuthority.initialize() have no live caller; cursors are only applied by the declarative styles/ui/swse-cursors.css, energy shields have no token aura',
    unique: 'cosmetic layers: a token energy-shield aura driven by item state, and a reactive cursor layer for canvas tools',
    question: 'LIVE_FOUNDRY_REQUIRED: both touch the canvas/DOM. Decide whether the cosmetics ship; if so register from the single hotfix/runtime registration point after a Foundry check of canvas behavior.'
  },
  {
    id: 'R-REPLACED-BY-CONTEXT-PANEL-REGISTRY', proposed: 'REPLACE', confidence: 'MEDIUM', ownerDecision: false,
    paths: ['scripts/sheets/v2/npc/PANEL_REGISTRY.js'], replacement: 'scripts/sheets/v2/context/PANEL_REGISTRY.js',
    v2: 'the live NPC sheet (npc-actor-sheet.js) extends the shared character-like sheet and renders through context/PANEL_REGISTRY.js; the NPC-only registry points at templates/v2/npc/panels/*, which no live script renders',
    unique: 'none: a parallel NPC panel registry for an NPC template set the live sheet does not use',
    question: ''
  },
  {
    id: 'R-HOLD-LEGACY-FORCE-SUITE', proposed: 'HOLD_FOR_RULES_REVIEW', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/components/force-suite.js', 'scripts/utils/force-enhancement-dialog.js', 'scripts/utils/force-enhancement-detector.js'],
    v2: 'the live sheet binds its own force-suite-* actions (flip card, Force Point boost, recover-all and pick-recovery routed through ForceExecutor.recoverForcePowers with GM/roll proof, never unconditional); power use goes through ForceExecutor.activateForce and ForcePowerMaintenance enhancement contracts. None of the three legacy modules is reachable',
    unique: 'a use-time prompt that lets the player pick applicable Force Techniques/Secrets (ForceEnhancementDialog/Detector), a natural-20 pendingFullRegain flag, a dark-side-descriptor auto Dark Side Score house rule, and READY/SPENT drag zones; the technique/secret application mechanics have no verified live equivalent',
    question: 'How do Force Techniques and Force Secrets attach to a power at use time in the live pipeline (ENHANCEMENT_CONTRACT_REFS covers specific contracts only)? Whether the legacy selection prompt is superseded is a rules/mechanics question; defer to the rules owner rather than retiring. The dark-side auto-increase belongs to the house-rule family decision.'
  },
  {
    // Skill Engine cutover stage 6: the application-by-application comparison this entry asked for is the skill data ledger
    // (docs/audits/skill-engine-skill-data-ledger.md): all 68 methods map to a pack record, a virtual use, a recorded gap or an unverified
    // application, and none of the file's literal DCs was used. The owner held the file only until that accounting existed; it is retired.
    id: 'R-HOLD-LEGACY-SKILL-USES', proposed: 'RETIRE', confidence: 'HIGH', ownerDecision: true,
    paths: ['scripts/skills/skill-uses.js'], replacement: 'scripts/utils/extra-skill-use-registry.js',
    v2: 'nothing imports skill-uses.js; live skill uses are data-driven (extraskilluses and skills compendia plus extra-skill-use-registry and utils/skill-use-filter.js), and skill-use-filter.js records that rolling a second, incompatible total through the old MechanicsUses convenience service was deliberately replaced by the RollCore skill check',
    unique: 'about 3,400 lines of hard-coded skill-application classes (Jump, Knowledge, Mechanics, Perception, Persuasion, Pilot, Ride, Survival, Swim, Treat Injury, Use Computer, Use the Force, ...) with literal DCs, action costs and chat output: mechanics content that has never been rules-reviewed against the data-driven set',
    question: 'Which skill applications in the hard-coded classes are authoritative and missing from the extraskilluses data and registry? Compare application by application before any wiring or retirement; no DC or action cost from this file is to be used without a source check.'
  },
  {
    id: 'R-REPLACED-BY-COMBAT-ACTIONS-PANEL', proposed: 'REPLACE', confidence: 'LOW', ownerDecision: true,
    paths: ['scripts/components/combat-action-bar.js'], replacement: 'scripts/engine/combat/features/combat-feature-handlers.js',
    v2: 'CombatActionBar has no caller. The live sheet renders the grouped combat-actions panel and executes actions through swse-v2-use-action and the combat feature handlers (Second Wind routes through ActorEngine.applySecondWind there); action-economy and stance state live in the combat-feature services',
    unique: 'a self-contained quick-action bar (attack, full attack, fight defensively, total defense, move, charge, aid another, Second Wind, Edge of Exhaustion, end turn) with its own economy indicators',
    question: 'Confirm per action that the live combat panel and handlers cover each quick action before retiring (fight defensively, total defense, charge and aid another have not yet been compared one by one). Retirement is the Action Palette family and needs the usual macro check.'
  },
  {
    id: 'R-REPLACED-BY-SUMMARY-STEP-NAMING', proposed: 'REPLACE', confidence: 'HIGH', ownerDecision: false,
    paths: ['scripts/apps/progression-framework/steps/name-step.js'], replacement: 'scripts/apps/progression-framework/steps/summary-step.js',
    v2: 'chargen-shell.js documents that NameStep was removed (Phase 2 Summary Refactor) and character naming is handled in SummaryStep (it carries the character name and starting level into the summary and finalizer: summary.characterName)',
    unique: 'none: a standalone name and starting-level step that the canonical chargen sequence no longer contains',
    question: ''
  },
  {
    id: 'R-HOLD-FOLLOWER-RULES-STEPS', proposed: 'HOLD_FOR_RULES_REVIEW', confidence: 'MEDIUM', ownerDecision: true,
    paths: [
      'scripts/apps/progression-framework/steps/follower-steps/follower-details-step.js',
      'scripts/apps/progression-framework/steps/follower-steps/follower-feat-step.js',
      'scripts/apps/progression-framework/steps/follower-steps/follower-human-bonus-step.js'
    ],
    v2: 'the live FollowerShell step list is origin, species, droid-builder, template, background, skills, languages, summary; these three steps are not part of it',
    unique: 'follower feat selection constrained by follower rules, the Human follower special-case choice (no normal Human bonus feat or trained skill unless a rule says otherwise) and compact follower detail choices: follower rules content never reviewed against the printed rules',
    question: 'How are follower feats and the Human follower rule granted in the live flow (follower template/summary and follower-creator), and is the legacy step set superseded or missing a rule? Source check required (E3 follower integration); no rules decided here.'
  },
  {
    id: 'R-INTEGRATE-PROGRESSION-FORECAST', proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: true,
    paths: [
      'scripts/engine/progression/forecast/forecast-engine.js', 'scripts/engine/progression/forecast/suggestion-context-adapter.js',
      'scripts/engine/progression/forecast/build-signals-normalizer.js'
    ],
    replacement: 'scripts/engine/progression/suggestion/suggestion-context-builder.js',
    v2: 'nothing imports the Phase 4 forecast package; live suggestions assemble their context in suggestion-context-builder.js and legality flows through PrerequisiteChecker. The forecast engine wraps PrerequisiteChecker (no second rules engine) and adds hypothetical what-if evaluation',
    unique: 'forward-looking acquisition forecasts and target-path viability (what-if legality), a canonical suggestion context adapter, and explicit-versus-inferred build signal normalization',
    question: 'Is a what-if forecast surface wanted in the progression shell? If so ForecastEngine is the existing safe seam (it delegates to PrerequisiteChecker); the context adapter and signal normalizer duplicate suggestion-context-builder/BuildIntent and should be reconciled with those rather than added beside them.'
  },
  {
    id: 'R-REPLACED-BY-TREE-AUTHORITY', proposed: 'REPLACE', confidence: 'MEDIUM', ownerDecision: false,
    paths: ['scripts/engine/progression/talents/slot-validator.js', 'scripts/engine/progression/talents/tree-unlock-manager.js'],
    replacement: 'scripts/engine/progression/talents/tree-authority.js',
    v2: 'tree-authority.js (getAllowedTalentTrees, countForceTalents) is the live derived authority used by the prerequisite evaluator and the suggestion engines; TreeUnlockManager is the self-described Phase 1 minimal implementation that tree-authority replaced ("Phase 2: Derived"), and TalentSlotValidator was reached only by the legacy DropHandler, which is itself unreachable',
    unique: 'none verified: a Phase 1 talent slot validation path layered over tree access, not used by the live talent step or the sheet acquisition gate',
    question: ''
  },
  {
    id: 'R-HOLD-FORCE-IMMUTABILITY-HOOK', proposed: 'HOLD_FOR_RULES_REVIEW', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/engine/progression/hooks/immutability-hook.js'],
    v2: 'registerImmutabilityHooks() has no caller ("call from index.js" is never done). force-provenance-engine.js live code still writes system.provenance.isLocked for Force Sensitivity grants, but nothing enforces it',
    unique: 'preDeleteItem/preUpdateItem guards that block deleting a Force Sensitivity-granted Force power while the Force Sensitivity feat exists and block clearing the isLocked flag',
    question: 'Is it intended that Force Sensitivity-granted powers cannot be removed by the player or GM while the feat exists? That is a game-design/rules restriction (it also constrains GM edits and reconciliation repairs), so it is not activated here; the guard and the live isLocked writer are both preserved.'
  },
  {
    id: 'R-HOLD-MODIFIER-STACKING-EXTENSIONS', proposed: 'HOLD_FOR_RULES_REVIEW', confidence: 'MEDIUM', ownerDecision: true,
    paths: [
      'scripts/engine/effects/modifiers/ModifierEngineExtensions.js', 'scripts/engine/effects/modifiers/ModifierDomainResolver.js',
      'scripts/engine/effects/modifiers/modifier-unification-schema.js'
    ],
    replacement: 'scripts/engine/effects/modifiers/ModifierEngine.js',
    v2: 'the live ModifierEngine owns collection, ordered source registry and aggregation; nothing imports these three modules (ModifierDomainResolver is imported only by its sibling extension chain). They would add per-domain stacking rules, bonus caps, penalty calculation and a unified target-key namespace beside it',
    unique: 'a second layer of domain definitions, stacking rules and bonus-cap enforcement, plus a canonical modifier target namespace and breakdown format: stacking and bonus-type behavior is rules content that CLAUDE.md reserves for the project owner',
    question: 'Are any of these stacking/cap rules authoritative, or is the live ModifierEngine ordered registry the only stacking authority? No stacking, cap or bonus-type behavior is activated or changed here; the unification schema is a candidate contract for the PKG-C2 modifier work and should be assessed there.'
  },
  {
    id: 'R-REPLACED-BY-MUTATE-AND-REPAINT', proposed: 'REPLACE', confidence: 'MEDIUM', ownerDecision: false,
    paths: ['scripts/ui/utils/RenderLifecycle.js', 'scripts/ui/utils/repaint.js'], replacement: 'scripts/ui/shell/mutate-and-repaint.js',
    v2: 'the live shell uses mutateAndRepaint/mutateShellOnly (ui/shell/mutate-and-repaint.js, used by the GM surface controllers and the sheet reset path) for scoped repaint after a mutation; RenderLifecycle and Repaint are the older, unimported equivalents (repaint.js is imported only by RenderLifecycle)',
    unique: 'none verified: render throttling and minimal-DOM repaint helpers superseded by the shell repaint authority',
    question: ''
  },
  {
    id: 'R-REPLACED-BY-PROGRESSION-ENTRY', proposed: 'REPLACE', confidence: 'HIGH', ownerDecision: false,
    paths: ['scripts/apps/progression-framework/rollout/legacy-entry-point-manager.js'], replacement: 'scripts/apps/progression-framework/progression-entry.js',
    v2: 'the manager tracks and redirects legacy chargen/level-up entry points (scripts/apps/chargen/*, swse-levelup*.js, chargen.js, quickbuild); those files no longer exist (scripts/apps/chargen is gone) and the live entry points are launchProgression/launchNewProgression in progression-entry.js, which actor-sidebar-controls and the sheets call directly',
    unique: 'none: a deprecation-warning and redirect registry for systems that have already been removed',
    question: ''
  },
  {
    id: 'R-REPLACED-BY-CLASS-STEP-AVAILABILITY', proposed: 'REPLACE', confidence: 'MEDIUM', ownerDecision: false,
    paths: ['scripts/engine/progression/engine/tools/prestige-readiness.js'], replacement: 'scripts/apps/progression-framework/steps/class-step.js',
    v2: 'evaluatePrestigeReadiness/getReadyPrestigeClasses/getUnreadyPrestigeClasses have no caller; the live class step lists prestige classes with a Show Locked/Unavailable filter and, per class, reports the unmet requirements itself (evaluateClassEligibility from class-prerequisites-cache.js feeds missingPrereqs, prerequisiteRows and lockReason)',
    unique: 'a standalone per-prestige-class readiness report (which requirements are met or missing) built on its own prerequisite reading rather than PrerequisiteChecker',
    question: ''
  },
  {
    id: 'R-INTEGRATE-GM-SUGGESTION-PRODUCER', proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: true,
    prefix: 'scripts/engine/suggestion/equipment/',
    v2: 'the four modules (CombatSuggestionEngine, combat hooks, TacticalEvaluator, SuggestionReport schema) form the producer side of the GM insight suite under engine/suggestion/gm/ (which emits a SuggestionReport consumed by GM monitors); neither side is registered, and the equipment/ directory name does not match its combat-suggestion content. The live combat hooks are infrastructure/hooks/combat-hooks.js, a different module',
    unique: 'turn-by-turn tactical suggestion evaluation for combat (SuggestionReport with player-visible and GM-only party aggregate sections), triggered on combat turn changes',
    question: 'Same decision as the GM insight monitors (R-INTEGRATE-GM-SUGGESTION): should GM tactical suggestions ship? If yes, register the producer and the monitors together behind a GM surface controller; if no, retire both with owner approval. Tactical evaluation content is unreviewed, so no suggestion text or thresholds are activated by this review.'
  },
  {
    id: 'R-REPLACED-BY-CUSTOMIZATION-WORKFLOW', proposed: 'REPLACE', confidence: 'MEDIUM', ownerDecision: false,
    paths: ['scripts/engine/crafting/modification-intent-builder.js'], replacement: 'scripts/engine/customization/customization-workflow.js',
    v2: 'nothing imports the builder; live customization flows (ItemCustomizationWorkbench via openItemCustomization, CustomizationWorkflow, install-remove-engine, UpgradeSlotEngine) produce their own mutation plans routed through ActorEngine',
    unique: 'none: a UI-selection to modification-intent adapter for the old per-item customization modals (lightsaber, blaster, armor, gear), which the single workbench replaced',
    question: ''
  },
  {
    id: 'R-INTEGRATE-MENTOR-REFLECTION', proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: true,
    paths: [
      'scripts/engine/mentor/mentor-interaction-orchestrator.js', 'scripts/engine/analysis/trajectory-planning-engine.js', 'scripts/engine/suggestion/EvidenceCardFactory.js', 'scripts/mentor/mentor-help-strings.js', 'scripts/engine/mentor/index.js', 'scripts/engine/mentor/mentor-reason-renderer.js', 'scripts/engine/suggestion/MentorSystem.js', 'scripts/engine/mentor/address-engine.js',
      'scripts/engine/mentor/address-policy.js', 'scripts/engine/mentor/address-profiles.js',
      'scripts/dialogue/runtime/emotionalRoutingMatrix.js', 'scripts/dialogue/runtime/getEncouragementLine.js',
      'scripts/dialogue/runtime/getJudgmentOverlay.js', 'scripts/mentor/mentor-reflective-dialog.js'
    ],
    replacement: 'scripts/engine/mentor/mentor-judgment-engine.js',
    v2: 'the orchestrator and its address/overlay helpers form one chain with no live entry: MentorInteractionOrchestrator is imported by nothing. Live mentor advisory is the ProgressionShell MentorRail, mentor-recommendation-controller and mentor-judgment-engine, which cover Selection Mode (level-up/chargen guidance); the orchestrator adds Reflection Mode (character-sheet review via BuildAnalysisEngine) and Hybrid Mode (choice evaluation in build context), plus form-of-address resolution (nickname or literal name by severity) and a deterministic emotional routing matrix',
    unique: 'mentor reflection/hybrid advisory modes with nickname-versus-literal address policy and judgment overlays; no live surface offers mentor commentary on an existing character sheet',
    question: 'Should the mentor offer reflection/review commentary outside progression (sheet or Holopad), using the live judgment engine and rail as the presentation seam? If yes the orchestrator chain and MentorReflectiveDialog are the existing implementation candidates (dialogue-inventory candidate); if no, they are Selection-Mode duplicates to retire with owner approval.'
  },
  {
    id: 'R-INTEGRATE-VEHICLE-IMPORT-WIZARD', proposed: 'INTEGRATE', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/apps/vehicle-import-wizard.js'], replacement: 'scripts/engine/import/vehicle-import-engine.js',
    v2: 'owner decision F-VEH-001 (v2-owner-decision-report.md) already records that VehicleImportWizard (template preloaded, fail-closed through VehicleImportEngine) has zero importers while the vehicle sheet import-vehicle button is force-disabled; the engine it drives is the canonical source-aware vehicle import authority',
    unique: 'the GM browse/preview/mode/confirm wizard over the native vehicle packs: the only UI for importing a source-backed vehicle statblock onto an actor',
    question: 'Existing owner decision F-VEH-001: wire import-vehicle to VehicleImportWizard.create({ actor }) or retire the wizard. Vehicle import/materialization is a runtime-risk area, so no wiring without a Foundry check and the native-vehicle-packs evidence.'
  },
  {
    id: 'R-REPLACED-BY-CANONICAL-VEHICLE-IMPORT', proposed: 'REPLACE', confidence: 'MEDIUM', ownerDecision: false,
    paths: [
      'scripts/engine/import/vehicle-import-normalizer.js', 'scripts/engine/import/vehicle-weapon-import-normalizer.js'
    ],
    replacement: 'scripts/engine/import/vehicle-import-engine.js',
    v2: 'the Phase 4C cutover checkpoint (docs/audits/vehicles/universal-vehicle-phase4c-runtime-cutover-checkpoint.md) records that VehicleImportEngine only accepts canonical source actors, replaces the whole statblock and does not call normalizeVehicleImportData at all; nothing imports these legacy normalizers (movement-normalizer is imported only by vehicle-import-normalizer)',
    unique: 'none: legacy statblock normalization that the canonical source-aware import deliberately stopped using, so that unrecognized legacy documents fail closed. Nine tests (phase2c_cp8/cp9a/cp23c4c, vehicle source/gunnery/crew guards, droid strict authority) still import or grep these modules as boundary evidence, so any retirement must repoint those tests first',
    question: ''
  },
  {
    id: 'R-REPLACED-BY-CANONICAL-VEHICLE-IMPORT-MOVEMENT', proposed: 'REPLACE', confidence: 'MEDIUM', ownerDecision: false,
    paths: ['scripts/utils/movement-normalizer.js'],
    replacement: 'scripts/engine/import/vehicle-import-engine.js',
    v2: 'listed with the legacy vehicle import normalizers because it was imported only by vehicle-import-normalizer',
    unique: 'parseVehicleSpeedText, the canonical printed-speed parser ("character/starship" and "-/N" forms)',
    question: '',
    // Dated addition (the original proposal is kept as written). The premise "nothing is lost" was incomplete: the printed-speed parser is the
    // canonical way to turn a stock-frame speed into the movement fields the vehicle sheet reads.
    reconnected: { on: '2026-12-29', by: 'PR #1328 (FC-127, 20-agent wave)', note: 'custom-vehicle-construction.js now calls parseVehicleSpeedText to give designed starships their printed speed instead of duplicating a parser.' }
  },
  {
    id: 'R-RETAIN-PHASE5-DIAGNOSTICS', proposed: 'RETAIN_AS_DEVELOPMENT_EVIDENCE', confidence: 'MEDIUM', ownerDecision: false,
    paths: ['scripts/core/correlation-id.js', 'scripts/core/version-adapter.js', 'scripts/utils/hook-performance.js'],
    v2: 'n/a (Phase 5 observability helpers: trace-id context, Foundry version predicates, hook timing/debounce wrappers; no importer anywhere in scripts, index.js or tests)',
    unique: 'diagnostic/compatibility helpers only; no runtime behavior depends on them',
    question: null
  },
  {
    id: 'R-INTEGRATE-PHASE5-EXTENSION-HOOKS', proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: true,
    paths: ['scripts/core/hooks-emitter.js'],
    v2: 'no live caller of emitChargenComplete / emitLevelupComplete / emitImportComplete; the progression finalizer does not fire these third-party hooks',
    unique: 'documented extension hooks (foundryvtt-swse.chargen.complete, levelup.complete, import.complete) for third-party modules',
    question: 'Should the progression finalizer publish these public extension hooks? That fixes a public hook contract; if wanted, fire them after a successful finalizer commit only (no mutation).'
  },
  {
    id: 'R-INTEGRATE-FOUNDRY-COMPAT-GUARDS', proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: true,
    paths: ['scripts/core/effect-sanitizer.js', 'scripts/core/flag-registry.js', 'scripts/core/sheet-stabilizer.js'],
    v2: 'none of the three is imported or registered; each is an init/render-time Foundry v13 guard (ActiveEffect type sanitising, CONFIG flag-scope registration, template-readiness before sheet instantiation)',
    unique: 'Foundry-runtime guards whose necessity can only be shown in a live world (missing flag scope errors, invalid effect types, stale _sheet cache)',
    question: 'LIVE_FOUNDRY_REQUIRED: check the browser console for flag-scope, effect-type and sheet-null errors before deciding whether any guard should be registered.'
  },
  {
    id: 'R-INTEGRATE-AID-ANOTHER-ADAPTER', proposed: 'INTEGRATE', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/engine/combat/aid-another-action-adapter.js'],
    v2: 'registerAidAnotherActionAdapter() has no caller; its sibling registerDroidCombatActionAdapter() is called from engine/feats/register-feat-runtime.js (a Phase 5C feat-runtime file, not touched here)',
    unique: 'combat-action definitions for Aid Another (skill and attack) with feat-rider collection (e.g. the Rapport Aid Another insight rider) and a chat card',
    question: 'CROSS_WORKSTREAM_DEPENDENCY: wiring mirrors the droid adapter inside register-feat-runtime.js, which belongs to the Phase 5C workstream; and the rider collection is feat-specific rules content. Hand off to Phase 5C rather than register here.'
  },
  {
    id: 'R-HOLD-COMBAT-VARIANT-SELECTOR', proposed: 'HOLD_FOR_RULES_REVIEW', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/engine/combat/CombatMechanicsEngine.js'],
    v2: 'only scripts/validate-architecture.js names it (tier map); no runtime caller. It reads HouseRuleService to choose death/condition/skill/armor/combat-start rule variants and returns a decision structure without doing the math',
    unique: 'house-rule variant decision layer (death, condition-track cap, skill, armor, combat start) that no live combat path consults',
    question: 'Belongs to the house-rule family integrate-or-retire decision (28 manifest keys marked wired are untrue); variant semantics are rules content reserved for the project owner.'
  },
  {
    id: 'R-HOLD-ACTIVE-ABILITY-LIMIT-ROUTER', proposed: 'HOLD_FOR_RULES_REVIEW', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/engine/abilities/AbilityExecutionRouter.js'],
    v2: 'nothing imports the router; the live ability-execution-coordinator.js covers passive/derived grants (base-actor, actor-hooks) and does not track usage limits. ActivationLimitEngine states the router is its only caller',
    unique: 'active-ability execution gate with per-round/per-encounter use limits and reset helpers',
    question: 'Usage limits, per-encounter counters and their reset timing are action-economy rules content. Which authority should own active-ability use limits (this chain, ForceExecutor/ForcePowerMaintenance, or per-item resource fields) is a project-owner decision.'
  },
  {
    id: 'R-HOLD-ARMOR-FLAG-MIGRATION', proposed: 'HOLD_FOR_RULES_REVIEW', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/migration/armor-system-migration-v4.js'],
    v2: 'no importer or hook runs ArmorSystemMigrationV4. Live code (ModifierEngine, axis-b-engine, species-grant-ledger-builder) reads system.proficiencies.armor and system.talentFlags, which this migration back-fills from legacy name-based talent detection',
    unique: 'one-shot back-fill of armor proficiency / armored-defense flags and powered-armor markers for worlds created before structured flags',
    question: 'Runtime-risk data migration with rules-adjacent mapping (talent names to armor flags). Does any existing world still hold legacy-only actors? If so the owner must approve the mapping and a run policy; it is not registered or run here.'
  },
  {
    id: 'R-RETAIN-ONE-SHOT-DATA-MIGRATIONS', proposed: 'RETAIN_AS_DEVELOPMENT_EVIDENCE', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/migrations/json-backed-ids-migration.js', 'scripts/migrations/phase5-compendium-heal.js'],
    v2: 'no live caller (index.js runs only migrateDarkSidePoints, which cites these two as structural models in comments). Both are console/macro-style one-shots; phase5-compendium-heal defaults to dryRun = true',
    unique: 'one-shot id back-fill and compendium heal tools; no behavior depends on them',
    question: 'Runtime-risk (world/compendium writes). Keep as maintenance tools or retire after confirming no world needs them; never auto-run.'
  },
  {
    id: 'R-HOLD-PROGRESSION-COMPILER-CHAIN', proposed: 'HOLD_FOR_RULES_REVIEW', confidence: 'MEDIUM', ownerDecision: true,
    paths: [
      'scripts/engine/progression/ProgressionCompiler.js', 'scripts/engine/progression/engine/manual-step-processor.js',
      'scripts/engine/progression/engine/feature-normalizer.js', 'scripts/engine/progression/engine/engine-helpers.js'
    ],
    replacement: 'scripts/apps/progression-framework/shell/progression-finalizer.js',
    v2: 'only the chain itself imports these (ProgressionCompiler is named by manual-step-processor and one characterization test; feature-normalizer imports engine-helpers). The live commit path is ProgressionShell session draft -> progression-finalizer plan -> ActorEngine.applyMutationPlan',
    unique: 'a second selection->delta compiler (compileStep/compile) with its own feature normalization and intent building, i.e. a parallel progression decision layer',
    question: 'Generator-path decision: is the compiler/generator route to be revived or retired in favor of the finalizer? Reviving would create a parallel progression authority, so it is not done here; the finalizer remains the single commit path.'
  },
  {
    id: 'R-INTEGRATE-STARTING-EQUIPMENT-GRANTS', proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: true,
    paths: ['scripts/engine/progression/engine/equipment-engine.js'],
    v2: 'only the unrouted confirm-step.js (itself INTEGRATE) and tests import it. Starting credits are live through ProgressionContentAuthority.getStartingCredits + progression-economy-plan-builder; no live path grants class/background starting equipment items',
    unique: 'class/background starting-equipment lookup and weapon/armor/gear grants at chargen finish, plus starting-credit helpers',
    question: 'Whether chargen should grant starting equipment, and which source defines it, is rules content for the project owner. The module writes credits directly (setCredits/addCredits), which bypasses TransactionEngine, so any integration must reuse only the lookup/grant parts through ActorEngine and the finalizer plan, never its credit writers.'
  },
  {
    id: 'R-HOLD-CHARGEN-RULES-ENGINE', proposed: 'HOLD_FOR_RULES_REVIEW', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/engine/chargen/CharacterGenerationEngine.js'],
    v2: 'no importer (mutation-boundary-service and validate-architecture mention it only in comments/tier maps). Live chargen runs through ChargenShell, ProgressionContentAuthority and the finalizer',
    unique: 'ability-score method gating, starting-wealth rules, droid construction rules and initial feat/talent gating read from HouseRuleService, returned as a plan',
    question: 'Ability-score methods, starting wealth and droid construction rules are rules content (and a parallel chargen authority). The project owner decides whether any of these gates belongs in the shell steps; not revived here.'
  },
  {
    id: 'R-INTEGRATE-STOCK-DROID-COMPARISON', proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: true,
    paths: ['scripts/domain/droids/stock-droid-comparison-utility.js'],
    v2: 'no importer; no live panel shows a stock-vs-current diff for droids',
    unique: 'structured diff of a published stock statblock snapshot against the current droid actor for display and audit trails',
    question: 'Which surface (droid builder summary, GM workspace, sheet) should show the stock comparison is a UX placement decision; the utility is pure and read-only.'
  },
  {
    id: 'R-INTEGRATE-ACTOR-REPAIR-ENGINE', proposed: 'INTEGRATE', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/engine/repair/actor-repair-engine.js'],
    v2: 'referenced only by the dev-only repair panel; the engine is analysis-only (no ActorEngine call, no mutation) and returns deterministic proposals. Execution would go through the existing GM approval operations',
    unique: 'deterministic repair proposals for integrity violations (see unified-dialogue inventory row 11)',
    question: 'GM-facing placement and which existing GM operation executes an approved proposal are owner decisions; UNIFIED_DIALOGUE_MIGRATION_CANDIDATE.'
  },
  {
    id: 'R-INTEGRATE-CHARACTER-EXPORT-MODEL', proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: true,
    paths: ['scripts/export/swse-export-model.js'],
    v2: 'buildExportModel has no runtime caller (only tests read its source); no live export/print action exists',
    unique: 'semantic PDF-agnostic export model of an actor (the stated authoritative export representation)',
    question: 'Is a character export/print feature wanted, and from which surface? The model is read-only; no PDF generator exists to consume it.'
  },
  {
    id: 'R-INTEGRATE-MACRO-ROLLS-GLOBAL', proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: true,
    paths: [
      'scripts/core/rolls-init.js', 'scripts/rolls/defenses.js', 'scripts/rolls/dice.js',
      'scripts/rolls/saves.js', 'scripts/rolls/force-powers.js'
    ],
    v2: 'initializeRolls() (the only thing exposing game.swse.rolls) has no caller; the live skills roller (rolls/skills.js) is imported directly by combat modules. rollForcePower overlaps the live ForceExecutor.activateForce / ForcePowerMaintenance flow and must not be exposed beside it',
    unique: 'the macro-facing game.swse.rolls namespace (defense, dice, save helpers) for hotbar macros',
    question: 'Macro-global policy (owner): is game.swse.rolls a supported macro surface? If yes, expose only calls that route to the live roll engine/ForceExecutor, never the legacy rollForcePower. If no, retire together with the namespace.'
  },
  {
    // Retired by the Skill Engine hard cutover (stage 5b, owner direction 2026-12-08: keep only if it is a reference and not a runtime
    // authority). The file held a second skill calculator, a fake Actor class and its own 1d20 roller, with rules errors; R-RETIRED-EXECUTED
    // now classifies the path, and this entry stays as the record.
    id: 'R-RETAIN-SKILLS-REFERENCE', proposed: 'RETIRE', confidence: 'HIGH', ownerDecision: false,
    paths: ['scripts/rolls/skills-reference.js'],
    v2: 'no importer; the live skill total is DerivedCalculator through the skill modifier ledger and the live roller is scripts/rolls/skills.js',
    unique: 'none: a second skill calculator and roller (untrained Use the Force total 0, cover/concealment as +2 skill bonuses), not a reference',
    question: null
  },
  {
    id: 'R-INTEGRATE-CORE-HARDENING-SUITE', proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: true,
    paths: [
      'scripts/core/hardening-init.js', 'scripts/core/runtime-safety.js', 'scripts/core/feature-flags.js',
      'scripts/core/first-run-experience.js', 'scripts/core/tooltip-discovery.js', 'scripts/core/schema-validator.js',
      'scripts/core/error-handler.js', 'scripts/core/migration-integrity-adapter.js'
    ],
    v2: 'initializeHardeningSystem()/registerHardeningHooks() have no caller, so the suite (core-data validation, safety diagnostics, feature flags/labels, GM first-run onboarding, tooltip discovery) never loads; schema-validator, error-handler and migration-integrity-adapter are standalone and unimported',
    unique: 'a central startup-hardening pass, dev-mode schema validation, a GM first-run welcome/tooltip experience and a migration-integrity guard',
    question: 'LIVE_FOUNDRY_REQUIRED and owner decision: the pieces overlap diagnostics already in the governance layer and the first-run experience is player/GM-facing UI (UNIFIED_DIALOGUE_MIGRATION_CANDIDATE). Which, if any, startup checks should run is not decidable statically; nothing is registered here.'
  },
  {
    id: 'R-INTEGRATE-GOVERNANCE-HUB', proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: true,
    paths: [
      'scripts/governance/governance-integration.js', 'scripts/governance/enforcement/actor-engine-enforcement-gates.js',
      'scripts/governance/enforcement/levelup-preflight-gate.js', 'scripts/governance/export/export-marking.js',
      'scripts/governance/audit/audit-trail.js', 'scripts/governance/ui/integrity-banner.js',
      'scripts/governance/ui/integrity-dashboard.js', 'scripts/governance/ui/rebuild-orchestrator.js',
      'scripts/governance/ui/slot-resolution-flow.js'
    ],
    v2: 'GovernanceIntegration.initialize() has no caller, so the hub and the gates/export marking/UI it imports never run; audit-trail is imported only by engine/integrity/drift-detector, which nothing imports. HP recomputation, the one piece of the hub with player-visible effect, is handled separately (see hp-recompute-registration-matrix.md); the hub is not to be activated wholesale',
    unique: 'governance-mode enforcement gates (normal vs override/freebuild), a level-up preflight that blocks on unresolved violations, export marking badges, an audit trail, and the integrity banner/dashboard/rebuild/slot-resolution UI',
    question: 'Owner decision: is governance-mode enforcement (blocking level-up on missing prerequisites, export badges) a wanted rules/UX policy? That is a rules-bearing enforcement choice, so no gate is enabled; integrity UI placement is a UNIFIED_DIALOGUE_MIGRATION_CANDIDATE (inventory row 8).'
  },
  {
    id: 'R-HOLD-HOUSERULE-MECHANICS-HUB', proposed: 'HOLD_FOR_RULES_REVIEW', confidence: 'MEDIUM', ownerDecision: true,
    paths: [
      'scripts/houserules/houserule-mechanics.js', 'scripts/houserules/houserule-flanking.js',
      'scripts/houserules/houserule-healing.js', 'scripts/houserules/houserule-healing-skill-integration.js',
      'scripts/houserules/houserule-skill-training.js', 'scripts/houserules/houserule-actor-enhancements.js',
      'scripts/houserules/houserules-data.js'
    ],
    v2: 'HouseruleMechanics.initialize() has no caller; the six modules are imported only by it (and by each other). Live code reads house-rule settings through HouseRuleService; the settings themselves are registered by core/settings -> houserule-settings.js and settings/house-rules.js',
    unique: 'flanking bonus, healing/first-aid and skill-training house-rule mechanics plus actor-sheet enhancements that would apply those settings',
    question: 'House-rule family integrate-or-retire (owner): each mechanic is rules content, and 28 manifest keys marked wired are untrue until it is decided. Nothing is activated; no rule is inferred from the setting names.'
  },
  {
    id: 'R-INTEGRATE-HOUSERULE-CONFIG-UI', proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: true,
    paths: [
      'scripts/houserules/houserules-config.js', 'scripts/houserules/houserule-menus.js',
      'scripts/houserules/houserule-presets.js', 'scripts/apps/house-rules-app.js'
    ],
    v2: 'nothing imports HouserulesConfig (houserules-config has no importer); menus and presets are reachable only through it, and house-rules-app only from a test. GM house-rule configuration is live through Foundry world settings',
    unique: 'grouped GM configuration forms with named presets for the house-rule settings',
    question: 'Should the GM get a grouped house-rule configuration surface beyond raw world settings? Placement is a UNIFIED_DIALOGUE_MIGRATION_CANDIDATE (inventory row 9); preset contents are rules content for the owner.'
  },
  {
    id: 'R-HOLD-MULTICLASS-POLICY', proposed: 'HOLD_FOR_RULES_REVIEW', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/engine/progression/policies/multiclass-policy.js', 'scripts/engine/progression/policies/multiclass-policy-integration.js'],
    v2: 'only the pair imports each other; nothing in the live class step or finalizer calls them (class eligibility is evaluateClassEligibility)',
    unique: 'configurable multiclass policy with RAW (standard Saga) and ENHANCED (house-rule) modes, applying slot creation, skill trainings and history tracking',
    question: 'Multiclass behavior (starting-class benefits, ENHANCED mode) is rules content; whether an ENHANCED mode should exist is a project-owner ruling. Not integrated.'
  },
  {
    id: 'R-INTEGRATE-DATA-REGISTRIES', proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: true,
    paths: ['scripts/data/talent-relationship-registry.js', 'scripts/data/vehicle-category-registry.js'],
    v2: 'no importer for either. Talent-tree access is live through engine/progression/talents/tree-authority.js; vehicle category auto-fill hooks (the registry\'s stated purpose) are not registered',
    unique: 'a talent<->tree relationship table and canonical vehicle category definitions for preCreate auto-fill',
    question: 'Compare against tree-authority and the vehicle creation path before wiring; the vehicle category list is data content the owner should confirm.'
  },
  {
    id: 'R-HOLD-FEAT-STUB-PACK', proposed: 'HOLD_FOR_RULES_REVIEW', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/registries/feat-stub-pack.js'],
    v2: 'no importer; a fallback compendium populator for the native feats pack',
    unique: 'last-resort stub compendium when the native feats LevelDB pack fails to register',
    question: 'CROSS_WORKSTREAM_DEPENDENCY: feats and their packs belong to the Phase 5C workstream; not touched here.'
  },
  {
    id: 'R-RETAIN-UI-HELPER-UTILS', proposed: 'RETAIN_AS_DEVELOPMENT_EVIDENCE', confidence: 'MEDIUM', ownerDecision: false,
    paths: ['scripts/sheets/v2/shared/RowTransformerHelpers.js', 'scripts/ui/utils/ui-formatters.js'],
    v2: 'no importer; RowTransformerHelpers holds contract-check helpers for row transformers (idempotence/shape), ui-formatters holds generic display formatters no surface calls',
    unique: 'helpers only; no runtime behavior depends on them',
    question: null
  },
  {
    id: 'R-RETAIN-TEMPLATE-ID-MIGRATION-UTILS', proposed: 'RETAIN_AS_DEVELOPMENT_EVIDENCE', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/utils/template-id-mapper.js', 'scripts/utils/compendium-loader.js', 'scripts/utils/validation-utils.js'],
    v2: 'a self-contained chain: maintenance/migrate-templates-to-ids -> template-id-mapper -> compendium-loader -> validation-utils; the maintenance entry point has no caller in index.js or the hook registries',
    unique: 'one-shot conversion of template data from name-based references to compendium ids; no runtime behavior depends on it',
    question: 'Runtime-risk data conversion tooling: keep as a maintenance tool or retire after confirming no template still needs converting. Never auto-run.'
  },
  {
    id: 'R-INTEGRATE-ACTION-AUTHORITY-GROUNDWORK-UTIL', proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: false,
    paths: ['scripts/utils/data-utils.js'],
    v2: 'its only consumer is engine/actions/actor-action-resolver.js, which tests exercise but no live module imports (action-authority groundwork); the helper (deepClone) travels with that resolver',
    unique: 'a small deep-clone helper; nothing else',
    question: 'Follows the action-authority groundwork: integrate with the resolver or retire with it.'
  },
  {
    id: 'R-HOLD-FORCE-POINT-UTIL', proposed: 'HOLD_FOR_RULES_REVIEW', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/utils/force-points.js'],
    v2: 'ForcePointsUtil has no live importer; tests pin it as an ActorEngine-routed Force Point writer. The live sheet binds its own Force Point boost through force-suite actions and ForceExecutor',
    unique: 'Force Point roll/spend with dark-side-point handling (rollForcePoint, canUseDarkSide, reduceDarkSide) and a Force Point chat card',
    question: 'Force Point spending and Dark Side Point interaction are rules content (see the Destiny/Force Point authoring decisions); which flow is authoritative is a project-owner ruling. Not wired here.'
  },
  {
    id: 'R-HOLD-COMBAT-AUTOMATION-HOOKS', proposed: 'HOLD_FOR_RULES_REVIEW', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/combat/combat-automation.js'],
    v2: 'SWSECombatAutomation (combatTurn / combatStart / combatEnd hooks) has no caller; combat turn economy and start-of-combat handling are live through the combat engine and feature handlers',
    unique: 'automated start/turn/end-of-combat prompts and effects built on CombatRules and ConditionTrackFeatActions',
    question: 'Runtime-risk (combat turn economy) and rules content: not activated without a Foundry combat test and an owner ruling on which automations are wanted.'
  },
  {
    id: 'R-REPLACED-BY-CONDITION-ENGINE-UI', proposed: 'REPLACE', confidence: 'LOW', ownerDecision: false,
    paths: ['scripts/components/condition-track.js'],
    replacement: 'scripts/engine/combat/ConditionEngine.js',
    v2: 'ConditionTrackComponent is imported only by the (inert) house-rule mechanics hub and itself; the live condition track is driven through ConditionEngine and the sheet condition panel',
    unique: 'none verified: an older sheet-component wrapper over condition-track changes',
    question: ''
  },
  {
    id: 'R-INTEGRATE-BUILD-ANALYSIS-DISPLAY', proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: true,
    paths: ['scripts/apps/progression-framework/shell/build-analysis-integration.js'],
    v2: 'BuildAnalysisIntegration (L1 Survey build-analysis display) has no importer; the live ProgressionShell does not run BuildAnalysisEngine on survey entry',
    unique: 'conflict and strength signals shown to the player during the L1 Survey step',
    question: 'Whether the survey step should show build-analysis signals is a ProgressionShell product decision (advisory display only; UNIFIED_DIALOGUE_MIGRATION_CANDIDATE adjacent).'
  },
  {
    id: 'R-INTEGRATE-TALENT-TREE-IDENTITY', proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: true,
    paths: ['scripts/data/talent-tree-metadata.js'],
    v2: 'imported only by prerequisite-normalizer.js (not live) and a dev audit; live tree access is tree-authority.js and TalentTreeDB',
    unique: 'static canonical talent-tree identity table with source ids, a fallback for tree normalization',
    question: 'Compare with TalentTreeDB identities before wiring; the table is rules/data content the owner should confirm.'
  },
  {
    id: 'R-RETAIN-CLASS-ARCHETYPE-GUARD', proposed: 'RETAIN_AS_DEVELOPMENT_EVIDENCE', confidence: 'MEDIUM', ownerDecision: false,
    paths: ['scripts/engine/suggestion/validateClassArchetypes.js'],
    v2: 'SSOT guard for data/class-archetypes.json, imported only by ArchetypeAffinityEngine (not live); defines no archetype facts',
    unique: 'validation guard only; no runtime behavior depends on it',
    question: null
  },
  {
    id: 'R-HOLD-PHASE5C-FEAT-DIALOGS', proposed: 'HOLD_FOR_RULES_REVIEW', confidence: 'MEDIUM', ownerDecision: true,
    paths: [
      'scripts/apps/dialogs/forceful-recovery-picker.js', 'scripts/apps/proficiency-selection-dialog.js',
      'scripts/engine/progression/feats/feat-slot-schema.js'
    ],
    v2: 'referenced only by Phase 5C feat runtime/schema modules (second-wind-rider-runtime-patches, feat slot schema); no live module opens them',
    unique: 'feat-specific selection dialogs and the feat slot schema',
    question: 'CROSS_WORKSTREAM_DEPENDENCY: feat mechanics and their dialogs belong to the Phase 5C workstream; not touched. Dialog placement is a UNIFIED_DIALOGUE_MIGRATION_CANDIDATE.'
  },
  {
    id: 'R-INTEGRATE-MENTOR-OVERRIDE-UI', proposed: 'INTEGRATE', confidence: 'MEDIUM', ownerDecision: true,
    paths: ['scripts/engine/mentor/mentor-selector.js'], replacement: 'scripts/engine/mentor/mentor-resolver.js',
    v2: "live mentor-resolver.js reads the actor flag foundryvtt-swse.mentorOverride and setMentorOverride (live, mentor-dialogues.js) writes it via ActorEngine, but the only UI that calls setMentorOverride is MentorSelectorWindow, which is not reachable and is exposed only as window.SWSE.MentorSelectorWindow; no live control lets a player change their mentor",
    unique: 'mentor choose/change dialog for an actor (writes the live-read mentorOverride flag and emits swse:mentor:changed)',
    question: 'Which surface should expose mentor selection (ProgressionShell mentor rail, actor sheet, or Holopad profile)? The backend (setMentorOverride + resolver) already exists, so integration is a UI placement decision only.'
  },
  {
    id: 'R-REPLACED-BY-MENTOR-RAIL', proposed: 'REPLACE', confidence: 'MEDIUM', ownerDecision: false,
    paths: ['scripts/mentor/mentor-guidance.js', 'scripts/utils/typing-animation.js', 'scripts/apps/mentor/mentor-suggestion-dialog.js', 'scripts/mentor/mentor-suggestion-dialog.js', 'scripts/mentor/mentor-suggestion-engine.js', 'scripts/mentor/mentor-suggestion-json-loader.js'],
    replacement: 'scripts/apps/progression-framework/shell/mentor-rail.js',
    v2: 'ProgressionShell MentorRail (own typewriter, non-blocking speech) driven by MentorRecommendationController and mentor-choice-reaction-router, which already honors the mentorGuidanceEnabled setting; the legacy popup listened for the swse:mentor:guidance hook, which has no live emitter, and the suggestion dialog/engine/typing helper have no live caller',
    unique: 'minor: popup dialog presentation and a chat-card fallback when mentorGuidanceEnabled is false (V2 simply stays silent in that mode). The per-mentor dialogue DATA (mentor-suggestion-data.js, mentor-suggestion-json-loader.js, mentor-personalities.js, mentor-help-strings.js) is deliberately NOT included: it may be unique content and needs comparison with the JSON mirrors before any disposition',
    question: 'Confirm the chat-card fallback for disabled guidance is not wanted; then the five modules can be retired as a set with the data modules reviewed separately.'
  },
  {
    id: 'R-REPLACED-BY-CANONICAL-TALENT-REGISTRY', proposed: 'REPLACE', confidence: 'MEDIUM', ownerDecision: false,
    paths: [
      'scripts/engine/progression/talents/TalentNode.js', 'scripts/engine/progression/talents/TalentTreeGraph.js', 'scripts/engine/progression/talents/TalentTreeRegistry.js',
      'scripts/engine/progression/talents/talent-registry-ui.js', 'scripts/engine/progression/RuleEngine.js', 'scripts/engine/progression/utils/PrerequisiteEnricher.js'
    ],
    replacement: 'scripts/registries/talent-registry.js',
    v2: "these six files are the output of the one-off generator tools/scripts/generate-talent-backend.py (TalentNode, TalentTreeGraph, PrerequisiteEnricher, RuleEngine, TalentTreeRegistry, talent-registry-ui); the live authority is registries/talent-registry.js (canonical TalentRegistry) with the canonical prerequisite index/normalizer under engine/progression/prerequisites and the live chargen talent-tree graph renderer (utils/chargen-talent-tree-graph.js); none of the six names is imported by live code",
    unique: 'a DAG-of-TalentNode prerequisite-qualification model (RuleEngine.qualifies) that the live prerequisite assessment already covers through canonical-prerequisite-index and the progression talent step; no live consumer and no test exercises it',
    question: 'Confirm the generator script is no longer the intended way to produce a talent backend; then retire the six files and mark the script as development evidence together.'
  },
  {
    id: 'R-DATA-MIRRORED-IN-JSON', proposed: 'RETIRE', confidence: 'HIGH', ownerDecision: false,
    paths: ['scripts/mentor/mentor-suggestion-data.js', 'scripts/mentor/mentor-personalities.js'],
    dataMirror: { 'scripts/mentor/mentor-suggestion-data.js': { exportName: 'MENTOR_SUGGESTION_DIALOGUES', json: 'data/dialogue/mentor-suggestions/mentor-suggestion-dialogues.json', root: 'dialogues' }, 'scripts/mentor/mentor-personalities.js': { exportName: 'MENTOR_PERSONALITIES', json: 'data/dialogue/mentor-suggestions/mentor-personalities.json', root: 'personalities' } },
    v2: 'the JSON mirrors under data/dialogue/mentor-suggestions/ hold the same content; the tool deep-compares each module export with its mirror on every run and fails if they diverge',
    unique: 'none: the exported data is deep-equal to the retained JSON mirror (the dialogue content is preserved there); the module header itself calls the JS a compatibility fallback',
    question: 'No consumer remains once the legacy mentor suggestion engine is retired; confirm no world macro imports these data modules.'
  },
  {
    id: 'R-REPLACED-BY-BUILD-INTENT-AFFINITY', proposed: 'REPLACE', confidence: 'MEDIUM', ownerDecision: false,
    paths: ['scripts/engine/suggestion/ArchetypeAffinityEngine.js', 'scripts/engine/suggestion/ArchetypeEngineHooks.js', 'scripts/engine/suggestion/ArchetypeSuggestionIntegration.js'],
    replacement: 'scripts/engine/suggestion/BuildIntent.js',
    v2: "live suggestion scoring builds archetypeAffinityIndex inside BuildIntent and weights it through SuggestionScorer (archetypeAffinity signal) using engine/archetype/archetype-registry (ArchetypeRegistry); the ArchetypeAffinityEngine trio is an earlier 'JavaScript port of the Python archetype engine' whose lifecycle hooks (createActor/updateActor/closeActorSheet) persist flags.foundryvtt-swse.archetypeAffinity and buildGuidance, and the only reader of that flag, SchemaAdapters.getArchetypeAffinity, has no live caller",
    unique: 'persisted per-actor affinity snapshot and buildGuidance flags with no live reader; the scoring role is covered by BuildIntent + SuggestionScorer',
    question: 'Confirm no world macro reads actor.flags.foundryvtt-swse.archetypeAffinity or buildGuidance before retiring the trio and the unused SchemaAdapters.getArchetypeAffinity accessor.'
  },
  {
    id: 'R-REPLACED-BY-IN-CLASS-SHEET-LISTENERS', proposed: 'REPLACE', confidence: 'MEDIUM', ownerDecision: false,
    paths: ['scripts/sheets/v2/character-sheet/abilities-ui.js', 'scripts/sheets/v2/character-sheet/combat-ui.js', 'scripts/sheets/v2/character-sheet/inventory-ui.js'],
    replacement: 'scripts/sheets/v2/character-like-sheet.js', actionParity: { sheet: 'scripts/sheets/v2/character-like-sheet.js' },
    v2: 'the live unified sheet implements _activateAbilitiesUI/_activateCombatUI/_activateInventoryUI inside character-like-sheet.js; these modular extractions were never wired. The tool verifies on every run that every data-action they bind is also present in the live sheet source (inventory-ui.js exposed one gap, open-upgrade-workshop, fixed in the sheet with tests/inventory-upgrade-workshop-launcher-bound.test.mjs)',
    unique: 'none after the open-upgrade-workshop fix: all bound data-actions have live equivalents',
    question: 'scripts/dev/audit-cybernetic-surgery-policy.mjs still asserts text inside inventory-ui.js (toggle-implant-active); retiring the module requires repointing that dev audit at the live sheet in the same change.'
  },
  {
    id: 'R-NOOP-STUB', proposed: 'RETIRE', confidence: 'HIGH', ownerDecision: false,
    paths: ['scripts/automation/upkeep.js'],
    v2: 'n/a (no behavior to replace)',
    unique: 'none: init() registers an updateCombat hook whose body contains only the comment "iterate combatants and apply upkeep"; it performs no upkeep',
    question: 'Confirm no macro calls SWSE_UPKEEP before deletion; deletion is never performed by this tool.'
  },
  {
    id: 'R-DEV-TOOLING-HEADER', proposed: 'RETAIN_AS_DEVELOPMENT_EVIDENCE', confidence: 'MEDIUM', ownerDecision: false,
    paths: [
      'scripts/engine/progression/debugging/progression-debug-helpers.js', 'scripts/engine/progression/validation/content-validator.js',
      'scripts/engine/progression/contracts/content-contracts.js', 'scripts/engine/progression/coverage/support-tracker.js',
      'scripts/apps/progression-framework/content/content-growth-validator.js', 'scripts/engine/progression/governance/architecture-governance.js',
      'scripts/core/v1-api-scanner.js', 'scripts/governance/mutation/batch-1-validation.js', 'scripts/mentor/mentor-decision-logger.js',
      'scripts/engine/mentor/mentor-decision-logger.js', 'scripts/engine/analysis/mentor-system-exploration.js',
      'scripts/core/compendium-pack-registration-repair.js'
    ],
    v2: 'n/a (authoring/diagnostic tooling: headers state developer/content-author use, validation suites, instrumentation or diagnostics-only behavior)',
    unique: 'diagnostic/validation logic only; not wired into the runtime, so retention has no runtime effect',
    question: null
  },
  {
    id: 'R-F4-GENERATION-HOLD', proposed: 'HOLD_FOR_RULES_REVIEW', confidence: 'MEDIUM', ownerDecision: true,
    prefix: 'scripts/generation/',
    v2: 'none: Galactic Profile / job / planet generator content with no live consumer (F4 slices need an owner-chosen consumer)',
    unique: 'generator vocabulary and pools (narrative and structural data) for approved-but-unwired Galactic Profile features',
    question: 'Which surface consumes the generators (F4), and does the pool content need rules review before shipping? Retain until answered.'
  },
  {
    id: 'R-INTEGRATE-GM-SUGGESTION', proposed: 'INTEGRATE', confidence: 'MEDIUM', ownerDecision: true,
    prefix: 'scripts/engine/suggestion/gm/',
    v2: 'target authority: GM Holopad surfaces (scripts/ui/shell/gm/*); no live module registers GM insight monitors (probe: GMSuggestion/InsightBus/PacingMonitor/SpotlightMonitor = 0 live hits)',
    unique: 'GM-only pacing, pressure, spotlight and tuning monitors with an insight bus and a panel: unique behavior with no live equivalent',
    question: 'Should the GM insight monitors ship? If yes they belong behind a GM surface controller, not as a standalone init; if no, retire with owner approval.'
  },
  {
    id: 'R-INTEGRATE-PROGRESSION-CONTENT', proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: true,
    paths: [
      'scripts/apps/progression-framework/content/advisory-domain-profiles.js', 'scripts/apps/progression-framework/content/bridge-to-starting-equipment.js',
      'scripts/apps/progression-framework/content/bridge-to-store.js', 'scripts/apps/progression-framework/content/campaign-preset-bridge.js',
      'scripts/apps/progression-framework/content/domain-support-closure.js', 'scripts/apps/progression-framework/content/faction-kit-bridge.js',
      'scripts/apps/progression-framework/content/packaged-build-registry.js', 'scripts/apps/progression-framework/content/target-path-definitions.js',
      'scripts/apps/progression-framework/content/template-personalization-engine.js',
      'scripts/apps/progression-framework/ux/explanation-display.js', 'scripts/apps/progression-framework/ux/progression-recovery-manager.js',
      'scripts/apps/progression-framework/ux/progression-shell-explainability-integration.js', 'scripts/apps/progression-framework/ux/recovery-coordinator.js',
      'scripts/apps/progression-framework/ux/recovery-display.js', 'scripts/apps/progression-framework/ux/step-explainability-mixin.js',
      'scripts/apps/progression-framework/ux/summary-step-enhancement.js', 'scripts/apps/progression-framework/ux/user-explainability.js'
    ],
    v2: 'target authority: ProgressionShell + progression content services; no live module references packaged builds, faction kits, target paths, recovery or explainability UI (probe: 0 live hits)',
    unique: 'Phase 7/8 packaged-build library, ecosystem bridges, explainability and recovery UX that the live shell does not provide',
    question: 'Are packaged builds and the Phase 7 explainability/recovery UX intended to ship? Wiring them is a ProgressionShell product decision (no V2 equivalent exists).'
  }
];
for (const g of CURATED) {
  g.members = g.paths ?? rows.filter((r) => r.path.startsWith(g.prefix)).map((r) => r.path);
  if (!g.members.length) throw new Error(`curated group ${g.id} matches no ledger module`);
  for (const p of g.members) {
    const r = byPath.get(p);
    if (!r) throw new Error(`curated path not in ledger: ${p}`);
    if (g.reconnected) { if (!live.has(p)) throw new Error(`reconnected module is not live: ${p}`); continue; }
    if (live.has(p)) throw new Error(`curated module is LIVE (premise false): ${p}`);
    if (g.id !== 'R-F4-GENERATION-HOLD') for (const f of live) if (stripComments(text.get(f) ?? '').includes(p.replace(/^scripts\//, '')) && f !== p) throw new Error(`live code references curated module ${p} from ${f}`);
  }
  if (g.replacement && !live.has(g.replacement)) throw new Error(`named replacement is not live: ${g.replacement}`);
  if (g.actionParity) {
    const sheetSrc = fs.readFileSync(g.actionParity.sheet, 'utf8');
    for (const p of g.members) {
      const acts = [...new Set([...fs.readFileSync(p, 'utf8').matchAll(/\[data-action="([a-z0-9-]+)"\]/gi)].map((x) => x[1]))];
      const missing = acts.filter((a) => !sheetSrc.includes(a));
      if (missing.length) throw new Error(`action parity broken: ${p} binds ${missing.join(', ')} absent from ${g.actionParity.sheet}`);
    }
  }
  for (const [mod, m] of Object.entries(g.dataMirror ?? {})) {
    const mine = (await import(pathToFileURL(path.resolve(mod)).href))[m.exportName];
    const mirror = JSON.parse(fs.readFileSync(m.json, 'utf8'));
    const theirs = m.root ? mirror[m.root] : mirror;
    if (JSON.stringify(sortKeys(mine)) !== JSON.stringify(sortKeys(theirs))) throw new Error(`data mirror diverges: ${mod} vs ${m.json}`);
  }
}
const curatedByPath = new Map(CURATED.flatMap((g) => g.members.map((p) => [p, g])));

// ---- rules ------------------------------------------------------------------------------------------------------------------------------------------------
const RULES = [
  {
    // D-13(A): a retirement that was verified and executed. The file is gone, so no content rule can run; the row stays in the ledger as the record.
    id: 'R-RETIRED-EXECUTED',
    when: (r) => !fs.existsSync(r.path),
    out: () => ({
      proposed: 'RETIRE', confidence: 'HIGH', ownerDecision: false,
      v2: 'a live authority or the direct module paths replace it (see tests/d13a-retired-legacy-surfaces.test.mjs for the per-file reason)',
      unique: 'none: verified before deletion (no static, dynamic or template importer; no test, system.json or macro/global use)',
      question: null
    })
  },
  {
    id: 'R-ACTIVE-AUTHORITY',
    when: (r) => live.has(r.path),
    out: (r) => ({
      priorProposal: (() => { const g = curatedByPath.get(r.path); return g?.reconnected ? { disposition: g.proposed, confidence: g.confidence, rule: g.id, v2: g.v2, unique: g.unique, correctedOn: g.reconnected.on, correctedBy: g.reconnected.by, correction: g.reconnected.note } : undefined; })(),
      proposed: 'ACTIVE_CURRENT_AUTHORITY', confidence: 'HIGH', ownerDecision: false,
      v2: 'reachable at runtime: from index.js through imports, or through a literal import() in a runtime template (e.g. progression-shell.hbs imports progression-rail-resizer.js inline)',
      unique: 'live code; the census marked it string-referenced-only because it does not follow template inline imports',
      question: null
    })
  },
  {
    id: 'R-CURATED',
    when: (r) => curatedByPath.has(r.path),
    out: (r) => { const g = curatedByPath.get(r.path); return { proposed: g.proposed, confidence: g.confidence, ownerDecision: g.ownerDecision, v2: g.v2, unique: g.unique, question: g.question, ruleId: g.id }; }
  },
  {
    id: 'R-FEAT-UNREGISTERED',
    when: (r, e) => /^scripts\/engine\/feats\/.*(normalization-hooks|runtime-patches|schema-default-hooks)\.js$/.test(r.path) && !e.live,
    out: () => ({
      proposed: 'HOLD_FOR_RULES_REVIEW', confidence: 'HIGH', ownerDecision: true,
      v2: 'none identified; pack data (packs/feats.db abilityMeta.rules) is the only runtime representation of these feats today',
      unique: 'stamps/applies feat rule shapes (see docs/audits/feat-hook-registration-evidence.md); registering it would change runtime behavior',
      question: 'Is this feat module intentionally unregistered (superseded) or an omission from register-feat-runtime.js? Registration is a feat-authority decision (AUD-RQ-FEA-003).'
    })
  },
  {
    id: 'R-COMPAT-WRAPPER',
    when: (r, e) => e.deprecatedHeader && r.sloc <= 40 && !e.live,
    out: (r) => ({
      proposed: 'RETIRE', confidence: 'MEDIUM', ownerDecision: /scripts\/apps\/customization\//.test(r.path),
      v2: 'delegates to the module named in its own header (header and sub-40-line body read by the rule)',
      unique: 'none: the file only re-exports or delegates; no unique data or behavior (D-2 completeness check recorded by rule)',
      question: 'Confirm no world macro/module imports it (needs a Foundry-world check) before any deletion; deletion is never performed by this tool.'
    })
  },
  {
    id: 'R-UNIMPORTED-BARREL',
    when: (r, e) => !e.live && r.sloc <= 15 && /^\s*export\s*(\{[^}]*\}|\*)\s*from/m.test(text.get(r.path) ?? '') && r.importers.length === 0,
    out: () => ({
      proposed: 'RETIRE', confidence: 'MEDIUM', ownerDecision: false,
      v2: 'the modules it re-exports are importable directly',
      unique: 'none: a re-export barrel with no importer holds no behavior or data',
      question: 'Confirm no external macro imports the barrel before deletion; deletion is never performed by this tool.'
    })
  },
  {
    id: 'R-DEV-DIAGNOSTIC',
    when: (r, e) => !e.live && (r.domain === 'dev-tooling' || /\/(debug|dev)\//.test(r.path) || /(verify-|reason-inspector|diagnostic|forensic|instrumentation|-audit|auditor|test-harness|damage-engine-test|phase-\d+-)/i.test(path.basename(r.path)) || /^scripts\/(governance\/sentinel|engine\/integrity|ui\/repair|governance\/integrity)\//.test(r.path)),
    out: () => ({
      proposed: 'RETAIN_AS_DEVELOPMENT_EVIDENCE', confidence: 'MEDIUM', ownerDecision: false,
      v2: 'n/a (developer/diagnostic utility, not a player-facing feature)',
      unique: 'diagnostic or audit logic only; not wired into the runtime, so retention has no runtime effect',
      question: null
    })
  },
  {
    id: 'R-NO-LIVE-EQUIVALENT',
    when: (r, e) => !e.live && e.liveEquivalentProbe && e.liveEquivalentProbe.liveHits === 0,
    out: () => ({
      proposed: null, confidence: null, ownerDecision: true,
      v2: 'NONE FOUND by probe (no live module contains the distinguishing hook/identifier)',
      unique: 'POSSIBLE LOST FUNCTIONALITY: unwired behavior with no detected live equivalent; do not retire (D-2)',
      question: 'Is this behavior still wanted? If yes it needs wiring; if superseded, name the V2 equivalent.',
      keepUnreviewed: true
    })
  },
  {
    id: 'R-LIVE-EQUIVALENT-CANDIDATE',
    when: (r, e) => !e.live && e.liveEquivalentProbe && e.liveEquivalentProbe.liveHits > 0,
    out: (r, e) => ({
      proposed: null, confidence: null, ownerDecision: false,
      v2: `candidate live modules: ${e.liveEquivalentProbe.examples.join(', ')} (probe ${e.liveEquivalentProbe.pattern}); a behavior comparison is still required`,
      unique: 'unverified',
      question: 'Compare behavior with the candidate; if equivalent the module can be proposed for REPLACE/RETIRE.',
      keepUnreviewed: true
    })
  },
  {
    id: 'R-TESTED-UNWIRED-FEATURE',
    when: (r, e) => !e.live && r.class === 'R4' && (e.testImporters > 0 || r.testsDirect > 0),
    out: () => ({
      proposed: 'INTEGRATE', confidence: 'LOW', ownerDecision: true,
      v2: 'none identified; imported only by tests (and tools), never by a runtime module',
      unique: 'implemented and offline-tested but unwired; wiring or superseding it is a product decision',
      question: 'Is this feature intended to ship (wire it) or superseded (name the V2 equivalent)? Retain until answered.'
    })
  }
];
const queue = [];
for (const r of rows) {
  const e = evidence[r.path];
  const rule = RULES.find((x) => x.when(r, e));
  const out = rule?.out(r, e);
  const keep = out?.keepUnreviewed === true;
  const consumers = `live importers: ${e.liveImporters.length}; tests: ${e.testImporters}; tools: ${e.toolImporters}; runtime string refs: ${e.runtimeStringRefs.length}; hooks: ${e.hooks.length}; globals: ${e.globals.length}; settings registered: ${e.settingsRegistered}; component ${e.component} (${e.componentSize} modules)`;
  r.review = {
    purpose: r.purposeHint ?? null,
    consumersAndRegistrations: consumers,
    v2Equivalent: out?.v2 ?? null,
    uniqueBehaviorOrData: out?.unique ?? null,
    supportingEvidence: out ? `rule ${out.ruleId ?? rule.id}; static reachability from index.js: ${e.live ? 'LIVE' : 'NOT LIVE'}; see module-disposition-evidence.json` : `static reachability: ${e.live ? 'LIVE' : 'NOT LIVE'}; no rule conclusive`,
    ...(out?.priorProposal ? { priorProposal: out.priorProposal } : {}),
    regressionRisk: out ? (out.ownerDecision ? 'requires owner decision before any change' : 'none from retention') : 'UNASSESSED (functionality comparison required)'
  };
  delete r.dispositionRule; delete r.dispositionConfidence; delete r.ownerDecisionRequired; delete r.executionAuthorized; delete r.ownerQuestion; delete r.reviewQueue;
  if (out && !keep) {
    r.disposition = out.proposed; r.dispositionRule = out.ruleId ?? rule.id; r.dispositionConfidence = out.confidence; r.ownerDecisionRequired = out.ownerDecision; r.executionAuthorized = false;
    if (out.question) r.ownerQuestion = out.question;
  } else { r.disposition = 'UNREVIEWED'; r.reviewQueue = true; if (out?.question) r.ownerQuestion = out.question; if (out?.v2) r.review.v2Equivalent = out.v2; if (rule) r.dispositionRule = rule.id; queue.push(r); }
}
ledger.note = 'Evidence review (PKG-H1). Dispositions are PROPOSED and never authorize deletion (D-2); executionAuthorized is false everywhere. UNREVIEWED rows need a functionality comparison or a product decision and are listed in docs/audits/h1-module-disposition-review.md.';
ledger.reviewSummary = Object.fromEntries([...new Set(rows.map((r) => r.disposition))].sort().map((d) => [d, rows.filter((r) => r.disposition === d).length]));

// ---- report -----------------------------------------------------------------------------------------------------------------------------------------------
const L = [];
L.push('# PKG-H1 — module disposition review (evidence)'); L.push('');
L.push('Generated by `tools/architecture-census/h1-module-review.mjs --write`. Read-only toward `scripts/`: no module is deleted or edited. Every disposition is a PROPOSAL (`executionAuthorized: false`); D-2 forbids deletion on zero references alone and requires a feature-completeness review, which this report starts but does not finish for the UNREVIEWED queue. Per-module evidence is in `module-disposition-evidence.json`; the ledger rows carry the recorded `review` fields.'); L.push('');
L.push('## Independently recomputed reachability'); L.push('');
const nLive = rows.filter((r) => live.has(r.path)).length;
L.push(`Static + literal-dynamic import walk from \`index.js\` (the only \`esmodules\` entry of \`system.json\`) reaches ${live.size} modules; **${nLive} of the 475 ledger modules are reachable**, ${nLive === 0 ? 'confirming the census' : 'differing from the census'}. Non-literal dynamic imports exist in \`effect-resolver.js\` (\`handlerPath\` from world data, cannot be evaluated offline), \`ability-evidence-wiring.js\` and \`archetype-registry.js\` (template paths to non-ledger modules).`); L.push('');
L.push('## Recorded dispositions'); L.push('');
L.push('| Disposition | Modules |'); L.push('| --- | ---: |');
for (const [d, n] of Object.entries(ledger.reviewSummary)) L.push(`| ${d} | ${n} |`);
L.push('');
const byRule = {};
for (const r of rows) if (r.dispositionRule) (byRule[r.dispositionRule] ??= []).push(r.path);
for (const [rule, ps] of Object.entries(byRule)) { L.push(`### ${rule} (${ps.length})`); L.push(''); for (const p of ps) L.push(`- \`${p}\``); L.push(''); }
L.push('## Review queue (UNREVIEWED: functionality comparison or product decision required)'); L.push('');
const qByComp = new Map();
for (const r of queue) { const k = evidence[r.path].component; if (!qByComp.has(k)) qByComp.set(k, []); qByComp.get(k).push(r); }
L.push(`${queue.length} modules in ${qByComp.size} import components. For each, the question is: *is the behavior provided by a V2 equivalent (name it), or is it an unwired feature that would be lost?*`); L.push('');
L.push('| Component | Modules | Domain | Class | Hooks / globals | Roots |'); L.push('| --- | ---: | --- | --- | --- | --- |');
for (const [id, rs] of [...qByComp].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))) {
  const doms = [...new Set(rs.map((r) => r.domain))].join(', ');
  const cls = [...new Set(rs.map((r) => r.class))].join('/');
  const hooks = [...new Set(rs.flatMap((r) => evidence[r.path].hooks))].slice(0, 4).join(', ');
  const globals = [...new Set(rs.flatMap((r) => evidence[r.path].globals))].slice(0, 3).join(', ');
  L.push(`| ${id} | ${rs.length} | ${doms} | ${cls} | ${hooks || '-'} / ${globals || '-'} | ${evidence[rs[0].path].componentRoots.slice(0, 2).map((p) => `\`${p.replace(/^scripts\//, '')}\``).join(', ')} |`);
}
L.push('');
const noEq = rows.filter((r) => r.dispositionRule === 'R-NO-LIVE-EQUIVALENT');
L.push('## Possible lost functionality: unwired modules with NO live equivalent found by probe'); L.push('');
L.push('These are the D-2 priority items. A probe is a reproducible regex for the module\'s distinguishing hook/identifier searched in every module reachable from `index.js`; zero hits means no live module registers or references that behavior. It is not proof of loss (a differently-named V2 mechanism may cover it), only the cheapest conclusive evidence, so none is proposed for retirement.'); L.push('');
for (const r of noEq) L.push(`- \`${r.path}\` (${r.class}) — ${(r.purposeHint ?? '').replace(/\s+/g, ' ').slice(0, 110)}`);
L.push('');
const cand = rows.filter((r) => r.dispositionRule === 'R-LIVE-EQUIVALENT-CANDIDATE');
L.push('## Live-equivalent candidates (behavior comparison still required)'); L.push('');
for (const r of cand) L.push(`- \`${r.path}\` → ${evidence[r.path].liveEquivalentProbe.examples.map((x) => `\`${x}\``).join(', ')}`);
L.push('');
const deadH = rows.filter((r) => evidence[r.path].deadHooks.length);
L.push('## Modules registering custom hooks that no live code fires'); L.push('');
for (const r of deadH) L.push(`- \`${r.path}\`: ${[...new Set(evidence[r.path].deadHooks)].slice(0, 4).join(', ')}`);
L.push('');
const collide = rows.filter((r) => Object.keys(evidence[r.path].exportNameCollisionsWithLive).length);
L.push('## Export names also defined by a live module (strong V2-equivalent candidates)'); L.push('');
for (const r of collide) L.push(`- \`${r.path}\`: ${Object.entries(evidence[r.path].exportNameCollisionsWithLive).map(([k, v]) => `${k} ↔ ${v[0]}`).join('; ')}`);
L.push('');
const md = L.join('\n');
if (process.argv.includes('--check')) {
  const want = [[LEDGER, JSON.stringify(ledger, null, 1) + '\n'], [EVIDENCE, JSON.stringify({ schema: 'swse.module-disposition-evidence/1', liveModuleCount: live.size, evidence }, null, 1) + '\n'], [REPORT, md]];
  const stale = want.filter(([f, c]) => fs.readFileSync(f, 'utf8') !== c).map(([f]) => f);
  if (stale.length) { console.error(`stale (run node tools/architecture-census/h1-module-review.mjs --write): ${stale.join(', ')}`); process.exit(1); }
  console.log('h1-module-review: ledger, evidence and report are current');
  process.exit(0);
}
if (process.argv.includes('--write')) {
  fs.writeFileSync(LEDGER, JSON.stringify(ledger, null, 1) + '\n');
  fs.writeFileSync(EVIDENCE, JSON.stringify({ schema: 'swse.module-disposition-evidence/1', liveModuleCount: live.size, evidence }, null, 1) + '\n');
  fs.writeFileSync(REPORT, md);
  console.log('wrote ledger, evidence, report');
}
console.log(JSON.stringify(ledger.reviewSummary));
