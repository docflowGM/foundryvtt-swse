/**
 * WeaponRangeProfileResolver
 *
 * Data-driven helper for hydrating personal weapon range bands from
 * data/actor-weapon-ranges.json. Used by item editor and pre-roll config.
 */

import { isMeleeWeapon as isCanonicalMeleeWeapon, normalizeWeaponForWrite, resolveWeaponBranchFamily } from '/systems/foundryvtt-swse/scripts/items/weapon-branch-resolver.js';
import { readPublishedAttackForms } from '/systems/foundryvtt-swse/scripts/items/item-defaults.js';

const ACTOR_RANGE_PATH = 'systems/foundryvtt-swse/data/actor-weapon-ranges.json';

const FALLBACK_PROFILES = [
  { id: 'heavy-weapons', name: 'Heavy Weapons', slug: 'heavy-weapons', bands: { pb: { min: 0, max: 50, attackMod: 0 }, short: { min: 51, max: 100, attackMod: -2 }, medium: { min: 101, max: 250, attackMod: -5 }, long: { min: 251, max: 500, attackMod: -10 } } },
  { id: 'pistols', name: 'Pistols', slug: 'pistols', bands: { pb: { min: 0, max: 20, attackMod: 0 }, short: { min: 21, max: 40, attackMod: -2 }, medium: { min: 41, max: 60, attackMod: -5 }, long: { min: 61, max: 80, attackMod: -10 } } },
  { id: 'rifles', name: 'Rifles', slug: 'rifles', bands: { pb: { min: 0, max: 30, attackMod: 0 }, short: { min: 31, max: 60, attackMod: -2 }, medium: { min: 61, max: 150, attackMod: -5 }, long: { min: 151, max: 300, attackMod: -10 } } },
  { id: 'simple-weapons', name: 'Simple Weapons', slug: 'simple-weapons', bands: { pb: { min: 0, max: 20, attackMod: 0 }, short: { min: 21, max: 40, attackMod: -2 }, medium: { min: 41, max: 60, attackMod: -5 }, long: { min: 61, max: 80, attackMod: -10 } } },
  { id: 'thrown-weapons', name: 'Thrown Weapons', slug: 'thrown-weapons', bands: { pb: { min: 0, max: 6, attackMod: 0 }, short: { min: 7, max: 8, attackMod: -2 }, medium: { min: 9, max: 10, attackMod: -5 }, long: { min: 11, max: 12, attackMod: -10 } } }
];

function key(value) {
  return String(value ?? '').trim().toLowerCase().replace(/_/g, '-');
}

function normalizeSlug(value) {
  const v = key(value);
  if (!v) return '';
  if (['heavy', 'heavy-weapons', 'heavy-weapon'].includes(v)) return 'heavy-weapons';
  if (['pistol', 'pistols'].includes(v)) return 'pistols';
  if (['rifle', 'rifles', 'carbine', 'carbines'].includes(v)) return 'rifles';
  if (['simple', 'simple-weapons', 'simple-weapon'].includes(v)) return 'simple-weapons';
  if (['thrown', 'thrown-weapons', 'grenade', 'grenades'].includes(v)) return 'thrown-weapons';
  // exotic weapons have no shared range table: each one's own profile says (never assumed to be a rifle)
  return v;
}

/** Range-table candidates in order: the weapon's family first, then a stored profile name (a stale one must not outlive a category change). */
function profileCandidates(itemOrSystem = {}) {
  const system = itemOrSystem.system ?? itemOrSystem;
  return [resolveWeaponBranchFamily(itemOrSystem).family, system?.subcategory, system?.rangeProfile, system?.weaponRangeProfile, system?.category, system?.group, system?.weaponGroup]
    .filter((v) => typeof v === 'string' && v.trim());
}

function clone(value) {
  return foundry?.utils?.deepClone?.(value) ?? JSON.parse(JSON.stringify(value));
}

export class WeaponRangeProfileResolver {
  static _profiles = null;

