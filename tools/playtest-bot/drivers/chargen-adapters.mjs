/**
 * Chargen step adapters.
 *
 * TEST TOOLING ONLY. An adapter reads the legal candidate pool a step plugin produces for the UI (getStepData /
 * renderDetailsPanel) and commits a seeded pick through the same entry point the UI uses (commit-item ->
 * onItemCommitted, step data-action -> handleAction, or the DOM-bound handler a control is wired to). Adapters never
 * decide legality: filtering here only removes options the UI itself marks unavailable/disabled, plus owner exclusions
 * (O-5). Every pick is traced with its full pool.
 *
 * Each adapter returns { ok: true } or { ok: false, reason, detail } using REASON codes from core/scenario.mjs.
 */

import { pickCandidate } from '../core/picker.mjs';
import { canonicalJson } from '../core/prng.mjs';
import { EXCLUDED_OPTIONS } from '../core/scenario.mjs';

const MAX_PICKS_PER_STEP = 40;

/** Sum of remaining picks reported by the plugin's own footer contract. */
export function remainingPicks(plugin) {
  try {
    const rows = plugin?.getRemainingPicks?.() ?? [];
    return rows.reduce((sum, row) => sum + Math.max(0, Number(row?.count ?? 0)), 0);
  } catch {
    return 0;
  }
}

function isExcluded(dimension, candidate) {
  const hay = `${candidate.id} ${candidate.name ?? ''}`.toLowerCase();
  return EXCLUDED_OPTIONS.some((ex) => (ex.dimension === dimension || ex.dimension === 'any') && hay.includes(ex.match));
}

/** Observable state used to prove a commit had an effect (draft selections + footer counters). */
function observe(port) {
  return canonicalJson({ draft: port.session.draftSelections ?? {}, remaining: remainingPicks(port.currentPlugin()) });
}

/**
 * Pick one candidate, commit it, and record the decision with its observed effect.
 * @returns {Promise<{decision: object, changed: boolean}>}
 */
export async function pickAndCommit(ctx, { slot, dimension, candidates, commit }) {
  const { rng, coverage, trace, port } = ctx;
  const pool = candidates.filter((c) => !isExcluded(dimension, c));
  const excluded = candidates.length - pool.length;
  const { selected, reason } = pickCandidate({ rng, candidates: pool, coverage, dimension });
  const decision = trace.decide({
    stepId: port.currentStepId(),
    slot,
    dimension,
    candidates: pool,
    selectedId: selected?.id ?? null,
    reason,
    extra: excluded ? { excludedByOwnerPolicy: excluded } : undefined
  });
  if (!selected) return { decision, changed: false, selected: null };
  const before = observe(port);
  const noticeCount = ctx.env?.state?.notifications?.length ?? 0;
  const result = await commit(selected);
  // Some plugins schedule async follow-up work (e.g. talent tree entry); let it settle.
  await settle();
  const after = observe(port);
  const notices = (ctx.env?.state?.notifications ?? []).slice(noticeCount).map((n) => n.message);
  const changed = before !== after;
  trace.effect(decision, { changed, detail: { pluginResult: summarizeResult(result), notices } });
  return { decision, changed, selected };
}

function summarizeResult(result) {
  if (result === undefined || result === null) return null;
  if (typeof result !== 'object') return result;
  return { changed: result.changed ?? null, reason: result.reason ?? null };
}

export const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

export async function poll(fn, { tries = 50 } = {}) {
  for (let i = 0; i < tries; i += 1) {
    const value = await fn();
    if (value) return value;
    await settle();
  }
  return null;
}

export function failNoEffect(decision, stepLabel) {
  return {
    ok: false,
    reason: 'FAIL_ELIGIBILITY',
    detail: `${stepLabel}: production offered "${decision.selectedName ?? decision.selectedId}" as available, but committing it changed nothing`,
    decisionIndex: decision.index
  };
}

// ---------------------------------------------------------------------------------------------------------------------

