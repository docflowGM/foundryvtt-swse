/**
 * Timed defense bonuses (ECG-025 part A).
 *
 * One applier for feats whose printed benefit is "+N <type> to <defense> until the start of your next turn" once a declared circumstance occurs
 * (Wary Defender, Resolute Stance's +5, Moving Target). The feat's canonical `abilityMeta.conditionalDefenseBonuses` entry names the circumstance
 * (`requiresContextFlags`) and the printed duration (`duration: 'untilStartOfNextTurn'`). This module turns a DECLARED circumstance into the existing
 * lifecycle-stamped EffectIntent (typed defense modifier) through ActorEngine; ModifierEngine/DerivedCalculator/DefenseCalculator then apply typed
 * stacking, and EffectIntentEngine expires it at the owner's next turn start. No defense arithmetic lives here.
 *
 * Only entries that carry a printed duration are applied (untilStartOfNextTurn, or untilEndOfNextTurn timed by the owner's own turn slot). An entry
 * may print `valueFromAbility` (the actor's modifier for that ability, applied only when positive: Brilliant Defense, Indomitable Personality) and
 * `oncePer: 'encounter'` (counted by EncounterUseTracker, spent only after the effect exists). Resolute Stance's +2 has no printed duration; the owner ruling ECG-025A-001 (2026-12-11) gives it the
 * lifecycle of the Fight Defensively action (until the start of the actor's next turn), recorded on the canonical entry. The +5 (no attacks) shares
 * the morale type, so only the higher bonus applies, and it is retracted if the actor attacks afterwards (retractTimedDefenseBonuses).
 *
 * Condition source is explicit: 'verified' (derived from a Foundry fact, e.g. the Fight Defensively stance effect), 'player-declared' or
 * 'gm-confirmed'. No canvas, token or combat tracker is required. Out of combat there is no turn boundary, so the effect stays until the GM or
 * player removes it.
 */
import { ActorEngine } from '/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js';
import { EffectIntentEngine } from '/systems/foundryvtt-swse/scripts/engine/effects/effect-intent-engine.js';
import { EncounterUseTracker } from '/systems/foundryvtt-swse/scripts/engine/feats/encounter-use-tracker.js';

const NS = 'foundryvtt-swse';
// Printed durations the applier understands -> the EffectIntent duration whose lifecycle EffectIntentEngine already expires.
const PRINTED_DURATIONS = Object.freeze({ untilStartOfNextTurn: 'until-start-next-turn', untilEndOfNextTurn: 'until-end-next-turn' });
const ABILITY_KEYS = new Set(['str', 'dex', 'con', 'int', 'wis', 'cha']);
const BONUS_TYPES = new Set(['competence', 'morale', 'dodge', 'insight', 'circumstance', 'enhancement', 'equipment', 'untyped']);
const DEFENSES = new Set(['reflex', 'fortitude', 'will']);

export const TIMED_DEFENSE_SOURCES = Object.freeze(['verified', 'player-declared', 'gm-confirmed']);

const arr = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);

/** Ability modifier from the canonical derived value, else from the stored score (same fallbacks DefenseCalculator uses). Null when unreadable. */
export function readAbilityModifier(actor, abilityKey) {
  const key = String(abilityKey ?? '').toLowerCase().slice(0, 3);
  if (!ABILITY_KEYS.has(key)) return null;
  const derived = Number(actor?.system?.derived?.attributes?.[key]?.mod);
  if (Number.isFinite(derived)) return derived;
  for (const raw of [actor?.system?.attributes?.[key], actor?.system?.abilities?.[key]]) {
    if (!raw || typeof raw !== 'object') continue;
    const total = Number(raw.total ?? raw.value ?? raw.score);
    const score = Number.isFinite(total) ? total : (Number(raw.base ?? 10) + Number(raw.racial ?? 0) + Number(raw.enhancement ?? 0) + Number(raw.temp ?? 0));
    if (Number.isFinite(score)) return Math.floor((score - 10) / 2);
  }
  return null;
}

/** Entries a declared circumstance would apply, one per (feat, entry, defense). Pure. */
export function collectTimedDefenseBonuses(actor, contextFlag) {
  const out = [];
  for (const item of Array.from(actor?.items ?? [])) {
    if (item?.type !== 'feat' || item?.system?.disabled === true) continue;
    arr(item.system?.abilityMeta?.conditionalDefenseBonuses).forEach((entry, index) => {
      if (entry?.type !== 'CONDITIONAL_DEFENSE_BONUS' || !PRINTED_DURATIONS[entry.duration]) return;
      if (!arr(entry.requiresContextFlags).includes(contextFlag)) return;
      // A printed "add your <ability> modifier" bonus (Brilliant Defense, Indomitable Personality) is read from the actor when it is declared;
      // a non-positive modifier adds nothing and is not applied.
      const value = entry.valueFromAbility ? Number(readAbilityModifier(item.actor ?? actor, entry.valueFromAbility)) : Number(entry.value);
      const bonusType = String(entry.bonusType ?? '').toLowerCase();
      if (!Number.isFinite(value) || value <= 0 || !BONUS_TYPES.has(bonusType)) return;
      for (const target of arr(entry.targets)) {
        const defense = String(target).replace(/^defense\./, '');
        if (!DEFENSES.has(defense)) continue;
        out.push({
          item, index, defense, value, bonusType, duration: entry.duration, oncePer: entry.oncePer ?? null,
          key: `timedDefense:${item.id ?? item.name}:${index}:${defense}`, usageKey: `timedDefense:${item.id ?? item.name}:${index}`
        });
      }
    });
  }
  return out;
}