  static async loadActorProfiles() {
    if (Array.isArray(this._profiles)) return this._profiles;
    try {
      const response = await fetch(ACTOR_RANGE_PATH);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      this._profiles = Array.isArray(data) ? data : FALLBACK_PROFILES;
    } catch (_err) {
      this._profiles = FALLBACK_PROFILES;
    }
    return this._profiles;
  }

  static async getActorProfile(slugOrCategory) {
    const slug = normalizeSlug(slugOrCategory);
    if (!slug) return null;
    const profiles = await this.loadActorProfiles();
    return profiles.find(p => key(p.slug) === slug || key(p.id) === slug) ?? null;
  }

  static async resolveForWeapon(itemOrSystem = {}) {
    // Math Integrity Freeze, Batch 2B: branch gate delegated to the
    // canonical authority -- the old meleeOrRanged-first read silently
    // dropped range-band hydration for real ranged weapons whose
    // meleeOrRanged is schema-defaulted to "melee" (the "Bluebolt" bug).
    if (isCanonicalMeleeWeapon(itemOrSystem)) {
      return null;
    }
    for (const candidate of profileCandidates(itemOrSystem)) {
      const profile = await this.getActorProfile(candidate);
      if (profile) return this.toSheetRangeData(profile);
    }
    return null;
  }

  static toSheetRangeData(profile) {
    if (!profile?.bands) return null;
    const bands = profile.bands;
    const normalized = {
      pb: clone(bands.pb ?? bands.pointBlank ?? null),
      short: clone(bands.short ?? null),
      medium: clone(bands.medium ?? null),
      long: clone(bands.long ?? null)
    };
    return {
      profileId: profile.id ?? profile.slug,
      profileSlug: profile.slug ?? profile.id,
      profileName: profile.name ?? profile.slug ?? 'Weapon Range',
      range: this.formatRangeSummary(normalized),
      ranges: normalized
    };
  }

  static formatRangeSummary(ranges = {}) {
    const parts = [];
    for (const [label, band] of Object.entries(ranges)) {
      if (!band) continue;
      const name = label === 'pb' ? 'PB' : label.charAt(0).toUpperCase() + label.slice(1);
      parts.push(`${name} ${band.min}-${band.max}`);
    }
    return parts.join(' / ');
  }
}

// ---- base range of a weapon (what the weapon IS) ------------------------------------------------------------------------------------------
// Wielder feats, talents, effects and circumstances are never part of it: they are applied when an attack is resolved. For a weapon from the
// books the answer comes from the same attack-form runtime the attack uses, so the editor and the attack cannot disagree.

const BANDS = Object.freeze([['pb', 'Point Blank', 'pointBlank'], ['short', 'Short', 'short'], ['medium', 'Medium', 'medium'], ['long', 'Long', 'long']]);
const SHORT_LABEL = Object.freeze({ pb: 'PB', short: 'Short', medium: 'Medium', long: 'Long' });
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const bandOf = (ranges, k) => ranges?.[k] ?? (k === 'pb' ? ranges?.pointBlank : null) ?? null;
const signed = (n) => (n < 0 ? `\u2212${Math.abs(n)}` : `+${n}`);

/** True when a stored band table holds anything a person could have entered: blank and all-zero tables are only unfilled defaults. */
export const hasRangeBands = (ranges) => BANDS.some(([k]) => num(bandOf(ranges, k)?.max) > 0);
const sameBands = (a, b) => BANDS.every(([k]) => ['min', 'max', 'attackMod'].every((f) => num(bandOf(a, k)?.[f]) === num(bandOf(b, k)?.[f])));

const rowsFromRanges = (ranges) => BANDS.map(([k, label]) => ({ k, label, band: bandOf(ranges, k) })).filter((r) => num(r.band?.max) > 0)
  .map(({ k, label, band }) => ({ key: k, label, min: num(band.min), max: num(band.max), mod: num(band.attackMod), modLabel: signed(num(band.attackMod)) }));