async function speciesAdapter(ctx) {
  const { port } = ctx;
  const data = await port.stepData();
  const list = (data?.species ?? [])
    .filter((s) => s?.id && s.cardAction?.disabled !== true)
    .map((s) => ({ id: s.id, name: s.name }));
  const { decision, selected } = await pickAndCommit(ctx, {
    slot: 'species',
    dimension: 'species',
    candidates: list,
    commit: async (pick) => {
      // Focus first so the details panel (version / ability-choice controls) is what a player would see.
      await port.focus(pick.id);
      const details = port.details(pick.id);
      if (details?.publicationRequired) {
        const versions = (details.speciesVariants ?? []).filter((v) => v?.id && v.id !== 'default' && v.disabled !== true && v.isDisabled !== true);
        const v = await subPick(ctx, 'species-version', 'speciesVersion', versions.map((x) => ({ id: String(x.id), name: x.label ?? x.name })));
        if (!v) return { changed: false, reason: 'NO_LEGAL_SPECIES_VERSION' };
        await port.action('select-species-variant', { speciesId: pick.id, variantId: v.id });
      }
      const after = port.details(pick.id);
      if (after?.requiresAbilityChoice) {
        const choices = (after.abilityChoices ?? []).filter((c) => c && c.disabled !== true);
        const c = await subPick(ctx, 'species-ability-choice', 'speciesAbilityChoice', choices.map((x) => ({ id: String(x.id ?? `${x.index}`), name: x.label, index: x.index, ability: x.ability })));
        if (!c) return { changed: false, reason: 'NO_LEGAL_SPECIES_ABILITY_CHOICE' };
        await port.action('select-species-ability-choice', { speciesId: pick.id, ability: c.ability ?? '', choiceIndex: String(c.index ?? -1) });
      }
      return port.commitItem(pick.id);
    }
  });
  if (!selected) return { ok: false, reason: 'NO_LEGAL_CANDIDATES', detail: 'species: no selectable species' };
  if (!port.session.draftSelections?.species) return failNoEffect(decision, 'species');
  return { ok: true };
}

/** Secondary seeded pick (publication version, ability choice, dialog option) recorded as its own decision. */
export async function subPick(ctx, slot, dimension, candidates) {
  const { selected, reason } = pickCandidate({ rng: ctx.rng, candidates, coverage: ctx.coverage, dimension });
  ctx.trace.decide({ stepId: ctx.port.currentStepId(), slot, dimension, candidates, selectedId: selected?.id ?? null, reason });
  return selected;
}

async function attributeAdapter(ctx) {
  const { port, rng, trace } = ctx;
  const plugin = port.currentPlugin();
  const data = await port.stepData();
  // Owner decision O-3: point-buy (default method) only in Phase A. Fixed arrays are recorded as a planned extension.
  // Species-fixed mode (where the species overrides the method) is driven through the same delta control.
  const method = data?.method ?? data?.attributeMethod ?? plugin?._method ?? 'point-buy';
  trace.note('attribute-method', { method, pool: data?.pointBuyPool ?? null });
  // Level-up ability increases use the same +1 controls and lock (attribute-step.js, method 'levelup-increase'); the
  // step's own budget and per-ability cap stop the walk. Only accepted in a level-up session.
  const allowed = port.shell?.mode === 'levelup' ? ['levelup-increase'] : ['point-buy', 'species-fixed'];
  if (!allowed.includes(method)) {
    return { ok: false, reason: 'HUMAN_DECISION_REQUIRED', detail: `attribute method ${method} is outside the driver's scope for ${port.shell?.mode ?? 'this'} mode (O-3)` };
  }
  const keys = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  // Seeded random walk on the +1 control. A key is dropped once +1 has no observable effect (budget or cap reached).
  // The control is the [data-ability][data-delta] button handler (attribute-step.js afterRender); offline, the same
  // handler is invoked directly.
  const live = new Set(keys);
  let steps = 0;
  const walk = [];
  while (live.size && steps < 200) {
    steps += 1;
    const options = keys.filter((k) => live.has(k));
    const key = options[rng.int(options.length)];
    const before = canonicalJson(plugin._attributes ?? null);
    await port.domControl('attribute-delta', { ability: key, delta: 1 });
    if (canonicalJson(plugin._attributes ?? null) === before) live.delete(key); else walk.push(key);
  }
  trace.decide({ stepId: port.currentStepId(), slot: 'attribute-allocation', dimension: null, candidates: keys.map((k) => ({ id: k })), selectedId: null, extra: { increments: walk, final: plugin._attributes } });
  await port.action('attribute-lock', {});
  await settle();
  if (!port.session.draftSelections?.attributes) return { ok: false, reason: 'FAIL_COMMIT_NO_EFFECT', detail: 'attribute lock did not commit attributes' };
  return { ok: true };
}