export function buildTimedDefenseEffect(row, { contextFlag, source }) {
  const duration = PRINTED_DURATIONS[row.duration] ?? PRINTED_DURATIONS.untilStartOfNextTurn;
  // "until the end of your next turn" is timed by the owner's own turn slot (phase end); the plain until-end-next-turn lifecycle would expire it
  // when that turn begins.
  const lifecycleOptions = { actor: row.actor ?? null, ...(duration === 'until-end-next-turn' && row.actor?.id ? { turnOwnerActorId: row.actor.id, phase: 'end' } : {}) };
  return EffectIntentEngine.stampLifecycle({
    name: `${row.item.name} (${row.defense} +${row.value})`,
    icon: 'icons/svg/shield.svg',
    changes: [],
    disabled: false,
    flags: {
      [NS]: {
        effectIntent: {
          category: 'defense', target: row.defense, operation: 'increase', amount: row.value, bonusType: row.bonusType,
          application: 'always', scope: 'self', transfer: true, duration
        },
        timedDefense: { key: row.key, featName: row.item.name, featItemId: row.item.id ?? null, entryIndex: row.index, contextFlag, source }
      }
    }
  }, lifecycleOptions);
}

const isLive = (effect, key) => effect?.disabled !== true && effect?.flags?.[NS]?.timedDefense?.key === key;

/**
 * Apply every timed bonus the declared circumstance triggers. Idempotent per (feat, entry, defense): a bonus already active is not applied again,
 * so a verified and a declared context for the same circumstance cannot double up.
 */
export async function applyTimedDefenseBonuses(actor, contextFlag, { source = 'player-declared', combat = null } = {}) {
  const applied = [], skipped = [];
  if (!actor || !TIMED_DEFENSE_SOURCES.includes(source)) return { applied, skipped, reason: !actor ? 'no-actor' : 'bad-source' };
  // `gm-confirmed` is authenticated by the acting user's real GM status in the game context, never by a caller-supplied option (a passed isGM is ignored)
  if (source === 'gm-confirmed' && globalThis.game?.user?.isGM !== true) return { applied, skipped, reason: 'gm-authority-required' };
  const fresh = [];
  for (const row of collectTimedDefenseBonuses(actor, contextFlag)) {
    if (Array.from(actor.effects ?? []).some((e) => isLive(e, row.key))) { skipped.push({ key: row.key, reason: 'already-active' }); continue; }
    // "Once per encounter" is printed on the reaction feats; the existing EncounterUseTracker is the single counter for it.
    if (row.oncePer === 'encounter' && !EncounterUseTracker.canUse(actor, row.usageKey, { oncePer: 'encounter' })) { skipped.push({ key: row.key, reason: 'encounter-use-spent' }); continue; }
    fresh.push(row);
  }
  if (!fresh.length) return { applied, skipped };
  const data = fresh.map((row) => {
    const effect = buildTimedDefenseEffect({ ...row, actor }, { contextFlag, source });
    if (combat) effect.flags[NS].lifecycle = { ...(effect.flags[NS].lifecycle ?? {}), combatId: combat.id };
    return effect;
  });
  await ActorEngine.createActiveEffects(actor, data, { source: 'timed-defense-bonus' });
  // spend the encounter use only once the effect exists, once per (feat, entry)
  for (const usageKey of new Set(fresh.filter((r) => r.oncePer === 'encounter').map((r) => r.usageKey))) {
    await EncounterUseTracker.markUsed(actor, usageKey, { oncePer: 'encounter' });
  }
  for (const row of fresh) applied.push({ key: row.key, feat: row.item.name, defense: row.defense, value: row.value, bonusType: row.bonusType, source });
  return { applied, skipped };
}

/** Remove the live timed bonuses a circumstance created (e.g. Resolute Stance's +5 once the actor makes an attack). */
export async function retractTimedDefenseBonuses(actor, contextFlag) {
  const ids = Array.from(actor?.effects ?? [])
    .filter((e) => e?.disabled !== true && e?.flags?.[NS]?.timedDefense?.contextFlag === contextFlag)
    .map((e) => e.id).filter(Boolean);
  if (ids.length) await ActorEngine.deleteActiveEffects(actor, ids, { source: 'timed-defense-bonus-retract' });
  return { retracted: ids.length };
}

/** swse.attack-resolved handler: an attack breaks the "no attacks until your next turn" condition. */
export async function handleAttackResolved(data) {
  try {
    const attacker = data?.attacker;
    if (attacker?.documentName !== 'Actor' && !attacker?.effects) return;
    await retractTimedDefenseBonuses(attacker, 'fightingDefensivelyNoAttacks');
  } catch (err) {
    console.warn('[TimedDefenseBonuses] attack retraction failed', err);
  }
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
  HooksRegistry.register('swse.attack-resolved', handleAttackResolved, {
    id: 'timed-defense-bonus-attack-retract', priority: 5, description: 'Retract no-attacks timed defense bonuses (Resolute Stance +5) when the actor attacks',
    category: 'combat', enabled: true
  });
}
