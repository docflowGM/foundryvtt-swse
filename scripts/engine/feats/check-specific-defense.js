/**
 * Check-specific defense bonuses (ECG-025 part B).
 *
 * A feat declares `abilityMeta.conditionalDefenseBonuses[]` entries `{ type: 'CONDITIONAL_DEFENSE_BONUS', targets: ['defense.<name>'],
 * value, bonusType, requiresContextFlags: [...] }`. This module is the one reader for bonuses keyed by the kind of INCOMING CHECK
 * (Unwavering Resolve, Clone Wars CG p.32: +5 insight to Will Defense against Deception and Persuasion checks). A comparison site calls
 * it with the defense and the check; the amount returned is added to that defense for that comparison only. The static sheet defense is
 * never changed.
 *
 * Context flags are evaluated, never assumed (fail closed). The source of every condition is explicit (hybrid tabletop policy):
 *   - 'verified'        the calling engine knows the check (e.g. Temptation rolls Persuasion itself);
 *   - 'player-declared' / 'gm-confirmed'  the table declares the check kind for a comparison made at the table (`declaredCheck`).
 * Stacking goes through ModifierUtils.resolveStacking (Core p.241): the same type keeps only the highest, different types stack, and a
 * feat held twice is one feat. Unstoppable Force and other conditionalDefenseBonuses with flags not listed here are NOT read here; they
 * keep their own consumer (force-power-maintenance), so nothing is applied twice.
 */
import { ModifierUtils } from '/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierUtils.js';
import { distinctFeatInstances } from '/systems/foundryvtt-swse/scripts/utils/canonical-ability-identity.js';

export const CHECK_DEFENSE_SOURCES = Object.freeze(['verified', 'player-declared', 'gm-confirmed']);

/** Context flag -> predicate over the normalized incoming check. Only flags listed here are evaluated by this reader. */
const FLAG_PREDICATES = Object.freeze({
  againstDeceptionOrPersuasionCheck: (check) => check.skill === 'deception' || check.skill === 'persuasion'
});

const token = (v) => String(v ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '');

function featItems(actor) {
  let items = [];
  try { items = Array.from(actor?.items ?? []); } catch (_e) { items = []; }
  return distinctFeatInstances(items.filter((i) => i?.type === 'feat' && i?.system?.disabled !== true));
}

/**
 * @param {Actor} target the defender
 * @param {object} p
 * @param {'fortitude'|'reflex'|'will'} p.defense the defense being compared against
 * @param {string} [p.skill] key of the incoming skill check (e.g. 'persuasion')
 * @param {'verified'|'player-declared'|'gm-confirmed'} [p.source='verified'] who established the check kind
 * @returns {{ total: number, applied: object[], source: string }}
 */
export function checkSpecificDefenseBonus(target, { defense, skill, source = 'verified' } = {}) {
  const def = token(defense);
  const check = { skill: token(skill) };
  const empty = { total: 0, applied: [], source };
  if (!def || !check.skill || !CHECK_DEFENSE_SOURCES.includes(source)) return empty;

  const mods = [];
  for (const item of featItems(target)) {
    const rules = item?.system?.abilityMeta?.conditionalDefenseBonuses;
    if (!Array.isArray(rules)) continue;
    rules.forEach((rule, index) => {
      if (rule?.type !== 'CONDITIONAL_DEFENSE_BONUS') return;
      if (!(rule.targets ?? []).some((t) => token(t) === `defense${def}`)) return;
      const flags = Array.isArray(rule.requiresContextFlags) ? rule.requiresContextFlags : [];
      if (flags.length === 0) return; // an unconditional rule is not a check-specific bonus
      if (!flags.every((f) => FLAG_PREDICATES[f]?.(check) === true)) return; // unknown flag => fail closed
      const value = Number(rule.value);
      if (!Number.isFinite(value) || value === 0) return;
      mods.push({
        id: `${item.id ?? item.name}:conditionalDefense:${index}`,
        sourceId: String(item.system?.canonicalId ?? item.id ?? item.name),
        ruleId: `conditionalDefenseBonuses:${index}`,
        target: `defense.${def}`,
        type: String(rule.bonusType ?? 'untyped'),
        value,
        enabled: true,
        sourceName: item.name,
        label: item.name
      });
    });
  }
  const resolved = ModifierUtils.resolveStacking(mods);
  return {
    total: resolved.reduce((s, m) => s + Number(m.value), 0),
    applied: resolved.map((m) => ({ label: m.label, amount: Number(m.value), bonusType: m.type, defense: def, source })),
    source
  };
}
