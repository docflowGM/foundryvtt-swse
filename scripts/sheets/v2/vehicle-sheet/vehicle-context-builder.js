/**
 * Vehicle Sheet Context Builder
 *
 * Builds prepared, serializable panel contexts for the vehicle sheet.
 * Context building is stateless and pure: no mutations, no side effects.
 * Templates receive pre-shaped objects rather than raw actor/system data.
 */

import { ActionEconomyPersistence } from "/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-persistence.js";
import { describeCrewAction, describeActionBudget } from "/systems/foundryvtt-swse/scripts/engine/crew/vehicle-crew-action-catalog.js";
import { PanelContextBuilder } from "/systems/foundryvtt-swse/scripts/sheets/v2/context/PanelContextBuilder.js";
import { getEffectiveVehicleDerived } from "/systems/foundryvtt-swse/scripts/domain/vehicles/vehicle-published-derived.js";
import { getVehicleRuntimeProjection, classifyVehicleActorRuntime } from "/systems/foundryvtt-swse/scripts/domain/vehicles/vehicle-runtime-contract.js";
import { attachAmmunitionShortcuts } from "/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/vehicle-ammunition-shortcuts.js";
import { buildVehicleSchemaViewModel } from "/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/vehicle-schema-view-model.js";
import { buildVehicleSystemsBrowser } from "/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/vehicle-systems-browser.js";
import { buildVehiclePublicationViewModel, buildPublishedCrewSummary, describeShield, SOURCE_UNKNOWN } from "/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/vehicle-publication-view-model.js";
import { getStationSkillActions } from "/systems/foundryvtt-swse/scripts/sheets/v2/vehicle-sheet/crew-skill-router.js";
import { resolveVehicleCrewStations } from "/systems/foundryvtt-swse/scripts/actors/vehicle/crew-resolver.js";
import { countGunnerRoleWeapons } from "/systems/foundryvtt-swse/scripts/actors/vehicle/gunner-positions.js";
import { resolveWeaponOperatorStation, stationCanOperateMount } from "/systems/foundryvtt-swse/scripts/actors/vehicle/weapon-station-mapping.js";
import { sealedOperatorRoleForWeapon } from "/systems/foundryvtt-swse/scripts/actors/vehicle/sealed-operator-role.js";



/**
 * Safe numeric coercion.
 *
 * @param {*} value
 * @param {number} fallback
 * @returns {number}
 */
function safeNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Safe array helper.
 *
 * @param {*} value
 * @returns {Array}
 */
function safeArray(value) {
  if (Array.isArray(value)) return value;
  // A live Foundry actor's `items` is an EmbeddedCollection, not an Array: read its documents.
  return Array.isArray(value?.contents) ? value.contents : [];
}

/**
 * Safe string coercion.
 *
 * @param {*} value
 * @param {string} fallback
 * @returns {string}
 */
function safeString(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  return String(value);
}

function lower(value) {
  return safeString(value).trim().toLowerCase();
}

function firstPresent(...values) {
  for (const value of values) {
    if (value === 0 || value === false) return value;
    if (value !== null && value !== undefined && String(value).trim() !== '') return value;
  }
  return null;
}

function safeVehicleNumber(...values) {
  const fallback = typeof values[values.length - 1] === 'number' ? values.pop() : 0;
  const value = firstPresent(...values);
  return safeNumber(value, fallback);
}


function vehicleModelName(system = {}, actor = null, fallback = '') {
  const candidates = [
    system.model,
    system.vehicleModel,
    system.modelName,
    system.stockShip?.name,
    system.modificationData?.stockShip?.name,
    system.buildMetadata?.model,
    system.buildMetadata?.modelName,
    system.buildMetadata?.frameName,
    system.shipyard?.model,
    system.shipyard?.modelName,
    system.shipyard?.frameName,
    actor?.flags?.['foundryvtt-swse']?.shipyardBuild?.stockShip?.name,
    fallback
  ];
  for (const candidate of candidates) {
    const value = safeString(candidate).trim();
    if (value) return value;
  }
  return '';
}

function signedNumberString(value, fallback = '+0') {
  const raw = firstPresent(value);
  if (raw === null) return fallback;
  const n = Number(String(raw).replace(/[^0-9+\-.]/g, ''));
  if (!Number.isFinite(n)) return String(raw);
  return n >= 0 ? `+${n}` : `${n}`;
}

function normalizeVehicleWeaponEntry(weapon = {}, index = 0, source = 'system') {
  const name = safeString(weapon.name || weapon.label || `Weapon ${index + 1}`, `Weapon ${index + 1}`);
  const rawBonus = firstPresent(weapon.bonus, weapon.attackBonus, weapon.attack, weapon.toHit, weapon.total, null);
  const attackSummary = rawBonus === null ? null : signedNumberString(rawBonus, null);
  const damageSummary = safeString(firstPresent(weapon.damage, weapon.damageFormula, weapon.formula, weapon.damageRoll, null), '');
  const rangeProfileSlug = firstPresent(weapon.rangeProfileSlug, weapon.rangeSlug, weapon.rangeProfile, null);
  const rangeProfileName = firstPresent(weapon.rangeProfileName, weapon.rangeProfileLabel, weapon.rangeProfileDisplay, weapon.range, null);
  const rangeSummary = safeString(firstPresent(weapon.rangeSummary, weapon.range, rangeProfileName, rangeProfileSlug, 'Range Profile Pending'), 'Range Profile Pending');
  return {
    key: weapon.key || weapon.id || weapon._id || `${source}-weapon-${index}`,
    id: source === 'item' ? weapon.id : null,
    name,
    arc: safeString(firstPresent(weapon.arc, weapon.firingArc, 'unknown'), 'unknown'),
    linkedGroup: weapon.linkedGroup || null,
    fireControl: firstPresent(weapon.fireControl, weapon.fireControlBonus, null),
    weaponId: source === 'item' ? weapon.id : `system-weapons-${index}`,
    source,
    index,
    gunner: 'Unassigned',
    crewRole: weapon.crewRole || 'gunner',
    // Explicit per-weapon operator-station mapping, if one has been set
    // (Phase 7). Takes precedence over role-based resolution — see
    // weapon-station-mapping.js#resolveWeaponOperatorStation.
    explicitOperatorStation: weapon.operatorStation || null,
    attackSummary,
    attackBonus: attackSummary,
    damageSummary,
    damageFormula: damageSummary,
    rangeSummary,
    rangeProfileSlug,
    rangeProfileName: safeString(rangeProfileName || rangeProfileSlug || '', ''),
    baseRangeProfileSlug: firstPresent(weapon.baseRangeProfileSlug, null),
    baseRangeProfileName: firstPresent(weapon.baseRangeProfileName, null),
    rangeSource: firstPresent(weapon.rangeSource, null),
    weaponSystemSlug: firstPresent(weapon.weaponSystemSlug, null),
    weaponSystemName: firstPresent(weapon.weaponSystemName, null),
    count: firstPresent(weapon.count) === null ? null : safeNumber(weapon.count, null),
    battery: !!weapon.battery,
    pointDefense: !!weapon.pointDefense,
    modifiers: safeArray(weapon.modifiers),
    notes: safeArray(weapon.notes ? [weapon.notes] : weapon.special ? [weapon.special] : []),
    // Phase 3 rolling-system alignment fixed this mount's Fire action to use
    // its own crewRole rather than always 'gunner'. Phase 7 goes further:
    // for a multi-gunner vehicle, "the gunner station" is ambiguous by role
    // alone (gunner vs gunner-2 vs gunner-3) — the actual resolved station
    // key (or lack of one) is computed in buildVehicleWeaponMountPanel(),
    // which has the vehicle's real station list, and patched onto this
    // entry afterward (operatorStationKey/operatorSource/etc. below). The
    // `actions` template still carries the skill definition (key/label/use)
    // but NOT a stationKey yet — the panel builder fills it in only when
    // resolution actually succeeds, so an unresolved mount never renders a
    // Fire button that could route an undefined/guessed station into
    // rollAttack().
    fireAction: getStationSkillActions(weapon.crewRole || 'gunner').find((action) => action.key === 'attack') || null,
    rawSource: weapon.rawSource || null,
    parseConfidence: weapon.parseConfidence || (source === 'item' ? 'structured' : 'statblock')
  };
}

