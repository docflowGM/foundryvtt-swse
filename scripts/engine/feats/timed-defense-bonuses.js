/**
 * Timed defense bonuses (ECG-025 part A).
 *
 * One applier for feats whose printed benefit is "+N <type> to <defense> until the start of your next turn" once a declared circumstance occurs
 * (Wary Defender, Resolute Stance's +5, Moving Target). The feat's canonical `abilityMeta.conditionalDefenseBonuses` entry names the circumstance
 * (`requiresContextFlags`) and the printed duration (`duration: 'untilStartOfNextTurn'`). This module turns a DECLARED circumstance into the existing
 * lifecycle-stamped EffectIntent (typed defense modifier) through ActorEngine; ModifierEngine/DerivedCalculator/DefenseCalculator then apply typed
 * stacking, and EffectIntentEngine expires it at the owner's next turn start. No defense arithmetic lives here.
 *
 * Only entries that print a duration are applied. An entry without a printed duration (Resolute Stance's +2) is left alone: its duration is an
 * open rules question (DEFERRED_RULES_REVIEW, docs/audits/swse-rules-decisions-pending.md ECG-025A-001).
 *
 * Condition source is explicit: 'verified' (derived from a Foundry fact, e.g. the Fight Defensively stance effect), 'player-declared' or
 * 'gm-confirmed'. No canvas, token or combat tracker is required. Out of combat there is no turn boundary, so the effect stays until the GM or
 * player removes it.
 */
import { ActorEngine } from '/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js';
import { EffectIntentEngine } from '/systems/foundryvtt-swse/scripts/engine/effects/effect-intent-engine.js';

const NS = 'foundryvtt-swse';
const PRINTED_DURATION = 'untilStartOfNextTurn';
const BONUS_TYPES = new Set(['competence', 'morale', 'dodge', 'insight', 'circumstance', 'enhancement', 'equipment', 'untyped']);
const DEFENSES = new Set(['reflex', 'fortitude', 'will']);

export const TIMED_DEFENSE_SOURCES = Object.freeze(['verified', 'player-declared', 'gm-confirmed']);

const arr = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);

/** Entries a declared circumstance would apply, one per (feat, entry, defense). Pure. */
export function collectTimedDefenseBonuses(actor, contextFlag) {
  const out = [];
  for (const item of Array.from(actor?.items ?? [])) {
    if (item?.type !== 'feat' || item?.system?.disabled === true) continue;
    arr(item.system?.abilityMeta?.conditionalDefenseBonuses).forEach((entry, index) => {
      if (entry?.type !== 'CONDITIONAL_DEFENSE_BONUS' || entry.duration !== PRINTED_DURATION) return;
      if (!arr(entry.requiresContextFlags).includes(contextFlag)) return;
      const value = Number(entry.value);
      const bonusType = String(entry.bonusType ?? '').toLowerCase();
      if (!Number.isFinite(value) || value <= 0 || !BONUS_TYPES.has(bonusType)) return;
      for (const target of arr(entry.targets)) {
        const defense = String(target).replace(/^defense\./, '');
        if (!DEFENSES.has(defense)) continue;
        out.push({ item, index, defense, value, bonusType, key: `timedDefense:${item.id ?? item.name}:${index}:${defense}` });
      }
    });
  }
  return out;
}

export function buildTimedDefenseEffect(row, { contextFlag, source }) {
  return EffectIntentEngine.stampLifecycle({
    name: `${row.item.name} (${row.defense} +${row.value})`,
    icon: 'icons/svg/shield.svg',
    changes: [],
    disabled: false,
    flags: {
      [NS]: {
        effectIntent: {
          category: 'defense', target: row.defense, operation: 'increase', amount: row.value, bonusType: row.bonusType,
          application: 'always', scope: 'self', transfer: true, duration: 'until-start-next-turn'
        },
        timedDefense: { key: row.key, featName: row.item.name, featItemId: row.item.id ?? null, entryIndex: row.index, contextFlag, source }
      }
    }
  }, { actor: row.actor ?? null });
}

const isLive = (effect, key) => effect?.disabled !== true && effect?.flags?.[NS]?.timedDefense?.key === key;

/**
 * Apply every timed bonus the declared circumstance triggers. Idempotent per (feat, entry, defense): a bonus already active is not applied again,
 * so a verified and a declared context for the same circumstance cannot double up.
 */
export async function applyTimedDefenseBonuses(actor, contextFlag, { source = 'player-declared', combat = null } = {}) {
  const applied = [], skipped = [];
  if (!actor || !TIMED_DEFENSE_SOURCES.includes(source)) return { applied, skipped, reason: !actor ? 'no-actor' : 'bad-source' };
  const fresh = [];
  for (const row of collectTimedDefenseBonuses(actor, contextFlag)) {
    if (Array.from(actor.effects ?? []).some((e) => isLive(e, row.key))) { skipped.push({ key: row.key, reason: 'already-active' }); continue; }
    fresh.push(row);
  }
  if (!fresh.length) return { applied, skipped };
  const data = fresh.map((row) => {
    const effect = buildTimedDefenseEffect({ ...row, actor }, { contextFlag, source });
    if (combat) effect.flags[NS].lifecycle = { ...(effect.flags[NS].lifecycle ?? {}), combatId: combat.id };
    return effect;
  });
  await ActorEngine.createActiveEffects(actor, data, { source: 'timed-defense-bonus' });
  for (const row of fresh) applied.push({ key: row.key, feat: row.item.name, defense: row.defense, value: row.value, bonusType: row.bonusType, source });
  return { applied, skipped };
}

/** createActiveEffect handler: the canonical Fight Defensively stance effect is the verified fact for "when you Fight Defensively". */
export async function handleStanceEffectCreated(effect, _options, userId) {
  try {
    if (userId !== globalThis.game?.user?.id) return;
    if (effect?.flags?.[NS]?.combatAction !== 'fighting-defensively') return;
    const actor = effect.parent;
    if (actor?.documentName !== 'Actor') return;
    await applyTimedDefenseBonuses(actor, 'fightingDefensively', { source: 'verified' });
  } catch (err) {
    console.warn('[TimedDefenseBonuses] stance trigger failed', err);
  }
}

export function registerTimedDefenseBonusHooks(HooksRegistry) {
  HooksRegistry.register('createActiveEffect', handleStanceEffectCreated, {
    id: 'timed-defense-bonus-stance', priority: 5, description: 'Apply Wary Defender style timed defense bonuses when Fight Defensively is taken',
    category: 'combat', enabled: true
  });
}
