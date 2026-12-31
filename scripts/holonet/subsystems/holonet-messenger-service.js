/**
 * Holonet Messenger Service
 *
 * Threaded datapad messaging over the existing Holonet engine.
 * This service intentionally owns Messenger UX state, invite handshakes,
 * thread membership, GM oversight, and credit-transfer messages while leaving
 * actual actor mechanics to canonical engines.
 */

import { ActorEngine } from '/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js';
import { SWSELogger } from '/systems/foundryvtt-swse/scripts/utils/logger.js';
import { TransactionEngine } from '/systems/foundryvtt-swse/scripts/engine/store/transaction-engine.js';
import * as JobLines from '/systems/foundryvtt-swse/scripts/engine/store/settlement/job-entitlements.js';
import { settlementChainSettingOn } from '/systems/foundryvtt-swse/scripts/engine/store/settlement/foundry-adapters.js';
import { StoreAcquisitionService } from '/systems/foundryvtt-swse/scripts/engine/store/acquisition-service.js';
import { ownershipReplacement } from '/systems/foundryvtt-swse/scripts/engine/store/resale-authority.js';
import { buildAssetTradeOwnershipUpdate, verifyAssetTradeOwnership } from '/systems/foundryvtt-swse/scripts/engine/assets/asset-trade-ownership.js';
import { AssetGrantService } from '/systems/foundryvtt-swse/scripts/engine/assets/AssetGrantService.js';
import { HolonetStorage } from './holonet-storage.js';
import { HolonetThreadService } from './holonet-thread-service.js';
import { HolonetAudience } from '../contracts/holonet-audience.js';
import { HolonetSender } from '../contracts/holonet-sender.js';
import { HolonetRecipient } from '../contracts/holonet-recipient.js';
import { HolonetDeliveryRouter } from './holonet-delivery-router.js';
import { MessengerSource } from '../sources/messenger-source.js';
import { PERSONA_TYPE, RECIPIENT_TYPE, SOURCE_FAMILY, SURFACE_TYPE, INTENT_TYPE, RECORD_TYPE } from '../contracts/enums.js';
import { HolonetSocketService } from './holonet-socket-service.js';
import { HolonetPreferences } from '../holonet-preferences.js';
import { HolonetNoticeCenterService } from './holonet-notice-center-service.js';
import { applyXP } from '/systems/foundryvtt-swse/scripts/engine/progression/xp-engine.js';
import { FactionRegistryService } from '/systems/foundryvtt-swse/scripts/allies/faction-registry-service.js';
import { GameSessionStore } from '/systems/foundryvtt-swse/scripts/games/game-session-store.js';
import { GameSessionMaterializer } from '/systems/foundryvtt-swse/scripts/games/game-session-materializer.js';
import { GameNotificationService } from '/systems/foundryvtt-swse/scripts/games/game-notification-service.js';
import { MessengerNotificationBridge } from './messenger-notification-bridge.js';
import { MessengerMaintenanceService } from './messenger-maintenance-service.js';
import { HolonetDecryptionService } from './holonet-decryption-service.js';

const THREAD_TYPE = Object.freeze({
  PRIVATE: 'private',
  PARTY: 'party',
  SIDE: 'side',
  NPC: 'npc',
  JOB: 'job'
});

const DEFAULT_MESSAGE_LIMIT = 50;
const MESSAGE_BATCH_SIZE = 50;
const MAX_MESSAGE_LIMIT = 400;

const PARTY_FUND_RECIPIENT_ID = 'party-fund';

function getSwseSetting(key, fallback = null) {
  try {
    return game.settings?.get?.('foundryvtt-swse', key) ?? fallback;
  } catch (_err) {
    return fallback;
  }
}

function isPartyFundEnabled() {
  return Boolean(getSwseSetting('holonetPartyFundEnabled', false));
}

function creditTransferApprovalRequired() {
  return Boolean(getSwseSetting('holonetRequireCreditTransferApproval', false));
}

function creditTransfersEnabled() {
  return Boolean(getSwseSetting('holonetCreditTransfersEnabled', true));
}

function itemTradesEnabled() {
  return Boolean(getSwseSetting('holonetItemTradesEnabled', true));
}

function itemTradeApprovalRequired() {
  return Boolean(getSwseSetting('holonetRequireItemTradeApproval', false));
}

function assetTradesEnabled() {
  return Boolean(getSwseSetting('holonetAssetTradesEnabled', true));
}

function assetTradeApprovalRequired() {
  return Boolean(getSwseSetting('holonetRequireAssetTradeApproval', true));
}

function getPartyFundBalance() {
  return Number(getSwseSetting('holonetPartyFundBalance', 0)) || 0;
}

function getPartyFundDefaultCutPercent() {
  const raw = Number(getSwseSetting('holonetPartyFundDefaultCutPercent', 0));
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(100, Math.floor(raw)));
}


function getCustomPersonas() {
  const raw = getSwseSetting('holonetCustomPersonas', []);
  return Array.isArray(raw) ? raw : [];
}

async function saveCustomPersonas(personas = []) {
  await game.settings.set('foundryvtt-swse', 'holonetCustomPersonas', Array.isArray(personas) ? personas : []);
}

function getCustomPersonaById(personaId) {
  return getCustomPersonas().find(p => p?.id === personaId) ?? null;
}

function customPersonaRecipient(persona) {
  if (!persona?.id) return null;
  return new HolonetRecipient({
    recipientType: RECIPIENT_TYPE.PERSONA,
    actorId: persona.id,
    actorName: persona.label || 'Holonet Contact',
    personaType: 'custom',
    metadata: {
      label: persona.label || 'Holonet Contact',
      avatar: persona.avatar || null,
      notes: persona.notes || '',
      customPersona: true
    },
    id: `persona:custom:${persona.id}`
  });
}

function getActorPresence(actor) {
  const presence = actor?.getFlag?.('foundryvtt-swse', 'holonetPresence') ?? {};
  const status = String(presence.status || '').trim();
  const preset = String(presence.preset || '').trim();
  return {
    status: status || (preset ? preset : 'Available'),
    preset: preset || 'available',
    visibility: presence.visibility || 'party',
    updatedAt: presence.updatedAt || null
  };
}

function presenceForRecipient(recipient) {
  const actor = recipient?.actorId ? game.actors?.get(recipient.actorId) : null;
  if (!actor) return null;
  return getActorPresence(actor);
}

function normalizeAttachmentList(attachments = []) {
  const seen = new Set();
  return safeArray(attachments)
    .map(att => ({
      uuid: String(att?.uuid || '').trim(),
      name: String(att?.name || '').trim(),
      type: String(att?.type || '').trim(),
      img: String(att?.img || '').trim(),
      documentName: String(att?.documentName || '').trim()
    }))
    .filter(att => att.uuid)
    .filter(att => {
      if (seen.has(att.uuid)) return false;
      seen.add(att.uuid);
      return true;
    })
    .slice(0, 8);
}

function normalizeSecretNotePayload({ title = '', body = '', imageUrl = '', attachments = [], expiresAfterSeconds = 0, source = 'gm-note', decryptionPayload = null, sourceIntelId = '' } = {}) {
  const cleanTitle = String(title || '').trim() || 'Secret Note';
  const cleanBody = String(body || '').trim();
  const cleanImageUrl = String(imageUrl || '').trim();
  const seconds = Math.max(0, Math.min(86400, Math.floor(Number(expiresAfterSeconds || 0) || 0)));
  return {
    id: foundry.utils.randomID(),
    title: cleanTitle,
    body: cleanBody,
    imageUrl: cleanImageUrl,
    attachments: normalizeAttachmentList(attachments),
    source: String(source || 'gm-note').trim() || 'gm-note',
    sourceIntelId: String(sourceIntelId || '').trim(),
    decryptionPayload: decryptionPayload?.enabled ? HolonetDecryptionService.clonePayload(decryptionPayload) : null,
    status: 'sealed',
    selfDestruct: seconds > 0,
    expiresAfterSeconds: seconds,
    createdAt: nowIso(),
    openedAt: null,
    expiresAt: null,
    destroyedAt: null
  };
}

function secretNoteSourceLabel(source = '') {
  const map = {
    'gm-note': 'GM Note',
    messenger: 'Messenger',
    job: 'Job Reward',
    game: 'Game Reward',
    puzzle: 'Puzzle Drop',
    intel: 'Intel Drop'
  };
  const key = String(source || '').trim();
  return map[key] || (key ? key.replace(/[-_]+/g, ' ').replace(/\w/g, c => c.toUpperCase()) : 'GM Note');
}

function formatSecretNoteExpiry(expiresAt = null) {
  if (!expiresAt) return '';
  const time = Date.parse(expiresAt);
  if (!Number.isFinite(time)) return '';
  const remaining = Math.max(0, Math.ceil((time - Date.now()) / 1000));
  if (remaining <= 0) return 'self-destruct pending';
  return remaining === 1 ? '1 second remaining' : `${remaining} seconds remaining`;
}

function extractMentions(body = '') {
  return Array.from(new Set(String(body || '').match(/@[A-Za-z0-9_.:-]+/g) ?? []));
}

async function setPartyFundBalance(value) {
  const next = Math.max(0, Math.floor(Number(value) || 0));
  await game.settings.set('foundryvtt-swse', 'holonetPartyFundBalance', next);
  return next;
}

async function appendPartyFundLedger(entry = {}) {
  const ledger = Array.isArray(getSwseSetting('holonetPartyFundLedger', [])) ? getSwseSetting('holonetPartyFundLedger', []) : [];
  ledger.push({ id: foundry.utils.randomID(), createdAt: nowIso(), ...entry });
  await game.settings.set('foundryvtt-swse', 'holonetPartyFundLedger', ledger.slice(-100));
}

function getPartyFundLedger() {
  const ledger = getSwseSetting('holonetPartyFundLedger', []);
  return Array.isArray(ledger) ? foundry.utils.deepClone(ledger) : [];
}

async function setPartyFundLedger(ledger = []) {
  await game.settings.set('foundryvtt-swse', 'holonetPartyFundLedger', Array.isArray(ledger) ? ledger.slice(-100) : []);
}

function partyFundRecipientVm() {
  return {
    id: PARTY_FUND_RECIPIENT_ID,
    label: 'Party Fund',
    typeLabel: 'GM-managed account',
    avatar: null,
    isSelf: false,
    isGm: false,
    isPersona: true,
    isPlayer: false,
    actorId: null,
    userId: null,
    recipientType: 'partyFund'
  };
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderMarkup(value = '') {
  let html = escapeHtml(value);
  html = html.replace(/(^|\s)(@[A-Za-z0-9_.:-]+)/g, '$1<span class="swse-holo-token swse-holo-token--mention">$2</span>');
  html = html.replace(/(^|\s)(#[A-Za-z0-9_-]+)/g, '$1<span class="swse-holo-token swse-holo-token--tag">$2</span>');
  html = html.replace(/(^|\s)(![A-Za-z0-9_-]+)/g, '$1<span class="swse-holo-token swse-holo-token--alert">$2</span>');
  html = html.replace(/(^|\s)(\+[0-9][0-9,]*cr)/gi, '$1<span class="swse-holo-token swse-holo-token--credits">$2</span>');
  return html;
}

function previewText(value = '', length = 88) {
  const text = String(value).replace(/\s+/g, ' ').trim();
  if (text.length <= length) return text;
  return `${text.slice(0, Math.max(0, length - 1))}…`;
}

function formatHolonetStamp(value = null) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const ageMs = Math.max(0, now.getTime() - date.getTime());
  const ageHours = ageMs / 3600000;
  if (ageHours < 1) {
    const minutes = Math.max(1, Math.floor(ageMs / 60000));
    return `${minutes}m`;
  }
  if (ageHours < 24) return `${Math.floor(ageHours)}h`;
  if (ageHours < 24 * 7) return `${Math.floor(ageHours / 24)}d`;
  try {
    return date.toLocaleDateString(game.i18n?.lang || undefined, { month: 'short', day: 'numeric' });
  } catch (_err) {
    return date.toISOString().slice(5, 10);
  }
}

function buildMessengerThreadGroups(threads = []) {
  const all = safeArray(threads);
  const active = all.filter(thread => !thread.isPendingInvite);
  const buckets = [
    { id: 'requests', labelKey: 'SWSE.ShellUI.HolocomRequests', icon: '!', items: all.filter(thread => thread.isPendingInvite) },
    { id: 'channels', labelKey: 'SWSE.ShellUI.Channels', icon: '#', items: active.filter(thread => thread.isParty) },
    { id: 'jobs', labelKey: 'SWSE.ShellUI.JobSignals', icon: '◆', items: active.filter(thread => thread.isJob) },
    { id: 'side', labelKey: 'SWSE.ShellUI.SideDeals', icon: '◇', items: active.filter(thread => thread.isSide) },
    { id: 'private', labelKey: 'SWSE.ShellUI.Private', icon: '⊕', items: active.filter(thread => thread.isPrivate && !thread.isJob && !thread.isParty && !thread.isSide) }
  ];
  return buckets.map(bucket => ({ ...bucket, count: bucket.items.length, hasItems: bucket.items.length > 0 }));
}


function jobBoardToneForStatus(status = 'posted') {
  switch (normalizeJobStatus(status)) {
    case 'draft': return 'drafts';
    case 'posted': return 'open';
    case 'accepted':
    case 'inProgress': return 'active';
    case 'review':
    case 'complete': return 'review';
    case 'paid': return 'completed';
    case 'archived': return 'archived';
    case 'failed': return 'failed';
    default: return 'open';
  }
}

function jobBoardGroupIdForStatus(status = 'posted') {
  switch (normalizeJobStatus(status)) {
    case 'draft': return 'drafts';
    case 'posted': return 'open';
    case 'accepted':
    case 'inProgress': return 'active';
    case 'review':
    case 'complete': return 'review';
    case 'paid': return 'completed';
    case 'archived':
    case 'failed': return 'archived';
    default: return 'open';
  }
}


function normalizeJobBoardFilter(value = 'all') {
  const id = String(value || 'all').trim().toLowerCase();
  const map = {
    all: 'all',
    open: 'open',
    active: 'active',
    review: 'review',
    completed: 'completed',
    complete: 'review',
    archived: 'archived',
    failed: 'archived',
    drafts: 'drafts',
    draft: 'drafts',
    attention: 'attention',
    needsreview: 'attention',
    needsattention: 'attention'
  };
  return map[id] || 'all';
}

function jobBoardFilterOptions(stats = {}, activeFilter = 'all') {
  const filter = normalizeJobBoardFilter(activeFilter);
  const rows = [
    { id: 'all', label: 'All', count: stats.total || 0, tone: 'all' },
    { id: 'open', label: 'Open', count: stats.open || 0, tone: 'open' },
    { id: 'active', label: 'Active', count: stats.active || 0, tone: 'active' },
    { id: 'review', label: 'Review', count: stats.review || 0, tone: 'review' },
    { id: 'completed', label: 'Completed', count: stats.completed || 0, tone: 'completed' },
    { id: 'archived', label: 'Archived', count: stats.archived || 0, tone: 'archived' },
    { id: 'drafts', label: 'Drafts', count: stats.drafts || 0, tone: 'drafts' },
    { id: 'attention', label: 'Needs Attention', count: stats.attention || 0, tone: 'attention' }
  ];
  return rows.map(row => ({ ...row, isActive: row.id === filter, hasItems: row.count > 0 }));
}

function filterJobsForBoard(jobs = [], activeFilter = 'all') {
  const filter = normalizeJobBoardFilter(activeFilter);
  if (filter === 'all') return safeArray(jobs);
  if (filter === 'attention') return safeArray(jobs).filter(job => job.needsAttention);
  return safeArray(jobs).filter(job => job.groupId === filter);
}

function jobObjectiveProgress(objectives = []) {
  const all = safeArray(objectives);
  const doneStatuses = new Set(['approved']);
  const submittedStatuses = new Set(['claimed', 'submitted', 'pendingReview']);
  const required = all.filter(objective => objective.isRequired || objective.required || normalizeObjectiveTier(objective.tier || objective.type) === 'primary');
  const optional = all.filter(objective => !required.includes(objective));
  const done = all.filter(objective => doneStatuses.has(normalizeObjectiveStatus(objective.status))).length;
  const submitted = all.filter(objective => submittedStatuses.has(normalizeObjectiveStatus(objective.status))).length;
  const countDone = list => list.filter(objective => doneStatuses.has(normalizeObjectiveStatus(objective.status))).length;
  const requiredDone = countDone(required);
  const optionalDone = countDone(optional);
  const total = all.length;
  return {
    total,
    done,
    submitted,
    requiredTotal: required.length,
    requiredDone,
    optionalTotal: optional.length,
    optionalDone,
    requiredLabel: required.length ? `${requiredDone}/${required.length} required` : 'No required objectives',
    optionalLabel: optional.length ? `${optionalDone}/${optional.length} optional` : 'No optional objectives',
    percent: total ? Math.round((done / total) * 100) : 0,
    hasObjectives: total > 0,
    hasSubmitted: submitted > 0
  };
}

function jobBoardObjectiveVm(objective = {}, index = 0) {
  const status = normalizeObjectiveStatus(objective.status || 'open');
  const tier = normalizeObjectiveTier(objective.tier || objective.type || (index === 0 ? 'primary' : 'secondary'));
  const credits = parsePositiveCredits(objective.rewardCredits ?? objective.credits ?? 0);
  const xp = Math.max(0, Math.floor(Number(objective.rewardXp ?? objective.xp ?? 0) || 0));
  return {
    ...objective,
    id: String(objective.id || objective.objectiveId || `objective-${index + 1}`),
    label: jobObjectiveLabel(objective),
    title: jobObjectiveLabel(objective),
    description: String(objective.description || objective.memo || '').trim(),
    tier,
    type: String(objective.type || tier || 'secondary').trim() || 'secondary',
    tierLabel: tier === 'primary' ? 'Primary' : tier === 'tertiary' ? 'Tertiary' : 'Secondary',
    tierTone: tier,
    isRequired: Boolean(objective.required || tier === 'primary'),
    requiredLabel: objective.required || tier === 'primary' ? 'Required' : 'Optional',
    status,
    statusLabel: jobObjectiveStatusLabel(status),
    statusTone: status === 'approved'
      ? 'approved'
      : status === 'rejected' || status === 'failed'
        ? 'failed'
        : isSubmittedObjectiveStatus(status)
          ? 'submitted'
          : 'open',
    canSubmit: !['submitted', 'pendingReview', 'approved', 'rejected', 'failed'].includes(status),
    canFail: !['approved', 'rejected', 'failed'].includes(status),
    canReopen: ['submitted', 'pendingReview', 'rejected', 'failed'].includes(status),
    canReview: Boolean(game.user?.isGM),
    actionNotePlaceholder: status === 'failed' ? 'Why did this fail?' : 'Add evidence, context, or a note for the GM',
    rewardCredits: credits,
    rewardCreditsLabel: credits ? formatCredits(credits) : '',
    rewardXp: xp,
    rewardXpLabel: xp ? `${xp.toLocaleString()} XP` : '',
    hasReward: Boolean(credits || xp || String(objective.rewardItems || '').trim() || safeArray(objective.rewardItemUuids).length || safeArray(objective.rewardAssetActorIds).length),
    submittedAtLabel: objective.submittedAt ? formatHolonetStamp(objective.submittedAt) : '',
    reviewedAtLabel: objective.reviewedAt ? formatHolonetStamp(objective.reviewedAt) : '',
    reviewNote: String(objective.reviewNote || '').trim()
  };
}

function jobBoardRewardSummary(job = {}, objectives = []) {
  const approvedObjectives = safeArray(objectives).filter(objective => normalizeObjectiveStatus(objective.status) === 'approved');
  const baseCredits = parsePositiveCredits(job.rewardCredits);
  const baseXp = Math.max(0, Math.floor(Number(job.rewardXp || 0) || 0));
  const objectiveCredits = approvedObjectives.reduce((sum, objective) => sum + parsePositiveCredits(objective.rewardCredits), 0);
  const objectiveXp = approvedObjectives.reduce((sum, objective) => sum + Math.max(0, Math.floor(Number(objective.rewardXp || 0) || 0)), 0);
  const totalCredits = baseCredits + objectiveCredits;
  const totalXp = baseXp + objectiveXp;
  const itemText = String(job.rewardItems || '').trim();
  const itemUuids = uniqueStringArray([
    ...uniqueStringArray(job.rewardItemUuids),
    ...approvedObjectives.flatMap(objective => uniqueStringArray(objective.rewardItemUuids))
  ]);
  const assetIds = uniqueStringArray([
    ...uniqueStringArray(job.rewardAssetActorIds),
    ...approvedObjectives.flatMap(objective => uniqueStringArray(objective.rewardAssetActorIds))
  ]).filter(Boolean);
  return {
    baseCredits,
    baseCreditsLabel: baseCredits ? formatCredits(baseCredits) : 'No base credits',
    objectiveCredits,
    objectiveCreditsLabel: objectiveCredits ? formatCredits(objectiveCredits) : 'No objective credits',
    totalCredits,
    totalCreditsLabel: totalCredits ? formatCredits(totalCredits) : 'Reward TBD',
    totalXp,
    totalXpLabel: totalXp ? `${totalXp.toLocaleString()} XP` : '',
    itemText,
    itemSummary: itemText || (itemUuids.length ? `${itemUuids.length} attached item${itemUuids.length === 1 ? '' : 's'}` : 'No item rewards'),
    assetSummary: assetIds.length ? `${assetIds.length} shared asset${assetIds.length === 1 ? '' : 's'}` : 'No shared assets',
    hasItems: Boolean(itemText || itemUuids.length),
    hasAssets: assetIds.length > 0,
    hasAny: Boolean(totalCredits || totalXp || itemText || itemUuids.length || assetIds.length)
  };
}

function jobBoardTimelineForThread(thread = {}, job = {}) {
  const statusHistory = safeArray(job.statusHistory).map(entry => ({
    id: String(entry.id || entry.at || `status-${Math.random()}`),
    label: entry.to ? `Status: ${normalizeJobStatus(entry.to)}` : 'Status updated',
    detail: String(entry.note || entry.action || '').trim(),
    at: entry.at || null,
    atLabel: entry.at ? formatHolonetStamp(entry.at) : 'No timestamp'
  }));
  const messageRows = safeArray(thread.messages)
    .slice(-6)
    .map(message => ({
      id: String(message.id || `message-${Math.random()}`),
      label: previewText(message.body || message.metadata?.eventType || 'Holonet event', 72),
      detail: message.sender?.label || message.sender?.name || message.type || 'Thread event',
      at: message.createdAt || null,
      atLabel: message.createdAt ? formatHolonetStamp(message.createdAt) : 'No timestamp'
    }));
  return [...statusHistory, ...messageRows]
    .sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0))
    .slice(0, 8);
}

function buildHolonetJobBoardVm(jobThreads = [], selectedThreadId = null, activeFilter = 'all') {
  const threads = safeArray(jobThreads);
  const selectedId = String(selectedThreadId || '').trim();
  const jobs = threads.map(thread => {
    const job = thread.job || {};
    const status = normalizeJobStatus(job.status || 'posted');
    const objectives = normalizeJobObjectiveEntries(job).map(jobBoardObjectiveVm);
    const progress = jobObjectiveProgress(objectives);
    const reviewCount = progress.submitted;
    const reward = jobBoardRewardSummary(job, objectives);
    const rewardCreditsLabel = job.rewardCreditsLabel || reward.totalCreditsLabel || (job.rewardCredits ? formatCredits(job.rewardCredits) : 'Reward TBD');
    const rewardXpLabel = job.rewardXpLabel || reward.totalXpLabel || '';
    const issuer = job.issuer?.label ? job.issuer : normalizeJobIssuerDisplay(job);
    const issuerLabel = issuer.label || thread.ownerLabel || 'Holonet Contact';
    const consequenceEntries = safeArray(job.consequenceEntries).length ? safeArray(job.consequenceEntries) : normalizeJobConsequenceEntries(job);
    const participants = safeArray(thread.participants).map(participant => ({
      id: participant.id,
      label: participant.label || participant.actorName || participant.systemLabel || participant.id || 'Participant',
      avatar: participant.avatar || '',
      typeLabel: participant.typeLabel || participant.recipientType || 'Participant'
    }));
    const timeline = jobBoardTimelineForThread(thread, job);
    return {
      ...thread,
      job,
      status,
      statusTone: jobBoardToneForStatus(status),
      groupId: jobBoardGroupIdForStatus(status),
      statusLabel: job.statusLabel || String(status || 'Posted'),
      reviewCount,
      needsAttention: Boolean(thread.isPendingInvite || reviewCount || ['review', 'complete'].includes(status)),
      progress,
      progressPercent: progress.percent,
      objectives,
      hasObjectives: objectives.length > 0,
      objectiveSummary: progress.hasObjectives ? `${progress.done}/${progress.total} complete` : 'No objectives logged',
      requiredProgressLabel: progress.requiredLabel,
      optionalProgressLabel: progress.optionalLabel,
      reward,
      rewardCreditsLabel,
      rewardXpLabel,
      issuer,
      issuerLabel,
      issuerTypeLine: [issuer.typeLabel, issuer.subline].filter(Boolean).join(' · '),
      hasIssuerImage: Boolean(issuer.hasImage && issuer.image),
      issuerImage: issuer.image || '',
      hasIssuer: Boolean(issuer.label || issuer.name || issuer.factionName),
      factionLabel: job.factionName || issuer.factionName || '',
      consequenceEntries,
      hasFactionConsequences: consequenceEntries.length > 0,
      participants,
      hasParticipants: participants.length > 0,
      timeline,
      hasTimeline: timeline.length > 0,
      cardSubtitle: [issuerLabel, job.factionName || issuer.factionName].filter(Boolean).join(' · '),
      briefingBody: String(job.briefing?.body || job.description || job.brief || thread.preview || '').trim(),
      briefingInstructions: String(job.briefing?.instructions || job.instructions || '').trim(),
      briefingOocNote: String(job.briefing?.oocNote || '').trim(),
      canManage: Boolean(thread.canManage || game.user?.isGM),
      canAccept: Boolean(thread.isPendingInvite),
      isSelected: selectedId ? String(thread.id) === selectedId : false
    };
  });
  const normalizedFilter = normalizeJobBoardFilter(activeFilter);
  const stats = {
    total: jobs.length,
    open: jobs.filter(job => job.groupId === 'open').length,
    active: jobs.filter(job => job.groupId === 'active').length,
    review: jobs.filter(job => job.groupId === 'review').length,
    completed: jobs.filter(job => job.groupId === 'completed').length,
    archived: jobs.filter(job => job.groupId === 'archived').length,
    drafts: jobs.filter(job => job.groupId === 'drafts').length,
    attention: jobs.filter(job => job.needsAttention).length
  };
  const visibleJobs = filterJobsForBoard(jobs, normalizedFilter);
  const groups = [
    { id: 'open', label: 'Open Signals', hint: 'Unclaimed public contracts', tone: 'open' },
    { id: 'active', label: 'Active Missions', hint: 'Accepted or in-progress work', tone: 'active' },
    { id: 'review', label: 'Review / Settlement', hint: 'Claims and payouts need attention', tone: 'review' },
    { id: 'completed', label: 'Completed', hint: 'Paid contracts', tone: 'completed' },
    { id: 'archived', label: 'Archived / Failed', hint: 'Closed records', tone: 'archived' },
    { id: 'drafts', label: 'Drafts', hint: 'GM-only drafts', tone: 'drafts' }
  ].map(group => {
    const items = visibleJobs.filter(job => job.groupId === group.id);
    return { ...group, items, count: items.length, hasItems: items.length > 0 };
  }).filter(group => group.hasItems);
  const selectedJob = visibleJobs.find(job => selectedId && String(job.id || job.threadId) === selectedId)
    || visibleJobs.find(job => job.needsAttention)
    || visibleJobs[0]
    || jobs.find(job => selectedId && String(job.id || job.threadId) === selectedId)
    || null;
  if (selectedJob) selectedJob.isSelected = true;
  return {
    jobs: visibleJobs,
    allJobs: jobs,
    groups,
    stats,
    filterOptions: jobBoardFilterOptions(stats, normalizedFilter),
    activeFilter: normalizedFilter,
    activeFilterLabel: jobBoardFilterOptions(stats, normalizedFilter).find(row => row.isActive)?.label || 'All',
    selectedJob,
    hasSelectedJob: Boolean(selectedJob),
    hasGroups: groups.length > 0,
    hasJobs: visibleJobs.length > 0,
    hasAnyJobs: jobs.length > 0,
    visibleJobCount: visibleJobs.length,
    hiddenByFilter: Math.max(0, jobs.length - visibleJobs.length)
  };
}

function intelTagList(value = '') {
  return Array.from(new Set(String(value || '')
    .split(/[#,;\n]+/)
    .map(entry => entry.trim().replace(/^#/, ''))
    .filter(Boolean)))
    .slice(0, 8);
}

function intelNoteSummary(note = {}, fallbackBody = '') {
  return previewText(note.body || fallbackBody || note.title || '', 180);
}

function intelRecordVm(record = {}, thread = null, participantId = '') {
  const note = record?.metadata?.intelNote || {};
  const tags = intelTagList(safeArray(note.tags).length ? safeArray(note.tags).join(',') : note.tags || record?.metadata?.intelTags || '');
  const sourceThread = thread || null;
  const senderLabel = record?.sender?.actorName || record?.sender?.systemLabel || record?.metadata?.senderLabel || 'Unknown Source';
  const recipients = safeArray(record?.recipients);
  const visibleRecipients = recipients.filter(recipient => !String(recipient?.id || '').startsWith('gm:'));
  return {
    id: record.id,
    recordId: record.id,
    threadId: record.threadId || sourceThread?.id || '',
    title: String(note.title || record.title || previewText(record.body || 'Intel Packet', 56) || 'Intel Packet').trim(),
    body: String(note.body || record.body || '').trim(),
    summary: intelNoteSummary(note, record.body),
    sourceLabel: String(note.sourceLabel || senderLabel).trim() || 'Unknown Source',
    sourceThreadTitle: sourceThread?.title || 'Holonet Thread',
    createdAt: note.createdAt || record.createdAt || '',
    timeLabel: formatHolonetStamp(note.createdAt || record.createdAt || record.updatedAt),
    updatedAt: record.updatedAt || record.createdAt || '',
    tags,
    hasTags: tags.length > 0,
    isPartyIntel: Boolean(note.partyIntel || sourceThread?.isParty || sourceThread?.metadata?.threadType === THREAD_TYPE.PARTY),
    isJobIntel: Boolean(sourceThread?.metadata?.threadType === THREAD_TYPE.JOB),
    visibilityLabel: visibleRecipients.length > 1 ? `${visibleRecipients.length} recipients` : (visibleRecipients[0] ? recipientDisplayName(visibleRecipients[0]) : 'Thread recipients'),
    canOpenThread: Boolean(record.threadId || sourceThread?.id),
    isUnread: typeof record.isUnreadBy === 'function' ? record.isUnreadBy(participantId) : false
  };
}

function buildHolonetIntelVm(threads = [], selectedThreadId = '', options = {}) {
  const participantId = currentRecipientId();
  const rows = [];
  for (const thread of safeArray(threads)) {
    for (const record of safeArray(thread.messages)) {
      if (!record?.metadata?.intelNote) continue;
      rows.push(intelRecordVm(record, thread, participantId));
    }
  }
  rows.sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
  const intelSearch = String(options.search || options.intelSearch || '').trim();
  const intelNeedle = intelSearch.toLowerCase();
  const filteredRows = intelNeedle
    ? rows.filter(row => [row.title, row.summary, row.body, row.sourceLabel, row.sourceThreadTitle, safeArray(row.tags).join(' ')]
      .some(value => String(value || '').toLowerCase().includes(intelNeedle)))
    : rows;
  const selectedThread = safeArray(threads).find(thread => String(thread.id || '') === String(selectedThreadId || '')) || null;
  const threadOptions = safeArray(threads)
    .filter(thread => !thread.isPendingInvite && thread.canSend)
    .map(thread => ({
      id: thread.id,
      label: thread.title || thread.ownerLabel || 'Holonet Thread',
      kind: thread.isParty ? 'Party' : thread.isJob ? 'Job' : thread.isSide ? 'Side' : 'Private',
      selected: selectedThread ? thread.id === selectedThread.id : false
    }));
  return {
    items: filteredRows,
    allItems: rows,
    hasItems: filteredRows.length > 0,
    hasAnyItems: rows.length > 0,
    count: filteredRows.length,
    totalCount: rows.length,
    hiddenBySearch: Math.max(0, rows.length - filteredRows.length),
    intelSearch,
    hasIntelSearch: Boolean(intelSearch),
    partyCount: rows.filter(row => row.isPartyIntel).length,
    jobCount: rows.filter(row => row.isJobIntel).length,
    selectedThreadId: selectedThread?.id || threadOptions[0]?.id || '',
    selectedThreadTitle: selectedThread?.title || threadOptions[0]?.label || '',
    threadOptions,
    hasThreadOptions: threadOptions.length > 0,
    canCreate: threadOptions.length > 0
  };
}

function normalizedMessageLimit(value, fallback = DEFAULT_MESSAGE_LIMIT) {
  const raw = Number(value ?? fallback);
  if (!Number.isFinite(raw)) return fallback;
  return Math.max(MESSAGE_BATCH_SIZE, Math.min(MAX_MESSAGE_LIMIT, Math.floor(raw)));
}

function messageWindowFor(messages = [], { limit = DEFAULT_MESSAGE_LIMIT, highlightRecordId = '' } = {}) {
  const all = safeArray(messages);
  const total = all.length;
  const safeLimit = normalizedMessageLimit(limit);
  if (total <= safeLimit) {
    return { messages: all, start: 0, end: total, total, limit: safeLimit, hiddenOlderCount: 0, hasOlderMessages: false };
  }

  const highlightId = String(highlightRecordId || '').trim();
  const highlightIndex = highlightId ? all.findIndex(message => String(message?.id || '') === highlightId) : -1;
  let start = Math.max(0, total - safeLimit);
  if (highlightIndex >= 0 && highlightIndex < start) {
    const halfWindow = Math.floor(safeLimit / 2);
    start = Math.max(0, Math.min(highlightIndex - halfWindow, total - safeLimit));
  }
  const end = Math.min(total, start + safeLimit);
  return {
    messages: all.slice(start, end),
    start,
    end,
    total,
    limit: safeLimit,
    hiddenOlderCount: start,
    hasOlderMessages: start > 0
  };
}

function currentRecipientId() {
  return HolonetDeliveryRouter.getCurrentRecipientId();
}

function actorPortrait(actor) {
  return actor?.img || actor?.prototypeToken?.texture?.src || null;
}

function userAvatar(user) {
  return user?.character?.img || user?.avatar || null;
}

function safeArray(value) {
  return Array.isArray(value) ? value : [];
}

function uniqueStringArray(value) {
  return Array.from(new Set(safeArray(value)
    .map(entry => String(entry || '').trim())
    .filter(Boolean)));
}

const JOB_CREDIT_ENTITLEMENT_ID = 'entitlement:credits';
const JOB_XP_ENTITLEMENT_ID = 'entitlement:xp';
const JOB_REWARD_CLAIMS_IN_FLIGHT = new Set();
const JOB_LIFECYCLE_STATUSES = Object.freeze(['draft', 'posted', 'accepted', 'inProgress', 'review', 'complete', 'paid', 'archived', 'failed']);
const JOB_OBJECTIVE_STATUSES = Object.freeze(['open', 'claimed', 'submitted', 'pendingReview', 'approved', 'rejected', 'failed']);
const JOB_ALLOWED_TRANSITIONS = Object.freeze({
  draft: ['posted', 'archived'],
  posted: ['accepted', 'inProgress', 'archived', 'failed'],
  accepted: ['inProgress', 'review', 'archived', 'failed'],
  inProgress: ['review', 'complete', 'archived', 'failed'],
  review: ['complete', 'inProgress', 'archived', 'failed'],
  complete: ['paid', 'review', 'archived'],
  paid: ['archived'],
  archived: ['posted'],
  failed: ['posted', 'archived']
});

function normalizeJobStatus(status = 'posted') {
  const value = String(status || 'posted').trim();
  return JOB_LIFECYCLE_STATUSES.includes(value) ? value : 'posted';
}

function normalizeObjectiveStatus(status = 'open') {
  const value = String(status || 'open').trim();
  return JOB_OBJECTIVE_STATUSES.includes(value) ? value : 'open';
}

function jobLifecycleShelf(status = 'posted') {
  switch (normalizeJobStatus(status)) {
    case 'draft': return 'drafts';
    case 'paid':
    case 'archived':
    case 'failed': return 'archived';
    default: return 'current';
  }
}

function isAllowedJobTransition(fromStatus = 'posted', toStatus = 'posted') {
  const from = normalizeJobStatus(fromStatus);
  const to = normalizeJobStatus(toStatus);
  if (from === to) return true;
  return safeArray(JOB_ALLOWED_TRANSITIONS[from]).includes(to);
}

function jobTransitionActionName(fromStatus = 'posted', toStatus = 'posted') {
  const from = normalizeJobStatus(fromStatus);
  const to = normalizeJobStatus(toStatus);
  if (from === 'draft' && to === 'posted') return 'job-published';
  if (to === 'archived') return 'job-archived';
  if (from === 'archived' && to === 'posted') return 'job-restored';
  if (from === 'failed' && to === 'posted') return 'job-reopened';
  if (to === 'paid') return 'job-paid';
  if (to === 'failed') return 'job-failed';
  if (to === 'complete') return 'job-ready-to-pay';
  if (to === 'review') return 'job-sent-to-review';
  if (to === 'inProgress') return from === 'review' ? 'job-returned-to-active' : 'job-started';
  if (to === 'accepted') return 'job-claimed';
  return 'job-status-transition';
}

function jobTransitionSystemBody(fromStatus = 'posted', toStatus = 'posted', note = '') {
  const from = normalizeJobStatus(fromStatus);
  const to = normalizeJobStatus(toStatus);
  const cleanNote = String(note || '').trim();
  let body;
  if (from === 'draft' && to === 'posted') body = 'Job published to the Holonet board.';
  else if (to === 'archived') body = 'Job archived.';
  else if (from === 'archived' && to === 'posted') body = 'Job restored to Current.';
  else if (from === 'failed' && to === 'posted') body = 'Failed job reopened as Open.';
  else if (to === 'paid') body = 'Job marked paid.';
  else if (to === 'failed') body = 'Job marked failed.';
  else if (to === 'complete') body = 'Job marked ready to pay.';
  else if (to === 'review') body = 'Job moved to objective review.';
  else if (to === 'inProgress') body = from === 'review' ? 'Job returned to active work.' : 'Job marked in progress.';
  else if (to === 'accepted') body = 'Job marked claimed.';
  else body = `Job status changed to ${to}.`;
  return `${body}${cleanNote ? ` GM note: ${cleanNote}` : ''}`;
}

function normalizeObjectiveTier(type = 'secondary') {
  const value = String(type || 'secondary').trim().toLowerCase();
  if (value === 'primary') return 'primary';
  if (value === 'tertiary' || value === 'bonus') return 'tertiary';
  return 'secondary';
}

function jobStatusHistoryEntry({ from = null, to = 'posted', by = null, note = '', action = 'status-change', objectiveId = '' } = {}) {
  const nextStatus = String(to || '').trim();
  return {
    id: foundry.utils.randomID(12),
    action,
    from: from == null ? null : String(from),
    to: nextStatus,
    status: nextStatus,
    objectiveId: String(objectiveId || '').trim(),
    at: nowIso(),
    by: by || game.user?.id || null,
    note: String(note || '').trim()
  };
}


function normalizeJobObjectiveEntries(job = {}) {
  const entries = safeArray(job.objectives).map((objective, index) => {
    const tier = normalizeObjectiveTier(objective?.tier || objective?.type || (index === 0 ? 'primary' : 'secondary'));
    const type = String(objective?.type || tier).trim() || tier;
    return {
      ...objective,
      id: String(objective?.id || objective?.objectiveId || `objective-${index + 1}`),
      type,
      tier,
      title: String(objective?.title || objective?.objective || objective?.name || `Objective ${index + 1}`).trim(),
      description: String(objective?.description || objective?.memo || '').trim(),
      memo: String(objective?.memo || '').trim(),
      required: Object.prototype.hasOwnProperty.call(objective || {}, 'required') ? Boolean(objective.required) : tier === 'primary',
      rewardCredits: parsePositiveCredits(objective?.rewardCredits ?? objective?.credits ?? 0),
      rewardXp: Math.max(0, Math.floor(Number(objective?.rewardXp ?? objective?.xp ?? 0) || 0)),
      rewardItems: String(objective?.rewardItems || objective?.items || '').trim(),
      rewardItemUuids: uniqueStringArray(objective?.rewardItemUuids),
      rewardAssetActorIds: uniqueStringArray(objective?.rewardAssetActorIds),
      status: normalizeObjectiveStatus(objective?.status || 'open'),
      submittedBy: objective?.submittedBy || null,
      submittedAt: objective?.submittedAt || null,
      reviewedBy: objective?.reviewedBy || null,
      reviewedAt: objective?.reviewedAt || null,
      reviewNote: String(objective?.reviewNote || '').trim(),
      statusHistory: safeArray(objective?.statusHistory)
    };
  });
  if (entries.length) return entries;
  const terminal = ['complete', 'paid'].includes(normalizeJobStatus(job.status));
  return [{
    id: 'legacy-primary',
    type: 'primary',
    tier: 'primary',
    title: job.title || 'Complete the posted job',
    description: '',
    memo: '',
    required: true,
    rewardCredits: parsePositiveCredits(job.rewardCredits),
    rewardXp: 0,
    rewardItems: String(job.rewardItems || '').trim(),
    rewardItemUuids: uniqueStringArray(job.rewardItemUuids),
    rewardAssetActorIds: uniqueStringArray(job.rewardAssetActorIds),
    status: terminal ? 'approved' : 'open',
    submittedBy: null,
    submittedAt: null,
    reviewedBy: terminal ? job.paidBy || null : null,
    reviewedAt: terminal ? job.paidAt || null : null,
    reviewNote: '',
    statusHistory: []
  }];
}

function approvedJobRewardPackage(job = {}) {
  const objectives = normalizeJobObjectiveEntries(job);
  const approvedObjectives = objectives.filter(objective => normalizeObjectiveStatus(objective.status) === 'approved');
  const submittedObjectives = objectives.filter(objective => ['claimed', 'submitted', 'pendingReview'].includes(normalizeObjectiveStatus(objective.status)));
  const baseCredits = parsePositiveCredits(job.rewardCredits);
  const baseXp = Math.max(0, Math.floor(Number(job.rewardXp || 0) || 0));
  const objectiveCredits = approvedObjectives.reduce((sum, objective) => sum + parsePositiveCredits(objective.rewardCredits), 0);
  const objectiveXp = approvedObjectives.reduce((sum, objective) => sum + Math.max(0, Math.floor(Number(objective.rewardXp || 0) || 0)), 0);
  const itemUuids = uniqueStringArray([
    ...uniqueStringArray(job.rewardItemUuids),
    ...approvedObjectives.flatMap(objective => uniqueStringArray(objective.rewardItemUuids))
  ]);
  const assetActorIds = uniqueStringArray([
    ...uniqueStringArray(job.rewardAssetActorIds),
    ...approvedObjectives.flatMap(objective => uniqueStringArray(objective.rewardAssetActorIds))
  ]).map(value => String(value || '').replace(/^Actor\./, '').trim()).filter(Boolean);
  return {
    baseCredits,
    objectiveCredits,
    totalCredits: baseCredits + objectiveCredits,
    baseXp,
    objectiveXp,
    totalXp: baseXp + objectiveXp,
    itemUuids,
    assetActorIds,
    approvedObjectiveCount: approvedObjectives.length,
    pendingReviewCount: submittedObjectives.length,
    hasPayableRewards: baseCredits + objectiveCredits + baseXp + objectiveXp + itemUuids.length + assetActorIds.length > 0
  };
}


function jobObjectiveLabel(objective = {}) {
  return String(objective.title || objective.objective || objective.name || objective.id || 'Objective');
}

function jobObjectiveStatusLabel(status = 'open') {
  const map = {
    open: 'Open',
    claimed: 'Claimed Complete',
    submitted: 'Submitted',
    pendingReview: 'Pending Review',
    approved: 'Approved',
    rejected: 'Rejected',
    failed: 'Failed'
  };
  return map[status] || String(status || 'Open');
}

function isSubmittedObjectiveStatus(status = '') {
  return ['claimed', 'submitted', 'pendingReview'].includes(normalizeObjectiveStatus(status));
}

function isReviewedObjectiveStatus(status = '') {
  return ['approved', 'rejected', 'failed'].includes(normalizeObjectiveStatus(status));
}

function objectiveStatusActionName(fromStatus = 'open', toStatus = 'open') {
  const from = normalizeObjectiveStatus(fromStatus);
  const to = normalizeObjectiveStatus(toStatus);
  if (from === to) return 'objective-status-unchanged';
  if (to === 'submitted' || to === 'pendingReview' || to === 'claimed') return 'objective-submitted';
  if (to === 'approved') return 'objective-approved';
  if (to === 'rejected') return 'objective-rejected';
  if (to === 'failed') return 'objective-failed';
  if (to === 'open') return 'objective-reopened';
  return 'objective-status-transition';
}

function objectiveStatusSystemBody(objective = {}, fromStatus = 'open', toStatus = 'open', note = '') {
  const cleanNote = String(note || '').trim();
  const label = jobObjectiveLabel(objective);
  const to = normalizeObjectiveStatus(toStatus);
  let body;
  if (to === 'submitted' || to === 'pendingReview' || to === 'claimed') body = `Objective submitted for GM review: ${label}.`;
  else if (to === 'approved') body = `Objective approved: ${label}.`;
  else if (to === 'rejected') body = `Objective rejected: ${label}.`;
  else if (to === 'failed') body = `Objective failed: ${label}.`;
  else if (to === 'open') body = `Objective reopened: ${label}.`;
  else body = `Objective updated: ${label}.`;
  return `${body}${cleanNote ? ` GM note: ${cleanNote}` : ''}`;
}


function jobIssuerTypeLabel(type = '') {
  const key = String(type || '').toLowerCase();
  if (key.includes('contact')) return 'Faction Contact';
  if (key.includes('faction')) return 'Faction';
  if (key.includes('npc')) return 'NPC Contact';
  if (key.includes('previous')) return 'Known Client';
  if (key.includes('organization')) return 'Organization';
  return type ? String(type) : 'Holonet Contact';
}

function normalizeJobIssuerDisplay(job = {}) {
  const issuer = job?.issuer && typeof job.issuer === 'object' ? job.issuer : {};
  const client = job?.client && typeof job.client === 'object' ? job.client : {};
  const consequences = job?.factionConsequences && typeof job.factionConsequences === 'object' ? job.factionConsequences : {};
  const factionName = String(issuer.factionName || client.factionName || consequences.factionName || '').trim();
  const contactName = String(issuer.contactName || '').trim();
  const name = String(contactName || issuer.name || client.name || job.contactLabel || factionName || 'Holonet Contact').trim();
  const role = String(issuer.contactRole || client.notes || '').trim();
  const type = String(issuer.type || client.type || (factionName ? 'faction' : 'custom')).trim();
  const image = String(issuer.image || client.imageUrl || '').trim();
  const hasFaction = Boolean(factionName);
  const hasContact = Boolean(contactName || (name && factionName && name.toLowerCase() !== factionName.toLowerCase()));
  const roleLine = [role, hasContact && factionName ? factionName : ''].filter(Boolean).join(' · ');
  const subline = roleLine || (hasFaction ? factionName : jobIssuerTypeLabel(type));
  return {
    type,
    typeLabel: jobIssuerTypeLabel(type),
    name,
    label: name,
    factionName,
    contactName,
    role,
    image,
    subline,
    hasImage: Boolean(image),
    hasFaction,
    hasContact,
    hasActor: Boolean(issuer.contactActorId || issuer.contactActorUuid || client.actorId || client.actorUuid),
    actorId: String(issuer.contactActorId || client.actorId || '').trim(),
    actorUuid: String(issuer.contactActorUuid || client.actorUuid || '').trim(),
    actorName: String(issuer.contactActorName || client.actorName || '').trim()
  };
}

function signedDelta(value = 0) {
  const n = Number(value || 0);
  if (!Number.isFinite(n)) return '+0';
  return n > 0 ? `+${Math.trunc(n)}` : String(Math.trunc(n));
}

function normalizeJobConsequenceEntries(job = {}) {
  const c = normalizeJobFactionConsequences(job?.factionConsequences || job?.relationshipConsequences, job);
  if (!c) return [];
  return safeArray(c.entries).map((entry) => {
    const type = String(entry?.type || entry?.role || 'faction').trim();
    const isRival = Boolean(entry?.rival) || type.toLowerCase().includes('rival') || type.toLowerCase().includes('opposed');
    return {
      id: String(entry?.id || entry?.key || '').trim(),
      key: String(entry?.key || entry?.id || '').trim(),
      type,
      label: isRival ? 'Rival Faction' : (entry?.role || type || 'Faction'),
      role: String(entry?.role || (isRival ? 'Rival' : type) || 'Faction'),
      factionId: String(entry?.factionId || '').trim(),
      factionName: String(entry?.factionName || '').trim(),
      successDelta: Number(entry?.successDelta || 0) || 0,
      failureDelta: Number(entry?.failureDelta || 0) || 0,
      successDeltaLabel: signedDelta(entry?.successDelta || 0),
      failureDeltaLabel: signedDelta(entry?.failureDelta || 0),
      successTone: Number(entry?.successDelta || 0) > 0 ? 'positive' : Number(entry?.successDelta || 0) < 0 ? 'negative' : 'neutral',
      failureTone: Number(entry?.failureDelta || 0) > 0 ? 'positive' : Number(entry?.failureDelta || 0) < 0 ? 'negative' : 'neutral',
      notes: String(entry?.notes || '').trim(),
      isRival
    };
  }).filter(entry => entry.factionName);
}

function normalizeJobFactionConsequences(raw = null, job = {}) {
  const source = raw && typeof raw === 'object'
    ? raw
    : (job?.factionConsequences && typeof job.factionConsequences === 'object' ? job.factionConsequences : (job?.relationshipConsequences && typeof job.relationshipConsequences === 'object' ? job.relationshipConsequences : null));
  const entries = [];
  const add = (entry = {}, fallback = {}) => {
    const factionName = String(entry?.factionName || fallback.factionName || '').trim();
    if (!factionName) return;
    const type = String(entry?.type || fallback.type || 'faction').trim() || 'faction';
    const keyBase = String(entry?.key || entry?.id || fallback.key || `${type}:${factionName}`).trim().toLowerCase();
    const key = keyBase.replace(/[^a-z0-9:_-]+/g, '-');
    if (entries.some(row => row.key === key)) return;
    const isRival = Boolean(entry?.rival) || type.toLowerCase().includes('rival') || type.toLowerCase().includes('opposed');
    entries.push({
      id: key,
      key,
      type,
      role: String(entry?.role || fallback.role || (isRival ? 'Rival' : type === 'issuer' ? 'Issuer' : 'Additional')).trim(),
      factionId: String(entry?.factionId || fallback.factionId || '').trim(),
      factionName,
      successDelta: Number(entry?.successDelta ?? fallback.successDelta ?? 0) || 0,
      failureDelta: Number(entry?.failureDelta ?? fallback.failureDelta ?? 0) || 0,
      notes: String(entry?.notes ?? fallback.notes ?? '').trim(),
      rival: isRival
    });
  };

  const rawEntries = safeArray(source?.entries);
  if (rawEntries.length) rawEntries.forEach((entry, index) => add(entry, { key: `entry-${index + 1}` }));
  else {
    add({
      key: 'primary',
      type: 'issuer',
      role: 'Issuer',
      factionId: source?.factionId || job?.issuer?.factionId || '',
      factionName: source?.factionName || job?.issuer?.factionName || job?.client?.factionName || '',
      successDelta: source?.successDelta,
      failureDelta: source?.failureDelta,
      notes: source?.notes
    }, { key: 'primary' });
    for (const entry of safeArray(source?.additionalConsequences)) add(entry, { type: entry?.type || 'additional' });
    for (const entry of safeArray(source?.rivalConsequences)) add({ type: 'rival', role: 'Rival', ...entry }, { type: 'rival' });
  }

  if (!entries.length) return null;
  const primary = entries.find(entry => entry.type === 'issuer') || entries[0];
  const additional = entries.filter(entry => entry.key !== primary.key).map(entry => ({
    key: entry.key,
    type: entry.rival ? 'rival' : entry.type,
    role: entry.role,
    factionId: entry.factionId,
    factionName: entry.factionName,
    successDelta: entry.successDelta,
    failureDelta: entry.failureDelta,
    notes: entry.notes,
    rival: entry.rival
  }));
  return {
    schemaVersion: Math.max(2, Number(source?.schemaVersion || 0) || 0),
    factionName: primary.factionName,
    factionId: primary.factionId,
    successDelta: primary.successDelta,
    failureDelta: primary.failureDelta,
    notes: primary.notes,
    entries,
    additionalConsequences: additional,
    rivalConsequences: additional.filter(entry => entry.rival || String(entry.type || '').toLowerCase().includes('rival')),
    applied: source?.applied && typeof source.applied === 'object' ? { ...source.applied } : {},
    reversed: source?.reversed && typeof source.reversed === 'object' ? { ...source.reversed } : {},
    appliedByKey: source?.appliedByKey && typeof source.appliedByKey === 'object' ? { ...source.appliedByKey } : {},
    reversedByKey: source?.reversedByKey && typeof source.reversedByKey === 'object' ? { ...source.reversedByKey } : {},
    currentAppliedStatus: String(source?.currentAppliedStatus || '').trim()
  };
}

function uniqueRecipients(recipients = []) {
  const unique = new Map();
  for (const recipient of recipients) {
    if (recipient?.id) unique.set(recipient.id, recipient);
  }
  return Array.from(unique.values());
}

function getThreadMeta(thread) {
  thread.metadata ??= {};
  thread.metadata.threadType ??= THREAD_TYPE.PRIVATE;
  thread.metadata.ownerId ??= thread.participants?.[0]?.id ?? null;
  thread.metadata.pendingInvites ??= [];
  thread.metadata.declinedBy ??= [];
  thread.metadata.mutedBy ??= {};
  thread.metadata.archivedBy ??= {};
  thread.metadata.gmObserverIds ??= [];
  return thread.metadata;
}

function hasRecipient(list = [], recipientId) {
  return safeArray(list).some(r => r?.id === recipientId || r === recipientId);
}

function recipientDisplayName(recipient) {
  if (!recipient) return 'Unknown';
  if (recipient.actorName) return recipient.actorName;
  if (recipient.metadata?.label) return recipient.metadata.label;
  if (recipient.recipientType === RECIPIENT_TYPE.GM) return 'Gamemaster';
  return recipient.id ?? 'Unknown';
}

function recipientAvatar(recipient) {
  if (!recipient) return null;
  if (recipient.metadata?.avatar) return recipient.metadata.avatar;
  if (recipient.actorId && !recipient.metadata?.customPersona) return game.actors?.get(recipient.actorId)?.img ?? null;
  if (recipient.userId) return userAvatar(game.users?.get(recipient.userId));
  return null;
}

function participantLabelList(recipients = [], currentId = null) {
  return recipients
    .filter(p => p?.id !== currentId)
    .map(recipientDisplayName)
    .filter(Boolean);
}

function isImagePath(value = '') {
  return /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(String(value).trim());
}

function nowIso() {
  return new Date().toISOString();
}

function nowMs() {
  return Date.now();
}

function gameTitle(gameId = '') {
  const id = String(gameId || '').trim();
  const labels = {
    pazaak: 'Pazaak',
    sabacc: 'Sabacc',
    dejarik: 'Dejarik',
    hintaro: 'Hintaro'
  };
  return labels[id] || (id ? id.replace(/[-_]+/g, ' ').replace(/\b\w/g, char => char.toUpperCase()) : 'Holopad Game');
}

function recipientUserId(recipient = {}) {
  if (recipient?.userId) return recipient.userId;
  const id = String(recipient?.id || '');
  if (id.startsWith('player:') || id.startsWith('gm:')) return id.split(':')[1] || null;
  return null;
}

function actorByRecipient(recipient = {}) {
  if (recipient?.actorId) return game.actors?.get?.(recipient.actorId) ?? null;
  const userId = recipientUserId(recipient);
  return userId ? game.users?.get?.(userId)?.character ?? null : null;
}

function gameSeatForRecipient(recipient = {}, status = 'invited', { seatId = '', actor = null } = {}) {
  const linkedActor = actor || actorByRecipient(recipient);
  return {
    seatId: seatId || `seat_${foundry.utils.randomID(6)}`,
    type: recipient?.recipientType === RECIPIENT_TYPE.GM || String(recipient?.id || '').startsWith('gm:') ? 'gm' : 'player',
    userId: recipientUserId(recipient),
    actorId: linkedActor?.id ?? recipient?.actorId ?? null,
    recipientId: recipient?.id ?? null,
    displayName: linkedActor?.name || recipientDisplayName(recipient),
    avatar: linkedActor?.img || recipientAvatar(recipient),
    status
  };
}

function shouldCreateMessengerActionNotice(eventType = '') {
  const normalized = String(eventType || '').trim();
  return normalized.includes('transfer')
    || normalized.includes('credit-request')
    || normalized.includes('job-status')
    || normalized.includes('job-objective')
    || normalized.includes('job-posted')
    || normalized.includes('job-payout');
}

function creditsOf(actor) {
  const raw = actor?.system?.credits?.value ?? actor?.system?.credits ?? 0;
  return Number(raw) || 0;
}

function normalizeQuantity(value, fallback = 1) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(0, Math.floor(numeric));
}

function getItemQuantity(item) {
  return Math.max(1, normalizeQuantity(
    item?.system?.quantity
      ?? item?.system?.equippedQty
      ?? item?.system?.uses?.value
      ?? item?.quantity
      ?? 1,
    1
  ));
}

function setItemQuantityOnData(data, quantity) {
  const next = Math.max(1, normalizeQuantity(quantity, 1));
  data.system ??= {};
  if (data.system.quantity !== undefined || data.system.equippedQty === undefined) {
    data.system.quantity = next;
  } else {
    data.system.equippedQty = next;
  }
  return data;
}

function itemQuantityUpdatePath(item) {
  if (item?.system?.quantity !== undefined || item?.system?.equippedQty === undefined) return 'system.quantity';
  return 'system.equippedQty';
}

function itemCategory(item) {
  const type = String(item?.type || '').toLowerCase();
  const sys = item?.system ?? {};
  const weaponKind = String(sys.weaponType ?? sys.weaponGroup ?? sys.meleeOrRanged ?? '').toLowerCase();
  if (type === 'weapon') return weaponKind.includes('melee') ? 'Weapons — Melee' : 'Weapons — Ranged';
  if (type === 'armor') return 'Armor';
  if (String(sys.modificationType ?? sys.slot ?? '').trim()) return 'Modifications';
  if (['modification', 'upgrade'].includes(type)) return 'Modifications';
  return 'Gear';
}

function composerSearchKey(...values) {
  const raw = values
    .map(value => String(value ?? '').trim())
    .filter(Boolean)
    .join(' ');
  const ascii = raw
    .normalize?.('NFKD')
    ?.replace(/[\u0300-\u036f]/g, '')
    ?.replace(/[\u2013\u2014]/g, '-')
    ?? raw.replace(/[\u2013\u2014]/g, '-');
  const spaced = ascii.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const dashed = ascii.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return [raw, ascii, spaced, dashed].filter(Boolean).join(' ');
}


function actorAssetCategory(actor) {
  const type = String(actor?.type || '').toLowerCase();
  const systemType = String(actor?.system?.vehicleType ?? actor?.system?.shipType ?? actor?.system?.type ?? '').toLowerCase();
  if (type === 'droid' || systemType.includes('droid')) return 'Droids';
  if (type === 'starship' || systemType.includes('starship') || systemType.includes('ship')) return 'Starships';
  if (type === 'vehicle' || systemType.includes('vehicle')) return 'Vehicles';
  return 'Assets';
}

function assetActorByLink(link = {}) {
  const id = String(link.id || '').trim();
  const uuid = String(link.uuid || '').trim();
  return (id ? game.actors?.get?.(id) : null)
    ?? (uuid.startsWith('Actor.') ? game.actors?.get?.(uuid.slice('Actor.'.length)) : null)
    ?? null;
}

function ownedActorLinks(actor) {
  const owned = Array.isArray(actor?.system?.ownedActors) ? actor.system.ownedActors : [];
  const relationships = Array.isArray(actor?.system?.relationships) ? actor.system.relationships : [];
  const byId = new Map();
  for (const link of owned) {
    const id = String(link?.id || link?.uuid || '').replace(/^Actor\./, '');
    if (!id) continue;
    byId.set(id, { ...link, id, uuid: link.uuid || `Actor.${id}` });
  }
  for (const rel of relationships) {
    const id = String(rel?.id || rel?.uuid || '').replace(/^Actor\./, '');
    if (!id || byId.has(id)) continue;
    const type = String(rel?.type || '').toLowerCase();
    if (!type.includes('asset') && !['droid', 'vehicle', 'starship'].includes(type)) continue;
    byId.set(id, { ...rel, id, uuid: rel.uuid || `Actor.${id}` });
  }
  return Array.from(byId.values());
}

function removeAssetLinks(actor, assetIds = []) {
  const ids = new Set(safeArray(assetIds).map(id => String(id || '').replace(/^Actor\./, '')).filter(Boolean));
  if (!actor || !ids.size) return {};
  const owned = Array.isArray(actor.system?.ownedActors) ? foundry.utils.deepClone(actor.system.ownedActors) : [];
  const relationships = Array.isArray(actor.system?.relationships) ? foundry.utils.deepClone(actor.system.relationships) : [];
  return {
    'system.ownedActors': owned.filter(link => !ids.has(String(link?.id || link?.uuid || '').replace(/^Actor\./, ''))),
    'system.relationships': relationships.filter(link => !ids.has(String(link?.id || link?.uuid || '').replace(/^Actor\./, '')))
  };
}

function compactMemo(value = '', length = 15) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  return text.length <= length ? text : `${text.slice(0, length)}…`;
}

function splitAmount(total, count, mode = 'split-total') {
  const amount = parsePositiveCredits(total);
  const recipients = Math.max(1, Math.floor(Number(count) || 1));
  if (!amount) return [];
  if (mode === 'send-each' || mode === 'request-each') return Array.from({ length: recipients }, () => amount);
  const base = Math.floor(amount / recipients);
  let remainder = amount % recipients;
  return Array.from({ length: recipients }, () => base + (remainder-- > 0 ? 1 : 0));
}

function transferStatusLabel(status = '') {
  return status === 'complete' ? 'Complete'
    : status === 'declined' ? 'Declined'
    : status === 'cancelled' ? 'Cancelled'
    : status === 'failed' ? 'Failed'
    : status === 'indeterminate' ? 'Unresolved — GM Review Needed'
    : status === 'pendingGm' ? 'Awaiting GM Approval'
    : status === 'counterOffered' ? 'Counter Offer Pending'
    : status === 'counterPendingGm' ? 'Counter Awaiting GM Approval'
    : 'Awaiting Recipient';
}

function formatCredits(amount) {
  return `${Number(amount || 0).toLocaleString()} credits`;
}

/**
 * TI4-C0/G16 — classify a TransactionEngine credit-movement failure and keep its evidence.
 * `INDETERMINATE` when the engine reports `indeterminate` or `rollbackFailed` (the money's final state is not known — never display it as `failed`);
 * `FAILED_COMPENSATED` when it reports `compensated`; otherwise `FAILED` (a plain refusal/failure with no unresolved flag). L1 evidence only.
 */
function creditMovementEvidence(result = {}) {
  const r = (result && typeof result === 'object') ? result : {};
  const outcome = (r.indeterminate === true || r.rollbackFailed === true) ? 'INDETERMINATE' : (r.compensated === true ? 'FAILED_COMPENSATED' : 'FAILED');
  const pick = {};
  for (const key of ['transactionId', 'debitTransactionId', 'failedCreditTransactionId', 'refundTransactionId', 'recovery', 'compensated', 'rollbackFailed', 'indeterminate', 'error', 'evidence']) {
    if (r[key] !== undefined && r[key] !== null) pick[key] = r[key];
  }
  let evidence;
  try { evidence = { ...JSON.parse(JSON.stringify(pick)), outcome, level: 'L1', recordedAt: nowIso() }; } catch { evidence = { outcome, level: 'L1', recordedAt: nowIso(), error: String(r.error ?? '') }; }
  return evidence;
}

/**
 * TI4-C0/G26 — classify the result of a Party Fund credit adjustment (or a call that threw) as 'success' | 'failed' | 'indeterminate'.
 * `success`        the engine returned `success:true`;
 * `failed`         a DEFINITIVE failure: `success:false` with none of the engine's unresolved flags (no credits moved, or the move was verified undone);
 * `indeterminate`  `indeterminate`, `rollbackFailed` or `partialMutationPossible` (credits may have moved), a malformed result, or a thrown call.
 * An indeterminate outcome must never be compensated automatically (that could create credits) and must never be reported as failed or reverted.
 */
function partyFundCreditOutcome(result) {
  if (!result || typeof result !== 'object' || typeof result.success !== 'boolean') return 'indeterminate';
  // Unresolved evidence takes priority over `success`: a contradictory result (success:true WITH indeterminate / rollbackFailed / partialMutationPossible)
  // cannot be trusted as committed. Fail closed.
  if (result.indeterminate === true || result.rollbackFailed === true || result.partialMutationPossible === true) return 'indeterminate';
  return result.success === true ? 'success' : 'failed';
}

async function partyFundCreditAdjustment(context, options) {
  try {
    return await TransactionEngine.executeCreditAdjustment(context, options);
  } catch (err) {
    return { success: false, indeterminate: true, error: `The credit adjustment threw: ${err?.message ?? err}` };
  }
}

function parsePositiveCredits(amount) {
  const value = Math.floor(Number(amount));
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * The Party Fund's existing state and ledger (world settings holonetPartyFundBalance / holonetPartyFundLedger, enabled by holonetPartyFundEnabled),
 * exposed for other governed settlements (vehicle ammunition purchases). The same helpers the messenger's own charge / payout actions use: there is
 * no second fund. Writes are world settings, so only a GM client can perform them.
 */
export const PartyFundAccess = Object.freeze({
  isEnabled: () => isPartyFundEnabled(), balance: () => getPartyFundBalance(), ledger: () => getPartyFundLedger(),
  setBalance: value => setPartyFundBalance(value), appendLedger: entry => appendPartyFundLedger(entry), setLedger: ledger => setPartyFundLedger(ledger)
});

export class HolonetMessengerService {
  /**
   * Trusted GM-authority check for socket-relayed requests.
   *
   * GM status is derived ONLY from the looked-up requesting user on the GM host.
   * It must never be inferred from a client-supplied recipient id (e.g. a 'gm:'
   * prefix), which any player can forge in a socket payload.
   */
  static _isRequesterGm(requesterId) {
    return requesterId ? Boolean(game.users?.get(requesterId)?.isGM) : Boolean(game.user?.isGM);
  }


  static async auditStorage(options = {}) {
    return MessengerMaintenanceService.audit(options);
  }

  static async runMaintenanceDryRun(options = {}) {
    return MessengerMaintenanceService.runDryRunProfile(options);
  }

  static async compactStorage(options = {}) {
    return MessengerMaintenanceService.compact(options);
  }

  static async pruneMessages(options = {}) {
    return MessengerMaintenanceService.pruneThreadMessages(options);
  }

  static async archiveDormantThreads(options = {}) {
    return MessengerMaintenanceService.archiveDormantThreads(options);
  }
  static _tradeLogContext(transfer = {}, extra = {}) {
    const counter = transfer?.counterOffer ?? null;
    return {
      transferId: transfer?.id ?? null,
      kind: transfer?.kind ?? null,
      status: transfer?.status ?? null,
      fromActorId: transfer?.fromActorId ?? null,
      fromLabel: transfer?.fromLabel ?? null,
      toActorId: transfer?.toActorId ?? null,
      toLabel: transfer?.toLabel ?? null,
      itemCount: safeArray(transfer?.items).length,
      assetCount: safeArray(transfer?.assets).length,
      requestedCredits: parsePositiveCredits(transfer?.trade?.requestedCredits),
      hasCounterOffer: Boolean(counter),
      counterCredits: parsePositiveCredits(counter?.credits),
      counterItemCount: safeArray(counter?.items).length,
      counterAssetCount: safeArray(counter?.assets).length,
      threadId: extra?.threadId ?? null,
      requesterId: extra?.requesterId ?? null,
      action: extra?.action ?? null,
      phase: extra?.phase ?? null,
      ...extra
    };
  }

  static _tradeLifecycleLog(level = 'debug', message = '', transfer = {}, extra = {}) {
    const context = this._tradeLogContext(transfer, extra);
    const logger = SWSELogger?.[level] ?? SWSELogger?.debug ?? console.debug;
    try {
      logger.call(SWSELogger, `[HolonetTradeLifecycle] ${message}`, context);
    } catch (_err) {
      try { console.debug('[HolonetTradeLifecycle]', message, context); } catch (__err) {}
    }
  }

  static _tradeLifecycleError(message = '', transfer = {}, err = null, extra = {}) {
    const context = this._tradeLogContext(transfer, {
      ...extra,
      error: err?.message ?? String(err ?? ''),
      stack: err?.stack ?? null
    });
    try {
      SWSELogger.error(`[HolonetTradeLifecycle] ${message}`, context);
    } catch (_loggerErr) {
      try { console.error('[HolonetTradeLifecycle]', message, context); } catch (__err) {}
    }
  }

  static _appendTradeAtomicEvent(transfer = {}, event = {}) {
    if (!transfer || typeof transfer !== 'object') return null;
    const entry = {
      id: foundry.utils.randomID(),
      at: nowIso(),
      phase: String(event.phase || 'atomic.event'),
      status: String(event.status || 'info'),
      message: String(event.message || ''),
      error: event.error ? String(event.error) : '',
      rollbackOk: event.rollbackOk ?? null,
      preflight: event.preflight ?? null,
      actorIds: safeArray(event.actorIds),
      snapshotCount: Number(event.snapshotCount || 0) || 0,
      ...event
    };
    transfer.atomicEvents = [...safeArray(transfer.atomicEvents), entry].slice(-75);
    transfer.lastAtomicEvent = entry;
    if (event.rollbackOk !== undefined) transfer.rollbackOk = event.rollbackOk;
    if (event.preflight !== undefined) transfer.preflight = event.preflight;
    if (event.error) transfer.failureReason = String(event.error);
    return entry;
  }

  static _jobRewardLog(level = 'debug', message = '', extra = {}) {
    const logger = SWSELogger?.[level] ?? SWSELogger?.debug ?? console.debug;
    try {
      logger.call(SWSELogger, `[HolonetJobReward] ${message}`, extra);
    } catch (_err) {
      try { console.debug('[HolonetJobReward]', message, extra); } catch (__err) {}
    }
  }

  static async _executeAtomicJobRewardSettlement({ thread, actors = [], preflight = null, operation = null, failureEventType = 'job-reward-atomic-failed', failurePrefix = 'Job reward settlement failed', context = {} } = {}) {
    if (typeof operation !== 'function') return { success: false, error: 'No job reward settlement operation was provided.' };
    const actorList = safeArray(actors).filter(actor => actor?.id);
    const uniqueActors = Array.from(new Map(actorList.map(actor => [actor.id, actor])).values());
    const partyFundSnapshot = { balance: getPartyFundBalance(), ledger: getPartyFundLedger() };
    const snapshots = uniqueActors.map(actor => this._tradeSnapshotRoot(actor));
    this._jobRewardLog('debug', 'Atomic job reward settlement starting.', {
      threadId: thread?.id ?? null,
      actorIds: uniqueActors.map(actor => actor.id),
      failureEventType,
      ...context
    });

    try {
      const validation = typeof preflight === 'function' ? await preflight() : { ok: true };
      if (validation?.ok === false) throw new Error(validation?.error || 'Job reward preflight failed.');
      const result = await operation();
      if (result === false || result?.success === false) throw new Error(result?.error || 'Job reward operation returned failure.');
      this._jobRewardLog('info', 'Atomic job reward settlement completed.', { threadId: thread?.id ?? null, result, ...context });
      return { success: true, result, snapshots: snapshots.length };
    } catch (err) {
      let rollbackOk = false;
      let rollbackError = null;
      // WP-23: with the settlement chain on, credits and XP are exactly-once PER LINE (recipient and reward) and recoverable by retrying the same payout. Restoring an actor
      // snapshot would fight the chain (it would re-apply the slot), so completed lines are kept and reported, never silently rolled back.
      const chainedLines = settlementChainSettingOn() && ['credits', 'xp'].includes(context?.rewardType);
      try {
        if (!chainedLines) await this._restoreTradeSnapshots(snapshots, { source: 'HolonetMessengerService.atomicJobRewardRollback' });
        await setPartyFundBalance(partyFundSnapshot.balance);
        await setPartyFundLedger(partyFundSnapshot.ledger);
        rollbackOk = true;
      } catch (restoreErr) {
        rollbackError = restoreErr;
      }
      const baseError = err?.message || 'Unknown job reward settlement failure.';
      const message = chainedLines
        ? `${failurePrefix}: ${baseError}. Lines already settled are kept and are never repeated; retry the same payout to complete the remaining recipients.`
        : rollbackOk
        ? `${failurePrefix}: ${baseError}. All reward state was restored.`
        : `${failurePrefix}: ${baseError}. Rollback failed: ${rollbackError?.message || 'unknown rollback failure'}.`;
      this._jobRewardLog('error', message, {
        threadId: thread?.id ?? null,
        rollbackOk,
        rollbackError: rollbackError?.message ?? null,
        ...context
      });
      if (thread) {
        await this._publishSystemMessage(thread, message, {
          eventType: failureEventType,
          rollbackOk,
          rollbackError: rollbackError?.message ?? null,
          originalError: baseError,
          ...context
        });
      }
      return { success: false, error: message, rollbackOk, rollbackError: rollbackError?.message ?? null };
    }
  }

  static THREAD_TYPE = THREAD_TYPE;

  static getCurrentParticipantId() {
    return currentRecipientId();
  }

  static getSenderForActor(actor, fallbackLabel = null) {
    return HolonetSender.fromActor(actor?.id ?? null, actor?.name ?? fallbackLabel ?? game.user?.name ?? 'Unknown', actorPortrait(actor));
  }


  static _recipientFromStableId(stableId) {
    if (!stableId) return null;
    if (String(stableId).startsWith('persona:custom:')) {
      const [, , personaId = ''] = String(stableId).split(':');
      const persona = getCustomPersonaById(personaId);
      return persona ? customPersonaRecipient(persona) : new HolonetRecipient({
        recipientType: RECIPIENT_TYPE.PERSONA,
        actorId: personaId || null,
        actorName: 'Holonet Contact',
        personaType: 'custom',
        metadata: { label: 'Holonet Contact', customPersona: true },
        id: stableId
      });
    }
    return HolonetRecipient.fromStableId(stableId);
  }

  static async createCustomPersona({ label = '', avatar = '', notes = '' } = {}) {
    if (!game.user?.isGM) return null;
    const cleanLabel = String(label || '').trim();
    if (!cleanLabel) return null;
    const personas = getCustomPersonas();
    const persona = {
      id: foundry.utils.randomID(),
      label: cleanLabel,
      avatar: String(avatar || '').trim(),
      notes: String(notes || '').trim(),
      createdAt: nowIso(),
      createdByUserId: game.user?.id ?? null
    };
    personas.push(persona);
    await saveCustomPersonas(personas);
    Hooks.callAll('swseHolonetUpdated', { type: 'persona-created', personaId: persona.id });
    HolonetSocketService.emitSync({ type: 'state-updated', source: 'holonet-custom-persona', personaId: persona.id });
    return persona;
  }

  static async setPresence({ actor, status = '', preset = 'available', visibility = 'party' } = {}) {
    if (!actor) return false;
    const canEdit = game.user?.isGM || actor.isOwner || actor.testUserPermission?.(game.user, 'OWNER');
    if (!canEdit) return false;
    const presence = {
      status: String(status || '').trim(),
      preset: String(preset || 'available').trim() || 'available',
      visibility: String(visibility || 'party').trim() || 'party',
      updatedAt: nowIso(),
      updatedByUserId: game.user?.id ?? null
    };
    await ActorEngine.updateActorFlags(actor, 'foundryvtt-swse', 'holonetPresence', presence, { recalc: false });
    Hooks.callAll('swseHolonetUpdated', { type: 'presence-updated', actorId: actor.id });
    HolonetSocketService.emitSync({ type: 'state-updated', source: 'holonet-presence', actorId: actor.id });
    return true;
  }

  static _recipientForActorContext(actor, { senderUserId = game.user?.id, senderRecipientId = currentRecipientId() } = {}) {
    if (senderRecipientId?.startsWith('persona:')) return this._recipientFromStableId(senderRecipientId);
    if (senderRecipientId?.startsWith('gm:')) return HolonetRecipient.gm(senderUserId || game.user?.id);
    if (senderRecipientId?.startsWith('player:')) return HolonetRecipient.player(senderUserId || game.user?.id, actor?.id, actor?.name);
    return game.user?.isGM ? HolonetRecipient.gm(game.user.id) : HolonetRecipient.player(game.user?.id, actor?.id, actor?.name);
  }

  static _gmObserverRecipients() {
    return (game.users?.filter?.(u => u.isGM) ?? Array.from(game.users ?? []).filter(u => u.isGM))
      .map(u => HolonetRecipient.gm(u.id));
  }

  static _messageRecipientsForThread(thread) {
    const meta = getThreadMeta(thread);
    const gmObservers = safeArray(meta.gmObserverIds).map(id => this._recipientFromStableId(id)).filter(Boolean);
    return uniqueRecipients([...(thread.participants ?? []), ...gmObservers]);
  }

  static _ensureGmObservers(thread) {
    const meta = getThreadMeta(thread);
    const current = new Set(safeArray(meta.gmObserverIds));
    for (const gm of this._gmObserverRecipients()) current.add(gm.id);
    meta.gmObserverIds = Array.from(current);
    return thread;
  }

  static _emitMessengerSync(data = {}) {
    HolonetSocketService.emitSync({
      source: SOURCE_FAMILY.MESSENGER,
      ...data
    });
  }

  static _threadSyncPayload(threadId, extra = {}) {
    return {
      type: 'thread-updated',
      threadId,
      source: SOURCE_FAMILY.MESSENGER,
      ...extra
    };
  }

  static _decorateRecipient(recipient, { currentId = currentRecipientId(), reason = null } = {}) {
    const actor = recipient?.actorId ? game.actors?.get(recipient.actorId) : null;
    const user = recipient?.userId ? game.users?.get(recipient.userId) : null;
    const id = recipient?.id ?? '';
    const isGm = recipient?.recipientType === RECIPIENT_TYPE.GM || id.startsWith('gm:');
    const isPersona = recipient?.recipientType === RECIPIENT_TYPE.PERSONA || id.startsWith('persona:');
    const presence = presenceForRecipient(recipient);
    return {
      id,
      label: recipientDisplayName(recipient),
      typeLabel: isGm ? 'GM' : (isPersona ? (recipient?.metadata?.customPersona ? 'Message Persona' : 'NPC Contact') : 'Player'),
      avatar: recipientAvatar(recipient) || actorPortrait(actor) || userAvatar(user),
      isSelf: id === currentId,
      isGm,
      isPersona,
      isPlayer: !isGm && !isPersona,
      isCustomPersona: Boolean(recipient?.metadata?.customPersona || id.startsWith('persona:custom:')),
      presence,
      presenceStatus: presence?.status ?? '',
      reason,
      actorId: recipient?.metadata?.customPersona ? null : (recipient?.actorId ?? null),
      userId: recipient?.userId ?? null,
      recipientType: recipient?.recipientType ?? null
    };
  }

  static _hasEstablishedNpcContact(actor, npcRecipientId) {
    const participantId = currentRecipientId();
    if (!participantId || !npcRecipientId) return false;
    // GM can always initiate NPC persona threads.
    if (game.user?.isGM) return true;
    // Player can only initiate/restart an NPC contact after that NPC has appeared in a thread with them.
    return this._cachedThreadsForNpcContact?.some?.(thread => {
      const participants = safeArray(thread.participants);
      const meta = getThreadMeta(thread);
      return participants.some(p => p.id === participantId)
        && (participants.some(p => p.id === npcRecipientId) || safeArray(meta.pendingInvites).some(p => p.id === npcRecipientId));
    }) ?? false;
  }

  static buildRecipientOptions(actor, { threads = null } = {}) {
    const currentId = currentRecipientId();
    this._cachedThreadsForNpcContact = threads ?? this._cachedThreadsForNpcContact ?? [];
    const options = [];

    for (const user of Array.from(game.users ?? [])) {
      if (!user.active && !game.user?.isGM) continue;
      const recipientId = user.isGM ? `gm:${user.id}` : `player:${user.id}`;
      if (recipientId === currentId) continue;
      options.push({
        id: recipientId,
        label: user.isGM ? `GM // ${user.name}` : (user.character?.name || user.name),
        typeLabel: user.isGM ? 'GM' : 'Player',
        avatar: userAvatar(user),
        isPersona: false,
        isPlayer: !user.isGM,
        isGm: user.isGM,
        canQuickStart: !user.isGM
      });
    }

    const npcActors = (game.actors?.contents ?? [])
      .filter(a => ['npc', 'beast'].includes(a.type))
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const npc of npcActors) {
      const id = `persona:${PERSONA_TYPE.NPC}:${npc.id}`;
      const established = game.user?.isGM || this._hasEstablishedNpcContact(actor, id);
      if (!established) continue;
      options.push({
        id,
        label: npc.name,
        typeLabel: game.user?.isGM ? 'NPC / GM-operated' : 'NPC Contact',
        avatar: npc.img || null,
        isPersona: true,
        isPlayer: false,
        isGm: false,
        canQuickStart: true
      });
    }

    for (const persona of getCustomPersonas().sort((a, b) => String(a.label || '').localeCompare(String(b.label || '')))) {
      const recipient = customPersonaRecipient(persona);
      const established = game.user?.isGM || this._hasEstablishedNpcContact(actor, recipient?.id);
      if (!recipient || !established) continue;
      options.push({
        id: recipient.id,
        label: persona.label || 'Holonet Contact',
        typeLabel: game.user?.isGM ? 'Message Persona / GM-operated' : 'Message Persona',
        avatar: persona.avatar || null,
        isPersona: true,
        isCustomPersona: true,
        isPlayer: false,
        isGm: false,
        canQuickStart: true
      });
    }

    return options;
  }

  static async getThreadsForCurrentParticipant(actor, { includeArchived = false } = {}) {
    const participantId = currentRecipientId();
    if (!participantId) return [];

    const allThreads = await HolonetStorage.getAllThreads();
    this._cachedThreadsForNpcContact = allThreads;
    const visible = allThreads.filter(thread => {
      const meta = getThreadMeta(thread);
      if (!includeArchived && meta.archivedBy?.[participantId]) return false;
      if (game.user?.isGM) return true;
      return hasRecipient(thread.participants, participantId) || hasRecipient(meta.pendingInvites, participantId);
    });

    const enriched = [];
    for (const thread of visible) {
      const hydrated = await HolonetThreadService.getThreadWithMessages(thread.id);
      if (!hydrated) continue;
      const meta = getThreadMeta(hydrated);
      const messages = (hydrated.messages ?? []).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      const recipients = this._messageRecipientsForThread(hydrated);
      const unreadCount = meta.mutedBy?.[participantId] ? 0 : messages.filter(m => {
        if (m.type !== RECORD_TYPE.MESSAGE) return false;
        if (m.sender?.actorId && m.sender.actorId === actor?.id) return false;
        return m.isUnreadBy(participantId);
      }).length;
      const lastMessage = messages[messages.length - 1] ?? null;
      const pendingInvite = hasRecipient(meta.pendingInvites, participantId);
      const isParticipant = hasRecipient(hydrated.participants, participantId);
      const decoratedParticipants = safeArray(hydrated.participants).map(r => this._decorateRecipient(r, { currentId: participantId }));
      const decoratedPending = safeArray(meta.pendingInvites).map(r => this._decorateRecipient(r, { currentId: participantId }));
      enriched.push({
        ...hydrated,
        participants: decoratedParticipants,
        pendingInvites: decoratedPending,
        rawParticipants: hydrated.participants,
        rawPendingInvites: meta.pendingInvites,
        recipients,
        unreadCount,
        lastMessage,
        isPendingInvite: pendingInvite,
        isParticipant,
        isMuted: Boolean(meta.mutedBy?.[participantId]),
        isArchivedForCurrent: Boolean(meta.archivedBy?.[participantId]),
        isParty: meta.threadType === THREAD_TYPE.PARTY,
        isSide: meta.threadType === THREAD_TYPE.SIDE,
        isNpcThread: meta.threadType === THREAD_TYPE.NPC,
        isJob: meta.threadType === THREAD_TYPE.JOB,
        job: meta.job ? {
          ...meta.job,
          status: meta.job.status || 'posted',
          statusLabel: this._jobStatusLabel(meta.job.status || 'posted'),
          issuer: normalizeJobIssuerDisplay(meta.job),
          hasIssuer: true,
          consequenceEntries: normalizeJobConsequenceEntries(meta.job),
          hasFactionConsequences: normalizeJobConsequenceEntries(meta.job).length > 0,
          rewardCreditsLabel: meta.job.rewardCredits ? formatCredits(meta.job.rewardCredits) : '',
          rewardItemUuids: safeArray(meta.job.rewardItemUuids),
          hasItemRewards: safeArray(meta.job.rewardItemUuids).length > 0,
          objectives: normalizeJobObjectiveEntries(meta.job).map(objective => ({
            ...objective,
            label: jobObjectiveLabel(objective),
            statusLabel: jobObjectiveStatusLabel(objective.status),
            rewardCreditsLabel: objective.rewardCredits ? formatCredits(objective.rewardCredits) : '',
            isRequired: Boolean(objective.required || String(objective.type || '').toLowerCase() === 'primary')
          })),
          hasObjectives: normalizeJobObjectiveEntries(meta.job).length > 0
        } : null,
        isPrivate: meta.threadType === THREAD_TYPE.PRIVATE || meta.threadType === THREAD_TYPE.NPC,
        threadType: meta.threadType,
        ownerId: meta.ownerId,
        ownerLabel: meta.ownerLabel || recipientDisplayName(safeArray(hydrated.participants).find(p => p.id === meta.ownerId)),
        canManage: game.user?.isGM || meta.ownerId === participantId,
        canLeave: meta.threadType !== THREAD_TYPE.PARTY && isParticipant,
        canSend: isParticipant || game.user?.isGM,
        canEnter: game.user?.isGM && !isParticipant,
        title: this._threadTitle(hydrated, participantId, actor),
        subtitle: this._threadSubtitle(hydrated, participantId),
        preview: previewText(lastMessage?.body ?? (pendingInvite ? 'Holochat invitation pending.' : ''), 84),
        timeLabel: formatHolonetStamp(lastMessage?.createdAt || hydrated.updatedAt || hydrated.createdAt),
        kindGlyph: meta.threadType === THREAD_TYPE.JOB ? '◆' : (meta.threadType === THREAD_TYPE.PARTY ? '#' : (meta.threadType === THREAD_TYPE.SIDE ? '◇' : '⊕')),
        kindLabel: meta.threadType === THREAD_TYPE.JOB ? 'Job' : (meta.threadType === THREAD_TYPE.PARTY ? 'Party' : (meta.threadType === THREAD_TYPE.SIDE ? 'Side' : 'Private'))
      });
    }

    return enriched.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }

  static _threadTitle(thread, participantId, actor) {
    const meta = getThreadMeta(thread);
    if (thread.title && !['Conversation', 'Messenger'].includes(thread.title)) return thread.title;
    if (meta.threadType === THREAD_TYPE.PARTY) return 'Party Channel';
    if (meta.threadType === THREAD_TYPE.JOB) return thread.title || 'Job Board Posting';
    const others = safeArray(thread.participants).filter(p => p.id !== participantId && !p.id?.startsWith('gm:'));
    if (!others.length) return thread.title || 'Holochat';
    return participantLabelList(others, participantId).join(', ');
  }

  static _threadSubtitle(thread, participantId) {
    const meta = getThreadMeta(thread);
    const labels = participantLabelList(safeArray(thread.participants), participantId);
    if (safeArray(meta.pendingInvites).length) {
      return `${labels.length ? labels.join(', ') : 'Thread'} // ${meta.pendingInvites.length} invite pending`;
    }
    return labels.join(', ') || 'Private transmission';
  }

  static _messageViewModel(message, actor, participantId, previous = null) {
    const senderLabel = message.sender?.actorName || message.sender?.systemLabel || 'System';
    // FC-058: secret notes are issued under a system sender but render as note cards, never as divider lines.
    const hasSecretNote = Boolean(message.metadata?.secretNote);
    const isSystem = !hasSecretNote && Boolean(message.metadata?.systemEvent || message.sender?.type === 'system');
    const isOwn = !isSystem && (message.sender?.actorId === actor?.id || message.metadata?.senderRecipientId === participantId);
    const imageUrl = message.metadata?.imageUrl && isImagePath(message.metadata.imageUrl) ? String(message.metadata.imageUrl).trim() : null;
    const sameSenderAsPrevious = previous && !isSystem && previous.sender?.actorName === message.sender?.actorName && previous.sender?.actorId === message.sender?.actorId;
    const transfer = message.metadata?.creditTransfer ?? null;
    const job = message.metadata?.jobCard ?? null;
    const receipt = message.metadata?.receipt ?? null;
    const itemTransfer = message.metadata?.itemTransfer ?? null;
    const assetTransfer = message.metadata?.assetTransfer ?? null;
    const gameInvite = message.metadata?.gameInvite ?? null;
    const secretNote = message.metadata?.secretNote ?? null;
    const attachments = normalizeAttachmentList(message.metadata?.attachments ?? []);
    return {
      id: message.id,
      body: message.body,
      bodyHtml: renderMarkup(message.body ?? ''),
      imageUrl,
      createdAt: message.createdAt,
      senderLabel,
      senderAvatar: message.sender?.avatar || null,
      isOwn,
      isOther: !isOwn && !isSystem,
      isSystem,
      isUnread: message.isUnreadBy(participantId),
      sameSenderAsPrevious,
      metadata: message.metadata ?? {},
      isPinned: Boolean(message.metadata?.pinned),
      canPin: Boolean(game.user?.isGM || message.sender?.actorId === actor?.id || message.metadata?.senderRecipientId === participantId),
      attachments,
      hasAttachments: attachments.length > 0,
      hasCreditTransfer: Boolean(transfer),
      transfer: transfer ? this._creditTransferVm(message, transfer, actor, participantId) : null,
      hasItemTransfer: Boolean(itemTransfer),
      itemTransfer: itemTransfer ? this._itemTransferVm(message, itemTransfer, actor, participantId) : null,
      hasAssetTransfer: Boolean(assetTransfer),
      assetTransfer: assetTransfer ? this._assetTransferVm(message, assetTransfer, actor, participantId) : null,
      hasGameInvite: Boolean(gameInvite),
      gameInvite: gameInvite ? this._gameInviteVm(message, gameInvite, actor, participantId) : null,
      hasSecretNote: Boolean(secretNote),
      secretNote: secretNote ? this._secretNoteVm(message, secretNote, actor, participantId) : null,
      hasIntelNote: Boolean(message.metadata?.intelNote),
      intelNote: message.metadata?.intelNote ? intelRecordVm(message, null, participantId) : null,
      hasReceipt: Boolean(receipt),
      receipt,
      hasJobCard: Boolean(job),
      job
    };
  }

  static _secretNoteVm(message, note = {}, actor, participantId) {
    const isGm = Boolean(game.user?.isGM);
    const openedAt = String(note.openedAt || '').trim();
    const expiresAt = String(note.expiresAt || '').trim();
    const expiresAtMs = expiresAt ? Date.parse(expiresAt) : 0;
    const destroyedAt = String(note.destroyedAt || '').trim();
    const isExpired = Boolean(expiresAtMs && Date.now() >= expiresAtMs);
    const isOpen = Boolean(isGm || openedAt);
    const isSealed = !isOpen && !destroyedAt;
    const body = String(note.body || '').trim();
    const decryption = HolonetDecryptionService.toViewModel(note.decryptionPayload, { actor, isGm });
    const hasDecryption = Boolean(decryption?.enabled);
    const displayBody = hasDecryption && !decryption.solved && !isGm ? body : (decryption?.decryptedText || body);
    return {
      id: note.id || message.id,
      recordId: message.id,
      title: String(note.title || message.title || 'Secret Note'),
      source: String(note.source || 'gm-note'),
      sourceLabel: secretNoteSourceLabel(note.source),
      sourceIntelId: String(note.sourceIntelId || ''),
      status: destroyedAt ? 'destroyed' : (isExpired ? 'expiring' : (openedAt ? (hasDecryption && !decryption?.solved ? 'decrypting' : 'open') : 'sealed')),
      body: displayBody,
      bodyHtml: renderMarkup(displayBody || 'Encrypted note payload is empty.'),
      imageUrl: note.imageUrl && isImagePath(note.imageUrl) ? String(note.imageUrl).trim() : null,
      attachments: normalizeAttachmentList(note.attachments ?? []),
      hasAttachments: normalizeAttachmentList(note.attachments ?? []).length > 0,
      expiresAfterSeconds: Math.max(0, Math.floor(Number(note.expiresAfterSeconds || 0) || 0)),
      selfDestruct: Boolean(note.selfDestruct),
      openedAt,
      expiresAt,
      expiresAtMs: Number.isFinite(expiresAtMs) ? expiresAtMs : 0,
      expiryLabel: formatSecretNoteExpiry(expiresAt),
      isOpen,
      isSealed,
      isExpired,
      hasDecryption,
      decryption,
      canReveal: Boolean(!isGm && isSealed),
      canDestroy: Boolean(isGm),
      canAutoDestroy: Boolean(note.selfDestruct && openedAt && !destroyedAt),
      canAttemptDecryption: Boolean(hasDecryption && isOpen && !decryption?.solved && !decryption?.failed)
    };
  }

  static _creditTransferVm(message, transfer, actor, participantId) {
    const status = transfer.status || 'pendingRecipient';
    const amount = Number(transfer.amount || transfer.totalAmount || 0);
    const isGm = Boolean(game.user?.isGM);
    const isRequest = transfer.kind === 'creditRequest';
    if (isRequest) {
      const entries = safeArray(transfer.entries);
      const ownEntry = entries.find(entry => entry.recipientId === participantId || (entry.actorId && actor?.id === entry.actorId)) ?? null;
      const paid = entries.filter(entry => entry.status === 'complete').reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
      const declined = entries.some(entry => entry.status === 'declined');
      const complete = entries.length > 0 && entries.every(entry => ['complete', 'declined', 'cancelled'].includes(entry.status));
      return {
        ...transfer,
        messageId: message.id,
        isRequest: true,
        amountLabel: formatCredits(amount),
        memoPreview: compactMemo(transfer.memo),
        status: complete ? 'complete' : status,
        hasUnresolved: entries.some(entry => entry.status === 'indeterminate'),
        statusLabel: complete ? (declined ? 'Partially Resolved' : 'Complete')
          : (entries.some(entry => entry.status === 'indeterminate') ? transferStatusLabel('indeterminate') : transferStatusLabel(status)),
        ownShareAmount: Number(ownEntry?.amount || 0),
        ownShareLabel: ownEntry ? formatCredits(ownEntry.amount) : '',
        paidLabel: formatCredits(paid),
        remainingLabel: formatCredits(Math.max(0, amount - paid)),
        canPay: Boolean(ownEntry && ownEntry.status === 'pendingRecipient' && !isGm),
        canDeclineRequest: Boolean(ownEntry && ownEntry.status === 'pendingRecipient' && !isGm),
        canCancel: Boolean((transfer.requesterRecipientId === participantId || isGm) && !complete && !entries.some(entry => entry.status === 'indeterminate')),
        isResolved: complete
      };
    }

    const isRecipient = transfer.toRecipientId === participantId || (transfer.toActorId && actor?.id === transfer.toActorId);
    const isSender = transfer.fromRecipientId === participantId || (transfer.fromActorId && actor?.id === transfer.fromActorId);
    const isPendingRecipient = status === 'pendingRecipient';
    const isPendingGm = status === 'pendingGm';
    return {
      ...transfer,
      messageId: message.id,
      amountLabel: formatCredits(amount),
      memoPreview: compactMemo(transfer.memo),
      status,
      statusLabel: transferStatusLabel(status),
      canAccept: isPendingRecipient && (isRecipient || isGm),
      canDecline: isPendingRecipient && (isRecipient || isGm),
      canApprove: isPendingGm && isGm,
      canCancel: (isPendingRecipient || isPendingGm) && (isSender || isGm),
      isResolved: ['complete', 'declined', 'cancelled', 'failed', 'indeterminate'].includes(status)
    };
  }


  static _itemTransferVm(message, transfer, actor, participantId) {
    const status = transfer.status || 'pendingRecipient';
    const isRecipient = transfer.toRecipientId === participantId || (transfer.toActorId && actor?.id === transfer.toActorId);
    const isSender = transfer.fromRecipientId === participantId || (transfer.fromActorId && actor?.id === transfer.fromActorId);
    const isGm = Boolean(game.user?.isGM);
    const requiredCredits = Number(transfer?.trade?.requestedCredits || 0) || 0;
    const counterCredits = parsePositiveCredits(transfer?.counterOffer?.credits);
    const counterItems = safeArray(transfer?.counterOffer?.items);
    const counterItemOptions = isRecipient ? this._buildInventoryComposerVm(actor).items : [];
    return {
      ...transfer,
      messageId: message.id,
      status,
      statusLabel: transferStatusLabel(status),
      itemCount: safeArray(transfer.items).reduce((sum, item) => sum + (Number(item?.quantity) || 1), 0) || safeArray(transfer.attachments).length,
      requestedCredits: requiredCredits,
      requestedCreditsLabel: requiredCredits > 0 ? formatCredits(requiredCredits) : '',
      hasTradeTerms: Boolean(requiredCredits > 0 || transfer?.trade?.requestedItemsNote),
      hasCounterOffer: Boolean(transfer?.counterOffer),
      counterOffer: transfer?.counterOffer ? {
        ...transfer.counterOffer,
        credits: counterCredits,
        creditsLabel: counterCredits > 0 ? formatCredits(counterCredits) : '',
        items: counterItems,
        hasItems: counterItems.length > 0
      } : null,
      counterItemOptions,
      canCounterOffer: status === 'pendingRecipient' && (isRecipient || isGm),
      canAcceptCounter: status === 'counterOffered' && (isSender || isGm),
      canDeclineCounter: status === 'counterOffered' && (isSender || isRecipient || isGm),
      canAccept: status === 'pendingRecipient' && (isRecipient || isGm),
      canApprove: status === 'pendingGm' && isGm,
      canDecline: ['pendingRecipient', 'pendingGm'].includes(status) && (isRecipient || isGm),
      canCancel: ['pendingRecipient', 'pendingGm', 'counterOffered'].includes(status) && (isSender || isGm),
      isResolved: ['complete', 'declined', 'cancelled', 'failed'].includes(status)
    };
  }

  static _assetTransferVm(message, transfer, actor, participantId) {
    const status = transfer.status || 'pendingGm';
    const isRecipient = transfer.toRecipientId === participantId || (transfer.toActorId && actor?.id === transfer.toActorId);
    const isSender = transfer.fromRecipientId === participantId || (transfer.fromActorId && actor?.id === transfer.fromActorId);
    const isGm = Boolean(game.user?.isGM);
    const requiredCredits = Number(transfer?.trade?.requestedCredits || 0) || 0;
    const counterCredits = parsePositiveCredits(transfer?.counterOffer?.credits);
    const counterItems = safeArray(transfer?.counterOffer?.items);
    const counterAssets = safeArray(transfer?.counterOffer?.assets);
    const counterItemOptions = isRecipient ? this._buildInventoryComposerVm(actor).items : [];
    const counterAssetOptions = isRecipient
      ? ownedActorLinks(actor).map(link => {
          const asset = assetActorByLink(link);
          return asset ? {
            id: asset.id,
            uuid: asset.uuid || `Actor.${asset.id}`,
            name: asset.name || 'Owned Asset',
            typeLabel: actorAssetCategory(asset),
            img: asset.img || 'icons/svg/mystery-man.svg'
          } : null;
        }).filter(Boolean)
      : [];
    return {
      ...transfer,
      messageId: message.id,
      status,
      statusLabel: transferStatusLabel(status),
      requestedCredits: requiredCredits,
      requestedCreditsLabel: requiredCredits > 0 ? formatCredits(requiredCredits) : '',
      hasCounterOffer: Boolean(transfer?.counterOffer),
      counterOffer: transfer?.counterOffer ? {
        ...transfer.counterOffer,
        credits: counterCredits,
        creditsLabel: counterCredits > 0 ? formatCredits(counterCredits) : '',
        items: counterItems,
        hasItems: counterItems.length > 0,
        assets: counterAssets,
        hasAssets: counterAssets.length > 0
      } : null,
      counterItemOptions,
      counterAssetOptions,
      canCounterOffer: status === 'pendingRecipient' && (isRecipient || isGm),
      canAcceptCounter: status === 'counterOffered' && (isSender || isGm),
      canApproveCounter: status === 'counterPendingGm' && isGm,
      canDeclineCounter: status === 'counterOffered' && (isSender || isRecipient || isGm),
      canAccept: status === 'pendingRecipient' && (isRecipient || isGm),
      canApprove: status === 'pendingGm' && isGm,
      canDecline: ['pendingRecipient', 'pendingGm'].includes(status) && (isRecipient || isGm),
      canCancel: ['pendingRecipient', 'pendingGm', 'counterOffered', 'counterPendingGm'].includes(status) && (isSender || isGm),
      isResolved: ['complete', 'declined', 'cancelled', 'failed'].includes(status)
    };
  }



  static _gameInviteVm(message, invite = {}, actor, participantId) {
    const status = String(invite.status || 'pending');
    const isGm = Boolean(game.user?.isGM);
    const isRecipient = invite.recipientId === participantId || (invite.recipientActorId && actor?.id === invite.recipientActorId);
    const isSender = invite.fromRecipientId === participantId || (invite.hostActorId && actor?.id === invite.hostActorId);
    const buyIn = Number(invite.creditBuyIn || invite.buyIn || 0) || 0;
    return {
      ...invite,
      messageId: message.id,
      status,
      statusLabel: status === 'accepted' ? 'Accepted' : status === 'declined' ? 'Declined' : status === 'cancelled' ? 'Cancelled' : 'Pending Response',
      gameTitle: invite.gameTitle || gameTitle(invite.gameId),
      hostLabel: invite.fromLabel || invite.hostLabel || 'Host',
      invitedLabel: invite.recipientLabel || invite.invitedLabel || 'Invited Player',
      rulesLabel: String(invite.rulesMode || 'republic-senate').replace(/[-_]+/g, ' ').replace(/\b\w/g, char => char.toUpperCase()),
      buyInLabel: buyIn > 0 ? formatCredits(buyIn) : '',
      memoPreview: compactMemo(invite.memo),
      canAccept: status === 'pending' && (isRecipient || isGm),
      canDecline: status === 'pending' && (isRecipient || isGm),
      canCancel: status === 'pending' && (isSender || isGm),
      isResolved: ['accepted', 'declined', 'cancelled'].includes(status)
    };
  }

  static _buildSelectedThreadVm(selectedThread, actor, participantId, recipientOptions) {
    if (!selectedThread) return null;
    const meta = getThreadMeta(selectedThread);
    const otherParticipants = safeArray(selectedThread.rawParticipants ?? selectedThread.participants)
      .filter(r => r.id !== participantId && !r.id?.startsWith('gm:'));
    let transferTargets = otherParticipants
      .map(r => this._decorateRecipient(r, { currentId: participantId }))
      .filter(r => r.actorId && !r.isPersona);
    if (isPartyFundEnabled()) transferTargets = [...transferTargets, partyFundRecipientVm()];
    const canUseJobPayout = Boolean(game.user?.isGM && (meta.threadType === THREAD_TYPE.JOB || selectedThread.isJob));
    const existingIds = new Set([
      ...safeArray(selectedThread.rawParticipants ?? []).map(r => r.id),
      ...safeArray(meta.pendingInvites).map(r => r.id)
    ]);
    const addableRecipients = recipientOptions.filter(option => !existingIds.has(option.id));
    return {
      ...selectedThread,
      transferTargets,
      canUseJobPayout,
      addableRecipients,
      muteActionLabel: selectedThread.isMuted ? 'Unmute' : 'Mute',
      muteAction: selectedThread.isMuted ? 'unmute-thread' : 'mute-thread',
      ownerBadge: selectedThread.canManage ? 'Owner tools available' : `Owner: ${selectedThread.ownerLabel || 'Unknown'}`,
      canShowPartyFund: isPartyFundEnabled(),
      canSendCredits: creditTransfersEnabled(),
      canTradeItems: itemTradesEnabled(),
      canTradeAssets: assetTradesEnabled(),
      tradeRecipientsCount: transferTargets.filter(t => !t.id?.startsWith('party-fund')).length,
      partyFundBalance: getPartyFundBalance(),
      partyFundDefaultCutPercent: getPartyFundDefaultCutPercent(),
      job: meta.job ? {
        ...meta.job,
        status: meta.job.status || 'posted',
        statusLabel: this._jobStatusLabel(meta.job.status || 'posted'),
        issuer: normalizeJobIssuerDisplay(meta.job),
        hasIssuer: true,
        consequenceEntries: normalizeJobConsequenceEntries(meta.job),
        hasFactionConsequences: normalizeJobConsequenceEntries(meta.job).length > 0,
        rewardCreditsLabel: meta.job.rewardCredits ? formatCredits(meta.job.rewardCredits) : '',
        rewardItemUuids: safeArray(meta.job.rewardItemUuids),
        hasItemRewards: safeArray(meta.job.rewardItemUuids).length > 0,
        objectives: normalizeJobObjectiveEntries(meta.job).map(objective => ({
          ...objective,
          label: jobObjectiveLabel(objective),
          statusLabel: jobObjectiveStatusLabel(objective.status),
          rewardCreditsLabel: objective.rewardCredits ? formatCredits(objective.rewardCredits) : '',
          isRequired: Boolean(objective.required || String(objective.type || '').toLowerCase() === 'primary')
        })),
        hasObjectives: normalizeJobObjectiveEntries(meta.job).length > 0,
        canManage: Boolean(game.user?.isGM)
      } : null
    };
  }

  static _buildInventoryComposerVm(actor) {
    const collection = actor?.items;
    const contents = Array.isArray(collection?.contents)
      ? collection.contents
      : (typeof collection?.map === 'function' ? collection.map(item => item) : safeArray(collection));
    const excludedTypes = new Set(['feat', 'talent', 'forcepower', 'language', 'skill', 'class', 'species']);
    const rows = contents
      .filter(item => item?.type && !excludedTypes.has(String(item.type).toLowerCase()))
      .map(item => {
        const quantity = getItemQuantity(item);
        const category = itemCategory(item);
        const value = Number(item.system?.cost ?? item.system?.price ?? item.system?.value ?? 0) || 0;
        const systemTags = [
          item.system?.weaponType,
          item.system?.weaponGroup,
          item.system?.meleeOrRanged,
          item.system?.armorType,
          item.system?.equipmentType,
          item.system?.itemType,
          item.system?.slot
        ];
        const equipped = item.system?.equipped === true
          || item.system?.isEquipped === true
          || item.system?.equippable?.equipped === true
          || item.flags?.['foundryvtt-swse']?.equipped === true;
        const summaryParts = [
          category,
          quantity > 1 ? `Qty ${quantity}` : 'Qty 1',
          value ? formatCredits(value) : '',
          equipped ? 'Equipped' : ''
        ].filter(Boolean);
        return {
          id: item.id,
          uuid: item.uuid,
          name: item.name || 'Item',
          type: item.type || 'item',
          typeLabel: category,
          category,
          img: item.img || 'icons/svg/item-bag.svg',
          quantity,
          canSplit: quantity > 1,
          value,
          valueLabel: value ? formatCredits(value) : '',
          equipped,
          statusLabel: equipped ? 'Equipped' : '',
          summary: summaryParts.join(' // '),
          searchKey: composerSearchKey(item.name, item.type, category, ...systemTags, equipped ? 'equipped' : '')
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name) || a.category.localeCompare(b.category));
    const categories = Array.from(new Set(rows.map(row => row.category))).map(name => {
      const categoryRows = rows.filter(row => row.category === name);
      return {
        name,
        itemCount: categoryRows.length,
        countLabel: `${categoryRows.length} item${categoryRows.length === 1 ? '' : 's'}`,
        searchKey: composerSearchKey(name),
        rows: categoryRows,
        items: categoryRows
      };
    });
    return {
      items: rows,
      rows,
      flatItems: rows,
      categories,
      itemCount: rows.length,
      itemCountLabel: `${rows.length} owned item${rows.length === 1 ? '' : 's'}`,
      hasItems: rows.length > 0,
      emptyMessage: rows.length ? '' : 'No tradeable owned inventory found on this actor.'
    };
  }

  static _buildAssetComposerVm(actor) {
    const rows = ownedActorLinks(actor)
      .map(link => {
        const asset = assetActorByLink(link);
        if (!asset) return null;
        const category = actorAssetCategory(asset);
        return {
          id: asset.id,
          uuid: asset.uuid || `Actor.${asset.id}`,
          name: asset.name || link.name || 'Owned Asset',
          type: asset.type || link.type || 'actor',
          typeLabel: category,
          category,
          img: asset.img || link.img || 'icons/svg/mystery-man.svg',
          hp: asset.system?.attributes?.hp?.value ?? asset.system?.hp?.value ?? asset.system?.hp ?? null,
          ref: asset.system?.defenses?.reflex?.value ?? asset.system?.defenses?.reflex ?? null,
          fort: asset.system?.defenses?.fortitude?.value ?? asset.system?.defenses?.fortitude ?? null,
          will: asset.system?.defenses?.will?.value ?? asset.system?.defenses?.will ?? null,
          summary: [asset.type, asset.system?.vehicleType, asset.system?.droidDegree].filter(Boolean).join(' · ')
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
    const categories = Array.from(new Set(rows.map(row => row.category))).map(name => ({ name, assets: rows.filter(row => row.category === name) }));
    return { assets: rows, categories };
  }

  static _buildCompositionVm(actor, selectedThread, participantId, options = {}) {
    const type = String(options.compositionType || options.composer || '').trim();
    if (!type || !selectedThread) return null;
    const selectedThreadVm = this._buildSelectedThreadVm(selectedThread, actor, participantId, this.buildRecipientOptions(actor, { threads: this._cachedThreadsForNpcContact ?? [] }));
    const targets = safeArray(selectedThreadVm?.transferTargets).filter(t => t.actorId && !t.isPersona && t.id !== PARTY_FUND_RECIPIENT_ID);
    const mode = String(options.compositionMode || options.transferMode || (type === 'credits' ? 'send' : 'send')).trim();
    return {
      type,
      mode,
      title: type === 'credits'
        ? (mode === 'request' ? 'Coruscant Credit Union // Request Credits' : 'Coruscant Credit Union // Send Credits')
        : (type === 'secret-note' ? 'Encrypted GM Note // Secret Transmission' : 'Holonet Cargo Transfer'),
      threadId: selectedThread.id,
      actorName: actor?.name ?? 'Actor',
      actorCredits: creditsOf(actor),
      targets,
      hasMultipleTargets: targets.length > 1,
      inventory: type === 'items' ? this._buildInventoryComposerVm(actor) : null,
      assets: type === 'assets' ? this._buildAssetComposerVm(actor) : null,
      policy: {
        creditsEnabled: creditTransfersEnabled(),
        itemTradesEnabled: itemTradesEnabled(),
        itemTradeApprovalRequired: itemTradeApprovalRequired(),
        assetTradesEnabled: assetTradesEnabled(),
        assetTradeApprovalRequired: assetTradeApprovalRequired()
      }
    };
  }

  static async buildViewModel(actor, options = {}) {
    const participantId = currentRecipientId();
    const includeArchived = options.includeArchived === true || options.includeArchived === 'true';
    const threadSearch = String(options.search || options.threadSearch || '').trim();
    const [rawThreads, noticeCenter] = await Promise.all([
      this.getThreadsForCurrentParticipant(actor, { includeArchived }),
      HolonetNoticeCenterService.buildCenterVm({ actor, previewLimit: 2 })
    ]);
    const searchNeedle = threadSearch.toLowerCase();
    const threads = searchNeedle
      ? rawThreads.filter(thread => [thread.title, thread.subtitle, thread.preview, thread.ownerLabel, thread.threadType].some(value => String(value || '').toLowerCase().includes(searchNeedle)))
      : rawThreads;
    const recipientOptions = this.buildRecipientOptions(actor, { threads: this._cachedThreadsForNpcContact ?? [] });
    const composeMode = options.compose === true || options.compose === 'true' || options.mode === 'compose';
    const selectedThreadId = composeMode ? null : (options.threadId || threads[0]?.id || null);
    const selectedThread = threads.find(t => t.id === selectedThreadId) || null;

    const highlightRecordId = String(options.highlightRecordId || options.sourceRecordId || '').trim();
    const messageLimit = normalizedMessageLimit(options.messageLimit || options.limit || DEFAULT_MESSAGE_LIMIT);
    const fullSelectedMessages = safeArray(selectedThread?.messages);
    const messageWindow = messageWindowFor(fullSelectedMessages, { limit: messageLimit, highlightRecordId });
    let previous = messageWindow.start > 0 ? fullSelectedMessages[messageWindow.start - 1] : null;
    const messages = messageWindow.messages.map(message => {
      const vm = this._messageViewModel(message, actor, participantId, previous);
      vm.isHighlighted = Boolean(highlightRecordId && String(message.id || '') === highlightRecordId);
      previous = message;
      return vm;
    });

    const selectedThreadVm = this._buildSelectedThreadVm(selectedThread, actor, participantId, recipientOptions);
    const composition = this._buildCompositionVm(actor, selectedThread, participantId, options);
    const pinnedMessages = messages.filter(m => m.isPinned);
    const presence = getActorPresence(actor);
    const requestedAppMode = String(options.appMode || '').trim().toLowerCase();
    const appMode = ['jobs', 'intel'].includes(requestedAppMode) ? requestedAppMode : 'chat';
    const jobThreads = threads.filter(thread => thread.isJob);
    const jobBoardFilter = normalizeJobBoardFilter(options.jobBoardFilter || options.jobFilter || 'all');
    const intelSearch = String(options.intelSearch || '').trim();
    const jobBoard = buildHolonetJobBoardVm(jobThreads, selectedThreadId, jobBoardFilter);
    const intelBoard = buildHolonetIntelVm(threads, selectedThreadId, { search: intelSearch });

    return {
      id: 'messenger',
      title: 'Messenger',
      appMode,
      jobThreads,
      jobBoard,
      intelBoard,
      hasJobThreads: jobThreads.length > 0,
      hasIntel: intelBoard.hasItems,
      actorName: actor?.name ?? '',
      actorId: actor?.id ?? null,
      actorCredits: creditsOf(actor),
      participantId,
      isGm: Boolean(game.user?.isGM),
      unreadCount: threads.reduce((sum, t) => sum + (t.unreadCount || 0), 0),
      threads,
      threadGroups: buildMessengerThreadGroups(threads),
      threadSearch,
      includeArchived,
      hasThreadSearch: Boolean(threadSearch),
      jobBoardFilter,
      intelSearch,
      hasIntelSearch: Boolean(intelSearch),
      selectedThreadId,
      selectedThread: selectedThreadVm,
      messages,
      pinnedMessages,
      messageLimit: messageWindow.limit,
      messageBatchSize: MESSAGE_BATCH_SIZE,
      totalMessagesCount: messageWindow.total,
      hiddenOlderCount: messageWindow.hiddenOlderCount,
      hasOlderMessages: messageWindow.hasOlderMessages,
      highlightRecordId,
      recipientOptions,
      customPersonas: getCustomPersonas(),
      presence,
      composeMode: composeMode || !selectedThread,
      notificationCenter: noticeCenter,
      canCreateJobs: Boolean(game.user?.isGM),
      transferApprovalRequired: creditTransferApprovalRequired(),
      transferPolicy: {
        creditsEnabled: creditTransfersEnabled(),
        itemTradesEnabled: itemTradesEnabled(),
        itemTradeApprovalRequired: itemTradeApprovalRequired(),
        assetTradesEnabled: assetTradesEnabled(),
        assetTradeApprovalRequired: assetTradeApprovalRequired()
      },
      composition,
      partyFund: {
        enabled: isPartyFundEnabled(),
        balance: getPartyFundBalance(),
        defaultCutPercent: getPartyFundDefaultCutPercent(),
        canManage: Boolean(game.user?.isGM)
      },
      composerHelp: [
        '@ mention a character, NPC, ship, faction, or location',
        '# add a topic tag',
        '! mark an urgent alert',
        'Drag an Item from a compendium or actor to attach it',
        'Pin important messages so Holonet can replace journal notes'
      ]
    };
  }



  static async createGameInvite({ actor, gameId = '', recipientId = '', rulesMode = 'republic-senate', title = '', memo = '', creditBuyIn = 0 } = {}) {
    const payload = {
      actorId: actor?.id ?? null,
      gameId: String(gameId || '').trim(),
      recipientId: String(recipientId || '').trim(),
      rulesMode: String(rulesMode || 'republic-senate').trim() || 'republic-senate',
      title: String(title || '').trim(),
      memo: String(memo || '').trim(),
      creditBuyIn: Number(creditBuyIn || 0) || 0,
      requesterId: game.user?.id ?? null,
      senderUserId: game.user?.id ?? null,
      senderRecipientId: currentRecipientId()
    };
    if (!payload.gameId || !payload.recipientId) return false;
    if (!game.user?.isGM) {
      const requestId = HolonetSocketService.emitRequest('create-game-invite', payload);
      return { pending: true, requestId, threadId: null };
    }
    return this._gmCreateGameInvite(payload);
  }

  static async _gmCreateGameInvite({ actorId = null, gameId = '', recipientId = '', rulesMode = 'republic-senate', title = '', memo = '', creditBuyIn = 0, senderUserId = null, senderRecipientId = null, requesterId = null, requestId = null } = {}) {
    const cleanGameId = String(gameId || '').trim();
    const recipient = this._recipientFromStableId(String(recipientId || '').trim());
    if (!cleanGameId || !recipient) return false;
    const actor = actorId ? game.actors?.get(actorId) : null;
    const senderRecipient = this._recipientForActorContext(actor, { senderUserId: senderUserId || requesterId || game.user?.id, senderRecipientId });
    if (!senderRecipient?.id || senderRecipient.id === recipient.id) return false;
    const label = gameTitle(cleanGameId);
    const cleanTitle = String(title || '').trim() || `${label} Invite`;
    const cleanRulesMode = String(rulesMode || 'republic-senate').trim() || 'republic-senate';
    const buyIn = Math.max(0, Math.floor(Number(creditBuyIn || 0) || 0));
    const participants = uniqueRecipients([senderRecipient, recipient, ...this._gmObserverRecipients()]);
    const thread = await HolonetThreadService.createThread(cleanTitle, participants, {
      sourceFamily: SOURCE_FAMILY.MESSENGER,
      threadType: THREAD_TYPE.SIDE,
      ownerId: senderRecipient.id,
      ownerLabel: recipientDisplayName(senderRecipient),
      pendingInvites: [],
      declinedBy: [],
      mutedBy: {},
      archivedBy: {},
      createdByUserId: senderUserId || requesterId || game.user?.id || null,
      gmObserverIds: this._gmObserverRecipients().map(r => r.id),
      gameInvite: {
        gameId: cleanGameId,
        gameTitle: label,
        rulesMode: cleanRulesMode,
        status: 'pending',
        recipientId: recipient.id,
        fromRecipientId: senderRecipient.id,
        memo: String(memo || '').trim(),
        creditBuyIn: buyIn,
        createdAt: nowIso(),
        createdByUserId: senderUserId || requesterId || game.user?.id || null
      }
    });

    const sessionId = `game_${foundry.utils.randomID(12)}`;
    const session = await GameSessionStore.upsertSession({
      id: sessionId,
      gameId: cleanGameId,
      title: cleanTitle,
      status: 'pending-invite',
      authorityMode: 'host',
      hostUserId: recipientUserId(senderRecipient) || senderUserId || requesterId || game.user?.id || null,
      hostActorId: actor?.id ?? senderRecipient.actorId ?? null,
      holonetThreadId: thread.id,
      seats: [
        gameSeatForRecipient(senderRecipient, 'host', { seatId: 'seat_host', actor }),
        gameSeatForRecipient(recipient, 'invited', { seatId: 'seat_guest' })
      ],
      rulesMode: cleanRulesMode,
      wagerProfile: buyIn > 0 ? { mode: 'credit-buy-in', buyIn, currency: 'credits' } : { mode: 'none' },
      metadata: {
        inviteMemo: String(memo || '').trim(),
        invitedRecipientId: recipient.id,
        invitedByRecipientId: senderRecipient.id,
        invitedAt: nowMs(),
        source: 'holonet-messenger'
      },
      log: [{ id: foundry.utils.randomID(), at: nowMs(), type: 'game-invite-created', by: senderRecipient.id, data: { recipientId: recipient.id, gameId: cleanGameId } }]
    });

    const invite = {
      id: foundry.utils.randomID(),
      sessionId: session.id,
      gameId: cleanGameId,
      gameTitle: label,
      rulesMode: cleanRulesMode,
      title: cleanTitle,
      memo: String(memo || '').trim(),
      creditBuyIn: buyIn,
      status: 'pending',
      recipientId: recipient.id,
      recipientActorId: recipient.actorId ?? null,
      recipientLabel: recipientDisplayName(recipient),
      fromRecipientId: senderRecipient.id,
      fromLabel: recipientDisplayName(senderRecipient),
      hostActorId: actor?.id ?? senderRecipient.actorId ?? null,
      createdAt: nowIso(),
      createdByUserId: senderUserId || requesterId || game.user?.id || null
    };

    const message = MessengerSource.createMessage({
      sender: HolonetSender.system('Holopad Games'),
      audience: HolonetAudience.threadParticipants(this._messageRecipientsForThread(thread).map(r => r.id)),
      body: `${invite.fromLabel} invited ${invite.recipientLabel} to play ${label}${buyIn ? ` for ${formatCredits(buyIn)}` : ''}.${invite.memo ? ` ${invite.memo}` : ''}`,
      threadId: thread.id,
      metadata: {
        categoryId: HolonetPreferences.CATEGORIES.MESSAGES,
        systemEvent: true,
        eventType: 'game-invite-created',
        gameInvite: invite
      }
    });
    message.intent = INTENT_TYPE.GAME_INVITE_RECEIVED;
    message.recipients = this._messageRecipientsForThread(thread);
    message.projections = [
      { surfaceType: SURFACE_TYPE.MESSENGER_THREAD, recordId: message.id, isPinned: false, metadata: { threadId: thread.id } },
      { surfaceType: SURFACE_TYPE.HOME_FEED, recordId: message.id, isPinned: false, metadata: { threadId: thread.id } },
      { surfaceType: SURFACE_TYPE.GAMES_NOTICE, recordId: message.id, isPinned: false, metadata: { threadId: thread.id, sessionId: session.id } }
    ];
    const result = await HolonetThreadService.publishMessageToThread({ thread, message, senderRecipient: null, publishOptions: { skipSocket: true }, markSenderRead: false });
    if (!result?.ok) return false;

    const savedThread = await HolonetStorage.getThread(thread.id) || thread;
    savedThread.metadata ??= {};
    savedThread.metadata.gameInvite = { ...(savedThread.metadata.gameInvite || {}), ...invite, messageId: message.id };
    await HolonetStorage.saveThread(savedThread);
    await GameSessionStore.upsertSession({ ...session, holonetMessageId: message.id, metadata: { ...(session.metadata || {}), inviteMessageId: message.id } });

    await MessengerNotificationBridge.publishActionNotice({
      thread: savedThread,
      sourceRecord: message,
      title: `${label} invite`,
      body: `${invite.fromLabel} invited you to play ${label}.`,
      eventType: 'game-invite-created',
      intent: INTENT_TYPE.GAME_INVITE_RECEIVED,
      recipients: [recipient]
    });
    GameNotificationService.emitInviteUpdated({ ...session, holonetMessageId: message.id }, { action: 'created', threadId: thread.id, messageId: message.id, requestId, requesterId });
    this._emitMessengerSync(this._threadSyncPayload(thread.id, { messageId: message.id, requestId, requesterId, type: 'game-invite-created', sessionId: session.id }));
    return { threadId: thread.id, messageId: message.id, sessionId: session.id, requestId };
  }

  static async _gmResolveGameInvite({ thread, recordId, action, actorId = null, requesterId = null, senderRecipientId = null, requestId = null } = {}) {
    if (!thread || !recordId) return false;
    const message = await HolonetStorage.getRecord(recordId);
    const invite = message?.metadata?.gameInvite;
    if (!message || !invite) return false;
    const actor = actorId ? game.actors?.get(actorId) : null;
    const actorRecipient = this._recipientForActorContext(actor, { senderUserId: requesterId ?? game.user?.id, senderRecipientId });
    const currentId = senderRecipientId || actorRecipient?.id;
    const requesterIsGm = requesterId ? Boolean(game.users?.get(requesterId)?.isGM) : Boolean(game.user?.isGM);
    const isGm = requesterIsGm; // trusted: do not grant GM via client-supplied currentId
    const isRecipient = invite.recipientId === currentId || (invite.recipientActorId && actor?.id === invite.recipientActorId);
    const isSender = invite.fromRecipientId === currentId;
    if (!isGm && !isRecipient && !(action === 'cancel-game-invite' && isSender)) return false;
    if (invite.status !== 'pending') return true;

    const accepted = action === 'accept-game-invite';
    const declined = action === 'decline-game-invite' || action === 'cancel-game-invite';
    if (!accepted && !declined) return false;
    const nextStatus = accepted ? 'accepted' : (action === 'cancel-game-invite' ? 'cancelled' : 'declined');
    message.metadata.gameInvite = {
      ...invite,
      status: nextStatus,
      resolvedAt: nowIso(),
      resolvedBy: requesterId || game.user?.id || null,
      resolvedRecipientId: currentId
    };
    await HolonetStorage.saveRecord(message);

    let updatedSession = GameSessionStore.getSession(invite.sessionId);
    if (updatedSession) {
      updatedSession = await GameSessionStore.setSeatStatus(invite.sessionId, invite.recipientId, accepted ? 'accepted' : nextStatus, {
        resolvedAt: nowMs(),
        resolvedByUserId: requesterId || game.user?.id || null
      }) || updatedSession;
      if (accepted) {
        updatedSession = await GameSessionStore.upsertSession({
          ...updatedSession,
          status: 'active',
          holonetThreadId: thread.id,
          holonetMessageId: message.id,
          metadata: { ...(updatedSession.metadata || {}), acceptedAt: nowMs(), acceptedByRecipientId: currentId }
        });
        updatedSession = await GameSessionMaterializer.materializeAcceptedInvite(updatedSession, { by: currentId, threadId: thread.id });
      } else {
        updatedSession = await GameSessionStore.upsertSession({
          ...updatedSession,
          status: 'cancelled',
          holonetThreadId: thread.id,
          holonetMessageId: message.id,
          metadata: { ...(updatedSession.metadata || {}), declinedAt: nowMs(), declinedByRecipientId: currentId, inviteStatus: nextStatus }
        });
      }
    }

    const label = gameTitle(invite.gameId);
    await this._publishSystemMessage(thread, `${recipientDisplayName(actorRecipient)} ${accepted ? 'accepted' : 'declined'} the ${label} invite.`, {
      eventType: accepted ? 'game-invite-accepted' : 'game-invite-declined',
      gameInvite: { ...message.metadata.gameInvite },
      sessionId: invite.sessionId
    });
    await MessengerNotificationBridge.publishActionNotice({
      thread,
      sourceRecord: message,
      title: `${label} invite ${accepted ? 'accepted' : 'declined'}`,
      body: `${recipientDisplayName(actorRecipient)} ${accepted ? 'accepted' : 'declined'} the ${label} invite.`,
      eventType: accepted ? 'game-invite-accepted' : 'game-invite-declined',
      intent: accepted ? INTENT_TYPE.GAME_INVITE_ACCEPTED : INTENT_TYPE.GAME_INVITE_DECLINED,
      recipients: this._messageRecipientsForThread(thread)
    });
    if (updatedSession) GameNotificationService.emitInviteUpdated(updatedSession, { action: nextStatus, threadId: thread.id, messageId: message.id, requestId, requesterId });
    this._emitMessengerSync(this._threadSyncPayload(thread.id, { messageId: message.id, requestId, requesterId, type: accepted ? 'game-invite-accepted' : 'game-invite-declined', sessionId: invite.sessionId }));
    return { threadId: thread.id, messageId: message.id, sessionId: invite.sessionId, status: nextStatus, requestId };
  }

  static async quickStartThread({ actor, recipientId, body = '' }) {
    if (!recipientId) return false;
    return this.createThread({
      actor,
      body,
      title: '',
      threadType: THREAD_TYPE.PRIVATE,
      recipientIds: [recipientId],
      imageUrl: ''
    });
  }

  static async createJobPosting({ actor, title = '', body = '', recipientIds = [], contactRecipientId = '', rewardCredits = 0, rewardItems = '', rewardItemUuids = [], rewardAssetActorIds = [], attachments = [], client = null, issuer = null, sourceLocation = null, objectives = [], briefing = null, factionConsequences = null, status = 'posted' }) {
    if (!game.user?.isGM) return false;
    const payload = {
      actorId: actor?.id ?? null,
      title: title?.trim() || 'Job Board Posting',
      body: body?.trim() || '',
      recipientIds,
      contactRecipientId,
      rewardCredits: parsePositiveCredits(rewardCredits),
      rewardItems: String(rewardItems || '').trim(),
      rewardItemUuids: uniqueStringArray(rewardItemUuids),
      rewardAssetActorIds: uniqueStringArray(rewardAssetActorIds),
      attachments: normalizeAttachmentList(attachments),
      client,
      issuer,
      sourceLocation,
      objectives,
      briefing,
      factionConsequences,
      status,
      senderUserId: game.user?.id ?? null,
      senderRecipientId: currentRecipientId()
    };
    return this._gmCreateJobPosting(payload);
  }


  static async transitionJobStatus({ actor = null, threadId = '', status = 'posted', toStatus = '', statusNote = '', allowOverride = false } = {}) {
    return this.threadAction({
      actor,
      threadId,
      action: allowOverride ? 'override-job-status' : 'set-job-status',
      status: toStatus || status,
      statusNote,
      allowStatusOverride: allowOverride
    });
  }

  static async draftToPosted({ actor = null, threadId = '', statusNote = '' } = {}) {
    return this.transitionJobStatus({ actor, threadId, toStatus: 'posted', statusNote });
  }

  static async postToAccepted({ actor = null, threadId = '', statusNote = '' } = {}) {
    return this.transitionJobStatus({ actor, threadId, toStatus: 'accepted', statusNote });
  }

  static async acceptedToInProgress({ actor = null, threadId = '', statusNote = '' } = {}) {
    return this.transitionJobStatus({ actor, threadId, toStatus: 'inProgress', statusNote });
  }

  static async inProgressToReview({ actor = null, threadId = '', statusNote = '' } = {}) {
    return this.transitionJobStatus({ actor, threadId, toStatus: 'review', statusNote });
  }

  static async reviewToComplete({ actor = null, threadId = '', statusNote = '' } = {}) {
    return this.transitionJobStatus({ actor, threadId, toStatus: 'complete', statusNote });
  }

  static async completeToPaid({ actor = null, threadId = '', statusNote = '' } = {}) {
    return this.transitionJobStatus({ actor, threadId, toStatus: 'paid', statusNote });
  }

  static async archiveJob({ actor = null, threadId = '', statusNote = '' } = {}) {
    return this.transitionJobStatus({ actor, threadId, toStatus: 'archived', statusNote });
  }

  static async restoreJob({ actor = null, threadId = '', statusNote = '' } = {}) {
    return this.transitionJobStatus({ actor, threadId, toStatus: 'posted', statusNote });
  }

  static async failJob({ actor = null, threadId = '', statusNote = '' } = {}) {
    return this.transitionJobStatus({ actor, threadId, toStatus: 'failed', statusNote });
  }

  static async duplicateArchivedAsDraft({ actor = null, threadId = '', titlePrefix = 'Copy of ' } = {}) {
    if (!game.user?.isGM || !threadId) return false;
    const thread = await HolonetStorage.getThread(threadId);
    const job = thread?.metadata?.job;
    if (!thread || !job) return false;
    const status = normalizeJobStatus(job.status || 'posted');
    if (!['archived', 'paid', 'failed'].includes(status)) {
      ui.notifications?.warn?.('Only archived, paid, or failed jobs can be duplicated as a draft.');
      return false;
    }
    const clone = foundry.utils.deepClone(job);
    return this.createJobPosting({
      actor,
      title: `${titlePrefix}${clone.title || thread.title || 'Holonet Job'}`.trim(),
      body: clone?.briefing?.body || clone.title || thread.title || 'Copied Holonet job draft.',
      recipientIds: safeArray(clone.intendedRecipientIds),
      contactRecipientId: clone.contactRecipientId || '',
      rewardCredits: clone.rewardCredits || 0,
      rewardItems: clone.rewardItems || '',
      rewardItemUuids: safeArray(clone.rewardItemUuids),
      rewardAssetActorIds: safeArray(clone.rewardAssetActorIds),
      attachments: safeArray(clone.attachments),
      client: clone.client || null,
      issuer: clone.issuer || null,
      sourceLocation: clone.sourceLocation || null,
      objectives: normalizeJobObjectiveEntries(clone).map(objective => ({
        ...objective,
        id: foundry.utils.randomID(12),
        status: 'open',
        submittedBy: null,
        submittedAt: null,
        reviewedBy: null,
        reviewedAt: null,
        reviewNote: '',
        statusHistory: []
      })),
      briefing: clone.briefing || null,
      factionConsequences: normalizeJobFactionConsequences(clone.factionConsequences || clone.relationshipConsequences, clone),
      status: 'draft'
    });
  }

  static async _gmCreateJobPosting({ actorId, title = 'Job Board Posting', body = '', recipientIds = [], contactRecipientId = '', rewardCredits = 0, rewardItems = '', rewardItemUuids = [], rewardAssetActorIds = [], attachments = [], client = null, issuer = null, sourceLocation = null, objectives = [], briefing = null, factionConsequences = null, status = 'posted', senderUserId = null, senderRecipientId = null, requestId = null, requesterId = null } = {}) {
    const actor = actorId ? game.actors?.get(actorId) : null;
    const senderRecipient = this._recipientForActorContext(actor, { senderUserId, senderRecipientId });
    const rawRecipientIds = this._normalizeRecipientIds(recipientIds);
    const requested = rawRecipientIds
      .map(id => this._recipientFromStableId(id))
      .filter(Boolean);
    const contactRecipient = contactRecipientId ? this._recipientFromStableId(contactRecipientId) : null;
    const requestedInitialStatus = normalizeJobStatus(status || 'posted');
    const initialStatus = ['draft', 'posted'].includes(requestedInitialStatus) ? requestedInitialStatus : 'posted';
    const createdAt = nowIso();
    const participants = uniqueRecipients(initialStatus === 'draft' ? [senderRecipient] : [senderRecipient, ...requested]);
    const normalizedObjectives = this._normalizeJobContractObjectives(objectives, { title, rewardCredits, rewardItems });
    const normalizedClient = this._normalizeJobClient(client, contactRecipient);
    const normalizedIssuer = this._normalizeJobIssuer(issuer, normalizedClient);
    const normalizedSourceLocation = this._normalizeJobSourceLocation(sourceLocation);
    const thread = await HolonetThreadService.createThread(title || 'Job Board Posting', participants, {
      sourceFamily: SOURCE_FAMILY.MESSENGER,
      threadType: THREAD_TYPE.JOB,
      ownerId: senderRecipient?.id ?? null,
      ownerLabel: recipientDisplayName(senderRecipient),
      pendingInvites: [],
      declinedBy: [],
      mutedBy: {},
      archivedBy: {},
      createdByUserId: senderUserId || game.user?.id || null,
      gmObserverIds: this._gmObserverRecipients().map(r => r.id),
      job: {
        schemaVersion: 2,
        lifecycleVersion: 1,
        title: title || 'Job Board Posting',
        contactRecipientId: contactRecipient?.id ?? null,
        contactLabel: normalizedClient?.name || (contactRecipient ? recipientDisplayName(contactRecipient) : 'Job Board'),
        client: normalizedClient,
        issuer: normalizedIssuer,
        sourceLocation: normalizedSourceLocation,
        briefing: briefing && typeof briefing === 'object' ? { ...briefing } : { body: String(body || '').trim() },
        objectives: normalizedObjectives,
        factionConsequences: normalizeJobFactionConsequences(factionConsequences, { issuer: normalizedIssuer, client: normalizedClient }),
        intendedRecipientIds: rawRecipientIds,
        rewardCredits: parsePositiveCredits(rewardCredits),
        rewardXp: 0,
        rewardItems: String(rewardItems || '').trim(),
        rewardItemUuids: uniqueStringArray(rewardItemUuids),
        rewardAssetActorIds: uniqueStringArray(rewardAssetActorIds),
        status: initialStatus,
        lifecycleShelf: jobLifecycleShelf(initialStatus),
        createdAt,
        updatedAt: createdAt,
        postedAt: initialStatus === 'posted' ? createdAt : null,
        archivedAt: null,
        paidAt: null,
        failedAt: null,
        statusHistory: [jobStatusHistoryEntry({ from: null, to: initialStatus, by: senderUserId || game.user?.id || null, action: initialStatus === 'draft' ? 'job-draft-created' : 'job-posted' })]
      }
    });

    const rewardLines = [];
    if (parsePositiveCredits(rewardCredits)) rewardLines.push(`Reward: +${parsePositiveCredits(rewardCredits).toLocaleString()}cr`);
    if (rewardItems?.trim()) rewardLines.push(`Items: ${rewardItems.trim()}`);
    if (safeArray(rewardItemUuids).length) rewardLines.push(`Attached rewards: ${safeArray(rewardItemUuids).length} item card(s)`);
    if (safeArray(rewardAssetActorIds).length) rewardLines.push(`Shared assets: ${safeArray(rewardAssetActorIds).length} actor asset(s)`);
    const jobBody = [
      body?.trim() || 'A new job has been posted to the Holonet board.',
      rewardLines.length ? rewardLines.join(' // ') : ''
    ].filter(Boolean).join('\n\n');

    await this._publishSystemMessage(thread, `${initialStatus === 'draft' ? 'Job draft created' : 'Job posted'}: ${title || 'New Holonet Job'}.`, { eventType: initialStatus === 'draft' ? 'job-draft-created' : 'job-posted' });
    if (initialStatus !== 'draft') {
      await this._gmSendMessage({
        actorId: contactRecipient?.actorId ?? actorId,
        body: jobBody,
        imageUrl: '',
        attachments: normalizeAttachmentList(attachments),
        threadId: thread.id,
        senderUserId,
        senderRecipientId: contactRecipient?.id ?? senderRecipientId,
        requestId,
        requesterId
      });
    }
    return { threadId: thread.id, requestId };
  }


  static _normalizeJobIssuer(issuer = null, client = null) {
    if (!issuer || typeof issuer !== 'object') return null;
    const type = String(issuer.type || client?.type || 'custom').trim() || 'custom';
    const factionName = String(issuer.factionName || client?.factionName || '').trim();
    const contactName = String(issuer.contactName || '').trim();
    const name = String(issuer.name || contactName || factionName || client?.name || '').trim();
    return {
      type,
      source: String(issuer.source || 'job-board').trim(),
      factionId: String(issuer.factionId || '').trim(),
      factionName,
      contactId: String(issuer.contactId || '').trim(),
      contactName,
      contactRole: String(issuer.contactRole || '').trim(),
      contactActorId: String(issuer.contactActorId || client?.actorId || '').trim(),
      contactActorUuid: String(issuer.contactActorUuid || client?.actorUuid || '').trim(),
      contactActorName: String(issuer.contactActorName || client?.actorName || '').trim(),
      name,
      image: String(issuer.image || client?.imageUrl || '').trim()
    };
  }

  static _normalizeJobClient(client = null, contactRecipient = null) {
    if (!client || typeof client !== 'object') {
      return contactRecipient ? {
        type: 'npc',
        name: recipientDisplayName(contactRecipient),
        actorId: contactRecipient.actorId ?? null,
        imageUrl: contactRecipient.metadata?.avatar ?? null
      } : null;
    }
    const type = String(client.type || 'customNpc').trim() || 'customNpc';
    const name = String(client.name || client.label || '').trim() || (contactRecipient ? recipientDisplayName(contactRecipient) : 'Job Board Client');
    return {
      type,
      name,
      factionName: String(client.factionName || '').trim(),
      actorId: String(client.actorId || '').trim() || contactRecipient?.actorId || null,
      actorUuid: String(client.actorUuid || '').trim(),
      actorName: String(client.actorName || '').trim(),
      imageUrl: String(client.imageUrl || client.avatar || '').trim(),
      saveForReuse: Boolean(client.saveForReuse),
      notes: String(client.notes || '').trim()
    };
  }

  /**
   * Ecosystem Redesign Phase 4 — a Job's source Location (when created from
   * one, e.g. LocationJobBridgeService.buildDraftFromLocation()) previously
   * never survived past wizard prefill: the create-form submit handler had
   * no field to carry it, and this method had nowhere to store it. Stable
   * id, never a name-only guess; null when no real Location context exists
   * (never fabricated).
   */
  static _normalizeJobSourceLocation(sourceLocation = null) {
    if (!sourceLocation || typeof sourceLocation !== 'object') return null;
    const locationId = String(sourceLocation.locationId || sourceLocation.id || '').trim();
    if (!locationId) return null;
    return {
      locationId,
      locationName: String(sourceLocation.locationName || sourceLocation.name || '').trim()
    };
  }

  static _normalizeJobContractObjectives(objectives = [], fallback = {}) {
    const entries = safeArray(objectives)
      .map((objective, index) => {
        const title = String(objective?.title || objective?.objective || objective?.name || '').trim();
        if (!title) return null;
        const type = String(objective?.type || objective?.tier || (index === 0 ? 'primary' : 'secondary')).trim() || 'objective';
        const lower = type.toLowerCase();
        return {
          id: String(objective?.id || `objective-${index + 1}`),
          type,
          tier: normalizeObjectiveTier(type),
          title,
          description: String(objective?.description || objective?.memo || '').trim(),
          memo: String(objective?.memo || '').trim(),
          required: lower === 'primary' ? true : Boolean(objective?.required),
          rewardCredits: parsePositiveCredits(objective?.rewardCredits ?? objective?.credits ?? 0),
          rewardXp: Math.max(0, Math.floor(Number(objective?.rewardXp ?? objective?.xp ?? 0) || 0)),
          rewardItems: String(objective?.rewardItems || objective?.items || '').trim(),
          rewardItemUuids: uniqueStringArray(objective?.rewardItemUuids),
          rewardAssetActorIds: uniqueStringArray(objective?.rewardAssetActorIds),
          status: normalizeObjectiveStatus(objective?.status || 'open'),
          submittedBy: null,
          submittedAt: null,
          reviewedBy: null,
          reviewedAt: null,
          reviewNote: '',
          statusHistory: []
        };
      })
      .filter(Boolean);

    if (entries.length) return entries;
    return [{
      id: 'objective-1',
      type: 'primary',
      tier: 'primary',
      title: String(fallback.title || 'Complete the posted job'),
      description: String(fallback.body || '').trim(),
      memo: '',
      required: true,
      rewardCredits: parsePositiveCredits(fallback.rewardCredits),
      rewardXp: 0,
      rewardItems: String(fallback.rewardItems || '').trim(),
      rewardItemUuids: uniqueStringArray(fallback.rewardItemUuids),
      rewardAssetActorIds: uniqueStringArray(fallback.rewardAssetActorIds),
      status: 'open',
      submittedBy: null,
      submittedAt: null,
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: '',
      statusHistory: []
    }];
  }



  static async _gmUpdateJobContract({ thread, jobPatch = null, requesterId = null, senderRecipientId = null } = {}) {
    if (!thread) return false;
    const meta = thread.metadata ??= {};
    meta.job ??= {};
    const patch = jobPatch && typeof jobPatch === 'object' ? jobPatch : {};
    const has = (key) => Object.prototype.hasOwnProperty.call(patch, key);
    const text = (value) => String(value ?? '').trim();

    if (has('title')) {
      const title = text(patch.title);
      if (title) {
        meta.job.title = title;
        thread.title = title;
      }
    }
    if (has('rewardCredits')) meta.job.rewardCredits = parsePositiveCredits(patch.rewardCredits);
    if (has('rewardItems')) meta.job.rewardItems = text(patch.rewardItems);
    if (has('rewardItemUuids')) meta.job.rewardItemUuids = uniqueStringArray(patch.rewardItemUuids);
    if (has('rewardAssetActorIds')) meta.job.rewardAssetActorIds = uniqueStringArray(patch.rewardAssetActorIds);

    if (patch.client && typeof patch.client === 'object') {
      meta.job.client = this._normalizeJobClient({ ...(meta.job.client || {}), ...patch.client }, null);
      meta.job.contactLabel = meta.job.client?.name || meta.job.contactLabel || 'Job Board';
    }
    if (patch.issuer && typeof patch.issuer === 'object') {
      meta.job.issuer = this._normalizeJobIssuer({ ...(meta.job.issuer || {}), ...patch.issuer }, meta.job.client || null);
    }
    if (patch.briefing && typeof patch.briefing === 'object') {
      const current = meta.job.briefing && typeof meta.job.briefing === 'object' ? meta.job.briefing : {};
      meta.job.briefing = {
        ...current,
        ...(Object.prototype.hasOwnProperty.call(patch.briefing, 'body') ? { body: text(patch.briefing.body) } : {}),
        ...(Object.prototype.hasOwnProperty.call(patch.briefing, 'instructions') ? { instructions: text(patch.briefing.instructions) } : {}),
        ...(Object.prototype.hasOwnProperty.call(patch.briefing, 'oocNote') ? { oocNote: text(patch.briefing.oocNote) } : {})
      };
    }
    if (patch.factionConsequences && typeof patch.factionConsequences === 'object') {
      meta.job.factionConsequences = normalizeJobFactionConsequences(patch.factionConsequences, meta.job);
    }

    const at = nowIso();
    meta.job.schemaVersion = Math.max(2, Number(meta.job.schemaVersion || 0) || 0);
    meta.job.lifecycleVersion = Math.max(1, Number(meta.job.lifecycleVersion || 0) || 0);
    meta.job.status = normalizeJobStatus(meta.job.status || 'posted');
    meta.job.lifecycleShelf = jobLifecycleShelf(meta.job.status);
    meta.job.updatedAt = at;
    meta.job.statusHistory = [
      ...safeArray(meta.job.statusHistory),
      { id: foundry.utils.randomID(12), action: 'job-edited', from: meta.job.status, to: meta.job.status, status: 'edited', at, by: requesterId || game.user?.id || null, note: text(patch.note) }
    ];
    await HolonetStorage.saveThread(thread);
    await this._publishSystemMessage(thread, `Job contract edited: ${meta.job.title || thread.title || 'Holonet Job'}.`, {
      eventType: 'job-contract-edited',
      requesterId,
      senderRecipientId
    });
    return { threadId: thread.id };
  }

  static async _gmUpsertJobObjective({ thread, objectivePatch = null, requesterId = null, senderRecipientId = null } = {}) {
    if (!thread) return false;
    const meta = thread.metadata ??= {};
    meta.job ??= {};
    const patch = objectivePatch && typeof objectivePatch === 'object' ? objectivePatch : {};
    const text = (value) => String(value ?? '').trim();
    const allowedStatuses = JOB_OBJECTIVE_STATUSES;
    const objectives = normalizeJobObjectiveEntries(meta.job);
    const requestedId = text(patch.id || patch.objectiveId);
    const index = requestedId ? objectives.findIndex(entry => String(entry.id) === requestedId) : -1;
    const existing = index >= 0 ? objectives[index] : null;
    const type = text(patch.type || patch.tier || existing?.type || existing?.tier || (objectives.length ? 'secondary' : 'primary')) || 'secondary';
    const tier = normalizeObjectiveTier(patch.tier || type);
    const lower = type.toLowerCase();
    const title = text(patch.title ?? existing?.title);
    if (!title) return false;
    const nextStatus = text(patch.status ?? existing?.status ?? 'open') || 'open';
    if (!allowedStatuses.includes(nextStatus)) return false;
    const at = nowIso();
    const next = {
      ...(existing || {}),
      id: existing?.id || requestedId || foundry.utils.randomID(16),
      type,
      tier,
      title,
      description: text(patch.description ?? existing?.description),
      memo: text(patch.memo ?? existing?.memo),
      required: Object.prototype.hasOwnProperty.call(patch, 'required') ? Boolean(patch.required) : (lower === 'primary' ? true : Boolean(existing?.required)),
      rewardCredits: parsePositiveCredits(patch.rewardCredits ?? existing?.rewardCredits ?? 0),
      rewardXp: Math.max(0, Math.floor(Number(patch.rewardXp ?? existing?.rewardXp ?? 0) || 0)),
      rewardItems: text(patch.rewardItems ?? existing?.rewardItems),
      rewardItemUuids: uniqueStringArray(patch.rewardItemUuids ?? existing?.rewardItemUuids),
      rewardAssetActorIds: uniqueStringArray(patch.rewardAssetActorIds ?? existing?.rewardAssetActorIds),
      status: nextStatus,
      submittedBy: isSubmittedObjectiveStatus(nextStatus) ? (existing?.submittedBy || requesterId || game.user?.id || null) : (nextStatus === 'open' ? null : (existing?.submittedBy || null)),
      submittedAt: isSubmittedObjectiveStatus(nextStatus) ? (existing?.submittedAt || at) : (nextStatus === 'open' ? null : (existing?.submittedAt || null)),
      reviewedBy: isReviewedObjectiveStatus(nextStatus) ? (requesterId || game.user?.id || null) : (nextStatus === 'open' ? null : (existing?.reviewedBy || null)),
      reviewedAt: isReviewedObjectiveStatus(nextStatus) ? at : (nextStatus === 'open' ? null : (existing?.reviewedAt || null)),
      reviewNote: nextStatus === 'open' ? '' : text(patch.reviewNote ?? patch.note ?? existing?.reviewNote),
      updatedAt: at,
      statusHistory: [
        ...safeArray(existing?.statusHistory),
        { id: foundry.utils.randomID(12), action: existing ? 'objective-edited' : 'objective-added', from: existing?.status || null, to: nextStatus, status: nextStatus, at, by: requesterId || game.user?.id || null, note: text(patch.note) }
      ]
    };

    if (index >= 0) objectives[index] = next;
    else objectives.push(next);

    meta.job.objectives = objectives;
    meta.job.schemaVersion = Math.max(2, Number(meta.job.schemaVersion || 0) || 0);
    meta.job.lifecycleVersion = Math.max(1, Number(meta.job.lifecycleVersion || 0) || 0);
    meta.job.status = normalizeJobStatus(meta.job.status || 'posted');
    meta.job.lifecycleShelf = jobLifecycleShelf(meta.job.status);
    meta.job.updatedAt = at;
    meta.job.statusHistory = [
      ...safeArray(meta.job.statusHistory),
      { id: foundry.utils.randomID(12), action: existing ? 'objective-edited' : 'objective-added', from: meta.job.status, to: meta.job.status, status: existing ? 'objective:edited' : 'objective:added', objectiveId: next.id, at, by: requesterId || game.user?.id || null, note: text(patch.note) }
    ];
    await HolonetStorage.saveThread(thread);
    await this._publishSystemMessage(thread, `${existing ? 'Job objective edited' : 'Job objective added'}: ${jobObjectiveLabel(next)}.`, {
      eventType: existing ? 'job-objective-edited' : 'job-objective-added',
      objectiveId: next.id,
      requesterId,
      senderRecipientId
    });
    return { threadId: thread.id, objectiveId: next.id };
  }

  static async _gmDeleteJobObjective({ thread, objectiveId = '', requesterId = null, senderRecipientId = null, note = '' } = {}) {
    if (!thread) return false;
    const meta = thread.metadata ??= {};
    meta.job ??= {};
    const id = String(objectiveId || '').trim();
    if (!id) return false;
    const objectives = normalizeJobObjectiveEntries(meta.job);
    const existing = objectives.find(entry => String(entry.id) === id);
    if (!existing) return false;
    const at = nowIso();
    meta.job.objectives = objectives.filter(entry => String(entry.id) !== id);
    meta.job.schemaVersion = Math.max(2, Number(meta.job.schemaVersion || 0) || 0);
    meta.job.lifecycleVersion = Math.max(1, Number(meta.job.lifecycleVersion || 0) || 0);
    meta.job.status = normalizeJobStatus(meta.job.status || 'posted');
    meta.job.lifecycleShelf = jobLifecycleShelf(meta.job.status);
    meta.job.updatedAt = at;
    meta.job.statusHistory = [
      ...safeArray(meta.job.statusHistory),
      { id: foundry.utils.randomID(12), action: 'objective-deleted', from: existing.status || null, to: null, status: 'objective:deleted', objectiveId: id, at, by: requesterId || game.user?.id || null, note: String(note || '').trim() }
    ];
    await HolonetStorage.saveThread(thread);
    await this._publishSystemMessage(thread, `Job objective deleted: ${jobObjectiveLabel(existing)}.`, {
      eventType: 'job-objective-deleted',
      objectiveId: id,
      requesterId,
      senderRecipientId
    });
    return { threadId: thread.id, objectiveId: id };
  }


  static async _gmUpsertJobFactionConsequence({ thread, consequencePatch = null, requesterId = null, senderRecipientId = null } = {}) {
    if (!thread) return false;
    const meta = thread.metadata ??= {};
    meta.job ??= {};
    const patch = consequencePatch && typeof consequencePatch === 'object' ? consequencePatch : {};
    const text = (value) => String(value ?? '').trim();
    const factionName = text(patch.factionName);
    if (!factionName) return false;
    const current = normalizeJobFactionConsequences(meta.job.factionConsequences || meta.job.relationshipConsequences, meta.job) || { schemaVersion: 2, entries: [] };
    const requestedKey = text(patch.key || patch.id);
    const type = text(patch.type || patch.role || 'additional') || 'additional';
    const key = (requestedKey || `${type}:${factionName}`).toLowerCase().replace(/[^a-z0-9:_-]+/g, '-');
    const index = safeArray(current.entries).findIndex(entry => String(entry.key || entry.id) === key);
    const existing = index >= 0 ? current.entries[index] : null;
    const next = {
      ...(existing || {}),
      id: key,
      key,
      type,
      role: text(patch.role || (type === 'rival' ? 'Rival' : type === 'issuer' ? 'Issuer' : 'Additional')),
      factionId: text(patch.factionId || existing?.factionId),
      factionName,
      successDelta: Number(patch.successDelta ?? existing?.successDelta ?? 0) || 0,
      failureDelta: Number(patch.failureDelta ?? existing?.failureDelta ?? 0) || 0,
      notes: text(patch.notes ?? existing?.notes),
      rival: type === 'rival' || Boolean(patch.rival)
    };
    const entries = safeArray(current.entries);
    if (index >= 0) entries[index] = next;
    else entries.push(next);
    meta.job.factionConsequences = normalizeJobFactionConsequences({ ...current, entries }, meta.job);
    const at = nowIso();
    meta.job.schemaVersion = Math.max(2, Number(meta.job.schemaVersion || 0) || 0);
    meta.job.lifecycleVersion = Math.max(2, Number(meta.job.lifecycleVersion || 0) || 0);
    meta.job.updatedAt = at;
    meta.job.statusHistory = [
      ...safeArray(meta.job.statusHistory),
      jobStatusHistoryEntry({ from: meta.job.status, to: meta.job.status, by: requesterId || game.user?.id || null, note: text(patch.note), action: existing ? 'job-consequence-edited' : 'job-consequence-added' })
    ];
    await HolonetStorage.saveThread(thread);
    await this._publishSystemMessage(thread, `${existing ? 'Job faction consequence edited' : 'Job faction consequence added'}: ${next.factionName} (${signedDelta(next.successDelta)} success / ${signedDelta(next.failureDelta)} failure).`, {
      eventType: existing ? 'job-consequence-edited' : 'job-consequence-added',
      consequenceKey: key,
      factionName: next.factionName,
      requesterId,
      senderRecipientId
    });
    return { threadId: thread.id, consequenceKey: key };
  }

  static async _gmDeleteJobFactionConsequence({ thread, consequenceKey = '', requesterId = null, senderRecipientId = null, note = '' } = {}) {
    if (!thread) return false;
    const meta = thread.metadata ??= {};
    meta.job ??= {};
    const key = String(consequenceKey || '').trim();
    if (!key || key === 'primary') return false;
    const current = normalizeJobFactionConsequences(meta.job.factionConsequences || meta.job.relationshipConsequences, meta.job);
    const entries = safeArray(current?.entries);
    const existing = entries.find(entry => String(entry.key || entry.id) === key);
    if (!existing) return false;
    meta.job.factionConsequences = normalizeJobFactionConsequences({ ...current, entries: entries.filter(entry => String(entry.key || entry.id) !== key) }, meta.job);
    const at = nowIso();
    meta.job.updatedAt = at;
    meta.job.statusHistory = [
      ...safeArray(meta.job.statusHistory),
      jobStatusHistoryEntry({ from: meta.job.status, to: meta.job.status, by: requesterId || game.user?.id || null, note: String(note || '').trim(), action: 'job-consequence-deleted' })
    ];
    await HolonetStorage.saveThread(thread);
    await this._publishSystemMessage(thread, `Job faction consequence deleted: ${existing.factionName}.`, {
      eventType: 'job-consequence-deleted',
      consequenceKey: key,
      factionName: existing.factionName,
      requesterId,
      senderRecipientId
    });
    return { threadId: thread.id, consequenceKey: key };
  }

  static async _gmTransitionJobStatus({ thread, actorId = null, nextStatus = 'posted', statusNote = '', requesterId = null, senderRecipientId = null, requestId = null, allowOverride = false } = {}) {
    if (!thread) return false;
    const meta = thread.metadata ??= {};
    meta.job ??= {};
    const toStatus = normalizeJobStatus(nextStatus || 'posted');
    const previousStatus = normalizeJobStatus(meta.job.status || 'posted');
    const cleanStatusNote = String(statusNote || '').trim();

    // FC-063: Paid means the authorized rewards were settled and recorded; a job is never marked Paid on a promise (override included).
    if (toStatus === 'paid' && previousStatus !== 'paid') {
      const unsettled = this._unsettledJobRewards(thread);
      if (unsettled.length) {
        const message = `Job cannot be marked Paid: no recorded settlement for ${unsettled.join(' and ')}.`;
        SWSELogger.warn?.(`[HolonetMessengerService] ${message}`, { threadId: thread.id, unsettled });
        ui.notifications?.warn?.(message);
        return false;
      }
    }

    if (!allowOverride && !isAllowedJobTransition(previousStatus, toStatus)) {
      const message = `Illegal job transition blocked: ${previousStatus} -> ${toStatus}.`;
      SWSELogger.warn?.(`[HolonetMessengerService] ${message}`, { threadId: thread.id, previousStatus, toStatus });
      ui.notifications?.warn?.(message);
      return false;
    }

    const at = nowIso();
    const transitionAction = allowOverride && previousStatus !== toStatus
      ? 'job-status-override'
      : jobTransitionActionName(previousStatus, toStatus);

    meta.job.schemaVersion = Math.max(2, Number(meta.job.schemaVersion || 0) || 0);
    meta.job.lifecycleVersion = Math.max(2, Number(meta.job.lifecycleVersion || 0) || 0);
    meta.job.status = toStatus;
    meta.job.lifecycleShelf = jobLifecycleShelf(toStatus);
    meta.job.updatedAt = at;
    meta.job.lastTransition = {
      from: previousStatus,
      to: toStatus,
      at,
      by: requesterId || game.user?.id || null,
      action: transitionAction,
      override: Boolean(allowOverride)
    };

    if (toStatus === 'posted') {
      if (!meta.job.postedAt) meta.job.postedAt = at;
      if (['archived', 'failed'].includes(previousStatus)) {
        meta.job.restoredAt = at;
        meta.job.archivedAt = null;
      }
    }
    if (toStatus === 'archived') {
      meta.job.archivedAt = at;
      if (previousStatus !== 'archived') meta.job.archivedFromStatus = previousStatus;
    }
    if (toStatus === 'paid') meta.job.paidAt = at;
    if (toStatus === 'failed') meta.job.failedAt = at;
    if (toStatus === 'inProgress' && !meta.job.startedAt) meta.job.startedAt = at;
    if (toStatus === 'accepted' && !meta.job.acceptedAt) meta.job.acceptedAt = at;
    if (toStatus === 'review') meta.job.reviewAt = at;
    if (toStatus === 'complete') meta.job.completedAt = at;

    meta.job.statusHistory = [
      ...safeArray(meta.job.statusHistory),
      jobStatusHistoryEntry({
        from: previousStatus,
        to: toStatus,
        by: requesterId || game.user?.id || null,
        note: cleanStatusNote,
        action: transitionAction
      })
    ];

    if (toStatus === 'posted' && previousStatus === 'draft') {
      const additions = safeArray(meta.job.intendedRecipientIds)
        .map(id => this._recipientFromStableId(id))
        .filter(Boolean)
        .filter(r => !hasRecipient(thread.participants, r.id));
      if (additions.length) thread.participants = uniqueRecipients([...(thread.participants ?? []), ...additions]);
    }

    await HolonetStorage.saveThread(thread);
    await this._publishSystemMessage(thread, jobTransitionSystemBody(previousStatus, toStatus, cleanStatusNote), {
      eventType: transitionAction,
      previousStatus,
      status: toStatus,
      note: cleanStatusNote,
      override: Boolean(allowOverride)
    });

    if (previousStatus !== toStatus && ['complete', 'failed'].includes(toStatus)) {
      await this._applyJobFactionConsequences({ thread, status: toStatus, requesterId });
    }

    if (toStatus === 'posted' && previousStatus === 'draft') {
      const brief = meta.job?.briefing?.body || meta.job?.title || 'A new job has been posted to the Holonet board.';
      await this._gmSendMessage({
        actorId: meta.job?.client?.actorId ?? actorId,
        body: brief,
        imageUrl: meta.job?.client?.imageUrl || '',
        attachments: [],
        threadId: thread.id,
        senderUserId: requesterId || game.user?.id || null,
        senderRecipientId: meta.job?.contactRecipientId || senderRecipientId,
        requestId,
        requesterId
      });
    }

    return { threadId: thread.id, previousStatus, status: toStatus };
  }

  static async issueSecretNote({ actor, threadId = null, recipientIds = [], title = '', body = '', imageUrl = '', attachments = [], expiresAfterSeconds = 0, source = 'gm-note', senderRecipientId = null, decryptionPayload = null, sourceIntelId = '' } = {}) {
    const payload = {
      actorId: actor?.id ?? null,
      threadId: String(threadId || '').trim() || null,
      recipientIds: this._normalizeRecipientIds(recipientIds),
      title: String(title || '').trim(),
      body: String(body || '').trim(),
      imageUrl: String(imageUrl || '').trim(),
      attachments: normalizeAttachmentList(attachments),
      expiresAfterSeconds: Number(expiresAfterSeconds || 0) || 0,
      source: String(source || 'gm-note').trim() || 'gm-note',
      decryptionPayload: decryptionPayload?.enabled ? HolonetDecryptionService.clonePayload(decryptionPayload) : null,
      sourceIntelId: String(sourceIntelId || '').trim(),
      senderUserId: game.user?.id ?? null,
      senderRecipientId: game.user?.isGM && senderRecipientId ? senderRecipientId : currentRecipientId()
    };
    if (!payload.body && !payload.imageUrl && !payload.attachments.length && !payload.decryptionPayload?.enabled) return false;
    if (!game.user?.isGM) {
      const requestId = HolonetSocketService.emitRequest('issue-secret-note', payload);
      return { pending: true, requestId, threadId: payload.threadId ?? null };
    }
    return this._gmIssueSecretNote(payload);
  }

  static async _gmIssueSecretNote({ actorId = null, threadId = null, recipientIds = [], title = '', body = '', imageUrl = '', attachments = [], expiresAfterSeconds = 0, source = 'gm-note', senderUserId = null, senderRecipientId = null, requestId = null, requesterId = null, decryptionPayload = null, sourceIntelId = '' } = {}) {
    if (!game.user?.isGM) return false;
    const actor = actorId ? game.actors?.get(actorId) : null;
    const senderRecipient = this._recipientForActorContext(actor, { senderUserId: senderUserId || requesterId || game.user?.id, senderRecipientId });
    let thread = threadId ? await HolonetStorage.getThread(threadId) : null;
    const requestedRecipients = this._normalizeRecipientIds(recipientIds).map(id => this._recipientFromStableId(id)).filter(Boolean);
    if (!thread) {
      if (!requestedRecipients.length) return false;
      thread = await HolonetThreadService.createThread(title || 'Secret GM Note', uniqueRecipients([senderRecipient, ...requestedRecipients]), {
        sourceFamily: SOURCE_FAMILY.MESSENGER,
        threadType: THREAD_TYPE.SIDE,
        ownerId: senderRecipient?.id ?? null,
        ownerLabel: recipientDisplayName(senderRecipient),
        pendingInvites: [],
        declinedBy: [],
        mutedBy: {},
        archivedBy: {},
        createdByUserId: senderUserId || requesterId || game.user?.id || null,
        gmObserverIds: this._gmObserverRecipients().map(r => r.id)
      });
    }
    if (!thread) return false;
    this._ensureGmObservers(thread);
    const meta = getThreadMeta(thread);
    if (requestedRecipients.length) {
      const existing = new Set(safeArray(thread.participants).map(p => p.id));
      for (const recipient of requestedRecipients) {
        if (!existing.has(recipient.id)) thread.participants.push(recipient);
      }
    }
    meta.gmObserverIds = Array.from(new Set([...safeArray(meta.gmObserverIds), ...this._gmObserverRecipients().map(r => r.id)]));
    const recipients = this._messageRecipientsForThread(thread);
    const note = normalizeSecretNotePayload({ title, body, imageUrl, attachments, expiresAfterSeconds, source, decryptionPayload, sourceIntelId });
    note.createdByUserId = senderUserId || requesterId || game.user?.id || null;
    const sender = HolonetSender.system('GM Encrypted Note');
    const message = MessengerSource.createMessage({
      sender,
      audience: HolonetAudience.threadParticipants(recipients.map(r => r.id)),
      body: `[Encrypted GM Note] ${note.title}`,
      threadId: thread.id,
      metadata: {
        categoryId: HolonetPreferences.CATEGORIES.MESSAGES,
        senderRecipientId: senderRecipient?.id ?? null,
        secretNote: note,
        imageUrl: null,
        attachments: [],
        mentions: extractMentions(body)
      }
    });
    message.intent = INTENT_TYPE.GM_MESSAGE;
    message.recipients = recipients;
    message.projections = [
      { surfaceType: SURFACE_TYPE.MESSENGER_THREAD, recordId: message.id, isPinned: false, metadata: { threadId: thread.id, secretNote: true } },
      { surfaceType: SURFACE_TYPE.HOME_FEED, recordId: message.id, isPinned: false, metadata: { threadId: thread.id, secretNote: true } }
    ];
    const result = await HolonetThreadService.publishMessageToThread({ thread, message, senderRecipient, publishOptions: { skipSocket: true }, markSenderRead: true });
    if (result?.ok) this._emitMessengerSync(this._threadSyncPayload(result.threadId, { messageId: result.messageId, requestId, requesterId, secretNote: true }));
    return result?.ok ? { threadId: result.threadId, messageId: result.messageId, requestId } : false;
  }

  static async openSecretNote({ actor, recordId } = {}) {
    const payload = { actorId: actor?.id ?? null, recordId: String(recordId || '').trim(), requesterId: game.user?.id ?? null, senderRecipientId: currentRecipientId() };
    if (!payload.recordId) return false;
    if (!game.user?.isGM) {
      const requestId = HolonetSocketService.emitRequest('open-secret-note', payload);
      return { pending: true, requestId, recordId: payload.recordId };
    }
    return this._gmOpenSecretNote(payload);
  }

  static async _gmOpenSecretNote({ recordId = '', requesterId = null, senderRecipientId = null } = {}) {
    if (!game.user?.isGM || !recordId) return false;
    const record = await HolonetStorage.getRecord(recordId);
    const note = record?.metadata?.secretNote;
    if (!record || !note || note.destroyedAt) return false;
    if (!game.users?.get(requesterId)?.isGM) {
      const requesterRecipient = String(senderRecipientId || (requesterId ? `player:${requesterId}` : '')).trim();
      if (requesterRecipient && !hasRecipient(record.recipients, requesterRecipient)) return false;
    }
    if (!note.openedAt) note.openedAt = nowIso();
    note.status = 'open';
    const seconds = Math.max(0, Math.floor(Number(note.expiresAfterSeconds || 0) || 0));
    if (note.selfDestruct && seconds > 0 && !note.expiresAt) {
      note.expiresAt = new Date(Date.now() + (seconds * 1000)).toISOString();
    }
    record.updatedAt = nowIso();
    await HolonetStorage.saveRecord(record);
    this._emitMessengerSync(this._threadSyncPayload(record.threadId, { messageId: record.id, secretNote: true, opened: true }));
    return { ok: true, recordId: record.id, threadId: record.threadId };
  }

  static async attemptSecretNoteDecryption({ actor, recordId, skillKey = 'useComputer' } = {}) {
    const payload = {
      actorId: actor?.id ?? null,
      recordId: String(recordId || '').trim(),
      skillKey: String(skillKey || 'useComputer').trim() || 'useComputer',
      requesterId: game.user?.id ?? null,
      senderRecipientId: currentRecipientId()
    };
    if (!payload.recordId) return false;
    if (!game.user?.isGM) {
      const requestId = HolonetSocketService.emitRequest('attempt-secret-note-decryption', payload);
      return { pending: true, requestId, recordId: payload.recordId };
    }
    return this._gmAttemptSecretNoteDecryption(payload);
  }

  static async _gmAttemptSecretNoteDecryption({ actorId = null, recordId = '', skillKey = 'useComputer', requesterId = null, senderRecipientId = null } = {}) {
    if (!game.user?.isGM || !recordId) return false;
    const record = await HolonetStorage.getRecord(recordId);
    const note = record?.metadata?.secretNote;
    if (!record || !note?.decryptionPayload?.enabled || note.destroyedAt) return false;
    if (!game.users?.get(requesterId)?.isGM) {
      const requesterRecipient = String(senderRecipientId || (requesterId ? `player:${requesterId}` : '')).trim();
      if (requesterRecipient && !hasRecipient(record.recipients, requesterRecipient)) return false;
    }
    const actor = actorId ? game.actors?.get(actorId) : (requesterId ? game.users?.get(requesterId)?.character : null);
    const result = HolonetDecryptionService.attempt(note.decryptionPayload, { actor, skillKey, requesterId });
    note.decryptionPayload = result.payload;
    if (result.payload?.solved) note.status = 'decrypted';
    if (!note.openedAt) note.openedAt = nowIso();
    record.updatedAt = nowIso();
    await HolonetStorage.saveRecord(record);
    this._emitMessengerSync(this._threadSyncPayload(record.threadId, { messageId: record.id, secretNote: true, decryptionAttempted: true, solved: Boolean(result.payload?.solved), failed: Boolean(result.payload?.failed) }));
    return { ok: true, recordId: record.id, threadId: record.threadId, solved: Boolean(result.payload?.solved), failed: Boolean(result.payload?.failed), total: result.total ?? null };
  }

  static async forceDecryptSecretNote({ actor, recordId } = {}) {
    if (!game.user?.isGM) return false;
    const record = await HolonetStorage.getRecord(String(recordId || '').trim());
    const note = record?.metadata?.secretNote;
    if (!record || !note?.decryptionPayload?.enabled) return false;
    const payload = HolonetDecryptionService.clonePayload(note.decryptionPayload);
    const letters = new Set();
    for (const token of payload.tokens ?? []) {
      if (token?.type !== 'word') continue;
      for (const cell of token.cells ?? []) if (cell?.cipher) letters.add(cell.cipher);
    }
    payload.knownCipherLetters = [...letters];
    payload.structuralDone = true;
    payload.solved = true;
    payload.solvedAt = nowIso();
    payload.lastAttemptByUserId = game.user?.id ?? null;
    payload.log = [{ cls: 'ok', text: 'GM override decrypted this transmission.', createdAt: nowIso() }, ...(payload.log ?? [])].slice(0, 30);
    note.decryptionPayload = payload;
    note.status = 'decrypted';
    if (!note.openedAt) note.openedAt = nowIso();
    record.updatedAt = nowIso();
    await HolonetStorage.saveRecord(record);
    this._emitMessengerSync(this._threadSyncPayload(record.threadId, { messageId: record.id, secretNote: true, forcedDecrypt: true }));
    return { ok: true, recordId: record.id, threadId: record.threadId };
  }

  static async destroySecretNote({ actor, recordId, reason = 'destroyed' } = {}) {
    const payload = { actorId: actor?.id ?? null, recordId: String(recordId || '').trim(), reason: String(reason || 'destroyed'), requesterId: game.user?.id ?? null, senderRecipientId: currentRecipientId() };
    if (!payload.recordId) return false;
    if (!game.user?.isGM) {
      const requestId = HolonetSocketService.emitRequest('destroy-secret-note', payload);
      return { pending: true, requestId, recordId: payload.recordId };
    }
    return this._gmDestroySecretNote(payload);
  }

  static async _gmDestroySecretNote({ recordId = '', requesterId = null, senderRecipientId = null, reason = 'destroyed' } = {}) {
    if (!game.user?.isGM || !recordId) return false;
    const record = await HolonetStorage.getRecord(recordId);
    if (!record?.metadata?.secretNote) return false;
    const note = record.metadata.secretNote;
    const requester = requesterId ? game.users?.get(requesterId) : null;
    const requesterIsGm = Boolean(requester?.isGM || game.user?.isGM && !requesterId);
    const requesterRecipient = String(senderRecipientId || (requesterId ? `player:${requesterId}` : '')).trim();
    const expired = note.expiresAt && Date.now() >= Date.parse(note.expiresAt);
    if (!requesterIsGm && !expired) return false;
    if (!requesterIsGm && requesterRecipient && !hasRecipient(record.recipients, requesterRecipient)) return false;
    const threadId = record.threadId ?? null;
    const threads = await HolonetStorage.getAllThreads();
    for (const thread of threads) {
      if (!safeArray(thread.messageIds).includes(recordId)) continue;
      thread.messageIds = safeArray(thread.messageIds).filter(id => id !== recordId);
      await HolonetStorage.saveThread(thread);
    }
    await HolonetStorage.deleteRecord(recordId);
    this._emitMessengerSync(this._threadSyncPayload(threadId, { messageId: recordId, secretNote: true, destroyed: true, reason }));
    return { ok: true, recordId, threadId };
  }

  static async getSecretNoteConsoleView() {
    const records = (await HolonetStorage.getAllRecords()).filter(record => record?.metadata?.secretNote);
    return records
      .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))
      .map(record => {
        const note = record.metadata.secretNote || {};
        return {
          id: record.id,
          threadId: record.threadId,
          title: note.title || 'Secret Note',
          sourceLabel: secretNoteSourceLabel(note.source),
          status: note.destroyedAt ? 'Destroyed' : (note.openedAt ? 'Opened' : 'Sealed'),
          selfDestruct: Boolean(note.selfDestruct),
          expiryLabel: formatSecretNoteExpiry(note.expiresAt),
          createdAt: note.createdAt || record.createdAt,
          openedAt: note.openedAt || '',
          recipientsLabel: safeArray(record.recipients).filter(r => !String(r.id || '').startsWith('gm:')).map(recipientDisplayName).join(', ') || 'Thread recipients'
        };
      });
  }

  static async sendMessage({ actor, body, threadId = null, recipientIds = [], imageUrl = '', attachments = [], senderRecipientId = null }) {
    if (!body?.trim() && !imageUrl?.trim() && !normalizeAttachmentList(attachments).length) return false;
    const payload = {
      actorId: actor?.id ?? null,
      body: body?.trim() || '',
      imageUrl: imageUrl?.trim() || '',
      attachments: normalizeAttachmentList(attachments),
      threadId,
      recipientIds,
      senderUserId: game.user?.id ?? null,
      senderRecipientId: game.user?.isGM && senderRecipientId ? senderRecipientId : currentRecipientId()
    };
    if (!game.user?.isGM) {
      const requestId = HolonetSocketService.emitRequest('send-message', payload);
      return { pending: true, requestId, threadId: payload.threadId ?? null };
    }
    return this._gmSendMessage(payload);
  }

  static async createThread({ actor, body = '', title = '', threadType = THREAD_TYPE.PRIVATE, recipientIds = [], imageUrl = '', attachments = [], senderRecipientId = null }) {
    const payload = {
      actorId: actor?.id ?? null,
      body: body?.trim() || '',
      title: title?.trim() || '',
      threadType,
      recipientIds,
      imageUrl: imageUrl?.trim() || '',
      attachments: normalizeAttachmentList(attachments),
      senderUserId: game.user?.id ?? null,
      senderRecipientId: game.user?.isGM && senderRecipientId ? senderRecipientId : currentRecipientId()
    };
    if (!game.user?.isGM) {
      const requestId = HolonetSocketService.emitRequest('create-thread', payload);
      return { pending: true, requestId, threadId: null };
    }
    return this._gmCreateThread(payload);
  }

  static _normalizeRecipientIds(ids = []) {
    return Array.from(new Set(safeArray(ids).map(String).filter(Boolean)));
  }

  static async _gmCreateThread({ actorId, body = '', title = '', threadType = THREAD_TYPE.PRIVATE, recipientIds = [], imageUrl = '', attachments = [], senderUserId = null, senderRecipientId = null, requestId = null, requesterId = null } = {}) {
    const actor = actorId ? game.actors?.get(actorId) : null;
    const senderRecipient = this._recipientForActorContext(actor, { senderUserId, senderRecipientId });
    const senderLabel = recipientDisplayName(senderRecipient);
    const requested = this._normalizeRecipientIds(recipientIds)
      .map(id => this._recipientFromStableId(id))
      .filter(Boolean)
      .filter(r => r.id !== senderRecipient?.id);

    let participants = [senderRecipient].filter(Boolean);
    let pendingInvites = requested;
    let finalType = threadType || THREAD_TYPE.PRIVATE;

    if (finalType === THREAD_TYPE.PARTY) {
      const partyRecipients = HolonetDeliveryRouter.getPartyMembers();
      participants = uniqueRecipients([senderRecipient, ...partyRecipients]);
      pendingInvites = [];
      title = title || 'Party Channel';
    }

    if (requested.some(r => r.id?.startsWith('persona:')) && finalType !== THREAD_TYPE.JOB) finalType = THREAD_TYPE.NPC;

    const thread = await HolonetThreadService.createThread(title || this._defaultThreadTitle(requested, finalType), participants, {
      sourceFamily: SOURCE_FAMILY.MESSENGER,
      threadType: finalType,
      ownerId: senderRecipient?.id ?? null,
      ownerLabel: senderLabel,
      pendingInvites,
      declinedBy: [],
      mutedBy: {},
      archivedBy: {},
      createdByUserId: senderUserId || game.user?.id || null,
      gmObserverIds: this._gmObserverRecipients().map(r => r.id)
    });

    let emittedThreadUpdate = false;
    let requestSyncEmitted = false;
    for (const invitee of pendingInvites) {
      await this._publishSystemMessage(thread, `${senderLabel} invited ${recipientDisplayName(invitee)} to the holochat.`, { eventType: 'member-invited' });
      emittedThreadUpdate = true;
    }

    if (pendingInvites.length) {
      await this._publishSystemMessage(thread, `${senderLabel} wants to have a holochat.`, { eventType: 'holochat-request' });
      emittedThreadUpdate = true;
    }

    if (body?.trim() || imageUrl?.trim()) {
      await this._gmSendMessage({ actorId, body, imageUrl, attachments, threadId: thread.id, senderUserId, senderRecipientId, requestId, requesterId });
      emittedThreadUpdate = true;
      requestSyncEmitted = Boolean(requestId);
    }

    if (!emittedThreadUpdate || (requestId && !requestSyncEmitted)) {
      Hooks.callAll('swseHolonetUpdated', { type: 'thread-created', threadId: thread.id });
      this._emitMessengerSync(this._threadSyncPayload(thread.id, { requestId, requesterId }));
    }
    return { threadId: thread.id, requestId };
  }

  static _defaultThreadTitle(recipients = [], threadType = THREAD_TYPE.PRIVATE) {
    if (threadType === THREAD_TYPE.PARTY) return 'Party Channel';
    if (threadType === THREAD_TYPE.SIDE) return 'Side Thread';
    const labels = recipients.map(recipientDisplayName).filter(Boolean);
    return labels.length ? labels.join(', ') : 'Private Holochat';
  }

  static async _gmSendMessage({ actorId, body, threadId = null, recipientIds = [], imageUrl = '', attachments = [], senderUserId = null, senderRecipientId = null, requestId = null, requesterId = null }) {
    if (!body?.trim() && !imageUrl?.trim() && !normalizeAttachmentList(attachments).length) return null;
    const actor = actorId ? game.actors?.get(actorId) : null;
    let senderRecipient = this._recipientForActorContext(actor, { senderUserId, senderRecipientId });
    const sender = senderRecipient?.id?.startsWith('persona:custom:')
      ? HolonetSender.fromActor(null, recipientDisplayName(senderRecipient), recipientAvatar(senderRecipient))
      : this.getSenderForActor(actor, game.user?.name);

    let thread = null;
    if (threadId) thread = await HolonetStorage.getThread(threadId);
    if (!thread) {
      const recipients = this._normalizeRecipientIds(recipientIds).map(id => this._recipientFromStableId(id)).filter(Boolean);
      const created = await this._gmCreateThread({ actorId, body: '', recipientIds: recipients.map(r => r.id), senderUserId, senderRecipientId, requestId, requesterId });
      thread = await HolonetStorage.getThread(created.threadId);
    }
    if (!thread) return null;
    this._ensureGmObservers(thread);
    const meta = getThreadMeta(thread);
    const requesterIsGm = Boolean((senderUserId && game.users?.get(senderUserId)?.isGM) || (!senderUserId && game.user?.isGM));
    if (!hasRecipient(thread.participants, senderRecipient?.id) && !requesterIsGm) return null;
    if (requesterIsGm && senderRecipient?.id?.startsWith('gm:') && !hasRecipient(thread.participants, senderRecipient.id)) {
      // GM can send as an observer without formally joining unless they press Enter Chat.
      meta.gmObserverIds = Array.from(new Set([...safeArray(meta.gmObserverIds), senderRecipient.id]));
    }

    const recipients = this._messageRecipientsForThread(thread);
    const message = MessengerSource.createMessage({
      sender,
      audience: HolonetAudience.threadParticipants(recipients.map(p => p.id)),
      body: body?.trim() || (imageUrl ? '[Holostill attached]' : (normalizeAttachmentList(attachments).length ? '[Attachment transmitted]' : '')),
      threadId: thread.id,
      metadata: {
        categoryId: HolonetPreferences.CATEGORIES.MESSAGES,
        senderRecipientId: senderRecipient?.id ?? null,
        imageUrl: imageUrl?.trim() || null,
        attachments: normalizeAttachmentList(attachments),
        mentions: extractMentions(body)
      }
    });
    message.intent = INTENT_TYPE.PLAYER_MESSAGE;
    message.recipients = recipients;
    message.metadata = {
      ...(message.metadata ?? {}),
      categoryId: HolonetPreferences.CATEGORIES.MESSAGES
    };
    message.projections = [
      { surfaceType: SURFACE_TYPE.MESSENGER_THREAD, recordId: message.id, isPinned: false, metadata: { threadId: thread.id } },
      { surfaceType: SURFACE_TYPE.HOME_FEED, recordId: message.id, isPinned: false, metadata: { threadId: thread.id } }
    ];

    const result = await HolonetThreadService.publishMessageToThread({
      thread,
      message,
      senderRecipient,
      publishOptions: { skipSocket: true },
      markSenderRead: Boolean(senderRecipient?.id)
    });

    if (!result.ok) {
      console.error('[Holonet] publishMessageToThread failed:', result.reason);
      return null;
    }
    this._emitMessengerSync(this._threadSyncPayload(result.threadId, { messageId: result.messageId, requestId, requesterId }));
    return { threadId: result.threadId, messageId: result.messageId };
  }


  static async _gmCreateIntelNote({ thread, actorId = null, title = '', body = '', tags = '', requesterId = null, senderRecipientId = null, requestId = null } = {}) {
    if (!thread) return false;
    const cleanBody = String(body || '').trim();
    const cleanTitle = String(title || '').trim() || previewText(cleanBody, 72) || 'Intel Packet';
    if (!cleanBody && !cleanTitle) return false;
    const actor = actorId ? game.actors?.get(actorId) : null;
    const senderRecipient = this._recipientForActorContext(actor, { senderUserId: requesterId || game.user?.id, senderRecipientId });
    const requesterIsGm = Boolean((requesterId && game.users?.get(requesterId)?.isGM) || (!requesterId && game.user?.isGM));
    if (!requesterIsGm && !hasRecipient(thread.participants, senderRecipient?.id)) return false;
    this._ensureGmObservers(thread);
    const meta = getThreadMeta(thread);
    if (senderRecipient?.id?.startsWith('gm:') && requesterIsGm && !hasRecipient(thread.participants, senderRecipient.id)) {
      meta.gmObserverIds = Array.from(new Set([...safeArray(meta.gmObserverIds), senderRecipient.id]));
    }
    const recipients = this._messageRecipientsForThread(thread);
    const sender = senderRecipient?.id?.startsWith('persona:custom:')
      ? HolonetSender.fromActor(null, recipientDisplayName(senderRecipient), recipientAvatar(senderRecipient))
      : this.getSenderForActor(actor, game.user?.name);
    const createdAt = nowIso();
    const tagRows = intelTagList(tags);
    const note = {
      id: foundry.utils.randomID(16),
      title: cleanTitle,
      body: cleanBody,
      tags: tagRows,
      partyIntel: meta.threadType === THREAD_TYPE.PARTY,
      createdAt,
      createdBy: senderRecipient?.id || requesterId || game.user?.id || null,
      sourceThreadId: thread.id,
      sourceLabel: recipientDisplayName(senderRecipient)
    };
    const message = MessengerSource.createMessage({
      sender,
      audience: HolonetAudience.threadParticipants(recipients.map(r => r.id)),
      body: cleanBody || cleanTitle,
      threadId: thread.id,
      metadata: {
        categoryId: HolonetPreferences.CATEGORIES.MESSAGES,
        senderRecipientId: senderRecipient?.id ?? null,
        intelNote: note,
        intelTags: tagRows,
        mentions: extractMentions(cleanBody)
      }
    });
    message.intent = INTENT_TYPE.PLAYER_MESSAGE;
    message.recipients = recipients;
    message.projections = [
      { surfaceType: SURFACE_TYPE.MESSENGER_THREAD, recordId: message.id, isPinned: true, metadata: { threadId: thread.id, intelNote: true } },
      { surfaceType: SURFACE_TYPE.HOME_FEED, recordId: message.id, isPinned: false, metadata: { threadId: thread.id, intelNote: true } }
    ];
    const result = await HolonetThreadService.publishMessageToThread({
      thread,
      message,
      senderRecipient,
      publishOptions: { skipSocket: true },
      markSenderRead: Boolean(senderRecipient?.id)
    });
    if (result?.ok) this._emitMessengerSync(this._threadSyncPayload(result.threadId, { messageId: result.messageId, requestId, requesterId, intelNote: true }));
    return result?.ok ? { threadId: result.threadId, messageId: result.messageId, requestId } : false;
  }

  static async _publishSystemMessage(thread, body, metadata = {}) {
    this._ensureGmObservers(thread);
    const recipients = this._messageRecipientsForThread(thread);
    const message = MessengerSource.createMessage({
      sender: HolonetSender.system('Holonet'),
      audience: HolonetAudience.threadParticipants(recipients.map(r => r.id)),
      body,
      threadId: thread.id,
      metadata: {
        categoryId: HolonetPreferences.CATEGORIES.MESSAGES,
        systemEvent: true,
        ...metadata
      }
    });
    message.intent = INTENT_TYPE.SYSTEM_NEW_MESSAGE;
    message.recipients = recipients;
    message.projections = [
      { surfaceType: SURFACE_TYPE.MESSENGER_THREAD, recordId: message.id, isPinned: false, metadata: { threadId: thread.id } },
      { surfaceType: SURFACE_TYPE.HOME_FEED, recordId: message.id, isPinned: false, metadata: { threadId: thread.id } }
    ];
    const result = await HolonetThreadService.publishMessageToThread({ thread, message, senderRecipient: null, publishOptions: { skipSocket: true }, markSenderRead: false });
    if (result?.ok) {
      if (shouldCreateMessengerActionNotice(metadata?.eventType)) {
        await MessengerNotificationBridge.publishActionNotice({
          thread,
          sourceRecord: message,
          title: 'Messenger Update',
          body,
          eventType: metadata.eventType,
          recipients: this._messageRecipientsForThread(thread)
        });
      }
      this._emitMessengerSync(this._threadSyncPayload(result.threadId ?? thread.id, { messageId: result.messageId }));
    } else {
      console.warn('[Holonet] Failed to publish Messenger system message:', result?.reason ?? 'unknown');
    }
    return result;
  }

  static async _publishReceiptMessage(thread, receipt = {}) {
    const title = receipt.title || 'Holonet Receipt';
    const lines = safeArray(receipt.lines).filter(Boolean);
    const amount = receipt.amount ?? null;
    const body = [title, ...lines].filter(Boolean).join(' // ');
    return this._publishSystemMessage(thread, body, {
      eventType: receipt.eventType || 'receipt',
      receipt: {
        id: foundry.utils.randomID(),
        title,
        amount,
        amountLabel: amount == null ? '' : formatCredits(amount),
        lines,
        status: receipt.status || 'complete',
        createdAt: nowIso()
      }
    });
  }

  static _jobStatusLabel(status = 'posted') {
    const map = {
      posted: 'Posted',
      accepted: 'Accepted',
      inProgress: 'In Progress',
      review: 'Review',
      complete: 'Ready to Pay',
      paid: 'Paid',
      archived: 'Archived',
      draft: 'Draft',
      failed: 'Failed'
    };
    return map[status] || String(status || 'Posted');
  }

  static async offerItemTransfer({ actor, threadId, recipientId, itemUuids = [], items = [], recipientIds = [], distributionMode = 'single', memo = '', tradeIntent = 'gift', requestedCredits = 0, requestedItemsNote = '' }) {
    const payload = {
      actorId: actor?.id ?? null,
      threadId,
      recipientId,
      recipientIds: safeArray(recipientIds).map(String).filter(Boolean),
      itemUuids: safeArray(itemUuids).map(String).filter(Boolean),
      items: safeArray(items),
      distributionMode,
      memo: String(memo || '').trim(),
      tradeIntent: String(tradeIntent || 'gift').trim(),
      requestedCredits: Number(requestedCredits || 0) || 0,
      requestedItemsNote: String(requestedItemsNote || '').trim(),
      requesterId: game.user?.id ?? null,
      senderRecipientId: currentRecipientId()
    };
    if (!game.user?.isGM) {
      const requestId = HolonetSocketService.emitRequest('offer-item-transfer', payload);
      return { pending: true, requestId, threadId };
    }
    return this._gmOfferItemTransfer(payload);
  }

  static async offerAssetTransfer({ actor, threadId, recipientId, recipientIds = [], assetIds = [], memo = '', requestedCredits = 0 }) {
    const payload = {
      actorId: actor?.id ?? null,
      threadId,
      recipientId,
      recipientIds: safeArray(recipientIds).map(String).filter(Boolean),
      assetIds: safeArray(assetIds).map(String).filter(Boolean),
      memo: String(memo || '').trim(),
      requestedCredits: Number(requestedCredits || 0) || 0,
      requesterId: game.user?.id ?? null,
      senderRecipientId: currentRecipientId()
    };
    if (!game.user?.isGM) {
      const requestId = HolonetSocketService.emitRequest('offer-asset-transfer', payload);
      return { pending: true, requestId, threadId };
    }
    return this._gmOfferAssetTransfer(payload);
  }

  static async offerCreditTransfer({ actor, threadId, recipientId, amount, memo = '' }) {
    return this.composeCreditOperation({ actor, threadId, mode: 'send', recipientIds: [recipientId], amount, splitMode: 'send-each', memo });
  }

  static async composeCreditOperation({ actor, threadId, mode = 'send', recipientIds = [], amount = 0, splitMode = 'split-total', memo = '' } = {}) {
    const payload = {
      actorId: actor?.id ?? null,
      threadId,
      mode,
      recipientIds: safeArray(recipientIds).map(String).filter(Boolean),
      amount,
      splitMode,
      memo: String(memo || '').trim(),
      requesterId: game.user?.id ?? null,
      senderRecipientId: currentRecipientId()
    };
    if (!game.user?.isGM) {
      const requestId = HolonetSocketService.emitRequest('compose-credit-operation', payload);
      return { pending: true, requestId, threadId };
    }
    return this._gmComposeCreditOperation(payload);
  }

  static async _gmComposeCreditOperation({ actorId, threadId, mode = 'send', recipientIds = [], amount = 0, splitMode = 'split-total', memo = '', requesterId = null, senderRecipientId = null, requestId = null } = {}) {
    if (!creditTransfersEnabled()) return false;
    const ids = this._normalizeRecipientIds(recipientIds).filter(Boolean);
    if (!ids.length) return false;
    const value = parsePositiveCredits(amount);
    if (!value) return false;
    if (String(mode) === 'request') {
      return this._gmRequestCreditTransfer({ actorId, threadId, recipientIds: ids, amount: value, splitMode, memo, requesterId, senderRecipientId, requestId });
    }
    const shares = splitAmount(value, ids.length, splitMode);
    const actor = actorId ? game.actors?.get(actorId) : null;
    const requester = requesterId ? game.users?.get(requesterId) : game.user;
    const senderActor = requester?.isGM ? null : (requester?.character ?? actor);
    const total = shares.reduce((sum, share) => sum + share, 0);
    if (senderActor && creditsOf(senderActor) < total) {
      const thread = await HolonetStorage.getThread(threadId);
      if (thread) await this._publishSystemMessage(thread, `${senderActor.name} tried to send ${formatCredits(total)}, but has insufficient credits.`, { eventType: 'credit-transfer-failed' });
      return false;
    }
    const results = [];
    for (let i = 0; i < ids.length; i += 1) {
      const share = shares[i] || 0;
      if (share <= 0) continue;
      results.push(await this._gmOfferCreditTransfer({ actorId, threadId, recipientId: ids[i], amount: share, memo, requesterId, senderRecipientId, requestId }));
    }
    return { threadId, requestId, results };
  }

  static async _gmOfferCreditTransfer({ actorId, threadId, recipientId, amount, memo = '', requesterId = null, senderRecipientId = null, requestId = null } = {}) {
    if (!creditTransfersEnabled()) return false;
    const value = parsePositiveCredits(amount);
    if (!value) return false;
    const thread = await HolonetStorage.getThread(threadId);
    if (!thread) return false;
    this._ensureGmObservers(thread);
    const actor = actorId ? game.actors?.get(actorId) : null;
    const senderRecipient = this._recipientForActorContext(actor, { senderUserId: requesterId ?? game.user?.id, senderRecipientId });
    const requester = requesterId ? game.users?.get(requesterId) : game.user;
    const requesterIsGm = HolonetMessengerService._isRequesterGm(requesterId);
    if (!requesterIsGm && !hasRecipient(thread.participants, senderRecipient?.id)) return false;

    if (recipientId === PARTY_FUND_RECIPIENT_ID) {
      return this._gmContributeToPartyFund({ actorId, thread, amount: value, requesterId, senderRecipientId });
    }

    const recipient = this._recipientFromStableId(recipientId);
    const targetActor = recipient?.actorId ? game.actors?.get(recipient.actorId) : null;
    if (!recipient || !targetActor) return false;
    if (!requesterIsGm && !hasRecipient(thread.participants, recipient.id)) return false;

    const senderActor = requesterIsGm ? null : (requester?.character ?? actor);
    if (!requesterIsGm) {
      if (!senderActor) return false;
      if (creditsOf(senderActor) < value) {
        await this._publishSystemMessage(thread, `${senderActor.name} tried to offer ${formatCredits(value)}, but has insufficient credits.`, { eventType: 'credit-transfer-failed' });
        return false;
      }
    }

    const transfer = {
      id: foundry.utils.randomID(),
      kind: requesterIsGm ? 'gmGrant' : 'playerTransfer',
      status: requesterIsGm ? 'pendingRecipient' : 'pendingRecipient',
      amount: value,
      fromActorId: requesterIsGm ? null : senderActor.id,
      fromLabel: requesterIsGm ? 'GM Ledger' : senderActor.name,
      fromRecipientId: senderRecipient?.id ?? null,
      toActorId: targetActor.id,
      toLabel: targetActor.name,
      toRecipientId: recipient.id,
      approvalRequired: !requesterIsGm && creditTransferApprovalRequired(),
      memo: String(memo || '').trim(),
      memoPreview: compactMemo(memo),
      sourceLabel: 'Coruscant Credit Union',
      createdAt: nowIso(),
      createdByUserId: requesterId ?? game.user?.id ?? null
    };

    const transferBody = `${transfer.fromLabel} sent ${formatCredits(value)} to ${targetActor.name}${transfer.memo ? ` — ${transfer.memo}` : ''}.`;
    const message = MessengerSource.createMessage({
      sender: HolonetSender.system('Coruscant Credit Union'),
      audience: HolonetAudience.threadParticipants(this._messageRecipientsForThread(thread).map(r => r.id)),
      body: transferBody,
      threadId: thread.id,
      metadata: {
        categoryId: HolonetPreferences.CATEGORIES.MESSAGES,
        systemEvent: true,
        eventType: 'credit-transfer-offered',
        creditTransfer: transfer
      }
    });
    message.intent = INTENT_TYPE.SYSTEM_NEW_MESSAGE;
    message.recipients = this._messageRecipientsForThread(thread);
    message.projections = [
      { surfaceType: SURFACE_TYPE.MESSENGER_THREAD, recordId: message.id, isPinned: false, metadata: { threadId: thread.id } },
      { surfaceType: SURFACE_TYPE.HOME_FEED, recordId: message.id, isPinned: false, metadata: { threadId: thread.id } }
    ];
    await HolonetThreadService.publishMessageToThread({ thread, message, senderRecipient: null, publishOptions: { skipSocket: true }, markSenderRead: false });
    await MessengerNotificationBridge.publishActionNotice({ thread, sourceRecord: message, title: 'Credit Transfer Offered', body: transferBody, eventType: 'credit-transfer-offered', recipients: [recipient] });
    this._emitMessengerSync(this._threadSyncPayload(thread.id, { messageId: message.id, requestId, requesterId }));
    return { threadId: thread.id, messageId: message.id };
  }


  static async _gmRequestCreditTransfer({ actorId, threadId, recipientIds = [], amount = 0, splitMode = 'split-total', memo = '', requesterId = null, senderRecipientId = null, requestId = null } = {}) {
    if (!creditTransfersEnabled()) return false;
    const value = parsePositiveCredits(amount);
    if (!value) return false;
    const thread = await HolonetStorage.getThread(threadId);
    if (!thread) return false;
    this._ensureGmObservers(thread);
    const actor = actorId ? game.actors?.get(actorId) : null;
    const requester = requesterId ? game.users?.get(requesterId) : game.user;
    const requesterActor = requester?.character ?? actor;
    if (!requesterActor) return false;
    const requesterRecipient = this._recipientForActorContext(requesterActor, { senderUserId: requesterId ?? game.user?.id, senderRecipientId });
    if (!hasRecipient(thread.participants, requesterRecipient?.id) && !requester?.isGM) return false;
    const ids = this._normalizeRecipientIds(recipientIds).filter(Boolean);
    const shares = splitAmount(value, ids.length, splitMode === 'request-each' ? 'request-each' : 'split-total');
    const entries = [];
    for (let i = 0; i < ids.length; i += 1) {
      const recipient = this._recipientFromStableId(ids[i]);
      const targetActor = recipient?.actorId ? game.actors?.get(recipient.actorId) : null;
      if (!recipient || !targetActor) continue;
      if (!hasRecipient(thread.participants, recipient.id)) continue;
      const share = shares[i] || 0;
      if (share <= 0) continue;
      entries.push({
        id: foundry.utils.randomID(),
        recipientId: recipient.id,
        actorId: targetActor.id,
        label: targetActor.name,
        amount: share,
        status: 'pendingRecipient'
      });
    }
    if (!entries.length) return false;
    const total = entries.reduce((sum, entry) => sum + entry.amount, 0);
    const transfer = {
      id: foundry.utils.randomID(),
      kind: 'creditRequest',
      status: 'pendingRecipient',
      amount: total,
      totalAmount: total,
      memo: String(memo || '').trim(),
      memoPreview: compactMemo(memo),
      requesterActorId: requesterActor.id,
      requesterLabel: requesterActor.name,
      requesterRecipientId: requesterRecipient?.id ?? null,
      entries,
      sourceLabel: 'Coruscant Credit Union',
      createdAt: nowIso(),
      createdByUserId: requesterId ?? game.user?.id ?? null
    };
    const body = `${requesterActor.name} requests ${formatCredits(total)}${transfer.memo ? ` — ${transfer.memo}` : ''}.`;
    const message = MessengerSource.createMessage({
      sender: HolonetSender.system('Coruscant Credit Union'),
      audience: HolonetAudience.threadParticipants(this._messageRecipientsForThread(thread).map(r => r.id)),
      body,
      threadId: thread.id,
      metadata: {
        categoryId: HolonetPreferences.CATEGORIES.MESSAGES,
        systemEvent: true,
        eventType: 'credit-request-created',
        creditTransfer: transfer
      }
    });
    message.intent = INTENT_TYPE.SYSTEM_NEW_MESSAGE;
    message.recipients = this._messageRecipientsForThread(thread);
    message.projections = [
      { surfaceType: SURFACE_TYPE.MESSENGER_THREAD, recordId: message.id, isPinned: false, metadata: { threadId: thread.id } },
      { surfaceType: SURFACE_TYPE.HOME_FEED, recordId: message.id, isPinned: false, metadata: { threadId: thread.id } }
    ];
    await HolonetThreadService.publishMessageToThread({ thread, message, senderRecipient: null, publishOptions: { skipSocket: true }, markSenderRead: false });
    await MessengerNotificationBridge.publishActionNotice({ thread, sourceRecord: message, title: 'Credit Request', body, eventType: 'credit-request-created', recipients: entries.map(entry => this._recipientFromStableId(entry.recipientId)).filter(Boolean) });
    this._emitMessengerSync(this._threadSyncPayload(thread.id, { messageId: message.id, requestId, requesterId }));
    return { threadId: thread.id, messageId: message.id };
  }

  static async _gmResolveCreditRequest({ thread, recordId, action, actorId = null, requesterId = null, senderRecipientId = null } = {}) {
    if (!recordId) return false;
    const message = await HolonetStorage.getRecord(recordId);
    const transfer = message?.metadata?.creditTransfer;
    if (!message || transfer?.kind !== 'creditRequest') return false;
    const requester = requesterId ? game.users?.get(requesterId) : game.user;
    const requesterIsGm = HolonetMessengerService._isRequesterGm(requesterId);
    const currentId = senderRecipientId || currentRecipientId();
    const actor = actorId ? game.actors?.get(actorId) : requester?.character;
    const entry = safeArray(transfer.entries).find(e => e.recipientId === currentId || (actor?.id && e.actorId === actor.id));
    if (!entry && !requesterIsGm) return false;
    if (action === 'decline-credit-request') {
      // TI4-C0/G16: only a still-pending entry can be declined. An 'indeterminate' (unresolved credit movement), 'failed', 'complete' or already
      // resolved entry is final here — declining it would rewrite the status and defeat the unresolved-evidence protection.
      if (!entry || entry.status !== 'pendingRecipient') return false;
      entry.status = 'declined';
      entry.resolvedAt = nowIso();
      entry.resolvedBy = currentId;
      await HolonetStorage.saveRecord(message);
      await this._publishSystemMessage(thread, `${entry.label} declined ${formatCredits(entry.amount)} requested by ${transfer.requesterLabel}.`, { eventType: 'credit-request-declined', transferId: transfer.id });
      return true;
    }
    if (action === 'cancel-credit-request') {
      if (!requesterIsGm && currentId !== transfer.requesterRecipientId) return false;
      // TI4-C0/G16: fail closed — a request with an unresolved (indeterminate) entry cannot be cancelled; cancelling would present it as resolved.
      if (safeArray(transfer.entries).some(item => item?.status === 'indeterminate')) return false;
      transfer.status = 'cancelled';
      for (const item of safeArray(transfer.entries)) {
        if (item.status === 'pendingRecipient') item.status = 'cancelled';
      }
      transfer.resolvedAt = nowIso();
      transfer.resolvedBy = currentId;
      await HolonetStorage.saveRecord(message);
      await this._publishSystemMessage(thread, `${transfer.requesterLabel} cancelled a credit request.`, { eventType: 'credit-request-cancelled', transferId: transfer.id });
      return true;
    }
    if (action !== 'pay-credit-request') return false;
    if (!entry || entry.status !== 'pendingRecipient') return false;
    const payerActor = entry.actorId ? game.actors?.get(entry.actorId) : actor;
    const requesterActor = transfer.requesterActorId ? game.actors?.get(transfer.requesterActorId) : null;
    if (!payerActor || !requesterActor) return false;
    const value = parsePositiveCredits(entry.amount);
    if (!value) return false;
    const moved = await TransactionEngine.executeCreditTransfer({
      fromActor: payerActor,
      toActor: requesterActor,
      amount: value,
      reason: transfer.memo ? `Holonet credit request: ${transfer.memo}` : 'Holonet credit request',
      transactionContext: 'holonet-credit-request',
      audit: { source: 'holonet-credit-request', threadId: thread.id, requesterId, transferId: transfer.id, entryId: entry.id }
    }, { source: 'HolonetMessengerService.creditRequest', validate: true, rederive: true });
    if (!moved.success) {
      // TI4-C0/G16: an unresolved movement (indeterminate / rollbackFailed) is NOT a failed payment — the payer may still be debited. Keep the
      // engine's evidence on the entry, use a distinct non-payable status, and never show it as 'failed'.
      const evidence = creditMovementEvidence(moved);
      entry.transferEvidence = evidence;
      entry.failureReason = moved.error || 'Credit request payment failed';
      if (evidence.outcome === 'INDETERMINATE') {
        entry.status = 'indeterminate';
        await HolonetStorage.saveRecord(message);
        await this._publishSystemMessage(thread, `Credit request payment could not be reconciled and needs GM review (the payer may still have been charged): ${entry.failureReason}`, { eventType: 'credit-request-indeterminate', transferId: transfer.id });
        return false;
      }
      entry.status = 'failed';
      await HolonetStorage.saveRecord(message);
      await this._publishSystemMessage(thread, `Credit request payment failed: ${entry.failureReason}`, { eventType: 'credit-request-failed', transferId: transfer.id });
      return false;
    }
    entry.status = 'complete';
    entry.resolvedAt = nowIso();
    entry.resolvedBy = currentId;
    if (safeArray(transfer.entries).every(e => ['complete', 'declined', 'cancelled'].includes(e.status))) {
      transfer.status = 'complete';
      transfer.resolvedAt = nowIso();
    }
    await HolonetStorage.saveRecord(message);
    await this._publishSystemMessage(thread, `${payerActor.name} paid ${formatCredits(value)} to ${requesterActor.name}.`, { eventType: 'credit-request-paid', transferId: transfer.id, amount: value });
    await this._publishReceiptMessage(thread, { title: 'Coruscant Credit Union Receipt', eventType: 'credit-request-receipt', amount: value, lines: [`From: ${payerActor.name}`, `To: ${requesterActor.name}`, transfer.memo ? `Memo: ${transfer.memo}` : null].filter(Boolean) });
    return true;
  }

  static async _resolveItemSummaries(itemUuids = []) {
    const attachments = [];
    for (const uuid of safeArray(itemUuids).map(String).filter(Boolean)) {
      try {
        const doc = await fromUuid(uuid);
        if (!doc) continue;
        attachments.push({
          uuid,
          name: doc.name || 'Item',
          type: doc.type || doc.documentName || 'Item',
          documentName: doc.documentName || 'Item',
          img: doc.img || ''
        });
      } catch (err) {
        console.warn('[Holonet] Unable to resolve item attachment', uuid, err);
      }
    }
    return normalizeAttachmentList(attachments);
  }

  static _ownedItemPayload(actor, itemId, quantity = 1) {
    const item = actor?.items?.get?.(itemId) ?? actor?.items?.find?.(i => i.id === itemId || i._id === itemId);
    if (!item) return null;
    const maxQuantity = getItemQuantity(item);
    const requested = Math.max(1, Math.min(maxQuantity, normalizeQuantity(quantity, 1)));
    const data = item.toObject ? item.toObject() : foundry.utils.deepClone(item);
    return {
      itemId: item.id,
      name: item.name || 'Item',
      type: item.type || 'item',
      img: item.img || '',
      quantity: requested,
      maxQuantity,
      data
    };
  }

  static _buildItemDistributions(items = [], recipients = [], distributionMode = 'single') {
    const targets = safeArray(recipients).filter(r => r?.id && r?.actorId);
    const selected = safeArray(items).filter(item => item?.itemId && Number(item?.quantity) > 0);
    if (!targets.length || !selected.length) return [];
    if (distributionMode !== 'split') {
      if (targets.length !== 1) throw new Error('Choose exactly one recipient, or enable split delivery.');
      return [{ recipient: targets[0], items: selected }];
    }
    const distributions = targets.map(recipient => ({ recipient, items: [] }));
    for (const item of selected) {
      const total = Math.max(1, normalizeQuantity(item.quantity, 1));
      if (total < targets.length) throw new Error(`${item.name} has quantity ${total}; choose one recipient or select a larger quantity before splitting.`);
      const base = Math.floor(total / targets.length);
      let remainder = total % targets.length;
      distributions.forEach(dist => {
        const qty = base + (remainder-- > 0 ? 1 : 0);
        if (qty > 0) dist.items.push({ ...item, quantity: qty });
      });
    }
    return distributions;
  }

  static async _gmOfferItemTransfer({ actorId, threadId, recipientId, recipientIds = [], itemUuids = [], items = [], distributionMode = 'single', memo = '', tradeIntent = 'gift', requestedCredits = 0, requestedItemsNote = '', requesterId = null, senderRecipientId = null, requestId = null } = {}) {
    if (!itemTradesEnabled()) return false;
    const thread = await HolonetStorage.getThread(threadId);
    if (!thread) return false;
    const actor = actorId ? game.actors?.get(actorId) : null;
    const senderRecipient = this._recipientForActorContext(actor, { senderUserId: requesterId ?? game.user?.id, senderRecipientId });
    const requester = requesterId ? game.users?.get(requesterId) : game.user;
    const requesterIsGm = HolonetMessengerService._isRequesterGm(requesterId);
    if (!requesterIsGm && !hasRecipient(thread.participants, senderRecipient?.id)) return false;
    const recipientIdList = safeArray(recipientIds).length ? safeArray(recipientIds) : [recipientId];
    const recipients = this._normalizeRecipientIds(recipientIdList)
      .map(id => this._recipientFromStableId(id))
      .filter(Boolean)
      .filter(r => r.actorId && hasRecipient(thread.participants, r.id));
    if (!recipients.length) return false;

    const ownedItems = safeArray(items)
      .map(entry => this._ownedItemPayload(actor, entry.itemId ?? entry.id, entry.quantity))
      .filter(Boolean);

    if (!ownedItems.length && safeArray(itemUuids).length) {
      // GM locker / compendium grants remain supported for job payouts and GM-only drops.
      if (!requesterIsGm) return false;
      const attachments = await this._resolveItemSummaries(itemUuids);
      if (!attachments.length) return false;
      const target = recipients[0];
      const targetActor = game.actors?.get(target.actorId);
      if (!targetActor) return false;
      const transfer = {
        id: foundry.utils.randomID(),
        kind: 'gmGrant',
        status: 'pendingRecipient',
        itemUuids: attachments.map(a => a.uuid),
        attachments,
        memo: String(memo || '').trim(),
        fromActorId: null,
        fromLabel: 'GM Locker',
        fromRecipientId: senderRecipient?.id ?? null,
        toActorId: targetActor.id,
        toLabel: targetActor.name,
        toRecipientId: target.id,
        createdAt: nowIso(),
        createdByUserId: requesterId ?? game.user?.id ?? null
      };
      return this._publishItemTransferOffer({ thread, transfer, attachments, requestId, requesterId });
    }

    const distributions = this._buildItemDistributions(ownedItems, recipients, distributionMode);
    const results = [];
    for (const dist of distributions) {
      const targetActor = game.actors?.get(dist.recipient.actorId);
      if (!targetActor) continue;
      const attachments = dist.items.map(item => ({ uuid: `${actor?.uuid}.Item.${item.itemId}`, name: item.name, type: item.type, img: item.img, documentName: 'Item', quantity: item.quantity }));
      const transfer = {
        id: foundry.utils.randomID(),
        kind: 'ownedItemTransfer',
        status: itemTradeApprovalRequired() && !requesterIsGm ? 'pendingGm' : 'pendingRecipient',
        approvalRequired: itemTradeApprovalRequired() && !requesterIsGm,
        items: dist.items,
        attachments,
        memo: String(memo || '').trim(),
        fromActorId: actor?.id ?? null,
        fromLabel: actor?.name ?? 'Sender',
        fromRecipientId: senderRecipient?.id ?? null,
        toActorId: targetActor.id,
        toLabel: targetActor.name,
        toRecipientId: dist.recipient.id,
        createdAt: nowIso(),
        createdByUserId: requesterId ?? game.user?.id ?? null,
        trade: {
          intent: String(tradeIntent || 'gift').trim() || 'gift',
          requestedCredits: parsePositiveCredits(requestedCredits),
          requestedItemsNote: String(requestedItemsNote || '').trim()
        }
      };
      results.push(await this._publishItemTransferOffer({ thread, transfer, attachments, requestId, requesterId }));
    }
    return { threadId: thread.id, requestId, results };
  }

  static async _publishItemTransferOffer({ thread, transfer, attachments = [], requestId = null, requesterId = null } = {}) {
    const itemText = safeArray(transfer.items).length
      ? safeArray(transfer.items).map(item => `${item.name} x${item.quantity}`).join(', ')
      : `${safeArray(attachments).length} item(s)`;
    const message = MessengerSource.createMessage({
      sender: HolonetSender.system('Holonet Cargo'),
      audience: HolonetAudience.threadParticipants(this._messageRecipientsForThread(thread).map(r => r.id)),
      body: `${transfer.fromLabel} offers ${itemText} to ${transfer.toLabel}${transfer.memo ? ` — ${transfer.memo}` : ''}.`,
      threadId: thread.id,
      metadata: {
        categoryId: HolonetPreferences.CATEGORIES.MESSAGES,
        systemEvent: true,
        eventType: 'item-transfer-offered',
        attachments,
        itemTransfer: transfer
      }
    });
    message.intent = INTENT_TYPE.SYSTEM_NEW_MESSAGE;
    message.recipients = this._messageRecipientsForThread(thread);
    message.projections = [
      { surfaceType: SURFACE_TYPE.MESSENGER_THREAD, recordId: message.id, isPinned: false, metadata: { threadId: thread.id } },
      { surfaceType: SURFACE_TYPE.HOME_FEED, recordId: message.id, isPinned: false, metadata: { threadId: thread.id } }
    ];
    await HolonetThreadService.publishMessageToThread({ thread, message, senderRecipient: null, publishOptions: { skipSocket: true }, markSenderRead: false });
    await MessengerNotificationBridge.publishActionNotice({ thread, sourceRecord: message, title: 'Item Transfer Offered', body: message.body, eventType: 'item-transfer-offered', recipients: [this._recipientFromStableId(transfer.toRecipientId)].filter(Boolean) });
    this._emitMessengerSync(this._threadSyncPayload(thread.id, { messageId: message.id, requestId, requesterId }));
    return { threadId: thread.id, messageId: message.id };
  }


  static async threadAction({ actor, threadId, action, recipientIds = [], amount = null, recipientId = null, recordId = null, partyFundCutPercent = null, status = null, statusNote = '', allowStatusOverride = false, objectiveId = null, objectiveStatus = null, objectiveNote = '', bulkObjectiveStatus = '', intelTitle = '', intelBody = '', intelTags = '', jobPatch = null, objectivePatch = null, itemUuids = [], items = [], memo = '', splitMode = '', distributionMode = '', payoutMode = '', tradeIntent = '', requestedCredits = 0, requestedItemsNote = '', assetIds = [], counterCredits = 0, counterItemIds = [], counterAssetIds = [], counterMemo = '', assetActorId = '', primaryActorId = '' }) {
    const payload = { actorId: actor?.id ?? null, threadId, action, recipientIds, amount, recipientId, recordId, partyFundCutPercent, status, statusNote: String(statusNote || '').trim(), objectiveId: objectiveId ? String(objectiveId) : null, objectiveStatus: objectiveStatus ? String(objectiveStatus) : null, bulkObjectiveStatus: String(bulkObjectiveStatus || '').trim(), objectiveNote: String(objectiveNote || '').trim(), intelTitle: String(intelTitle || '').trim(), intelBody: String(intelBody || '').trim(), intelTags: String(intelTags || '').trim(), itemUuids: safeArray(itemUuids).map(String).filter(Boolean), items: safeArray(items), memo: String(memo || '').trim(), splitMode, distributionMode, payoutMode: String(payoutMode || distributionMode || '').trim(), tradeIntent: String(tradeIntent || '').trim(), requestedCredits: Number(requestedCredits || 0) || 0, requestedItemsNote: String(requestedItemsNote || '').trim(), assetIds: safeArray(assetIds).map(String).filter(Boolean), counterCredits: Number(counterCredits || 0) || 0, counterItemIds: safeArray(counterItemIds).map(String).filter(Boolean), counterAssetIds: safeArray(counterAssetIds).map(String).filter(Boolean), counterMemo: String(counterMemo || '').trim(), assetActorId: String(assetActorId || '').trim(), primaryActorId: String(primaryActorId || '').trim(), jobPatch: jobPatch && typeof jobPatch === 'object' ? jobPatch : null, objectivePatch: objectivePatch && typeof objectivePatch === 'object' ? objectivePatch : null, allowStatusOverride: allowStatusOverride === true, requesterId: game.user?.id ?? null, senderRecipientId: currentRecipientId() };
    if (!game.user?.isGM) {
      const requestId = HolonetSocketService.emitRequest('thread-action', payload);
      return { pending: true, requestId, threadId };
    }
    // FC-063: a job payout is settled once per reward entitlement (see _claimJobRewardEntitlement), not once per click, so no per-click identity is minted here.
    return this._gmThreadAction(payload);
  }

  static async _gmThreadAction({ actorId, threadId, action, recipientIds = [], amount = null, recipientId = null, recordId = null, partyFundCutPercent = null, status = null, statusNote = '', objectiveId = null, objectiveStatus = null, objectiveNote = '', bulkObjectiveStatus = '', intelTitle = '', intelBody = '', intelTags = '', jobPatch = null, objectivePatch = null, itemUuids = [], items = [], memo = '', splitMode = '', distributionMode = '', payoutMode = '', tradeIntent = '', requestedCredits = 0, requestedItemsNote = '', assetIds = [], counterCredits = 0, counterItemIds = [], counterAssetIds = [], counterMemo = '', assetActorId = '', primaryActorId = '', requesterId = null, senderRecipientId = null, requestId = null, allowStatusOverride = false } = {}) {
    const thread = await HolonetStorage.getThread(threadId);
    if (!thread) return false;
    this._ensureGmObservers(thread);
    const meta = getThreadMeta(thread);
    const actor = actorId ? game.actors?.get(actorId) : null;
    const actorRecipient = this._recipientForActorContext(actor, { senderUserId: requesterId ?? game.user?.id, senderRecipientId });
    const currentId = senderRecipientId || actorRecipient?.id;
    const isGm = HolonetMessengerService._isRequesterGm(requesterId); 
    const canManage = isGm || meta.ownerId === currentId;
    let needsThreadOnlySync = false;

    switch (action) {
      case 'accept-game-invite':
      case 'decline-game-invite':
      case 'cancel-game-invite': {
        await this._gmResolveGameInvite({ thread, recordId, action, actorId, requesterId, senderRecipientId, requestId });
        break;
      }
      case 'accept-invite': {
        const invite = safeArray(meta.pendingInvites).find(r => r.id === currentId);
        if (!invite) return false;
        thread.participants = uniqueRecipients([...(thread.participants ?? []), invite]);
        meta.pendingInvites = safeArray(meta.pendingInvites).filter(r => r.id !== currentId);
        await HolonetStorage.saveThread(thread);
        await this._publishSystemMessage(thread, `${recipientDisplayName(invite)} joined the chat.`, { eventType: 'member-joined' });
        break;
      }
      case 'decline-invite':
      case 'ignore-invite': {
        const invite = safeArray(meta.pendingInvites).find(r => r.id === currentId);
        meta.pendingInvites = safeArray(meta.pendingInvites).filter(r => r.id !== currentId);
        meta.declinedBy = Array.from(new Set([...safeArray(meta.declinedBy), currentId]));
        await HolonetStorage.saveThread(thread);
        if (invite) await this._publishSystemMessage(thread, `${recipientDisplayName(invite)} declined the holochat.`, { eventType: 'member-declined' });
        break;
      }
      case 'mute-thread': {
        meta.mutedBy ??= {};
        meta.mutedBy[currentId] = true;
        await HolonetStorage.saveThread(thread);
        needsThreadOnlySync = true;
        break;
      }
      case 'unmute-thread': {
        meta.mutedBy ??= {};
        delete meta.mutedBy[currentId];
        await HolonetStorage.saveThread(thread);
        needsThreadOnlySync = true;
        break;
      }
      case 'archive-thread': {
        meta.archivedBy ??= {};
        meta.archivedBy[currentId] = nowIso();
        await HolonetStorage.saveThread(thread);
        needsThreadOnlySync = true;
        break;
      }
      case 'unarchive-thread': {
        meta.archivedBy ??= {};
        delete meta.archivedBy[currentId];
        await HolonetStorage.saveThread(thread);
        needsThreadOnlySync = true;
        break;
      }
      case 'leave-thread': {
        if (meta.threadType === THREAD_TYPE.PARTY && !isGm) return false;
        const leaving = safeArray(thread.participants).find(r => r.id === currentId) || actorRecipient;
        thread.participants = safeArray(thread.participants).filter(r => r.id !== currentId);
        if (meta.ownerId === currentId) {
          const nextOwner = safeArray(thread.participants).find(r => !r.id?.startsWith('gm:')) ?? safeArray(thread.participants)[0] ?? null;
          meta.ownerId = nextOwner?.id ?? null;
          meta.ownerLabel = nextOwner ? recipientDisplayName(nextOwner) : null;
        }
        await HolonetStorage.saveThread(thread);
        await this._publishSystemMessage(thread, `${recipientDisplayName(leaving)} left the chat.`, { eventType: 'member-left' });
        break;
      }
      case 'enter-thread': {
        if (!isGm) return false;
        const gmRecipient = actorRecipient?.id?.startsWith('gm:') ? actorRecipient : HolonetRecipient.gm(requesterId || game.user?.id);
        if (!hasRecipient(thread.participants, gmRecipient.id)) {
          thread.participants = uniqueRecipients([...(thread.participants ?? []), gmRecipient]);
          await HolonetStorage.saveThread(thread);
          await this._publishSystemMessage(thread, `${recipientDisplayName(gmRecipient)} entered the chat.`, { eventType: 'gm-entered' });
        }
        break;
      }
      case 'invite-members': {
        if (!canManage) return false;
        const invitees = this._normalizeRecipientIds(recipientIds)
          .map(id => this._recipientFromStableId(id))
          .filter(Boolean)
          .filter(r => !hasRecipient(thread.participants, r.id) && !hasRecipient(meta.pendingInvites, r.id));
        meta.pendingInvites = uniqueRecipients([...safeArray(meta.pendingInvites), ...invitees]);
        await HolonetStorage.saveThread(thread);
        for (const invitee of invitees) {
          await this._publishSystemMessage(thread, `${recipientDisplayName(invitee)} was invited to the chat.`, { eventType: 'member-invited' });
        }
        break;
      }
      case 'insert-members': {
        if (!isGm) return false;
        const additions = this._normalizeRecipientIds(recipientIds)
          .map(id => this._recipientFromStableId(id))
          .filter(Boolean)
          .filter(r => !hasRecipient(thread.participants, r.id));
        thread.participants = uniqueRecipients([...(thread.participants ?? []), ...additions]);
        meta.pendingInvites = safeArray(meta.pendingInvites).filter(p => !additions.some(a => a.id === p.id));
        await HolonetStorage.saveThread(thread);
        for (const addition of additions) {
          await this._publishSystemMessage(thread, `${recipientDisplayName(addition)} was added to the chat.`, { eventType: 'member-added' });
        }
        break;
      }
      case 'remove-member': {
        if (!canManage) return false;
        const targetId = recipientId;
        if (!targetId || targetId === meta.ownerId && !isGm) return false;
        const removed = safeArray(thread.participants).find(r => r.id === targetId) || safeArray(meta.pendingInvites).find(r => r.id === targetId) || this._recipientFromStableId(targetId);
        thread.participants = safeArray(thread.participants).filter(r => r.id !== targetId);
        meta.pendingInvites = safeArray(meta.pendingInvites).filter(r => r.id !== targetId);
        await HolonetStorage.saveThread(thread);
        await this._publishSystemMessage(thread, `${recipientDisplayName(removed)} was removed from the chat.`, { eventType: 'member-removed' });
        break;
      }
      case 'pin-message':
      case 'unpin-message': {
        if (!recordId) return false;
        const message = await HolonetStorage.getRecord(recordId);
        if (!message) return false;
        message.metadata ??= {};
        message.metadata.pinned = action === 'pin-message';
        message.metadata.pinnedAt = message.metadata.pinned ? nowIso() : null;
        message.metadata.pinnedBy = message.metadata.pinned ? currentId : null;
        await HolonetStorage.saveRecord(message);
        await this._publishSystemMessage(thread, `${message.metadata.pinned ? 'Pinned' : 'Unpinned'} a transmission.`, { eventType: message.metadata.pinned ? 'message-pinned' : 'message-unpinned', recordId });
        break;
      }
      case 'update-job-contract': {
        if (!isGm) return false;
        await this._gmUpdateJobContract({ thread, jobPatch, requesterId, senderRecipientId });
        break;
      }
      case 'upsert-job-objective': {
        if (!isGm) return false;
        await this._gmUpsertJobObjective({ thread, objectivePatch, requesterId, senderRecipientId });
        break;
      }
      case 'delete-job-objective': {
        if (!isGm) return false;
        await this._gmDeleteJobObjective({ thread, objectiveId, requesterId, senderRecipientId, note: objectiveNote || statusNote });
        break;
      }
      case 'upsert-job-consequence': {
        if (!isGm) return false;
        await this._gmUpsertJobFactionConsequence({ thread, consequencePatch: jobPatch, requesterId, senderRecipientId });
        break;
      }
      case 'delete-job-consequence': {
        if (!isGm) return false;
        await this._gmDeleteJobFactionConsequence({ thread, consequenceKey: status || objectiveId, requesterId, senderRecipientId, note: statusNote || objectiveNote });
        break;
      }
      case 'create-intel-note': {
        if (!canManage && !hasRecipient(thread.participants, currentId)) return false;
        await this._gmCreateIntelNote({ thread, actorId, title: intelTitle, body: intelBody || memo, tags: intelTags, requesterId, senderRecipientId, requestId });
        break;
      }
      case 'submit-job-objective': {
        meta.job ??= {};
        const objectives = normalizeJobObjectiveEntries(meta.job);
        const objective = objectives.find(entry => entry.id === String(objectiveId));
        if (!objective) return false;
        const previousObjectiveStatus = normalizeObjectiveStatus(objective.status || 'open');
        if (['approved', 'rejected', 'failed'].includes(previousObjectiveStatus)) return false;
        const objectiveAt = nowIso();
        objective.status = 'submitted';
        objective.submittedBy = currentId || requesterId || game.user?.id || null;
        objective.submittedAt = objectiveAt;
        objective.statusHistory = [
          ...safeArray(objective.statusHistory),
          { id: foundry.utils.randomID(12), action: 'objective-submitted', from: previousObjectiveStatus, to: 'submitted', status: 'submitted', at: objectiveAt, by: currentId || requesterId || game.user?.id || null, note: String(objectiveNote || '').trim() }
        ];
        meta.job.objectives = objectives;
        const previousJobStatus = normalizeJobStatus(meta.job.status || 'posted');
        if (['posted', 'accepted', 'inProgress'].includes(previousJobStatus)) {
          meta.job.status = 'review';
          meta.job.lifecycleShelf = jobLifecycleShelf('review');
        } else {
          meta.job.status = previousJobStatus;
          meta.job.lifecycleShelf = jobLifecycleShelf(previousJobStatus);
        }
        meta.job.updatedAt = objectiveAt;
        meta.job.statusHistory = [
          ...safeArray(meta.job.statusHistory),
          jobStatusHistoryEntry({ from: previousObjectiveStatus, to: 'submitted', by: currentId || requesterId || game.user?.id || null, note: String(objectiveNote || '').trim(), action: 'objective-submitted', objectiveId: objective.id }),
          ...(meta.job.status === 'review' && previousJobStatus !== 'review' ? [jobStatusHistoryEntry({ from: previousJobStatus, to: 'review', by: currentId || requesterId || game.user?.id || null, note: 'Objective submitted for review.', action: 'job-sent-to-review' })] : [])
        ];
        await HolonetStorage.saveThread(thread);
        const cleanObjectiveNote = String(objectiveNote || '').trim();
        await this._publishSystemMessage(thread, objectiveStatusSystemBody(objective, previousObjectiveStatus, 'submitted', cleanObjectiveNote), { eventType: 'job-objective-submitted', objectiveId: objective.id, status: 'submitted', note: cleanObjectiveNote });
        break;
      }
      case 'fail-job-objective': {
        meta.job ??= {};
        const objectives = normalizeJobObjectiveEntries(meta.job);
        const objective = objectives.find(entry => entry.id === String(objectiveId));
        if (!objective) return false;
        const previousObjectiveStatus = normalizeObjectiveStatus(objective.status || 'open');
        if (['approved', 'rejected', 'failed'].includes(previousObjectiveStatus)) return false;
        const objectiveAt = nowIso();
        const cleanObjectiveNote = String(objectiveNote || '').trim();
        objective.status = 'failed';
        objective.submittedBy = objective.submittedBy || currentId || requesterId || game.user?.id || null;
        objective.submittedAt = objective.submittedAt || objectiveAt;
        objective.reviewedBy = requesterId || game.user?.id || null;
        objective.reviewedAt = objectiveAt;
        objective.reviewNote = cleanObjectiveNote;
        objective.updatedAt = objectiveAt;
        objective.statusHistory = [
          ...safeArray(objective.statusHistory),
          { id: foundry.utils.randomID(12), action: 'objective-failed', from: previousObjectiveStatus, to: 'failed', status: 'failed', at: objectiveAt, by: currentId || requesterId || game.user?.id || null, note: cleanObjectiveNote }
        ];
        meta.job.objectives = objectives;
        const previousJobStatus = normalizeJobStatus(meta.job.status || 'posted');
        const failedRequired = objective.required === true || String(objective.type || objective.tier || '').toLowerCase() === 'primary';
        if (failedRequired && !['paid', 'archived'].includes(previousJobStatus)) {
          meta.job.status = 'failed';
          meta.job.lifecycleShelf = jobLifecycleShelf('failed');
          meta.job.failedAt = objectiveAt;
        } else {
          meta.job.status = previousJobStatus;
          meta.job.lifecycleShelf = jobLifecycleShelf(previousJobStatus);
        }
        meta.job.updatedAt = objectiveAt;
        meta.job.statusHistory = [
          ...safeArray(meta.job.statusHistory),
          jobStatusHistoryEntry({ from: previousObjectiveStatus, to: 'failed', by: currentId || requesterId || game.user?.id || null, note: cleanObjectiveNote, action: 'objective-failed', objectiveId: objective.id }),
          ...(meta.job.status === 'failed' && previousJobStatus !== 'failed' ? [jobStatusHistoryEntry({ from: previousJobStatus, to: 'failed', by: currentId || requesterId || game.user?.id || null, note: 'Required objective failed.', action: 'job-failed' })] : [])
        ];
        await HolonetStorage.saveThread(thread);
        await this._publishSystemMessage(thread, objectiveStatusSystemBody(objective, previousObjectiveStatus, 'failed', cleanObjectiveNote), { eventType: 'job-objective-failed', objectiveId: objective.id, status: 'failed', note: cleanObjectiveNote });
        if (meta.job.status === 'failed') {
          await this._applyJobFactionConsequences({ thread, status: 'failed', requesterId });
        }
        break;
      }
      case 'set-job-status':
      case 'override-job-status': {
        if (!isGm) return false;
        await this._gmTransitionJobStatus({
          thread,
          actorId,
          nextStatus: status || 'posted',
          statusNote,
          requesterId,
          senderRecipientId,
          requestId,
          allowOverride: allowStatusOverride || action === 'override-job-status'
        });
        break;
      }
      case 'bulk-set-job-objective-status': {
        if (!isGm) return false;
        meta.job ??= {};
        const nextObjectiveStatus = normalizeObjectiveStatus(bulkObjectiveStatus || objectiveStatus || status || 'approved');
        if (!JOB_OBJECTIVE_STATUSES.includes(nextObjectiveStatus)) return false;
        const objectives = normalizeJobObjectiveEntries(meta.job);
        const targetStatuses = nextObjectiveStatus === 'open'
          ? new Set(['rejected', 'failed'])
          : new Set(['claimed', 'submitted', 'pendingReview']);
        const objectiveAt = nowIso();
        const cleanObjectiveNote = String(objectiveNote || statusNote || '').trim();
        const changed = [];
        for (const objective of objectives) {
          const previousObjectiveStatus = normalizeObjectiveStatus(objective.status || 'open');
          if (!targetStatuses.has(previousObjectiveStatus)) continue;
          objective.status = nextObjectiveStatus;
          if (isReviewedObjectiveStatus(nextObjectiveStatus)) {
            objective.reviewedBy = requesterId || game.user?.id || null;
            objective.reviewedAt = objectiveAt;
            objective.reviewNote = cleanObjectiveNote;
          }
          if (nextObjectiveStatus === 'open') {
            objective.submittedBy = null;
            objective.submittedAt = null;
            objective.reviewedBy = null;
            objective.reviewedAt = null;
            objective.reviewNote = '';
          }
          objective.updatedAt = objectiveAt;
          objective.statusHistory = [
            ...safeArray(objective.statusHistory),
            { id: foundry.utils.randomID(12), action: objectiveStatusActionName(previousObjectiveStatus, nextObjectiveStatus), from: previousObjectiveStatus, to: nextObjectiveStatus, status: nextObjectiveStatus, at: objectiveAt, by: requesterId || game.user?.id || null, note: cleanObjectiveNote }
          ];
          changed.push({ objective, previousObjectiveStatus });
        }
        if (!changed.length) return false;
        meta.job.objectives = objectives;
        meta.job.schemaVersion = Math.max(2, Number(meta.job.schemaVersion || 0) || 0);
        meta.job.lifecycleVersion = Math.max(1, Number(meta.job.lifecycleVersion || 0) || 0);
        const previousJobStatus = normalizeJobStatus(meta.job.status || 'posted');
        if (nextObjectiveStatus === 'approved' && ['review', 'complete'].includes(previousJobStatus)) {
          const required = objectives.filter(entry => entry.required === true || String(entry.type || entry.tier || '').toLowerCase() === 'primary');
          const allRequiredApproved = required.length > 0 && required.every(entry => normalizeObjectiveStatus(entry.status || '') === 'approved');
          const stillNeedsReview = objectives.some(entry => isSubmittedObjectiveStatus(entry.status));
          if (allRequiredApproved && !stillNeedsReview) meta.job.status = 'complete';
          else meta.job.status = previousJobStatus;
        } else if (nextObjectiveStatus === 'failed' && objectives.some(entry => (entry.required === true || String(entry.type || entry.tier || '').toLowerCase() === 'primary') && normalizeObjectiveStatus(entry.status) === 'failed')) {
          meta.job.status = 'failed';
          meta.job.failedAt = meta.job.failedAt || objectiveAt;
        } else if (nextObjectiveStatus === 'open' && ['failed', 'complete', 'review'].includes(previousJobStatus)) {
          meta.job.status = 'inProgress';
        } else {
          meta.job.status = previousJobStatus;
        }
        meta.job.lifecycleShelf = jobLifecycleShelf(meta.job.status);
        meta.job.updatedAt = objectiveAt;
        meta.job.statusHistory = [
          ...safeArray(meta.job.statusHistory),
          jobStatusHistoryEntry({ from: previousJobStatus, to: meta.job.status, by: requesterId || game.user?.id || null, note: cleanObjectiveNote || `${changed.length} objective${changed.length === 1 ? '' : 's'} updated.`, action: 'bulk-objective-status-transition' })
        ];
        await HolonetStorage.saveThread(thread);
        await this._publishSystemMessage(thread, `${changed.length} objective${changed.length === 1 ? '' : 's'} marked ${jobObjectiveStatusLabel(nextObjectiveStatus).toLowerCase()}.${cleanObjectiveNote ? ` GM note: ${cleanObjectiveNote}` : ''}`, { eventType: 'job-objective-bulk-status-changed', status: nextObjectiveStatus, note: cleanObjectiveNote, count: changed.length });
        if (String(meta.job.status || '') === 'complete') await this._applyJobFactionConsequences({ thread, status: 'complete', requesterId });
        if (String(meta.job.status || '') === 'failed') await this._applyJobFactionConsequences({ thread, status: 'failed', requesterId });
        break;
      }
      case 'set-job-objective-status': {
        if (!isGm) return false;
        meta.job ??= {};
        const allowedObjectiveStatuses = JOB_OBJECTIVE_STATUSES;
        const nextObjectiveStatus = normalizeObjectiveStatus(objectiveStatus || 'open');
        if (!objectiveId || !allowedObjectiveStatuses.includes(nextObjectiveStatus)) return false;
        const objectives = normalizeJobObjectiveEntries(meta.job);
        const objective = objectives.find(entry => entry.id === String(objectiveId));
        if (!objective) return false;
        const previousObjectiveStatus = normalizeObjectiveStatus(objective.status || 'open');
        const objectiveAt = nowIso();
        objective.status = nextObjectiveStatus;
        if (isSubmittedObjectiveStatus(nextObjectiveStatus)) {
          objective.submittedBy = objective.submittedBy || requesterId || game.user?.id || null;
          objective.submittedAt = objective.submittedAt || objectiveAt;
        }
        if (isReviewedObjectiveStatus(nextObjectiveStatus)) {
          objective.reviewedBy = requesterId || game.user?.id || null;
          objective.reviewedAt = objectiveAt;
          objective.reviewNote = String(objectiveNote || '').trim();
        }
        if (nextObjectiveStatus === 'open') {
          objective.submittedBy = null;
          objective.submittedAt = null;
          objective.reviewedBy = null;
          objective.reviewedAt = null;
          objective.reviewNote = '';
        }
        objective.updatedAt = objectiveAt;
        objective.statusHistory = [
          ...safeArray(objective.statusHistory),
          { id: foundry.utils.randomID(12), action: objectiveStatusActionName(previousObjectiveStatus, nextObjectiveStatus), from: previousObjectiveStatus, to: nextObjectiveStatus, status: nextObjectiveStatus, at: objectiveAt, by: requesterId || game.user?.id || null, note: String(objectiveNote || '').trim() }
        ];
        meta.job.objectives = objectives;
        meta.job.schemaVersion = Math.max(2, Number(meta.job.schemaVersion || 0) || 0);
        meta.job.lifecycleVersion = Math.max(1, Number(meta.job.lifecycleVersion || 0) || 0);
        meta.job.status = normalizeJobStatus(meta.job.status || 'posted');
        meta.job.lifecycleShelf = jobLifecycleShelf(meta.job.status);
        meta.job.updatedAt = objectiveAt;
        meta.job.statusHistory = [
          ...safeArray(meta.job.statusHistory),
          jobStatusHistoryEntry({ from: previousObjectiveStatus, to: nextObjectiveStatus, by: requesterId || game.user?.id || null, note: String(objectiveNote || '').trim(), action: 'objective-status-transition', objectiveId: objective.id })
        ];
        if (nextObjectiveStatus === 'approved' && String(meta.job.status || '') === 'review') {
          const required = objectives.filter(entry => entry.required === true || String(entry.type || '').toLowerCase() === 'primary');
          const allRequiredApproved = required.length > 0 && required.every(entry => String(entry.status || '') === 'approved');
          const stillNeedsReview = objectives.some(entry => ['claimed', 'submitted', 'pendingReview'].includes(String(entry.status || '')));
          if (allRequiredApproved && !stillNeedsReview) {
            const previousJobStatus = meta.job.status;
            meta.job.status = 'complete';
            meta.job.lifecycleShelf = jobLifecycleShelf('complete');
            meta.job.statusHistory = [
              ...safeArray(meta.job.statusHistory),
              jobStatusHistoryEntry({ from: previousJobStatus, to: 'complete', by: requesterId || game.user?.id || null, note: 'All required objectives approved.', action: 'job-auto-complete' })
            ];
          }
        }
        await HolonetStorage.saveThread(thread);
        const cleanObjectiveNote = String(objectiveNote || '').trim();
        await this._publishSystemMessage(thread, objectiveStatusSystemBody(objective, previousObjectiveStatus, nextObjectiveStatus, cleanObjectiveNote), { eventType: 'job-objective-status-changed', objectiveId: objective.id, status: nextObjectiveStatus, note: cleanObjectiveNote });
        if (String(meta.job.status || '') === 'complete') {
          await this._applyJobFactionConsequences({ thread, status: 'complete', requesterId });
        }
        break;
      }
      case 'job-payout-distribution': {
        if (!isGm) return false;
        const rewardPackage = approvedJobRewardPackage(meta.job || {});
        const payoutAmount = amount == null || Number(amount || 0) <= 0 ? rewardPackage.totalCredits : amount;
        const release = this._claimJobRewardEntitlement(thread, 'credits');
        if (!release) break;
        try {
          await this._gmDistributeJobCredits({ thread, amount: payoutAmount, payoutMode, recipientId, recipientIds, partyFundCutPercent, requesterId, senderRecipientId, payoutOccurrenceId: JOB_CREDIT_ENTITLEMENT_ID });
        } finally { release(); }
        break;
      }
      case 'job-xp-payout': {
        if (!isGm) return false;
        const rewardPackage = approvedJobRewardPackage(meta.job || {});
        const payoutAmount = amount == null || Number(amount || 0) <= 0 ? rewardPackage.totalXp : amount;
        const release = this._claimJobRewardEntitlement(thread, 'xp');
        if (!release) break;
        try {
          await this._gmDistributeJobXp({ thread, amount: payoutAmount, payoutMode, recipientId, recipientIds, requesterId, senderRecipientId, payoutOccurrenceId: JOB_XP_ENTITLEMENT_ID });
        } finally { release(); }
        break;
      }
      case 'award-job-items': {
        if (!isGm) return false;
        const rewardPackage = approvedJobRewardPackage(meta.job || {});
        const uuids = safeArray(itemUuids).length ? safeArray(itemUuids) : rewardPackage.itemUuids;
        await this._gmAwardJobItems({ thread, recipientId, recipientIds, itemUuids: uuids, distributionMode, requesterId, senderRecipientId });
        break;
      }
      case 'award-job-asset-access': {
        if (!isGm) return false;
        const rewardPackage = approvedJobRewardPackage(meta.job || {});
        const resolvedAssetActorId = String(assetActorId || '').trim() || rewardPackage.assetActorIds[0] || '';
        await this._gmAwardJobAssetAccess({ thread, assetActorId: resolvedAssetActorId, recipientIds, primaryActorId, requesterId, senderRecipientId });
        break;
      }
      case 'gm-fail-trade':
      case 'gm-reopen-trade':
      case 'gm-mark-trade-reconciled':
      case 'gm-archive-trade':
      case 'gm-unarchive-trade': {
        // GM-only override actions: gate at the router (defense in depth) in
        // addition to the downstream check. isGm is derived only from the
        // looked-up requesting user.
        if (!isGm) return false;
        await this._gmOverrideTradeConsoleState({ thread, recordId, action, memo, requesterId, senderRecipientId, requestId });
        break;
      }
      case 'accept-item-transfer':
      case 'approve-item-transfer':
      case 'decline-item-transfer':
      case 'cancel-item-transfer':
      case 'offer-item-counter':
      case 'accept-item-counter':
      case 'decline-item-counter': {
        await this._gmResolveItemTransfer({ thread, recordId, action, actorId, counterCredits, counterItemIds, counterMemo, requesterId, senderRecipientId, requestId });
        break;
      }
      case 'accept-asset-transfer':
      case 'approve-asset-transfer':
      case 'decline-asset-transfer':
      case 'cancel-asset-transfer':
      case 'offer-asset-counter':
      case 'accept-asset-counter':
      case 'approve-asset-counter':
      case 'decline-asset-counter': {
        await this._gmResolveAssetTransfer({ thread, recordId, action, actorId, counterCredits, counterItemIds, counterAssetIds, counterMemo, requesterId, senderRecipientId, requestId });
        break;
      }
      case 'offer-item-transfer': {
        await this._gmOfferItemTransfer({ actorId, threadId, recipientId, recipientIds, itemUuids, items, distributionMode, memo, tradeIntent, requestedCredits, requestedItemsNote, requesterId, senderRecipientId, requestId });
        break;
      }
      case 'offer-asset-transfer': {
        await this._gmOfferAssetTransfer({ actorId, threadId, recipientId, recipientIds, assetIds, memo, requestedCredits, requesterId, senderRecipientId, requestId });
        break;
      }
      case 'pay-credit-request':
      case 'decline-credit-request':
      case 'cancel-credit-request': {
        await this._gmResolveCreditRequest({ thread, recordId, action, actorId, requesterId, senderRecipientId, requestId });
        break;
      }
      case 'accept-transfer':
      case 'decline-transfer':
      case 'approve-transfer':
      case 'cancel-transfer': {
        await this._gmResolveCreditTransfer({ thread, recordId, action, actorId, requesterId, senderRecipientId, requestId });
        break;
      }
      case 'offer-credit-transfer': {
        await this._gmOfferCreditTransfer({ actorId, threadId, recipientId, amount, memo, requesterId, senderRecipientId, requestId });
        break;
      }
      case 'compose-credit-operation': {
        await this._gmComposeCreditOperation({ actorId, threadId, mode: status || 'send', recipientIds, amount, splitMode, memo, requesterId, senderRecipientId, requestId });
        break;
      }
      case 'job-supplemental-award': {
        if (!isGm) return false; // GM-only; authority is the authenticated requester, never a caller flag
        await this._gmJobSupplementalAward({ thread, recipientId, rewardType: status || 'credits', amount, reason: memo, requestId, requesterId });
        break;
      }
      case 'job-correction': {
        if (!isGm) return false;
        await this._gmJobCorrection({ thread, recipientId, rewardType: status || 'credits', amount, reason: memo, requestId, requesterId });
        break;
      }
      case 'job-legacy-reconcile': {
        if (!isGm) return false;
        await this._gmJobReconcileLegacy({ thread, rewardType: status || 'credits', recipientIds, evidence: memo, requesterId });
        break;
      }
      case 'contribute-party-fund': {
        await this._gmContributeToPartyFund({ actorId, thread, amount, requesterId, senderRecipientId });
        break;
      }
      case 'charge-party-fund': {
        if (!isGm) return false; // GM-only: gate at router in addition to callee
        await this._gmChargePartyFund({ thread, amount, requesterId, senderRecipientId });
        break;
      }
      case 'pay-from-party-fund': {
        if (!isGm) return false; // GM-only: gate at router in addition to callee
        await this._gmPayFromPartyFund({ thread, amount, recipientId, requesterId, senderRecipientId });
        break;
      }
      case 'transfer-credits':
      case 'job-payout': {
        if (!isGm && !hasRecipient(thread.participants, currentId)) return false;
        if (action !== 'job-payout') {
          await this._gmTransferCredits({ actorId, thread, amount, recipientId, requesterId, senderRecipientId, asJobPayout: false, partyFundCutPercent, payoutOccurrenceId: null });
          break;
        }
        const release = isGm ? this._claimJobRewardEntitlement(thread, 'credits') : () => {};
        if (!release) break;
        try {
          await this._gmTransferCredits({ actorId, thread, amount, recipientId, requesterId, senderRecipientId, asJobPayout: true, partyFundCutPercent, payoutOccurrenceId: JOB_CREDIT_ENTITLEMENT_ID });
        } finally { release(); }
        break;
      }
    }

    if (needsThreadOnlySync) {
      Hooks.callAll('swseHolonetUpdated', { type: 'thread-updated', threadId: thread.id });
      this._emitMessengerSync(this._threadSyncPayload(thread.id, { requestId, requesterId }));
    }
    return true;
  }


  static _jobFactionConsequenceEntries(job = {}) {
    const consequences = normalizeJobFactionConsequences(job?.factionConsequences || job?.relationshipConsequences, job);
    return safeArray(consequences?.entries).map(entry => ({
      key: String(entry?.key || entry?.id || '').trim(),
      type: String(entry?.type || 'issuer').trim() || 'issuer',
      factionId: String(entry?.factionId || '').trim(),
      factionName: String(entry?.factionName || '').trim(),
      successDelta: Number(entry?.successDelta || 0) || 0,
      failureDelta: Number(entry?.failureDelta || 0) || 0,
      notes: String(entry?.notes || '').trim()
    })).filter(entry => entry.key && entry.factionName);
  }

  static async _applyJobFactionConsequences({ thread, status = '', requesterId = null } = {}) {
    const job = thread?.metadata?.job ?? null;
    if (!job) return [];
    const normalizedStatus = String(status || job.status || '').trim();
    if (!['complete', 'failed'].includes(normalizedStatus)) return [];

    job.factionConsequences ??= job.relationshipConsequences && typeof job.relationshipConsequences === 'object' ? { ...job.relationshipConsequences } : {};
    job.factionConsequences.applied ??= {};
    job.factionConsequences.reversed ??= {};
    job.factionConsequences.appliedByKey ??= {};
    job.factionConsequences.reversedByKey ??= {};

    const entries = this._jobFactionConsequenceEntries(job);
    if (!entries.length) return [];

    const currentAppliedStatus = this._currentAppliedJobFactionStatus(job.factionConsequences);
    if (currentAppliedStatus === normalizedStatus) return [];

    const correctionResults = currentAppliedStatus
      ? await this._reverseJobFactionConsequences({ thread, fromStatus: currentAppliedStatus, toStatus: normalizedStatus, requesterId })
      : [];

    const results = [];
    const appliedEntries = [];
    const autoCreatedEntries = [];
    for (const entry of entries) {
      const delta = this._jobFactionDeltaForStatus(entry, normalizedStatus);
      if (!delta) continue;
      const existingFaction = FactionRegistryService.findFaction(entry.factionName);
      const reason = entry.notes || `Job ${normalizedStatus}: ${job.title || thread?.title || 'Holonet Job'}`;
      const entryResults = await FactionRegistryService.applyJobFactionDelta({
        thread,
        factionName: entry.factionName,
        delta,
        source: 'job',
        reason,
        requesterId,
        status: normalizedStatus,
        metadata: { status: normalizedStatus, consequenceKey: entry.key, consequenceType: entry.type }
      });
      if (!entryResults.length) continue;
      results.push(...entryResults);
      appliedEntries.push({ key: entry.key, type: entry.type, factionName: entry.factionName, delta, resultCount: entryResults.length });
      job.factionConsequences.appliedByKey[entry.key] = { at: nowIso(), status: normalizedStatus, delta, factionName: entry.factionName, type: entry.type };
      if (!existingFaction && entryResults.some(result => result.factionId)) autoCreatedEntries.push(entry.factionName);
      await this._emitJobFactionSync({ thread, factionName: entry.factionName, status: normalizedStatus, delta, results: entryResults, requesterId, autoCreated: !existingFaction, correction: correctionResults.length > 0 });
    }

    const combinedResults = [...correctionResults, ...results];
    if (!combinedResults.length) return [];

    job.factionConsequences.applied[normalizedStatus] = {
      at: nowIso(),
      delta: appliedEntries.reduce((sum, entry) => sum + (Number(entry.delta) || 0), 0),
      correctionOf: currentAppliedStatus || '',
      entries: appliedEntries
    };
    job.factionConsequences.currentAppliedStatus = normalizedStatus;
    await HolonetStorage.saveThread(thread);

    if (autoCreatedEntries.length) ui.notifications?.warn?.(`Job faction(s) not in the GM registry were created automatically: ${Array.from(new Set(autoCreatedEntries)).join(', ')}.`);
    const summary = combinedResults.map(result => `${result.factionName || 'Faction'} / ${result.actorName}: ${result.before >= 0 ? '+' : ''}${result.before} → ${result.after >= 0 ? '+' : ''}${result.after}`).join('; ');
    await this._publishSystemMessage(thread, `${correctionResults.length ? 'Corrected faction relationships and updated' : 'Faction relationships updated'}: ${summary}.`, {
      eventType: 'job-faction-score-changed',
      factionName: appliedEntries.map(entry => entry.factionName).join(', '),
      factionIds: Array.from(new Set(combinedResults.map(result => result.factionId).filter(Boolean))),
      status: normalizedStatus,
      delta: appliedEntries.reduce((sum, entry) => sum + (Number(entry.delta) || 0), 0),
      affectedActorIds: Array.from(new Set(combinedResults.map(result => result.actorId).filter(Boolean))),
      autoCreated: autoCreatedEntries.length > 0,
      correctedPriorStatus: currentAppliedStatus || '',
      requesterId,
      entries: appliedEntries
    });
    return combinedResults;
  }

  /**
   * FC-062: notify clients that a job changed faction standing. The standing itself is already saved by FactionRegistryService.applyJobFactionDelta; this is
   * the notification-only sync (swseHolonet:state-updated), like the other state-updated emitters in this service. It carries no mechanics.
   */
  static async _emitJobFactionSync({ thread, factionName = '', status = '', delta = 0, results = [], requesterId = null, autoCreated = false, correction = false } = {}) {
    HolonetSocketService.emitSync({
      type: 'state-updated',
      source: 'job-faction',
      threadId: thread?.id ?? null,
      factionName,
      status,
      delta,
      factionIds: Array.from(new Set(safeArray(results).map(result => result?.factionId).filter(Boolean))),
      affectedActorIds: Array.from(new Set(safeArray(results).map(result => result?.actorId).filter(Boolean))),
      autoCreated: Boolean(autoCreated),
      correction: Boolean(correction),
      requesterId
    });
  }

  static _jobFactionDeltaForStatus(consequences = {}, status = '') {
    const normalizedStatus = String(status || '').trim();
    if (normalizedStatus === 'complete') return Number(consequences?.successDelta || 0) || 0;
    if (normalizedStatus === 'failed') return Number(consequences?.failureDelta || 0) || 0;
    return 0;
  }

  static _currentAppliedJobFactionStatus(consequences = {}) {
    const current = String(consequences?.currentAppliedStatus || '').trim();
    if (['complete', 'failed'].includes(current)) return current;
    const applied = consequences?.applied || {};
    const hasComplete = Boolean(applied.complete);
    const hasFailed = Boolean(applied.failed);
    if (hasComplete && !hasFailed) return 'complete';
    if (hasFailed && !hasComplete) return 'failed';
    return '';
  }

  static async _reverseJobFactionConsequences({ thread, fromStatus = '', toStatus = '', requesterId = null } = {}) {
    const job = thread?.metadata?.job ?? null;
    if (!job) return [];
    const normalizedFrom = String(fromStatus || '').trim();
    if (!['complete', 'failed'].includes(normalizedFrom)) return [];
    const entries = this._jobFactionConsequenceEntries(job);
    if (!entries.length) return [];
    const results = [];
    for (const entry of entries) {
      const priorDelta = this._jobFactionDeltaForStatus(entry, normalizedFrom);
      if (!priorDelta) continue;
      const reason = `Correction: job status changed from ${this._jobStatusLabel(normalizedFrom)} to ${this._jobStatusLabel(toStatus)} for ${job.title || thread?.title || 'Holonet Job'}.`;
      const entryResults = await FactionRegistryService.applyJobFactionDelta({
        thread,
        factionName: entry.factionName,
        delta: -priorDelta,
        source: 'job',
        reason,
        requesterId,
        status: toStatus,
        metadata: { correction: true, reversedStatus: normalizedFrom, consequenceKey: entry.key, consequenceType: entry.type }
      });
      if (!entryResults.length) continue;
      results.push(...entryResults);
      job.factionConsequences.reversedByKey ??= {};
      job.factionConsequences.reversedByKey[entry.key] = { at: nowIso(), delta: -priorDelta, toStatus, factionName: entry.factionName, type: entry.type };
      await this._emitJobFactionSync({ thread, factionName: entry.factionName, status: toStatus, delta: -priorDelta, results: entryResults, requesterId, autoCreated: false, correction: true });
    }
    if (results.length) {
      job.factionConsequences.reversed ??= {};
      job.factionConsequences.reversed[normalizedFrom] = { at: nowIso(), toStatus, resultCount: results.length };
    }
    return results;
  }

  /**
   * PKG-B2: identity of one AUTHORIZED payout occurrence. The occurrence is the request that authorized it (a thread alone is not enough: one thread can legitimately
   * pay out several times); `lane` distinguishes the legs of that occurrence (one per recipient actor).
   */
  static _payoutIdempotencyKey(thread, occurrenceId, lane) {
    if (!occurrenceId || !thread?.id) return undefined;
    return `holonet-job-payout:${thread.id}:${occurrenceId}:${lane}`;
  }

  /**
   * FC-063: the reward ENTITLEMENT is the settlement identity. A job's credit reward and its XP reward are each paid at most once; the identity is the job
   * thread plus the reward type, never the click or the request. It is recorded through the same rewardSettlement.payoutOccurrences list (and the credit
   * ledger's idempotencyKey) that already exist, only after the payment succeeded.
   */
  static _jobRewardEntitlementId(type) {
    return type === 'xp' ? JOB_XP_ENTITLEMENT_ID : JOB_CREDIT_ENTITLEMENT_ID;
  }

  static _jobRewardEntitlementSettled(thread, type) {
    const job = thread?.metadata?.job;
    if (!job) return false;
    if (this._payoutOccurrenceSettled(thread, this._jobRewardEntitlementId(type))) return true;
    if (job.rewardSettlement?.types?.[type]) return true; // settled by the distribution path before entitlements were recorded
    return normalizeJobStatus(job.status) === 'paid';
  }

  /** Rewards the approved package promises that have no recorded settlement yet. */
  static _unsettledJobRewards(thread) {
    const job = thread?.metadata?.job;
    if (!job) return [];
    const rewardPackage = approvedJobRewardPackage(job);
    const missing = [];
    if (rewardPackage.totalCredits > 0 && !this._jobRewardEntitlementSettled(thread, 'credits')) missing.push('credits');
    if (rewardPackage.totalXp > 0 && !this._jobRewardEntitlementSettled(thread, 'xp')) missing.push('xp');
    return missing;
  }

  /**
   * Take the one settlement claim for a job reward. Returns a release function, or null when the entitlement is already settled or another payout of it is
   * running in this client (a double click). Cross-client races are not serialised here: the credit ledger's idempotencyKey covers credits; see the PR notes.
   */
  /**
   * FC-063 containment (settlement switch OFF): the legacy payout path has no compare-and-swap, so two GM clients clicking Pay at the same moment could
   * both pass the settled check. Exactly one client may execute a legacy job reward: Foundry's elected active GM (every client agrees who it is). Any other
   * GM is refused before anything is read or written. With the switch ON the settlement chain's own lease and slots protect the payout instead.
   */
  static _legacyPayoutExecutorAllowed({ always = false } = {}) {
    if (!always && settlementChainSettingOn()) return true; // item rewards are not settlement-chain entries, so they pass { always: true }
    const active = game.users?.activeGM;
    if (active?.id && active.id === game.user?.id) return true;
    ui.notifications?.warn?.(`Job rewards are paid from one GM client at a time. ${active?.name ? `${active.name} must pay this job from their client` : 'No active GM could be identified, so the payout cannot run'}; nothing was paid.`);
    return false;
  }

  static _claimJobRewardEntitlement(thread, type) {
    if (!this._legacyPayoutExecutorAllowed()) return null;
    const label = type === 'xp' ? 'experience' : 'credits';
    if (this._jobRewardEntitlementSettled(thread, type)) {
      ui.notifications?.warn?.(`This job's ${label} reward is already settled and cannot be paid again.`);
      return null;
    }
    const key = `${thread?.id}:${type}`;
    if (JOB_REWARD_CLAIMS_IN_FLIGHT.has(key)) {
      ui.notifications?.warn?.(`This job's ${label} payout is already in progress.`);
      return null;
    }
    JOB_REWARD_CLAIMS_IN_FLIGHT.add(key);
    return () => JOB_REWARD_CLAIMS_IN_FLIGHT.delete(key);
  }

  /** Recipient+item pairs already delivered for this job: the recorded grants plus any earlier item settlement in the history (recipients x item uuids). */
  static _jobItemGrantKeys(thread) {
    const rs = thread?.metadata?.job?.rewardSettlement ?? {};
    const keys = new Set(safeArray(rs.itemGrants));
    for (const entry of safeArray(rs.history)) {
      if (entry?.type !== 'items') continue;
      for (const actorId of safeArray(entry.recipientActorIds)) for (const uuid of safeArray(entry.itemUuids)) keys.add(`${actorId}:${uuid}`);
    }
    return keys;
  }

  /**
   * FC-063 legacy Party Fund share: applied once per payout occurrence. The ledger entry carries the occurrence key and is written FIRST, so an interrupted
   * payout that is retried finds the key and does not add the share again (a crash between the two writes under-credits the fund, which is visible in the
   * ledger, rather than duplicating it). Without an occurrence key (non-job callers) behavior is unchanged.
   */
  static async _legacyFundShare(thread, occurrenceId, lane, amount, ledgerEntry) {
    const key = this._payoutIdempotencyKey(thread, occurrenceId, `party-fund:${lane}`);
    if (key && getPartyFundLedger().some(entry => entry?.idempotencyKey === key)) return { applied: false, duplicate: true };
    await appendPartyFundLedger({ ...ledgerEntry, ...(key ? { idempotencyKey: key } : {}) });
    await setPartyFundBalance(getPartyFundBalance() + amount);
    return { applied: true };
  }

  static _payoutOccurrenceSettled(thread, occurrenceId) {
    if (!occurrenceId) return false;
    return safeArray(thread?.metadata?.job?.rewardSettlement?.payoutOccurrences).includes(occurrenceId);
  }

  static async _markPayoutOccurrenceSettled(thread, occurrenceId) {
    const job = thread?.metadata?.job;
    if (!job || !occurrenceId) return;
    job.rewardSettlement ??= {};
    job.rewardSettlement.payoutOccurrences = [...safeArray(job.rewardSettlement.payoutOccurrences), occurrenceId].slice(-100);
    await HolonetStorage.saveThread(thread);
  }

  static async _recordJobRewardSettlement(thread, entry = {}) {
    const job = thread?.metadata?.job;
    if (!job) return null;
    const now = nowIso();
    job.rewardSettlement ??= {};
    job.rewardSettlement.history = [
      ...safeArray(job.rewardSettlement.history),
      {
        id: foundry.utils.randomID(12),
        at: now,
        requesterId: entry.requesterId || game.user?.id || null,
        ...entry
      }
    ].slice(-100);
    job.rewardSettlement.lastSettlementAt = now;
    job.rewardSettlement.types ??= {};
    if (entry.type) job.rewardSettlement.types[entry.type] = now;
    if (entry.type === 'credits') job.rewardSettlement.creditsPaid = (Number(job.rewardSettlement.creditsPaid || 0) || 0) + (Number(entry.amount || 0) || 0);
    if (entry.type === 'xp') job.rewardSettlement.xpPaid = (Number(job.rewardSettlement.xpPaid || 0) || 0) + (Number(entry.amount || 0) || 0);
    if (entry.type === 'items') job.rewardSettlement.itemGrants = uniqueStringArray([...(job.rewardSettlement.itemGrants || []), ...safeArray(entry.itemGrantKeys)]);
    if (entry.type === 'items') job.rewardSettlement.itemUuids = uniqueStringArray([...(job.rewardSettlement.itemUuids || []), ...safeArray(entry.itemUuids)]);
    if (entry.type === 'assets') job.rewardSettlement.assetActorIds = uniqueStringArray([...(job.rewardSettlement.assetActorIds || []), ...safeArray(entry.assetActorIds)]);
    job.updatedAt = now;
    await HolonetStorage.saveThread(thread);
    return job.rewardSettlement;
  }

  static async _gmAtomicJobCreditPayout({ thread, amount, recipientId, targetActor = null, requesterId = null, senderRecipientId = null, partyFundCutPercent = null, payoutOccurrenceId = null } = {}) {
    const value = parsePositiveCredits(amount);
    if (!value) return false;
    if (this._payoutOccurrenceSettled(thread, payoutOccurrenceId)) return true; // this authorized occurrence already paid: a redelivered request is a no-op
    const requester = requesterId ? game.users?.get(requesterId) : game.user;
    const requesterIsGm = HolonetMessengerService._isRequesterGm(requesterId);
    if (!requesterIsGm) return false;

    if (recipientId === PARTY_FUND_RECIPIENT_ID) {
      if (settlementChainSettingOn()) {
        const line = await this._chainedPartyFundLine(thread, payoutOccurrenceId, value, { requesterId, kind: 'party-fund-payout' });
        if (!line.success) { ui.notifications?.warn?.(`Party Fund payout not applied: ${line.error}`); return false; }
        await this._markPayoutOccurrenceSettled(thread, payoutOccurrenceId);
        await this._publishSystemMessage(thread, `Party Fund received ${formatCredits(value)} from Job Board. New balance: ${formatCredits(line.after)}.`, { eventType: 'party-fund-credit', amount: value, requesterId, senderRecipientId });
        return true;
      }
      const before = getPartyFundBalance();
      const atomic = await this._executeAtomicJobRewardSettlement({
        thread,
        actors: [],
        context: { rewardType: 'credits', payoutMode: 'party-fund', amount: value, requesterId },
        operation: async () => {
          await this._legacyFundShare(thread, payoutOccurrenceId, 'party-fund-payout', value, { type: 'job-payout-to-fund', amount: value, threadId: thread.id, requesterId });
          return { success: true, before, after: getPartyFundBalance() };
        }
      });
      if (!atomic?.success) return false;
      await this._markPayoutOccurrenceSettled(thread, payoutOccurrenceId);
      await this._publishSystemMessage(thread, `Party Fund received ${formatCredits(value)} from Job Board. New balance: ${formatCredits(before + value)}.`, { eventType: 'party-fund-credit', amount: value });
      return true;
    }

    if (!targetActor) return false;
    let playerAmount = value;
    let fundAmount = 0;
    let pct = 0;
    if (isPartyFundEnabled()) {
      pct = partyFundCutPercent == null ? getPartyFundDefaultCutPercent() : Math.max(0, Math.min(100, Math.floor(Number(partyFundCutPercent) || 0)));
      fundAmount = Math.floor(value * pct / 100);
      playerAmount = value - fundAmount;
    }

    const fundBefore = getPartyFundBalance();
    const atomic = await this._executeAtomicJobRewardSettlement({
      thread,
      actors: [targetActor],
      context: { rewardType: 'credits', payoutMode: 'actor-with-party-cut', amount: value, playerAmount, fundAmount, targetActorId: targetActor.id, requesterId },
      operation: async () => {
        if (fundAmount > 0) {
          if (settlementChainSettingOn()) {
            const line = await this._chainedPartyFundLine(thread, payoutOccurrenceId, fundAmount, { requesterId, kind: 'party-fund-job-cut', targetActorId: targetActor.id });
            if (!line.success) throw new Error(`Party Fund share not applied: ${line.error}`);
          } else {
            await this._legacyFundShare(thread, payoutOccurrenceId, 'job-cut', fundAmount, { type: 'job-cut', amount: fundAmount, percent: pct, threadId: thread.id, targetActorId: targetActor.id, requesterId });
          }
        }
        if (playerAmount > 0) {
          const credit = await TransactionEngine.executeCreditAdjustment({
            actor: targetActor,
            amount: playerAmount,
            reason: 'Holonet job payout',
            transactionContext: 'holonet-job-payout',
            idempotencyKey: this._payoutIdempotencyKey(thread, payoutOccurrenceId, `actor:${targetActor.id}`),
            audit: { source: 'holonet-job-payout', threadId: thread.id, requesterId, payoutOccurrenceId }
          }, { source: 'HolonetMessengerService.atomicJobCreditPayout', validate: true, rederive: true });
          if (!credit?.success) throw new Error(credit?.error || 'Holonet job payout failed');
        }
        return { success: true, playerAmount, fundAmount };
      }
    });
    if (!atomic?.success) return false;
    await this._markPayoutOccurrenceSettled(thread, payoutOccurrenceId);

    const cutText = fundAmount > 0 ? ` ${formatCredits(fundAmount)} was routed to the Party Fund.` : '';
    await this._publishReceiptMessage(thread, { title: 'Job Payout Receipt', eventType: 'job-payout-receipt', amount: playerAmount, lines: [`To: ${targetActor.name}`, cutText.trim()].filter(Boolean) });
    await this._publishSystemMessage(thread, `Job Board paid ${formatCredits(playerAmount)} to ${targetActor.name}.${cutText}`, {
      eventType: 'job-payout',
      amount: playerAmount,
      partyFundCut: fundAmount,
      toActorId: targetActor.id,
      requesterId,
      senderRecipientId
    });
    return true;
  }


  static async _gmDistributeJobCredits({ thread, amount = 0, payoutMode = 'single', recipientId = '', recipientIds = [], partyFundCutPercent = 0, requesterId = null, senderRecipientId = null, payoutOccurrenceId = null } = {}) {
    const value = parsePositiveCredits(amount);
    if (!value) return false;
    if (this._payoutOccurrenceSettled(thread, payoutOccurrenceId)) return true; // already paid for this authorized occurrence
    const mode = String(payoutMode || 'single');
    const requester = requesterId ? game.users?.get(requesterId) : game.user;
    const requesterIsGm = HolonetMessengerService._isRequesterGm(requesterId);
    if (!requesterIsGm) return false;

    const actorTargets = safeArray(thread?.participants)
      .filter(recipient => !String(recipient?.id || '').startsWith('gm:'))
      .filter(recipient => recipient?.actorId)
      .filter(recipient => !safeArray(recipientIds).length || safeArray(recipientIds).includes(recipient.id))
      .map(recipient => ({ recipient, actor: game.actors?.get(recipient.actorId) }))
      .filter(row => row.actor);

    if (mode === 'partyFund') {
      return this._gmAtomicJobCreditPayout({ thread, amount: value, recipientId: PARTY_FUND_RECIPIENT_ID, requesterId, senderRecipientId, partyFundCutPercent: 0, payoutOccurrenceId });
    }

    if (mode === 'single') {
      return this._gmTransferCredits({ thread, amount: value, recipientId, requesterId, senderRecipientId, asJobPayout: true, partyFundCutPercent, payoutOccurrenceId });
    }

    if (!actorTargets.length) return false;
    const fundBefore = getPartyFundBalance();
    let fundAmount = 0;
    let perActorAmount = value;
    if (mode === 'splitEvenly') {
      perActorAmount = Math.floor(value / actorTargets.length);
    } else if (mode === 'splitWithPartyCut') {
      const pct = isPartyFundEnabled() ? Math.max(0, Math.min(100, Math.floor(Number(partyFundCutPercent) || 0))) : 0;
      fundAmount = Math.floor(value * pct / 100);
      perActorAmount = Math.floor((value - fundAmount) / actorTargets.length);
    } else if (mode === 'eachFull') {
      perActorAmount = value;
    } else {
      return false;
    }

    if (perActorAmount <= 0 && fundAmount <= 0) return false;
    const actors = actorTargets.map(row => row.actor);
    const atomic = await this._executeAtomicJobRewardSettlement({
      thread,
      actors,
      context: { rewardType: 'credits', payoutMode: mode, amount: value, perActorAmount, fundAmount, recipientCount: actors.length, requesterId },
      operation: async () => {
        const failedLines = [];
        if (fundAmount > 0) {
          if (settlementChainSettingOn()) {
            const line = await this._chainedPartyFundLine(thread, payoutOccurrenceId, fundAmount, { requesterId, kind: 'party-fund-job-cut' });
            if (!line.success) failedLines.push(`Party Fund: ${line.error}`);
          } else {
            await this._legacyFundShare(thread, payoutOccurrenceId, 'job-cut', fundAmount, { type: 'job-cut', amount: fundAmount, percent: Math.max(0, Math.min(100, Math.floor(Number(partyFundCutPercent) || 0))), threadId: thread.id, requesterId, payoutMode: mode });
          }
        }
        if (perActorAmount > 0) {
          for (const actor of actors) {
            const credit = await TransactionEngine.executeCreditAdjustment({
              actor,
              amount: perActorAmount,
              reason: 'Holonet job payout',
              transactionContext: 'holonet-job-payout',
              idempotencyKey: this._payoutIdempotencyKey(thread, payoutOccurrenceId, `actor:${actor.id}`),
              audit: { source: 'holonet-job-payout', threadId: thread.id, requesterId, payoutMode: mode, payoutOccurrenceId }
            }, { source: 'HolonetMessengerService.distributeJobCredits', validate: true, rederive: true });
            if (!credit?.success) {
              if (!settlementChainSettingOn()) throw new Error(credit?.error || `Holonet job payout failed for ${actor.name}`);
              failedLines.push(`${actor.name}: ${credit?.error || 'not applied'}`); // chained: every line is independent; keep going so one failure does not strand the rest
            }
          }
        }
        if (failedLines.length) throw new Error(`not every recipient was paid (${failedLines.join('; ')})`);
        return { success: true, actors: actors.length, perActorAmount, fundAmount };
      }
    });
    if (!atomic?.success) return false;
    await this._markPayoutOccurrenceSettled(thread, payoutOccurrenceId);

    await this._recordJobRewardSettlement(thread, { type: 'credits', amount: value, payoutMode: mode, perActorAmount, partyFundCut: fundAmount, recipientActorIds: actors.map(actor => actor.id), requesterId });

    const targetNames = actors.map(actor => actor.name).join(', ');
    const fundText = fundAmount > 0 ? ` ${formatCredits(fundAmount)} was routed to the Party Fund.` : '';
    await this._publishReceiptMessage(thread, {
      title: 'Job Payout Receipt',
      eventType: 'job-payout-receipt',
      amount: perActorAmount,
      lines: [`Mode: ${mode}`, `Recipients: ${targetNames}`, perActorAmount > 0 ? `Each: ${formatCredits(perActorAmount)}` : '', fundText.trim()].filter(Boolean)
    });
    await this._publishSystemMessage(thread, `Job Board distributed ${formatCredits(value)} using ${mode}.${perActorAmount > 0 ? ` ${actors.length} recipient(s) received ${formatCredits(perActorAmount)} each.` : ''}${fundText}`, {
      eventType: 'job-payout-distribution',
      amount: value,
      payoutMode: mode,
      perActorAmount,
      partyFundCut: fundAmount,
      recipientActorIds: actors.map(actor => actor.id),
      requesterId,
      senderRecipientId
    });
    return true;
  }

  /** WP-23: a Party Fund credit as one settlement-chain line (an ordinary slot record; the balance is derived from the journal). The line id is stable per payout occurrence, so a retry never pays the fund twice. */
  static async _chainedPartyFundLine(thread, occurrenceId, amount, { requesterId = null, kind = 'party-fund-line', targetActorId = null } = {}) {
    const operationId = this._payoutIdempotencyKey(thread, occurrenceId, `party-fund:${kind}`) ?? `holonet-job-payout:${thread?.id ?? 'thread'}:${foundry.utils.randomID(12)}:party-fund:${kind}`;
    const r = await TransactionEngine.executeSettlementOperation({
      operationId, actorId: 'party-fund', pool: 'credits', kind: 'DELTA', amount, reason: 'Holonet job Party Fund share', source: 'HolonetMessengerService.partyFundLine',
      linksTo: { jobId: thread?.id ?? null, kind, targetActorId }, audit: { context: 'holonet-job-payout', requesterId }
    });
    if (r?.status === 'APPLIED') return { success: true, after: r.after };
    if (r?.status === 'DUPLICATE') return { success: true, after: r.result?.after ?? null, duplicate: true };
    return { success: false, error: r?.error ?? r?.message ?? r?.status ?? 'not applied' };
  }

  static _resolveJobActorTargets(thread, recipientIds = []) {
    const allowedIds = safeArray(recipientIds).map(String).filter(Boolean);
    const restrict = allowedIds.length > 0;
    const rows = safeArray(thread?.participants)
      .filter(recipient => !String(recipient?.id || '').startsWith('gm:'))
      .filter(recipient => recipient?.actorId)
      .filter(recipient => !restrict || allowedIds.includes(recipient.id))
      .map(recipient => ({ recipient, actor: game.actors?.get(recipient.actorId) }))
      .filter(row => row.actor);
    return Array.from(new Map(rows.map(row => [row.actor.id, row])).values());
  }

  static async _gmDistributeJobXp({ thread, amount = 0, payoutMode = 'single', recipientId = '', recipientIds = [], requesterId = null, senderRecipientId = null, payoutOccurrenceId = null } = {}) {
    const value = Math.max(0, Math.floor(Number(amount) || 0));
    if (!value) return false;
    if (this._payoutOccurrenceSettled(thread, payoutOccurrenceId)) return true; // this entitlement already paid: a repeat is a no-op
    const requester = requesterId ? game.users?.get(requesterId) : game.user;
    const requesterIsGm = HolonetMessengerService._isRequesterGm(requesterId);
    if (!requesterIsGm) return false;

    const mode = String(payoutMode || 'single');
    let targetRows = [];
    let perActorAmount = value;
    if (mode === 'single') {
      const recipient = this._recipientFromStableId(recipientId);
      const actor = recipient?.actorId ? game.actors?.get(recipient.actorId) : null;
      if (!actor) return false;
      targetRows = [{ recipient, actor }];
    } else {
      targetRows = this._resolveJobActorTargets(thread, recipientIds);
      if (!targetRows.length) return false;
      if (mode === 'splitEvenly') perActorAmount = Math.floor(value / targetRows.length);
      else if (mode === 'eachFull') perActorAmount = value;
      else return false;
    }
    if (perActorAmount <= 0) return false;

    const actors = targetRows.map(row => row.actor);
    const awardedActors = []; // actors whose XP was actually applied now; a duplicate stopped by the idempotency marker is not an award
    const atomic = await this._executeAtomicJobRewardSettlement({
      thread,
      actors,
      context: { rewardType: 'xp', payoutMode: mode, amount: value, perActorAmount, recipientCount: actors.length, requesterId },
      operation: async () => {
        const failedLines = [];
        for (const actor of actors) {
          const result = await applyXP(actor, perActorAmount, { idempotencyKey: payoutOccurrenceId ? this._payoutIdempotencyKey(thread, payoutOccurrenceId, `actor:${actor.id}`) : null });
          if (!result) {
            if (!settlementChainSettingOn()) throw new Error(`XP payout failed for ${actor.name}`);
            failedLines.push(actor.name); // chained: independent lines; the failed recipients are retried by repeating the same payout
            continue;
          }
          if (result.applied !== false) awardedActors.push(actor);
        }
        if (failedLines.length) throw new Error(`XP was not applied for: ${failedLines.join(', ')}`);
        return { success: true, actors: actors.length, perActorAmount };
      }
    });
    if (!atomic?.success) return false;

    await this._markPayoutOccurrenceSettled(thread, payoutOccurrenceId);
    if (!awardedActors.length) {
      // Every recipient already carries this entitlement's XP marker: nothing was applied, so no award record, receipt or message is issued.
      ui.notifications?.warn?.('Duplicate XP award not applied: every recipient already received this job\'s XP.');
      return true;
    }
    await this._recordJobRewardSettlement(thread, { type: 'xp', amount: value, payoutMode: mode, perActorAmount, recipientActorIds: awardedActors.map(actor => actor.id), requesterId });

    const targetNames = awardedActors.map(actor => actor.name).join(', ');
    await this._publishReceiptMessage(thread, {
      title: 'Job XP Receipt',
      eventType: 'job-xp-receipt',
      amount: perActorAmount,
      lines: [`Mode: ${mode}`, `Recipients: ${targetNames}`, `Each: ${perActorAmount.toLocaleString()} XP`]
    });
    await this._publishSystemMessage(thread, `Job Board awarded ${perActorAmount.toLocaleString()} XP to ${awardedActors.length} recipient(s).`, {
      eventType: 'job-xp-payout',
      amount: value,
      payoutMode: mode,
      perActorAmount,
      recipientActorIds: awardedActors.map(actor => actor.id),
      requesterId,
      senderRecipientId
    });
    return true;
  }

  static async _resolveJobItemGrantDocuments({ thread, itemUuids = [], requesterId = null, source = 'holonet-job-item-payout' } = {}) {
    const createData = [];
    const createdNames = [];
    const errors = [];
    for (const uuid of safeArray(itemUuids).map(String).filter(Boolean)) {
      try {
        const item = await fromUuid(uuid);
        if (!item) {
          errors.push(`Item could not be resolved: ${uuid}`);
          continue;
        }
        const data = item.toObject ? item.toObject() : foundry.utils.deepClone(item);
        delete data._id;
        data.flags ??= {};
        data.flags['foundryvtt-swse'] ??= {};
        data.flags['foundryvtt-swse'].holonetGrant = { source, threadId: thread?.id ?? null, uuid, grantedAt: nowIso(), requesterId };
        createData.push(data);
        createdNames.push(item.name || data.name || 'Item');
      } catch (err) {
        errors.push(`Item grant resolution failed for ${uuid}: ${err?.message || err}`);
        console.warn('[Holonet] Failed resolving item grant', uuid, err);
      }
    }
    return { createData, createdNames, errors };
  }

  static async _gmAwardJobItems({ thread, recipientId, recipientIds = [], itemUuids = [], distributionMode = 'single-copy', requesterId = null, senderRecipientId = null } = {}) {
    const requestedUuids = safeArray(itemUuids).map(String).filter(Boolean);
    if (!requestedUuids.length) return false;
    const mode = String(distributionMode || 'single-copy');
    const resolved = await this._resolveJobItemGrantDocuments({ thread, itemUuids: requestedUuids, requesterId, source: 'holonet-job-item-payout' });
    if (!resolved.createData.length || resolved.errors.length) {
      await this._publishSystemMessage(thread, `Job item payout failed: ${resolved.errors.join('; ') || 'No item rewards could be resolved.'}`, { eventType: 'job-item-payout-failed', errors: resolved.errors });
      return false;
    }

    let targetRows = [];
    let plans = [];
    if (mode === 'single-copy') {
      const recipient = this._recipientFromStableId(recipientId);
      const actor = recipient?.actorId ? game.actors?.get(recipient.actorId) : null;
      if (!actor) return false;
      targetRows = [{ recipient, actor }];
      plans = [{ actor, items: resolved.createData.map(item => foundry.utils.deepClone(item)), names: resolved.createdNames.slice() }];
    } else {
      targetRows = this._resolveJobActorTargets(thread, recipientIds);
      if (!targetRows.length) return false;
      if (mode === 'all-selected') {
        plans = targetRows.map(({ actor }) => ({
          actor,
          items: resolved.createData.map(item => foundry.utils.deepClone(item)),
          names: resolved.createdNames.slice()
        }));
      } else if (mode === 'round-robin-unique') {
        if (resolved.createData.length < targetRows.length) {
          await this._publishSystemMessage(thread, `Job item payout failed: ${resolved.createData.length} unique item(s) cannot cover ${targetRows.length} recipient(s).`, { eventType: 'job-item-payout-failed', itemCount: resolved.createData.length, recipientCount: targetRows.length });
          return false;
        }
        plans = targetRows.map(({ actor }, index) => ({
          actor,
          items: [foundry.utils.deepClone(resolved.createData[index])],
          names: [resolved.createdNames[index]]
        }));
      } else {
        return false;
      }
    }

    const actors = plans.map(plan => plan.actor);
    // FC-063: an item reward is delivered once per recipient and item (the identity is the job, the recipient and the item), never once per click.
    // Items are not settlement-chain entries, so one executor is required whether or not the switch is on.
    if (!this._legacyPayoutExecutorAllowed({ always: true })) return false;
    const grantKeys = plans.flatMap((plan, index) => {
      const uuids = mode === 'round-robin-unique' && requestedUuids.length === plans.length ? [requestedUuids[index]] : requestedUuids;
      return uuids.map(uuid => `${plan.actor.id}:${uuid}`);
    });
    const already = this._jobItemGrantKeys(thread);
    const repeated = grantKeys.filter(key => already.has(key));
    if (repeated.length) {
      ui.notifications?.warn?.('This job\'s item reward was already awarded to that recipient and cannot be awarded again. Nothing was delivered.');
      return false;
    }
    const claimKey = `${thread?.id}:items`;
    if (JOB_REWARD_CLAIMS_IN_FLIGHT.has(claimKey)) { ui.notifications?.warn?.('This job\'s item award is already in progress.'); return false; }
    JOB_REWARD_CLAIMS_IN_FLIGHT.add(claimKey);
    try {
    const atomic = await this._executeAtomicJobRewardSettlement({
      thread,
      actors,
      context: { rewardType: 'items', distributionMode: mode, itemCount: resolved.createData.length, recipientCount: actors.length, requesterId },
      operation: async () => {
        for (const plan of plans) {
          if (!plan.items.length) continue;
          await ActorEngine.createEmbeddedDocuments(plan.actor, 'Item', plan.items, { source: 'holonet-job-item-payout' });
        }
        return { success: true, actors: actors.length, items: plans.reduce((sum, plan) => sum + plan.items.length, 0) };
      }
    });
    if (!atomic?.success) return false;

    await this._recordJobRewardSettlement(thread, { type: 'items', itemUuids: requestedUuids, distributionMode: mode, recipientActorIds: actors.map(actor => actor.id), itemNames: resolved.createdNames, itemGrantKeys: grantKeys, requesterId });

    const summaryLines = plans.map(plan => `${plan.actor.name}: ${plan.names.join(', ')}`);
    await this._publishReceiptMessage(thread, {
      title: 'Job Item Delivery Receipt',
      eventType: 'job-item-payout',
      lines: [`Mode: ${mode}`, ...summaryLines]
    });
    await this._publishSystemMessage(thread, `Job Board delivered item rewards to ${actors.length} recipient(s).`, {
      eventType: 'job-item-payout',
      distributionMode: mode,
      recipientActorIds: actors.map(actor => actor.id),
      itemNames: resolved.createdNames,
      requesterId,
      senderRecipientId
    });
    return true;
    } finally { JOB_REWARD_CLAIMS_IN_FLIGHT.delete(claimKey); }
  }


  static async _gmAwardJobAssetAccess({ thread, assetActorId = '', recipientIds = [], primaryActorId = '', requesterId = null, senderRecipientId = null } = {}) {
    const requester = requesterId ? game.users?.get(requesterId) : game.user;
    const requesterIsGm = HolonetMessengerService._isRequesterGm(requesterId);
    if (!requesterIsGm) return false;

    const cleanAssetId = String(assetActorId || '').replace(/^Actor\./, '').trim();
    const assetActor = cleanAssetId ? game.actors?.get?.(cleanAssetId) : null;
    if (!assetActor || !AssetGrantService.isGrantableAsset(assetActor)) {
      await this._publishSystemMessage(thread, 'Job asset reward failed: select one droid or ship/vehicle actor to grant.', { eventType: 'job-asset-payout-failed', assetActorId: cleanAssetId });
      return false;
    }

    const targetRows = this._resolveJobActorTargets(thread, recipientIds);
    if (!targetRows.length) {
      await this._publishSystemMessage(thread, 'Job asset reward failed: no valid actor recipients were selected.', { eventType: 'job-asset-payout-failed', assetActorId: cleanAssetId });
      return false;
    }

    const recipients = targetRows.map(row => row.actor);
    const primaryOwnerActor = recipients.find(actor => actor.id === primaryActorId) ?? recipients[0];
    const actors = [assetActor, ...recipients];

    const atomic = await this._executeAtomicJobRewardSettlement({
      thread,
      actors,
      context: {
        rewardType: 'asset-access',
        assetActorId: assetActor.id,
        assetName: assetActor.name,
        recipientActorIds: recipients.map(actor => actor.id),
        requesterId
      },
      operation: async () => AssetGrantService.grantAssetAccess({
        assetActor,
        recipientActors: recipients,
        primaryOwnerActor,
        shared: recipients.length > 1,
        grantSource: 'job-board-reward',
        sourceThreadId: thread?.id ?? null,
        requesterId,
        notes: `Granted as a Job Board reward${thread?.title ? ` for ${thread.title}` : ''}.`
      })
    });
    if (!atomic?.success) return false;

    await this._recordJobRewardSettlement(thread, { type: 'assets', assetActorIds: [assetActor.id], assetName: assetActor.name, recipientActorIds: recipients.map(actor => actor.id), primaryOwnerActorId: primaryOwnerActor?.id ?? null, requesterId });

    const targetNames = recipients.map(actor => actor.name).join(', ');
    await this._publishReceiptMessage(thread, {
      title: 'Job Asset Reward Receipt',
      eventType: 'job-asset-payout-receipt',
      lines: [
        `Asset: ${assetActor.name}`,
        `Access granted to: ${targetNames}`,
        `Primary owner: ${primaryOwnerActor?.name || recipients[0]?.name || 'None'}`
      ]
    });
    await this._publishSystemMessage(thread, `Job Board granted shared access to ${assetActor.name} for ${recipients.length} actor(s).`, {
      eventType: 'job-asset-payout',
      assetActorId: assetActor.id,
      assetName: assetActor.name,
      recipientActorIds: recipients.map(actor => actor.id),
      primaryOwnerActorId: primaryOwnerActor?.id ?? null,
      requesterId,
      senderRecipientId
    });
    return true;
  }

  static async _gmTransferCredits({ actorId, thread, amount, recipientId, requesterId = null, senderRecipientId = null, asJobPayout = false, partyFundCutPercent = null, payoutOccurrenceId = null } = {}) {
    const value = parsePositiveCredits(amount);
    if (!value) return false;
    const recipient = recipientId === PARTY_FUND_RECIPIENT_ID ? null : this._recipientFromStableId(recipientId);
    const targetActor = recipient?.actorId ? game.actors?.get(recipient.actorId) : null;
    const requester = requesterId ? game.users?.get(requesterId) : game.user;
    const requesterIsGm = HolonetMessengerService._isRequesterGm(requesterId);

    if (asJobPayout && requesterIsGm) {
      return this._gmAtomicJobCreditPayout({ thread, amount: value, recipientId, targetActor, requesterId, senderRecipientId, partyFundCutPercent, payoutOccurrenceId });
    }

    if (recipientId === PARTY_FUND_RECIPIENT_ID) {
      if (!requesterIsGm) return this._gmContributeToPartyFund({ actorId, thread, amount: value, requesterId, senderRecipientId });
      if (settlementChainSettingOn()) {
        // a job payout to the fund is a chain line (stable per occurrence); a plain GM deposit has no occurrence id, so it is refused while gated rather than risk a double click paying twice
        if (asJobPayout) return this._gmAtomicJobCreditPayout({ thread, amount: value, recipientId: PARTY_FUND_RECIPIENT_ID, requesterId, senderRecipientId, partyFundCutPercent: 0, payoutOccurrenceId });
        return !(await this._refuseLegacyPartyFundWhileGated(thread, 'Party Fund deposit'));
      }
      const before = getPartyFundBalance();
      await setPartyFundBalance(before + value);
      await appendPartyFundLedger({ type: asJobPayout ? 'job-payout-to-fund' : 'gm-deposit', amount: value, threadId: thread.id, requesterId });
      await this._publishSystemMessage(thread, `Party Fund received ${formatCredits(value)} from ${asJobPayout ? 'Job Board' : 'GM Ledger'}. New balance: ${formatCredits(before + value)}.`, { eventType: 'party-fund-credit', amount: value });
      return true;
    }

    if (!targetActor) return false;
    if (requesterIsGm) {
      let playerAmount = value;
      let fundAmount = 0;
      if (asJobPayout && isPartyFundEnabled()) {
        const pct = partyFundCutPercent == null ? getPartyFundDefaultCutPercent() : Math.max(0, Math.min(100, Math.floor(Number(partyFundCutPercent) || 0)));
        fundAmount = Math.floor(value * pct / 100);
        playerAmount = value - fundAmount;
        if (fundAmount > 0) {
          const before = getPartyFundBalance();
          await setPartyFundBalance(before + fundAmount);
          await appendPartyFundLedger({ type: 'job-cut', amount: fundAmount, percent: pct, threadId: thread.id, targetActorId: targetActor.id, requesterId });
        }
      }
      if (playerAmount > 0) {
        const credit = await TransactionEngine.executeCreditAdjustment({
          actor: targetActor,
          amount: playerAmount,
          reason: asJobPayout ? 'Holonet job payout' : 'Holonet GM credit grant',
          transactionContext: asJobPayout ? 'holonet-job-payout' : 'holonet-gm-grant',
          audit: { source: asJobPayout ? 'holonet-job-payout' : 'holonet-gm-grant', threadId: thread.id, requesterId }
        }, { source: 'HolonetMessengerService.gmTransferCredits', validate: true, rederive: true });
        if (!credit.success) throw new Error(credit.error || 'Holonet credit grant failed');
      }
      const cutText = fundAmount > 0 ? ` ${formatCredits(fundAmount)} was routed to the Party Fund.` : '';
      await this._publishReceiptMessage(thread, { title: asJobPayout ? 'Job Payout Receipt' : 'GM Credit Receipt', eventType: asJobPayout ? 'job-payout-receipt' : 'gm-credit-receipt', amount: playerAmount, lines: [`To: ${targetActor.name}`, cutText.trim()].filter(Boolean) });
      await this._publishSystemMessage(thread, `${asJobPayout ? 'Job Board' : 'GM Ledger'} paid ${formatCredits(playerAmount)} to ${targetActor.name}.${cutText}`, {
        eventType: asJobPayout ? 'job-payout' : 'gm-credit-grant',
        amount: playerAmount,
        partyFundCut: fundAmount,
        toActorId: targetActor.id,
        requesterId,
        senderRecipientId
      });
      return true;
    }

    // Non-GM direct transfer requests should be offers, not immediate mutations.
    return this._gmOfferCreditTransfer({ actorId, threadId: thread.id, recipientId, amount: value, requesterId, senderRecipientId });
  }

  static _getTradeTransferFromMessage(message = {}) {
    const meta = message?.metadata ?? {};
    if (meta.creditTransfer) return { type: 'credit', key: 'creditTransfer', transfer: meta.creditTransfer };
    if (meta.itemTransfer) return { type: 'item', key: 'itemTransfer', transfer: meta.itemTransfer };
    if (meta.assetTransfer) return { type: 'asset', key: 'assetTransfer', transfer: meta.assetTransfer };
    return null;
  }

  static async _gmOverrideTradeConsoleState({ thread, recordId, action, memo = '', requesterId = null, senderRecipientId = null, requestId = null } = {}) {
    // GM authority is derived only from the looked-up requesting user — never
    // from the client-supplied senderRecipientId 'gm:' prefix.
    if (!recordId || !HolonetMessengerService._isRequesterGm(requesterId)) return false;
    const message = await HolonetStorage.getRecord(recordId);
    const trade = this._getTradeTransferFromMessage(message);
    if (!message || !trade?.transfer) return false;
    const { type, transfer } = trade;
    const currentStatus = String(transfer.status || 'pendingRecipient');
    const note = String(memo || '').trim();
    const now = nowIso();
    const userId = requesterId || game.user?.id || null;

    this._tradeLifecycleLog('warn', 'GM trade console override requested.', transfer, {
      phase: 'gm-console.override.requested',
      threadId: thread?.id ?? null,
      action,
      currentStatus,
      notePresent: Boolean(note),
      requestId
    });

    if (action === 'gm-archive-trade') {
      transfer.gmArchived = true;
      transfer.tradeConsoleArchived = true;
      transfer.tradeConsoleArchivedAt = now;
      transfer.tradeConsoleArchivedBy = userId;
      await HolonetStorage.saveRecord(message);
      await this._publishSystemMessage(thread, `GM archived ${type} trade diagnostic ${transfer.id || recordId} from the Trade Console.`, { eventType: 'trade-console-archived', transferId: transfer.id, recordId });
      return true;
    }

    if (action === 'gm-unarchive-trade') {
      transfer.gmArchived = false;
      transfer.tradeConsoleArchived = false;
      transfer.tradeConsoleRestoredAt = now;
      transfer.tradeConsoleRestoredBy = userId;
      await HolonetStorage.saveRecord(message);
      await this._publishSystemMessage(thread, `GM restored ${type} trade diagnostic ${transfer.id || recordId} to the Trade Console.`, { eventType: 'trade-console-unarchived', transferId: transfer.id, recordId });
      return true;
    }

    if (action === 'gm-fail-trade') {
      if (['complete', 'cancelled', 'declined'].includes(currentStatus)) return false;
      transfer.status = 'failed';
      transfer.failureReason = note || 'Marked failed by GM from the Trade Console.';
      transfer.resolvedAt = now;
      transfer.resolvedBy = senderRecipientId || currentRecipientId();
      transfer.tradeConsoleOverride = { action, at: now, by: userId, previousStatus: currentStatus, note: transfer.failureReason };
      await HolonetStorage.saveRecord(message);
      await this._publishSystemMessage(thread, `GM marked ${type} trade ${transfer.id || recordId} failed: ${transfer.failureReason}`, { eventType: 'trade-console-force-failed', transferId: transfer.id, recordId, previousStatus: currentStatus });
      return true;
    }

    if (action === 'gm-reopen-trade') {
      if (currentStatus !== 'failed') return false;
      const nextStatus = transfer.approvalRequired ? 'pendingGm' : 'pendingRecipient';
      transfer.status = nextStatus;
      transfer.reopenedAt = now;
      transfer.reopenedBy = userId;
      transfer.previousFailureReason = transfer.failureReason ?? null;
      transfer.failureReason = null;
      transfer.resolvedAt = null;
      transfer.resolvedBy = null;
      transfer.tradeConsoleOverride = { action, at: now, by: userId, previousStatus: currentStatus, nextStatus, note };
      await HolonetStorage.saveRecord(message);
      await this._publishSystemMessage(thread, `GM reopened ${type} trade ${transfer.id || recordId} as ${transferStatusLabel(nextStatus)}${note ? `: ${note}` : ''}.`, { eventType: 'trade-console-reopened', transferId: transfer.id, recordId, previousStatus: currentStatus, nextStatus });
      return true;
    }

    if (action === 'gm-mark-trade-reconciled') {
      if (currentStatus !== 'failed') return false;
      transfer.tradeConsoleReconciled = true;
      transfer.manualReconciliationStatus = 'reconciled';
      transfer.manualReconciledAt = now;
      transfer.manualReconciledBy = userId;
      transfer.manualReconciliationNote = note;
      transfer.rollbackOk = transfer.rollbackOk ?? true;
      transfer.tradeConsoleOverride = { action, at: now, by: userId, previousStatus: currentStatus, note };
      await HolonetStorage.saveRecord(message);
      await this._publishSystemMessage(thread, `GM marked ${type} trade ${transfer.id || recordId} manually reconciled${note ? `: ${note}` : ''}.`, { eventType: 'trade-console-reconciled', transferId: transfer.id, recordId, previousStatus: currentStatus, note });
      return true;
    }

    return false;
  }

  static async _gmResolveCreditTransfer({ thread, recordId, action, actorId = null, requesterId = null, senderRecipientId = null, requestId = null } = {}) {
    if (!recordId) return false;
    const message = await HolonetStorage.getRecord(recordId);
    const transfer = message?.metadata?.creditTransfer;
    if (!message || !transfer) return false;
    const requester = requesterId ? game.users?.get(requesterId) : game.user;
    const requesterIsGm = HolonetMessengerService._isRequesterGm(requesterId);
    const currentId = senderRecipientId || currentRecipientId();

    if (['complete', 'declined', 'cancelled', 'failed', 'indeterminate'].includes(transfer.status)) return false;

    if (action === 'decline-transfer') {
      if (!requesterIsGm && currentId !== transfer.toRecipientId) return false;
      transfer.status = 'declined';
      transfer.resolvedAt = nowIso();
      transfer.resolvedBy = currentId;
      await HolonetStorage.saveRecord(message);
      await this._publishSystemMessage(thread, `${transfer.toLabel} declined ${formatCredits(transfer.amount)} from ${transfer.fromLabel}.`, { eventType: 'credit-transfer-declined', transferId: transfer.id });
      return true;
    }

    if (action === 'cancel-transfer') {
      if (!requesterIsGm && currentId !== transfer.fromRecipientId) return false;
      transfer.status = 'cancelled';
      transfer.resolvedAt = nowIso();
      transfer.resolvedBy = currentId;
      await HolonetStorage.saveRecord(message);
      await this._publishSystemMessage(thread, `${transfer.fromLabel} cancelled a ${formatCredits(transfer.amount)} credit transfer.`, { eventType: 'credit-transfer-cancelled', transferId: transfer.id });
      return true;
    }

    if (action === 'accept-transfer') {
      if (!requesterIsGm && currentId !== transfer.toRecipientId) return false;
      if (transfer.approvalRequired && !requesterIsGm) {
        transfer.status = 'pendingGm';
        transfer.acceptedAt = nowIso();
        transfer.acceptedBy = currentId;
        await HolonetStorage.saveRecord(message);
        await this._publishSystemMessage(thread, `${transfer.toLabel} accepted ${formatCredits(transfer.amount)} from ${transfer.fromLabel}. Awaiting GM approval.`, { eventType: 'credit-transfer-pending-gm', transferId: transfer.id });
        return true;
      }
    } else if (action === 'approve-transfer') {
      if (!requesterIsGm) return false;
    } else {
      return false;
    }

    const result = await this._executeCreditTransfer({ thread, message, transfer, requesterId, senderRecipientId });
    await HolonetStorage.saveRecord(message);
    return result;
  }

  static async _executeCreditTransfer({ thread, message, transfer, requesterId = null, senderRecipientId = null } = {}) {
    const value = parsePositiveCredits(transfer.amount);
    if (!value) return false;
    const targetActor = transfer.toActorId ? game.actors?.get(transfer.toActorId) : null;
    if (!targetActor) return false;

    try {
      if (transfer.kind === 'gmGrant') {
        const grant = await TransactionEngine.executeCreditAdjustment({
          actor: targetActor,
          amount: value,
          reason: 'Holonet GM credit grant',
          transactionContext: 'holonet-gm-grant',
          audit: { source: 'holonet-transfer', threadId: thread.id, requesterId, transferId: transfer.id }
        }, { source: 'HolonetMessengerService.creditTransferGrant', validate: true, rederive: true });
        if (!grant.success) throw Object.assign(new Error(grant.error || 'Credit grant failed'), { creditMovement: grant });
      } else {
        const fromActor = transfer.fromActorId ? game.actors?.get(transfer.fromActorId) : null;
        if (!fromActor) throw new Error('Sender actor not found');
        const moved = await TransactionEngine.executeCreditTransfer({
          fromActor,
          toActor: targetActor,
          amount: value,
          reason: 'Holonet credit transfer',
          transactionContext: 'holonet-credit-transfer',
          audit: { source: 'holonet-transfer', threadId: thread.id, requesterId, transferId: transfer.id }
        }, { source: 'HolonetMessengerService.creditTransfer', validate: true, rederive: true });
        if (!moved.success) throw Object.assign(new Error(moved.error || 'Credit transfer failed'), { creditMovement: moved });
      }
      transfer.status = 'complete';
      transfer.resolvedAt = nowIso();
      transfer.resolvedBy = senderRecipientId || currentRecipientId();
      await this._publishSystemMessage(thread, `${transfer.fromLabel} transferred ${formatCredits(value)} to ${targetActor.name}.`, { eventType: 'credit-transfer-complete', transferId: transfer.id, amount: value });
      await this._publishReceiptMessage(thread, { title: 'Credit Transfer Receipt', eventType: 'credit-transfer-receipt', amount: value, lines: [`From: ${transfer.fromLabel}`, `To: ${targetActor.name}`] });
      return true;
    } catch (err) {
      // TI4-C0/G16: keep the engine's evidence; an unresolved movement is 'indeterminate' (terminal, GM review), never 'failed'.
      const evidence = err?.creditMovement ? creditMovementEvidence(err.creditMovement) : null;
      if (evidence) transfer.transferEvidence = evidence;
      transfer.failureReason = err.message;
      transfer.resolvedAt = nowIso();
      if (evidence?.outcome === 'INDETERMINATE') {
        transfer.status = 'indeterminate';
        await this._publishSystemMessage(thread, `Credit transfer could not be reconciled and needs GM review (credits may have moved or been charged without completing): ${err.message}`, { eventType: 'credit-transfer-indeterminate', transferId: transfer.id });
        return false;
      }
      transfer.status = 'failed';
      await this._publishSystemMessage(thread, `Credit transfer failed: ${err.message}`, { eventType: 'credit-transfer-failed', transferId: transfer.id });
      return false;
    }
  }

  /**
   * TI4-C0/G26 — publish a Party Fund notice without letting a publication failure change the credit outcome. The notice is best-effort: if it cannot be
   * published the failure is logged and the (already decided) boolean outcome is still returned — an unresolved or committed credit movement must never
   * surface as a thrown ordinary failure.
   */
  static async _notifyPartyFund(thread, body, meta) {
    try {
      await this._publishSystemMessage(thread, body, meta);
    } catch (publishErr) {
      SWSELogger.error(`[Holonet] Party Fund notice could not be published (${meta?.eventType ?? 'notice'}): ${body}`, publishErr);
    }
  }

  /**
   * WP-23: with the settlement test gate on, the Party Fund's authority is the settlement journal. A legacy fund write (a player contribution, a GM charge or payment, a GM deposit)
   * would move credits without a chain entry, so the derived balance would ignore it. Refuse whole, with a clear message; nothing moves. Player requests are not accepted until WP-41.
   */
  static async _refuseLegacyPartyFundWhileGated(thread, what) {
    if (!settlementChainSettingOn()) return false;
    const message = `${what} refused: the settlement test gate is on and the Party Fund balance is derived from the settlement journal, so this legacy fund write is blocked. Nothing moved. Job payouts to the fund are recorded through the journal; turn the gate off to use this action.`;
    ui.notifications?.warn?.(message);
    if (thread) await this._publishSystemMessage(thread, message, { eventType: 'party-fund-legacy-refused' });
    return true;
  }

  // ---- WP-23: GM-authorized supplemental awards, audited corrections and legacy reconciliation (all gated; none changes the original settlement) ----
  static _jobActionActor(recipientId) {
    const recipient = this._recipientFromStableId(recipientId);
    return recipient?.actorId ? game.actors?.get(recipient.actorId) : null;
  }

  static async _jobActionNotify(thread, message, eventType) {
    ui.notifications?.warn?.(message);
    if (thread) await this._publishSystemMessage(thread, message, { eventType });
    return false;
  }

  /** D3: a NEW explicitly authorized award with its own immutable identity (the operation id is the request id), linked to the job. The original package is never touched. */
  static async _gmJobSupplementalAward({ thread, recipientId, rewardType = 'credits', amount, reason = '', requestId = null, requesterId = null } = {}) {
    if (!this._isRequesterGm(requesterId)) return false;
    if (!settlementChainSettingOn()) return this._jobActionNotify(thread, 'Supplemental awards need the settlement test gate; it is off, so nothing was awarded.', 'job-supplemental-refused');
    const actor = this._jobActionActor(recipientId);
    if (!actor) return this._jobActionNotify(thread, 'Supplemental award refused: no recipient actor.', 'job-supplemental-refused');
    if (!requestId) return this._jobActionNotify(thread, 'Supplemental award refused: it needs a request id so a repeat click cannot pay twice.', 'job-supplemental-refused');
    const plan = JobLines.planSupplementalAward({ jobId: thread.id, recipientActorId: actor.id, type: rewardType, amount, operationId: requestId, authorization: { gmUserId: requesterId || game.user?.id, reason } });
    if (!plan.ok) return this._jobActionNotify(thread, `Supplemental award refused: ${plan.error}`, 'job-supplemental-refused');
    const r = await TransactionEngine.executeSettlementOperation(plan.operation);
    if (r?.status === 'DUPLICATE') { ui.notifications?.info?.('That supplemental award was already recorded; nothing was paid again.'); return true; }
    if (r?.status !== 'APPLIED') return this._jobActionNotify(thread, `Supplemental award not applied (${r?.status ?? 'unknown'}): ${r?.error ?? r?.message ?? ''}`.trim(), 'job-supplemental-failed');
    await this._publishSystemMessage(thread, `Supplemental ${rewardType === 'xp' ? `${r.applied.toLocaleString()} XP` : formatCredits(r.applied)} awarded to ${actor.name} (GM-authorized: ${String(reason).trim()}).`, { eventType: 'job-supplemental-award', operationId: plan.operation.operationId, recipientActorId: actor.id, rewardType, requesterId });
    return true;
  }

  /** D1/D2: a separate, linked, audited removal. Applies what the balance allows, records requested/applied/shortfall, never edits or replays the original, never goes negative, never changes level. */
  static async _gmJobCorrection({ thread, recipientId, rewardType = 'credits', amount, reason = '', requestId = null, requesterId = null } = {}) {
    if (!this._isRequesterGm(requesterId)) return false;
    if (!settlementChainSettingOn()) return this._jobActionNotify(thread, 'Corrections need the settlement test gate; it is off, so nothing was changed.', 'job-correction-refused');
    const actor = this._jobActionActor(recipientId);
    if (!actor) return this._jobActionNotify(thread, 'Correction refused: no recipient actor.', 'job-correction-refused');
    if (!requestId) return this._jobActionNotify(thread, 'Correction refused: it needs a request id so a repeat click cannot deduct twice.', 'job-correction-refused');
    const entitlement = rewardType === 'xp' ? JOB_XP_ENTITLEMENT_ID : JOB_CREDIT_ENTITLEMENT_ID;
    const line = { actorId: actor.id, type: rewardType, id: this._payoutIdempotencyKey(thread, entitlement, `actor:${actor.id}`) ?? `job:${thread.id}:${rewardType}:${actor.id}` };
    const plan = JobLines.planCorrection({ jobId: thread.id, line, amount: -Math.abs(Math.floor(Number(amount) || 0)), operationId: requestId, reason });
    if (!plan.ok) return this._jobActionNotify(thread, `Correction refused: ${plan.error}`, 'job-correction-refused');
    const r = await TransactionEngine.executeSettlementOperation(plan.operation);
    if (r?.status === 'DUPLICATE') { ui.notifications?.info?.('That correction was already recorded; nothing was deducted again.'); return true; }
    if (r?.status !== 'APPLIED') return this._jobActionNotify(thread, `Correction not applied (${r?.status ?? 'unknown'}): ${r?.error ?? r?.message ?? ''}`.trim(), 'job-correction-failed');
    const ui_state = JobLines.correctionUiState({ state: 'SETTLED', result: r });
    const unit = rewardType === 'xp' ? ' XP' : ' credits';
    const warn = rewardType === 'xp' ? ' XP may now be below the current level threshold; the level is NOT changed.' : '';
    await this._publishSystemMessage(thread, `Correction for ${actor.name}: requested ${Math.abs(r.requested).toLocaleString()}${unit}, applied ${Math.abs(r.applied).toLocaleString()}${unit}${r.shortfall > 0 ? `, unresolved shortfall ${r.shortfall.toLocaleString()}${unit} (not collected automatically)` : ''}.${warn}`, { eventType: 'job-correction', state: ui_state, operationId: plan.operation.operationId, recipientActorId: actor.id, rewardType, requesterId });
    return true;
  }

  /** #1302 settlements: GM-started, evidence-backed, append-only. Never infers recipients from balances; never repeats or changes a payment. */
  static async _gmJobReconcileLegacy({ thread, rewardType = 'credits', recipientIds = [], evidence = '', requesterId = null } = {}) {
    if (!this._isRequesterGm(requesterId)) return false;
    const job = thread?.metadata?.job;
    const actors = safeArray(recipientIds).map(id => this._jobActionActor(id)).filter(Boolean);
    if (!job || !job.rewardSettlement?.types?.[rewardType]) return this._jobActionNotify(thread, 'Reconciliation refused: this job has no recorded legacy settlement for that reward.', 'job-reconcile-refused');
    if (!actors.length || !String(evidence ?? '').trim()) return this._jobActionNotify(thread, 'Reconciliation refused: name the recipients who were actually paid and give the evidence. Recipients are never inferred from balances.', 'job-reconcile-refused');
    job.rewardSettlement.reconciliation = [...safeArray(job.rewardSettlement.reconciliation), { id: foundry.utils.randomID(12), at: nowIso(), type: rewardType, recipientActorIds: actors.map(a => a.id), evidence: String(evidence).trim(), gmUserId: requesterId || game.user?.id || null }].slice(-100);
    await HolonetStorage.saveThread(thread);
    await this._publishSystemMessage(thread, `GM reconciled the legacy ${rewardType} settlement: paid recipients recorded as ${actors.map(a => a.name).join(', ')}. No payment was made or repeated.`, { eventType: 'job-legacy-reconciled', rewardType, requesterId });
    return true;
  }

  /** Persisted-state view for a job: derived from the journal evidence only, never from local variables. Presentation reads this and calculates nothing. */
  static jobSettlementView(thread) {
    const records = TransactionEngine.readJobSettlementEvidence(thread?.id);
    const corrections = records.filter(r => r.kind === 'CORRECTION').map(r => ({ operationId: r.operationId, actorId: r.actorId, pool: r.pool ?? null, state: JobLines.correctionUiState({ state: r.state, result: r.result }), requested: r.result?.requested ?? null, applied: r.result?.applied ?? null, shortfall: r.result?.shortfall ?? null }));
    const supplementals = records.filter(r => r.linksTo?.kind === 'supplemental').map(r => ({ operationId: r.operationId, actorId: r.actorId, settled: r.state === 'SETTLED' }));
    const reconciliation = safeArray(thread?.metadata?.job?.rewardSettlement?.reconciliation);
    return { corrections, supplementals, reconciliation, visible: records.length > 0 || reconciliation.length > 0 };
  }

  static async _gmContributeToPartyFund({ actorId, thread, amount, requesterId = null, senderRecipientId = null } = {}) {
    if (await this._refuseLegacyPartyFundWhileGated(thread, 'Party Fund contribution')) return false;
    if (!isPartyFundEnabled()) return false;
    const value = parsePositiveCredits(amount);
    if (!value) return false;
    const requester = requesterId ? game.users?.get(requesterId) : game.user;
    const requesterIsGm = HolonetMessengerService._isRequesterGm(requesterId);
    const actor = actorId ? game.actors?.get(actorId) : requester?.character;
    if (!requesterIsGm) {
      if (!actor) return false;
      if (creditsOf(actor) < value) {
        await this._publishSystemMessage(thread, `${actor.name} attempted to contribute ${formatCredits(value)} to the Party Fund, but has insufficient credits.`, { eventType: 'party-fund-failed' });
        return false;
      }
      const debit = await partyFundCreditAdjustment({
        actor,
        amount: -value,
        reason: 'Holonet party fund contribution',
        transactionContext: 'holonet-party-fund-contribution',
        audit: { source: 'party-fund-contribution', threadId: thread.id, requesterId }
      }, { source: 'HolonetMessengerService.partyFundContribution', validate: true, rederive: true });
      const debitOutcome = partyFundCreditOutcome(debit);
      if (debitOutcome === 'indeterminate') {
        // TI4-C0/G26: an unresolved debit is NOT proof that no credits moved. The fund is not credited, the debit is not retried and nothing is refunded
        // automatically; the GM reconciles.
        SWSELogger.error('[Holonet] Party Fund contribution debit outcome is unresolved; GM review required', debit);
        await this._notifyPartyFund(thread, `${actor.name}'s ${formatCredits(value)} Party Fund contribution could not be reconciled and needs GM review (the contribution may have been charged without reaching the fund): ${debit?.error ?? 'outcome unknown'}`, { eventType: 'party-fund-contribution-indeterminate', amount: value, fromActorId: actor.id, transactionId: debit?.transactionId ?? null });
        return false;
      }
      if (debitOutcome !== 'success') return false;
    }
    const before = getPartyFundBalance();
    let after;
    try {
      after = await setPartyFundBalance(before + value);
    } catch (fundErr) {
      SWSELogger.error('[Holonet] Party Fund contribution failed after debit; rolling back', fundErr);
      return this._rollbackPartyFundContribution({ thread, actor, value, before, requesterId, requesterIsGm });
    }
    // The fund now holds the contribution: it is COMMITTED. The ledger entry and the announcement are bookkeeping/presentation after the commit; a
    // failure there is logged and never rolls back or re-reports a committed contribution as failed.
    try {
      await appendPartyFundLedger({ type: 'contribution', amount: value, fromActorId: actor?.id ?? null, threadId: thread.id, requesterId });
    } catch (ledgerErr) {
      SWSELogger.error('[Holonet] Party Fund contribution COMMITTED but its ledger entry could not be written', ledgerErr);
    }
    try {
      await this._publishSystemMessage(thread, `${actor?.name ?? 'GM Ledger'} contributed ${formatCredits(value)} to the Party Fund. New balance: ${formatCredits(after)}.`, { eventType: 'party-fund-contribution', amount: value, fromActorId: actor?.id ?? null });
    } catch (publishErr) {
      SWSELogger.error('[Holonet] Party Fund contribution COMMITTED but its announcement could not be published', publishErr);
    }
    return true;
  }

  /**
   * TI4-C0/G26 — the fund update failed after the contributor was debited. Restore the fund, then refund the contributor, and report each step
   * truthfully: a restore that fails leaves the fund state unknown (a refund could then create credits), and a refund that is not confirmed by its
   * returned result is never described as a reversal.
   */
  static async _rollbackPartyFundContribution({ thread, actor, value, before, requesterId = null, requesterIsGm = false } = {}) {
    const who = actor?.name ?? 'GM Ledger';
    try {
      await setPartyFundBalance(before);
    } catch (restoreErr) {
      SWSELogger.error('[Holonet] Party Fund balance restore FAILED after a failed contribution; no refund attempted', restoreErr);
      await this._notifyPartyFund(thread, `${who}'s ${formatCredits(value)} Party Fund contribution failed and the Party Fund balance could NOT be restored, so no automatic refund was attempted (it could create credits). The fund and ${actor?.name ? `${actor.name}'s credits` : 'the ledger'} need GM review.`, { eventType: 'party-fund-contribution-indeterminate', amount: value, fromActorId: actor?.id ?? null });
      return false;
    }
    if (requesterIsGm || !actor) {
      await this._notifyPartyFund(thread, `${who}'s ${formatCredits(value)} Party Fund contribution failed and was reverted.`, { eventType: 'party-fund-failed' });
      return false;
    }
    const refund = await partyFundCreditAdjustment({
      actor,
      amount: value,
      reason: 'Holonet party fund contribution rollback',
      transactionContext: 'holonet-party-fund-contribution',
      audit: { source: 'party-fund-contribution-rollback', threadId: thread.id, requesterId }
    }, { source: 'HolonetMessengerService.partyFundContributionRollback', validate: true, rederive: true });
    const refundOutcome = partyFundCreditOutcome(refund);
    if (refundOutcome === 'success') {
      await this._notifyPartyFund(thread, `${who}'s ${formatCredits(value)} Party Fund contribution failed and was reverted.`, { eventType: 'party-fund-failed' });
    } else if (refundOutcome === 'failed') {
      SWSELogger.error('[Holonet] Party Fund contribution refund FAILED; actor remains charged', refund);
      await this._notifyPartyFund(thread, `${who}'s ${formatCredits(value)} Party Fund contribution failed and its refund ALSO failed (${refund?.error ?? 'refused'}); ${actor.name} remains charged and the contribution needs GM review. It was not retried automatically.`, { eventType: 'party-fund-refund-failed', amount: value, fromActorId: actor.id, transactionId: refund?.transactionId ?? null });
    } else {
      SWSELogger.error('[Holonet] Party Fund contribution refund outcome is unresolved; GM review required', refund);
      await this._notifyPartyFund(thread, `${who}'s ${formatCredits(value)} Party Fund contribution failed and the refund could not be reconciled; ${actor.name} may or may not have been refunded and the contribution needs GM review. It was not retried automatically: ${refund?.error ?? 'outcome unknown'}`, { eventType: 'party-fund-refund-indeterminate', amount: value, fromActorId: actor.id, transactionId: refund?.transactionId ?? null });
    }
    return false;
  }

  static async _gmChargePartyFund({ thread, amount, requesterId = null } = {}) {
    if (!game.users?.get(requesterId)?.isGM && !game.user?.isGM) return false;
    if (await this._refuseLegacyPartyFundWhileGated(thread, 'Party Fund charge')) return false;
    if (!isPartyFundEnabled()) return false;
    const value = parsePositiveCredits(amount);
    if (!value) return false;
    const before = getPartyFundBalance();
    if (before < value) {
      await this._publishSystemMessage(thread, `Party Fund charge failed: balance ${formatCredits(before)} is below ${formatCredits(value)}.`, { eventType: 'party-fund-charge-failed' });
      return false;
    }
    const after = await setPartyFundBalance(before - value);
    await appendPartyFundLedger({ type: 'charge', amount: -value, threadId: thread.id, requesterId });
    await this._publishSystemMessage(thread, `GM charged ${formatCredits(value)} to the Party Fund. New balance: ${formatCredits(after)}.`, { eventType: 'party-fund-charge', amount: value });
    return true;
  }

  static async _gmPayFromPartyFund({ thread, amount, recipientId, requesterId = null } = {}) {
    if (!game.users?.get(requesterId)?.isGM && !game.user?.isGM) return false;
    if (await this._refuseLegacyPartyFundWhileGated(thread, 'Party Fund payment')) return false;
    if (!isPartyFundEnabled()) return false;
    const value = parsePositiveCredits(amount);
    if (!value) return false;
    const recipient = this._recipientFromStableId(recipientId);
    const targetActor = recipient?.actorId ? game.actors?.get(recipient.actorId) : null;
    if (!targetActor) return false;
    const before = getPartyFundBalance();
    if (before < value) {
      await this._publishSystemMessage(thread, `Party Fund payout failed: balance ${formatCredits(before)} is below ${formatCredits(value)}.`, { eventType: 'party-fund-payout-failed' });
      return false;
    }
    await setPartyFundBalance(before - value);
    const payout = await partyFundCreditAdjustment({
      actor: targetActor,
      amount: value,
      reason: 'Holonet party fund payout',
      transactionContext: 'holonet-party-fund-payout',
      audit: { source: 'party-fund-payout', threadId: thread.id, requesterId }
    }, { source: 'HolonetMessengerService.partyFundPayout', validate: true, rederive: true });
    const outcome = partyFundCreditOutcome(payout);

    if (outcome === 'indeterminate') {
      // TI4-C0/G26: the recipient may already hold the credits. Restoring the fund here could create them, so the fund is NOT restored, the payout is not
      // retried, and the uncertainty is recorded in the fund ledger and surfaced for GM review.
      SWSELogger.error('[Holonet] Party Fund payout outcome is unresolved; fund NOT restored; GM review required', payout);
      try {
        await appendPartyFundLedger({ type: 'payout-indeterminate', amount: -value, toActorId: targetActor.id, threadId: thread.id, requesterId, transactionId: payout?.transactionId ?? null });
      } catch (ledgerErr) {
        SWSELogger.error('[Holonet] Party Fund unresolved-payout ledger entry could not be written', ledgerErr);
      }
      await this._notifyPartyFund(thread, `Party Fund payout of ${formatCredits(value)} to ${targetActor.name} could not be reconciled and needs GM review: ${targetActor.name} may already have received the credits, so the Party Fund balance was NOT restored automatically and the payout was not retried. ${payout?.error ?? ''}`.trim(), { eventType: 'party-fund-payout-indeterminate', amount: value, toActorId: targetActor.id, transactionId: payout?.transactionId ?? null });
      return false;
    }

    if (outcome === 'failed') {
      // A definitive failure: the actor was not paid, so the fund reduction is reversed — and only reported as reverted if the restore succeeded.
      try {
        await setPartyFundBalance(before);
      } catch (restoreErr) {
        SWSELogger.error('[Holonet] Party Fund payout rollback FAILED; fund balance is short', restoreErr);
        await this._notifyPartyFund(thread, `Party Fund payout to ${targetActor.name} failed, but the Party Fund balance could NOT be restored: the fund is short by ${formatCredits(value)} and needs GM review.`, { eventType: 'party-fund-payout-restore-failed', amount: value, toActorId: targetActor.id });
        return false;
      }
      await this._notifyPartyFund(thread, `Party Fund payout to ${targetActor.name} failed and was reverted.`, { eventType: 'party-fund-payout-failed' });
      return false;
    }

    // The payout is COMMITTED. The ledger entry and the announcement are bookkeeping/presentation after the commit; a failure there is logged and never
    // turns a committed payout into a reported failure.
    try {
      await appendPartyFundLedger({ type: 'payout', amount: -value, toActorId: targetActor.id, threadId: thread.id, requesterId });
    } catch (ledgerErr) {
      SWSELogger.error('[Holonet] Party Fund payout COMMITTED but its ledger entry could not be written', ledgerErr);
    }
    try {
      await this._publishSystemMessage(thread, `Party Fund paid ${formatCredits(value)} to ${targetActor.name}. New balance: ${formatCredits(before - value)}.`, { eventType: 'party-fund-payout', amount: value, toActorId: targetActor.id });
    } catch (publishErr) {
      SWSELogger.error('[Holonet] Party Fund payout COMMITTED but its announcement could not be published', publishErr);
    }
    return true;
  }



  static async _gmOfferAssetTransfer({ actorId, threadId, recipientId, recipientIds = [], assetIds = [], memo = '', requestedCredits = 0, requesterId = null, senderRecipientId = null, requestId = null } = {}) {
    if (!assetTradesEnabled()) return false;
    const thread = await HolonetStorage.getThread(threadId);
    if (!thread) return false;
    const actor = actorId ? game.actors?.get(actorId) : null;
    const senderRecipient = this._recipientForActorContext(actor, { senderUserId: requesterId ?? game.user?.id, senderRecipientId });
    const requester = requesterId ? game.users?.get(requesterId) : game.user;
    const requesterIsGm = HolonetMessengerService._isRequesterGm(requesterId);
    if (!requesterIsGm && !hasRecipient(thread.participants, senderRecipient?.id)) return false;

    const ids = safeArray(assetIds).map(id => String(id || '').replace(/^Actor\./, '')).filter(Boolean);
    if (!ids.length) return false;
    const recipientIdList = safeArray(recipientIds).length ? safeArray(recipientIds) : [recipientId];
    const recipients = this._normalizeRecipientIds(recipientIdList)
      .map(id => this._recipientFromStableId(id))
      .filter(Boolean)
      .filter(r => r.actorId && hasRecipient(thread.participants, r.id));
    if (recipients.length !== 1) throw new Error('Choose exactly one recipient for ship/droid asset transfers.');
    const target = recipients[0];
    const targetActor = game.actors?.get(target.actorId);
    if (!actor || !targetActor) return false;

    const ownedIds = new Set(ownedActorLinks(actor).map(link => String(link.id || '').replace(/^Actor\./, '')));
    const assets = ids.map(id => game.actors?.get(id)).filter(Boolean).filter(asset => ownedIds.has(asset.id));
    if (!assets.length) throw new Error('Selected ship/droid asset is not owned by the sending actor.');

    const transfer = {
      id: foundry.utils.randomID(),
      kind: 'ownedAssetTransfer',
      status: assetTradeApprovalRequired() && !requesterIsGm ? 'pendingGm' : 'pendingRecipient',
      approvalRequired: assetTradeApprovalRequired() && !requesterIsGm,
      assets: assets.map(asset => ({
        id: asset.id,
        uuid: asset.uuid || `Actor.${asset.id}`,
        name: asset.name || 'Owned Asset',
        type: asset.type || 'actor',
        typeLabel: actorAssetCategory(asset),
        img: asset.img || 'icons/svg/mystery-man.svg',
        summary: [asset.type, asset.system?.vehicleType, asset.system?.droidDegree].filter(Boolean).join(' · ')
      })),
      memo: String(memo || '').trim(),
      fromActorId: actor.id,
      fromLabel: actor.name,
      fromRecipientId: senderRecipient?.id ?? null,
      toActorId: targetActor.id,
      toLabel: targetActor.name,
      toRecipientId: target.id,
      trade: {
        intent: 'assetTrade',
        requestedCredits: parsePositiveCredits(requestedCredits)
      },
      createdAt: nowIso(),
      createdByUserId: requesterId ?? game.user?.id ?? null
    };
    return this._publishAssetTransferOffer({ thread, transfer, requestId, requesterId });
  }

  static async _publishAssetTransferOffer({ thread, transfer, requestId = null, requesterId = null } = {}) {
    const names = safeArray(transfer.assets).map(asset => asset.name).join(', ') || 'asset';
    const price = Number(transfer.trade?.requestedCredits || 0) > 0 ? ` for ${formatCredits(transfer.trade.requestedCredits)}` : '';
    const message = MessengerSource.createMessage({
      sender: HolonetSender.system('Holonet Asset Registry'),
      audience: HolonetAudience.threadParticipants(this._messageRecipientsForThread(thread).map(r => r.id)),
      body: `${transfer.fromLabel} offers ${names} to ${transfer.toLabel}${price}${transfer.memo ? ` — ${transfer.memo}` : ''}.`,
      threadId: thread.id,
      metadata: {
        categoryId: HolonetPreferences.CATEGORIES.MESSAGES,
        systemEvent: true,
        eventType: 'asset-transfer-offered',
        assetTransfer: transfer
      }
    });
    message.intent = INTENT_TYPE.SYSTEM_NEW_MESSAGE;
    message.recipients = this._messageRecipientsForThread(thread);
    message.projections = [
      { surfaceType: SURFACE_TYPE.MESSENGER_THREAD, recordId: message.id, isPinned: false, metadata: { threadId: thread.id } },
      { surfaceType: SURFACE_TYPE.HOME_FEED, recordId: message.id, isPinned: false, metadata: { threadId: thread.id } }
    ];
    await HolonetThreadService.publishMessageToThread({ thread, message, senderRecipient: null, publishOptions: { skipSocket: true }, markSenderRead: false });
    await MessengerNotificationBridge.publishActionNotice({ thread, sourceRecord: message, title: 'Asset Transfer Offered', body: message.body, eventType: 'asset-transfer-offered', recipients: [this._recipientFromStableId(transfer.toRecipientId)].filter(Boolean) });
    this._emitMessengerSync(this._threadSyncPayload(thread.id, { messageId: message.id, requestId, requesterId }));
    return { threadId: thread.id, messageId: message.id };
  }

  static async _gmResolveItemTransfer({ thread, recordId, action, actorId = null, counterCredits = 0, counterItemIds = [], counterMemo = '', requesterId = null, senderRecipientId = null, requestId = null } = {}) {
    if (!recordId) return false;
    const message = await HolonetStorage.getRecord(recordId);
    const transfer = message?.metadata?.itemTransfer;
    if (!message || !transfer) return false;
    const requester = requesterId ? game.users?.get(requesterId) : game.user;
    const requesterIsGm = HolonetMessengerService._isRequesterGm(requesterId);
    const currentId = senderRecipientId || currentRecipientId();
    this._tradeLifecycleLog('debug', 'GM/item transfer resolver action received.', transfer, {
      phase: 'resolver.item.action',
      threadId: thread?.id ?? null,
      action,
      requesterId,
      senderRecipientId,
      currentId,
      requesterIsGm
    });
    if (['complete', 'declined', 'cancelled', 'failed'].includes(transfer.status)) {
      this._tradeLifecycleLog('warn', 'Item transfer resolver rejected action because transfer is already terminal.', transfer, {
        phase: 'resolver.item.terminal-reject',
        threadId: thread?.id ?? null,
        action,
        currentId
      });
      return false;
    }

    if (action === 'offer-item-counter') {
      if (!requesterIsGm && currentId !== transfer.toRecipientId) return false;
      if (transfer.status !== 'pendingRecipient') return false;
      const sourceActor = transfer.toActorId ? game.actors?.get(transfer.toActorId) : null;
      const items = this._buildCounterItemEntries(sourceActor, counterItemIds);
      const credits = parsePositiveCredits(counterCredits);
      const memo = String(counterMemo || '').trim();
      if (!credits && !items.length && !memo) return false;
      transfer.counterOffer = {
        credits,
        items,
        assets: [],
        memo,
        offeredByRecipientId: currentId,
        offeredByActorId: transfer.toActorId ?? null,
        offeredAt: nowIso()
      };
      transfer.status = 'counterOffered';
      await HolonetStorage.saveRecord(message);
      const parts = [];
      if (credits) parts.push(formatCredits(credits));
      if (items.length) parts.push(items.map(item => item.name).join(', '));
      await this._publishSystemMessage(thread, `${transfer.toLabel} counter-offered ${parts.join(' + ') || 'alternate terms'} for ${safeArray(transfer.items).map(item => item.name).join(', ') || 'an item transfer'}.`, { eventType: 'item-counter-offered', transferId: transfer.id });
      return true;
    }

    if (action === 'decline-item-counter') {
      if (transfer.status !== 'counterOffered') return false;
      if (!requesterIsGm && currentId !== transfer.fromRecipientId && currentId !== transfer.toRecipientId) return false;
      transfer.status = 'pendingRecipient';
      transfer.counterDeclinedAt = nowIso();
      transfer.counterDeclinedBy = currentId;
      await HolonetStorage.saveRecord(message);
      await this._publishSystemMessage(thread, `Counter offer for ${safeArray(transfer.items).map(item => item.name).join(', ') || 'item transfer'} was declined. Original item offer is still awaiting recipient action.`, { eventType: 'item-counter-declined', transferId: transfer.id });
      return true;
    }

    if (action === 'accept-item-counter') {
      if (transfer.status !== 'counterOffered') return false;
      if (!requesterIsGm && currentId !== transfer.fromRecipientId) return false;
      return this._completeItemCounterOffer({ thread, message, transfer, requesterId, resolvedBy: currentId });
    }

    if (action === 'decline-item-transfer') {
      if (!requesterIsGm && currentId !== transfer.toRecipientId) return false;
      transfer.status = 'declined';
      transfer.resolvedAt = nowIso();
      transfer.resolvedBy = currentId;
      await HolonetStorage.saveRecord(message);
      await this._publishSystemMessage(thread, `${transfer.toLabel} declined ${safeArray(transfer.attachments).length || safeArray(transfer.items).length} item(s) from ${transfer.fromLabel}.`, { eventType: 'item-transfer-declined', transferId: transfer.id });
      return true;
    }

    if (action === 'cancel-item-transfer') {
      if (!requesterIsGm && currentId !== transfer.fromRecipientId) return false;
      transfer.status = 'cancelled';
      transfer.resolvedAt = nowIso();
      transfer.resolvedBy = currentId;
      await HolonetStorage.saveRecord(message);
      await this._publishSystemMessage(thread, `${transfer.fromLabel} cancelled an item transfer.`, { eventType: 'item-transfer-cancelled', transferId: transfer.id });
      return true;
    }

    if (action === 'approve-item-transfer') {
      if (!requesterIsGm) return false;
      if (transfer.status !== 'pendingGm') return false;
      transfer.status = 'pendingRecipient';
      transfer.approvedAt = nowIso();
      transfer.approvedBy = requesterId || game.user?.id || null;
      await HolonetStorage.saveRecord(message);
      await this._publishSystemMessage(thread, `GM approved an item transfer from ${transfer.fromLabel} to ${transfer.toLabel}.`, { eventType: 'item-transfer-approved', transferId: transfer.id });
      return true;
    }

    if (action !== 'accept-item-transfer') return false;
    if (!requesterIsGm && currentId !== transfer.toRecipientId) {
      this._tradeLifecycleLog('warn', 'Item transfer accept rejected by permission check.', transfer, {
        phase: 'resolver.item.accept.permission-reject',
        threadId: thread?.id ?? null,
        action,
        currentId,
        expectedRecipientId: transfer.toRecipientId,
        requesterIsGm
      });
      return false;
    }
    this._tradeLifecycleLog('info', 'Item transfer accept requested; settlement path beginning.', transfer, {
      phase: 'resolver.item.accept.start',
      threadId: thread?.id ?? null,
      currentId,
      requesterId
    });
    let ok = false;
    if (transfer.kind === 'ownedItemTransfer') {
      const atomic = await this._executeAtomicTradeSettlement({
        thread,
        transfer,
        actors: this._collectTradeSettlementActors(transfer),
        preflight: () => this._preflightTradeSettlement(transfer),
        operation: () => this._executeOwnedItemTransfer({ thread, transfer, requesterId }),
        failureEventType: 'item-trade-atomic-failed',
        failurePrefix: 'Item trade failed'
      });
      ok = Boolean(atomic?.success && atomic.result !== false);
      if (!ok) transfer.failureReason = atomic?.error || 'Atomic item trade settlement failed.';
    } else {
      ok = await this._gmGrantItems({ thread, recipientId: transfer.toRecipientId, itemUuids: transfer.itemUuids, requesterId, eventType: 'item-transfer-complete', source: 'holonet-item-transfer' });
    }
    transfer.status = ok ? 'complete' : 'failed';
    transfer.resolvedAt = nowIso();
    transfer.resolvedBy = currentId;
    this._tradeLifecycleLog(ok ? 'info' : 'warn', ok ? 'Item transfer resolved complete.' : 'Item transfer resolved failed.', transfer, {
      phase: ok ? 'resolver.item.accept.complete' : 'resolver.item.accept.failed',
      threadId: thread?.id ?? null,
      currentId,
      failureReason: transfer.failureReason ?? null
    });
    await HolonetStorage.saveRecord(message);
    return ok;
  }


  static _tradeSnapshotRoot(actor) {
    const data = actor?.toObject ? actor.toObject(false) : {};
    return {
      actorId: actor?.id ?? null,
      actorName: actor?.name ?? data?.name ?? 'Unknown Actor',
      data: {
        name: data?.name ?? actor?.name ?? 'Unknown Actor',
        img: data?.img ?? actor?.img ?? null,
        system: foundry.utils.deepClone(data?.system ?? actor?.system ?? {}),
        flags: foundry.utils.deepClone(data?.flags ?? actor?.flags ?? {}),
        ownership: foundry.utils.deepClone(data?.ownership ?? actor?.ownership ?? {}),
        prototypeToken: foundry.utils.deepClone(data?.prototypeToken ?? actor?.prototypeToken ?? {}),
        items: foundry.utils.deepClone(data?.items ?? actor?.items?.map?.(item => item.toObject ? item.toObject() : item) ?? []),
        effects: foundry.utils.deepClone(data?.effects ?? actor?.effects?.map?.(effect => effect.toObject ? effect.toObject() : effect) ?? [])
      }
    };
  }

  static _collectTradeSettlementActors(transfer = {}, { includeCounter = true } = {}) {
    const actors = new Map();
    const addActor = actor => {
      if (actor?.id) actors.set(actor.id, actor);
    };
    addActor(transfer.fromActorId ? game.actors?.get(transfer.fromActorId) : null);
    addActor(transfer.toActorId ? game.actors?.get(transfer.toActorId) : null);
    for (const entry of safeArray(transfer.assets)) {
      addActor(game.actors?.get(String(entry?.id || entry?.uuid || '').replace(/^Actor\./, '')));
    }
    if (includeCounter) {
      for (const entry of safeArray(transfer?.counterOffer?.assets)) {
        addActor(game.actors?.get(String(entry?.id || entry?.uuid || '').replace(/^Actor\./, '')));
      }
    }
    return Array.from(actors.values());
  }

  static async _restoreTradeSnapshot(snapshot, { source = 'HolonetMessengerService.atomicTradeRollback' } = {}) {
    const actor = snapshot?.actorId ? game.actors?.get(snapshot.actorId) : null;
    if (!actor) throw new Error(`Rollback actor ${snapshot?.actorName || snapshot?.actorId || 'unknown'} could not be resolved.`);
    const data = snapshot.data ?? {};
    this._tradeLifecycleLog('debug', 'Restoring actor snapshot for atomic rollback.', {}, {
      phase: 'rollback.actor.start',
      source,
      actorId: actor.id,
      actorName: actor.name,
      restoreItemCount: safeArray(data.items).length,
      restoreEffectCount: safeArray(data.effects).length
    });

    await ActorEngine.updateActor(actor, {
      name: data.name,
      img: data.img,
      system: foundry.utils.deepClone(data.system ?? {}),
      flags: foundry.utils.deepClone(data.flags ?? {}),
      // Foundry merges `ownership`: a trade that ADDED the buyer must delete that key on rollback, and the transfer marker it wrote must go too (FC-117).
      ownership: ownershipReplacement(actor.ownership ?? {}, data.ownership ?? {}),
      ...(actor.flags?.['foundryvtt-swse']?.holonetAssetTransfer && !data.flags?.['foundryvtt-swse']?.holonetAssetTransfer ? { 'flags.foundryvtt-swse.-=holonetAssetTransfer': null } : {}),
      prototypeToken: foundry.utils.deepClone(data.prototypeToken ?? {})
    }, { source, skipValidation: true, rederive: true, suppressAppRefresh: true });

    const currentItemIds = actor.items?.map?.(item => item.id) ?? [];
    if (currentItemIds.length) {
      this._tradeLifecycleLog('debug', 'Rollback deleting current actor items before restore.', {}, {
        phase: 'rollback.actor.items.delete-current',
        source,
        actorId: actor.id,
        count: currentItemIds.length
      });
      await ActorEngine.deleteEmbeddedDocuments(actor, 'Item', currentItemIds, { source, skipValidation: true, rederive: false, suppressAppRefresh: true });
    }
    const itemsToRestore = safeArray(data.items).map(item => foundry.utils.deepClone(item));
    if (itemsToRestore.length) {
      this._tradeLifecycleLog('debug', 'Rollback recreating actor items from snapshot.', {}, {
        phase: 'rollback.actor.items.restore',
        source,
        actorId: actor.id,
        count: itemsToRestore.length
      });
      await ActorEngine.createEmbeddedDocuments(actor, 'Item', itemsToRestore, { source, skipValidation: true, rederive: false, suppressAppRefresh: true });
    }

    const currentEffectIds = actor.effects?.map?.(effect => effect.id) ?? [];
    if (currentEffectIds.length) {
      this._tradeLifecycleLog('debug', 'Rollback deleting current active effects before restore.', {}, {
        phase: 'rollback.actor.effects.delete-current',
        source,
        actorId: actor.id,
        count: currentEffectIds.length
      });
      await ActorEngine.deleteEmbeddedDocuments(actor, 'ActiveEffect', currentEffectIds, { source, skipValidation: true, rederive: false, suppressAppRefresh: true });
    }
    const effectsToRestore = safeArray(data.effects).map(effect => foundry.utils.deepClone(effect));
    if (effectsToRestore.length) {
      this._tradeLifecycleLog('debug', 'Rollback recreating active effects from snapshot.', {}, {
        phase: 'rollback.actor.effects.restore',
        source,
        actorId: actor.id,
        count: effectsToRestore.length
      });
      await ActorEngine.createEmbeddedDocuments(actor, 'ActiveEffect', effectsToRestore, { source, skipValidation: true, rederive: false, suppressAppRefresh: true });
    }
    await ActorEngine.recalcAll?.(actor);
    this._tradeLifecycleLog('debug', 'Actor snapshot restore complete.', {}, {
      phase: 'rollback.actor.complete',
      source,
      actorId: actor.id,
      actorName: actor.name
    });
    return true;
  }

  static async _restoreTradeSnapshots(snapshots = [], options = {}) {
    const ordered = safeArray(snapshots).slice().reverse();
    this._tradeLifecycleLog('warn', 'Restoring atomic trade snapshots in reverse order.', {}, {
      phase: 'rollback.snapshots.start',
      count: ordered.length,
      actorIds: ordered.map(snapshot => snapshot.actorId),
      actorNames: ordered.map(snapshot => snapshot.actorName)
    });
    for (const snapshot of ordered) {
      await this._restoreTradeSnapshot(snapshot, options);
    }
    this._tradeLifecycleLog('warn', 'All atomic trade snapshots restored.', {}, {
      phase: 'rollback.snapshots.complete',
      count: ordered.length
    });
    return true;
  }

  static _preflightTradeSettlement(transfer = {}, { includeCounter = false, suppressRequestedCredits = false } = {}) {
    this._tradeLifecycleLog('debug', 'Trade settlement preflight evaluating transfer.', transfer, {
      phase: 'preflight.evaluate',
      includeCounter,
      suppressRequestedCredits
    });

    const fail = error => {
      this._tradeLifecycleLog('warn', 'Trade settlement preflight failed.', transfer, {
        phase: 'preflight.failed',
        includeCounter,
        suppressRequestedCredits,
        error
      });
      return { ok: false, error };
    };

    if (transfer.kind === 'ownedAssetTransfer') {
      const assetValidation = this._validateOwnedAssetTransfer(transfer);
      if (!assetValidation.ok) return fail(assetValidation.error);
    } else if (transfer.kind === 'ownedItemTransfer') {
      const itemValidation = this._validateOwnedItemTransfer(transfer);
      if (!itemValidation.ok) return fail(itemValidation.error);
    }

    if (!suppressRequestedCredits) {
      const requestedCredits = parsePositiveCredits(transfer?.trade?.requestedCredits);
      if (requestedCredits) {
        const payer = transfer.toActorId ? game.actors?.get(transfer.toActorId) : null;
        const payee = transfer.fromActorId ? game.actors?.get(transfer.fromActorId) : null;
        if (!payer || !payee) return fail('Trade credit actors could not be resolved.');
        if (creditsOf(payer) < requestedCredits) return fail(`${payer.name} does not have ${formatCredits(requestedCredits)} available for this trade.`);
        this._tradeLifecycleLog('debug', 'Requested credit preflight passed.', transfer, {
          phase: 'preflight.requested-credits.ok',
          payerActorId: payer.id,
          payeeActorId: payee.id,
          amount: requestedCredits,
          payerBalance: creditsOf(payer)
        });
      }
    }

    if (includeCounter && transfer?.counterOffer) {
      const counterCredits = parsePositiveCredits(transfer.counterOffer.credits);
      if (counterCredits) {
        const payer = transfer.toActorId ? game.actors?.get(transfer.toActorId) : null;
        const payee = transfer.fromActorId ? game.actors?.get(transfer.fromActorId) : null;
        if (!payer || !payee) return fail('Counter-offer credit actors could not be resolved.');
        if (creditsOf(payer) < counterCredits) return fail(`${payer.name} does not have ${formatCredits(counterCredits)} available for this counter-offer.`);
        this._tradeLifecycleLog('debug', 'Counter credit preflight passed.', transfer, {
          phase: 'preflight.counter-credits.ok',
          payerActorId: payer.id,
          payeeActorId: payee.id,
          amount: counterCredits,
          payerBalance: creditsOf(payer)
        });
      }

      if (safeArray(transfer.counterOffer.items).length) {
        const counterItemTransfer = {
          id: `${transfer.id}-counter-preflight`,
          kind: 'ownedItemTransfer',
          fromActorId: transfer.toActorId,
          fromLabel: transfer.toLabel,
          toActorId: transfer.fromActorId,
          toLabel: transfer.fromLabel,
          items: transfer.counterOffer.items
        };
        const itemValidation = this._validateOwnedItemTransfer(counterItemTransfer);
        if (!itemValidation.ok) return fail(itemValidation.error);
        this._tradeLifecycleLog('debug', 'Counter item preflight passed.', transfer, {
          phase: 'preflight.counter-items.ok',
          count: safeArray(transfer.counterOffer.items).length
        });
      }

      if (safeArray(transfer.counterOffer.assets).length) {
        const counterAssetTransfer = {
          id: `${transfer.id}-counter-assets-preflight`,
          kind: 'ownedAssetTransfer',
          fromActorId: transfer.toActorId,
          fromLabel: transfer.toLabel,
          toActorId: transfer.fromActorId,
          toLabel: transfer.fromLabel,
          assets: transfer.counterOffer.assets
        };
        const assetValidation = this._validateOwnedAssetTransfer(counterAssetTransfer);
        if (!assetValidation.ok) return fail(assetValidation.error);
        this._tradeLifecycleLog('debug', 'Counter asset preflight passed.', transfer, {
          phase: 'preflight.counter-assets.ok',
          count: safeArray(transfer.counterOffer.assets).length
        });
      }
    }

    this._tradeLifecycleLog('debug', 'Trade settlement preflight passed.', transfer, {
      phase: 'preflight.ok',
      includeCounter,
      suppressRequestedCredits
    });
    return { ok: true };
  }

  static async _executeAtomicTradeSettlement({ thread, transfer, actors = [], preflight = null, operation = null, failureEventType = 'trade-atomic-failed', failurePrefix = 'Trade settlement failed' } = {}) {
    this._tradeLifecycleLog('debug', 'Atomic settlement requested.', transfer, {
      phase: 'atomic.requested',
      threadId: thread?.id ?? null,
      actorInputCount: safeArray(actors).length,
      failureEventType,
      failurePrefix
    });
    this._appendTradeAtomicEvent(transfer, { phase: 'atomic.requested', status: 'started', message: 'Atomic settlement requested.', threadId: thread?.id ?? null });

    if (typeof operation !== 'function') {
      const error = 'No trade settlement operation was provided.';
      this._tradeLifecycleError(error, transfer, new Error(error), { phase: 'atomic.no-operation', threadId: thread?.id ?? null, failureEventType });
      this._appendTradeAtomicEvent(transfer, { phase: 'atomic.no-operation', status: 'failed', message: error, error, threadId: thread?.id ?? null });
      return { success: false, error };
    }

    let validation = { ok: true };
    try {
      this._tradeLifecycleLog('debug', 'Atomic preflight starting.', transfer, { phase: 'atomic.preflight.start', threadId: thread?.id ?? null });
      this._appendTradeAtomicEvent(transfer, { phase: 'atomic.preflight.start', status: 'started', message: 'Preflight validation started.', threadId: thread?.id ?? null });
      validation = typeof preflight === 'function' ? preflight() : { ok: true };
    } catch (err) {
      validation = { ok: false, error: err?.message || 'Trade preflight threw an exception.' };
      this._tradeLifecycleError('Atomic preflight threw an exception.', transfer, err, { phase: 'atomic.preflight.exception', threadId: thread?.id ?? null });
      this._appendTradeAtomicEvent(transfer, { phase: 'atomic.preflight.exception', status: 'failed', message: 'Preflight threw an exception.', error: validation.error, threadId: thread?.id ?? null, preflight: true, rollbackOk: true });
    }

    if (!validation?.ok) {
      const error = validation?.error || 'Trade preflight failed.';
      this._tradeLifecycleLog('warn', 'Atomic preflight failed. No mutation will be attempted.', transfer, {
        phase: 'atomic.preflight.failed',
        threadId: thread?.id ?? null,
        error
      });
      this._appendTradeAtomicEvent(transfer, { phase: 'atomic.preflight.failed', status: 'failed', message: 'Preflight failed before mutation.', error, threadId: thread?.id ?? null, rollbackOk: true, preflight: true });
      if (thread && transfer) {
        await this._publishSystemMessage(thread, `${failurePrefix}: ${error}. No trade state was changed.`, { eventType: failureEventType, transferId: transfer.id, rollbackOk: true, preflight: true });
      }
      return { success: false, error, rollbackOk: true, preflight: true };
    }

    this._tradeLifecycleLog('debug', 'Atomic preflight passed.', transfer, { phase: 'atomic.preflight.ok', threadId: thread?.id ?? null });
    this._appendTradeAtomicEvent(transfer, { phase: 'atomic.preflight.ok', status: 'passed', message: 'Preflight validation passed.', threadId: thread?.id ?? null });
    const actorList = safeArray(actors).filter(actor => actor?.id);
    const uniqueActors = Array.from(new Map(actorList.map(actor => [actor.id, actor])).values());
    this._tradeLifecycleLog('debug', 'Capturing atomic rollback snapshots.', transfer, {
      phase: 'atomic.snapshot.start',
      threadId: thread?.id ?? null,
      actorCount: uniqueActors.length,
      actorIds: uniqueActors.map(actor => actor.id),
      actorNames: uniqueActors.map(actor => actor.name)
    });
    const snapshots = uniqueActors.map(actor => this._tradeSnapshotRoot(actor));
    this._tradeLifecycleLog('debug', 'Atomic rollback snapshots captured.', transfer, {
      phase: 'atomic.snapshot.complete',
      threadId: thread?.id ?? null,
      snapshotCount: snapshots.length
    });
    this._appendTradeAtomicEvent(transfer, { phase: 'atomic.snapshot.complete', status: 'captured', message: 'Rollback snapshots captured.', threadId: thread?.id ?? null, snapshotCount: snapshots.length, actorIds: uniqueActors.map(actor => actor.id) });

    try {
      this._tradeLifecycleLog('info', 'Atomic settlement operation starting.', transfer, { phase: 'atomic.operation.start', threadId: thread?.id ?? null });
      this._appendTradeAtomicEvent(transfer, { phase: 'atomic.operation.start', status: 'started', message: 'Settlement mutation started.', threadId: thread?.id ?? null, snapshotCount: snapshots.length });
      const result = await operation();
      if (result === false || result?.success === false) {
        throw new Error(result?.error || 'Trade settlement operation returned failure.');
      }
      this._tradeLifecycleLog('info', 'Atomic settlement operation completed successfully.', transfer, {
        phase: 'atomic.operation.success',
        threadId: thread?.id ?? null,
        snapshotCount: snapshots.length,
        resultSummary: result === true ? 'true' : result
      });
      this._appendTradeAtomicEvent(transfer, { phase: 'atomic.operation.success', status: 'complete', message: 'Settlement mutation completed.', threadId: thread?.id ?? null, snapshotCount: snapshots.length });
      return { success: true, result, snapshots: snapshots.length };
    } catch (err) {
      this._tradeLifecycleError('Atomic settlement operation failed; rollback beginning.', transfer, err, {
        phase: 'atomic.operation.failed',
        threadId: thread?.id ?? null,
        snapshotCount: snapshots.length
      });
      this._appendTradeAtomicEvent(transfer, { phase: 'atomic.operation.failed', status: 'failed', message: 'Settlement mutation failed; rollback required.', error: err?.message || 'Unknown operation failure.', threadId: thread?.id ?? null, snapshotCount: snapshots.length });

      let rollbackOk = false;
      let rollbackError = null;
      try {
        this._tradeLifecycleLog('warn', 'Atomic rollback starting.', transfer, {
          phase: 'atomic.rollback.start',
          threadId: thread?.id ?? null,
          snapshotCount: snapshots.length
        });
        this._appendTradeAtomicEvent(transfer, { phase: 'atomic.rollback.start', status: 'started', message: 'Rollback started.', threadId: thread?.id ?? null, snapshotCount: snapshots.length });
        await this._restoreTradeSnapshots(snapshots, { source: 'HolonetMessengerService.atomicTradeRollback' });
        rollbackOk = true;
        this._tradeLifecycleLog('warn', 'Atomic rollback completed successfully.', transfer, {
          phase: 'atomic.rollback.success',
          threadId: thread?.id ?? null,
          snapshotCount: snapshots.length
        });
        this._appendTradeAtomicEvent(transfer, { phase: 'atomic.rollback.success', status: 'complete', message: 'Rollback completed successfully.', threadId: thread?.id ?? null, snapshotCount: snapshots.length, rollbackOk: true });
      } catch (restoreErr) {
        rollbackError = restoreErr;
        this._tradeLifecycleError('Atomic rollback failed. Manual GM reconciliation may be required.', transfer, restoreErr, {
          phase: 'atomic.rollback.failed',
          threadId: thread?.id ?? null,
          snapshotCount: snapshots.length,
          originalError: err?.message ?? null
        });
        this._appendTradeAtomicEvent(transfer, { phase: 'atomic.rollback.failed', status: 'failed', message: 'Rollback failed; manual GM reconciliation required.', error: restoreErr?.message || 'Unknown rollback failure.', threadId: thread?.id ?? null, snapshotCount: snapshots.length, rollbackOk: false });
      }

      const baseError = err?.message || 'Unknown trade settlement failure.';
      const message = rollbackOk
        ? `${failurePrefix}: ${baseError}. All trade state was restored.`
        : `${failurePrefix}: ${baseError}. Rollback failed: ${rollbackError?.message || 'unknown rollback failure'}.`;
      if (thread && transfer) {
        try {
          await this._publishSystemMessage(thread, message, { eventType: failureEventType, transferId: transfer.id, rollbackOk, rollbackError: rollbackError?.message ?? null, originalError: baseError });
        } catch (publishErr) {
          this._tradeLifecycleError('Failed to publish atomic failure system message.', transfer, publishErr, {
            phase: 'atomic.failure-message.failed',
            threadId: thread?.id ?? null,
            originalError: baseError,
            rollbackOk
          });
        }
      }
      return { success: false, error: message, rollbackOk, rollbackError: rollbackError?.message ?? null };
    }
  }

  static _validateOwnedItemTransfer(transfer = {}) {
    this._tradeLifecycleLog('debug', 'Validating owned item transfer.', transfer, { phase: 'validate.items.start' });
    const sourceActor = transfer.fromActorId ? game.actors?.get(transfer.fromActorId) : null;
    const targetActor = transfer.toActorId ? game.actors?.get(transfer.toActorId) : null;
    if (!sourceActor || !targetActor) {
      const error = 'Item transfer actors could not be resolved.';
      this._tradeLifecycleLog('warn', 'Owned item transfer validation failed.', transfer, { phase: 'validate.items.failed', error });
      return { ok: false, error };
    }
    for (const entry of safeArray(transfer.items)) {
      const sourceItem = sourceActor.items?.get?.(entry.itemId) ?? sourceActor.items?.find?.(item => item.id === entry.itemId || item._id === entry.itemId);
      if (!sourceItem) {
        const error = `${entry.name || 'Item'} is no longer on ${sourceActor.name}.`;
        this._tradeLifecycleLog('warn', 'Owned item transfer validation failed: missing item.', transfer, {
          phase: 'validate.items.missing-item',
          error,
          sourceActorId: sourceActor.id,
          itemId: entry.itemId,
          itemName: entry.name ?? null
        });
        return { ok: false, error };
      }
      const sourceQty = getItemQuantity(sourceItem);
      const requestedQty = Math.max(1, normalizeQuantity(entry.quantity, 1));
      if (sourceQty < requestedQty) {
        const error = `${sourceActor.name} no longer has enough ${sourceItem.name}.`;
        this._tradeLifecycleLog('warn', 'Owned item transfer validation failed: insufficient quantity.', transfer, {
          phase: 'validate.items.insufficient-quantity',
          error,
          sourceActorId: sourceActor.id,
          itemId: sourceItem.id,
          itemName: sourceItem.name,
          sourceQty,
          requestedQty
        });
        return { ok: false, error };
      }
    }
    this._tradeLifecycleLog('debug', 'Owned item transfer validation passed.', transfer, {
      phase: 'validate.items.ok',
      sourceActorId: sourceActor.id,
      targetActorId: targetActor.id,
      count: safeArray(transfer.items).length
    });
    return { ok: true, sourceActor, targetActor };
  }

  static _buildCounterItemEntries(actor, itemIds = []) {
    if (!actor) return [];
    const ids = new Set(safeArray(itemIds).map(id => String(id || '').trim()).filter(Boolean));
    if (!ids.size) return [];
    return (actor.items?.contents ?? [])
      .filter(item => ids.has(item.id) || ids.has(item.uuid))
      .map(item => ({
        itemId: item.id,
        uuid: item.uuid,
        name: item.name || 'Item',
        type: item.type || 'item',
        img: item.img || 'icons/svg/item-bag.svg',
        quantity: 1
      }));
  }

  static _buildCounterAssetEntries(actor, assetIds = []) {
    if (!actor) return [];
    const ids = new Set(safeArray(assetIds).map(id => String(id || '').replace(/^Actor\./, '').trim()).filter(Boolean));
    if (!ids.size) return [];
    return ownedActorLinks(actor)
      .map(link => assetActorByLink(link))
      .filter(Boolean)
      .filter(asset => ids.has(asset.id) || ids.has(String(asset.uuid || '').replace(/^Actor\./, '')))
      .map(asset => ({
        id: asset.id,
        uuid: asset.uuid || `Actor.${asset.id}`,
        name: asset.name || 'Owned Asset',
        type: asset.type || 'actor',
        typeLabel: actorAssetCategory(asset),
        img: asset.img || 'icons/svg/mystery-man.svg',
        summary: [asset.type, asset.system?.vehicleType, asset.system?.droidDegree].filter(Boolean).join(' · ')
      }));
  }

  static _validateOwnedAssetTransfer(transfer = {}) {
    this._tradeLifecycleLog('debug', 'Validating owned asset transfer.', transfer, { phase: 'validate.assets.start' });
    const sourceActor = transfer.fromActorId ? game.actors?.get(transfer.fromActorId) : null;
    const targetActor = transfer.toActorId ? game.actors?.get(transfer.toActorId) : null;
    if (!sourceActor || !targetActor) {
      const error = 'Asset transfer actors could not be resolved.';
      this._tradeLifecycleLog('warn', 'Owned asset transfer validation failed.', transfer, { phase: 'validate.assets.failed', error });
      return { ok: false, error };
    }
    const assets = safeArray(transfer.assets)
      .map(entry => game.actors?.get(String(entry?.id || entry?.uuid || '').replace(/^Actor\./, '')))
      .filter(Boolean);
    if (!assets.length) {
      const error = 'No valid ship/droid asset was selected.';
      this._tradeLifecycleLog('warn', 'Owned asset transfer validation failed: no valid assets.', transfer, { phase: 'validate.assets.none', error });
      return { ok: false, error };
    }
    const ownedIds = new Set(ownedActorLinks(sourceActor).map(link => String(link.id || '').replace(/^Actor\./, '')));
    const missing = assets.find(asset => !ownedIds.has(asset.id));
    if (missing) {
      const error = `${missing.name} is no longer linked to ${sourceActor.name}.`;
      this._tradeLifecycleLog('warn', 'Owned asset transfer validation failed: missing owner link.', transfer, {
        phase: 'validate.assets.missing-owner-link',
        error,
        sourceActorId: sourceActor.id,
        assetId: missing.id,
        assetName: missing.name,
        ownedIds: Array.from(ownedIds)
      });
      return { ok: false, error };
    }
    this._tradeLifecycleLog('debug', 'Owned asset transfer validation passed.', transfer, {
      phase: 'validate.assets.ok',
      sourceActorId: sourceActor.id,
      targetActorId: targetActor.id,
      assetIds: assets.map(asset => asset.id),
      assetNames: assets.map(asset => asset.name)
    });
    return { ok: true, sourceActor, targetActor, assets };
  }

  static async _moveOwnedAssets({ thread, transfer, assets, sourceActor, targetActor, transactionId = null, requesterId = null, source = 'holonet-asset-transfer' } = {}) {
    const ids = safeArray(assets).map(asset => asset.id).filter(Boolean);
    this._tradeLifecycleLog('debug', 'Owned asset movement requested.', transfer, {
      phase: 'assets.move.requested',
      threadId: thread?.id ?? null,
      sourceActorId: sourceActor?.id ?? null,
      targetActorId: targetActor?.id ?? null,
      assetIds: ids,
      transactionId,
      source
    });
    if (!ids.length || !sourceActor || !targetActor) {
      this._tradeLifecycleLog('warn', 'Owned asset movement skipped because movement inputs were incomplete.', transfer, {
        phase: 'assets.move.invalid-input',
        threadId: thread?.id ?? null,
        sourceActorId: sourceActor?.id ?? null,
        targetActorId: targetActor?.id ?? null,
        assetIds: ids,
        source
      });
      return false;
    }

    this._tradeLifecycleLog('debug', 'Unlinking assets from source actor.', transfer, {
      phase: 'assets.move.unlink-source.start',
      threadId: thread?.id ?? null,
      sourceActorId: sourceActor.id,
      assetIds: ids,
      source
    });
    await ActorEngine.applyMutationPlan(sourceActor, { set: removeAssetLinks(sourceActor, ids) }, { source: 'HolonetMessengerService.assetTransfer.unlinkSource', validate: true, rederive: true });
    this._tradeLifecycleLog('debug', 'Assets unlinked from source actor.', transfer, {
      phase: 'assets.move.unlink-source.complete',
      threadId: thread?.id ?? null,
      sourceActorId: sourceActor.id,
      assetIds: ids,
      source
    });

    const linkPlan = StoreAcquisitionService.buildOwnerLinkPlan(targetActor, assets, {
      ownerActor: targetActor,
      source,
      transactionId: transactionId ?? transfer?.id,
      transactionContext: 'holonet-asset-trade',
      audit: { transferId: transfer?.id ?? null, threadId: thread?.id ?? null, requesterId }
    });
    if (linkPlan) {
      this._tradeLifecycleLog('debug', 'Linking assets to target actor.', transfer, {
        phase: 'assets.move.link-target.start',
        threadId: thread?.id ?? null,
        targetActorId: targetActor.id,
        assetIds: ids,
        source
      });
      await ActorEngine.applyMutationPlan(targetActor, linkPlan, { source: 'HolonetMessengerService.assetTransfer.linkTarget', validate: true, rederive: true });
      this._tradeLifecycleLog('debug', 'Assets linked to target actor.', transfer, {
        phase: 'assets.move.link-target.complete',
        threadId: thread?.id ?? null,
        targetActorId: targetActor.id,
        assetIds: ids,
        source
      });
    }

    // FC-117: ownership moves WITH the asset. One ActorEngine write per asset replaces the permission map (Foundry merges a plain assignment, which left the
    // seller as OWNER) and moves every recorded-owner field. A mismatch after the write throws, so the atomic settlement restores credits and ownership.
    const buyerOwnership = StoreAcquisitionService.buildActorOwnership(targetActor, { includeCurrentGM: true });
    const isGmUser = userId => game.users?.get?.(userId)?.isGM === true;
    for (const asset of assets) {
      this._tradeLifecycleLog('debug', 'Updating moved asset ownership metadata.', transfer, {
        phase: 'assets.move.asset-document-update.start',
        threadId: thread?.id ?? null,
        assetId: asset.id,
        assetName: asset.name,
        sourceActorId: sourceActor.id,
        targetActorId: targetActor.id,
        source
      });
      await ActorEngine.updateActor(asset, buildAssetTradeOwnershipUpdate({
        asset, sourceActor, targetActor, buyerOwnership, isGmUser,
        trade: { source, threadId: thread?.id ?? null, transferId: transfer?.id ?? null, transferredAt: nowIso(), requesterId }
      }), { source: 'HolonetMessengerService.assetTransfer.ownership', skipValidation: true, suppressAppRefresh: true });
      const problems = verifyAssetTradeOwnership(asset, { sellerId: sourceActor.id, buyerId: targetActor.id, buyerOwnership });
      if (problems.length) throw new Error(`Ownership of ${asset.name} did not move: ${problems.join('; ')}`);
      this._tradeLifecycleLog('debug', 'Moved asset ownership metadata updated.', transfer, {
        phase: 'assets.move.asset-document-update.complete',
        threadId: thread?.id ?? null,
        assetId: asset.id,
        assetName: asset.name,
        source
      });
    }
    this._tradeLifecycleLog('info', 'Owned asset movement completed.', transfer, {
      phase: 'assets.move.complete',
      threadId: thread?.id ?? null,
      sourceActorId: sourceActor.id,
      targetActorId: targetActor.id,
      assetIds: ids,
      source
    });
    return true;
  }

  static async _executeCounterAssets({ thread, transfer, requesterId = null } = {}) {
    const entries = safeArray(transfer?.counterOffer?.assets);
    this._tradeLifecycleLog('debug', 'Counter asset settlement requested.', transfer, {
      phase: 'counter.assets.requested',
      threadId: thread?.id ?? null,
      requesterId,
      count: entries.length,
      assetNames: entries.map(entry => entry?.name).filter(Boolean)
    });
    if (!entries.length) return { success: true, count: 0, names: [] };
    const counterTransfer = {
      id: `${transfer.id}-counter-assets`,
      kind: 'ownedAssetTransfer',
      fromActorId: transfer.toActorId,
      fromLabel: transfer.toLabel,
      toActorId: transfer.fromActorId,
      toLabel: transfer.fromLabel,
      assets: entries
    };
    const validation = this._validateOwnedAssetTransfer(counterTransfer);
    if (!validation.ok) {
      this._tradeLifecycleLog('warn', 'Counter asset validation failed.', transfer, {
        phase: 'counter.assets.validation-failed',
        threadId: thread?.id ?? null,
        error: validation.error
      });
      return { success: false, error: validation.error };
    }
    const ok = await this._moveOwnedAssets({ thread, transfer: counterTransfer, assets: validation.assets, sourceActor: validation.sourceActor, targetActor: validation.targetActor, requesterId, source: 'holonet-asset-counter-offer' });
    if (!ok) {
      const error = 'Counter asset transfer failed.';
      this._tradeLifecycleLog('warn', error, transfer, { phase: 'counter.assets.failed', threadId: thread?.id ?? null });
      return { success: false, error };
    }
    this._tradeLifecycleLog('info', 'Counter asset settlement completed.', transfer, {
      phase: 'counter.assets.complete',
      threadId: thread?.id ?? null,
      count: validation.assets.length,
      assetIds: validation.assets.map(asset => asset.id),
      assetNames: validation.assets.map(asset => asset.name)
    });
    return { success: true, count: validation.assets.length, names: validation.assets.map(asset => asset.name) };
  }

  static async _executeCounterItems({ thread, transfer, requesterId = null } = {}) {
    const entries = safeArray(transfer?.counterOffer?.items);
    this._tradeLifecycleLog('debug', 'Counter item settlement requested.', transfer, {
      phase: 'counter.items.requested',
      threadId: thread?.id ?? null,
      requesterId,
      count: entries.length,
      itemNames: entries.map(entry => entry?.name).filter(Boolean)
    });
    if (!entries.length) return { success: true, count: 0 };
    const counterTransfer = {
      id: `${transfer.id}-counter`,
      kind: 'ownedItemTransfer',
      fromActorId: transfer.toActorId,
      fromLabel: transfer.toLabel,
      toActorId: transfer.fromActorId,
      toLabel: transfer.fromLabel,
      items: entries
    };
    const validation = this._validateOwnedItemTransfer(counterTransfer);
    if (!validation.ok) {
      this._tradeLifecycleLog('warn', 'Counter item validation failed.', transfer, {
        phase: 'counter.items.validation-failed',
        threadId: thread?.id ?? null,
        error: validation.error
      });
      return { success: false, error: validation.error };
    }
    const ok = await this._executeOwnedItemTransfer({ thread, transfer: counterTransfer, requesterId });
    if (!ok) {
      const error = 'Counter item transfer failed.';
      this._tradeLifecycleLog('warn', error, transfer, { phase: 'counter.items.failed', threadId: thread?.id ?? null });
      return { success: false, error };
    }
    this._tradeLifecycleLog('info', 'Counter item settlement completed.', transfer, {
      phase: 'counter.items.complete',
      threadId: thread?.id ?? null,
      count: entries.length,
      itemNames: entries.map(entry => entry?.name).filter(Boolean)
    });
    return { success: true, count: entries.length };
  }

  static async _settleCounterOffer({ thread, transfer, requesterId = null } = {}) {
    const counter = transfer?.counterOffer ?? null;
    this._tradeLifecycleLog('debug', 'Counter-offer settlement requested.', transfer, {
      phase: 'counter.settle.requested',
      threadId: thread?.id ?? null,
      requesterId,
      hasCounterOffer: Boolean(counter)
    });
    if (!counter) return { success: true };
    const sourceActor = transfer.toActorId ? game.actors?.get(transfer.toActorId) : null;
    const targetActor = transfer.fromActorId ? game.actors?.get(transfer.fromActorId) : null;
    if (!sourceActor || !targetActor) {
      const error = 'Counter-offer actors could not be resolved.';
      this._tradeLifecycleLog('warn', error, transfer, { phase: 'counter.settle.actors-missing', threadId: thread?.id ?? null });
      return { success: false, error };
    }

    const credits = parsePositiveCredits(counter.credits);
    const counterContext = transfer.kind === 'ownedItemTransfer' ? 'holonet-item-counter-offer' : 'holonet-asset-counter-offer';
    const counterReason = transfer.kind === 'ownedItemTransfer' ? 'Holonet item counter-offer' : 'Holonet asset counter-offer';
    if (credits) {
      this._tradeLifecycleLog('debug', 'Counter credit transfer starting.', transfer, {
        phase: 'counter.credits.start',
        threadId: thread?.id ?? null,
        fromActorId: sourceActor.id,
        toActorId: targetActor.id,
        amount: credits,
        requesterId
      });
      const credit = await TransactionEngine.executeCreditTransfer({
        fromActor: sourceActor,
        toActor: targetActor,
        amount: credits,
        reason: counter.memo ? `${counterReason}: ${counter.memo}` : counterReason,
        transactionContext: counterContext,
        audit: { source: counterContext, threadId: thread.id, transferId: transfer.id, requesterId }
      }, { source: 'HolonetMessengerService.assetCounterOfferCredits', validate: true, rederive: true });
      if (!credit?.success) {
        const error = credit?.error || 'Counter credit movement failed.';
        this._tradeLifecycleLog('warn', 'Counter credit transfer failed.', transfer, {
          phase: 'counter.credits.failed',
          threadId: thread?.id ?? null,
          amount: credits,
          error
        });
        return { success: false, error };
      }
      this._tradeLifecycleLog('info', 'Counter credit transfer completed.', transfer, {
        phase: 'counter.credits.complete',
        threadId: thread?.id ?? null,
        fromActorId: sourceActor.id,
        toActorId: targetActor.id,
        amount: credits,
        transactionId: credit.transferId ?? credit.transactionId ?? null
      });
    }

    const item = await this._executeCounterItems({ thread, transfer, requesterId });
    if (!item?.success) {
      this._tradeLifecycleLog('warn', 'Counter item settlement returned failure.', transfer, {
        phase: 'counter.settle.items-failed',
        threadId: thread?.id ?? null,
        error: item?.error ?? null
      });
      return item;
    }
    const asset = await this._executeCounterAssets({ thread, transfer, requesterId });
    if (!asset?.success) {
      this._tradeLifecycleLog('warn', 'Counter asset settlement returned failure.', transfer, {
        phase: 'counter.settle.assets-failed',
        threadId: thread?.id ?? null,
        error: asset?.error ?? null
      });
      return asset;
    }
    this._tradeLifecycleLog('info', 'Counter-offer settlement completed.', transfer, {
      phase: 'counter.settle.complete',
      threadId: thread?.id ?? null,
      credits,
      itemCount: item.count || 0,
      assetCount: asset.count || 0,
      assetNames: asset.names || []
    });
    return { success: true, credits, itemCount: item.count || 0, assetCount: asset.count || 0, assetNames: asset.names || [] };
  }

  static async _settleTradeCredits({ thread, transfer, requesterId = null, source = 'HolonetMessengerService.tradeCredits' } = {}) {
    const requestedCredits = parsePositiveCredits(transfer?.trade?.requestedCredits);
    this._tradeLifecycleLog('debug', 'Requested trade credit settlement evaluated.', transfer, {
      phase: 'credits.requested.evaluate',
      threadId: thread?.id ?? null,
      requesterId,
      amount: requestedCredits,
      source
    });
    if (!requestedCredits) return { success: true, amount: 0 };
    const sourceActor = transfer.fromActorId ? game.actors?.get(transfer.fromActorId) : null;
    const targetActor = transfer.toActorId ? game.actors?.get(transfer.toActorId) : null;
    if (!sourceActor || !targetActor) {
      const error = 'Trade credit actors could not be resolved.';
      this._tradeLifecycleLog('warn', error, transfer, {
        phase: 'credits.requested.actors-missing',
        threadId: thread?.id ?? null,
        sourceActorId: sourceActor?.id ?? null,
        targetActorId: targetActor?.id ?? null,
        source
      });
      return { success: false, error };
    }
    this._tradeLifecycleLog('debug', 'Requested trade credit transfer starting.', transfer, {
      phase: 'credits.requested.start',
      threadId: thread?.id ?? null,
      fromActorId: targetActor.id,
      toActorId: sourceActor.id,
      amount: requestedCredits,
      source,
      transactionContext: transfer.kind === 'ownedAssetTransfer' ? 'holonet-asset-trade' : 'holonet-item-trade'
    });
    const result = await TransactionEngine.executeCreditTransfer({
      fromActor: targetActor,
      toActor: sourceActor,
      amount: requestedCredits,
      reason: transfer.memo ? `Holonet trade: ${transfer.memo}` : 'Holonet trade',
      transactionContext: transfer.kind === 'ownedAssetTransfer' ? 'holonet-asset-trade' : 'holonet-item-trade',
      audit: { source: 'holonet-trade', threadId: thread.id, transferId: transfer.id, requesterId }
    }, { source, validate: true, rederive: true });
    if (!result?.success) {
      this._tradeLifecycleLog('warn', 'Requested trade credit transfer failed.', transfer, {
        phase: 'credits.requested.failed',
        threadId: thread?.id ?? null,
        amount: requestedCredits,
        error: result?.error ?? 'unknown credit transfer failure',
        source
      });
      return result;
    }
    this._tradeLifecycleLog('info', 'Requested trade credit transfer completed.', transfer, {
      phase: 'credits.requested.complete',
      threadId: thread?.id ?? null,
      fromActorId: targetActor.id,
      toActorId: sourceActor.id,
      amount: requestedCredits,
      source,
      transactionId: result.transferId ?? result.transactionId ?? null
    });
    return result;
  }

  static async _gmResolveAssetTransfer({ thread, recordId, action, actorId = null, counterCredits = 0, counterItemIds = [], counterAssetIds = [], counterMemo = '', assetActorId = '', primaryActorId = '', requesterId = null, senderRecipientId = null, requestId = null } = {}) {
    if (!recordId) return false;
    const message = await HolonetStorage.getRecord(recordId);
    const transfer = message?.metadata?.assetTransfer;
    if (!message || !transfer) return false;
    const requester = requesterId ? game.users?.get(requesterId) : game.user;
    const requesterIsGm = HolonetMessengerService._isRequesterGm(requesterId);
    const currentId = senderRecipientId || currentRecipientId();
    this._tradeLifecycleLog('debug', 'GM/asset transfer resolver action received.', transfer, {
      phase: 'resolver.asset.action',
      threadId: thread?.id ?? null,
      action,
      requesterId,
      senderRecipientId,
      currentId,
      requesterIsGm,
      counterItemIds: safeArray(counterItemIds),
      counterAssetIds: safeArray(counterAssetIds),
      counterCredits: parsePositiveCredits(counterCredits)
    });
    if (['complete', 'declined', 'cancelled', 'failed'].includes(transfer.status)) {
      this._tradeLifecycleLog('warn', 'Asset transfer resolver rejected action because transfer is already terminal.', transfer, {
        phase: 'resolver.asset.terminal-reject',
        threadId: thread?.id ?? null,
        action,
        currentId
      });
      return false;
    }

    if (action === 'offer-asset-counter') {
      if (!requesterIsGm && currentId !== transfer.toRecipientId) return false;
      if (transfer.status !== 'pendingRecipient') return false;
      const sourceActor = transfer.toActorId ? game.actors?.get(transfer.toActorId) : null;
      const items = this._buildCounterItemEntries(sourceActor, counterItemIds);
      const assets = this._buildCounterAssetEntries(sourceActor, counterAssetIds);
      const credits = parsePositiveCredits(counterCredits);
      const memo = String(counterMemo || '').trim();
      if (!credits && !items.length && !assets.length && !memo) return false;
      transfer.counterOffer = {
        credits,
        items,
        assets,
        memo,
        offeredByRecipientId: currentId,
        offeredByActorId: transfer.toActorId ?? null,
        offeredAt: nowIso()
      };
      this._tradeLifecycleLog('info', 'Asset counter-offer created.', transfer, {
        phase: 'resolver.asset.counter.created',
        threadId: thread?.id ?? null,
        currentId,
        credits,
        itemCount: items.length,
        assetCount: assets.length,
        memoPresent: Boolean(memo)
      });
      transfer.status = 'counterOffered';
      await HolonetStorage.saveRecord(message);
      const parts = [];
      if (credits) parts.push(formatCredits(credits));
      if (items.length) parts.push(items.map(item => item.name).join(', '));
      if (assets.length) parts.push(assets.map(asset => asset.name).join(', '));
      await this._publishSystemMessage(thread, `${transfer.toLabel} counter-offered ${parts.join(' + ') || 'alternate terms'} for ${safeArray(transfer.assets).map(asset => asset.name).join(', ') || 'an asset'}.`, { eventType: 'asset-counter-offered', transferId: transfer.id });
      return true;
    }

    if (action === 'decline-asset-counter') {
      if (transfer.status !== 'counterOffered') return false;
      if (!requesterIsGm && currentId !== transfer.fromRecipientId && currentId !== transfer.toRecipientId) return false;
      transfer.status = 'pendingRecipient';
      transfer.counterDeclinedAt = nowIso();
      transfer.counterDeclinedBy = currentId;
      await HolonetStorage.saveRecord(message);
      await this._publishSystemMessage(thread, `Counter offer for ${safeArray(transfer.assets).map(asset => asset.name).join(', ') || 'asset transfer'} was declined. Original asset offer is still awaiting recipient action.`, { eventType: 'asset-counter-declined', transferId: transfer.id });
      return true;
    }

    if (action === 'accept-asset-counter') {
      if (transfer.status !== 'counterOffered') return false;
      if (!requesterIsGm && currentId !== transfer.fromRecipientId) return false;
      const hasCounterAssets = safeArray(transfer?.counterOffer?.assets).length > 0;
      if (hasCounterAssets && assetTradeApprovalRequired() && !requesterIsGm) {
        transfer.status = 'counterPendingGm';
        transfer.counterAcceptedAt = nowIso();
        transfer.counterAcceptedBy = currentId;
        await HolonetStorage.saveRecord(message);
        await this._publishSystemMessage(thread, `Counter offer accepted by ${transfer.fromLabel}; awaiting GM approval for reciprocal asset movement.`, { eventType: 'asset-counter-awaiting-gm', transferId: transfer.id });
        return true;
      }
      const ok = await this._completeAssetCounterOffer({ thread, message, transfer, requesterId, resolvedBy: currentId });
      return ok;
    }

    if (action === 'approve-asset-counter') {
      if (!requesterIsGm) return false;
      if (transfer.status !== 'counterPendingGm') return false;
      transfer.counterApprovedAt = nowIso();
      transfer.counterApprovedBy = requesterId || game.user?.id || null;
      const ok = await this._completeAssetCounterOffer({ thread, message, transfer, requesterId, resolvedBy: currentId });
      return ok;
    }

    if (action === 'decline-asset-transfer') {
      if (!requesterIsGm && currentId !== transfer.toRecipientId) return false;
      transfer.status = 'declined';
      transfer.resolvedAt = nowIso();
      transfer.resolvedBy = currentId;
      await HolonetStorage.saveRecord(message);
      await this._publishSystemMessage(thread, `${transfer.toLabel} declined an asset transfer from ${transfer.fromLabel}.`, { eventType: 'asset-transfer-declined', transferId: transfer.id });
      return true;
    }

    if (action === 'cancel-asset-transfer') {
      if (!requesterIsGm && currentId !== transfer.fromRecipientId) return false;
      transfer.status = 'cancelled';
      transfer.resolvedAt = nowIso();
      transfer.resolvedBy = currentId;
      await HolonetStorage.saveRecord(message);
      await this._publishSystemMessage(thread, `${transfer.fromLabel} cancelled an asset transfer.`, { eventType: 'asset-transfer-cancelled', transferId: transfer.id });
      return true;
    }

    if (action === 'approve-asset-transfer') {
      if (!requesterIsGm) return false;
      if (transfer.status !== 'pendingGm') return false;
      transfer.status = 'pendingRecipient';
      transfer.approvedAt = nowIso();
      transfer.approvedBy = requesterId || game.user?.id || null;
      await HolonetStorage.saveRecord(message);
      await this._publishSystemMessage(thread, `GM approved an asset transfer from ${transfer.fromLabel} to ${transfer.toLabel}.`, { eventType: 'asset-transfer-approved', transferId: transfer.id });
      return true;
    }

    if (action !== 'accept-asset-transfer') return false;
    if (!requesterIsGm && currentId !== transfer.toRecipientId) {
      this._tradeLifecycleLog('warn', 'Asset transfer accept rejected by permission check.', transfer, {
        phase: 'resolver.asset.accept.permission-reject',
        threadId: thread?.id ?? null,
        action,
        currentId,
        expectedRecipientId: transfer.toRecipientId,
        requesterIsGm
      });
      return false;
    }
    this._tradeLifecycleLog('info', 'Asset transfer accept requested; settlement path beginning.', transfer, {
      phase: 'resolver.asset.accept.start',
      threadId: thread?.id ?? null,
      currentId,
      requesterId
    });
    const atomic = await this._executeAtomicTradeSettlement({
      thread,
      transfer,
      actors: this._collectTradeSettlementActors(transfer),
      preflight: () => this._preflightTradeSettlement(transfer),
      operation: () => this._executeAssetTransfer({ thread, transfer, requesterId }),
      failureEventType: 'asset-trade-atomic-failed',
      failurePrefix: 'Asset trade failed'
    });
    const ok = Boolean(atomic?.success && atomic.result !== false);
    transfer.status = ok ? 'complete' : 'failed';
    transfer.resolvedAt = nowIso();
    transfer.resolvedBy = currentId;
    if (!ok) transfer.failureReason = atomic?.error || 'Atomic asset trade settlement failed.';
    this._tradeLifecycleLog(ok ? 'info' : 'warn', ok ? 'Asset transfer resolved complete.' : 'Asset transfer resolved failed.', transfer, {
      phase: ok ? 'resolver.asset.accept.complete' : 'resolver.asset.accept.failed',
      threadId: thread?.id ?? null,
      currentId,
      failureReason: transfer.failureReason ?? null
    });
    await HolonetStorage.saveRecord(message);
    return ok;
  }

  static async _completeItemCounterOffer({ thread, message, transfer, requesterId = null, resolvedBy = null } = {}) {
    this._tradeLifecycleLog('info', 'Item counter-offer completion requested.', transfer, {
      phase: 'resolver.item.counter-complete.start',
      threadId: thread?.id ?? null,
      requesterId,
      resolvedBy
    });
    const atomic = await this._executeAtomicTradeSettlement({
      thread,
      transfer,
      actors: this._collectTradeSettlementActors(transfer, { includeCounter: true }),
      preflight: () => this._preflightTradeSettlement(transfer, { includeCounter: true, suppressRequestedCredits: true }),
      operation: async () => {
        const counter = await this._settleCounterOffer({ thread, transfer, requesterId });
        if (!counter?.success) throw new Error(counter?.error || 'Counter settlement failed.');
        const ok = await this._executeOwnedItemTransfer({ thread, transfer: { ...transfer, trade: { ...(transfer.trade ?? {}), requestedCredits: 0 } }, requesterId });
        if (!ok) throw new Error('Original item transfer failed after counter settlement.');
        return { success: true, counter };
      },
      failureEventType: 'item-counter-atomic-failed',
      failurePrefix: 'Item counter-offer failed'
    });

    const ok = Boolean(atomic?.success);
    transfer.status = ok ? 'complete' : 'failed';
    transfer.resolvedAt = nowIso();
    transfer.resolvedBy = resolvedBy;
    transfer.counterSettledAt = ok ? nowIso() : null;
    if (!ok) transfer.failureReason = atomic?.error || 'Atomic item counter-offer settlement failed.';
    await HolonetStorage.saveRecord(message);
    return ok;
  }

  static async _completeAssetCounterOffer({ thread, message, transfer, requesterId = null, resolvedBy = null } = {}) {
    this._tradeLifecycleLog('info', 'Asset counter-offer completion requested.', transfer, {
      phase: 'resolver.asset.counter-complete.start',
      threadId: thread?.id ?? null,
      requesterId,
      resolvedBy
    });
    const atomic = await this._executeAtomicTradeSettlement({
      thread,
      transfer,
      actors: this._collectTradeSettlementActors(transfer, { includeCounter: true }),
      preflight: () => this._preflightTradeSettlement(transfer, { includeCounter: true, suppressRequestedCredits: true }),
      operation: async () => {
        this._tradeLifecycleLog('debug', 'Atomic asset counter operation settling counter package.', transfer, {
          phase: 'resolver.asset.counter-complete.counter-settle.start',
          threadId: thread?.id ?? null
        });
        const counter = await this._settleCounterOffer({ thread, transfer, requesterId });
        if (!counter?.success) throw new Error(counter?.error || 'Counter settlement failed.');
        this._tradeLifecycleLog('debug', 'Atomic asset counter operation moving original asset without requested credits.', transfer, {
          phase: 'resolver.asset.counter-complete.original-asset.start',
          threadId: thread?.id ?? null,
          counter
        });
        const ok = await this._executeAssetTransfer({ thread, transfer: { ...transfer, trade: { ...(transfer.trade ?? {}), requestedCredits: 0 } }, requesterId });
        if (!ok) throw new Error('Original asset transfer failed after counter settlement.');
        return { success: true, counter };
      },
      failureEventType: 'asset-counter-atomic-failed',
      failurePrefix: 'Asset counter-offer failed'
    });

    const ok = Boolean(atomic?.success);
    transfer.status = ok ? 'complete' : 'failed';
    transfer.resolvedAt = nowIso();
    transfer.resolvedBy = resolvedBy;
    transfer.counterSettledAt = ok ? nowIso() : null;
    if (!ok) transfer.failureReason = atomic?.error || 'Atomic asset counter-offer settlement failed.';
    this._tradeLifecycleLog(ok ? 'info' : 'warn', ok ? 'Asset counter-offer resolved complete.' : 'Asset counter-offer resolved failed.', transfer, {
      phase: ok ? 'resolver.asset.counter-complete.complete' : 'resolver.asset.counter-complete.failed',
      threadId: thread?.id ?? null,
      requesterId,
      resolvedBy,
      failureReason: transfer.failureReason ?? null,
      rollbackOk: atomic?.rollbackOk ?? null
    });
    await HolonetStorage.saveRecord(message);
    return ok;
  }

  // FC-117: a second accept of the SAME transfer while the first is settling (double click, replay) must not run a second credit + ownership move on this client.
  static _assetTradesInFlight = new Set();

  static async _executeAssetTransfer({ thread, transfer, requesterId = null } = {}) {
    const flightKey = String(transfer?.id ?? '');
    if (flightKey && this._assetTradesInFlight.has(flightKey)) {
      await this._publishSystemMessage(thread, 'Asset transfer is already being settled; nothing was repeated.', { eventType: 'asset-transfer-duplicate', transferId: transfer?.id });
      return false;
    }
    if (flightKey) this._assetTradesInFlight.add(flightKey);
    try {
      return await this._executeAssetTransferOnce({ thread, transfer, requesterId });
    } finally {
      if (flightKey) this._assetTradesInFlight.delete(flightKey);
    }
  }

  static async _executeAssetTransferOnce({ thread, transfer, requesterId = null } = {}) {
    this._tradeLifecycleLog('info', 'Asset transfer execution starting.', transfer, {
      phase: 'asset.execute.start',
      threadId: thread?.id ?? null,
      requesterId
    });
    const validation = this._validateOwnedAssetTransfer(transfer);
    if (!validation.ok) {
      this._tradeLifecycleLog('warn', 'Asset transfer execution validation failed.', transfer, {
        phase: 'asset.execute.validation-failed',
        threadId: thread?.id ?? null,
        error: validation.error
      });
      await this._publishSystemMessage(thread, `Asset transfer failed: ${validation.error}`, { eventType: 'asset-transfer-failed', transferId: transfer.id });
      return false;
    }
    const { sourceActor, targetActor, assets } = validation;

    const credit = await this._settleTradeCredits({ thread, transfer, requesterId, source: 'HolonetMessengerService.assetTradeCredits' });
    if (!credit?.success) {
      this._tradeLifecycleLog('warn', 'Asset transfer payment failed before asset movement.', transfer, {
        phase: 'asset.execute.payment-failed',
        threadId: thread?.id ?? null,
        error: credit?.error || 'Credit movement failed.'
      });
      await this._publishSystemMessage(thread, `Asset transfer payment failed: ${credit?.error || 'Credit movement failed.'}`, { eventType: 'asset-transfer-payment-failed', transferId: transfer.id });
      return false;
    }

    const ids = assets.map(asset => asset.id);
    this._tradeLifecycleLog('debug', 'Asset transfer moving owned assets.', transfer, {
      phase: 'asset.execute.move-assets.start',
      threadId: thread?.id ?? null,
      sourceActorId: sourceActor.id,
      targetActorId: targetActor.id,
      assetIds: ids,
      creditAmount: credit.amount ?? 0
    });
    const moved = await this._moveOwnedAssets({
      thread,
      transfer,
      assets,
      sourceActor,
      targetActor,
      transactionId: credit.transferId ?? credit.transactionId ?? transfer.id,
      requesterId,
      source: 'holonet-asset-transfer'
    });
    if (!moved) {
      this._tradeLifecycleLog('warn', 'Asset transfer movement returned failure.', transfer, {
        phase: 'asset.execute.move-assets.failed',
        threadId: thread?.id ?? null,
        sourceActorId: sourceActor.id,
        targetActorId: targetActor.id,
        assetIds: ids
      });
      return false;
    }

    const names = assets.map(asset => asset.name).join(', ');
    await this._publishReceiptMessage(thread, {
      title: 'Asset Transfer Receipt',
      eventType: 'asset-transfer-complete',
      lines: [`From: ${sourceActor.name}`, `To: ${targetActor.name}`, `Assets: ${names}`, credit.amount ? `Credits: ${formatCredits(credit.amount)}` : null].filter(Boolean)
    });
    await this._publishSystemMessage(thread, `${targetActor.name} received ${names} from ${sourceActor.name}.`, { eventType: 'asset-transfer-complete', toActorId: targetActor.id, assetIds: ids });
    this._tradeLifecycleLog('info', 'Asset transfer execution completed.', transfer, {
      phase: 'asset.execute.complete',
      threadId: thread?.id ?? null,
      sourceActorId: sourceActor.id,
      targetActorId: targetActor.id,
      assetIds: ids,
      assetNames: assets.map(asset => asset.name),
      creditAmount: credit.amount ?? 0
    });
    return true;
  }

  static async _executeOwnedItemTransfer({ thread, transfer, requesterId = null } = {}) {
    this._tradeLifecycleLog('info', 'Owned item transfer execution starting.', transfer, {
      phase: 'item.execute.start',
      threadId: thread?.id ?? null,
      requesterId
    });
    const validation = this._validateOwnedItemTransfer(transfer);
    if (!validation.ok) {
      this._tradeLifecycleLog('warn', 'Owned item transfer execution validation failed.', transfer, {
        phase: 'item.execute.validation-failed',
        threadId: thread?.id ?? null,
        error: validation.error
      });
      await this._publishSystemMessage(thread, `Item transfer failed: ${validation.error}`, { eventType: 'item-transfer-failed', transferId: transfer.id });
      return false;
    }
    const { sourceActor, targetActor } = validation;

    const credit = await this._settleTradeCredits({ thread, transfer, requesterId, source: 'HolonetMessengerService.itemTradeCredits' });
    if (!credit?.success) {
      this._tradeLifecycleLog('warn', 'Owned item transfer payment failed before item movement.', transfer, {
        phase: 'item.execute.payment-failed',
        threadId: thread?.id ?? null,
        error: credit?.error || 'Credit movement failed.'
      });
      await this._publishSystemMessage(thread, `Item trade payment failed: ${credit?.error || 'Credit movement failed.'}`, { eventType: 'item-transfer-payment-failed', transferId: transfer.id });
      return false;
    }

    const createData = [];
    const updates = [];
    const deletes = [];
    const names = [];
    for (const entry of safeArray(transfer.items)) {
      const sourceItem = sourceActor.items?.get?.(entry.itemId) ?? sourceActor.items?.find?.(item => item.id === entry.itemId || item._id === entry.itemId);
      if (!sourceItem) throw new Error(`${entry.name || 'Item'} is no longer on ${sourceActor.name}.`);
      const sourceQty = getItemQuantity(sourceItem);
      const requestedQty = Math.max(1, normalizeQuantity(entry.quantity, 1));
      if (sourceQty < requestedQty) throw new Error(`${sourceActor.name} no longer has enough ${sourceItem.name}.`);
      const data = foundry.utils.deepClone(entry.data || (sourceItem.toObject ? sourceItem.toObject() : sourceItem));
      delete data._id;
      data.flags ??= {};
      data.flags['foundryvtt-swse'] ??= {};
      data.flags['foundryvtt-swse'].holonetTransfer = { source: 'holonet-owned-item-transfer', threadId: thread.id, transferId: transfer.id, fromActorId: sourceActor.id, grantedAt: nowIso(), requesterId };
      setItemQuantityOnData(data, requestedQty);
      createData.push(data);
      names.push(`${sourceItem.name} x${requestedQty}`);
      if (sourceQty === requestedQty) {
        deletes.push(sourceItem.id);
      } else {
        updates.push({ _id: sourceItem.id, [itemQuantityUpdatePath(sourceItem)]: sourceQty - requestedQty });
      }
    }
    if (!createData.length) {
      this._tradeLifecycleLog('warn', 'Owned item transfer had no item create payloads.', transfer, {
        phase: 'item.execute.no-create-data',
        threadId: thread?.id ?? null
      });
      return false;
    }

    this._tradeLifecycleLog('debug', 'Owned item movement plan built.', transfer, {
      phase: 'item.execute.plan-built',
      threadId: thread?.id ?? null,
      sourceActorId: sourceActor.id,
      targetActorId: targetActor.id,
      createCount: createData.length,
      updateCount: updates.length,
      deleteCount: deletes.length,
      itemNames: names
    });

    try {
      if (updates.length) {
        this._tradeLifecycleLog('debug', 'Decrementing source item quantities.', transfer, { phase: 'item.execute.decrement.start', threadId: thread?.id ?? null, count: updates.length });
        await ActorEngine.updateEmbeddedDocuments(sourceActor, 'Item', updates, { source: 'HolonetMessengerService.itemTransfer.decrement' });
        this._tradeLifecycleLog('debug', 'Source item quantities decremented.', transfer, { phase: 'item.execute.decrement.complete', threadId: thread?.id ?? null, count: updates.length });
      }
      if (deletes.length) {
        this._tradeLifecycleLog('debug', 'Deleting fully transferred source items.', transfer, { phase: 'item.execute.delete.start', threadId: thread?.id ?? null, count: deletes.length, itemIds: deletes });
        await ActorEngine.deleteEmbeddedDocuments(sourceActor, 'Item', deletes, { source: 'HolonetMessengerService.itemTransfer.remove' });
        this._tradeLifecycleLog('debug', 'Fully transferred source items deleted.', transfer, { phase: 'item.execute.delete.complete', threadId: thread?.id ?? null, count: deletes.length, itemIds: deletes });
      }
      this._tradeLifecycleLog('debug', 'Creating transferred items on target actor.', transfer, { phase: 'item.execute.create.start', threadId: thread?.id ?? null, count: createData.length, targetActorId: targetActor.id });
      await ActorEngine.createEmbeddedDocuments(targetActor, 'Item', createData, { source: 'HolonetMessengerService.itemTransfer.create' });
      this._tradeLifecycleLog('debug', 'Transferred items created on target actor.', transfer, { phase: 'item.execute.create.complete', threadId: thread?.id ?? null, count: createData.length, targetActorId: targetActor.id });
    } catch (err) {
      this._tradeLifecycleError('Owned item movement failed after payment stage.', transfer, err, {
        phase: 'item.execute.movement-exception',
        threadId: thread?.id ?? null,
        creditAmount: credit?.amount ?? 0,
        sourceActorId: sourceActor.id,
        targetActorId: targetActor.id
      });
      if (credit?.amount) {
        try {
          this._tradeLifecycleLog('warn', 'Attempting immediate credit compensation after item movement failure.', transfer, {
            phase: 'item.execute.compensation.start',
            threadId: thread?.id ?? null,
            amount: credit.amount,
            fromActorId: sourceActor.id,
            toActorId: targetActor.id
          });
          await TransactionEngine.executeCreditTransfer({
            fromActor: sourceActor,
            toActor: targetActor,
            amount: credit.amount,
            reason: 'Holonet item trade compensation after item movement failure',
            transactionContext: 'holonet-item-trade',
            audit: { source: 'holonet-item-trade-compensation', threadId: thread.id, transferId: transfer.id, requesterId, originalTransferId: credit.transferId ?? null }
          }, { source: 'HolonetMessengerService.itemTradeCompensation', validate: true, rederive: true });
          this._tradeLifecycleLog('warn', 'Immediate credit compensation completed; atomic rollback will still restore captured state.', transfer, {
            phase: 'item.execute.compensation.complete',
            threadId: thread?.id ?? null,
            amount: credit.amount
          });
        } catch (compensationErr) {
          this._tradeLifecycleError('Immediate credit compensation failed; atomic rollback will attempt full restore.', transfer, compensationErr, {
            phase: 'item.execute.compensation.failed',
            threadId: thread?.id ?? null,
            amount: credit.amount,
            originalError: err?.message ?? null
          });
        }
      }
      throw err;
    }

    await this._publishReceiptMessage(thread, {
      title: transfer?.trade?.requestedCredits ? 'Item Trade Receipt' : 'Item Transfer Receipt',
      eventType: 'item-transfer-complete',
      lines: [`From: ${sourceActor.name}`, `To: ${targetActor.name}`, `Items: ${names.join(', ')}`, credit.amount ? `Credits: ${formatCredits(credit.amount)}` : null].filter(Boolean)
    });
    await this._publishSystemMessage(thread, `${targetActor.name} received ${names.join(', ')} from ${sourceActor.name}.`, { eventType: 'item-transfer-complete', toActorId: targetActor.id, itemNames: names });
    this._tradeLifecycleLog('info', 'Owned item transfer execution completed.', transfer, {
      phase: 'item.execute.complete',
      threadId: thread?.id ?? null,
      sourceActorId: sourceActor.id,
      targetActorId: targetActor.id,
      itemNames: names,
      creditAmount: credit.amount ?? 0
    });
    return true;
  }

  static async _gmGrantItems({ thread, recipientId, itemUuids = [], requesterId = null, eventType = 'item-grant', source = 'holonet-item-grant' } = {}) {
    const recipient = this._recipientFromStableId(recipientId);
    const targetActor = recipient?.actorId ? game.actors?.get(recipient.actorId) : null;
    if (!targetActor) return false;
    const requestedUuids = safeArray(itemUuids).map(String).filter(Boolean);
    const createdNames = [];
    const createData = [];
    const resolutionErrors = [];
    for (const uuid of requestedUuids) {
      try {
        const item = await fromUuid(uuid);
        if (!item) {
          resolutionErrors.push(`Item could not be resolved: ${uuid}`);
          continue;
        }
        const data = item.toObject ? item.toObject() : foundry.utils.deepClone(item);
        delete data._id;
        data.flags ??= {};
        data.flags['foundryvtt-swse'] ??= {};
        data.flags['foundryvtt-swse'].holonetGrant = { source, threadId: thread.id, uuid, grantedAt: nowIso(), requesterId };
        createData.push(data);
        createdNames.push(item.name || 'Item');
      } catch (err) {
        resolutionErrors.push(`Item grant resolution failed for ${uuid}: ${err?.message || err}`);
        console.warn('[Holonet] Failed resolving item grant', uuid, err);
      }
    }
    if (!createData.length) return false;
    if (eventType === 'job-item-payout' && resolutionErrors.length) {
      await this._publishSystemMessage(thread, `Job item payout failed: ${resolutionErrors.join('; ')}`, { eventType: 'job-item-payout-failed', toActorId: targetActor.id, errors: resolutionErrors });
      return false;
    }

    const applyGrant = async () => {
      await ActorEngine.createEmbeddedDocuments(targetActor, 'Item', createData, { source });
      return { success: true, count: createData.length };
    };
    if (eventType === 'job-item-payout') {
      const atomic = await this._executeAtomicJobRewardSettlement({
        thread,
        actors: [targetActor],
        context: { rewardType: 'items', itemCount: createData.length, targetActorId: targetActor.id, requesterId },
        operation: applyGrant
      });
      if (!atomic?.success) return false;
    } else {
      await applyGrant();
    }

    await this._publishReceiptMessage(thread, {
      title: 'Item Delivery Receipt',
      eventType,
      lines: [`${targetActor.name} received ${createdNames.join(', ')}`]
    });
    await this._publishSystemMessage(thread, `${targetActor.name} received ${createdNames.length} item(s): ${createdNames.join(', ')}.`, { eventType, toActorId: targetActor.id, itemNames: createdNames });
    return true;
  }

  static async markThreadRead(threadId, recipientId = currentRecipientId()) {
    if (!threadId || !recipientId) return false;
    if (!game.user?.isGM) {
      HolonetSocketService.emitRequest('mark-thread-read', { threadId, recipientId });
      return true;
    }
    await this._gmMarkThreadRead(threadId, recipientId);
    return true;
  }

  static async _gmMarkThreadRead(threadId, recipientId) {
    const thread = await HolonetStorage.getThread(threadId);
    if (!thread) return false;
    const changed = [];
    for (const messageId of thread.messageIds ?? []) {
      const message = await HolonetStorage.getRecord(messageId);
      if (!message) continue;
      if (message.isUnreadBy(recipientId)) {
        message.markRead(recipientId);
        changed.push(message);
      }
    }
    if (changed.length) await HolonetStorage.saveRecords(changed);
    const payload = { type: 'thread-read', threadId, recipientId, recordIds: changed.map(record => record.id), source: SOURCE_FAMILY.MESSENGER };
    Hooks.callAll('swseHolonetUpdated', payload);
    HolonetSocketService.emitSync(payload);
    return true;
  }

  static async getUnreadMessageCount(recipientId = currentRecipientId()) {
    if (!recipientId) return 0;
    const records = await HolonetStorage.getRecordsForRecipient(recipientId, ['published']);
    return records.filter(r => r.type === RECORD_TYPE.MESSAGE && r.isUnreadBy(recipientId)).length;
  }
}