/**
 * Parse the canonical vehicle cargo string field into a display object.
 * Examples: "100 Tons", "70 Kilograms", "5 kg", "not publicly available".
 *
 * @param {*} value
 * @returns {{raw:string, value:number|null, unit:string, kilograms:number|null, display:string, known:boolean}}
 */
export function parseCargoString(value) {
  const raw = safeString(value).trim();
  if (!raw) return { raw: '', value: null, unit: '', kilograms: null, display: 'Unknown', known: false };

  const normalized = raw.toLowerCase();
  if (/not public|unknown|none|n\/?a|—|-/.test(normalized)) {
    return { raw, value: null, unit: '', kilograms: null, display: raw, known: false };
  }

  const match = raw.match(/([\d,.]+)\s*([a-zA-Z]+)?/);
  if (!match) return { raw, value: null, unit: '', kilograms: null, display: raw, known: false };

  const valueNum = Number(match[1].replace(/,/g, ''));
  const unitRaw = (match[2] || '').toLowerCase();
  const unit = unitRaw.startsWith('ton') ? 'tons'
    : unitRaw === 'kg' || unitRaw.startsWith('kilo') ? 'kg'
      : unitRaw || '';
  const kilograms = Number.isFinite(valueNum)
    ? unit === 'tons' ? valueNum * 1000 : valueNum
    : null;

  return {
    raw,
    value: Number.isFinite(valueNum) ? valueNum : null,
    unit,
    kilograms,
    display: raw,
    known: Number.isFinite(valueNum)
  };
}

/**
 * Parse compound vehicle speed strings from canonical packs.
 *
 * @param {*} value
 * @returns {{raw:string, mode:string, character:string, starship:string, summary:string}}
 */
export function parseVehicleSpeed(value) {
  // The only production call site always passes actor.system (an object) —
  // real string-to-structured-movement parsing is parseVehicleSpeedText()'s
  // job (scripts/utils/movement-normalizer.js), run once at import/template-
  // apply time and persisted to the fields this function reads back. This
  // function is a render-time projection over that already-normalized data,
  // not a second parser; see docs/audits/v2-phase-2-actor-authority-normalization.md
  // "Vehicle movement/speed" for the full layering evidence.
  const system = value && typeof value === 'object' ? value : {};
  const character = firstPresent(system.characterScaleSpeedLabel, system.speed, system.vehicleIsImmobile ? 'Immobile' : null, '—');
  const starship = firstPresent(system.starshipScaleSpeedLabel, system.starshipSpeed, '—');
  const mode = firstPresent(system.characterScaleMovementMode, system.starshipScaleMovementMode, system.vehicleMovementStatus, '');
  return {
    raw: safeString(system.vehicleMovementRaw || system.speed || '').trim(),
    mode: safeString(mode),
    character: safeString(character),
    starship: safeString(starship),
    characterFightingSpace: safeString(system.characterScaleFightingSpace || '—'),
    starshipFightingSpace: safeString(system.starshipScaleFightingSpace || '—'),
    summary: safeString(system.vehicleMovementSummary || [character && `Character ${character}`, starship && starship !== '—' && `Starship ${starship}`].filter(Boolean).join(' / ') || '—')
  };
}

function hasMeaningfulHyperdrive(value) {
  const raw = lower(value);
  return !!raw && raw !== 'none' && raw !== 'null' && raw !== '0' && raw !== '—' && raw !== '-';
}

/**
 * Derive vehicle type capabilities from canonical pack fields.
 * No schema-level vehicleType enum exists; this is a context-only classifier.
 *
 * @param {Object} system
 * @returns {Object}
 */
export 
function resolveVehicleShieldState(system = {}) {
  const candidates = [
    system.shieldRating,
    system.currentSR,
    system.sr,
    system.shield_rating,
    system.shields?.max,
    system.shields?.value,
    system.shields?.current,
    system.shields?.rating,
    system.shields
  ];
  let rating = 0;
  for (const candidate of candidates) {
    if (candidate === undefined || candidate === null || candidate === '') continue;
    if (typeof candidate === 'number') {
      if (Number.isFinite(candidate) && candidate > 0) { rating = candidate; break; }
      continue;
    }
    const text = String(candidate);
    const match = text.match(/\b(?:SR|Shield Rating|Shields?)\s*[:\-]?\s*(\d+)\b/i);
    if (match) { rating = Number(match[1]) || 0; break; }
    if (/^\d+$/.test(text.trim())) { rating = Number(text.trim()) || 0; break; }
  }
  const current = safeNumber(system.shields?.value ?? system.currentSR ?? rating, rating);
  const markedShielded = system.vehicleHasShields === true || system.vehicleShieldDataStatus === 'likely-shielded-needs-source-rating';
  return {
    value: rating > 0 ? Math.min(current, rating) : 0,
    max: rating > 0 ? rating : 0,
    hasShield: rating > 0 || markedShielded,
    ratingKnown: rating > 0,
    status: system.vehicleShieldDataStatus || (rating > 0 ? 'source/field-rating' : 'missing-source-data')
  };
}

function buildVehicleTypeFlags(system = {}) {
  const cat = `${system.category || ''} ${system.type || ''} ${safeArray(system.tags).join(' ')}`.toLowerCase();
  const size = lower(system.size || 'colossal');
  const hasHyperdrive = system.vehicleHasHyperdrive === true || hasMeaningfulHyperdrive(system.hyperdrive_class ?? system.hyperdrive);
  const hasBackupHyperdrive = system.vehicleHasBackupHyperdrive === true || hasMeaningfulHyperdrive(system.backup_class ?? system.backupHyperdrive);
  const shieldState = resolveVehicleShieldState(system);
  const hasShields = shieldState.hasShield;

  const isWalker = /walker|at-at|at-st|at-ap|at-te/.test(cat);
  const isSpeeder = /speeder|airspeeder|swoop|landspeeder|bike|hoverbike/.test(cat);
  const isGround = /wheeled|ground vehicle|tank|repulsor tank|crawler/.test(cat) && !isWalker && !isSpeeder;
  const isStation = /station|space station|battle station/.test(cat) || size.includes('station');
  const isCapital = isStation || /capital|corvette|frigate|cruiser|destroyer|carrier/.test(cat) || /cruiser|frigate|station/.test(size);
  const isStarship = (hasHyperdrive || hasBackupHyperdrive || /starfighter|transport|gunship|shuttle|fighter|freighter|starship/.test(cat) || isCapital)
    && !isWalker && !isSpeeder && !isGround;

  const vehicleType = isCapital ? 'capital'
    : isStarship ? 'starship'
      : isWalker ? 'walker'
        : isSpeeder ? 'speeder'
          : isGround ? 'ground'
            : 'vehicle';

  const labels = {
    overview: 'Overview',
    stats: 'Stats',
    crew: isCapital ? 'Command Deck' : isStarship ? 'Crew Stations' : isWalker ? 'Crew' : 'Crew',
    cargo: isCapital || isStarship ? 'Cargo Bay' : isSpeeder ? 'Payload' : 'Cargo',
    maneuvers: 'Maneuvers',
    operations: isCapital ? 'Combat' : isStarship ? 'Combat' : isWalker ? 'Combat' : 'Combat'
  };

  return {
    vehicleType,
    typeLabel: vehicleType.charAt(0).toUpperCase() + vehicleType.slice(1),
    isStarship: isStarship || isCapital,
    isCapitalShip: isCapital,
    isWalker,
    isSpeeder,
    isGroundVehicle: isGround,
    isStation,
    supportsHyperdrive: hasHyperdrive,
    supportsBackupHyperdrive: hasBackupHyperdrive,
    supportsShields: hasShields,
    supportsStarshipManeuvers: isStarship || isCapital,
    supportsShipyard: isStarship || isCapital || isWalker || isSpeeder || isGround,
    supportsOperationsTab: isStarship || isCapital || isWalker || isGround,
    supportsManeuversTab: isStarship || isCapital,
    supportsTurnPhase: isStarship || isCapital,
    supportsPowerRouting: isCapital,
    supportsSubsystems: isCapital,
    supportsCrewCommandPanel: isCapital,
    labels,
    cssClass: `swse-vehicle-type-${vehicleType}`
  };
}

