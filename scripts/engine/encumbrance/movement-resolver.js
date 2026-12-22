/**
 * Movement resolution: the ONE place armor and carried load restrict movement (owner ruling SPD-RD-001, 2026-12-22;
 * Core Rulebook pp. 131-132, 140, 159). Pure: reads actor items and the encumbrance state, returns the resolved movement with provenance.
 *
 * - Medium / heavy body armor: movement three-quarters, rounded down (6->4, 4->3, 8->6). Heavy armor limits running to 3x. Juggernaut
 *   (while proficient with the armor) negates the armor restriction. A published item-specific rule takes precedence:
 *     * authored speedPenalty above the standard 2 = the standard restriction plus the printed "additional" squares (pressure suits);
 *     * light armor with an authored speedPenalty = that flat reduction (printed on the item, e.g. magnetic boots);
 *     * SPEED_RESTRICTION_EXEMPT_ARMOR: items whose printed text says they do not hamper Speed.
 *   A stored penalty of 2 on medium/heavy armor only encodes the standard 6->4 and is not applied flat.
 * - Heavy load: three-quarters, rounded down; running 3x; no flying. Does not stack with the armor restriction (applied once);
 *   a more restrictive certified item result wins. Juggernaut never removes a load restriction.
 * - Overloaded: a separate mode (at most 1 square per round as a full-round action), not "Speed 1".
 * - Zero floor; no invented minimum.
 */
import { isArmorItemEquipped, isEnergyShieldItem, resolveArmorData, actorHasArmorProficiencyForArmor } from '/systems/foundryvtt-swse/scripts/items/armor-data-resolver.js';
import { EncumbranceEngine } from '/systems/foundryvtt-swse/scripts/engine/encumbrance/EncumbranceEngine.js';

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
 * @param {Actor} actor
 * @param {{ baseSpeed: number, encumbrance?: object }} options  encumbrance defaults to EncumbranceEngine.calculateEncumbrance(actor)
 * @returns {{ base, total, walk, runMultiplier, canFly, mode, overloaded, contributions: {label, value, applied, note}[] }}
 */
export function resolveMovement(actor, { baseSpeed, encumbrance = null } = {}) {
  const base = Math.max(0, Number(baseSpeed) || 0);
  const contributions = [];
  let armorResult = null; let armorRunLimit = false;

  const armor = Array.from(actor?.items ?? []).find((i) => i?.type === 'armor' && isArmorItemEquipped(i) && !isEnergyShieldItem(i)) || null;
  if (armor) {
    const data = resolveArmorData(armor);
    const type = String(data.armorType || 'light').toLowerCase();
    const authored = Number(data.speedPenalty) || 0;
    const id = canonicalArmorId(armor);
    const proficient = actorHasArmorProficiencyForArmor(actor, armor);
    if (id && SPEED_RESTRICTION_EXEMPT_ARMOR[id]) {
      contributions.push({ label: `${armor.name} (no Speed restriction)`, value: 0, applied: false, note: SPEED_RESTRICTION_EXEMPT_ARMOR[id] });
    } else if (type === 'medium' || type === 'heavy') {
      if (proficient && hasJuggernaut(actor)) {
        contributions.push({ label: `${armor.name} (negated by Juggernaut)`, value: 0, applied: false, note: 'Juggernaut: no armor movement or running restriction while proficient' });
      } else {
        const additional = authored > 2 ? authored - 2 : 0; // printed "additional N squares" beyond the standard restriction
        armorResult = Math.max(0, threeQuarters(base) - additional);
        armorRunLimit = type === 'heavy';
        contributions.push({ label: `${armor.name} (${type} armor${additional ? `, ${additional} additional` : ''})`, value: armorResult - base, applied: true, note: 'three-quarters speed, rounded down' });
      }
    } else if (authored > 0) {
      armorResult = Math.max(0, base - authored); // light armor with a printed flat reduction
      contributions.push({ label: `${armor.name} (printed Speed reduction)`, value: armorResult - base, applied: true, note: `-${authored} squares (item rule)` });
    }
  }

  let loadResult = null;
  const enc = encumbrance || EncumbranceEngine.calculateEncumbrance(actor) || {};
  if (enc.movementRestricted) loadResult = threeQuarters(base);

  // Apply once: the most restrictive result; the other restriction is listed as already represented.
  let total = base;
  if (armorResult !== null && loadResult !== null) {
    total = Math.min(armorResult, loadResult);
    const loadWins = loadResult < armorResult;
    if (loadWins) {
      const a = contributions.find((c) => c.applied); if (a) { a.applied = false; a.note = 'already represented by the heavy-load restriction (does not stack)'; }
      contributions.push({ label: `${enc.label || 'Heavy load'}`, value: loadResult - base, applied: true, note: 'three-quarters speed, rounded down' });
    } else {
      contributions.push({ label: `${enc.label || 'Heavy load'}`, value: loadResult - base, applied: false, note: 'already represented by the armor restriction (does not stack)' });
    }
  } else if (armorResult !== null) {
    total = armorResult;
  } else if (loadResult !== null) {
    total = loadResult;
    contributions.push({ label: `${enc.label || 'Heavy load'}`, value: loadResult - base, applied: true, note: 'three-quarters speed, rounded down' });
  }
  // The single applied restriction carries the effective change (suppressed entries keep their own would-be value, applied: false).
  const applied = contributions.filter((c) => c.applied);
  if (applied.length === 1) applied[0].value = total - base;

  const overloaded = enc.overloaded === true;
  return {
    base,
    total: Math.max(0, total),
    walk: Math.max(0, total),
    runMultiplier: (armorRunLimit || enc.movementRestricted) ? 3 : 4,
    canFly: enc.canFly !== false,
    overloaded,
    mode: overloaded ? { key: 'overloaded', maxSquaresPerRound: 1, action: 'full-round', label: 'Overloaded: 1 square per round (full-round action)' } : null,
    contributions,
  };
}
