/**
 * StoreSurfaceService — View-model builder for the Holopad Store surface.
 *
 * Caches SWSEStore instances per actor so _initialize() (inventory loading)
 * only runs once per session. Subsequent renders just call _prepareContext()
 * after reloading cart state from actor flags.
 */

import { buildVehicleAmmoSurfaceView } from '/systems/foundryvtt-swse/scripts/ui/shell/store-vehicle-ammo-surface.js';
import { resolveDroidSizePresentation, DROID_SIZE_UNRESOLVED_NOTICE } from '/systems/foundryvtt-swse/scripts/domain/droids/droid-size-presentation.js';
import { SWSELogger } from '/systems/foundryvtt-swse/scripts/utils/logger.js';
import { hydrateStoreListing } from '/systems/foundryvtt-swse/scripts/engine/store/store-catalog.js';
import { SettingsHelper } from '/systems/foundryvtt-swse/scripts/utils/settings-helper.js';
import { ThemeResolutionService } from '/systems/foundryvtt-swse/scripts/ui/theme/theme-resolution-service.js';
import {
  buildStoreNavigationModel,
  getVehicleChallengeBand,
  getVehicleChallengeBandLabel,
  getVehicleChallengeLevel,
  getVehicleSizeKey,
  getVehicleSizeLabel,
  getVehicleCrewGroup,
  getVehicleCrewGroupLabel,
  getVehiclePassengerGroup,
  getVehiclePassengerGroupLabel,
  getVehicleRoleDefinitionsForSubcategory,
  getVehicleRoleKey,
  getVehicleRoleLabel,
  getVehicleCargoGroup,
  getVehicleCargoGroupLabel,
  getVehicleHyperdriveKey,
  getVehicleWeaponsKey,
  getVehicleShieldsKey,
  getVehicleBooleanFeatureLabel,
  normalizeStoreFilterValue,
  storeItemCategoryKey,
  getStoreNavigationSubcategory,
  getStoreNavigationFamily,
  positiveCreditOrNull,
  resolveVehicleStoreCosts,
  vehiclePriceStatusLabel
} from '/systems/foundryvtt-swse/scripts/apps/store/store-shared.js';
import { getStoreCurrencySymbol } from '/systems/foundryvtt-swse/scripts/apps/store/store-description-resolver.js';

// Module-level cache: actorId → SWSEStore instance
const _instanceCache = new Map();
// actorId -> the one initialization promise for that actor; concurrent surface renders share it.
const _instanceInflight = new Map();
// Version increments on invalidation so a retired request cannot restore an obsolete store or error.
const _instanceVersion = new Map();
// actorId -> last initialization failure ({ code, cause }); cleared on success / retry. Failed instances are never cached.
const _initFailures = new Map();
// Browse-only (no purchaser) catalog instance key. Never an actor id; never persists a cart.
const BROWSE_KEY = '__browse__';

const STORE_SPLASH_COMPANIES = [
  ['Adarian government', 'ADG'], ['AestheTech Incorporated', 'ATI'], ['Arlen-Dempler Luxury Speeders', 'ADLS'],
  ['Aurodiseal', 'AUR'], ['Bakiska\'s', 'BAK'], ['Begamor Heavy Industry Group', 'BHIG'],
  ['Binary Star Realty', 'BSR'], ['Blackwater Systems', 'BWS'], ['Bolzi Design & Transmogrification', 'BDT'],
  ['Boonta Brand', 'BNT'], ['Bornaryn Trading', 'BTR'], ['Brodogon Consortium', 'BDG'],
  ['Commex', 'CMX'], ['Corazon Industries', 'CZI'], ['Corellian Masternav', 'CMNV'],
  ['Corellian Vehicle Reclamation', 'CVR'], ['Coronet Durasteel', 'CDS'], ['Coronet Ion Works', 'CIW'],
  ['Corsignis Property Alliance', 'CPA'], ['Cularin SpaceNav', 'CSN'], ['Cularin Trade Alliance', 'CTA'],
  ['Czerka Interstellar', 'CZK'], ['Daa Corporation', 'DAA'], ['Damask Holdings', 'DMK'],
  ['Dex Acquisitions', 'DEX'], ['Dieterschach', 'DTC'], ['Drekker Industries', 'DKI'],
  ['Drevin', 'DRV'], ['Drunk Droid', 'DRD'], ['Dynamet Corporation', 'DYN'],
  ['Everlasting Love Company', 'ELC'], ['Galactic Enlightenment Real Estate Group', 'GERE'], ['Galactic Gladiators', 'GGL'],
  ['Galactic Sustainability Institute', 'GSI'], ['GalaxSat', 'GXS'], ['General Trade Galactic', 'GTG'],
  ['Gonk-Stores Paradise Trading Inc.', 'GSPT'], ['Gowix Corporation', 'GWX'], ['HavaKing', 'HVK'],
  ['HealthiDrive', 'HDRV'], ['Hyrotii Assembly Services', 'HAS'], ['Jesa Corporation', 'JSA'],
  ['Jillion Bolts Company', 'JBC'], ['Joltin\'s Workshop', 'JWS'], ['Karrel Engineering', 'KRE'],
  ['Keshk Corporation', 'KSK'], ['Kiharaphor Engineering', 'KHE'], ['Kirr Ltd.', 'KIR'],
  ['Kornova Corp', 'KNV'], ['Kuat Photonics', 'KPH'], ['Land & Sky Corporation', 'LSC'],
  ['LiMerge Power', 'LMP'], ['Lucin Syndicate', 'LUC'], ['MadisCorp', 'MDC'],
  ['Mandellian Corporation', 'MND'], ['Mehrak Corporation', 'MHK'], ['Mikar Music', 'MKR'],
  ['Mon Calamari Commercial Expeditionary Service', 'MCCES'], ['Monchantics', 'MONC'], ['Moriales Systems', 'MRS'],
  ['Multycorp', 'MLT'], ['Naos III Mercantile', 'N3M'], ['Nav Guild', 'NVG'],
  ['Nessin Courier and Cargo', 'NCC'], ['New Cov Biomolecule Company', 'NCB'], ['North River Freight core engineering department', 'NRF'],
  ['North River Group', 'NRG'], ['Nova Orion Industries', 'NOI'], ['Ocanis Gas', 'OCG'],
  ['Olin and Lands', 'OAL'], ['Orfa Olfactory Corporation', 'OOC'], ['Outer Rim Supply Co.', 'ORSC'],
  ['Pakkerd Racing', 'PKR'], ['Piccatech Ltd.', 'PCT'], ['Planet Dreams Incorporated', 'PDI'],
  ['Pontilo Foundation', 'PNF'], ['Pricon Metals', 'PCM'], ['Pulsar Supertanker', 'PST'],
  ['Quagga\'s Garage', 'QGG'], ['Qulun', 'QLN'], ['Raxlo Corporation', 'RXL'],
  ['Reclamation Services Inc.', 'RSI'], ['Repair Rack', 'RRK'], ['Rim Excursions Inc.', 'REX'],
  ['Roskom Mechanized Systems', 'RMS'], ['Rouge Beauty Company', 'RBC'], ['Sacul Industries Group', 'SIG'],
  ['Saiy Engineering Workshop', 'SEW'], ['San Tekka conglomerate', 'STC'], ['Santhe/Sienar Fleet Technologies', 'SSFT'],
  ['Second Mistake Enterprises', 'SME'], ['SecuriCase', 'SEC'], ['Seinar Corporation', 'SNR'],
  ['Seraphan Industries', 'SPI'], ['Shu Industries', 'SHU'], ['Shvash Gas Cooperative', 'SGC'],
  ['Siechel Transystem', 'SCT'], ['Sienar Technologies', 'SNT'], ['Silver Sails Business Group', 'SSBG'],
  ['Sketto Tankers Fuel Services', 'STFS'], ['Spaaga Core Inc.', 'SPC'], ['Speeder Sales', 'SPD'],
  ['Spotts TradeChip Company', 'STC2'], ['Squib Merchandising Consortium', 'SMC'], ['StarSail Hotels', 'SSH'],
  ['Sunber Containers', 'SBC'], ['SunnGunn', 'SGN'], ['SurvivalEquipment Inc.', 'SEI'],
  ['Swift Hutt Spacer\'s Service Depot', 'SHSD'], ['Synchet Industries', 'SYN'], ['Talon Company', 'TLN'],
  ['TaunTaun Steak Company', 'TTS'], ['Ti\'mere\'s InfoServices', 'TIS'], ['Titus Steel', 'TTSL'],
  ['Tradium', 'TRD'], ['Traken Industries', 'TRK'], ['TransGalMeg Industries Inc.', 'TGM'],
  ['Troida Corporation', 'TRC'], ['Twin Suns', 'TWS'], ['Ultrastellar Aesthetic Consultancy', 'UAC'],
  ['Unlimited Horizons Inc.', 'UHI'], ['VaporTech', 'VPT'], ['Varcinius Agglomeration', 'VAG'],
  ['Vekanda Leisure Colonies', 'VLC'], ['Wookiee Trading Co.', 'WTC'], ['Xtib', 'XTB'],
  ['Ypsobay Trading Company', 'YTC'], ['Yylti Corporation', 'YYL'], ['Zerpen Industries', 'ZRP']
];

