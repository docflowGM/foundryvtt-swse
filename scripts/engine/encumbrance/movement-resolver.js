/**
 * Movement resolution: the ONE place armor and carried load restrict movement (owner ruling SPD-RD-001, 2026-12-22;
 * Core Rulebook pp. 131-132, 140, 159). Pure: reads actor items and the encumbrance state, returns the resolved movement with provenance.
 *
 * - Medium / heavy body armor: movement three-quarters, rounded down (6->4, 4->3, 8->6). Heavy armor limits running to 3x. Juggernaut
 *   (while proficient with the armor) negates any armor's restriction, light armor with a printed reduction included. A published item-specific rule takes precedence:
 *     * authored speedPenalty above the standard 2 = the standard restriction plus the printed "additional" squares (pressure suits);
 *     * light armor with an authored speedPenalty = that flat reduction (printed on the item, e.g. magnetic boots);
 *     * SPEED_RESTRICTION_EXEMPT_ARMOR: items whose printed text says they do not hamper Speed.
 *   A stored penalty of 2 on medium/heavy armor only encodes the standard 6->4 and is not applied flat.
 * - Heavy load: three-quarters, rounded down; running 3x; no flying. Does not stack with the armor restriction (applied once);
 *   a more restrictive certified item result wins. Juggernaut never removes a load restriction.
 * - Overloaded: a separate mode (at most 1 square per round as a full-round action, no move action, no Run), not "Speed 1".
 *   Over the strained lift limit: identified as exceeding carrying capacity, not offered as an overloaded carry.
 * - The same reductions apply to the species' other printed movement modes; a heavy load prohibits flying.
 * - Zero floor; no invented minimum.
 */
import { isArmorItemEquipped, isEnergyShieldItem, resolveArmorData, actorHasArmorProficiencyForArmor } from '/systems/foundryvtt-swse/scripts/items/armor-data-resolver.js';
import { EncumbranceEngine } from '/systems/foundryvtt-swse/scripts/engine/encumbrance/EncumbranceEngine.js';
import { alternateMovementModes } from '/systems/foundryvtt-swse/scripts/species/species-movement.js';

/** Canonical armor ids whose own published text says they do not reduce Speed (evidence cited per entry). */
export const SPEED_RESTRICTION_EXEMPT_ARMOR = Object.freeze({
  'armor-cortosis-gauntlet': 'Printed: "The Cortosis Gauntlet does not hamper its wearer\'s Speed."',
});

const threeQuarters = (speed) => Math.max(0, Math.floor((Number(speed) || 0) * 3 / 4));

function canonicalArmorId(item) {
  for (const v of [item?.flags?.core?.sourceId, item?._stats?.compendiumSource, item?.sourceId]) {
    const m = /\.([^.]+)$/.exec(String(v ?? ''));
    if (m && /^armor-/.test(m[1])) return m[1];
  }
  return /^armor-/.test(String(item?.system?.slug ?? '')) ? item.system.slug : null;
}

function hasJuggernaut(actor) {
  return Array.from(actor?.items ?? []).some((i) => i?.type === 'talent' && String(i?.name ?? '').trim().toLowerCase() === 'juggernaut');
}

/**
 * Armor restriction as a function of one speed value (null = no armor restriction), plus its provenance label.
 * Juggernaut (proficient) negates ANY armor's movement restriction (owner ruling, 2026-12-22), never a carried load.
 */
function armorRestriction(actor) {
  const armor = Array.from(actor?.items ?? []).find((i) => i?.type === 'armor' && isArmorItemEquipped(i) && !isEnergyShieldItem(i)) || null;
  if (!armor) return null;
  const data = resolveArmorData(armor);
  const type = String(data.armorType || 'light').toLowerCase();
  const authored = Number(data.speedPenalty) || 0;
  const id = canonicalArmorId(armor);
  const restricts = (type === 'medium' || type === 'heavy') || authored > 0;
  if (id && SPEED_RESTRICTION_EXEMPT_ARMOR[id]) return { armor, apply: null, runLimit: false, info: { label: `${armor.name} (no Speed restriction)`, note: SPEED_RESTRICTION_EXEMPT_ARMOR[id] } };
  if (!restricts) return null;
  if (actorHasArmorProficiencyForArmor(actor, armor) && hasJuggernaut(actor)) {
    return { armor, apply: null, runLimit: false, info: { label: `${armor.name} (negated by Juggernaut)`, note: 'Juggernaut: no armor movement or running restriction while proficient' } };
  }
  if (type === 'medium' || type === 'heavy') {
    const additional = authored > 2 ? authored - 2 : 0; // printed "additional N squares" beyond the standard restriction
    return { armor, apply: (v) => Math.max(0, threeQuarters(v) - additional), runLimit: type === 'heavy',
      label: `${armor.name} (${type} armor${additional ? `, ${additional} additional` : ''})`, note: 'three-quarters speed, rounded down' };
  }
  return { armor, apply: (v) => Math.max(0, (Number(v) || 0) - authored), runLimit: false, label: `${armor.name} (printed Speed reduction)`, note: `-${authored} squares (item rule)` };
}