/** Published attack forms with their range rows, or null for a weapon the registry does not define. Never includes wielder abilities. */
function publishedForms(item) {
  return readPublishedAttackForms(item)?.map(({ label, selected, range }) => {
    const rows = range.status !== 'banded' || !range.bandSquares ? [] : BANDS.filter(([, , c]) => range.allowedBands.includes(c) && range.bandSquares[c]).map(([k, label, c]) => {
      const mod = c === 'short' && range.shortPenaltyOverride !== null ? range.shortPenaltyOverride : num(range.basePenalties?.[c]);
      const [min, max] = range.bandSquares[c];
      return { key: k, label, min, max: range.hardMaxSquares === null ? max : Math.min(max, range.hardMaxSquares), mod, modLabel: `${signed(mod)}${mod && range.penaltyApplication === 'damage' ? ' damage' : ''}` };
    });
    return { label, status: range.status, family: range.family, rows, selected };
  }) ?? null;
}

const rangesFromRows = (rows) => Object.fromEntries(BANDS.map(([k]) => { const r = rows.find((x) => x.key === k); return [k, { min: r?.min ?? 0, max: r?.max ?? 0, attackMod: r?.mod ?? 0 }]; }));
const compact = (rows) => rows.map((r) => `${SHORT_LABEL[r.key]} ${r.min}\u2013${r.max}`).join(' | ');

/**
 * The weapon's base range profile and whether the stored bands are a deliberate customization.
 * @param {object} item     weapon Item or data (its stored identity decides which authority answers)
 * @param {object} [system] in-progress values (an open form); defaults to the stored ones
 * @returns {Promise<{source:'published'|'category'|'none'|'melee', profileName:string, forms:Array, standard:object|null, custom:boolean, customRows:Array, warning:string}>}
 */
export async function describeWeaponRange(item, system = item?.system ?? {}) {
  const stored = item?.system?.ranges;
  const profiles = await WeaponRangeProfileResolver.loadActorProfiles();
  const nameOf = (slug) => profiles.find((p) => p.slug === slug)?.name ?? '';
  let forms = null; let failed = false;
  try { forms = publishedForms(item); } catch (_err) { failed = true; }
  let out;
  if (failed) {
    out = { source: 'none', profileName: '', forms: [], standard: null, warning: 'This weapon\u2019s published range could not be read.' };
  } else if (forms) {
    const main = forms.find((f) => f.selected && f.rows.length) ?? forms.find((f) => f.rows.length) ?? null;
    const ranged = forms.some((f) => f.status !== 'melee');
    out = {
      source: ranged ? 'published' : 'melee', profileName: main ? nameOf(main.family) || 'Published' : '', forms: ranged ? forms : [],
      standard: main ? { profileSlug: main.family ?? '', profileName: nameOf(main.family) || 'Published', range: compact(main.rows), ranges: rangesFromRows(main.rows) } : null,
      warning: ranged && !main ? 'This weapon\u2019s published rules give it no standard range bands.' : '',
    };
  } else if (isCanonicalMeleeWeapon({ system })) {
    out = { source: 'melee', profileName: '', forms: [], standard: null, warning: '' };
  } else {
    const data = await WeaponRangeProfileResolver.resolveForWeapon({ system });
    out = data
      ? { source: 'category', profileName: data.profileName, forms: [{ label: data.profileName, status: 'banded', rows: rowsFromRanges(data.ranges), selected: true }], standard: data, warning: '' }
      : { source: 'none', profileName: '', forms: [], standard: null, warning: 'No standard range profile fits this weapon. Set its ranges below.' };
  }
  const known = [out.standard?.ranges, ...profiles.map((p) => WeaponRangeProfileResolver.toSheetRangeData(p)?.ranges)].filter(Boolean);
  const custom = hasRangeBands(stored) && !known.some((k) => sameBands(stored, k));
  return { ...out, custom, customRows: custom ? rowsFromRanges(stored) : [] };
}