function _safeJson(value) {
  return JSON.stringify(value ?? {}).replace(/</g, '\\u003c');
}

function _formatCredits(value) {
  const numeric = Number(value ?? 0) || 0;
  return `${numeric.toLocaleString()} cr`;
}

function _marketChange(seed = Math.random()) {
  const magnitude = seed < 0.18 ? Math.random() * 1000 : Math.random() * 99.9;
  const signed = (Math.random() < 0.56 ? 1 : -1) * magnitude;
  const up = signed >= 0;
  return {
    up,
    indicator: up ? '▲' : '▼',
    changeLabel: `${up ? '+' : ''}${signed.toFixed(1)}%`
  };
}


function _storeCardLetter(item = {}) {
  const type = String(item.type || '').toLowerCase();
  const categoryKey = storeItemCategoryKey(item);
  const category = String(item.category || '').toLowerCase();
  const name = String(item.name || '').trim();

  if (type === 'vehicle' || categoryKey === 'vehicles') return 'V';
  if (type === 'droid' || categoryKey === 'droids') return 'D';
  if (categoryKey === 'weapons' || category.includes('weapon')) return 'W';
  if (categoryKey === 'armor' || category.includes('armor')) return 'A';
  if (category.includes('medical')) return 'M';
  if (categoryKey === 'gear' || categoryKey === 'equipment') return 'G';
  return (name[0] || 'C').toUpperCase();
}

function _storeCardLabel(item = {}) {
  const categoryKey = storeItemCategoryKey(item);
  const labels = {
    weapons: 'Weapon',
    armor: 'Armor',
    gear: 'Gear',
    equipment: 'Gear',
    droids: 'Droid',
    vehicles: 'Vehicle'
  };
  return labels[categoryKey] || item.typeLabel || item.type || 'Catalog';
}

function _decorateStoreCardItem(item = {}) {
  const categoryKey = storeItemCategoryKey(item);
  const navigationFamily = item.navigationFamily || getStoreNavigationFamily(item);
  const vehicleChallengeBand = categoryKey === 'vehicles' ? (item.vehicleChallengeBand || getVehicleChallengeBand(item)) : '';
  const vehicleCosts = categoryKey === 'vehicles' ? resolveVehicleStoreCosts(item) : { newCost: null, usedCost: null };
  return {
    ...item,
    ...(categoryKey === 'vehicles' ? {
      cost: vehicleCosts.newCost,
      costUsed: vehicleCosts.usedCost ?? undefined,
      finalCost: vehicleCosts.newCost,
      newCost: vehicleCosts.newCost,
      usedCost: vehicleCosts.usedCost,
      vehiclePriceStatus: categoryKey === 'vehicles' ? (item.vehiclePriceStatus || item.system?.vehiclePriceStatus || item.costStatus || '') : '',
      vehiclePriceLabel: categoryKey === 'vehicles' ? (item.vehiclePriceLabel || item.system?.vehiclePriceLabel || '') : '',
      vehiclePriceReviewNeeded: categoryKey === 'vehicles' ? (item.vehiclePriceReviewNeeded === true || item.system?.vehiclePriceReviewNeeded === true) : false,
      vehiclePriceStatusLabel: categoryKey === 'vehicles' ? vehiclePriceStatusLabel(item) : ''
    } : {}),
    subcategory: item.subcategory || getStoreNavigationSubcategory(item),
    subcategoryKey: item.subcategoryKey || normalizeStoreFilterValue(getStoreNavigationSubcategory(item)),
    cardLetter: item.cardLetter || _storeCardLetter(item),
    glyphLabel: item.glyphLabel || _storeCardLabel(item),
    weaponFamily: categoryKey === 'weapons' ? (item.weaponFamily || navigationFamily) : '',
    navigationFamily,
    vehicleSizeKey: categoryKey === 'vehicles' ? (item.vehicleSizeKey || getVehicleSizeKey(item)) : '',
    vehicleSizeLabel: categoryKey === 'vehicles' ? (item.vehicleSizeLabel || getVehicleSizeLabel(item)) : '',
    vehicleChallengeLevel: categoryKey === 'vehicles' ? (item.vehicleChallengeLevel ?? getVehicleChallengeLevel(item)) : null,
    vehicleChallengeBand,
    vehicleChallengeLabel: categoryKey === 'vehicles' ? (item.vehicleChallengeLabel || getVehicleChallengeBandLabel(vehicleChallengeBand)) : '',
    vehicleRoleKey: categoryKey === 'vehicles' ? (item.vehicleRoleKey || getVehicleRoleKey(item)) : '',
    vehicleRoleLabel: categoryKey === 'vehicles' ? (item.vehicleRoleLabel || getVehicleRoleLabel(item)) : '',
    vehicleUniqueNamed: categoryKey === 'vehicles' ? item.system?.vehicleUniqueNamed === true : false,
    vehicleCrewGroup: categoryKey === 'vehicles' ? (item.vehicleCrewGroup || getVehicleCrewGroup(item)) : '',
    vehicleCrewLabel: categoryKey === 'vehicles' ? (item.vehicleCrewLabel || getVehicleCrewGroupLabel(getVehicleCrewGroup(item))) : '',
    vehicleCargoGroup: categoryKey === 'vehicles' ? (item.vehicleCargoGroup || getVehicleCargoGroup(item)) : '',
    vehicleCargoLabel: categoryKey === 'vehicles' ? (item.vehicleCargoLabel || getVehicleCargoGroupLabel(getVehicleCargoGroup(item))) : '',
    vehicleHyperdriveKey: categoryKey === 'vehicles' ? (item.vehicleHyperdriveKey || getVehicleHyperdriveKey(item)) : '',
    vehicleWeaponsKey: categoryKey === 'vehicles' ? (item.vehicleWeaponsKey || getVehicleWeaponsKey(item)) : '',
    vehicleShieldsKey: categoryKey === 'vehicles' ? (item.vehicleShieldsKey || getVehicleShieldsKey(item)) : ''
  };
}