function buildVehicleResourceStrip(actor, panels, typeFlags, parsedCargo) {
  const printed=actor?.flags?.['foundryvtt-swse']?.universalVehicleSource?.source;
  const canonicalSR = printed?.recordType === 'vehicle-source-entry' ? describeShield(
    getVehicleRuntimeProjection(actor).published, actor?.system?.shields) : null;
  const unknownPublishedSR = canonicalSR ? canonicalSR.max === null && canonicalSR.state !== 'explicit-zero' : false;
  const hp = panels.hpConditionPanel?.hp ?? {};
  const hpPercent = Math.max(0, Math.min(100, safeNumber(hp.percent, 0)));
  const shieldState = resolveVehicleShieldState(actor?.system ?? {});
  const srValue = shieldState.value;
  const srMax = shieldState.max;
  const ep = panels.powerSummaryPanel ?? null;
  const crew = panels.crewSummaryPanel ?? {};
  const cargo = panels.cargoSummaryPanel ?? {};
  const condition = panels.hpConditionPanel?.condition ?? {};

  return {
    entries: [
      { key: 'hull', label: 'Hull', value: `${hp.value ?? 0} / ${hp.max ?? 0}`, bar: hpPercent, tone: hpPercent <= 25 ? 'critical' : hpPercent <= 50 ? 'warning' : 'normal' },
      { key: 'sr', label: 'SR', value: unknownPublishedSR ? 'Unknown' : canonicalSR?.state === 'explicit-zero' ? '0 (printed)' : (canonicalSR ? `${canonicalSR.current} / ${canonicalSR.max}` : srMax ? `${srValue} / ${srMax}` : shieldState.hasShield ? 'Source Needed' : '0'), bar: unknownPublishedSR ? 0 : srMax ? Math.round((srValue / srMax) * 100) : 0, tone: unknownPublishedSR ? 'warning' : srMax ? (srValue <= 0 ? 'neutral' : 'normal') : shieldState.hasShield ? 'warning' : 'neutral' },
      { key: 'ep', label: 'Power', value: ep ? `${ep.available} / ${ep.budget}` : 'Not active', bar: ep ? Math.min(100, Math.max(0, 100 - safeNumber(ep.percentAllocated, 0))) : 0, tone: ep?.overAllocated ? 'critical' : ep ? 'normal' : 'neutral', badge: ep?.enabled === false ? 'RULE OFF' : null },
      { key: 'crew', label: 'Crew', value: `${crew.filledSlots ?? 0} staffed · ${crew.totalSlots ?? '?'} crew`, bar: null, tone: crew.filledSlots ? 'normal' : 'warning' },
      { key: 'cargo', label: typeFlags.labels.cargo, value: parsedCargo?.known ? parsedCargo.display : (parsedCargo?.raw ? parsedCargo.display : SOURCE_UNKNOWN), bar: Math.max(0, Math.min(100, safeNumber(cargo.percentUsed, 0))), tone: cargo.state === 'over' ? 'critical' : cargo.state === 'near' ? 'warning' : 'normal' },
      { key: 'condition', label: 'Condition', value: condition.label || 'Operational', bar: null, tone: condition.severity || 'normal' }
    ].map((entry) => {
      // A bar is present whenever the resource has one, independent of its value: 0% must render an empty track, not vanish.
      const hasBar = entry.bar !== null && entry.bar !== undefined && Number.isFinite(Number(entry.bar));
      return { ...entry, hasBar, bar: hasBar ? Math.max(0, Math.min(100, Number(entry.bar))) : null };
    })
  };
}

function buildVehicleConceptTabs(typeFlags, editable) {
  const tabs = [
    { key: 'overview', label: typeFlags.labels.overview, active: true, visible: true },
    { key: 'stats', label: typeFlags.labels.stats, visible: true },
    { key: 'crew', label: typeFlags.labels.crew, visible: true },
    { key: 'cargo', label: typeFlags.labels.cargo, visible: true },
    { key: 'maneuvers', label: typeFlags.labels.maneuvers, visible: !!typeFlags.supportsManeuversTab },
    { key: 'operations', label: typeFlags.labels.operations, visible: !!typeFlags.supportsOperationsTab }
  ];
  if (editable) tabs.push({ key: 'edit', label: 'Edit', visible: true, gm: true });
  return tabs.filter((tab) => tab.visible);
}


function buildVehicleEditContext(actor, options = {}) {
  const system = actor?.system ?? {};
  const derived = system.derived ?? {};
  const identity = derived.identity ?? {};
  const hp = system.hp ?? system.hull ?? {};
  const shields = resolveVehicleShieldState(system);
  return {
    identity: {
      model: vehicleModelName(system, actor, options.sourceModelName),
      category: identity.category || system.category || '',
      type: identity.typeLabel || system.type || '',
      size: identity.sizeLabel || system.size || ''
    },
    details: {
      challengeLevel: system.challengeLevel ?? system.cl ?? '',
      cost: typeof system.cost === 'object' ? JSON.stringify(system.cost) : (system.cost ?? ''),
      availability: system.availability ?? '',
      cover: system.cover ?? ''
    },
    hull: { value: safeNumber(hp.value, 0), max: safeNumber(hp.max, 0) },
    shields: { value: safeNumber(shields.value, 0), max: safeNumber(shields.max, 0), sr: shields.max || system.shieldRating || '' },
    defenses: {
      reflex: system.reflexDefense ?? derived.defenses?.ref?.total ?? '',
      fortitude: system.fortitudeDefense ?? derived.defenses?.fort?.total ?? '',
      will: system.willDefense ?? derived.defenses?.will?.total ?? '',
      flatFooted: system.flatFooted ?? derived.defenses?.flatFooted?.total ?? '',
      damageThreshold: system.damageThreshold ?? derived.damage?.threshold ?? '',
      armorBonus: system.armorBonus ?? '',
      damageReduction: system.damageReduction ?? derived.damage?.reduction ?? '',
      initiative: system.initiative ?? '',
      baseAttackBonus: system.baseAttackBonus ?? ''
    },
    movement: {
      speed: system.speed ?? '',
      starshipSpeed: system.starshipSpeed ?? '',
      characterScaleSpeed: system.characterScaleSpeed ?? '',
      starshipScaleSpeed: system.starshipScaleSpeed ?? '',
      characterScaleSpeedLabel: system.characterScaleSpeedLabel ?? system.speed ?? '',
      starshipScaleSpeedLabel: system.starshipScaleSpeedLabel ?? system.starshipSpeed ?? '',
      characterScaleMovementMode: system.characterScaleMovementMode ?? '',
      starshipScaleMovementMode: system.starshipScaleMovementMode ?? '',
      characterScaleFightingSpace: system.characterScaleFightingSpace ?? '',
      starshipScaleFightingSpace: system.starshipScaleFightingSpace ?? '',
      maxVelocity: system.maxVelocity ?? '',
      maxVelocityKmh: system.maxVelocityKmh ?? '',
      raw: system.vehicleMovementRaw ?? '',
      status: system.vehicleMovementStatus ?? '',
      maneuver: system.maneuver ?? ''
    },
    crew: {
      crew: typeof system.crew === 'string' ? system.crew : JSON.stringify(system.crew ?? ''),
      crewQuality: system.crewQuality ?? system.crew?.quality ?? '',
      passengers: system.passengers ?? '',
      cargo: system.cargo ?? '',
      payload: system.payload ?? ''
    },
    weapons: safeArray(system.weapons).map((weapon, index) => ({
      index,
      name: weapon?.name ?? '',
      arc: weapon?.arc ?? 'unknown',
      bonus: weapon?.bonus ?? weapon?.attackBonus ?? null,
      damage: weapon?.damage ?? weapon?.damageFormula ?? '',
      range: weapon?.range ?? 'Close',
      fireControl: weapon?.fireControl ?? '',
      notes: weapon?.notes ?? ''
    }))
  };
}

function buildVehicleAnnotationBar(typeFlags) {
  return {
    visible: true,
    chips: [
      { label: `Type: ${typeFlags.typeLabel}` },
      { label: `Maneuvers: ${typeFlags.supportsManeuversTab ? 'shown' : 'hidden'}` },
      { label: `Operations: ${typeFlags.supportsOperationsTab ? 'shown' : 'hidden'}` },
      { label: `Hyperdrive: ${typeFlags.supportsHyperdrive ? 'yes' : 'no'}` },
      { label: `Shields: ${typeFlags.supportsShields ? 'yes' : 'no'}` }
    ]
  };
}