async function classAdapter(ctx) {
  const { port, scenario } = ctx;
  const data = await port.stepData();
  const offered = (data?.classes ?? []).filter((c) => c?.id && c.isAvailable !== false && c.disabled !== true && c.cardAction?.disabled !== true);
  const wanted = scenario.intent.startingClass;
  const hit = offered.find((c) => c.name === wanted);
  // The catalog fixes the class; production must offer it as legal. The full offered pool is still recorded.
  const decision = ctx.trace.decide({ stepId: port.currentStepId(), slot: 'class', dimension: 'class', candidates: offered.map((c) => ({ id: c.id, name: c.name })), selectedId: hit?.id ?? null, reason: hit ? 'CATALOG_ASSIGNED' : 'NOT_OFFERED' });
  if (!hit) return { ok: false, reason: 'FAIL_ELIGIBILITY', detail: `class ${wanted} not offered as an available starting class` };
  const before = observe(port);
  await port.commitItem(hit.id);
  await settle();
  ctx.trace.effect(decision, { changed: observe(port) !== before });
  if (!port.session.draftSelections?.class) return failNoEffect(decision, 'class');
  return { ok: true };
}

async function backgroundAdapter(ctx) {
  const { port } = ctx;
  const data = await port.stepData();
  const groups = Object.values(data?.backgroundsByCategory ?? {});
  const list = groups.flatMap((g) => g?.backgrounds ?? [])
    .filter((b) => b?.id && b.isAvailable !== false && b.disabled !== true)
    .map((b) => ({ id: b.id, name: b.name }));
  if (!list.length) return { ok: true, skipped: 'no backgrounds offered' };
  const { decision, changed, selected } = await pickAndCommit(ctx, { slot: 'background', dimension: 'background', candidates: list, commit: (pick) => port.commitItem(pick.id) });
  if (!selected) return { ok: false, reason: 'NO_LEGAL_CANDIDATES', detail: 'background' };
  if (!changed) return failNoEffect(decision, 'background');
  return { ok: true };
}

async function skillsAdapter(ctx) {
  const { port } = ctx;
  // Capture this step's plugin: in Fast Mode a completed step can auto-advance, and the loop must not keep picking
  // against the next step's plugin.
  const plugin = port.currentPlugin();
  let n = 0;
  while (remainingPicks(plugin) > 0 && n < MAX_PICKS_PER_STEP) {
    n += 1;
    const data = await port.stepData();
    const list = (data?.allSkills ?? [])
      .filter((s) => (s?.key || s?.id) && s.canTrain !== false && s.trained !== true && s.isTrained !== true)
      .map((s) => ({ id: String(s.key || s.id), name: s.label || s.name }));
    const { decision, changed, selected } = await pickAndCommit(ctx, { slot: `skill#${n}`, dimension: 'skill', candidates: list, commit: (pick) => port.action('skill-train', { skill: pick.id }) });
    if (!selected) return { ok: false, reason: 'FAIL_DEAD_END', detail: `skills: ${remainingPicks(plugin)} training(s) remain with no trainable skill offered` };
    if (!changed) return failNoEffect(decision, 'skills');
  }
  return { ok: true };
}

/**
 * Answers production choice dialogs (feat sub-choices, background skill/language picks) with seeded picks from the
 * dialog's own options, each recorded in the trace. Installed once per scenario by the driver.
 */
export function installDialogResponder(ctx) {
  ctx.env.setDialogResponder(async (req) => {
    if (req.kind === 'multi') {
      const remaining = req.options.filter((o) => !o.disabled).map((o) => ({ id: o.value, name: o.label }));
      const picks = [];
      for (let i = 0; i < req.requiredCount; i += 1) {
        const pick = await subPick(ctx, `dialog:${req.app}#${i + 1}`, 'dialogChoice', remaining);
        if (!pick) return null;
        picks.push(pick.id);
        remaining.splice(remaining.findIndex((o) => o.id === pick.id), 1);
      }
      return picks;
    }
    if (req.kind === 'choice') {
      const options = req.options.map((o, i) => ({ id: String(o?.id ?? o?.key ?? o?.value ?? o?.name ?? o?.label ?? i), name: String(o?.label ?? o?.name ?? o?.id ?? i), raw: o }))
        .filter((o) => o.raw?.disabled !== true && !(o.raw?.locked && !o.raw?.providerLocked));
      const pick = await subPick(ctx, `dialog:${req.app}`, 'featChoice', options);
      return pick?.raw ?? null;
    }
    if (req.kind === 'buttons') {
      // UX-only confirmation dialogs. Policy is documented: "stay" on the Force Sensitivity return-to-skills prompt
      // (no rules effect; navigation is exercised by UI Mode). Unknown button dialogs are refused and recorded.
      const key = req.buttons.includes('stay') ? 'stay' : null;
      ctx.trace.note('button-dialog', { app: req.app, title: req.title, buttons: req.buttons, answered: key });
      return key;
    }
    return null;
  });
}