function _storePriceLabel(value) {
  const numeric = positiveCreditOrNull(value);
  if (numeric === null) return '—';
  return numeric.toLocaleString();
}

function _countRawCartEntries(cart = {}) {
  return (cart.items?.length ?? 0) + (cart.droids?.length ?? 0) + (cart.vehicles?.length ?? 0);
}

function _countApprovalEntries(cart = {}) {
  const entries = [
    ...(cart.items ?? []),
    ...(cart.droids ?? []),
    ...(cart.vehicles ?? [])
  ];
  return entries.filter(entry => entry?.requiresApproval === true || entry?.approvalRequired === true).length;
}

function _buildCheckoutState({ storeInstance, storeContext = {}, credits = 0, cartTotal = 0, cartEntries = [] } = {}) {
  const rawCart = storeInstance?.cart ?? {};
  const cartCount = Number(storeContext.cartCount ?? cartEntries.length ?? _countRawCartEntries(rawCart)) || 0;
  const storeOpen = SettingsHelper.getSafe?.('storeOpen', true) !== false;
  const cartRemainingActual = Number(credits ?? 0) - Number(cartTotal ?? 0);
  const approvalCount = _countApprovalEntries(rawCart);
  const warnings = [];

  if (!storeOpen) warnings.push('Store is currently closed by GM policy.');
  if (cartCount <= 0) warnings.push('Cart is empty.');
  if (cartRemainingActual < 0) {
    warnings.push(`Projected reserve is short by ${Math.abs(cartRemainingActual).toLocaleString()} credits. Checkout will ask the Transaction Engine to verify before anything changes.`);
  }
  if (approvalCount > 0) {
    warnings.push(`${approvalCount} staged listing${approvalCount === 1 ? '' : 's'} require GM approval and may be queued instead of purchased immediately.`);
  }

  const checkoutBlocked = !storeOpen || cartCount <= 0;
  return {
    storeOpen,
    cartCount,
    approvalCount,
    hasApprovalEntries: approvalCount > 0,
    cartRemainingActual,
    cartRemainingActualLabel: cartRemainingActual.toLocaleString(),
    cartRemainingNeg: cartRemainingActual < 0,
    checkoutBlocked,
    canCheckout: !checkoutBlocked,
    checkoutBlockedReason: !storeOpen ? 'Store is closed by GM policy.' : cartCount <= 0 ? 'Cart is empty.' : '',
    checkoutWarnings: warnings,
    hasCheckoutWarnings: warnings.length > 0
  };
}

