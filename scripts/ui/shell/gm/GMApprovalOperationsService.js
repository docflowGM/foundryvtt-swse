import { SettingsHelper } from "/systems/foundryvtt-swse/scripts/utils/settings-helper.js";
import { SWSELogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";
import { normalizeCredits } from "/systems/foundryvtt-swse/scripts/utils/credit-normalization.js";
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { TransactionEngine } from "/systems/foundryvtt-swse/scripts/engine/store/transaction-engine.js";
import { LedgerService } from "/systems/foundryvtt-swse/scripts/engine/store/ledger-service.js";
import { StoreEngine } from "/systems/foundryvtt-swse/scripts/engine/store/store-engine.js";
import { publishedUnitCostOf } from "/systems/foundryvtt-swse/scripts/engine/store/acquisition-record.js";
import { verifyApprovalQuote } from "/systems/foundryvtt-swse/scripts/engine/store/store-approval-quote.js";
import { STORE_DROID_APPROVAL_KIND, verifyDroidConstructionApproval, buildCustomDroidActorData, constructionAlreadyDelivered } from "/systems/foundryvtt-swse/scripts/engine/store/store-droid-construction.js";
import { GameSessionStore } from "/systems/foundryvtt-swse/scripts/games/game-session-store.js";
import { GameCreditEscrowService } from "/systems/foundryvtt-swse/scripts/games/wagers/game-credit-escrow-service.js";
import { requestShellRender } from "/systems/foundryvtt-swse/scripts/ui/shell/request-shell-render.js";
import { mutateShellOnly } from "/systems/foundryvtt-swse/scripts/ui/shell/mutate-and-repaint.js";
import { VehicleFactory } from "/systems/foundryvtt-swse/scripts/engine/vehicles/vehicle-factory.js";

/**
 * GMApprovalOperationsService
 *
 * Orchestrates GM approval decisions for the Approvals surface while keeping
 * credits, purchases, assets, and game payouts inside their existing SSOTs:
 * TransactionEngine, StoreEngine, ActorEngine, and GameCreditEscrowService.
 */
export class GMApprovalOperationsService {
  static parseApprovalKey(key) {
    const text = String(key || '');
    const cut = text.indexOf(':');
    const kind = cut < 0 ? text : text.slice(0, cut);
    const rawId = cut < 0 ? '' : text.slice(cut + 1);
    if (kind === 'droid' && rawId) return { kind, actorId: rawId };
    if (kind === 'custom') return { kind, index: Number(rawId) };
    // TI-3 (TX-10): a custom approval addressed by the record's OWN persistent id; the queue index is resolved fresh at the moment of the action.
    if (kind === 'custom-id' && rawId) return { kind: 'custom', approvalId: rawId, index: -1 };
    if (kind === 'game' && rawId) return { kind, sessionId: rawId };
    return { kind: null, index: -1, actorId: null, sessionId: null };
  }

  /**
   * The CURRENT queue index of a parsed custom approval. An id that is no longer in the queue (already approved, denied or removed by another GM/tab) resolves
   * to -1 — never to whatever record now occupies the old slot. A legacy index key resolves to itself. Read synchronously, immediately before use.
   */
  static resolveCustomIndex(parsed) {
    if (!parsed?.approvalId) return Number.isInteger(parsed?.index) ? parsed.index : -1;
    const approvals = SettingsHelper.getArray('pendingCustomPurchases', []);
    return approvals.findIndex((entry) => String(entry?.id || '').trim() === String(parsed.approvalId).trim());
  }

  static async approveRequest(host, key, options = {}) {
    const parsed = this.parseApprovalKey(key);
    if (parsed.kind === 'droid') return this.approveDroid(host, parsed.actorId);
    if (parsed.kind === 'custom') return this.approvePendingCustom(host, this.resolveCustomIndex(parsed), { expectedId: parsed.approvalId ?? null });
    if (parsed.kind === 'game') return this.approveGameSettlement(host, parsed.sessionId, options);
    ui?.notifications?.error?.('Invalid approval request.');
    return false;
  }

  static async finalizeWithEdits(host, key, formData) {
    try {
      const parsed = this.parseApprovalKey(key);
      if (parsed.kind === 'game') {
        const data = formData ? new FormData(formData) : new FormData();
        const approvedPayout = this._approvalNumberValue(data.get('approvedPayout'));
        const reason = String(data.get('metadata.gmSettlementReason') ?? '').trim();
        await this.approveRequest(host, key, { payoutAmount: approvedPayout, reason, decision: 'custom' });
        return true;
      }
      await this.applyInlineApprovalEdits(host, key, formData);
      return this.approveRequest(host, key);
    } catch (err) {
      SWSELogger.error('[GMApprovalOperationsService] Error finalizing approval edits:', err);
      ui?.notifications?.error?.(`Failed to finalize approval: ${err.message}`);
      return false;
    }
  }

  static async denyRequest(host, key, reason = '') {
    const parsed = this.parseApprovalKey(key);
    if (parsed.kind === 'droid') return this.rejectDroid(host, parsed.actorId, reason);
    if (parsed.kind === 'custom') return this.denyPendingCustom(host, this.resolveCustomIndex(parsed), reason, { expectedId: parsed.approvalId ?? null });
    if (parsed.kind === 'game') return this.denyGameSettlement(host, parsed.sessionId, reason);
    ui?.notifications?.error?.('Invalid approval request.');
    return false;
  }

  static async previewPendingCustom(host, index) {
    if (index < 0 || index >= (host?.storeApprovals?.length ?? 0)) {
      ui?.notifications?.error?.('Invalid approval index');
      return false;
    }

    const approval = host.storeApprovals[index];
    const actor = game.actors.get(approval.draftActorId) ?? game.actors.get(approval.ownerActorId);
    if (actor) actor.sheet.render(true);
    return true;
  }

  static async editPendingCustom(host, index) {
    host.selectedApprovalKey = `custom:${index}`;
    host.approvalEditMode = true;
    host.approvalDenyMode = false;
    await (requestShellRender(host, { reason: 'gm-approval-operation-refresh' }));
    return true;
  }



  /**
   * The CURRENT queue index of `approval`. TI-3 (review TI3-R1): a record with an id is found by that id or NOT AT ALL — it never falls back to the old index,
   * which after another operation removed it names a different request. An id-less legacy record may use the old index only if the entry there is
   * still byte-identical to the record (the one way its identity can be established); otherwise -1.
   */
  static _findApprovalIndexById(approvals = [], approval = {}, fallbackIndex = -1) {
    const id = String(approval?.id || '').trim();
    if (id) return approvals.findIndex((entry) => String(entry?.id || '').trim() === id);
    if (fallbackIndex >= 0 && fallbackIndex < approvals.length && JSON.stringify(approvals[fallbackIndex]) === JSON.stringify(approval)) return fallbackIndex;
    return -1;
  }

  /** Whether `approval` is still in the live pending queue (strict identity, see _findApprovalIndexById). */
  static isStillPending(approval, hintIndex = -1) {
    return this._findApprovalIndexById(SettingsHelper.getArray('pendingCustomPurchases', []), approval, hintIndex) >= 0;
  }

  /**
   * TI-3 (review TI3-R6): compare a request an approvals surface RENDERED with the live queue. 'ok' = the same request, unchanged; 'gone' = it is no longer
   * pending; 'changed' = its id is still queued but the live record differs from what the surface showed (cost, payload or notes were edited since), so acting on
   * the rendered copy would charge or approve something the GM did not see. Only 'ok' may be acted on.
   */
  static checkPending(approval, hintIndex = -1) {
    const approvals = SettingsHelper.getArray('pendingCustomPurchases', []);
    const at = this._findApprovalIndexById(approvals, approval, hintIndex);
    if (at < 0) return { status: 'gone', live: null };
    return JSON.stringify(approvals[at]) === JSON.stringify(approval) ? { status: 'ok', live: approvals[at], index: at } : { status: 'changed', live: approvals[at], index: at };
  }

  /** Evidence that a draft actor has NOT been approved: the markers the store checkout writes and approval clears. */
  static _looksLikePendingDraft(draft) {
    const sw = draft?.flags?.['foundryvtt-swse'] ?? {};
    return sw.draftOnly === true || sw.pendingApproval === true || draft?.system?.storeAcquisition?.pendingApproval === true;
  }

  static _acquiredTransactionId(draft) {
    return draft?.system?.storeAcquisition?.transactionId ?? draft?.flags?.['foundryvtt-swse']?.storeAcquisition?.transactionId ?? null;
  }

  /**
   * The destructive half of a denial, shared by every approvals surface. TI-3 (review TI3-R2): identity, queue membership, acquisition state and pending
   * state are all re-read UNDER the (owner, draft) decision lock — the same lock an approval of that asset takes — immediately before the delete; anything
   * ambiguous refuses to delete an actor. Resolves { outcome, ... }:
   *   denied | stale-approved (asset kept, stale entry removed) | missing (no longer pending) | ambiguous (an index cannot identify an id-bearing record)
   *   | busy (an approval of this asset is running) | uncertain (cannot confirm it is still an unapproved draft: nothing deleted).
   * Same client only (L1): another client, or a direct document write, is not coordinated.
   */
  static async decideDenial({ approvalId = null, index = -1, host = null } = {}) {
    let approvals = SettingsHelper.getArray('pendingCustomPurchases', []);
    const at = approvalId ? approvals.findIndex((entry) => String(entry?.id || '').trim() === String(approvalId).trim()) : index;
    const denial = approvals[at];
    if (!denial) return { outcome: 'missing' };
    if (!approvalId && String(denial.id || '').trim()) return { outcome: 'ambiguous', denial };

    const release = TransactionEngine.acquireAssetDecisionLock(denial.ownerActorId, denial.draftActorId);
    if (!release) return { outcome: 'busy', denial };
    try {
      approvals = SettingsHelper.getArray('pendingCustomPurchases', []);
      const now = this._findApprovalIndexById(approvals, denial, at);
      if (now < 0) return { outcome: 'missing', denial };
      const draft = game.actors.get(denial.draftActorId) ?? null;
      if (draft) {
        const acquired = this._acquiredTransactionId(draft);
        if (acquired) {
          await this._removeApprovalFromQueue(denial, now, host);
          return { outcome: 'stale-approved', denial, draft, transactionId: acquired };
        }
        if (!this._looksLikePendingDraft(draft)) return { outcome: 'uncertain', denial, draft };
        await draft.delete();
      }
      await this._removeApprovalFromQueue(denial, now, host);
      return { outcome: 'denied', denial, deleted: !!draft };
    } finally {
      release();
    }
  }

  static _approvalModSummary(approval = {}) {
    const build = approval.modificationData ?? approval.buildSpec ?? {};
    const mods = Array.isArray(build.modifications) ? build.modifications : [];
    return mods.map((mod) => ({
      id: mod?.id ?? null,
      name: mod?.name ?? mod?.id ?? 'Modification',
      category: mod?.category ?? null,
      ep: normalizeCredits(mod?.emplacementPoints ?? mod?.ep ?? 0),
      cost: normalizeCredits(mod?.finalCost ?? mod?.cost ?? 0),
      nonstandard: !!mod?.nonstandard,
      availability: mod?.availability ?? mod?.avail ?? null
    }));
  }

  static _buildCustomApprovalAudit(approval = {}, draftActor = null, assetName = 'Custom asset', cost = 0) {
    const build = approval.modificationData ?? approval.buildSpec ?? {};
    const stockShip = build.stockShip ?? approval.stockShip ?? null;
    const modifications = this._approvalModSummary(approval);
    return {
      approvalId: approval.id ?? null,
      approvalType: approval.type ?? draftActor?.type,
      draftActorId: approval.draftActorId,
      itemName: assetName,
      itemNames: [assetName],
      itemCount: 1,
      source: `GM Datapad - Custom ${approval.type === 'droid' ? 'Droid' : 'Ship/Vehicle'} Approval`,
      gmNotes: approval.metadata?.gmNotes ?? '',
      ownerPlayerId: approval.ownerPlayerId ?? null,
      edited: !!approval.metadata?.gmNotes,
      approvalReason: approval.metadata?.approvalReason ?? approval.approvalReason ?? null,
      shipyard: stockShip ? {
        frameName: stockShip.name ?? approval.vehicleTemplateName ?? null,
        frameCost: normalizeCredits(stockShip.cost ?? 0),
        unusedEmplacementPoints: normalizeCredits(stockShip.unusedEmplacementPoints ?? stockShip.unusedEP ?? 0),
        modifications,
        modificationCost: modifications.reduce((sum, mod) => sum + normalizeCredits(mod.cost), 0),
        totalCost: normalizeCredits(cost)
      } : null
    };
  }

  static async _removeApprovalFromQueue(approval = {}, fallbackIndex = -1, host = null) {
    const approvals = SettingsHelper.getArray('pendingCustomPurchases', []);
    const index = this._findApprovalIndexById(approvals, approval, fallbackIndex);
    if (index < 0) return false;
    approvals.splice(index, 1);
    await this._setPendingCustomPurchases(approvals, host);
    return true;
  }



  static resolveDroidOwnerActor(droidActor) {
    if (!droidActor) return null;
    const droidSystems = droidActor.system?.droidSystems ?? {};
    const system = droidActor.system ?? {};
    const flags = droidActor.flags ?? {};
    const swseFlags = flags['foundryvtt-swse'] ?? flags['foundryvtt-swse'] ?? {};
    const storeFlags = swseFlags.storeAcquisition ?? flags.storeAcquisition ?? {};
    const pendingFlags = swseFlags.pendingApproval ?? flags.pendingApproval ?? {};
    const candidates = [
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

  static async approveDroid(host, actorId) {
    const actor = game.actors.get(actorId);
    if (!actor) {
      ui?.notifications?.error?.('Actor not found');
      return false;
    }

    const droidData = actor.system?.droidSystems;
    if (droidData?.stateMode !== 'PENDING') {
      ui?.notifications?.warn?.('This droid is not pending approval');
      return false;
    }

    // The recorded total is the BUILD's declared figure, held on the draft actor; the Store cannot re-quote a design snapshot
    // (see buildDroidWithBuilder). It therefore never debits silently: a missing/zero figure is refused (no free droid), and
    // the GM must explicitly authorize the exact amount, which is recorded as an auditable GM price authorization.
    const cost = normalizeCredits(droidData.credits?.spent || droidData.totalCost || 0);
    if (!(cost > 0)) {
      ui?.notifications?.error?.(`Cannot approve ${actor.name}: no valid construction cost is recorded. Nothing was charged.`);
      return false;
    }
    const ownerActor = this.resolveDroidOwnerActor(actor);
    if (!ownerActor) {
      ui?.notifications?.error?.(`Cannot approve ${actor.name}: no owning character actor could be resolved for the credit charge.`);
      return false;
    }

    const authorized = await foundry.applications.api.DialogV2.confirm({
      window: { title: 'Authorize droid price' },
      content: `<p>Charge <strong>${cost.toLocaleString()}</strong> credits to <strong>${foundry.utils.escapeHTML?.(ownerActor.name) ?? ownerActor.name}</strong> for the droid <strong>${foundry.utils.escapeHTML?.(actor.name) ?? actor.name}</strong>?</p><p>This is the amount declared by the build. The Store has not independently verified it; your confirmation is recorded as a GM price authorization.</p>`,
      rejectClose: false
    });
    if (!authorized) return false;

    try {
      // Credit debit, ownership link, and droid FINALIZE state apply as ONE
      // commerce transaction: both owner and droid are snapshotted and restored
      // together if a leg fails (best effort, outcome verified and reported by
      // TransactionEngine — NOT multi-document atomic). Previously credits were
      // deducted first and the droid finalized in separate updates, so a later
      // failure could leave the owner charged for a droid that stayed PENDING.
      const approvalResult = await TransactionEngine.executeAssetApprovalTransaction({
        actor: ownerActor,
        assetActor: actor,
        cost,
        reason: `GM approved pending droid build: ${actor.name}`,
        transactionContext: 'store-custom-approval',
        audit: {
          approvalType: 'droid',
          itemName: actor.name,
          itemNames: [actor.name],
          itemCount: 1,
          ownerActorId: ownerActor.id,
          ownerActorName: ownerActor.name,
          draftActorId: actor.id,
          priceAuthority: 'gm-authorized-declared-cost',
          gmAuthorizedCost: cost,
          gmAuthorizedBy: game.user?.id ?? null,
          source: 'GM Datapad - Pending Droid Approval'
        },
        assetUpdates: {
          'system.droidSystems.stateMode': 'FINALIZED',
          'system.ownedByActorId': ownerActor.id,
          'system.ownedByActorName': ownerActor.name
        }
      }, {
        source: 'GMApprovalOperationsService.approveDroid',
        validate: true,
        rederive: true
      });

      if (!approvalResult?.success) {
        ui?.notifications?.error?.(`Failed to approve droid: ${approvalResult?.error ?? 'transaction failed'}`);
        return false;
      }
      const transactionId = approvalResult.transactionId ?? null;

      // The approval is COMMITTED. Everything below is bookkeeping and cannot undo it or report it as failed.
      const failures = [];
      await this._afterCommit(failures, 'build history', async () => {
        const buildHistory = Array.isArray(droidData.buildHistory) ? [...droidData.buildHistory] : [];
        buildHistory.push({
          timestamp: Date.now(),
          action: 'approved',
          approvedAt: new Date().toLocaleString(),
          ownerActorId: ownerActor.id,
          ownerActorName: ownerActor.name,
          transactionId
        });
        await ActorEngine.updateActor(actor, { 'system.droidSystems.buildHistory': buildHistory });
      });
      await this._afterCommit(failures, 'resolved hook', async () => {
        Hooks.call('swseApprovalResolved', {
          approval: {
            id: `droid-${actor.id}`,
            type: 'droid',
            draftActorId: actor.id,
            ownerActorId: ownerActor.id,
            ownerActorName: ownerActor.name,
            costCredits: cost,
            draftData: { name: actor.name }
          },
          actor: ownerActor,
          ownerActor,
          ownerActorId: ownerActor.id,
          targetActor: actor,
          targetActorId: actor.id,
          decision: 'approved',
          decidedBy: game.user?.name ?? 'GM'
        });
      });
      await this._afterCommit(failures, 'refresh', () => this._resetApprovalState(host));
      this._reportCommitted(failures, `Droid "${actor.name}" approved for ${ownerActor.name}`);
      return true;
    } catch (err) {
      SWSELogger.error('[GMApprovalOperationsService] Error approving droid:', err);
      ui?.notifications?.error?.(`Failed to approve droid: ${err.message}`);
      return false;
    }
  }

  static async rejectDroid(host, actorId, reason = '') {
    const actor = game.actors.get(actorId);
    if (!actor) {
      ui?.notifications?.error?.('Actor not found');
      return false;
    }

    const droidData = actor.system?.droidSystems;
    if (droidData?.stateMode !== 'PENDING') {
      ui?.notifications?.warn?.('This droid is not pending approval');
      return false;
    }

    // G35: the owner is optional; resolve it through the same authority approveDroid uses.
    const ownerActor = this.resolveDroidOwnerActor(actor);

    try {
      await ActorEngine.updateActor(actor, { 'system.droidSystems.stateMode': 'REJECTED' });
    } catch (err) {
      SWSELogger.error('[GMApprovalOperationsService] Error rejecting droid:', err);
      ui?.notifications?.error?.(`Failed to reject droid: ${err.message}`);
      return false;
    }

    // Commit boundary: the rejection is committed. Everything below is post-commit bookkeeping.
    const failures = [];
    await this._afterCommit(failures, 'build history', async () => {
      const buildHistory = Array.isArray(droidData.buildHistory) ? [...droidData.buildHistory] : [];
      buildHistory.push({
        timestamp: Date.now(),
        action: 'rejected',
        rejectedAt: new Date().toLocaleString(),
        reason
      });
      await ActorEngine.updateActor(actor, { 'system.droidSystems.buildHistory': buildHistory });
    }, 'rejection');

    await this._afterCommit(failures, 'resolved hook', async () => {
      Hooks.call('swseApprovalResolved', {
        approval: {
          id: `droid-${actor.id}`,
          type: 'droid',
          draftActorId: actor.id,
          ownerActorId: ownerActor?.id ?? null,
          ownerActorName: ownerActor?.name ?? null,
          draftData: { name: actor.name }
        },
        actor: ownerActor ?? actor,
        ownerActor,
        ownerActorId: ownerActor?.id ?? null,
        targetActor: actor,
        targetActorId: actor.id,
        decision: 'denied',
        decidedBy: game.user?.name ?? 'GM',
        reason
      });
    }, 'rejection');

    await this._afterCommit(failures, 'refresh', () => this._resetApprovalState(host), 'rejection');

    // The notification is post-commit too: a throwing notifier must not turn the committed rejection into a rejected promise.
    try {
      this._reportCommitted(failures, `Droid "${actor.name}" rejected${reason ? ` — ${reason}` : ''}`, 'rejection');
    } catch (err) {
      SWSELogger.warn('[GMApprovalOperationsService] Droid rejection is committed, but its notification failed', err);
    }
    return true;
  }

  static async approveGameSettlement(host, sessionId, { payoutAmount = null, reason = '', decision = 'recommended' } = {}) {
    const session = GameSessionStore.getSession(sessionId);
    if (!session) {
      ui?.notifications?.error?.('Game settlement session not found.');
      return false;
    }

    const credits = session.escrow?.credits ?? {};
    const recommended = credits.payoutMode === 'table-credit-balances'
      ? Number(credits.payoutRequested ?? Object.values(credits.payoutBalances ?? {}).reduce((sum, value) => sum + (Number(value) || 0), 0))
      : Number(credits.policy?.recommendedPayout ?? credits.payoutApproved ?? credits.payoutRequested ?? credits.pot ?? 0);
    const approved = payoutAmount === null || payoutAmount === undefined ? recommended : Number(payoutAmount);

    const result = await GameCreditEscrowService.approvePendingSettlement(session, {
      payoutAmount: Number.isFinite(approved) ? Math.max(0, Math.floor(approved)) : 0,
      decision,
      reason,
      by: game.user?.id ?? null
    });
    if (!result?.ok) {
      ui?.notifications?.error?.(result?.error || 'Game settlement approval failed.');
      return false;
    }

    await this._resetApprovalState(host);
    ui?.notifications?.info?.('Game settlement approved.');
    return true;
  }

  static async denyGameSettlement(host, sessionId, reason = '') {
    const session = GameSessionStore.getSession(sessionId);
    if (!session) {
      ui?.notifications?.error?.('Game settlement session not found.');
      return false;
    }

    const result = await GameCreditEscrowService.approvePendingSettlement(session, {
      payoutAmount: 0,
      decision: 'denied',
      reason: String(reason || '').trim() || 'GM denied the game payout settlement.',
      by: game.user?.id ?? null
    });
    if (!result?.ok) {
      ui?.notifications?.error?.(result?.error || 'Game settlement denial failed.');
      return false;
    }

    await this._resetApprovalState(host);
    ui?.notifications?.info?.('Game settlement denied.');
    return true;
  }

  static async applyInlineApprovalEdits(_host, key, formData) {
    const parsed = this.parseApprovalKey(key);
    const edits = this._collectInlineApprovalEdits(formData);
    if (!edits.hasChanges) return false;

    if (parsed.kind === 'game') return false;

    if (parsed.kind === 'droid') {
      const actor = game.actors.get(parsed.actorId);
      if (!actor) throw new Error('Droid actor not found.');

      const actorUpdates = { ...edits.actorUpdates };
      if (!('system.droidSystems.credits.spent' in actorUpdates) && 'costCredits' in edits.approvalUpdates) {
        actorUpdates['system.droidSystems.credits.spent'] = edits.approvalUpdates.costCredits;
        actorUpdates['system.droidSystems.totalCost'] = edits.approvalUpdates.costCredits;
      }
      if (Object.keys(actorUpdates).length) await ActorEngine.updateActor(actor, actorUpdates);

      const gmNotes = edits.metadataUpdates['metadata.gmNotes'];
      const systemsSummary = edits.metadataUpdates['metadata.systemsSummary'];
      if (gmNotes || systemsSummary) {
        await ActorEngine.updateActor(actor, {
          'flags.foundryvtt-swse.gmApprovalNotes': {
            notes: gmNotes || '',
            systemsSummary: systemsSummary || '',
            updatedAt: Date.now(),
            updatedBy: game.user?.id ?? null
          }
        }, {
          source: 'GMApprovalOperationsService.applyInlineApprovalEdits.droidNotes',
          skipValidation: true
        });
      }
      return true;
    }

    if (parsed.kind === 'custom') {
      const approvals = SettingsHelper.getArray('pendingCustomPurchases', []);
      const customIndex = this.resolveCustomIndex(parsed);
      const approval = approvals[customIndex];
      if (!approval) throw new Error('Pending approval not found (it may already have been approved, denied or removed).');
      // TI-3 (review TI3-R6): an index cannot say WHICH id-bearing request to edit.
      if (!parsed.approvalId && String(approval.id || '').trim()) throw new Error('This request was addressed by list position, which cannot identify it. Reload the approvals list and try again.');

      for (const [path, value] of Object.entries(edits.approvalUpdates)) this._setNestedValue(approval, path, value);
      for (const [path, value] of Object.entries(edits.metadataUpdates)) this._setNestedValue(approval, path, value);
      this._normalizeShipyardApprovalPayload(approval);

      const draftActor = game.actors.get(approval.draftActorId);
      const actorUpdates = { ...edits.actorUpdates };
      if (draftActor?.system?.droidSystems && 'costCredits' in edits.approvalUpdates) {
        actorUpdates['system.droidSystems.credits.spent'] = edits.approvalUpdates.costCredits;
        actorUpdates['system.droidSystems.totalCost'] = edits.approvalUpdates.costCredits;
      }
      if (draftActor) await this._synchronizeApprovalToDraftActor(draftActor, approval, actorUpdates);

      approvals[customIndex] = approval;
      await this._setPendingCustomPurchases(approvals, _host);
      return true;
    }

    return false;
  }

  static async approvePendingCustom(host, index, { expectedId = null } = {}) {
    const approvals = SettingsHelper.getArray('pendingCustomPurchases', []);
    if (index < 0 || index >= approvals.length) {
      ui?.notifications?.error?.('That request is no longer pending (it may already have been approved, denied or removed).');
      return false;
    }

    const approval = approvals[index];
    // TI-3 (review TI3-R6): a queue index cannot identify an id-bearing request — after another GM/tab changed the queue it names a different one. Only an
    // id key (or a legacy record that has no id) may be approved; an id key must still match the record found.
    if (expectedId ? String(approval?.id || '').trim() !== String(expectedId).trim() : String(approval?.id || '').trim()) {
      ui?.notifications?.error?.(expectedId
        ? 'That request is no longer pending. Nothing was charged.'
        : 'This request was addressed by list position, which cannot identify it. Reload the approvals list and try again. Nothing was charged.');
      return false;
    }
    // Party Fund vehicle ammunition: the one governed settlement (revalidate, claim, debit the fund + deliver to the reserve, or restore)
    if (['vehicle-ammunition-party-fund', 'vehicle-logistics-party-fund'].includes(approval.approvalKind)) return this._approveVehicleAmmunition(host, approval);
    const ownerActor = game.actors.get(approval.ownerActorId);
    const draftActor = game.actors.get(approval.draftActorId);

    if (!ownerActor) {
      ui?.notifications?.error?.('Owner actor not found');
      return false;
    }

    if (approval.approvalKind === STORE_DROID_APPROVAL_KIND) {
      return this._approveDroidConstruction(host, index, approval, ownerActor);
    }

    if (approval.type === 'store-item' || approval.approvalKind === 'store-policy-item') {
      return this._approveStoreItemPurchase(host, index, approval, ownerActor);
    }

    if (!draftActor) {
      ui?.notifications?.error?.('Draft asset actor not found');
      return false;
    }

    const cost = normalizeCredits(approval.costCredits ?? 0);
    const currentCredits = normalizeCredits(LedgerService.getCurrentCredits(ownerActor));
    const assetName = approval.draftData?.name ?? draftActor.name ?? 'Custom asset';

    if (currentCredits < cost) {
      ui?.notifications?.error?.(`${ownerActor.name} has ${currentCredits.toLocaleString()} credits, but ${assetName} costs ${cost.toLocaleString()} credits.`);
      return false;
    }

    try {
      const audit = this._buildCustomApprovalAudit(approval, draftActor, assetName, cost);
      const approvalResult = await TransactionEngine.executeAssetApprovalTransaction({
        actor: ownerActor,
        assetActor: draftActor,
        cost,
        reason: `GM approved ${approval.type || draftActor.type || 'custom'} acquisition`,
        transactionContext: 'store-custom-approval',
        audit
      }, {
        source: 'GMApprovalOperationsService.approvePendingCustom',
        validate: true,
        rederive: true
      });

      if (!approvalResult.success) {
        ui?.notifications?.error?.(`Failed to approve: ${approvalResult.error}`);
        return false;
      }

      // The approval is COMMITTED. Everything below is bookkeeping and cannot undo it or report it as failed.
      const failures = [];
            await this._afterCommit(failures, 'queue removal', () => this._removeApprovalFromQueue(approval, index, host));
      await this._afterCommit(failures, 'approved hook', async () => {
        Hooks.callAll?.('swseCustomPurchaseApproved', {
          approval,
          actor: ownerActor,
          draftActor,
          transactionId: approvalResult.transactionId,
          decidedBy: game.user?.name ?? 'GM',
          edited: !!approval.metadata?.gmNotes
        });
      });
      await this._afterCommit(failures, 'refresh', () => this._resetApprovalState(host));
      this._reportCommitted(failures, `Approved: ${assetName}`);
      return true;
    } catch (err) {
      SWSELogger.error('[GMApprovalOperationsService] Error approving custom purchase:', err);
      ui?.notifications?.error?.(`Failed to approve: ${err.message}`);
      return false;
    }
  }

  static async denyPendingCustom(host, index, reason = '', { expectedId = null } = {}) {
    // Party Fund vehicle requests settle through their own governed service (rollback, indeterminate handling). They are id-bearing, so they are resolved by id
    // exactly like main's decideDenial does; a queue position alone never identifies one (main's TI-3 rule).
    {
      const queue = SettingsHelper.getArray('pendingCustomPurchases', []);
      const target = expectedId ? queue.find((entry) => String(entry?.id || '').trim() === String(expectedId).trim()) : queue[index];
      if (['vehicle-ammunition-party-fund', 'vehicle-logistics-party-fund'].includes(target?.approvalKind)) {
        if (!expectedId) {
          ui?.notifications?.error?.('This request was addressed by list position, which cannot identify it. Reload the approvals list and try again. Nothing was deleted.');
          return false;
        }
        return this._denyVehicleAmmunition(host, target, reason);
      }
    }
    try {
      // The destructive decision (identity, pending state, delete) is the shared core; this wrapper only reports it.
      const result = await this.decideDenial({ approvalId: expectedId, index, host });
      const denial = result.denial ?? null;
      const name = denial?.draftData?.name ?? 'Custom asset';
      switch (result.outcome) {
        case 'missing':
          ui?.notifications?.error?.('That request is no longer pending (it may already have been approved, denied or removed). Nothing was deleted.');
          return false;
        case 'ambiguous':
          ui?.notifications?.error?.('This request was addressed by list position, which cannot identify it. Reload the approvals list and try again. Nothing was deleted.');
          return false;
        case 'busy':
          ui?.notifications?.warn?.(`An approval for ${name} is in progress; try again in a moment. Nothing was deleted.`);
          return false;
        case 'uncertain':
          ui?.notifications?.warn?.(`${result.draft?.name ?? name} could not be confirmed as an unapproved draft, so it was NOT deleted and the request was left in the queue. Review it manually.`);
          return false;
        case 'stale-approved':
          await this._afterCommit([], 'refresh', () => this._resetApprovalState(host));
          ui?.notifications?.warn?.(`${result.draft.name} was already approved (transaction ${result.transactionId}); the stale request was removed and the asset was kept.`);
          return false;
        case 'denied': {
          const failures = [];
          await this._afterCommit(failures, 'denied hook', async () => {
            Hooks.callAll?.('swseCustomPurchaseDenied', {
              approval: denial,
              actor: game.actors.get(denial.ownerActorId),
              decidedBy: game.user?.name ?? 'GM',
              reason,
              noCreditsChanged: true
            });
          });
          await this._afterCommit(failures, 'refresh', () => this._resetApprovalState(host));
          this._reportCommitted(failures, `Denied: ${name}${reason ? ` — ${reason}` : ''}`);
          return true;
        }
        default:
          return false;
      }
    } catch (err) {
      SWSELogger.error('[GMApprovalOperationsService] Error denying custom purchase:', err);
      ui?.notifications?.error?.(`Failed to deny: ${err.message}`);
      return false;
    }
  }

  static async _approveVehicleAmmunition(host, approval) {
    const { VehicleAmmunitionPurchaseService } = await import('/systems/foundryvtt-swse/scripts/engine/vehicles/vehicle-ammunition-purchase-service.js');
    const r = await VehicleAmmunitionPurchaseService.approve({ requestId: approval.id });
    await this._resetApprovalState(host);
    if (r.success) ui?.notifications?.info?.(`Approved from the Party Fund: ${approval.draftData?.name}`);
    else ui?.notifications?.error?.(`Not approved (${r.reason}): no credits were deducted${r.state === 'indeterminate' ? ' -- INDETERMINATE, reconcile by hand' : ''}.`);
    return r.success === true;
  }

  static async _denyVehicleAmmunition(host, approval, reason = '') {
    const { VehicleAmmunitionPurchaseService } = await import('/systems/foundryvtt-swse/scripts/engine/vehicles/vehicle-ammunition-purchase-service.js');
    const r = await VehicleAmmunitionPurchaseService.reject({ requestId: approval.id, reason });
    await this._resetApprovalState(host);
    if (r.success) ui?.notifications?.info?.(`Rejected: ${approval.draftData?.name}${reason ? ` — ${reason}` : ''}`);
    else ui?.notifications?.error?.(`Could not reject (${r.reason}).`);
    return r.success === true;
  }

  static async _approveStoreItemPurchase(host, index, approval, ownerActor) {
    const cost = normalizeCredits(approval.costCredits ?? 0);
    const approvalItems = Array.isArray(approval.approvalItems) ? approval.approvalItems : [];
    if (!approvalItems.length) {
      ui?.notifications?.error?.('No store item payload is recorded for this approval.');
      return false;
    }

    // Re-resolve every line from the live catalog: the player's record is a request, not a quote.
    const inventory = await StoreEngine.getInventory({ useCache: true });
    if (!inventory?.success) {
      ui?.notifications?.error?.('The store catalog could not be loaded; nothing was charged.');
      return false;
    }
    const verified = verifyApprovalQuote(approval, inventory.inventory.byId);
    if (!verified.ok) {
      ui?.notifications?.error?.(`Cannot approve (${verified.reasons.join('; ')}). Nothing was charged. Deny this request and ask the player to resubmit at the current price.`);
      return false;
    }
    const purchaseItems = approvalItems.map(item => {
      const listing = inventory.inventory.byId.get(item.id) ?? null;   // verified above: the live catalog listing is the source of these figures
      return {
        id: item.id || item.policyId || null,
        policyId: item.policyId || item.id || null,
        name: item.name || 'Store item',
        type: item.type || 'item',
        finalCost: normalizeCredits(item.finalCost),
        cost: normalizeCredits(item.finalCost),
        condition: item.condition || null,
        sourceUuid: listing?.sourceUuid ?? null,
        sourceEntryKey: listing?.sourceEntryKey ?? null,
        publishedUnitCost: publishedUnitCostOf(listing, item.condition || null)
      };
    });

    const result = await StoreEngine.purchase({
      actor: ownerActor,
      items: purchaseItems,
      totalCost: cost,
      transactionContext: 'store-purchase',
      itemGrantCallback: async () => this._buildStoreItemApprovalMutationPlans(approval, inventory.inventory.byId)
    });

    if (!result.success) {
      ui?.notifications?.error?.(`Failed to approve store purchase: ${result.error}`);
      return false;
    }

    // The purchase is COMMITTED (StoreEngine keeps it committed even when its own post-commit step fails). The rest is bookkeeping.
    const failures = [];
    if (result.presentationError) failures.push(`store notification: ${result.presentationError}`);
    await this._afterCommit(failures, 'queue removal', () => this._removeApprovalFromQueue(approval, index, host));
    await this._afterCommit(failures, 'approved hook', async () => {
      Hooks.callAll?.('swseCustomPurchaseApproved', {
        approval,
        actor: ownerActor,
        draftActor: null,
        transactionId: result.transactionId,
        decidedBy: game.user?.name ?? 'GM',
        edited: !!approval.metadata?.gmNotes
      });
    });
    await this._afterCommit(failures, 'refresh', () => this._resetApprovalState(host));
    this._reportCommitted(failures, `Approved: ${approval.draftData?.name ?? 'Store purchase'}`);
    return true;
  }

  /**
   * Store-originated custom Droid. The GM approves the QUOTED amount, re-derived here from the stored build identities by the shared
   * construction-quote authority; nothing the player recorded (cost, flags, totals) decides the debit. Debit + droid creation + owner
   * link are one StoreEngine/TransactionEngine commerce transaction, so a failure cannot leave a free droid or a lost paid droid.
   */
  static async _approveDroidConstruction(host, index, approval, ownerActor) {
    const verified = verifyDroidConstructionApproval(approval);
    if (!verified.ok) {
      ui?.notifications?.error?.(`Cannot approve this droid (${verified.reasons.join('; ')}). Nothing was charged. Deny the request and ask the player to resubmit.`);
      return false;
    }
    const total = verified.total;
    const ledger = TransactionEngine.getActorTransactions(ownerActor, { contexts: ['store-purchase'] });
    if (constructionAlreadyDelivered(ledger, approval.id)) {
      ui?.notifications?.warn?.('This droid was already paid for and delivered; the stale request is being removed. Nothing was charged.');
      await this._afterCommit([], 'queue removal', () => this._removeApprovalFromQueue(approval, index, host));
      return false;
    }
    const funds = LedgerService.validateFunds(ownerActor, total);
    if (!funds.ok) {
      ui?.notifications?.error?.(`${ownerActor.name} has ${normalizeCredits(funds.current).toLocaleString()} credits; this droid is quoted at ${total.toLocaleString()}. Nothing was charged.`);
      return false;
    }
    const name = approval.approvalItems[0].name;
    const grants = (verified.quote.grants || []).map(grant => `${grant.id} (${grant.grant})`).join(', ') || 'none';
    const authorized = await foundry.applications.api.DialogV2.confirm({
      window: { title: 'Approve custom droid' },
      content: `<p>Charge <strong>${total.toLocaleString()}</strong> credits to <strong>${foundry.utils.escapeHTML?.(ownerActor.name) ?? ownerActor.name}</strong> for the custom droid <strong>${foundry.utils.escapeHTML?.(name) ?? name}</strong>?</p><p>This amount was re-quoted just now from the design's components by the shared droid construction authority. Baseline grants applied: ${foundry.utils.escapeHTML?.(grants) ?? grants}.</p>`,
      rejectClose: false
    });
    if (!authorized) return false;

    const result = await StoreEngine.purchase({
      actor: ownerActor,
      items: [{ id: approval.id, policyId: null, name, type: 'droid', finalCost: total, cost: total, condition: null }],
      totalCost: total,
      transactionContext: 'store-purchase',
      itemGrantCallback: async () => {
        const { DroidFactory } = await import('/systems/foundryvtt-swse/scripts/engine/droids/droid-factory.js');
        const data = buildCustomDroidActorData({ quote: verified.quote, name, approvalId: approval.id, owner: ownerActor });
        const plan = DroidFactory.buildMutationPlan({ droidActor: data, name });
        for (const spec of plan.create?.actors ?? []) {
          spec.data.__acquisition = { kind: 'custom-droid-construction', listingId: approval.id, sourceUuid: null, sourceEntryKey: null, unitPaid: total, publishedUnitCost: null, quantity: 1, condition: null, quoteHash: verified.quote.provenance.snapshotHash };
        }
        return [plan];
      }
    });
    if (!result.success) {
      ui?.notifications?.error?.(`Failed to approve droid: ${result.error}. Nothing was delivered unless the transaction report says otherwise.`);
      return false;
    }
    const failures = [];
    await this._afterCommit(failures, 'queue removal', () => this._removeApprovalFromQueue(approval, index, host));
    await this._afterCommit(failures, 'approved hook', async () => {
      Hooks.callAll?.('swseCustomPurchaseApproved', { approval, actor: ownerActor, draftActor: null, transactionId: result.transactionId, decidedBy: game.user?.name ?? 'GM', edited: false });
    });
    await this._afterCommit(failures, 'refresh', () => this._resetApprovalState(host));
    this._reportCommitted(failures, `Approved: ${name} (${total.toLocaleString()} cr)`);
    return true;
  }

  static async _buildStoreItemApprovalMutationPlans(approval = {}, inventoryById = new Map()) {
    const items = Array.isArray(approval.approvalItems) ? approval.approvalItems : [];
    const plans = [];
    const { createItemPlans, createDroidPlans, createVehiclePlans } = await import('/systems/foundryvtt-swse/scripts/apps/store/store-checkout.js');
    const { hydrateStoreListings } = await import('/systems/foundryvtt-swse/scripts/engine/store/store-catalog.js');
    const cartItems = [], cartDroids = [], cartVehicles = [];

    for (const item of items) {
      if (item?.stagedCustomization) throw new Error('Customized purchases have no authoritative quote and cannot be approved');
      // Everything else is rebuilt from the exact canonical source of the CURRENT listing, never from player-supplied data.
      const listing = inventoryById.get(item.id);
      if (!listing) throw new Error(`Store listing ${item.id} is no longer available`);
      if (listing.type === 'vehicle') cartVehicles.push({ id: item.id, name: item.name, cost: item.finalCost, condition: item.condition, template: listing });
      else if (listing.type === 'droid') cartDroids.push({ id: item.id, name: item.name, cost: item.finalCost, actor: listing });
      else cartItems.push({ id: item.id, name: item.name, cost: item.finalCost, item: listing });
    }

    await hydrateStoreListings([...cartItems.filter(entry => entry.item).map(entry => entry.item), ...cartDroids.map(entry => entry.actor)]);
    plans.push(...createItemPlans(cartItems));
    if (cartDroids.length) plans.push(...await createDroidPlans(cartDroids));
    if (cartVehicles.length) plans.push(...await createVehiclePlans(cartVehicles, inventoryById));
    return plans;
  }

  static _collectInlineApprovalEdits(formOrData) {
    const edits = {
      actorUpdates: {},
      approvalUpdates: {},
      metadataUpdates: {},
      hasChanges: false
    };

    const fields = formOrData?.querySelectorAll
      ? Array.from(formOrData.querySelectorAll('[data-approval-edit-field]'))
      : [];

    const entries = fields.length
      ? fields
        .map(field => ({
          name: field.name,
          value: field.value,
          original: field.dataset.original ?? ''
        }))
        .filter(entry => String(entry.value ?? '').trim() !== String(entry.original ?? '').trim())
      : Array.from(formOrData?.entries?.() ?? []).map(([name, value]) => ({ name, value, original: null }));

    for (const entry of entries) {
      const name = String(entry.name || '').trim();
      const rawValue = entry.value;
      if (!name || name === 'denialReason') continue;
      const value = this._approvalInputValue(name, rawValue);
      edits.hasChanges = true;

      if (name === 'name') {
        edits.actorUpdates.name = String(rawValue ?? '').trim() || 'Unnamed Asset';
        edits.approvalUpdates['draftData.name'] = edits.actorUpdates.name;
        continue;
      }

      if (name === 'costCredits') {
        edits.approvalUpdates.costCredits = this._approvalNumberValue(rawValue) ?? 0;
        continue;
      }

      if (name.startsWith('system.')) {
        edits.actorUpdates[name] = value;
        if (name === 'system.shields.rating') edits.actorUpdates['system.shieldRating'] = value;
        continue;
      }

      if (name.startsWith('metadata.')) {
        edits.metadataUpdates[name] = String(rawValue ?? '').trim();
        continue;
      }

      if (name.startsWith('modificationData.') || name.startsWith('buildSpec.') || name.startsWith('stockShip.')) {
        edits.approvalUpdates[name] = value;
      }
    }

    return edits;
  }

  static async _setPendingCustomPurchases(approvals, host = null) {
    const mutation = () => SettingsHelper.set('pendingCustomPurchases', approvals);
    if (host) return mutateShellOnly(host, mutation, { reason: 'gm-approval-pending-custom-update', surfaceId: 'approvals' });
    return mutation();
  }

  static _normalizeShipyardApprovalPayload(approval = {}) {
    const build = approval.modificationData ?? approval.buildSpec;
    if (!build || typeof build !== 'object') return approval;

    build.stockShip ??= approval.stockShip ?? {};
    build.modifications = Array.isArray(build.modifications) ? build.modifications : [];
    build.modifications = build.modifications
      .filter((mod) => !(mod?._remove === true || mod?._remove === 'true'))
      .map((mod) => {
        const copy = this._cloneApprovalPayload(mod) || {};
        delete copy._remove;
        if (copy.ep !== undefined && copy.emplacementPoints === undefined) copy.emplacementPoints = copy.ep;
        if (copy.cost !== undefined && copy.finalCost === undefined) copy.finalCost = copy.cost;
        return copy;
      });

    const frameCost = normalizeCredits(build.stockShip?.cost ?? build.frameCost ?? 0);
    const modCost = build.modifications.reduce((sum, mod) => sum + normalizeCredits(mod?.finalCost ?? mod?.cost ?? 0), 0);
    build.frameCost = frameCost;
    build.modificationCost = modCost;
    build.totalCost = normalizeCredits(approval.costCredits ?? build.totalCost ?? (frameCost + modCost));
    approval.modificationData = build;
    approval.buildSpec = build;
    return approval;
  }

  static _vehicleSyncUpdatesFromApproval(approval = {}, draftActor = null) {
    const build = approval.modificationData ?? approval.buildSpec;
    if (!build?.stockShip) return {};

    const actorData = VehicleFactory.buildVehicleActorData({
      ...this._cloneApprovalPayload(build),
      name: approval.draftData?.name ?? draftActor?.name,
      totalCost: normalizeCredits(approval.costCredits ?? build.totalCost ?? 0),
      contextMode: build.contextMode || 'storeConstruction'
    });

    actorData.system ??= {};
    actorData.system.storeAcquisition = {
      ...(draftActor?.system?.storeAcquisition || {}),
      ...(actorData.system.storeAcquisition || {}),
      pendingApproval: true,
      costCredits: normalizeCredits(approval.costCredits ?? build.totalCost ?? 0)
    };

    const updates = {
      name: actorData.name ?? draftActor?.name,
      img: actorData.img ?? draftActor?.img,
      system: actorData.system
    };

    return updates;
  }

  static async _synchronizeApprovalToDraftActor(draftActor, approval = {}, actorUpdates = {}) {
    const updates = { ...(actorUpdates || {}) };
    const type = approval.type === 'starship' ? 'vehicle' : (approval.type || draftActor?.type);

    if (draftActor?.type === 'vehicle' || type === 'vehicle') {
      Object.assign(updates, this._vehicleSyncUpdatesFromApproval(approval, draftActor));
    }

    if (!Object.keys(updates).length) return false;
    const flat = foundry.utils.flattenObject(updates);
    const writesHpMax = Object.prototype.hasOwnProperty.call(flat, 'system.hp.max');
    await ActorEngine.updateActor(draftActor, updates, {
      source: 'GMApprovalOperationsService.applyInlineApprovalEdits.draftSync',
      skipValidation: true,
      isRecomputeHPCall: writesHpMax
    });
    return true;
  }

  static _approvalNumberValue(value) {
    const normalized = String(value ?? '').trim();
    if (!normalized) return null;
    const numeric = Number(normalized);
    return Number.isFinite(numeric) ? numeric : null;
  }

  static _approvalInputValue(name, value) {
    if (/credits|cost|hp|max|value|rating|damageReduction|total|misc|base|armor|dr|crew|passengers|strength|dexterity|intelligence|emplacementPoints|finalCost/i.test(name)) {
      const numeric = this._approvalNumberValue(value);
      return numeric ?? value;
    }
    return value;
  }

  static _setNestedValue(target, path, value) {
    if (!target || !path) return;
    if (globalThis.foundry?.utils?.setProperty) {
      foundry.utils.setProperty(target, path, value);
      return;
    }
    const keys = String(path).split('.').filter(Boolean);
    const finalKey = keys.pop();
    let cursor = target;
    for (const key of keys) {
      cursor[key] ??= {};
      cursor = cursor[key];
    }
    if (finalKey) cursor[finalKey] = value;
  }

  static _cloneApprovalPayload(value) {
    if (value === undefined || value === null) return value;
    if (globalThis.foundry?.utils?.deepClone) return foundry.utils.deepClone(value);
    try { return structuredClone(value); } catch (_err) { return JSON.parse(JSON.stringify(value)); }
  }

  static _stripApprovalDocumentIdentity(data = {}) {
    const clone = this._cloneApprovalPayload(data) || {};
    delete clone._id;
    delete clone.id;
    return clone;
  }

  /**
   * TI-3: approval follow-ups (history mirror, queue removal, hooks, refresh, notification) are bookkeeping AFTER a transaction that already committed.
   * A failure in one is recorded and reported as a warning; it never turns a committed approval into a "Failed to approve" (which invites a second charge).
   */
  static async _afterCommit(failures, label, step, noun = 'approval') {
    try {
      await step();
    } catch (err) {
      SWSELogger.warn(`[GMApprovalOperationsService] Post-commit step "${label}" failed; the ${noun} itself is committed`, err);
      failures.push(`${label}: ${err?.message ?? err}`);
    }
  }

  static _reportCommitted(failures, message, noun = 'approval') {
    const verb = noun === 'approval' ? 'approve' : 'reject';
    if (failures.length) ui?.notifications?.warn?.(`${message} — but some follow-up steps failed (${failures.join('; ')}). The ${noun} itself is committed; do not ${verb} it again.`);
    else ui?.notifications?.info?.(message);
  }

  static async _resetApprovalState(host) {
    host.selectedApprovalKey = null;
    host.approvalEditMode = false;
    host.approvalDenyMode = false;
    await (requestShellRender(host, { reason: 'gm-approval-operation-refresh' }));
  }
}

export default GMApprovalOperationsService;
