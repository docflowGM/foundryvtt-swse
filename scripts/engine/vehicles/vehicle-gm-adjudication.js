/**
 * GM-adjudicated vehicle weapon fire at a declared target with no map or token (AMEND-33, owner rulings D9 2026-12-29 and 2026-12-30).
 *
 * The automatic attack measures the range from tokens and tests the firing arc from geometry; with no token both are refused, and that
 * refusal stays. This helper is the one explicit alternative: an authenticated GM declares the facts the table has adjudicated, and the
 * ordinary vehicle attack (canonical bonus, action economy, ammunition, crew evidence) runs with them. It is NEVER a fallback: it runs
 * only when the caller passed a declaration, and a refusal here never turns into an automatic attack.
 *
 * Rules enforced here (nothing is invented):
 *  - Authority is `game.user.isGM`, read in this module. `isGM`, `gm`, `user`, `source` inside the declaration or the roll options grant nothing.
 *  - A range band is declared against a KNOWN range profile: the weapon's published Table 10-2 row, or a profile the GM explicitly
 *    authorises as custom. An unidentified weapon with no authorised custom profile is refused; a band alone never manufactures weapon data.
 *  - The band must be one of the four Core bands; "beyond long range" is refused. The penalty is the canonical one (the caller's attack
 *    math reads the band; no number is accepted from the declaration).
 *  - The firing arc and line of sight are explicit GM confirmations; missing or blocked is refused. Nothing defaults favourably.
 *  - An authoritative target actor (a real actor with an id) supplies its own Reflex Defense; a declared Reflex applies only when there is
 *    no such actor. A declared target label is a label: it never selects an actor and never authorises damage.
 *  - Cover is recorded as unknown unless declared; unknown adds no modifier. Declared cover reaches the roll only through the existing
 *    cover input of an authoritative actor.
 *
 * Pure of the attack roll itself: it validates and returns evidence. The caller (rollAttack) consumes it.
 */
import { RangeEngine } from "/systems/foundryvtt-swse/scripts/engine/combat/range-engine.js";
import { resolveVehicleWeaponAuthority } from "/systems/foundryvtt-swse/scripts/domain/vehicles/vehicle-weapon-damage.js";
import { resolveEncounterScale } from "/systems/foundryvtt-swse/scripts/domain/vehicles/vehicle-encounter-scale.js";
import { RANGE_BANDS } from "/systems/foundryvtt-swse/scripts/domain/vehicles/vehicle-weapon-range.js";

export const GM_ADJUDICATION_REASONS = Object.freeze({
  NOT_GM: 'GM_ADJUDICATION_REQUIRES_AUTHENTICATED_GM',
  BAND_MISSING: 'GM_ADJUDICATION_RANGE_BAND_MISSING',
  BAND_INVALID: 'GM_ADJUDICATION_RANGE_BAND_INVALID_OR_BEYOND_LONG',
  PROFILE_UNKNOWN: 'GM_ADJUDICATION_RANGE_PROFILE_UNKNOWN',
  BAND_NOT_IN_PROFILE: 'GM_ADJUDICATION_BAND_NOT_IN_WEAPON_PROFILE',
  ARC_UNCONFIRMED: 'GM_ADJUDICATION_FIRING_ARC_NOT_CONFIRMED',
  LOS_NOT_CLEAR: 'GM_ADJUDICATION_LINE_OF_SIGHT_NOT_CLEAR',
  TARGET_UNIDENTIFIED: 'GM_ADJUDICATION_TARGET_UNIDENTIFIED',
  COVER_INVALID: 'GM_ADJUDICATION_COVER_INVALID',
  REFLEX_INVALID: 'GM_ADJUDICATION_REFLEX_INVALID'
});

const COVER_VALUES = new Set(['none', 'partial', 'cover', 'improved', 'total']);
const nonempty = x => typeof x === 'string' && x.trim().length > 0;
const refuse = reason => ({ ok: false, reason });

/** Normalise "point blank" / "pointBlank" / "pb" / "short" ... to a RANGE_BANDS entry, or null (including anything beyond long). */
function bandEntryOf(raw) {
  const k = String(raw ?? '').toLowerCase().replace(/[\s_-]+/g, '');
  if (!k) return null;
  return RANGE_BANDS.find(b => b.key === k || b.band.toLowerCase() === k || b.label.replace(/\s+/g, '') === k) ?? null;
}

/** An actor the table can treat as authoritative: a real actor object with an id. A label or a bare string never qualifies. */
export const isAuthoritativeTargetActor = t => !!t && typeof t === 'object' && nonempty(t.id);

/**
 * @param {{declaration:object, weapon:object, vehicle:object, target:object|null, combat?:object|null}} p
 * @returns {Promise<{ok:true, range:object, targetEvidence:object, adjudication:object}|{ok:false, reason:string}>}
 */