/** One-line base range of a published ranged weapon for cards and inspectors, or '' when the registry has no band table for it. */
export function publishedRangeLabel(item) {
  try { return compact((publishedForms(item) ?? []).find((f) => f.selected)?.rows ?? []); } catch (_err) { return ''; }
}

/** The system data a classification chosen in the editor describes, through the same write contract a save uses. */
export function withClassification(system = {}, { branch, category } = {}) {
  return normalizeWeaponForWrite(system, { ...(branch ? { meleeOrRanged: branch } : {}), ...(category ? { subcategory: category } : {}) });
}

/**
 * Settle the range fields of an editor save (mutates `data.system`). Automatic: the standard profile is stored, whatever the form's band inputs
 * hold (they start as zeros on a weapon that never stored any). Custom: the entered bands are kept.
 */
export async function applyRangeToSubmission(item, data, custom = null) {
  const system = withClassification({ ...(item?.system ?? {}), ...(data?.system ?? {}) }, { branch: data?.system?.meleeOrRanged, category: data?.system?.subcategory });
  const info = await describeWeaponRange(item, system);
  if (info.source === 'melee') return info;
  const isCustom = (custom ?? info.custom) === true && hasRangeBands(data.system.ranges ?? item?.system?.ranges);
  if (isCustom) {
    data.system.rangeProfileName = 'Custom';
  } else if (info.standard) {
    data.system.ranges = clone(info.standard.ranges);
    data.system.rangeProfile = info.standard.profileSlug || info.standard.profileId || '';
    data.system.rangeProfileName = info.standard.profileName;
    if (!String(data.system.range ?? item?.system?.range ?? '').trim()) data.system.range = info.standard.range;
  }
  return { ...info, custom: isCustom };
}

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Editor inputs: the custom bands when customized, otherwise the standard ones shown locked. */
export function rangeInputRows(info, system = {}) {
  const source = info?.custom ? system.ranges : info?.standard?.ranges;
  return BANDS.map(([k, label]) => ({ label, fields: [['min', 'from'], ['max', 'to'], ['attackMod', 'attack modifier']].map(([f, word]) => ({ name: `system.ranges.${k}.${f}`, value: num(bandOf(source, k)?.[f]), aria: `${label} ${word}`, locked: !info?.custom })) }));
}
/** Summary markup for one range description; the editor renders it and refreshes it in place when the category changes. */
export function rangeSummaryHtml(info, { categoryChanged = false } = {}) {
  if (!info || info.source === 'melee') return '';
  const row = (r) => `<span class="swse-range-chip"><b>${esc(r.label)}</b> ${r.min}\u2013${r.max} <em>${esc(r.modLabel)}</em></span>`;
  const table = (title, rows) => `<div class="swse-range-line"><strong>${esc(title)}</strong><span class="swse-range-chips">${rows.map(row).join('') || '<span class="swse-range-chip">No range bands</span>'}</span></div>`;
  const forms = info.forms.filter((f) => f.status !== 'melee');
  const lines = forms.length > 1 ? forms.map((f) => table(f.label, f.rows)) : info.standard ? [table(info.profileName, rowsFromRanges(info.standard.ranges))] : [];
  if (info.custom) lines.push(table('Custom', info.customRows));
  const notes = [info.warning];
  if (info.custom) notes.push(info.source === 'published' ? 'Attacks use this weapon\u2019s published range; the custom bands are stored for reference.' : 'The attack dialog shows the custom bands. Attack penalties stay at the standard \u22122 / \u22125 / \u221210.');
  if (categoryChanged && info.source === 'published') notes.push('This is a published weapon, so its range stays its own when the category changes.');
  return `${lines.join('')}${notes.filter(Boolean).map((n) => `<p class="swse-range-note">${esc(n)}</p>`).join('')}`;
}

export default WeaponRangeProfileResolver;