/** Modes a heavy load prohibits outright (Core p. 140: no flying). Hover/glide are not assumed to be flying (SPD-RD-004). */
const FLIGHT_MODES = new Set(['fly']);

/**
 * @param {Actor} actor
 * @param {{ baseSpeed: number, encumbrance?: object, modes?: object }} options
 *   encumbrance defaults to EncumbranceEngine.calculateEncumbrance(actor); modes defaults to the species' printed alternate modes.
 * @returns movement contract: walk/total, restricted alternate modes, running, flight, the overloaded / over-capacity restriction,
 *   and provenance (contributions) for the walk speed.
 */
export function resolveMovement(actor, { baseSpeed, encumbrance = null, modes = null } = {}) {
  const base = Math.max(0, Number(baseSpeed) || 0);
  const enc = encumbrance || EncumbranceEngine.calculateEncumbrance(actor) || {};
  const armor = armorRestriction(actor);
  const loadRestricted = enc.movementRestricted === true;

  // The single restriction rule, applied to any speed value: the most restrictive of armor / load, applied once.
  const restrict = (v) => {
    const s = Math.max(0, Number(v) || 0);
    const results = [s];
    if (armor?.apply) results.push(armor.apply(s));
    if (loadRestricted) results.push(threeQuarters(s));
    return Math.max(0, Math.min(...results));
  };

  const contributions = [];
  const armorWalk = armor?.apply ? armor.apply(base) : null;
  const loadWalk = loadRestricted ? threeQuarters(base) : null;
  const total = restrict(base);
  if (armor && !armor.apply) contributions.push({ label: armor.info.label, value: 0, applied: false, note: armor.info.note });
  if (armorWalk !== null && loadWalk !== null) {
    const loadWins = loadWalk < armorWalk;
    contributions.push({ label: armor.label, value: armorWalk - base, applied: !loadWins, note: loadWins ? 'already represented by the heavy-load restriction (does not stack)' : armor.note });
    contributions.push({ label: enc.label || 'Heavy load', value: loadWalk - base, applied: loadWins, note: loadWins ? 'three-quarters speed, rounded down' : 'already represented by the armor restriction (does not stack)' });
  } else if (armorWalk !== null) {
    contributions.push({ label: armor.label, value: armorWalk - base, applied: true, note: armor.note });
  } else if (loadWalk !== null) {
    contributions.push({ label: enc.label || 'Heavy load', value: loadWalk - base, applied: true, note: 'three-quarters speed, rounded down' });
  }
  const applied = contributions.filter((c) => c.applied);
  if (applied.length === 1) applied[0].value = total - base;

  // Other movement modes: the same reductions apply unless an exception says otherwise (Core p. 140 / owner direction).
  const printedModes = modes ?? alternateMovementModes(actor?.system?.speciesMovement);
  const restrictedModes = {}; const blockedModes = {};
  for (const [mode, value] of Object.entries(printedModes || {})) {
    if (loadRestricted && FLIGHT_MODES.has(mode)) { blockedModes[mode] = 'heavy load: cannot fly'; continue; }
    restrictedModes[mode] = restrict(value);
  }

  const overloaded = enc.overloaded === true;
  const exceedsCapacity = enc.exceedsCapacity === true;
  let restriction = null;
  if (exceedsCapacity) {
    restriction = { key: 'exceeds-capacity', label: 'Exceeds carrying capacity (more than the strained lift limit): cannot be carried', canMoveAction: false, canRun: false };
  } else if (overloaded) {
    restriction = { key: 'overloaded', maxSquaresPerRound: 1, action: 'full-round', label: 'Overloaded: 1 square per round (full-round action)', canMoveAction: false, canRun: false };
  }
  const canRun = !restriction;
  return {
    base,
    total,
    walk: total,
    modes: restrictedModes,
    modesBase: { ...(printedModes || {}) },
    blockedModes,
    canRun,
    runMultiplier: canRun ? ((armor?.runLimit || loadRestricted) ? 3 : 4) : 0,
    canFly: !loadRestricted && !restriction,
    overloaded,
    exceedsCapacity,
    mode: restriction,
    contributions,
  };
}
