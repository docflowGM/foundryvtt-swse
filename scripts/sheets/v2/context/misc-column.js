/**
 * Unified Misc column (owner display contract, 2026-12-21): every applicable bonus or penalty WITHOUT a dedicated column is shown in Misc,
 * for skills and defenses alike. This is a presentation aggregation over the authoritative calculation (skill ledger / DefenseCalculator),
 * never a calculation of its own: values come from the engine's effective contributions (stacking and suppression already resolved),
 * automatic bonuses are never written into the editable manual miscMod field, and a row whose columns do not add up to the authoritative
 * total is flagged (`reconciled: false`), never balanced with a filler entry.
 */

/** Skill columns with their own display (everything else is Misc). Ledger origins as written by DerivedCalculator. */
const SKILL_DEDICATED_ORIGINS = Object.freeze(['ability', 'level', 'training', 'focus']);
/** Derived skill breakdown keys with their own display. */
const SKILL_DEDICATED_KEYS = new Set(['ability', 'halfLevel', 'trained', 'focus']);

const signed = (n) => `${n > 0 ? '+' : ''}${n}`;

function finalize(entries, dedicatedSum, total) {
  const value = entries.reduce((n, e) => n + (e.applied === false ? 0 : Number(e.value) || 0), 0);
  const reconciled = Number.isFinite(Number(total)) ? dedicatedSum + value === Number(total) : true;
  const lines = entries.map((e) => `${e.label}: ${e.applied === false ? `${signed(Number(e.rawValue ?? e.value) || 0)} (suppressed${e.suppressedBy ? ` by ${e.suppressedBy}` : ''})` : signed(Number(e.value) || 0)}${e.type ? ` ${e.type}` : ''}${e.note ? ` — ${e.note}` : ''}`);
  const valueClass = value > 0 ? 'mod--positive' : value < 0 ? 'mod--negative' : 'mod--zero';
  return { value, valueClass, entries, reconciled, tooltip: lines.length ? lines.join('\n') : 'No miscellaneous modifiers' };
}

/**
 * Skill Misc from a derived skill (system.derived.skills.<key>): its ledger receipts (`contributions`) when present -- applied and
 * suppressed, with types -- else the derived breakdown parts. Dedicated columns: ability, 1/2 level, trained, focus.
 */
export function buildSkillMiscColumn(skill = {}) {
  const contributions = Array.isArray(skill?.contributions) ? skill.contributions : [];
  const dedicatedFrom = (origins) => contributions.filter((c) => origins.includes(c.origin)).reduce((n, c) => n + (Number(c.effectiveValue) || 0), 0);
  let entries; let dedicatedSum;
  if (contributions.length) {
    entries = contributions.filter((c) => !SKILL_DEDICATED_ORIGINS.includes(c.origin) && (Number(c.value) || 0) !== 0).map((c) => ({
      label: c.origin === 'misc' ? 'Manual adjustment' : (c.sourceName || c.sourceId || 'Modifier'),
      value: c.applied === false ? 0 : Number(c.effectiveValue ?? c.value) || 0,
      rawValue: Number(c.value) || 0,
      type: c.type && c.type !== 'untyped' ? c.type : '',
      applied: c.applied !== false,
      suppressedBy: c.suppressedBy || null,
      note: c.origin === 'occupation' ? 'untrained only' : (c.note || ''),
      origin: c.origin,
    }));
    dedicatedSum = dedicatedFrom(SKILL_DEDICATED_ORIGINS);
  } else {
    const parts = Array.isArray(skill?.breakdown) ? skill.breakdown : [];
    entries = parts.filter((p) => !SKILL_DEDICATED_KEYS.has(p.key) && (Number(p.value) || 0) !== 0)
      .map((p) => ({ label: p.key === 'misc' ? 'Manual adjustment' : p.label, value: Number(p.value) || 0, type: '', applied: true, origin: p.key }));
    dedicatedSum = parts.filter((p) => SKILL_DEDICATED_KEYS.has(p.key)).reduce((n, p) => n + (Number(p.value) || 0), 0);
  }
  return { ...finalize(entries, dedicatedSum, skill?.total), dedicatedSum, manual: Number(skill?.miscMod) || 0 };
}

/**
 * Defense Misc from the DefenseCalculator components carried on a defense view model. Dedicated columns: base 10, heroic level (and, for
 * Fortitude/Will, the armor equipment bonus shown with it, or the panel's Armor column), ability, class.
 */
