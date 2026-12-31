/**
 * Force power direct-damage offer (pure data, no Foundry imports).
 *
 * SSOT for the printed direct-damage rules of Force Lightning and Force Slam (moved here unchanged from
 * phase6-force-direct-damage.js, which re-exports them) plus the "Roll Damage" offer shown on the Force power
 * resolution card. The offer only describes what the card may roll; the roll and the Apply Damage step run through the
 * same chat Apply Damage path weapons use. Pre-roll edits (formula override, flat modifier) are carried verbatim.
 */

const normalize = value => String(value ?? '').trim().toLowerCase();

export const PHASE6_FORCE_DAMAGE_RULES = Object.freeze({
  'force lightning': Object.freeze({
    damageType: 'force',
    range: '6 squares',
    target: 'one creature',
    tiers: Object.freeze([
      { minimum: 15, maximum: 19, formula: '2d6' },
      { minimum: 20, maximum: 24, formula: '4d6' },
      { minimum: 25, maximum: 29, formula: '6d6' },
      { minimum: 30, maximum: null, formula: '8d6' }
    ]),
    sourceVerified: true
  }),
  'force slam': Object.freeze({
    damageType: 'force',
    range: '6-square cone',
    target: 'all creatures in cone',
    formula: '4d6',
    forcePointFormula: '2d6',
    defense: 'fortitude',
    missDamage: 'half',
    hitCondition: 'prone',
    sourceVerified: true
  })
});

export function getForceLightningFormula(checkTotal) {
  const total = Number(checkTotal) || 0;
  return PHASE6_FORCE_DAMAGE_RULES['force lightning'].tiers.find(tier =>
    total >= tier.minimum && (tier.maximum == null || total <= tier.maximum)
  )?.formula ?? null;
}

/** 'lightning' | 'slam' | null */
export function forceDamageKind(power) {
  const name = normalize(power?.name);
  if (name === 'force lightning') return 'lightning';
  if (name === 'force slam') return 'slam';
  return null;
}

export function isForceDamagePower(power) {
  return forceDamageKind(power) !== null;
}

/** Signed flat-modifier suffix for a dice formula ('' for 0). */
export function formatDamageModifier(modifier) {
  const n = Math.trunc(Number(modifier) || 0);
  if (!n) return '';
  return n > 0 ? ` + ${n}` : ` - ${Math.abs(n)}`;
}

/**
 * Build the Roll Damage offer for a resolved Force power check, or null when the power deals no direct damage
 * or the check did not reach a damaging tier.
 * @param {object} power the Force power item
 * @param {{checkTotal:number, success:boolean, forcePointOption?:boolean, damageFormula?:string, damageModifier?:number, targetIds?:string[]}} ctx
 */
export function buildForceDamageOffer(power, { checkTotal, success, forcePointOption = false, damageFormula = '', damageModifier = 0, targetIds = [] } = {}) {
  const kind = forceDamageKind(power);
  if (!kind || success !== true) return null;
  const override = String(damageFormula ?? '').trim();
  const baseFormula = kind === 'lightning'
    ? getForceLightningFormula(checkTotal)
    : (forcePointOption ? '6d6' : PHASE6_FORCE_DAMAGE_RULES['force slam'].formula);
  const formula = override || baseFormula;
  if (!formula) return null;
  return {
    kind,
    powerId: power?.id ?? '',
    powerName: power?.name ?? '',
    formula,
    edited: Boolean(override),
    modifier: Math.trunc(Number(damageModifier) || 0),
    damageType: 'force',
    checkTotal: Number(checkTotal) || 0,
    targetIds: Array.from(targetIds ?? []).filter(Boolean).map(String),
    label: 'Roll Damage'
  };
}