async function featAdapter(ctx) {
  const { port } = ctx;
  // Capture this step's plugin: in Fast Mode a completed step can auto-advance, and the loop must not keep picking
  // against the next step's plugin.
  const plugin = port.currentPlugin();
  let n = 0;
  const label = port.currentStepId();
  while (remainingPicks(plugin) > 0 && n < MAX_PICKS_PER_STEP) {
    n += 1;
    const data = await port.stepData();
    const chosen = new Set((plugin?._selectedFeatIds ?? []).map(String));
    const list = (data?.flatFeatList ?? [])
      .filter((f) => (f?.id || f?._id) && f.isAvailable !== false && f.isSelected !== true && !chosen.has(String(f.id || f._id)))
      .map((f) => ({ id: String(f.id || f._id), name: f.name }));
    const { decision, changed, selected } = await pickAndCommit(ctx, { slot: `${label}#${n}`, dimension: 'feat', candidates: list, commit: (pick) => port.commitItem(pick.id) });
    if (!selected) return { ok: false, reason: 'NO_LEGAL_CANDIDATES', detail: `${label}: ${remainingPicks(plugin)} pick(s) remain with no available feat` };
    if (!changed) return failNoEffect(decision, label);
  }
  // Audit D-2: a feat step that reports no legal options passes with zero picks. Record it as evidence.
  if (plugin?._noChoicesAvailable) {
    return { ok: false, reason: 'NO_LEGAL_CANDIDATES', detail: `${label}: step reported _noChoicesAvailable (catalogUnavailable=${!!plugin?._catalogUnavailable})` };
  }
  return { ok: true };
}

async function talentAdapter(ctx) {
  const { port } = ctx;
  // Capture this step's plugin: in Fast Mode a completed step can auto-advance, and the loop must not keep picking
  // against the next step's plugin.
  const plugin = port.currentPlugin();
  const label = port.currentStepId();
  let n = 0;
  while (remainingPicks(plugin) > 0 && n < 6) {
    n += 1;
    let data = await port.stepData();
    if (data?.stage !== 'graph' && data?.stage !== 'tree') {
      const trees = (data?.allTrees ?? [])
        .filter((t) => t?.id && t.isAvailable !== false && t.available !== false && t.disabled !== true && t.locked !== true)
        .map((t) => ({ id: String(t.id), name: t.name }));
      const { decision, selected } = await pickAndCommit(ctx, { slot: `${label}-tree#${n}`, dimension: 'talentTree', candidates: trees, commit: (pick) => port.commitItem(pick.id) });
      if (!selected) return { ok: false, reason: 'NO_LEGAL_CANDIDATES', detail: `${label}: no accessible talent tree` };
      // Entering a tree changes the step's stage, not the draft. Tree entry is scheduled without await by the plugin
      // (talent-step.js onItemCommitted -> _enterTree), so observe the stage change rather than assume it.
      data = await poll(async () => { const d = await port.stepData(); return d?.stage && d.stage !== 'browser' ? d : null; });
      ctx.trace.effect(decision, { changed: !!data, detail: { observed: 'talent step stage', stage: data?.stage ?? 'browser' } });
      if (!data) return { ok: false, reason: 'FAIL_COMMIT_NO_EFFECT', detail: `${label}: talent tree did not open` };
    }
    const talents = (data?.availableTalents ?? [])
      .filter((t) => (t?.id || t?.talentId) && t.isAvailable !== false && t.legal !== false && t.owned !== true && t.selected !== true)
      .map((t) => ({ id: String(t.id || t.talentId), name: t.name }));
    if (!talents.length) {
      // A tree with no legal talent is a valid UI state (player backs out and picks another tree); record and retry.
      ctx.trace.note('talent-tree-empty', { stepId: label });
      await port.action('exit-tree', {});
      continue;
    }
    const { decision, changed, selected } = await pickAndCommit(ctx, { slot: `${label}#${n}`, dimension: 'talent', candidates: talents, commit: (pick) => port.commitItem(pick.id) });
    if (!selected) return { ok: false, reason: 'NO_LEGAL_CANDIDATES', detail: label };
    if (!changed) return failNoEffect(decision, label);
  }
  if (remainingPicks(plugin) > 0) return { ok: false, reason: 'FAIL_DEAD_END', detail: `${label}: picks remain after exhausting attempts` };
  return { ok: true };
}