const VEHICLE_ABILITY_KEYS = new Set(['str', 'dex', 'int', 'wis', 'cha']);

function buildVehicleAbilitiesPanel(actor) {
  const panelBuilder = new PanelContextBuilder(actor, { isEditable: actor?.isOwner === true });
  const basePanel = panelBuilder.buildAbilitiesPanel();
  const abilities = safeArray(basePanel?.abilities).filter((ability) => VEHICLE_ABILITY_KEYS.has(ability?.key));
  return {
    ...basePanel,
    abilities,
    canEdit: actor?.isOwner === true
  };
}

/**
 * Build vehicle header summary panel.
 *
 * @param {Actor} actor
 * @returns {Object}
 */
export function buildVehicleHeaderSummaryPanel(actor, options = {}) {
  const system = actor?.system ?? {};
  const derived = system.derived ?? {};
  const identity = derived.identity ?? {};

  const tags = [];

  for (const tag of safeArray(system.tags)) {
    if (!tag) continue;
    tags.push({
      label: String(tag),
      tone: 'neutral'
    });
  }

  const hp = derived.hp ?? {};
  if (hp.critical) {
    tags.push({
      label: 'Critical',
      tone: 'critical'
    });
  } else if (hp.warning) {
    tags.push({
      label: 'Damaged',
      tone: 'warning'
    });
  }

  return {
    title: null,
    name: actor?.name || 'Unnamed Vehicle',
    model: vehicleModelName(system, actor, options.sourceModelName),
    typeLabel: identity.typeLabel || 'Vehicle',
    sizeLabel: identity.sizeLabel || 'Medium',
    category: identity.category || system.category || 'Vehicle',
    tags
  };
}

/**
 * Build vehicle defenses panel.
 *
 * @param {Actor} actor
 * @returns {Object|null}
 */
export function buildVehicleDefensesPanel(actor) {
  const system = actor?.system ?? {};
  const derived = system.derived ?? {};
  const defenses = derived.defenses ?? {};

  const refTotal = safeVehicleNumber(system.reflexDefense, system.defenses?.reflex?.total, system.defenses?.reflex, defenses.ref?.total, defenses.reflex?.total, 10);
  const fortTotal = safeVehicleNumber(system.fortitudeDefense, system.defenses?.fortitude?.total, system.defenses?.fortitude, defenses.fort?.total, defenses.fortitude?.total, 10);
  const willTotal = safeVehicleNumber(system.willDefense, system.defenses?.will?.total, system.defenses?.will, defenses.will?.total, 10);
  const flatTotal = safeVehicleNumber(system.flatFooted, system.flatFootedDefense, system.defenses?.flatFooted?.total, system.defenses?.flatFooted, defenses.flatFooted?.total, refTotal);

  const defenseArray = [
    { key: 'ref', label: 'Reflex', base: defenses.ref?.base ?? 10, total: refTotal, adjustment: refTotal - 10, stateBonus: defenses.ref?.stateBonus ?? 0 },
    { key: 'fort', label: 'Fortitude', base: defenses.fort?.base ?? 10, total: fortTotal, adjustment: fortTotal - 10, stateBonus: defenses.fort?.stateBonus ?? 0 },
    { key: 'will', label: 'Will', base: defenses.will?.base ?? 10, total: willTotal, adjustment: willTotal - 10, stateBonus: defenses.will?.stateBonus ?? 0 },
    { key: 'flatFooted', label: 'Flat-Footed', base: defenses.flatFooted?.base ?? 10, total: flatTotal, adjustment: flatTotal - 10, stateBonus: defenses.flatFooted?.stateBonus ?? 0 }
  ];

  return {
    title: 'Defenses',
    defenses: defenseArray,
    damageThreshold: safeVehicleNumber(system.damageThreshold, derived.damage?.threshold, 10)
  };
}

/**
 * Build vehicle HP and condition panel.
 *
 * @param {Actor} actor
 * @returns {Object}
 */
export function buildVehicleHpConditionPanel(actor) {
  const system = actor?.system ?? {};
  const derived = system.derived ?? {};
  const derivedHp = derived.hp ?? {};
  const hull = system.hp ?? system.hull ?? {};
  const hullValue = safeVehicleNumber(hull.value, derivedHp.value, 0);
  const hullMax = Math.max(1, safeVehicleNumber(hull.max, derivedHp.max, 1));
  const hp = {
    value: hullValue,
    max: hullMax,
    temp: safeVehicleNumber(hull.temp, derivedHp.temp, 0),
    percent: Math.max(0, Math.min(100, (hullValue / hullMax) * 100)),
    warning: hullValue / hullMax <= 0.5 && hullValue / hullMax > 0.25,
    critical: hullValue / hullMax <= 0.25
  };
  const damage = derived.damage ?? {};
  const conditionTrack = system.conditionTrack ?? { current: 0, penalty: 0 };

  const conditionLabels = {
    0: 'Operational',
    1: 'Wounded',
    2: 'Disabled',
    3: 'Incapacitated'
  };

  const conditionSeverities = {
    0: 'normal',
    1: 'warning',
    2: 'critical',
    3: 'destroyed'
  };

  const conditionCurrent = Math.min(3, Math.max(0, safeNumber(conditionTrack.current, 0)));

  return {
    title: 'Hull Integrity',
    hp: {
      value: safeNumber(hp.value, 0),
      max: safeNumber(hp.max, 1),
      temp: safeNumber(hp.temp, 0),
      percent: safeNumber(hp.percent, 0)
    },
    damageThreshold: safeVehicleNumber(system.damageThreshold, damage.threshold, 10),
    damageReduction: safeVehicleNumber(system.damageReduction, damage.reduction, 0),
    warning: Boolean(hp.warning),
    critical: Boolean(hp.critical),
    condition: {
      label: conditionLabels[conditionCurrent] || 'Unknown',
      severity: conditionSeverities[conditionCurrent] || 'normal',
      step: conditionCurrent,
      penalty: safeNumber(conditionTrack.penalty, 0)
    }
  };
}

/**
 * Build vehicle weapon mounts panel.
 *
 * @param {Actor} actor
 * @returns {Object|null}
 */