function _stripHtml(value = '') {
  return String(value ?? '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildSelectedProductDetailForTest(product) { return _buildSelectedProductDetail(product); }

function _buildSelectedProductDetail(product = null) {
  if (!product) {
    return {
      hasProduct: false,
      rows: [],
      priceOptions: [],
      summary: 'Select a listing to inspect stats, policy, pricing, and Rendarr\'s notes.'
    };
  }

  const rows = [
    { label: 'Type', value: product.typeLabel || product.type || 'Catalog' },
    { label: 'Category', value: product.category || product.categoryKey || 'General' },
    { label: 'Subcategory', value: product.subcategory || '—' },
    ...(product.type === 'droid' ? [{ label: 'Size', value: product.droidSizeLabel || resolveDroidSizePresentation(product.system?.size ?? product.system?.droidSize).label }] : []),
    { label: 'Availability', value: product.availability || product.rarityLabel || 'Standard' },
    { label: 'Price Status', value: product.vehiclePriceStatusLabel || product.vehiclePriceStatus || '' },
    { label: 'Policy', value: product.blockedReason ? product.blockedReason : (product.canPurchase === false ? 'Blocked' : 'Purchasable') }
  ].filter(row => row.value !== undefined && row.value !== null && String(row.value).trim() !== '');

  const vehicleCosts = product.requiresCondition ? resolveVehicleStoreCosts(product) : { newCost: null, usedCost: null };
  const priceOptions = product.requiresCondition
    ? [
        { label: 'New', value: vehicleCosts.newCost, valueLabel: _storePriceLabel(vehicleCosts.newCost), condition: 'new' },
        { label: 'Used', value: vehicleCosts.usedCost, valueLabel: _storePriceLabel(vehicleCosts.usedCost), condition: 'used' }
      ].filter(option => positiveCreditOrNull(option.value) !== null)
    : [{ label: 'Price', value: product.price ?? product.finalCost ?? product.cost, valueLabel: _storePriceLabel(product.price ?? product.finalCost ?? product.cost), condition: '' }].filter(option => positiveCreditOrNull(option.value) !== null);

  const summaryText = _stripHtml(product.descriptionBasic || product.description || product.descriptionAurebesh || '')
    || product.suggestionBullets?.[0]
    || product.mentorReview
    || 'No listing description available.';

  return {
    hasProduct: true,
    id: product.id,
    rows,
    priceOptions,
    priceStatusLabel: product.vehiclePriceStatusLabel || '',
    summary: summaryText.length > 220 ? `${summaryText.slice(0, 217)}...` : summaryText,
    isVehicle: product.type === 'vehicle',
    isDroid: product.type === 'droid',
    droidSizeNotice: (product.type === 'droid' && (product.droidSizeStatus ?? resolveDroidSizePresentation(product.system?.size ?? product.system?.droidSize).status) === 'UNRESOLVED') ? DROID_SIZE_UNRESOLVED_NOTICE : '',
    droidSizeUnresolved: product.type === 'droid' && (product.droidSizeStatus ?? resolveDroidSizePresentation(product.system?.size ?? product.system?.droidSize).status) === 'UNRESOLVED',
    canPurchase: product.canPurchase !== false,
    blockedReason: product.blockedReason || ''
  };
}

function _buildScratchBuilderActions(currentCategory = '') {
  const key = normalizeStoreFilterValue(currentCategory || '');
  const isDroidCategory = key === 'droids' || key === 'droid' || key.includes('droid');
  const isVehicleCategory = key === 'vehicles' || key === 'vehicle' || key === 'ships' || key === 'shipyard'
    || key.includes('vehicle') || key.includes('ship') || key.includes('speeder') || key.includes('walker');

  if (isDroidCategory) {
    return [{
      key: 'droid',
      label: 'Build Droid From Scratch',
      sublabel: 'Launch Droid Builder',
      icon: 'D',
      tone: 'droid'
    }];
  }
  if (isVehicleCategory) {
    return [{
      key: 'vehicle',
      label: 'Build Ship / Vehicle From Scratch',
      sublabel: 'Launch Shipyard Builder',
      icon: 'V',
      tone: 'vehicle'
    }];
  }
  return [];
}

function _buildTickerPreview(count = 18) {
  return STORE_SPLASH_COMPANIES.slice(0, count).map(([name, ticker]) => ({
    name,
    ticker,
    ..._marketChange()
  }));
}

function _labelFromBuyModifier(value, positiveLabel = '0.0%') {
  const modifier = Number(value ?? 0) || 0;
  return modifier > 0 ? `${modifier.toFixed(1)}%` : positiveLabel;
}

function _discountFromBuyModifier(value, fallback = '0.0%') {
  const modifier = Number(value ?? 0) || 0;
  return modifier < 0 ? `-${Math.abs(modifier).toFixed(1)}%` : fallback;
}

function _normalizeCategoryKey(value = '') {
  const key = String(value || '').toLowerCase();
  if (key.includes('melee')) return 'melee-weapons';
  if (key.includes('ranged')) return 'ranged-weapons';
  if (key.includes('weapon')) return 'ranged-weapons';
  if (key.includes('armor')) return 'armor';
  if (key.includes('medical') || key.includes('medpac')) return 'medical';
  if (key.includes('droid')) return 'droid-parts';
  if (key.includes('vehicle') || key.includes('starship') || key.includes('ship')) return 'starship-mods';
  if (key.includes('equipment') || key.includes('gear')) return 'gear';
  return key || 'gear';
}

function _categoryLabel(key) {
  const labels = {
    'melee-weapons': 'Melee Weapons',
    'ranged-weapons': 'Ranged Weapons',
    armor: 'Armor',
    gear: 'Gear',
    medical: 'Medical',
    'droid-parts': 'Droid Parts',
    'starship-mods': 'Starship Mods',
    'black-market': 'Black-Market Specials'
  };
  return labels[key] || key.replace(/-/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
}

function _categoryTagline(key) {
  const taglines = {
    'melee-weapons': 'Close-quarters surplus',
    'ranged-weapons': 'Blaster markdowns',
    armor: 'Protective stock rotation',
    gear: 'Field kit specials',
    medical: 'Triage counter stock',
    'droid-parts': 'Garage counter stock',
    'starship-mods': 'Shipyard intake',
    'black-market': 'Quiet counter offers'
  };
  return taglines[key] || 'Catalog rotation';
}

function _itemTag(item = {}) {
  const rarity = String(item.rarityLabel || item.availability || '').trim();
  if (rarity) return rarity.toUpperCase();
  if (item.suggestion?.tierLabel) return item.suggestion.tierLabel.toUpperCase();
  return 'CATALOG';
}

function _buildHotDealsFromItems(allItems = []) {
  const groups = new Map();
  for (const item of allItems) {
    if (!item?.id || !item?.name) continue;
    const source = `${item.category || ''} ${item.subcategory || ''} ${item.type || ''}`;
    const categoryKey = _normalizeCategoryKey(source);
    if (!groups.has(categoryKey)) {
      groups.set(categoryKey, {
        category: _categoryLabel(categoryKey),
        categoryKey,
        tagline: _categoryTagline(categoryKey),
        items: []
      });
    }
    const vehicleCosts = storeItemCategoryKey(item) === 'vehicles' ? resolveVehicleStoreCosts(item) : { newCost: null, usedCost: null };
    const price = vehicleCosts.newCost ?? item.price ?? item.finalCost ?? item.cost ?? item.costNew ?? null;
    groups.get(categoryKey).items.push({
      id: item.id,
      name: item.name,
      img: item.img || '',
      categoryKey,
      storeCategory: item.category || categoryKey,
      displayCategory: _categoryLabel(categoryKey),
      price: positiveCreditOrNull(price) ?? Number.MAX_SAFE_INTEGER,
      priceLabel: positiveCreditOrNull(price) !== null ? _formatCredits(price) : '—',
      rarity: item.rarityLabel || item.availability || '',
      tag: _itemTag(item)
    });
  }

  const orderedKeys = ['melee-weapons', 'ranged-weapons', 'armor', 'gear', 'medical', 'droid-parts', 'starship-mods', 'black-market'];
  const builtGroups = [...groups.values()]
    .map(group => ({
      ...group,
      items: group.items
        .sort((a, b) => a.price - b.price)
        .slice(0, 5)
        .map((item, index) => ({ ...item, animationDelay: index * 55 }))
    }))
    .filter(group => group.items.length > 0)
    .sort((a, b) => orderedKeys.indexOf(a.categoryKey) - orderedKeys.indexOf(b.categoryKey));

  const currentGroup = builtGroups[0] ?? {
    category: 'Catalog Sync',
    categoryKey: 'sync',
    tagline: 'Pending',
    items: []
  };

  return {
    hydrated: builtGroups.length > 0,
    frozen: false,
    groups: builtGroups,
    currentGroup
  };
}


function _buildVehicleSizeOptions(items = [], currentVehicleSize = null) {
  const seen = new Map();
  for (const item of items) {
    if (storeItemCategoryKey(item) !== 'vehicles') continue;
    const key = getVehicleSizeKey(item);
    const label = getVehicleSizeLabel(item);
    if (key && label && !seen.has(key)) seen.set(key, label);
  }
  const order = ['medium', 'large', 'huge', 'gargantuan', 'colossal', 'colossal-frigate', 'colossal-cruiser', 'colossal-station'];
  return [...seen.entries()]
    .map(([key, label]) => ({ key, label, active: currentVehicleSize === key }))
    .sort((a, b) => {
      const ai = order.indexOf(a.key);
      const bi = order.indexOf(b.key);
      if (ai === -1 && bi === -1) return a.label.localeCompare(b.label);
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    });
}

function _buildVehicleClOptions(items = [], currentVehicleCl = null) {
  const counts = new Map();
  for (const item of items) {
    if (storeItemCategoryKey(item) !== 'vehicles') continue;
    const band = getVehicleChallengeBand(item);
    if (!band) continue;
    counts.set(band, (counts.get(band) || 0) + 1);
  }
  const order = ['0-3', '4-7', '8-11', '12-15', '16-plus'];
  return [...counts.entries()]
    .map(([key, count]) => ({ key, count, label: getVehicleChallengeBandLabel(key), active: currentVehicleCl === key }))
    .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
}


function _buildVehicleRoleOptions(items = [], currentSubcategory = null, currentVehicleRole = null) {
  const bucketKey = normalizeStoreFilterValue(currentSubcategory || '');
  if (!bucketKey) return [];
  const definitions = getVehicleRoleDefinitionsForSubcategory(bucketKey);
  if (!definitions.length) return [];
  const counts = new Map(definitions.map(def => [def.key, 0]));
  for (const item of items) {
    if (storeItemCategoryKey(item) !== 'vehicles') continue;
    if (normalizeStoreFilterValue(getStoreNavigationSubcategory(item)) !== bucketKey) continue;
    const key = getVehicleRoleKey(item);
    if (!key || !counts.has(key)) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return definitions
    .map(def => ({ ...def, count: counts.get(def.key) || 0, active: currentVehicleRole === def.key }))
    .filter(def => def.count > 0);
}

function _buildVehicleCrewOptions(items = [], currentVehicleCrew = null) {
  const counts = new Map();
  for (const item of items) {
    if (storeItemCategoryKey(item) !== 'vehicles') continue;
    const key = getVehicleCrewGroup(item);
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const order = ['automated', 'solo', 'small', 'team', 'large', 'capital', 'massive', 'unknown'];
  return [...counts.entries()]
    .map(([key, count]) => ({ key, count, label: getVehicleCrewGroupLabel(key), active: currentVehicleCrew === key }))
    .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
}

function _buildVehiclePassengerOptions(items = [], currentVehiclePassenger = null) {
  const counts = new Map();
  for (const item of items) {
    if (storeItemCategoryKey(item) !== 'vehicles') continue;
    const key = getVehiclePassengerGroup(item);
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const order = ['none', 'one', 'small-party', 'squad', 'platoon', 'company', 'battalion', 'mass-transport', 'unknown'];
  return [...counts.entries()]
    .map(([key, count]) => ({ key, count, label: getVehiclePassengerGroupLabel(key), active: currentVehiclePassenger === key }))
    .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
}

function _buildVehicleCargoOptions(items = [], currentVehicleCargo = null) {
  const counts = new Map();
  for (const item of items) {
    if (storeItemCategoryKey(item) !== 'vehicles') continue;
    const key = getVehicleCargoGroup(item);
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const order = ['none', 'personal', 'light', 'medium', 'heavy', 'bulk', 'massive', 'unknown'];
  return [...counts.entries()]
    .map(([key, count]) => ({ key, count, label: getVehicleCargoGroupLabel(key), active: currentVehicleCargo === key }))
    .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
}

function _buildVehicleBooleanOptions(items = [], feature = '', current = null) {
  const getter = feature === 'hyperdrive'
    ? getVehicleHyperdriveKey
    : feature === 'weapons'
      ? getVehicleWeaponsKey
      : getVehicleShieldsKey;
  const counts = new Map();
  for (const item of items) {
    if (storeItemCategoryKey(item) !== 'vehicles') continue;
    const key = getter(item);
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const order = ['yes', 'no'];
  return [...counts.entries()]
    .map(([key, count]) => ({ key, count, label: getVehicleBooleanFeatureLabel(feature, key), active: current === key }))
    .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
}

export class StoreSurfaceService {

  /**
   * Get or create an initialized SWSEStore for the given actor.
   * Returns null on failure. Used by the controller for cart mutations.
   */
  static async getOrCreateInstance(actor) {
    if (!actor) return null;
    return StoreSurfaceService._getOrCreate(actor.id, actor);
  }

  /** Actor-less catalog instance for the browse-only state. Has no purchaser, so no cart or credits. */
  static async getOrCreateBrowseInstance() {
    return StoreSurfaceService._getOrCreate(BROWSE_KEY, null);
  }

  static async _getOrCreate(actorId, actor) {
    if (_instanceCache.has(actorId)) return _instanceCache.get(actorId);
    if (_instanceInflight.has(actorId)) return _instanceInflight.get(actorId);

    const version = _instanceVersion.get(actorId) ?? 0;
    const pending = (async () => {
      try {
        const { SWSEStore } = await import(
          '/systems/foundryvtt-swse/scripts/apps/store/store-main.js'
        );
        const inst = new SWSEStore(actor, {
          closeAfterCheckout: false,
          onCheckoutComplete: null,
          onClose: null
        });
        // Shell browse owns its own render window. Full suggestion scoring can be
        // deferred so opening the store does not freeze the character sheet.
        inst._shellSkipInitialSuggestions = true;
        await inst._initialize();
        if (!inst._loaded || !inst.storeInventory) throw new Error('STORE_INVENTORY_UNAVAILABLE: store did not finish loading');
        if ((_instanceVersion.get(actorId) ?? 0) !== version) return null;
        _initFailures.delete(actorId);
        _instanceCache.set(actorId, inst);
        return inst;
      } catch (err) {
        // A retired request cannot overwrite a newer retry's success or diagnostic.
        if ((_instanceVersion.get(actorId) ?? 0) !== version) return null;
        SWSELogger.error('[StoreSurfaceService] Failed to create store instance:', err);
        _instanceCache.delete(actorId);
        _initFailures.set(actorId, {
          code: err?.code ?? String(err?.message ?? '').split(':')[0] ?? 'STORE_INIT_FAILED',
          cause: String(err?.storeCause ?? err?.message ?? err)
        });
        return null;
      }
    })();
    _instanceInflight.set(actorId, pending);
    try { return await pending; }
    finally {
      if (_instanceInflight.get(actorId) === pending) _instanceInflight.delete(actorId);
    }
  }

  /**
   * Invalidate cached instance for an actor (e.g. after actor change).
   */
  static invalidate(actorId) {
    _instanceVersion.set(actorId, (_instanceVersion.get(actorId) ?? 0) + 1);
    _instanceInflight.delete(actorId);
    _instanceCache.delete(actorId);
    _initFailures.delete(actorId);
  }

  /** Last initialization failure for an actor (diagnostic cause), or null. */
  static getInitFailure(actorId) {
    return _initFailures.get(actorId) ?? null;
  }

  /** Retry after a failed load: drop any cached/failed instance and rebuild the catalog from the source packs. */
  static async retry(actor) {
    if (!actor) return null;
    StoreSurfaceService.invalidate(actor.id);
    try {
      const { loadStoreCatalog } = await import('/systems/foundryvtt-swse/scripts/engine/store/store-catalog.js');
      await loadStoreCatalog({ refresh: true });
    } catch (err) {
      // The refreshed build is attempted again (and reported) by getOrCreateInstance; the failure is recorded there.
      SWSELogger.warn('[StoreSurfaceService] Catalog refresh failed during retry:', err?.message ?? err);
    }
    return StoreSurfaceService.getOrCreateInstance(actor);
  }

  static buildSplashContext(actor, storeContext = {}, options = {}) {
    const buyModifier = Number(SettingsHelper.getSafe('globalBuyModifier', 0)) || 0;
    const storeOpen = Boolean(SettingsHelper.getSafe('storeOpen', true));
    const allItems = Array.isArray(storeContext.allItems) ? storeContext.allItems : [];
    const hotDeals = _buildHotDealsFromItems(allItems);
    const themeContext = ThemeResolutionService.buildSurfaceContext({ actor });
    const sheetTheme = themeContext.themeKey;
    const sheetMotionStyle = themeContext.motionStyle;
    const credits = Number(storeContext.credits ?? actor?.system?.credits ?? 0) || 0;

    return {
      actorName: actor?.name || 'GUEST ACCOUNT',
      credits,
      sheetTheme,
      sheetMotionStyle,
      surfaceStyleInline: themeContext.surfaceStyleInline,
      storeOpen,
      storeStatusLabel: storeOpen ? 'OPEN' : 'CLOSED',
      marketIndexLabel: '+000.0%',
      marketControls: {
        buyModifier,
        taxLabel: _labelFromBuyModifier(buyModifier),
        discountLabel: _discountFromBuyModifier(buyModifier),
        vendorStatusLabel: storeOpen ? 'OPEN' : 'CLOSED',
        catalogSyncLabel: hotDeals.hydrated ? 'LIVE' : 'SYNC PENDING'
      },
      hotDeals,
      hotDealsJson: _safeJson({ groups: hotDeals.groups, hydrated: hotDeals.hydrated }),
      tickerPreview: _buildTickerPreview(),
      currencySymbol: storeContext.currencySymbol ?? getStoreCurrencySymbol(),
      accountTier: credits >= 5000 ? 'Priority Trade Access' : credits >= 1000 ? 'Verified Customer Account' : 'Public Exchange Access',
      terminalId: actor?.id ? `ACT-${String(actor.id).slice(-6).toUpperCase()}` : 'PUB-0000',
      vendorLink: actor ? 'REN-DARR VERIFIED' : 'PUBLIC CATALOG LINK',
      splashComplete: Boolean(options.splashComplete || options.enteredStore || options.currentView)
    };
  }

  /**
   * Build the store surface view model.
   *
   * @param {Actor} actor
   * @param {object} options - { currentCategory, currentView, selectedProductId }
   * @returns {Promise<object>}
   */
  static async buildViewModel(actor, options = {}) {
    try {
      // Browse-only: an explicit, actor-less catalog view with checkout disabled. Never infers a purchaser.
      const browseOnly = !actor && options.browseOnly === true;
      if (!actor && !browseOnly) {
        return { id: 'store', title: 'Rendarr\'s Outfitters', error: 'No actor selected' };
      }

      // Vehicle ammunition / fuel / supplies: a lightweight purchase view (existing purchase workflow), no catalog build.
      if (actor && options.vehicleAmmunition?.vehicleId) {
        const vehicleAmmunition = await buildVehicleAmmoSurfaceView(actor, options.vehicleAmmunition);
        if (vehicleAmmunition) return { id: 'store', title: vehicleAmmunition.title || 'Rendarr\'s Outfitters', actorName: actor.name, vehicleAmmunition };
      }

      // Temporary stability mode: bypass the store splash and enter Browse directly.
      // The splash remains in the repo as a deprecated path, but the shell-native
      // store should not hydrate hot-item/splash state before the real catalog.
      const splashComplete = true;

      // P0 safety: the splash screen must remain interactive.  The full store
      // catalog invokes suggestion scoring for every listing, which can be
      // expensive and chatty enough to make the holopad look frozen before the
      // player even clicks ENTER.  When the user is still on the splash, build a
      // lightweight VM from actor/theme data and only use a previously-loaded
      // store instance if it is already available.
      if (!splashComplete) {
        const cached = _instanceCache.get(actor.id);
        let cachedContext = {};
        if (cached?._loaded && typeof cached._prepareContext === 'function') {
          try {
            cachedContext = await cached._prepareContext({ splashOnly: true });
          } catch (err) {
            SWSELogger.warn('[StoreSurfaceService] Cached splash context unavailable:', err);
          }
        }
        const splashContext = StoreSurfaceService.buildSplashContext(actor, cachedContext, { ...options, splashComplete: false });
        return {
          id: 'store',
          title: 'Rendarr\'s Outfitters',
          actorName: actor.name,
          actorCredits: Number(actor.system?.credits ?? 0) || 0,
          sheetTheme: splashContext.sheetTheme,
          sheetMotionStyle: splashContext.sheetMotionStyle,
          splashComplete: false,
          storeSplash: splashContext,
          storeContext: {
            allItems: [],
            totalItems: 0,
            visibleItemCount: 0,
            credits: Number(actor.system?.credits ?? 0) || 0,
            cartCount: 0,
            cartTotal: 0,
            cartEntries: [],
            currentView: 'splash',
            isBrowseOrDetail: false,
            categorySummary: [],
            navigationModel: { topCategories: [] },
            pageContext: {},
            purchaseHistoryEntries: [],
            purchaseHistoryCount: 0,
            filters: { search: '', availability: 'all', sort: 'default' }
          }
        };
      }

      const storeInstance = browseOnly
        ? await StoreSurfaceService.getOrCreateBrowseInstance()
        : await StoreSurfaceService.getOrCreateInstance(actor);
      if (!storeInstance) {
        const failure = StoreSurfaceService.getInitFailure(browseOnly ? BROWSE_KEY : actor.id);
        return {
          id: 'store', title: 'Rendarr\'s Outfitters',
          error: 'The Store catalog could not be loaded. No purchases are possible until it loads.',
          errorCanRetry: true,
          // technical cause kept for the GM / diagnostics, not shown as raw exception text to players
          errorDiagnostic: failure ? `${failure.code}: ${failure.cause}`.slice(0, 400) : null,
          errorIsGM: game?.user?.isGM === true
        };
      }

      // Sync navigation state from shell options.
      // The splash is a full-catalog entry point; never let stale browse filters
      // from an earlier store session starve hot-item hydration before the user
      // has even entered the store.
      {
        const previousCategory = storeInstance.currentCategory ?? '';
        if (options.currentCategory !== undefined) storeInstance.currentCategory = options.currentCategory || 'weapons';
        // Phase 2: Sync subcategory/family state
        if (options.currentSubcategory !== undefined) storeInstance.currentSubcategory = options.currentSubcategory ?? null;
        if (options.currentFamily !== undefined) storeInstance.currentFamily = options.currentFamily ?? null;
        if (options.currentVehicleSize !== undefined) storeInstance.currentVehicleSize = options.currentVehicleSize || null;
        if (options.currentVehicleCl !== undefined) storeInstance.currentVehicleCl = options.currentVehicleCl || null;
        if (options.currentVehicleRole !== undefined) storeInstance.currentVehicleRole = options.currentVehicleRole || null;
        if (options.currentVehicleCrew !== undefined) storeInstance.currentVehicleCrew = options.currentVehicleCrew || null;
        if (options.currentVehiclePassenger !== undefined) storeInstance.currentVehiclePassenger = options.currentVehiclePassenger || null;
        if (options.currentVehicleCargo !== undefined) storeInstance.currentVehicleCargo = options.currentVehicleCargo || null;
        if (options.currentVehicleHyperdrive !== undefined) storeInstance.currentVehicleHyperdrive = options.currentVehicleHyperdrive || null;
        if (options.currentVehicleWeapons !== undefined) storeInstance.currentVehicleWeapons = options.currentVehicleWeapons || null;
        if (options.currentVehicleShields !== undefined) storeInstance.currentVehicleShields = options.currentVehicleShields || null;
        // When category changes, clear stale subcategory/family state
        if (options.currentCategory !== undefined && options.currentCategory !== previousCategory) {
          storeInstance.currentSubcategory = null;
          storeInstance.currentFamily = null;
          storeInstance.currentVehicleSize = null;
          storeInstance.currentVehicleCl = null;
          storeInstance.currentVehicleRole = null;
          storeInstance.currentVehicleCrew = null;
          storeInstance.currentVehiclePassenger = null;
          storeInstance.currentVehicleCargo = null;
          storeInstance.currentVehicleHyperdrive = null;
          storeInstance.currentVehicleWeapons = null;
          storeInstance.currentVehicleShields = null;
        }
        if (options.currentView) storeInstance.currentView = options.currentView;
        if (options.selectedProductId !== undefined) storeInstance.selectedProductId = options.selectedProductId ?? null;
      }

      // Reload cart from actor flags (reflects any controller mutations)
      storeInstance.cart = storeInstance._loadCartFromActor();   // no actor => empty cart

      // Index-first catalog: load the full canonical record (description, statblock) only for the inspected product.
      const inspected = storeInstance.selectedProductId ? storeInstance.itemsById?.get(storeInstance.selectedProductId) : null;
      if (inspected) {
        try { await hydrateStoreListing(inspected); }
        catch (err) { SWSELogger.warn('[StoreSurface] Product detail could not be loaded from its source record', { id: inspected.id, error: err?.message }); }
      }

      // Build context using the cached, already-initialized instance
      const storeContext = await storeInstance._prepareContext();

      const currentView = storeContext.currentView ?? 'browse';
      const cartRemaining = storeContext.pageContext?.cartRemaining ?? 0;
      const currentCategory = (storeContext.currentCategory || 'weapons').toLowerCase();
      const currentSubcategory = storeContext.currentSubcategory ?? null;
      const currentFamily = storeContext.currentFamily ?? null;
      const currentVehicleSize = storeContext.currentVehicleSize ?? options.currentVehicleSize ?? null;
      const currentVehicleCl = storeContext.currentVehicleCl ?? options.currentVehicleCl ?? null;
      const currentVehicleRole = storeContext.currentVehicleRole ?? options.currentVehicleRole ?? null;
      const currentVehicleCrew = storeContext.currentVehicleCrew ?? options.currentVehicleCrew ?? null;
      const currentVehiclePassenger = storeContext.currentVehiclePassenger ?? options.currentVehiclePassenger ?? null;
      const currentVehicleCargo = storeContext.currentVehicleCargo ?? options.currentVehicleCargo ?? null;
      const currentVehicleHyperdrive = storeContext.currentVehicleHyperdrive ?? options.currentVehicleHyperdrive ?? null;
      const currentVehicleWeapons = storeContext.currentVehicleWeapons ?? options.currentVehicleWeapons ?? null;
      const currentVehicleShields = storeContext.currentVehicleShields ?? options.currentVehicleShields ?? null;
      const allItems = Array.isArray(storeContext.allItems) ? storeContext.allItems : [];
      const visibleItems = allItems;   // already narrowed by matchesStoreQuery in the store instance (single filter pass)

      const baseRenderLimit = Number(options.storeRenderLimit ?? 36) || 36;
      const selectedProductId = options.selectedProductId ?? storeContext.selectedProduct?.id ?? null;
      let renderLimit = Math.max(12, baseRenderLimit);
      if (selectedProductId) {
        const selectedIndex = visibleItems.findIndex(item => item?.id === selectedProductId);
        if (selectedIndex >= renderLimit) renderLimit = selectedIndex + 1;
      }
      const renderedItems = visibleItems.slice(0, renderLimit).map(_decorateStoreCardItem);
      const hasMoreItems = renderedItems.length < visibleItems.length;
      const builderActions = _buildScratchBuilderActions(storeContext.currentCategory || 'weapons');
      const splashContext = StoreSurfaceService.buildSplashContext(actor, storeContext, { ...options, splashComplete });

      // Phase 2: Include navigation model
      const navigationModel = storeContext.navigationModel ?? buildStoreNavigationModel(
        storeInstance.storeInventory,
        {
          activeCategory: storeContext.currentCategory || 'weapons',
          activeSubcategory: storeContext.currentSubcategory ?? null,
          activeFamily: storeContext.currentFamily ?? null
        }
      );

      // Phase 2: Pre-group weapon subcategories by family for template simplicity
      if (navigationModel.topCategories) {
        for (const category of navigationModel.topCategories) {
          if (category.key === 'weapons' && category.children) {
            const byFamily = new Map();
            for (const child of category.children) {
              const family = child.family || 'other';
              if (!byFamily.has(family)) {
                byFamily.set(family, []);
              }
              byFamily.get(family).push(child);
            }
            category.familyGroups = Object.fromEntries(byFamily);
          }
        }
      }

      const rawCartEntries = Array.isArray(storeContext.cartEntries) ? storeContext.cartEntries : [];
      const cartTotal = Number(storeContext.cartTotal ?? 0) || 0;
      const credits = browseOnly ? 0 : (Number(storeContext.credits ?? 0) || 0);
      const checkoutState = browseOnly
        ? {
            storeOpen: SettingsHelper.getSafe?.('storeOpen', true) !== false,
            cartCount: 0, approvalCount: 0, hasApprovalEntries: false,
            cartRemainingActual: 0, cartRemainingActualLabel: '0', cartRemainingNeg: false,
            checkoutBlocked: true, canCheckout: false,
            checkoutBlockedReason: 'Choose a purchaser to check out.',
            checkoutWarnings: ['Browse only: choose a purchasing character before checkout.'],
            hasCheckoutWarnings: true
          }
        : _buildCheckoutState({ storeInstance, storeContext, credits, cartTotal, cartEntries: rawCartEntries });

      const categorySummary = buildStoreDepartments(navigationModel.topCategories, storeInstance.storeInventory?.metadata);

      const safeContext = {
        allItems: renderedItems,
        totalItems: allItems.length,
        visibleItemCount: visibleItems.length,
        renderedItemCount: renderedItems.length,
        renderLimit,
        hasMoreItems,
        nextRenderLimit: Math.min(visibleItems.length, renderLimit + 36),
        credits,
        catalogHealth: buildCatalogHealthView(storeInstance.storeInventory?.metadata, game?.user?.isGM === true),
        cartCount: checkoutState.cartCount,
        cartTotal,
        cartEntries: rawCartEntries,
        currentView,
        // UI-only browse layout ('panel' card grid | 'list' rows); lives in shell surface options, never on the actor.
        viewMode: options.viewMode === 'list' ? 'list' : 'panel',
        isListMode: options.viewMode === 'list',
        isBrowseOrDetail: currentView === 'browse' || currentView === 'detail',
        currentCategory: storeContext.currentCategory || 'weapons',
        currentSubcategory: storeContext.currentSubcategory ?? null,
        currentFamily: storeContext.currentFamily ?? null,
        currentVehicleSize: currentVehicleSize ?? null,
        currentVehicleCl: currentVehicleCl ?? null,
        currentVehicleRole: currentVehicleRole ?? null,
        currentVehicleCrew: currentVehicleCrew ?? null,
        currentVehiclePassenger: currentVehiclePassenger ?? null,
        currentVehicleCargo: currentVehicleCargo ?? null,
        currentVehicleHyperdrive: currentVehicleHyperdrive ?? null,
        currentVehicleWeapons: currentVehicleWeapons ?? null,
        currentVehicleShields: currentVehicleShields ?? null,
        vehicleSizeOptions: Array.isArray(storeContext.vehicleSizeOptions) ? storeContext.vehicleSizeOptions : _buildVehicleSizeOptions(storeInstance.storeInventory?.allItems || [], currentVehicleSize),
        vehicleClOptions: Array.isArray(storeContext.vehicleClOptions) ? storeContext.vehicleClOptions : _buildVehicleClOptions(storeInstance.storeInventory?.allItems || [], currentVehicleCl),
        vehicleRoleOptions: Array.isArray(storeContext.vehicleRoleOptions) ? storeContext.vehicleRoleOptions : _buildVehicleRoleOptions(storeInstance.storeInventory?.allItems || [], currentSubcategory, currentVehicleRole),
        vehicleCrewOptions: Array.isArray(storeContext.vehicleCrewOptions) ? storeContext.vehicleCrewOptions : _buildVehicleCrewOptions(storeInstance.storeInventory?.allItems || [], currentVehicleCrew),
        vehiclePassengerOptions: Array.isArray(storeContext.vehiclePassengerOptions) ? storeContext.vehiclePassengerOptions : _buildVehiclePassengerOptions(storeInstance.storeInventory?.allItems || [], currentVehiclePassenger),
        vehicleCargoOptions: Array.isArray(storeContext.vehicleCargoOptions) ? storeContext.vehicleCargoOptions : _buildVehicleCargoOptions(storeInstance.storeInventory?.allItems || [], currentVehicleCargo),
        vehicleHyperdriveOptions: Array.isArray(storeContext.vehicleHyperdriveOptions) ? storeContext.vehicleHyperdriveOptions : _buildVehicleBooleanOptions(storeInstance.storeInventory?.allItems || [], 'hyperdrive', currentVehicleHyperdrive),
        vehicleWeaponsOptions: Array.isArray(storeContext.vehicleWeaponsOptions) ? storeContext.vehicleWeaponsOptions : _buildVehicleBooleanOptions(storeInstance.storeInventory?.allItems || [], 'weapons', currentVehicleWeapons),
        vehicleShieldsOptions: Array.isArray(storeContext.vehicleShieldsOptions) ? storeContext.vehicleShieldsOptions : _buildVehicleBooleanOptions(storeInstance.storeInventory?.allItems || [], 'shields', currentVehicleShields),
        currencySymbol: storeContext.currencySymbol ?? getStoreCurrencySymbol(),
        currentCategoryLabel: storeContext.currentCategoryLabel ?? 'Weapons',
        categorySummary,
        builderActions,
        hasBuilderActions: builderActions.length > 0,
        navigationModel,  // Phase 2: Include navigation model
        pageContext: storeContext.pageContext ?? {},
        cartRemainingActual: checkoutState.cartRemainingActual,
        cartRemainingActualLabel: checkoutState.cartRemainingActualLabel,
        cartRemainingNeg: checkoutState.cartRemainingNeg,
        storeOpen: checkoutState.storeOpen,
        checkoutBlocked: checkoutState.checkoutBlocked,
        canCheckout: checkoutState.canCheckout,
        checkoutBlockedReason: checkoutState.checkoutBlockedReason,
        checkoutWarnings: checkoutState.checkoutWarnings,
        hasCheckoutWarnings: checkoutState.hasCheckoutWarnings,
        approvalCount: checkoutState.approvalCount,
        hasApprovalEntries: checkoutState.hasApprovalEntries,
        purchaseHistoryEntries: storeContext.purchaseHistoryEntries ?? [],
        purchaseHistoryCount: storeContext.purchaseHistoryCount ?? 0,
        rendarrImage: storeContext.rendarrImage ?? '',
        rendarrWelcome: storeContext.rendarrWelcome ?? '',
        selectedProduct: storeContext.selectedProduct ? _decorateStoreCardItem(storeContext.selectedProduct) : null,
        selectedProductDetail: _buildSelectedProductDetail(storeContext.selectedProduct),
        selectedProductId: options.selectedProductId ?? storeContext.selectedProduct?.id ?? null,
        isGM: storeContext.isGM ?? false,
        filters: {
          search: options.search ?? '',
          availability: options.availability ?? 'all',
          sort: options.sort ?? 'default'
        }
      };

      return {
        id: 'store',
        title: 'Rendarr\'s Outfitters',
        actorName: actor?.name ?? null,
        actorCredits: credits,
        browseOnly,
        sheetTheme: splashContext.sheetTheme,
        sheetMotionStyle: splashContext.sheetMotionStyle,
        surfaceStyleInline: splashContext.surfaceStyleInline,
        splashComplete,
        storeSplash: splashContext,
        storeContext: safeContext
      };
    } catch (err) {
      SWSELogger.error('[StoreSurfaceService] Failed to build store view model:', err);
      return { id: 'store', title: 'Rendarr\'s Outfitters', error: 'The Store could not be displayed.', errorCanRetry: true, errorDiagnostic: String(err?.message ?? err).slice(0, 400), errorIsGM: game?.user?.isGM === true };
    }
  }
}

/**
 * Pure: the Store's department buttons. When the vehicle catalog failed to load there are no vehicle listings, so a Vehicles entry is
 * still shown, disabled and labelled, rather than the department silently vanishing. It carries no listings and cannot be opened.
 */
export function buildStoreDepartments(topCategories, metadata = null) {
  const departments = (topCategories ?? []).map(({ key, label, count }) => ({ key, label, count }));
  if (metadata?.vehicleCatalog?.complete === false && metadata.vehicleCatalog.error && !departments.some((d) => d.key === 'vehicles')) {
    const at = departments.findIndex((d) => d.key === 'droids');
    departments.splice(at < 0 ? departments.length : at, 0, { key: 'vehicles', label: game?.i18n?.localize?.('SWSE.Store.Navigation.Vehicles') ?? 'Vehicles', count: 0, unavailable: true });
  }
  return departments;
}

/**
 * Pure: the Store surface's catalog-health notice. Null when every source loaded cleanly. Players see counts; the GM also sees the
 * per-source reason and the excluded items (pack, name, cause) -- the same diagnostics the catalog recorded, nothing recomputed.
 */
export function buildCatalogHealthView(metadata, isGM = false) {
  if (!metadata || !Array.isArray(metadata.sources)) return null;
  const unhealthy = metadata.sources.filter((s) => s.status && s.status !== 'ok');
  const quarantined = Array.isArray(metadata.quarantined) ? metadata.quarantined : [];
  const vehicleError = metadata.vehicleCatalog?.complete === false ? (metadata.vehicleCatalog.error || null) : null;
  if (!unhealthy.length && !quarantined.length && !vehicleError) return null;
  const unavailable = unhealthy.filter((s) => s.status === 'unavailable').length;
  const summary = [
    quarantined.length ? `${quarantined.length} item${quarantined.length === 1 ? '' : 's'} could not be verified and ${quarantined.length === 1 ? 'is' : 'are'} not for sale` : null,
    unavailable ? `${unavailable} stock source${unavailable === 1 ? ' is' : 's are'} unavailable` : null,
    vehicleError ? 'the vehicle catalog could not be loaded, so no vehicles are for sale' : null,
  ].filter(Boolean).join('; ');
  return {
    status: vehicleError || unavailable ? 'degraded' : 'partial',
    summary: `${summary}. All other verified stock is available.`,
    isGM,
    vehicleError: isGM ? vehicleError : null,
    sources: isGM ? unhealthy.map((s) => ({ pack: s.pack, status: s.status, available: s.available ?? 0, excluded: s.excluded ?? 0, reason: s.reason || null })) : [],
    excluded: isGM ? quarantined.slice(0, 50).map((q) => ({ pack: q.pack, name: q.name, code: q.code, sourceIdentity: q.sourceIdentity || null })) : [],
    excludedOverflow: isGM ? Math.max(0, quarantined.length - 50) : 0,
  };
}