async function languageAdapter(ctx) {
  const { port } = ctx;
  // Capture this step's plugin: in Fast Mode a completed step can auto-advance, and the loop must not keep picking
  // against the next step's plugin.
  const plugin = port.currentPlugin();
  let n = 0;
  while (remainingPicks(plugin) > 0 && n < MAX_PICKS_PER_STEP) {
    n += 1;
    const data = await port.stepData();
    const selectedIds = new Set((data?.selectedBonusLanguages ?? []).map((l) => String(l?.id ?? l?.language?.id ?? l)));
    const list = (data?.availableLanguages ?? [])
      .filter((l) => l?.id && l.canSelect !== false && !selectedIds.has(String(l.id)))
      .map((l) => ({ id: String(l.id), name: l.name }));
    const { decision, changed, selected } = await pickAndCommit(ctx, { slot: `language#${n}`, dimension: 'language', candidates: list, commit: (pick) => port.action('select-language', { languageId: pick.id }) });
    if (!selected) return { ok: false, reason: 'FAIL_DEAD_END', detail: 'languages: picks remain with no selectable language' };
    if (!changed) return failNoEffect(decision, 'languages');
  }
  return { ok: true };
}

/** Generic contingent pick step (force powers, secrets, techniques, regimens, maneuvers): commit-item until done. */
async function genericPickAdapter(ctx) {
  const { port } = ctx;
  // Capture this step's plugin: in Fast Mode a completed step can auto-advance, and the loop must not keep picking
  // against the next step's plugin.
  const plugin = port.currentPlugin();
  const label = port.currentStepId();
  let n = 0;
  while (remainingPicks(plugin) > 0 && n < MAX_PICKS_PER_STEP) {
    n += 1;
    const data = await port.stepData();
    const lists = Object.values(data ?? {}).filter((v) => Array.isArray(v) && v.length && v[0] && typeof v[0] === 'object' && (v[0].id || v[0]._id) && v[0].name);
    const list = (lists.sort((a, b) => b.length - a.length)[0] ?? [])
      .filter((x) => x.isAvailable !== false && x.disabled !== true && x.isSelected !== true && x.selected !== true)
      .map((x) => ({ id: String(x.id || x._id), name: x.name }));
    const { decision, changed, selected } = await pickAndCommit(ctx, { slot: `${label}#${n}`, dimension: label, candidates: list, commit: (pick) => port.commitItem(pick.id) });
    if (!selected) return { ok: false, reason: 'NO_LEGAL_CANDIDATES', detail: `${label}: picks remain with no available option` };
    if (!changed) return failNoEffect(decision, label);
  }
  return { ok: true };
}

async function summaryAdapter(ctx) {
  const { port, scenario, trace } = ctx;
  // Name: the summary name input's change handler (summary-step.js afterRender) commits the name. A fixed test name
  // also prevents audit defect D-1 (unnamed actor keeps "New Character") from masking routing in Mode B.
  await port.domControl('summary-name', { value: `Playtest ${scenario.scenarioId}` });
  const data = await port.stepData();
  const credits = data?.creditsState ?? data?.summary?.creditsState ?? port.currentPlugin()?._creditsState ?? null;
  if (credits?.needsResolution !== false && !credits?.resolved) {
    await port.action('roll-credits', {});
    await settle();
  }
  const resolved = port.currentPlugin()?._creditsState ?? null;
  trace.note('starting-credits', { diceFormula: resolved?.diceFormula ?? null, multiplier: resolved?.multiplier ?? null, rollTotal: resolved?.rollTotal ?? null, amount: resolved?.amount ?? null, method: resolved?.method ?? null, backgroundCredits: resolved?.backgroundCredits ?? 0, wealthBonus: resolved?.wealthBonus ?? 0 });
  return { ok: true };
}

async function surveyAdapter(ctx) {
  ctx.trace.note('survey', { stepId: ctx.port.currentStepId(), policy: 'not answered (optional, no blocking issues)' });
  return { ok: true };
}

export const CHARGEN_ADAPTERS = Object.freeze({
  species: speciesAdapter,
  attribute: attributeAdapter,
  class: classAdapter,
  'l1-survey': surveyAdapter,
  background: backgroundAdapter,
  skills: skillsAdapter,
  'general-feat': featAdapter,
  'class-feat': featAdapter,
  'class-talent': talentAdapter,
  'heroic-talent': talentAdapter,
  languages: languageAdapter,
  'force-powers': genericPickAdapter,
  'force-secrets': genericPickAdapter,
  'force-techniques': genericPickAdapter,
  'force-regimens': genericPickAdapter,
  'starship-maneuvers': genericPickAdapter,
  summary: summaryAdapter
});

export function adapterFor(stepId) {
  if (CHARGEN_ADAPTERS[stepId]) return CHARGEN_ADAPTERS[stepId];
  if (/feat/.test(stepId)) return featAdapter;
  if (/talent/.test(stepId)) return talentAdapter;
  return null;
}