export function buildVehicleWeaponMountPanel(actor) {
  const system = actor?.system ?? {};
  const mounts = [];
  const items = safeArray(actor?.items);
  const editable = actor?.isOwner === true;

  const embeddedWeapons = items.filter((item) => ['weapon', 'vehicle-weapon', 'vehicleWeapon', 'vehicleWeaponRange'].includes(item?.type));

  for (const weapon of embeddedWeapons) {
    const itemSystem = weapon?.system ?? {};
    const vehicleMount = itemSystem.vehicleMount ?? {};
    mounts.push(normalizeVehicleWeaponEntry({
      id: weapon.id,
      name: weapon?.name,
      arc: vehicleMount.arc || itemSystem.arc,
      linkedGroup: vehicleMount.linkedGroup,
      fireControl: vehicleMount.fireControl || itemSystem.fireControl,
      bonus: itemSystem.bonus || itemSystem.attackBonus || itemSystem.attack?.bonus,
      damage: itemSystem.damage || itemSystem.damageFormula || itemSystem.combat?.damage?.dice,
      range: itemSystem.range,
      notes: itemSystem.notes,
      rawSource: vehicleMount.rawSource,
      parseConfidence: vehicleMount.parseConfidence || 'structured',
      crewRole: vehicleMount.crewRole || 'gunner',
      operatorStation: vehicleMount.operatorStation || null
    }, mounts.length, 'item'));
    mounts[mounts.length - 1].certifiedOperatorRole = sealedOperatorRoleForWeapon(actor, weapon);
  }

  if (Array.isArray(system.weapons)) {
    for (let i = 0; i < system.weapons.length; i += 1) {
      const weapon = system.weapons[i];
      if (!weapon || !weapon.name) continue;
      mounts.push(normalizeVehicleWeaponEntry(weapon, i, 'system'));
    }
  }

  if (mounts.length === 0) {
    return null;
  }

  // Phase 7: resolve each mount's actual operator station against the
  // vehicle's real (multi-gunner/custom-aware) station set, instead of the
  // pre-Phase-7 assumption that a weapon's crewRole IS a station identity.
  // A mount only gets a Fire button when resolution actually succeeds
  // (explicit mapping, or exactly one station of that role) — an ambiguous
  // or broken mapping gets a station-select control instead, never a guess.
  const stations = resolveVehicleCrewStations({ system, weapons: { count: countGunnerRoleWeapons(actor) } }).stations;
  const stationOptions = stations.map((station) => ({ key: station.storageKey, label: station.label }));

  for (const mount of mounts) {
    const resolution = resolveWeaponOperatorStation({
      stations,
      role: mount.crewRole || 'gunner',
      explicitStationKey: mount.explicitOperatorStation || null,
      certifiedOperatorRole: mount.certifiedOperatorRole
    });
    mount.operatorForbidden = resolution.source === 'forbidden';
    mount.operatorStationKey = resolution.stationKey;
    mount.operatorSource = resolution.source;
    mount.operatorReason = resolution.reason || null;
    mount.operatorCandidates = resolution.candidates || [];
    mount.operatorResolved = resolution.stationKey !== null;
    mount.operatorAmbiguous = resolution.source === 'ambiguous';
    mount.operatorBroken = resolution.source === 'broken';
    mount.operatorUnmapped = resolution.source === 'unmapped';
    // Display-only operator status from the same crew authority the router uses (never stored on the weapon).
    const occupant = resolution.stationKey ? system.crewPositions?.[resolution.stationKey] : null;
    const occupantName = occupant ? safeString(occupant?.name ?? (typeof occupant === 'string' ? occupant : occupant?.uuid ?? occupant?.id), '') : '';
    const stationLabel = stations.find((st) => st.storageKey === resolution.stationKey)?.label ?? null;
    mount.operatorStationLabel = stationLabel;
    mount.operatorOccupantName = occupantName || null;
    mount.operatorStatus = mount.operatorForbidden ? 'forbidden' : mount.operatorBroken ? 'broken' : mount.operatorAmbiguous ? 'ambiguous' : mount.operatorUnmapped ? 'unmapped'
      : occupantName ? 'assigned' : 'abstract-crew';
    mount.gunner = occupantName || (stationLabel ? `${stationLabel} (abstract crew)` : null);
    // UI-06: read-only readiness from facts ALREADY resolved above. It never claims the weapon can fire: ammunition, certification,
    // range and target checks run in the attack preflight when Fire is pressed (that authority is unchanged).
    mount.readiness = mount.operatorForbidden ? { state: 'blocked', label: 'Station not allowed', reason: resolution.reason }
      : mount.operatorBroken ? { state: 'blocked', label: 'Crew reference invalid', reason: 'The mapped station no longer exists. Pick a station for this weapon.' }
      : (mount.operatorAmbiguous || mount.operatorUnmapped) ? { state: 'needs-station', label: 'Needs a station', reason: 'Choose which station operates this weapon.' }
      : occupantName ? { state: 'staffed', label: `Operator: ${occupantName}`, reason: 'Ammunition, range and target are checked when you fire.' }
      : { state: 'abstract', label: 'Abstract crew', reason: 'Crew Quality fires this weapon until a crew actor is assigned.' };
    // Precompute `selected` per option rather than relying on a template
    // `eq` helper (only conditionally registered elsewhere in this
    // codebase) to mark the current explicit mapping.
    mount.stationOptions = stationOptions.filter((option) => stationCanOperateMount(option, mount.certifiedOperatorRole)).map((option) => ({
      ...option,
      selected: option.key === mount.explicitOperatorStation
    }));
    mount.editable = editable;
    mount.actions = (mount.operatorResolved && mount.fireAction)
      ? [{ ...mount.fireAction, stationKey: resolution.stationKey }]
      : [];
    delete mount.fireAction;
  }

  return {
    title: 'Weapon Mounts',
    mounts
  };
}

/**
 * Build vehicle crew summary panel.
 *
 * @param {Actor} actor
 * @returns {Object}
 */
export function buildVehicleCrewSummaryPanel(actor) {
  const system = actor?.system ?? {};
  const crewPositions = system.crewPositions ?? {};
  const ownedActors = safeArray(system.ownedActors);
  const crewQuality = typeof system.crew === 'object' ? (system.crew?.quality || system.crewQuality || 'normal') : (system.crewQuality || 'normal');

  const positionValues = Object.values(crewPositions || {});
  const filledFromPositions = positionValues.filter((entry) => {
    if (!entry) return false;
    if (typeof entry === 'string') return !!entry;
    return !!(entry.uuid || entry.id || entry.actorId || entry.name);
  }).length;
  const filledSlots = filledFromPositions || ownedActors.filter((entry) => entry && (entry.id || entry.uuid || entry.name)).length;

  const crewRaw = system.crew;
  // Unknown complement stays null; it is never defaulted to a plausible 6.
  let totalSlots = null;
  if (crewRaw && typeof crewRaw === 'object') totalSlots = Number.isFinite(Number(crewRaw.total)) ? Number(crewRaw.total) : null;
  else {
    const match = safeString(crewRaw).match(/(\d+)/);
    totalSlots = match ? safeNumber(match[1], null) : (Object.keys(crewPositions || {}).length || null);
  }

  return {
    title: 'Crew',
    filledSlots,
    totalSlots,
    totalKnown: totalSlots !== null,
    quality: crewQuality,
    passengers: system.passengers ? `${system.passengers} passengers` : 'No passengers'
  };
}

/**
 * Build vehicle crew assignment panel.
 *
 * @param {Actor} actor
 * @returns {Object}
 */
/** The assigned crew actor's own turn state during combat (display only); null when out of combat or unresolvable. */
function crewActionBudget(crewRef) {
  try {
    const combat = globalThis.game?.combat;
    const id = crewRef?.id ?? (typeof crewRef?.uuid === 'string' && crewRef.uuid.startsWith('Actor.') ? crewRef.uuid.slice(6) : null);
    const crewActor = id ? globalThis.game?.actors?.get?.(id) : null;
    if (!combat || !crewActor) return null;
    // Only for actors actually in this combat: otherwise getTurnState would report a fresh, meaningless budget.
    const inCombat = Array.from(combat.combatants ?? []).some((c) => c?.actorId === crewActor.id || c?.actor?.id === crewActor.id);
    if (!inCombat) return null;
    return describeActionBudget(ActionEconomyPersistence.getTurnState(crewActor, combat.id));
  } catch (_err) { return null; }
}

export function buildVehicleCrewAssignmentPanel(actor) {
  const system = actor?.system ?? {};
  const weaponCount = countGunnerRoleWeapons(actor);
  // Only vehicle owners can assign/remove crew (VehicleCrewAssignmentService
  // enforces this too) — non-owners get a read-only panel: no mutation
  // buttons, no interactive drop target.
  const editable = actor?.isOwner === true;

  // Single authoritative station descriptor source (crew-resolver.js) — see
  // docs/audits/vehicle-crew-assignment-phase-6.md "Unify the station
  // model". This panel used to hard-code its own independent 6-station
  // array; that meant multi-gunner (gunner-2, gunner-3, ...) and custom
  // (system.stations) stations were resolvable elsewhere in the codebase
  // but never rendered or assignable on the actual sheet.
  const resolved = resolveVehicleCrewStations({ system, weapons: { count: weaponCount } });

  const stations = resolved.stations.map((station) => {
    const crew = station.crew;
    const occupied = station.assigned;
    // STATION_SKILLS in crew-skill-router.js is keyed by role (pilot,
    // copilot, gunner, ...), not by station identity, so gunner-2/gunner-3
    // share the same non-weapon skill action set as gunner.
    //
    // Phase 6 flagged, and Phase 7 (vehicle-crew-runtime-and-ux-phase-7)
    // resolves: STATION_SKILLS' 'attack' entry (pilot/gunner "Fire Weapon")
    // has no weaponId here — this panel only knows the station, not which
    // specific weapon to fire, so it could never do more than warn "no
    // weapon found". The weapon-mount panel (buildVehicleWeaponMountPanel,
    // below) is the correct, sole Fire-weapon affordance — every mount row
    // there is built with a concrete weaponId. The crew-assignment panel
    // therefore only surfaces non-weapon station duties (Maneuver, Aid
    // Pilot, Mechanics, Use Computer, Knowledge (Tactics), Persuasion).
    const actions = getStationSkillActions(station.role)
      .filter((action) => action.key !== 'attack')
      .map((action) => ({
        ...action,
        ...describeCrewAction(station.role, action.use),
        stationKey: station.key,
        disabled: false
      }));

    return {
      key: station.key,
      storageKey: station.storageKey,
      role: station.role,
      label: station.label,
      custom: station.custom,
      required: station.required,
      occupied,
      editable,
      dropzone: editable,
      occupantName: occupied ? safeString(crew?.name ?? crew?.uuid ?? crew?.id, 'Assigned Crew') : 'Unassigned',
      occupantId: crew?.id ?? null,
      actionBudget: occupied ? crewActionBudget(crew) : null,
      occupantUuid: crew?.uuid ?? null,
      notes: occupied ? 'Assigned crew actor controls this station.' : 'Fallback crew quality applies until a crew actor is assigned.',
      actions
    };
  });

  return {
    title: 'Crew Stations',
    editable,
    stations
  };
}

