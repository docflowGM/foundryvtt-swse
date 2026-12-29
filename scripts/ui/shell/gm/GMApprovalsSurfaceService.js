/** GM approvals surface view-model. */

import { GameSessionStore } from '/systems/foundryvtt-swse/scripts/games/game-session-store.js';
import { FactionRegistryService } from '/systems/foundryvtt-swse/scripts/allies/faction-registry-service.js';

const EMPTY = '—';

function numberOrNull(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function displayNumber(value) {
  const numeric = numberOrNull(value);
  return numeric === null ? EMPTY : numeric.toLocaleString();
}

function displayCredits(value) {
  const numeric = numberOrNull(value);
  return numeric === null ? '0 cr' : `${numeric.toLocaleString()} cr`;
}

function safeGet(object, path, fallback = undefined) {
  try {
    if (globalThis.foundry?.utils?.getProperty) {
      const value = foundry.utils.getProperty(object, path);
      return value === undefined || value === null || value === '' ? fallback : value;
    }
  } catch (_err) {
    // Fall through to local path reader.
  }

  const value = String(path || '')
    .split('.')
    .filter(Boolean)
    .reduce((current, key) => current?.[key], object);
  return value === undefined || value === null || value === '' ? fallback : value;
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function summarizeItemNames(items, type) {
  return asArray(items)
    .filter((item) => !type || item?.type === type)
    .map((item) => item?.name)
    .filter(Boolean);
}

function makeReadonlyRow(label, value, extra = {}) {
  return {
    label,
    value: value === undefined || value === null || value === '' ? EMPTY : value,
    editable: false,
    ...extra
  };
}

function makeEditableRow(label, value, inputName, inputType = 'text', extra = {}) {
  const renderedValue = value === undefined || value === null || value === '' ? '' : value;
  return {
    label,
    value: renderedValue,
    displayValue: renderedValue === '' ? EMPTY : renderedValue,
    inputName,
    inputType,
    editable: true,
    ...extra
  };
}

function makeTextAreaRow(label, value, inputName, extra = {}) {
  const renderedValue = value === undefined || value === null ? '' : String(value);
  return {
    label,
    value: renderedValue,
    displayValue: renderedValue === '' ? EMPTY : renderedValue,
    inputName,
    inputType: 'textarea',
    editable: true,
    ...extra
  };
}

function makeCheckboxRow(label, checked, inputName, extra = {}) {
  return {
    label,
    value: checked ? 'true' : 'false',
    displayValue: checked ? 'Yes' : 'No',
    inputName,
    inputType: 'checkbox',
    checked: !!checked,
    editable: true,
    ...extra
  };
}

function actorDefense(actor, key) {
  return safeGet(actor, `system.defenses.${key}.total`,
    safeGet(actor, `system.derived.defenses.${key}.total`,
      safeGet(actor, `system.defenses.${key}.base`, EMPTY)));
}

function buildWeaponRows(actor, draftData = {}) {
  const actorWeapons = summarizeItemNames(actor?.items?.contents ?? actor?.items, 'weapon');
  const draftWeapons = asArray(draftData?.weapons).map((weapon) => weapon?.name ?? weapon).filter(Boolean);
  const names = actorWeapons.length ? actorWeapons : draftWeapons;

  if (!names.length) return [makeTextAreaRow('Weapons', '', 'metadata.weaponsSummary', { wide: true, placeholder: 'No listed weapons. Add notes or weapon summary here.' })];

  return [makeTextAreaRow('Weapons', names.join('\n'), 'metadata.weaponsSummary', { wide: true, placeholder: 'One weapon per line, or summarize arcs/damage here.' })];
}

function buildSystemSummary(droidSystems = {}) {
  const parts = [];
  if (droidSystems.locomotion?.name) parts.push(`Locomotion: ${droidSystems.locomotion.name}`);
  if (droidSystems.processor?.name) parts.push(`Processor: ${droidSystems.processor.name}`);
  if (droidSystems.armor?.name) parts.push(`Armor: ${droidSystems.armor.name}`);
  if (asArray(droidSystems.appendages).length) parts.push(`Appendages: ${asArray(droidSystems.appendages).map(item => item?.name ?? item?.id ?? 'Appendage').join(', ')}`);
  if (asArray(droidSystems.sensors).length) parts.push(`Sensors: ${asArray(droidSystems.sensors).map(item => item?.name ?? item?.id ?? 'Sensor').join(', ')}`);
  if (asArray(droidSystems.accessories).length) parts.push(`Accessories: ${asArray(droidSystems.accessories).map(item => item?.name ?? item?.id ?? 'Accessory').join(', ')}`);
  return parts.join('\n');
}



function resolveDroidOwnerActor(droidActor, pendingDroid = {}) {
  if (!droidActor) return null;
  const droidSystems = droidActor.system?.droidSystems ?? {};
  const system = droidActor.system ?? {};
  const flags = droidActor.flags ?? {};
  const swseFlags = flags['foundryvtt-swse'] ?? flags['foundryvtt-swse'] ?? {};
  const storeFlags = swseFlags.storeAcquisition ?? flags.storeAcquisition ?? {};
  const pendingFlags = swseFlags.pendingApproval ?? flags.pendingApproval ?? {};
  const candidates = [
    pendingDroid.ownerActorId,
    droidSystems.ownerActorId,
    droidSystems.requestedByActorId,
    droidSystems.builtForActorId,
    droidSystems.createdForActorId,
    system.ownedByActorId,
    system.ownerActorId,
    system.storeAcquisition?.requestedByActorId,
    system.storeAcquisition?.ownerActorId,
    storeFlags.ownerActorId,
    storeFlags.requestedByActorId,
    pendingFlags.ownerActorId,
    pendingFlags.requestedByActorId,
    swseFlags.ownerActorId,
    swseFlags.requestedByActorId
  ].filter(Boolean);

  for (const id of candidates) {
    const owner = game.actors?.get?.(String(id));
    if (owner && owner.id !== droidActor.id) return owner;
  }

  const ownerUserId = swseFlags.ownerPlayerId ?? storeFlags.ownerUserId ?? system.storeAcquisition?.ownerUserId ?? null;
  if (ownerUserId) {
    const ownerUser = game.users?.get?.(ownerUserId) ?? Array.from(game.users ?? []).find((user) => user?.id === ownerUserId);
    if (ownerUser?.character && ownerUser.character.id !== droidActor.id) return ownerUser.character;
  }

  const playerOwner = Array.from(game.users ?? []).find((user) => !user?.isGM && Number(droidActor.ownership?.[user.id] ?? 0) >= 3 && user.character?.id && user.character.id !== droidActor.id);
  return playerOwner?.character ?? null;
}

function buildGenericActorCategories({ actor, approval, sourceType }) {
  const system = actor?.system ?? {};
  const draftData = approval?.draftData ?? {};
  const droidSystems = system.droidSystems ?? draftData.droidSystems ?? {};
  const ownerActor = approval?.ownerActorId ? game.actors.get(approval.ownerActorId) : null;
  const currentCredits = numberOrNull(ownerActor?.system?.credits) ?? 0;
  const approvalCost = approval?.costCredits ?? droidSystems?.credits?.spent ?? droidSystems?.totalCost ?? draftData?.cost ?? 0;
  const afterCredits = Math.max(0, currentCredits - (numberOrNull(approvalCost) ?? 0));
  const requestType = approval?.type ?? actor?.type ?? 'asset';
  const isDroid = requestType === 'droid' || actor?.type === 'droid' || !!system.droidSystems;
  const isVehicle = requestType === 'vehicle' || requestType === 'starship' || actor?.type === 'vehicle';

  const categories = [
    {
      id: 'identity',
      label: 'Identity',
      icon: 'fa-solid fa-id-card',
      rows: [
        makeEditableRow('Name', actor?.name ?? draftData?.name ?? 'Unnamed Asset', 'name'),
        makeReadonlyRow('Type', isDroid ? 'Droid' : isVehicle ? 'Starship / Vehicle' : requestType),
        makeReadonlyRow('Requested For', ownerActor?.name ?? approval?.ownerActorName ?? 'Unknown'),
        makeReadonlyRow('Draft Actor', actor?.name ?? 'No draft actor linked')
      ]
    },
    {
      id: 'cost',
      label: 'Cost & Ledger',
      icon: 'fa-solid fa-coins',
      rows: [
        makeReadonlyRow('Current Credits', displayCredits(currentCredits)),
        makeEditableRow('Approved Cost', approvalCost, 'costCredits', 'number', { suffix: 'cr' }),
        makeReadonlyRow('Credits After', displayCredits(afterCredits)),
        makeReadonlyRow('Submitted', approval?.timeSubmitted ?? (approval?.requestedAt ? new Date(approval.requestedAt).toLocaleString() : EMPTY))
      ]
    },
    {
      id: 'durability',
      label: 'Defenses & Durability',
      icon: 'fa-solid fa-shield-halved',
      rows: [
        makeEditableRow('HP Max', safeGet(actor, 'system.hp.max', safeGet(actor, 'system.hp.value', '')), 'system.hp.max', 'number'),
        makeEditableRow('Damage Reduction', safeGet(actor, 'system.damageReduction', safeGet(actor, 'system.dr', '')), 'system.damageReduction', 'number'),
        makeEditableRow('Shield Rating', safeGet(actor, 'system.shields.rating', safeGet(actor, 'system.shieldRating', '')), 'system.shields.rating', 'number'),
        makeEditableRow('Reflex', actorDefense(actor, 'reflex'), 'system.defenses.reflex.total', 'number'),
        makeEditableRow('Fortitude', actorDefense(actor, 'fortitude'), 'system.defenses.fortitude.total', 'number'),
        makeEditableRow('Will', actorDefense(actor, 'will'), 'system.defenses.will.total', 'number')
      ]
    }
  ];

  if (isVehicle) {
    categories.push({
      id: 'movement',
      label: 'Movement & Capacity',
      icon: 'fa-solid fa-gauge-high',
      rows: [
        makeEditableRow('Speed', safeGet(actor, 'system.speed', draftData?.speed ?? ''), 'system.speed'),
        makeEditableRow('Hyperdrive', safeGet(actor, 'system.hyperdrive', safeGet(actor, 'system.hyperdrive_class', '')), 'system.hyperdrive'),
        makeEditableRow('Crew', safeGet(actor, 'system.crew', draftData?.crew ?? ''), 'system.crew'),
        makeEditableRow('Passengers', safeGet(actor, 'system.passengers', draftData?.passengers ?? ''), 'system.passengers'),
        makeEditableRow('Cargo', safeGet(actor, 'system.cargo', draftData?.cargo ?? ''), 'system.cargo')
      ]
    });
  }

  if (isDroid) {
    categories.push({
      id: 'droid-systems',
      label: 'Droid Systems',
      icon: 'fa-solid fa-robot',
      rows: [
        makeEditableRow('Degree', droidSystems.degree ?? '', 'system.droidSystems.degree'),
        makeEditableRow('Size', droidSystems.size ?? '', 'system.droidSystems.size'),
        makeEditableRow('Locomotion', droidSystems.locomotion?.name ?? '', 'system.droidSystems.locomotion.name'),
        makeEditableRow('Processor', droidSystems.processor?.name ?? '', 'system.droidSystems.processor.name'),
        makeEditableRow('Armor', droidSystems.armor?.name ?? '', 'system.droidSystems.armor.name'),
        makeTextAreaRow('Installed Systems', buildSystemSummary(droidSystems), 'metadata.systemsSummary', { wide: true, placeholder: 'Summarize appendages, sensors, accessories, and GM restrictions.' })
      ]
    });
  }

  categories.push({
    id: 'weapons',
    label: 'Weapons & Equipment',
    icon: 'fa-solid fa-crosshairs',
    rows: buildWeaponRows(actor, draftData)
  });

  categories.push({
    id: 'notes',
    label: 'GM Notes & Restrictions',
    icon: 'fa-solid fa-clipboard-list',
    rows: [
      ...(draftData?.details ? [makeReadonlyRow('Request Details', draftData.details, { wide: true })] : []),
      makeTextAreaRow('Approval Notes', approval?.metadata?.gmNotes ?? draftData?.notes ?? '', 'metadata.gmNotes', { wide: true, placeholder: 'Restrictions, assignment notes, changed loadout, local availability, etc.' })
    ]
  });

  return categories.map((category) => ({
    ...category,
    rows: category.rows.map((row) => ({
      ...row,
      fieldId: row.inputName ? `${sourceType}-${category.id}-${row.inputName}`.replace(/[^a-zA-Z0-9_-]/g, '-') : null,
      originalValue: row.value ?? row.displayValue ?? ''
    }))
  }));
}



function buildFactionSuggestionRequest(row) {
  const record = row.record ?? {};
  const categories = [
    {
      id: 'faction-request',
      label: 'Faction Suggestion',
      icon: 'fa-solid fa-people-arrows',
      rows: [
        makeEditableRow('Faction Name', record.name ?? record.factionName ?? 'Suggested Faction', 'name'),
        makeEditableRow('Type', record.type ?? 'Faction', 'type'),
        makeEditableRow('Planet', record.planet ?? '', 'planet'),
        makeEditableRow('System', record.system ?? '', 'system'),
        makeEditableRow('Relationship', record.relationshipType ?? 'known', 'relationshipType'),
        makeTextAreaRow('Player Notes', record.notes ?? '', 'notes', { wide: true })
      ]
    },
    {
      id: 'gm-governance',
      label: 'GM Governance',
      icon: 'fa-solid fa-scale-balanced',
      rows: [
        makeEditableRow('Starting Score', record.score ?? 0, 'score', 'number'),
        makeTextAreaRow('Benefits', record.benefits ?? '', 'benefits', { wide: true, placeholder: 'GM-assessed benefits or consequences.' }),
        makeTextAreaRow('GM Notes', record.gmNotes ?? '', 'gmNotes', { wide: true, placeholder: 'Private governance notes.' })
      ]
    }
  ].map((category) => ({
    ...category,
    rows: category.rows.map((field) => ({
      ...field,
      fieldId: field.inputName ? `faction-suggestion-${category.id}-${field.inputName}`.replace(/[^a-zA-Z0-9_-]/g, '-') : null,
      originalValue: field.value ?? field.displayValue ?? ''
    }))
  }));

  return {
    key: `faction:${row.actorId}:${record.id}`,
    sourceType: 'faction-suggestion',
    actorId: row.actorId,
    factionRecordId: record.id,
    type: 'faction-suggestion',
    typeLabel: 'Faction Suggestion Review',
    title: record.name ?? record.factionName ?? 'Suggested Faction',
    subtitle: `${row.actorName} · ${record.type ?? 'Faction'} · pending approval`,
    ownerLabel: row.actorName,
    costLabel: 'Faction Standing',
    submittedLabel: record.updatedAt ? new Date(record.updatedAt).toLocaleString() : (record.createdAt ? new Date(record.createdAt).toLocaleString() : EMPTY),
    icon: 'fa-solid fa-people-arrows',
    tone: 'faction',
    categories,
    warnings: []
  };
}

function buildGameSettlementRequest(session) {
  const credits = session?.escrow?.credits ?? {};
  const isTableBalanceSettlement = credits.payoutMode === 'table-credit-balances' && credits.payoutBalances && typeof credits.payoutBalances === 'object';
  const payoutBalances = isTableBalanceSettlement ? credits.payoutBalances : {};
  const payoutPolicies = asArray(credits.payoutPolicies);
  const policy = credits.policy ?? payoutPolicies[0]?.policy ?? {};
  const requested = numberOrNull(credits.payoutRequested)
    ?? (isTableBalanceSettlement ? Object.values(payoutBalances).reduce((sum, value) => sum + (numberOrNull(value) ?? 0), 0) : (numberOrNull(credits.pot) ?? 0));
  const recommended = numberOrNull(policy.recommendedPayout ?? credits.payoutApproved)
    ?? (isTableBalanceSettlement
      ? payoutPolicies.reduce((sum, entry) => sum + (numberOrNull(entry?.policy?.approvedPayout ?? entry?.requestedPayout) ?? 0), 0)
      : requested);
  const winnerSeat = asArray(session?.seats).find((seat) => seat?.seatId === credits.winnerSeatId) ?? null;
  const winnerActor = winnerSeat?.actorId ? game.actors.get(winnerSeat.actorId) : null;
  const recipientRows = isTableBalanceSettlement
    ? Object.entries(payoutBalances)
      .filter(([_seatId, amount]) => (numberOrNull(amount) ?? 0) > 0)
      .map(([seatId, amount]) => {
        const seat = asArray(session?.seats).find((entry) => entry?.seatId === seatId) ?? null;
        const actor = seat?.actorId ? game.actors.get(seat.actorId) : null;
        return { seatId, seat, actor, amount: numberOrNull(amount) ?? 0 };
      })
    : [];
  const submitted = credits.pendingSettlementAt ? new Date(credits.pendingSettlementAt).toLocaleString() : EMPTY;
  const settlementLabel = isTableBalanceSettlement ? 'Table-Credit Cash-Out' : 'Winner Payout';
  const recipientSummary = isTableBalanceSettlement
    ? (recipientRows.length ? recipientRows.map((row) => `${row.seat?.displayName ?? row.seatId}: ${displayCredits(row.amount)}`).join('; ') : 'No positive table-credit balances')
    : (winnerSeat?.displayName ?? 'Unknown');
  const categories = [
    {
      id: 'game-result',
      label: 'Game Result',
      icon: 'fa-solid fa-dice',
      rows: [
        makeReadonlyRow('Game', session?.title ?? 'Game Table'),
        makeReadonlyRow('Mode', session?.rulesMode === 'wagered' ? 'Wagered Credits' : 'Practice / Non-wagered'),
        makeReadonlyRow('Settlement Type', settlementLabel),
        makeReadonlyRow(isTableBalanceSettlement ? 'Recipients' : 'Winner', recipientSummary, { wide: isTableBalanceSettlement }),
        ...(isTableBalanceSettlement ? [] : [makeReadonlyRow('Winner Actor', winnerActor?.name ?? 'No actor-backed wallet')]),
        makeReadonlyRow('Requested Payout', displayCredits(requested)),
        makeReadonlyRow('Policy', policy.message ?? credits.settlementMessage ?? 'GM settlement required', { wide: true })
      ]
    },
    {
      id: 'settlement',
      label: 'GM Settlement',
      icon: 'fa-solid fa-scale-balanced',
      rows: [
        makeEditableRow(isTableBalanceSettlement ? 'Approved Total' : 'Approved Payout', recommended, 'approvedPayout', 'number', { suffix: 'cr' }),
        makeTextAreaRow('GM Reason', credits.settlementMessage ?? '', 'metadata.gmSettlementReason', { wide: true, placeholder: 'Explain the approved, capped, voided, or adjusted campaign payout.' })
      ]
    }
  ].map((category) => ({
    ...category,
    rows: category.rows.map((row) => ({
      ...row,
      fieldId: row.inputName ? `game-settlement-${category.id}-${row.inputName}`.replace(/[^a-zA-Z0-9_-]/g, '-') : null,
      originalValue: row.value ?? row.displayValue ?? ''
    }))
  }));

  const missingActorWarnings = isTableBalanceSettlement
    ? recipientRows
      .filter((row) => !row.actor && !['ai', 'npc'].includes(String(row.seat?.type || '').toLowerCase()) && !row.seat?.aiProfile)
      .map((row) => `${row.seat?.displayName ?? row.seatId} does not have an actor-backed wallet.`)
    : (winnerActor ? [] : ['Winner does not have an actor-backed wallet. Approval cannot pay credits until fixed.']);

  return {
    key: `game:${session.id}`,
    sourceType: 'game-settlement',
    sessionId: session.id,
    type: 'game-settlement',
    typeLabel: isTableBalanceSettlement ? 'Game Cash-Out Review' : 'Game Payout Review',
    title: session?.title ?? 'Pending Game Settlement',
    subtitle: `${isTableBalanceSettlement ? 'Table balances' : (winnerSeat?.displayName ?? 'Unknown winner')} · requested ${displayCredits(requested)}`,
    ownerLabel: isTableBalanceSettlement ? 'Multiple recipients' : (winnerSeat?.displayName ?? 'Unknown'),
    costLabel: displayCredits(requested),
    submittedLabel: submitted,
    icon: 'fa-solid fa-dice-d20',
    tone: 'game',
    categories,
    warnings: [
      ...missingActorWarnings,
      ...(requested <= 0 ? ['No requested payout is recorded.'] : []),
      ...(policy?.caps?.effectiveCap ? [`Automated cap was ${displayCredits(policy.caps.effectiveCap)}.`] : [])
    ]
  };
}

function buildDroidActorRequest(pendingDroid) {
  const actor = game.actors.get(pendingDroid.actorId);
  const droidSystems = actor?.system?.droidSystems ?? {};
  const ownerActor = pendingDroid.ownerActorId ? game.actors.get(pendingDroid.ownerActorId) : resolveDroidOwnerActor(actor, pendingDroid);
  const approval = {
    type: 'droid',
    ownerActorId: ownerActor?.id ?? pendingDroid.ownerActorId ?? null,
    ownerActorName: ownerActor?.name ?? pendingDroid.ownerName,
    requestedAt: droidSystems.buildHistory?.[0]?.timestamp,
    timeSubmitted: pendingDroid.createdAt,
    costCredits: droidSystems.credits?.spent ?? droidSystems.totalCost ?? pendingDroid.cost ?? 0,
    draftData: { name: actor?.name ?? pendingDroid.actorName, droidSystems }
  };
  const cost = numberOrNull(approval.costCredits) ?? 0;
  const categories = buildGenericActorCategories({ actor, approval, sourceType: 'pending-droid' });

  return {
    key: `droid:${pendingDroid.actorId}`,
    sourceType: 'pending-droid',
    actorId: pendingDroid.actorId,
    requestIndex: null,
    type: 'droid',
    typeLabel: 'Droid Acquisition Review',
    title: actor?.name ?? pendingDroid.actorName ?? 'Pending Droid',
    subtitle: `${pendingDroid.degree ?? 'Unknown degree'} · ${pendingDroid.size ?? 'Medium'} · ${displayCredits(cost)}`,
    ownerLabel: ownerActor?.name ?? pendingDroid.ownerName ?? 'Unknown',
    costLabel: displayCredits(cost),
    submittedLabel: pendingDroid.createdAt ?? EMPTY,
    icon: 'fa-solid fa-robot',
    tone: 'droid',
    categories,
    warnings: [
      ...(actor ? [] : ['Draft droid actor could not be found.']),
      ...(cost <= 0 ? ['No credit cost recorded for this droid.'] : []),
      ...(ownerActor ? [] : ['Owning character actor could not be resolved. Approval will fail closed until ownership is fixed.'])
    ]
  };
}


function buildStoreItemApprovalRequest(approval, index) {
  const ownerActor = game.actors.get(approval.ownerActorId) ?? null;
  const submitted = approval.requestedAt ? new Date(approval.requestedAt).toLocaleString() : approval.timeSubmitted ?? EMPTY;
  const items = asArray(approval.approvalItems);
  const cost = numberOrNull(approval.costCredits) ?? items.reduce((sum, item) => sum + (numberOrNull(item?.finalCost ?? item?.cost) ?? 0), 0);
  const currentCredits = numberOrNull(ownerActor?.system?.credits) ?? 0;
  const itemSummary = items.length
    ? items.map((item) => `${item.name ?? 'Store item'} (${displayCredits(item.finalCost ?? item.cost ?? 0)})`).join('\n')
    : (approval.draftData?.details ?? 'No item detail recorded.');
  const categories = [
    {
      id: 'request',
      label: 'Store Request',
      icon: 'fa-solid fa-store',
      rows: [
        makeReadonlyRow('Requested For', ownerActor?.name ?? approval.ownerActorName ?? 'Unknown'),
        makeReadonlyRow('Items', itemSummary, { wide: true }),
        makeReadonlyRow('Submitted', submitted),
        makeReadonlyRow('Policy', 'GM approval required before purchase')
      ]
    },
    {
      id: 'cost',
      label: 'Cost & Ledger',
      icon: 'fa-solid fa-coins',
      rows: [
        makeReadonlyRow('Current Credits', displayCredits(currentCredits)),
        makeEditableRow('Approved Cost', cost, 'costCredits', 'number', { suffix: 'cr' }),
        makeReadonlyRow('Credits After', displayCredits(Math.max(0, currentCredits - cost)))
      ]
    },
    {
      id: 'notes',
      label: 'GM Notes',
      icon: 'fa-solid fa-clipboard-list',
      rows: [
        makeTextAreaRow('Approval Notes', approval?.metadata?.gmNotes ?? '', 'metadata.gmNotes', { wide: true, placeholder: 'Reason, restrictions, altered price, or sourcing note.' })
      ]
    }
  ].map((category) => ({
    ...category,
    rows: category.rows.map((row) => ({
      ...row,
      fieldId: row.inputName ? `store-item-${category.id}-${row.inputName}`.replace(/[^a-zA-Z0-9_-]/g, '-') : null,
      originalValue: row.value ?? row.displayValue ?? ''
    }))
  }));

  return {
    key: `custom:${index}`,
    // Phase 6 CORRECTION 9 — an array index is not stable identity (another
    // request appearing/disappearing before the GM clicks through can shift
    // it onto a different record). When the underlying pending-purchase
    // record already carries its own persistent id (pending_store_item_...),
    // expose it here so a caller (GMCampaignContextService.attentionItems())
    // can select by that real id instead; buildViewModel()'s own selection
    // match below accepts either. The mutation path (approve/deny) still
    // uses the index-based `key` unchanged — selection identity and
    // mutation bookkeeping are deliberately kept separate.
    stableKey: approval?.id ? `custom-id:${approval.id}` : '',
    sourceType: 'store-item-approval',
    actorId: ownerActor?.id ?? null,
    requestIndex: index,
    type: 'store-item',
    typeLabel: 'Store Purchase Review',
    title: approval.draftData?.name ?? (items.length === 1 ? items[0].name : `${items.length} store items`),
    subtitle: `${ownerActor?.name ?? approval.ownerActorName ?? 'Unknown'} · ${displayCredits(cost)}`,
    ownerLabel: ownerActor?.name ?? approval.ownerActorName ?? 'Unknown',
    costLabel: displayCredits(cost),
    submittedLabel: submitted,
    icon: 'fa-solid fa-cart-shopping',
    tone: 'store',
    categories,
    warnings: [
      ...(ownerActor ? [] : ['Owner actor could not be found. Approval cannot deduct credits until fixed.']),
      ...(ownerActor && currentCredits < cost ? [`${ownerActor.name} has ${displayCredits(currentCredits)} but this request costs ${displayCredits(cost)}.`] : []),
      ...(items.length ? [] : ['No approval item payload is recorded.'])
    ]
  };
}


function buildShipyardRequestCategories({ actor, approval, ownerActor, cost, currentCredits, submitted }) {
  const build = approval?.modificationData ?? approval?.buildSpec ?? {};
  const stockShip = build.stockShip ?? approval?.stockShip ?? {};
  const modifications = asArray(build.modifications ?? approval?.modifications);
  const frameName = stockShip?.name ?? approval?.vehicleTemplateName ?? approval?.draftData?.baseTemplate ?? 'Unknown frame';
  const frameCost = numberOrNull(stockShip?.cost) ?? 0;
  const modCost = modifications
    .filter((mod) => !mod?._remove)
    .reduce((sum, mod) => sum + (numberOrNull(mod?.finalCost ?? mod?.cost) ?? 0), 0);
  const epUsed = modifications
    .filter((mod) => !mod?._remove)
    .reduce((sum, mod) => sum + (numberOrNull(mod?.emplacementPoints ?? mod?.ep) ?? 0), 0);
  const epAvailable = numberOrNull(stockShip?.unusedEmplacementPoints ?? stockShip?.unusedEP) ?? null;
  const approvalReason = approval?.metadata?.approvalReason ?? approval?.approvalReason ?? 'GM approval required.';

  const modRows = modifications.length
    ? modifications.flatMap((mod, index) => {
      const name = mod?.name ?? mod?.id ?? `Modification ${index + 1}`;
      return [
        makeEditableRow(`${name} · Name`, name, `modificationData.modifications.${index}.name`, 'text', { wide: true }),
        makeEditableRow(`${name} · Category`, mod?.category ?? '', `modificationData.modifications.${index}.category`, 'text'),
        makeEditableRow(`${name} · EP`, numberOrNull(mod?.emplacementPoints ?? mod?.ep) ?? 0, `modificationData.modifications.${index}.emplacementPoints`, 'number'),
        makeEditableRow(`${name} · Final Cost`, numberOrNull(mod?.finalCost ?? mod?.cost) ?? 0, `modificationData.modifications.${index}.finalCost`, 'number', { suffix: 'cr' }),
        makeCheckboxRow(`${name} · Remove`, !!mod?._remove, `modificationData.modifications.${index}._remove`)
      ];
    })
    : [makeTextAreaRow('Installed Modifications', approval?.draftData?.details ?? '', 'metadata.modificationSummary', { wide: true, placeholder: 'No modification payload recorded.' })];

  const categories = [
    {
      id: 'shipyard-frame',
      label: 'Shipyard Build',
      icon: 'fa-solid fa-rocket',
      rows: [
        makeEditableRow('Frame', frameName, 'modificationData.stockShip.name', 'text'),
        makeEditableRow('Model Name', approval?.draftData?.name ?? actor?.name ?? frameName, 'name', 'text'),
        makeReadonlyRow('Requested For', ownerActor?.name ?? approval?.ownerActorName ?? 'Unknown'),
        makeReadonlyRow('Draft Actor', actor?.name ?? 'No draft actor linked'),
        makeReadonlyRow('Submitted', submitted),
        makeReadonlyRow('Approval Reason', approvalReason, { wide: true })
      ]
    },
    {
      id: 'shipyard-cost',
      label: 'Cost & Ledger',
      icon: 'fa-solid fa-coins',
      rows: [
        makeReadonlyRow('Current Credits', displayCredits(currentCredits)),
        makeEditableRow('Approved Cost', cost, 'costCredits', 'number', { suffix: 'cr' }),
        makeReadonlyRow('Credits After Approval', displayCredits(currentCredits - cost)),
        makeEditableRow('Frame Cost', frameCost, 'modificationData.stockShip.cost', 'number', { suffix: 'cr' }),
        makeReadonlyRow('Modification Cost', displayCredits(modCost))
      ]
    },
    {
      id: 'shipyard-resources',
      label: 'Emplacement & Systems',
      icon: 'fa-solid fa-screwdriver-wrench',
      rows: [
        makeEditableRow('Base EP', numberOrNull(stockShip?.emplacementPoints) ?? 0, 'modificationData.stockShip.emplacementPoints', 'number'),
        makeEditableRow('Unused EP Pool', epAvailable === null ? 0 : epAvailable, 'modificationData.stockShip.unusedEmplacementPoints', 'number'),
        makeReadonlyRow('EP Used', epUsed),
        makeReadonlyRow('EP Remaining', epAvailable === null ? EMPTY : epAvailable - epUsed),
        ...modRows
      ]
    },
    {
      id: 'shipyard-stats',
      label: 'Frame Stats',
      icon: 'fa-solid fa-gauge-high',
      rows: [
        makeEditableRow('Size', stockShip?.size ?? safeGet(actor, 'system.size', ''), 'modificationData.stockShip.size', 'text'),
        makeEditableRow('HP', stockShip?.hitPoints ?? safeGet(actor, 'system.hp.max', 1), 'modificationData.stockShip.hitPoints', 'number'),
        makeEditableRow('DR', stockShip?.dr ?? safeGet(actor, 'system.dr', 0), 'modificationData.stockShip.dr', 'number'),
        makeEditableRow('Armor', stockShip?.armor ?? safeGet(actor, 'system.armor', 0), 'modificationData.stockShip.armor', 'number'),
        makeEditableRow('Strength', stockShip?.strength ?? safeGet(actor, 'system.attributes.str.value', ''), 'modificationData.stockShip.strength', 'number'),
        makeEditableRow('Dexterity', stockShip?.dexterity ?? safeGet(actor, 'system.attributes.dex.value', ''), 'modificationData.stockShip.dexterity', 'number'),
        makeEditableRow('Intelligence', stockShip?.intelligence ?? safeGet(actor, 'system.attributes.int.value', ''), 'modificationData.stockShip.intelligence', 'number'),
        makeEditableRow('Crew', stockShip?.crew ?? safeGet(actor, 'system.crew', 0), 'modificationData.stockShip.crew', 'number'),
        makeEditableRow('Passengers', stockShip?.passengers ?? safeGet(actor, 'system.passengers', 0), 'modificationData.stockShip.passengers', 'number'),
        makeEditableRow('Cargo', stockShip?.cargoCapacity ?? safeGet(actor, 'system.cargoCapacity', ''), 'modificationData.stockShip.cargoCapacity', 'text'),
        makeEditableRow('Consumables', stockShip?.consumables ?? safeGet(actor, 'system.consumables', ''), 'modificationData.stockShip.consumables', 'text'),
        makeEditableRow('Character Speed', stockShip?.speedCharacter ?? safeGet(actor, 'system.speedCharacter', ''), 'modificationData.stockShip.speedCharacter', 'text'),
        makeEditableRow('Starship Speed', stockShip?.speedStarship ?? safeGet(actor, 'system.speedStarship', ''), 'modificationData.stockShip.speedStarship', 'text')
      ]
    },
    {
      id: 'shipyard-notes',
      label: 'GM Notes & Restrictions',
      icon: 'fa-solid fa-clipboard-list',
      rows: [
        makeTextAreaRow('Approval Notes', approval?.metadata?.gmNotes ?? '', 'metadata.gmNotes', { wide: true, placeholder: 'Restrictions, altered price, source, delivery delay, or campaign notes.' })
      ]
    }
  ];

  return categories.map((category) => ({
    ...category,
    rows: category.rows.map((row) => ({
      ...row,
      fieldId: row.inputName ? `store-shipyard-${category.id}-${row.inputName}`.replace(/[^a-zA-Z0-9_-]/g, '-') : null,
      originalValue: row.value ?? row.displayValue ?? ''
    }))
  }));
}

/** A Party Fund vehicle-ammunition request (approvalKind vehicle-ammunition-party-fund): read-only review; approval settles through VehicleAmmunitionPurchaseService. */
function buildVehicleAmmunitionApprovalRequest(approval, index) {
  const requester = game.actors.get(approval.ownerActorId) ?? null;
  const vehicle = game.actors.get(approval.vehicleId) ?? null;
  const submitted = approval.requestedAt ? new Date(approval.requestedAt).toLocaleString() : EMPTY;
  const cost = numberOrNull(approval.costCredits) ?? 0;
  const fundEnabled = game.settings?.get?.('foundryvtt-swse', 'holonetPartyFundEnabled') === true;
  const fundBalance = numberOrNull(game.settings?.get?.('foundryvtt-swse', 'holonetPartyFundBalance')) ?? 0;
  const state = approval.state ?? 'pending';
  const categories = [
    { id: 'request', label: 'Ammunition Request', icon: 'fa-solid fa-bullseye', rows: [
      makeReadonlyRow('Requested By', requester?.name ?? approval.ownerActorName ?? 'Unknown'),
      makeReadonlyRow('Vehicle', vehicle?.name ?? approval.vehicleName ?? 'Unknown'),
      ...(approval.resource ? [makeReadonlyRow('Resource', approval.resource === 'fuel' ? `${approval.days} fuel-day(s)` : `${approval.days} day(s) of consumables`)] : [
        makeReadonlyRow('Launcher', approval.launcherName ?? approval.launcherKey ?? 'Unknown'),
        makeReadonlyRow('Ammunition', `${approval.units} × ${approval.ammunitionLabel ?? approval.ammunitionId}`)]),
      makeReadonlyRow('Submitted', submitted),
      makeReadonlyRow('State', state)
    ] },
    { id: 'cost', label: 'Party Fund', icon: 'fa-solid fa-coins', rows: [
      makeReadonlyRow('Payment Source', 'Party Fund (GM approval required)'),
      makeReadonlyRow('Price Each', displayCredits(approval.unitPrice ?? 0)),
      makeReadonlyRow('Total Requested', displayCredits(cost)),
      makeReadonlyRow('Fund Balance', fundEnabled ? displayCredits(fundBalance) : 'Party Fund is disabled'),
      makeReadonlyRow('Fund After', fundEnabled ? displayCredits(Math.max(0, fundBalance - cost)) : EMPTY)
    ] }
  ].map((category) => ({ ...category, rows: category.rows.map((row) => ({ ...row, fieldId: null, originalValue: row.value ?? row.displayValue ?? '' })) }));
  return {
    key: `custom:${index}`, stableKey: approval?.id ? `custom-id:${approval.id}` : '', sourceType: 'store-custom', actorId: requester?.id ?? null, requestIndex: index,
    type: 'vehicle-ammunition', typeLabel: approval.resource ? 'Party Fund Logistics Purchase' : 'Party Fund Ammunition Purchase', title: approval.draftData?.name ?? 'Vehicle ammunition',
    subtitle: `${requester?.name ?? approval.ownerActorName ?? 'Unknown'} · ${displayCredits(cost)}`, ownerLabel: requester?.name ?? approval.ownerActorName ?? 'Unknown',
    costLabel: displayCredits(cost), submittedLabel: submitted, icon: 'fa-solid fa-rocket', tone: 'vehicle', categories,
    warnings: [
      ...(fundEnabled ? [] : ['The Party Fund is disabled: this request cannot be approved until it is re-enabled (or reject it).']),
      ...(fundEnabled && fundBalance < cost ? [`The Party Fund has ${displayCredits(fundBalance)} but this request needs ${displayCredits(cost)}.`] : []),
      ...(vehicle ? [] : ['The vehicle could not be found: approval will fail without moving any credits.']),
      ...(state === 'settling' ? ['A settlement is in progress (or was interrupted). It will not be retried automatically.'] : []),
      ...(state === 'indeterminate' ? ['INDETERMINATE: the Party Fund rollback could not be proven. Reconcile the Party Fund ledger and the vehicle reserve by hand.'] : [])
    ]
  };
}

function buildStoreApprovalRequest(approval, index) {
  if (['vehicle-ammunition-party-fund', 'vehicle-logistics-party-fund'].includes(approval?.approvalKind)) return buildVehicleAmmunitionApprovalRequest(approval, index);
  if (approval?.type === 'store-item' || approval?.approvalKind === 'store-policy-item') return buildStoreItemApprovalRequest(approval, index);

  const draftActor = game.actors.get(approval.draftActorId) ?? null;
  const ownerActor = game.actors.get(approval.ownerActorId) ?? null;
  const type = approval.type === 'vehicle' ? 'starship' : (approval.type || draftActor?.type || 'custom');
  const isDroid = type === 'droid';
  const isShip = type === 'starship' || type === 'vehicle';
  const submitted = approval.requestedAt ? new Date(approval.requestedAt).toLocaleString() : approval.timeSubmitted ?? EMPTY;
  const cost = numberOrNull(approval.costCredits) ?? 0;
  const currentCredits = numberOrNull(ownerActor?.system?.credits) ?? 0;
  const categories = isShip
    ? buildShipyardRequestCategories({ actor: draftActor, approval: { ...approval, ownerActorName: ownerActor?.name ?? approval.ownerActorName, timeSubmitted: submitted }, ownerActor, cost, currentCredits, submitted })
    : buildGenericActorCategories({ actor: draftActor, approval: { ...approval, ownerActorName: ownerActor?.name ?? approval.ownerActorName, timeSubmitted: submitted }, sourceType: 'store-custom' });
  const warnings = [];

  if (!draftActor) warnings.push('No draft actor is linked to this request. Approval will fail closed until the draft actor is restored.');
  if (!ownerActor) warnings.push('Owner actor could not be found. Approval cannot deduct credits until fixed.');
  if (ownerActor && currentCredits < cost) warnings.push(`${ownerActor.name} has ${displayCredits(currentCredits)} but this request costs ${displayCredits(cost)}.`);
  if (isShip && !approval?.modificationData) warnings.push('No Shipyard build payload is recorded; review the draft actor before approving.');

  return {
    key: `custom:${index}`,
    // See buildStoreItemApprovalRequest()'s identical comment — index is
    // not stable identity; expose the record's own persistent id
    // (pending_droid_.../pending_vehicle_...) when it has one.
    stableKey: approval?.id ? `custom-id:${approval.id}` : '',
    sourceType: 'store-custom',
    actorId: draftActor?.id ?? null,
    requestIndex: index,
    type,
    typeLabel: isDroid ? 'Droid Acquisition Review' : isShip ? 'Starship Acquisition Review' : 'GM Approval Review',
    title: draftActor?.name ?? approval.draftData?.name ?? 'Custom Asset',
    subtitle: `${ownerActor?.name ?? approval.ownerActorName ?? 'Unknown'} · ${displayCredits(cost)}`,
    ownerLabel: ownerActor?.name ?? approval.ownerActorName ?? 'Unknown',
    costLabel: displayCredits(cost),
    submittedLabel: submitted,
    icon: isDroid ? 'fa-solid fa-robot' : isShip ? 'fa-solid fa-rocket' : 'fa-solid fa-clipboard-check',
    tone: isDroid ? 'droid' : isShip ? 'vehicle' : 'generic',
    categories,
    warnings
  };
}

export class GMApprovalsSurfaceService {
  static async buildViewModel(host) {
    await host._loadPendingDroids();
    await host._loadStorePendingApprovals();
    // FC-039: player sale requests (`pendingSales`) are resolved on the GM Store surface, not here. They are NOT merged into
    // approvalRequests (that would need pending-sale authorization decisions, NEW-6/WP-41); we only count them so this
    // surface does not claim the queue is clear while a sale waits, and point the GM at the surface that resolves them.
    if (typeof host._loadStorePendingSales === 'function') await host._loadStorePendingSales();
    const pendingSalesCount = Array.isArray(host.pendingSales) ? host.pendingSales.length : 0;

    const droidRequests = host.pendingDroids.map((pending) => buildDroidActorRequest(pending));
    const storeRequests = host.storeApprovals.map((approval, index) => buildStoreApprovalRequest(approval, index));
    const gameRequests = GameSessionStore.getAllSessions()
      .filter((session) => session?.escrow?.credits?.status === 'pending-gm-settlement')
      .map((session) => buildGameSettlementRequest(session));
    const factionRequests = FactionRegistryService.getPendingSuggestions().map((row) => buildFactionSuggestionRequest(row));
    // TI-3 (TX-10): every mutation button carries `actionKey`: the record's own persistent id when it has one (custom-id:<id>), otherwise the existing key.
    // A bare `custom:<index>` names whatever record occupies that slot WHEN THE BUTTON IS CLICKED, which after another GM/tab changed the queue is a
    // different request (this surface's DOM is not re-rendered by another client's change).
    const approvalRequests = [...gameRequests, ...droidRequests, ...storeRequests, ...factionRequests]
      .map((request) => ({ ...request, actionKey: request.stableKey || request.key }));

    // Phase 6 CORRECTION 9 — a selection may arrive as either the legacy
    // index-based `key` (this surface's own row clicks) or the stable
    // `stableKey` (a custom-purchase record's own persistent id, used by
    // GMCampaignContextService.attentionItems()/Home's exact navigation so
    // a target survives another request being added/removed/reordered
    // before the GM clicks through). Accept both; mutation buttons still
    // read selectedApproval.actionKey (TI-3: the stable id when the record has
    // one) from the current render below.
    const matchesSelection = (request) => request.key === host.selectedApprovalKey || (request.stableKey && request.stableKey === host.selectedApprovalKey);
    if (!approvalRequests.some(matchesSelection)) {
      host.selectedApprovalKey = approvalRequests[0]?.key ?? null;
      host.approvalEditMode = false;
      host.approvalDenyMode = false;
    }

    const selectedApproval = approvalRequests.find(matchesSelection) ?? approvalRequests[0] ?? null;
    const hasRequests = approvalRequests.length > 0;

    return {
      pageTitle: 'Approvals',
      pageDescription: 'Review game payout settlements, ship and droid acquisition packets, approve unchanged, approve with inline edits, or deny with a player-facing reason.',
      pendingDroids: host.pendingDroids,
      storeApprovals: host.storeApprovals,
      hasPendingDroids: host.pendingDroids.length > 0,
      hasPendingApprovals: host.storeApprovals.length > 0,
      approvalRequests,
      selectedApproval,
      hasApprovalRequests: hasRequests,
      pendingSalesCount,
      hasPendingSales: pendingSalesCount > 0,
      pendingSalesLabel: pendingSalesCount === 1 ? '1 player sale request is waiting' : `${pendingSalesCount} player sale requests are waiting`,
      approvalEditMode: !!host.approvalEditMode,
      approvalDenyMode: !!host.approvalDenyMode,
      approvalQueueCounts: {
        total: approvalRequests.length,
        games: approvalRequests.filter((request) => request.type === 'game-settlement').length,
        droids: approvalRequests.filter((request) => request.type === 'droid').length,
        ships: approvalRequests.filter((request) => request.type === 'starship' || request.type === 'vehicle').length,
        storeItems: approvalRequests.filter((request) => request.type === 'store-item').length,
        factions: approvalRequests.filter((request) => request.type === 'faction-suggestion').length
      }
    };
  }
}