export function buildDefenseMiscColumn(def = {}, { armorDedicated = true } = {}) {
  const isReflex = String(def?.systemKey || '').toLowerCase() === 'reflex';
  const num = (v) => Number(v ?? 0) || 0;
  const entries = [
    num(def.speciesBonus) && { label: def.speciesSource || 'Species', value: num(def.speciesBonus), type: 'species', applied: true, origin: 'species' },
    num(def.rulesBonus) && { label: 'Feats, talents and effects', value: num(def.rulesBonus), type: '', applied: true, origin: 'rules' },
    num(def.sizeModifier) && { label: 'Size', value: num(def.sizeModifier), type: 'size', applied: true, origin: 'size' },
    num(def.conditionPenalty) && { label: 'Condition track', value: num(def.conditionPenalty), type: 'penalty', applied: true, origin: 'condition' },
    num(def.implantWillPenalty) && { label: 'Implant', value: num(def.implantWillPenalty), type: 'penalty', applied: true, origin: 'implant' },
    num(def.miscMod) && { label: 'Manual adjustment', value: num(def.miscMod), type: '', applied: true, origin: 'manual' },
    !armorDedicated && !isReflex && num(def.armorBonus) && { label: 'Armor', value: num(def.armorBonus), type: 'equipment', applied: true, origin: 'armor' },
  ].filter(Boolean);
  const dedicatedSum = 10 + num(def.levelContribution) + (isReflex || !armorDedicated ? 0 : num(def.armorBonus)) + num(def.abilityMod) + num(def.classDef);
  return { ...finalize(entries, dedicatedSum, def.total), dedicatedSum, manual: num(def.miscMod) };
}

const _reported = new Set();
/** Development diagnostic: a row whose displayed columns do not reconcile to its authoritative total is logged once (never balanced). */
export function reportUnreconciledMisc(kind, key, column, total) {
  if (column?.reconciled !== false) return;
  const id = `${kind}:${key}:${total}:${column.value}`;
  if (_reported.has(id)) return;
  _reported.add(id);
  try { console.warn(`[SWSE Misc] ${kind} "${key}": displayed columns (${column.dedicatedSum} + Misc ${column.value}) do not reconcile to the authoritative total ${total}`); } catch (_e) { /* no console */ }
}

/**
 * Ability-score Misc (Base + Misc = effective score): the DerivedCalculator components that are not Base -- the permanent species
 * adjustment (`racial`), enhancement and temporary adjustments -- each named with the active effects that write it, so permanent species
 * adjustments stay distinct from temporary effects. Attack/damage/check bonuses (e.g. Rage) are never ability-score changes and are not here.
 * `effects`: [{ name, disabled, isSuppressed, changes: [{ key, value }] }] (the actor's effects; only active ones are named).
 */
export function buildAttributeMiscColumn(ability = {}, { speciesLabel = 'Species', effects = [] } = {}) {
  const key = ability.key;
  const num = (v) => Number(v ?? 0) || 0;
  const writers = (field) => (Array.isArray(effects) ? effects : [])
    .filter((e) => e && e.disabled !== true && e.isSuppressed !== true && e.active !== false)
    .filter((e) => (Array.isArray(e.changes) ? e.changes : []).some((c) => c?.key === `system.attributes.${key}.${field}`))
    .map((e) => e.name || 'Effect');
  const fieldEntry = (field, label, type, permanent) => {
    const value = num(ability[field]);
    if (!value) return null;
    const names = writers(field);
    return { label, value, type, applied: true, origin: field, note: [permanent ? 'permanent' : 'while active', names.length ? `from ${names.join(', ')}` : ''].filter(Boolean).join(' · ') };
  };
  const entries = [
    fieldEntry('racial', `${speciesLabel} adjustment`, 'species', true),
    fieldEntry('enhancement', 'Enhancement', 'enhancement', false),
    fieldEntry('temp', 'Temporary adjustment', 'temporary', false),
  ].filter(Boolean);
  return { ...finalize(entries, num(ability.base), ability.total), dedicatedSum: num(ability.base) };
}

/** Attack/damage components with their own display (combat-roll-math component labels); everything else is Misc. */
const ATTACK_DEDICATED = /^(BAB|Ability \([A-Z]{3}\)|Published Statblock Total|NPC Flat)$/;
const DAMAGE_DEDICATED = /^(Weapon dice|½ Level|Ability)$/;

/**
 * Misc for a labelled component list from a production composition (loadout preview attackBreakdown / damageBreakdown: [{label, value}]).
 * `kind` 'attack' or 'damage'. Numeric components only; the dice term is a dedicated display. `total` (attack only) is reconciled.
 */