const CUSTOM_STATION_ROLE_OPTIONS = [
  { key: 'custom', label: 'Custom (organizational only)' },
  { key: 'gunner', label: 'Gunner' },
  { key: 'engineer', label: 'Engineer' },
  { key: 'shields', label: 'Shields' },
  { key: 'commander', label: 'Commander' },
  { key: 'communications', label: 'Communications' },
  { key: 'sensor', label: 'Sensor' }
];

/**
 * Build the narrow custom-station management panel (Phase 7): create,
 * rename, re-role, re-describe, reorder, and remove system.stations
 * records. Separate from buildVehicleCrewAssignmentPanel (which only
 * displays/assigns whatever stations already exist) — this panel is the
 * authoring surface, shown only to editable owners.
 *
 * @param {Actor} actor
 * @returns {Object}
 */
export function buildVehicleCustomStationEditorPanel(actor) {
  const editable = actor?.isOwner === true;
  const crewPositions = actor?.system?.crewPositions ?? {};
  const records = Array.isArray(actor?.system?.stations) ? actor.system.stations : [];

  const stations = records
    .slice()
    .sort((a, b) => safeNumber(a?.order, 0) - safeNumber(b?.order, 0))
    .map((record, position) => {
      const current = crewPositions?.[record?.key];
      const occupied = Boolean(current && (typeof current === 'string' ? current : (current.uuid || current.id || current.name)));
      const occupantName = occupied ? safeString(typeof current === 'string' ? current : (current.name ?? current.uuid ?? current.id), 'Assigned Crew') : null;
      const role = safeString(record?.role, 'custom');
      return {
        id: record?.id ?? null,
        key: record?.key ?? null,
        label: safeString(record?.label, 'Station'),
        role,
        // Precomputed per-station role options with `selected` already
        // resolved — avoids depending on a template `eq` helper that is
        // only conditionally registered elsewhere in this codebase.
        roleOptions: CUSTOM_STATION_ROLE_OPTIONS.map((option) => ({ ...option, selected: option.key === role })),
        description: safeString(record?.description, ''),
        occupied,
        occupantName,
        isFirst: position === 0,
        isLast: position === records.length - 1
      };
    });

  return {
    title: 'Custom Stations',
    editable,
    hasStations: stations.length > 0,
    stations,
    roleOptions: CUSTOM_STATION_ROLE_OPTIONS
  };
}

/**
 * Build vehicle subsystem detail panel.
 *
 * @param {Actor} actor
 * @param {Object|null} subsystemData
 * @param {Object|null} subsystemPenalties
 * @returns {Object|null}
 */
export function buildVehicleSubsystemDetailPanel(actor, subsystemData, subsystemPenalties) {
  if (!subsystemData) {
    return null;
  }

  const subsystemTypes = ['engines', 'weapons', 'shields', 'sensors', 'comms', 'lifeSupport'];
  const subsystems = subsystemTypes.map((type) => {
    const tier = subsystemData[type]?.tier ?? 'normal';
    const penalty = subsystemPenalties?.[type];
    const penaltyText = penalty?.description ?? null;

    return {
      key: type,
      label: type.charAt(0).toUpperCase() + type.slice(1),
      tier,
      statusLabel: tier.charAt(0).toUpperCase() + tier.slice(1),
      penaltyText,
      detailLines: penaltyText ? [penaltyText] : [],
      canRepair: tier !== 'destroyed'
    };
  });

  const penalties = [];
  if (subsystemPenalties && typeof subsystemPenalties === 'object') {
    for (const penalty of Object.values(subsystemPenalties)) {
      if (penalty?.description) penalties.push(penalty.description);
    }
  }

  const aggregatePenaltyText = penalties.length > 0 ? penalties.join('; ') : null;

  return {
    title: 'Subsystems',
    subsystems,
    aggregatePenaltyText
  };
}

/**
 * Build vehicle shield management panel.
 *
 * @param {Actor} actor
 * @param {Object|null} shieldZones
 * @returns {Object|null}
 */
export function buildVehicleShieldManagementPanel(actor, shieldZones) {
  if (!shieldZones || typeof shieldZones !== 'object') {
    return null;
  }

  const zoneKeys = ['fore', 'aft', 'port', 'starboard'];
  const max = safeNumber(shieldZones.max, 100);

  const zones = zoneKeys.map((key) => {
    const value = safeNumber(shieldZones[key], 0);
    const state = value <= max * 0.25 ? 'low' : value <= max * 0.5 ? 'moderate' : 'normal';

    return {
      key,
      label: key.charAt(0).toUpperCase() + key.slice(1),
      value,
      state
    };
  });

  const total = zones.reduce((sum, zone) => sum + zone.value, 0);
  const rechargeRate = safeNumber(shieldZones.rechargeRate, 0);

  return {
    title: 'Shield Zones',
    zones,
    total,
    max,
    rechargeRate,
    notes: []
  };
}

/**
 * Build vehicle power summary panel.
 *
 * @param {Actor} actor
 * @param {Object|null} powerData
 * @returns {Object}
 */
export function buildVehiclePowerSummaryPanel(actor, powerData) {
  // No power rule context means no power panel; there are no invented 350/250/600 defaults.
  if (!powerData) return null;
  const available = safeNumber(powerData.available, 0);
  const allocated = safeNumber(powerData.allocated, 0);
  const budget = safeNumber(powerData.budget, 0);
  const overAllocated = allocated > budget;

  const subsystemLoads = [];
  if (Array.isArray(powerData?.subsystemLoads)) {
    subsystemLoads.push(...powerData.subsystemLoads);
  }

  return {
    title: 'Power',
    enabled: powerData?.enabled !== false,
    available,
    allocated,
    budget,
    percentAllocated: budget > 0 ? Math.round((allocated / budget) * 100) : 0,
    overAllocated,
    subsystemLoads
  };
}

/**
 * Build vehicle cargo summary panel.
 *
 * @param {Actor} actor
 * @param {number} totalCargoWeight
 * @param {string} cargoState
 * @returns {Object}
 */
export function buildVehicleCargoSummaryPanel(actor, totalCargoWeight, cargoState) {
  const system = actor?.system ?? {};
  const parsed = parseCargoString(system.cargo);
  const cargoCapacity = safeNumber(parsed.kilograms, 0);
  const capacityKnown = parsed.known;
  const cargoWeight = safeNumber(totalCargoWeight, 0);
  const percentUsed = cargoCapacity > 0 ? (cargoWeight / cargoCapacity) * 100 : 0;
  const derivedState = cargoCapacity > 0
    ? cargoWeight > cargoCapacity * 1.1 ? 'over' : cargoWeight > cargoCapacity * 0.8 ? 'near' : 'normal'
    : capacityKnown ? (cargoState || 'normal') : 'unknown';

  return {
    title: 'Cargo',
    totalWeight: Math.round(cargoWeight * 100) / 100,
    capacityKnown,
    capacity: capacityKnown ? (parsed.value ?? Math.round(cargoCapacity * 100) / 100) : SOURCE_UNKNOWN,
    capacityUnit: parsed.unit || 'kg',
    capacityDisplay: parsed.display,
    percentUsed: Math.round(percentUsed),
    state: derivedState,
    stateLabel:
      derivedState === 'over'
        ? 'Over Capacity'
        : derivedState === 'near'
          ? 'Near Capacity'
          : parsed.known ? 'Normal' : 'Unparsed'
  };
}

/**
 * Build vehicle cargo manifest panel.
 *
 * @param {Actor} actor
 * @returns {Object}
 */