export async function resolveGmAdjudicatedVehicleFire({ declaration, weapon, vehicle, target = null, combat = globalThis.game?.combat ?? null } = {}) {
  const user = globalThis.game?.user ?? null;
  // Authority: the real session user only. Nothing inside the declaration is read for it.
  if (!user || user.isGM !== true) return refuse(GM_ADJUDICATION_REASONS.NOT_GM);
  const d = declaration && typeof declaration === 'object' ? declaration : {};

  if (d.band == null || d.band === '') return refuse(GM_ADJUDICATION_REASONS.BAND_MISSING);
  const bandEntry = bandEntryOf(d.band);
  if (!bandEntry) return refuse(GM_ADJUDICATION_REASONS.BAND_INVALID);
  if (d.firingArc !== 'in-arc') return refuse(GM_ADJUDICATION_REASONS.ARC_UNCONFIRMED);
  if (d.lineOfSight !== 'clear') return refuse(GM_ADJUDICATION_REASONS.LOS_NOT_CLEAR);

  const actor = isAuthoritativeTargetActor(target) ? target : null;
  const label = nonempty(d.targetLabel) ? d.targetLabel.trim() : null;
  if (!actor && !label) return refuse(GM_ADJUDICATION_REASONS.TARGET_UNIDENTIFIED);

  let cover = null;
  if (d.cover != null && d.cover !== '') {
    cover = String(d.cover).toLowerCase();
    if (!COVER_VALUES.has(cover)) return refuse(GM_ADJUDICATION_REASONS.COVER_INVALID);
  }
  let declaredReflex = null;
  if (d.reflex != null && d.reflex !== '') {
    declaredReflex = Number(d.reflex);
    if (!Number.isFinite(declaredReflex) || declaredReflex < 0) return refuse(GM_ADJUDICATION_REASONS.REFLEX_INVALID);
  }

  // Known range profile: the weapon's published row, else a profile the GM explicitly authorised as custom.
  const authority = resolveVehicleWeaponAuthority(weapon);
  const slug = authority?.ok ? (authority.rangeSlug ?? null) : null;
  let profileSource = null, profileLabel = null, slugOut = null;
  if (slug) {
    const profiles = await RangeEngine.ensureVehicleProfiles();
    const profile = profiles ? RangeEngine.getVehicleProfile(slug) : null;
    if (profile) {
      const has = ['character', 'starship'].some(s => profile[s]?.[bandEntry.key]);
      if (!has) return refuse(GM_ADJUDICATION_REASONS.BAND_NOT_IN_PROFILE);
      profileSource = 'published-table-10-2'; profileLabel = slug; slugOut = slug;
    }
  }
  if (!profileSource) {
    const custom = d.rangeProfile;
    if (custom && custom.gmAuthorized === true && nonempty(custom.label)) { profileSource = 'gm-authorized-custom'; profileLabel = custom.label.trim(); }
    else return refuse(GM_ADJUDICATION_REASONS.PROFILE_UNKNOWN);
  }

  const scale = resolveEncounterScale({ attacker: vehicle, target: actor, combat }).scale;
  const provenance = { source: 'gm-declared', authenticatedGm: true, userId: user.id ?? null };
  const range = {
    ok: true, slug: slugOut, scale: scale === 'character' || scale === 'starship' ? scale : null, squares: null,
    band: bandEntry.band, bandLabel: bandEntry.label, source: 'gm-declared', profileSource, profileLabel
  };
  const targetEvidence = actor
    ? { kind: 'actor', actorId: actor.id, name: actor.name ?? label, label }
    : { kind: 'declared-label', label };
  const declaredReflexUsed = !actor && declaredReflex != null;
  const gmDecides = ['range band', 'firing arc', 'line of sight', ...(!actor ? ['damage application'] : []), ...(cover == null ? ['cover (not considered)'] : []),
    ...(!actor && !declaredReflexUsed ? ['hit or miss (no defense declared)'] : [])];
  return {
    ok: true, range, targetEvidence,
    adjudication: {
      automation: 'gm-adjudicated', outcomeStatus: 'adjudicated', gmDecides, provenance,
      declared: {
        band: { value: bandEntry.band, ...provenance },
        firingArc: { value: 'in-arc', ...provenance, confirmation: 'gm-confirmed' },
        lineOfSight: { value: 'clear', ...provenance, confirmation: 'gm-confirmed' },
        rangeProfile: { profile: profileSource, label: profileLabel, ...provenance },
        target: targetEvidence,
        cover: cover == null ? { value: 'unknown', note: 'not considered; no modifier' } : { value: cover, ...provenance, appliedTo: actor ? 'actor-cover-input' : 'recorded-only' },
        reflex: declaredReflexUsed ? { value: declaredReflex, ...provenance, applied: true }
          : declaredReflex != null ? { value: declaredReflex, ...provenance, applied: false, note: 'authoritative target actor Reflex Defense used; recorded for audit only' } : null
      },
      declaredReflex: declaredReflexUsed ? declaredReflex : null,
      cover,
      authoritativeTargetActorId: actor?.id ?? null
    }
  };
}