export function buildComponentMiscColumn(parts = [], { kind = 'attack', total = null } = {}) {
  const dedicated = kind === 'damage' ? DAMAGE_DEDICATED : ATTACK_DEDICATED;
  const numeric = (Array.isArray(parts) ? parts : []).filter((p) => Number.isFinite(Number(p?.value)));
  const entries = numeric.filter((p) => !dedicated.test(String(p.label))).map((p) => ({ label: p.label, value: Number(p.value), type: '', applied: true, origin: 'composition' }));
  const dedicatedParts = numeric.filter((p) => dedicated.test(String(p.label)));
  const dedicatedSum = dedicatedParts.reduce((n, p) => n + Number(p.value), 0);
  const col = finalize(entries, dedicatedSum, total);
  const describe = (p) => `${p.label} ${signed(Number(p.value))}`;
  return { ...col, dedicatedSum, summary: [...dedicatedParts.map(describe), `Misc ${signed(col.value)}${entries.length ? ` (${entries.map(describe).join(', ')})` : ''}`].join(' · ') };
}

const ledgerEntries = (detail) => [
  ...(Array.isArray(detail?.applied) ? detail.applied : []).map((m) => ({ label: m.sourceName || m.description || m.source || 'Modifier', value: Number(m.value) || 0, type: m.type && m.type !== 'untyped' ? m.type : '', applied: true, origin: 'modifier' })),
  ...(Array.isArray(detail?.suppressed) ? detail.suppressed : []).map((m) => ({ label: m.sourceName || m.description || m.source || 'Modifier', value: 0, rawValue: Number(m.value) || 0, type: m.type && m.type !== 'untyped' ? m.type : '', applied: false, origin: 'modifier' })),
].filter((e) => e.value !== 0 || e.applied === false);

/**
 * Damage Threshold Misc. Dedicated: the defense basis (Fortitude, or Will where a feat substitutes it). Misc: size, typed modifiers (the
 * per-source ModifierEngine ledger for defense.damageThreshold), feat flat bonuses, the optional house-rule level. `parts` is
 * system.derived.damageThresholdParts; `detail` is system.derived.modifiers.breakdown['defense.damageThreshold'].
 */
export function buildDamageThresholdMiscColumn(parts = null, detail = null, total = null) {
  if (!parts) return null;
  const num = (v) => Number(v ?? 0) || 0;
  const typed = ledgerEntries(detail);
  const typedSum = typed.reduce((n, e) => n + (e.applied === false ? 0 : e.value), 0);
  const entries = [
    num(parts.size) && { label: 'Size', value: num(parts.size), type: 'size', applied: true, origin: 'size' },
    ...typed,
    // modifiers not itemised by the ledger (e.g. contextual sources folded into the static map) stay visible, labelled honestly
    num(parts.modifiers) - typedSum ? { label: 'Other modifiers', value: num(parts.modifiers) - typedSum, type: '', applied: true, origin: 'modifier' } : null,
    num(parts.featFlat) && { label: 'Feats and talents', value: num(parts.featFlat), type: '', applied: true, origin: 'feat' },
    num(parts.houseRuleLevel) && { label: 'House rule: heroic level', value: num(parts.houseRuleLevel), type: '', applied: true, origin: 'houserule' },
  ].filter(Boolean);
  const col = finalize(entries, num(parts.basis), total ?? parts.total);
  return { ...col, dedicatedSum: num(parts.basis), summary: `${parts.basisLabel || 'Fortitude'} ${num(parts.basis)} · Misc ${signed(col.value)}${entries.length ? ` (${entries.filter((e) => e.applied !== false).map((e) => `${e.label} ${signed(e.value)}`).join(', ')})` : ''}` };
}

/**
 * Speed Misc. Dedicated: base movement. Misc: DERIVED_OVERRIDE contributions (system.derived.speedContributions), the only terms the
 * derived speed total includes. Reconciled against that total; an unexplained difference is flagged, not filled.
 */
export function buildSpeedMiscColumn({ base = null, total = null, contributions = [], detail = null } = {}) {
  if (!Number.isFinite(Number(base)) || !Number.isFinite(Number(total))) return null;
  const entries = (Array.isArray(contributions) ? contributions : []).filter((c) => Number(c?.value)).map((c) => ({ label: c.label || 'Ability', value: Number(c.value), type: '', applied: true, origin: 'override' }));
  // Typed speed.base modifiers (armor / encumbrance speed penalties) are generated by ModifierEngine but are not applied to the derived
  // speed total today (engine gap recorded in docs/audits/shakedown-backlog-2026-12-22.md). They are shown as a note, never as Misc.
  const notApplied = ledgerEntries(detail).filter((e) => e.applied !== false);
  const col = finalize(entries, Number(base), Number(total));
  const note = notApplied.length ? ` · Not applied to speed (engine gap): ${notApplied.map((e) => `${e.label} ${signed(e.value)}`).join(', ')}` : '';
  return { ...col, dedicatedSum: Number(base), notApplied, summary: `Base ${Number(base)} · Misc ${signed(col.value)}${entries.length ? ` (${entries.map((e) => `${e.label} ${signed(e.value)}`).join(', ')})` : ''}${col.reconciled ? '' : ' · does not reconcile'}${note}` };
}