export function buildVehicleCargoManifestPanel(actor) {
  const items = safeArray(actor?.items);

  const cargoItems = items
    .filter((item) => item?.type === 'equipment')
    .map((item) => ({
      name: item.name || 'Unnamed Item',
      quantity: safeNumber(item.system?.quantity, 1),
      weight: safeNumber(item.system?.weight, 0),
      notes: item.system?.notes || null
    }));

  if (cargoItems.length === 0) {
    return {
      title: 'Cargo Manifest',
      items: [],
      emptyText: 'No cargo manifest entries.'
    };
  }

  return {
    title: 'Cargo Manifest',
    items: cargoItems,
    emptyText: null
  };
}

/**
 * Build pilot maneuver panel from rule context.
 *
 * @param {Object|null} pilotData
 * @returns {Object|null}
 */
function buildPilotManeuverPanel(pilotData) {
  if (!pilotData) return null;

  const currentKey = typeof pilotData.currentManeuver === 'string'
    ? pilotData.currentManeuver
    : pilotData.currentManeuver?.key || 'none';

  const maneuvers = [
    { key: 'none', label: 'Standard Flying', summary: 'No special vehicle modifiers.' },
    { key: 'evasive', label: 'Evasive Action', summary: '+2 Reflex Defense; -2 vehicle attacks.' },
    { key: 'attackRun', label: 'Attack Run', summary: '+2 vehicle attacks; -2 Reflex Defense.' },
    { key: 'allOut', label: 'All-Out Movement', summary: 'Double speed, no attacks, -2 Reflex Defense.' },
    { key: 'trick', label: 'Trick Maneuver', summary: 'Opposed Pilot check for tactical advantage.' }
  ].map((maneuver) => ({
    ...maneuver,
    active: maneuver.key === currentKey
  }));

  return {
    title: 'Pilot Maneuvers',
    enabled: pilotData?.enabled !== false,
    currentManeuver: maneuvers.find((m) => m.active) || maneuvers[0],
    maneuvers
  };
}

/**
 * Build commander order panel from rule context.
 *
 * @param {Object|null} commanderData
 * @returns {Object|null}
 */
function buildCommanderOrderPanel(commanderData) {
  if (!commanderData) return null;

  const currentKey = typeof commanderData.currentOrder === 'string'
    ? commanderData.currentOrder
    : commanderData.currentOrder?.key || 'none';

  const orders = [
    { key: 'none', label: 'No Orders', summary: 'Commander is not issuing a special order.' },
    { key: 'coordinateFire', label: 'Coordinate Fire', summary: 'All gunners gain an attack bonus this round.' },
    { key: 'inspire', label: 'Inspire Crew', summary: 'Crew gains a morale bonus to skill checks.' },
    { key: 'tacticalAdvantage', label: 'Tactical Advantage', summary: 'Grant one crew member additional tactical tempo.' },
    { key: 'battleAnalysis', label: 'Battle Analysis', summary: 'Analyze a target for tactical information.' }
  ].map((order) => ({
    ...order,
    active: order.key === currentKey
  }));

  return {
    title: 'Commander Orders',
    enabled: commanderData?.enabled !== false,
    currentOrder: orders.find((o) => o.active) || orders[0],
    orders
  };
}

/**
 * Build turn phase panel from rule context.
 *
 * @param {Object|null} turnPhaseData
 * @returns {Object|null}
 */
function buildTurnPhasePanel(turnPhaseData) {
  if (!turnPhaseData) return null;

  const turnState = turnPhaseData.turnState || {};
  const currentPhaseKey = String(turnState.currentPhase || 'initiative').toLowerCase();

  const phases = [
    { key: 'commander', label: 'Commander' },
    { key: 'pilot', label: 'Pilot' },
    { key: 'engineer', label: 'Engineer' },
    { key: 'shields', label: 'Shields' },
    { key: 'gunner', label: 'Gunners' },
    { key: 'cleanup', label: 'Cleanup' }
  ].map((phase, index, all) => {
    const active = phase.key === currentPhaseKey;
    const activeIndex = all.findIndex((entry) => entry.key === currentPhaseKey);
    const completed = activeIndex > -1 ? index < activeIndex : false;

    return {
      ...phase,
      active,
      completed
    };
  });

  const activePhase = phases.find((phase) => phase.active);

  return {
    title: 'Turn Status',
    enabled: turnPhaseData?.enabled !== false,
    currentPhase: activePhase?.label || turnState.currentPhase || 'Commander',
    phases,
    roundLabel: turnState.roundLabel || 'Vehicle Turn'
  };
}

function buildPublishedDefensesPanel(view, effective = null) {
  const d = view.defenses;
  const row = (key, label, fact) => ({ key, label, total: fact.display, known: fact.known });
  // Reflex in play = printed + certified installed effects (same authority as derived data and combat).
  const reflexDelta = effective?.contributions?.reflex?.delta ?? 0;
  const reflex = reflexDelta && d.reflex.known
    ? { ...row('ref', 'Reflex', { display: String(effective.reflex), known: true }), printed: d.reflex.display, modified: true }
    : row('ref', 'Reflex', d.reflex);
  return {
    title: reflexDelta ? 'Defenses (printed + certified modifications)' : 'Defenses (printed)',
    defenses: [
      reflex, row('fort', 'Fortitude', d.fortitude),
      row('flatFooted', 'Flat-Footed', d.flatFooted), row('armor', 'Armor Bonus', d.armorBonus)
    ],
    damageThreshold: d.damageThreshold.value
  };
}

function buildPublishedHpPanel(actor, view) {
  const max = view.hp.max;
  const value = Number.isFinite(view.hp.current) ? view.hp.current : 0;
  const ratio = max > 0 ? value / max : 0;
  const ct = actor?.system?.conditionTrack ?? { current: 0, penalty: 0 };
  const labels = ['Operational', 'Wounded', 'Disabled', 'Incapacitated'];
  const sev = ['normal', 'warning', 'critical', 'destroyed'];
  const step = Math.min(3, Math.max(0, safeNumber(ct.current, 0)));
  return {
    title: 'Hull Integrity',
    hp: { value, max, temp: 0, percent: Math.max(0, Math.min(100, ratio * 100)) },
    damageThreshold: view.defenses.damageThreshold.known ? view.defenses.damageThreshold.value : SOURCE_UNKNOWN,
    damageReduction: view.defenses.damageReduction.known ? view.defenses.damageReduction.value : SOURCE_UNKNOWN,
    warning: ratio <= 0.5 && ratio > 0.25, critical: ratio <= 0.25,
    condition: { label: labels[step], severity: sev[step], step, penalty: safeNumber(ct.penalty, 0) }
  };
}

/**
 * Main context builder for vehicle sheet.
 *
 * @param {Actor} actor
 * @param {Object} rawContext
 * @param {Object} options
 * @returns {Object}
 */
/**
 * Invalid published provenance: a read-only verification-failure display. No published statistics, derived values,
 * rule contexts, attacks or edit tabs are built from the failed source (see vehicle-sheet-content.hbs).
 */
export function buildInvalidVehicleSourceContext(actor, rawContext, options = {}) {
  return {
    ...(rawContext ?? {}),
    vehicleSourceInvalid: true,
    schemaView: buildVehicleSchemaViewModel(actor, { epTable: options.epTable ?? null, catalog: options.catalog ?? null, isGM: globalThis.game?.user?.isGM === true }),
    publicationView: null,
    vehiclePublication: null,
    sourceFactsReadOnly: true,
    vehicleTypeFlags: { cssClass: 'is-source-invalid', vehicleType: 'invalid', typeLabel: 'Verification failed' },
    vehicleConceptTabs: [],
    vehiclePanels: {}
  };
}

