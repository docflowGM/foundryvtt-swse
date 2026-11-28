/**
 * VC-10: the sealed operator role of an installed weapon, read through the SAME provenance classifier the attack
 * preflight uses, so the sheet and the preflight cannot disagree. Returns null for anything that is not a certified
 * installation (no restriction is invented for stock, shipyard or custom weapons).
 */
import { classifyInstalledVehicleWeapon } from '../../domain/vehicles/vehicle-attack-provenance.js';

export function sealedOperatorRoleForWeapon(vehicle, weapon) {
  try {
    const provenance = classifyInstalledVehicleWeapon(vehicle, weapon);
    return provenance?.kind === 'CERTIFIED_INSTALLATION' ? (provenance.mount?.operatorRole ?? null) : null;
  } catch {
    return null; // an unreadable ledger never grants or invents a restriction; the preflight remains the authority
  }
}