export function buildVehicleSheetContext(actor, rawContext, options = {}) {
  if (classifyVehicleActorRuntime(actor).kind === 'invalid-canonical')
    return buildInvalidVehicleSourceContext(actor, rawContext, options);
  const subsystemData = options.subsystemData || null;
  const subsystemPenalties = options.subsystemPenalties || null;
  const shieldZones = options.shieldZones || null;
  const powerData = options.powerData || null;
  const pilotData = options.pilotData || null;
  const commanderData = options.commanderData || null;
  const turnPhaseData = options.turnPhaseData || null;
  const totalCargoWeight = safeNumber(options.totalCargoWeight, 0);
  const cargoState = options.cargoState || 'normal';

  // One P0 selector is the source/current/installed authority. The sheet
  // may compose display labels but may never re-interpret source flags as
  // certified equipment or infer publication facts from mutable state.
  // An invalid-canonical Actor throws here; the sheet's caller surfaces that. The schema view model below
  // reports the same condition as an explicit state when asked directly (Asset Bay).
  const vehicleRuntimeProjection = getVehicleRuntimeProjection(actor);
  const published = vehicleRuntimeProjection?.published;
  const source = vehicleRuntimeProjection?.source;
  // Canonical Actors classify from the published category ONLY: the printed
  // type line, tags and legacy hyperdrive mirrors are not consulted.
  const vehicleTypeFlags = buildVehicleTypeFlags({
    ...(actor?.system ?? {}),
    ...(source ? { category: source.primaryCategory, type: '', tags: [] } : {})
  });
  const publicationView = source ? buildVehiclePublicationViewModel(actor, vehicleRuntimeProjection) : null;
  if (publicationView) {
    // effective: a certified hyperdrive installation makes a hull without one hyperdrive-capable
    vehicleTypeFlags.supportsHyperdrive = publicationView.hyperdrive.capability === 'equipped' || getEffectiveVehicleDerived(actor)?.hyperdrive?.fromInstallation === true;
    vehicleTypeFlags.supportsBackupHyperdrive = false;
  }
  const shieldFact = published?.defenses?.shield;
  const vehiclePublication = source ? {
    sourceKey: source.sourceEntryKey,
    book: source.book,
    page: source.page,
    printedType: actor?.flags?.['foundryvtt-swse']?.universalVehicleSource?.source?.publication?.printedTypeLine ?? '',
    shieldStatus: shieldFact?.state === 'unknown'
      ? 'SR unknown in published source'
      : shieldFact?.state === 'explicit-zero'
        ? 'Explicitly SR 0'
        : shieldFact?.state === 'conflicting' ? 'Published SR conflicting'
        : shieldFact?.state === 'conditional' ? 'Published SR conditional'
        : 'Published SR ' + shieldFact?.value,
    attackStatus: 'Printed attack groups are reference-only; installed weapon certification is shown per weapon under Operations.',
    attackGroupCount: published.attackGroups.length
  } : null;
  if (source) vehicleTypeFlags.supportsShields =
    (shieldFact?.state === 'known' && shieldFact?.value > 0) ||
    (getEffectiveVehicleDerived(actor)?.shieldMax > 0) ||
    (vehicleRuntimeProjection.current?.shields?.max > 0);
  const parsedCargo = parseCargoString(actor?.system?.cargo);
  const parsedSpeed = parseVehicleSpeed(actor?.system ?? {});

  const headerSummaryPanel = buildVehicleHeaderSummaryPanel(actor, { sourceModelName: options.sourceModelName });
  const effectiveDerived = publicationView ? getEffectiveVehicleDerived(actor) : null;
  const defensesPanel = publicationView ? buildPublishedDefensesPanel(publicationView, effectiveDerived) : buildVehicleDefensesPanel(actor);
  const hpConditionPanel = publicationView ? buildPublishedHpPanel(actor, publicationView) : buildVehicleHpConditionPanel(actor);
  const weaponMountPanel = attachAmmunitionShortcuts(buildVehicleWeaponMountPanel(actor), actor);
  const crewSummaryPanel = publicationView
    ? { title: 'Crew', ...buildPublishedCrewSummary(publicationView, actor?.system?.crewPositions) }
    : buildVehicleCrewSummaryPanel(actor);
  const crewAssignmentPanel = buildVehicleCrewAssignmentPanel(actor);
  const customStationEditorPanel = buildVehicleCustomStationEditorPanel(actor);
  const subsystemDetailPanel = buildVehicleSubsystemDetailPanel(actor, subsystemData, subsystemPenalties);
  // Directional shield zones only exist for a published, positive SR; unknown, conditional,
  // conflicting and explicit-zero SR vehicles show no zone panel (not a row of zeros).
  const shieldManagementPanel = publicationView && !publicationView.shield.editable
    ? null
    : buildVehicleShieldManagementPanel(actor, shieldZones);
  const powerSummaryPanel = buildVehiclePowerSummaryPanel(actor, powerData);
  const cargoSummaryPanel = buildVehicleCargoSummaryPanel(actor, totalCargoWeight, cargoState);
  const cargoManifestPanel = buildVehicleCargoManifestPanel(actor);
  const abilitiesPanel = buildVehicleAbilitiesPanel(actor);
  const abilities = safeArray(abilitiesPanel?.abilities);

  const pilotManeuverPanel = buildPilotManeuverPanel(pilotData);
  const commanderOrderPanel = buildCommanderOrderPanel(commanderData);
  const turnPhasePanel = buildTurnPhasePanel(turnPhaseData);
  const panelSet = {
    headerSummaryPanel,
    defensesPanel,
    hpConditionPanel,
    weaponMountPanel,
    crewSummaryPanel,
    crewAssignmentPanel,
    customStationEditorPanel,
    subsystemDetailPanel,
    shieldManagementPanel,
    powerSummaryPanel,
    cargoSummaryPanel,
    cargoManifestPanel,
    pilotManeuverPanel,
    commanderOrderPanel,
    turnPhasePanel
  };
  const vehicleResourceStrip = buildVehicleResourceStrip(actor, panelSet, vehicleTypeFlags, parsedCargo);
  const vehicleConceptTabs = buildVehicleConceptTabs(vehicleTypeFlags, rawContext?.editable ?? actor?.isOwner === true);
  const vehicleAnnotation = buildVehicleAnnotationBar(vehicleTypeFlags);
  const schemaView = buildVehicleSchemaViewModel(actor, { epTable: options.epTable ?? null, catalog: options.catalog ?? null, isGM: globalThis.game?.user?.isGM === true });
  let vehicleSystemsBrowser = null;
  let vehicleSystemsBrowserError = null;
  try { vehicleSystemsBrowser = buildVehicleSystemsBrowser({ actor, schema: schemaView, publication: publicationView, mountPanel: weaponMountPanel, canAct: actor?.isOwner === true || globalThis.game?.user?.isGM === true }); } catch (err) {
    // UI-17: a failed optional panel is distinguishable from an absent one. Logged with the vehicle id; players see a short notice, never a stack.
    vehicleSystemsBrowser = null;
    vehicleSystemsBrowserError = { code: 'VEHICLE_SYSTEMS_BROWSER_FAILED', message: String(err?.message ?? err) };
    try { console.warn(`SWSE | Vehicle sheet | systems browser failed for ${actor?.id ?? 'unknown'}: ${vehicleSystemsBrowserError.message}`); } catch (_e) { /* logging must never break the sheet */ }
  }

  return {
    vehicleTypeFlags,
    vehicleRuntimeProjection,
    vehiclePublication,
    publicationView,
    schemaView,
    // weapons + installed systems as one browse/inspect surface (classified by the existing weapon authority and the sealed installation ledger)
    vehicleSystemsBrowser,
    vehicleSystemsBrowserUnavailable: Boolean(vehicleSystemsBrowserError),
    vehicleResourceStrip,
    vehicleConceptTabs,
    vehicleAnnotation,
    parsedCargo,
    parsedSpeed: publicationView ? { ...parsedSpeed, modes: publicationView.movement } : parsedSpeed,
    editContext: buildVehicleEditContext(actor, { sourceModelName: options.sourceModelName }),
    sourceFactsReadOnly: Boolean(publicationView),
    abilitiesPanel,
    abilities,
    conceptLayout: {
      abilities,
      abilitiesTab: {
        entries: abilities
      }
    },
    vehiclePanels: panelSet,
    vehicleTabs: {
      overview: {
        headerSummaryPanel,
        defensesPanel,
        hpConditionPanel,
        crewSummaryPanel,
        cargoSummaryPanel,
        turnPhasePanel
      },
      weapons: {
        weaponMountPanel,
        pilotManeuverPanel
      },
      crew: {
        crewSummaryPanel,
        crewAssignmentPanel,
        customStationEditorPanel,
        commanderOrderPanel
      },
      systems: {
        subsystemDetailPanel,
        shieldManagementPanel,
        powerSummaryPanel
      },
      cargo: {
        cargoSummaryPanel,
        cargoManifestPanel
      }
    }
  };
}

export {
  buildPilotManeuverPanel,
  buildCommanderOrderPanel,
  buildTurnPhasePanel
};