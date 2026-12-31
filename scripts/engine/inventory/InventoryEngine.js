/**
 * InventoryEngine
 *
 * Handles all inventory mutations through ActorEngine.
 * Enforces:
 *   - Single equipped armor rule
 *   - Stackable vs unique item types
 *   - No direct item.update() or item.delete()
 */

import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { LightsaberLightSync } from "/systems/foundryvtt-swse/scripts/utils/lightsaber-light-sync.js";
import { WeaponVisualProfileResolver } from "/systems/foundryvtt-swse/scripts/engine/visuals/weapon-visual-profile-resolver.js";
import { isEnergyShieldItem, isArmorItemEquipped, resolveArmorData } from "/systems/foundryvtt-swse/scripts/items/armor-data-resolver.js";
import { isPersonalShieldActive, getShieldActivationMarker, isEncounterMarkerOpen, currentEncounterKey, SHIELD_ACTIVATION_FLAG, NARRATIVE_ENCOUNTER_KEY } from "/systems/foundryvtt-swse/scripts/engine/effects/armor-usage-resolver.js";
import { reconcilePersonalShieldOperation } from "/systems/foundryvtt-swse/scripts/items/personal-shield-reconciliation.js";
import { isItemActivated } from "/systems/foundryvtt-swse/scripts/engine/inventory/item-activation-state.js";
import { resolveActionCost } from "/systems/foundryvtt-swse/scripts/engine/feats/action-speed-runtime-patches.js";
import { ActionEconomyConsumption } from "/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-consumption.js";
import { planEquipmentIntent, executeEquipmentIntent, reconcileEquipmentTransaction, RECONCILE_STATUS, GM_LOCAL_CONTEXT, OWNER_LOCAL_CONTEXT, OUTCOME as EQUIPMENT_OUTCOME, EquipmentIntentError } from "/systems/foundryvtt-swse/scripts/engine/equipment/equipment-state-coordinator.js";
import { acquireRequestId, settleRequestId } from "/systems/foundryvtt-swse/scripts/engine/equipment/equipment-request-identity.js";
import { logEquipmentEvent } from "/systems/foundryvtt-swse/scripts/engine/equipment/equipment-diagnostics.js";
import { readCombatReadiness, isWeaponHeld, describeAttackBlock } from "/systems/foundryvtt-swse/scripts/engine/equipment/combat-readiness.js";
import { readJournal, unresolvedItemIds, JOURNAL_STATUS } from "/systems/foundryvtt-swse/scripts/engine/equipment/equipment-transaction-journal.js";

const STACKABLE_TYPES = ["consumable", "equipment", "misc", "ammo"];

const NON_STACKABLE_TYPES = ["weapon", "armor", "shield", "lightsaber"];

/**
 * Equipment-journal evidence for one Item (read-only): { readable, requestIds }. An unreadable journal is reported as such, never as "nothing
 * pending": deleting a weapon then could destroy the evidence G36 compares.
 */
function equipmentEvidenceFor(actor, itemId) {
  try {
    const journal = readJournal(actor?.flags?.['foundryvtt-swse']?.equipmentTxn);
    if (journal.status === JOURNAL_STATUS.INVALID) return { readable: false, requestIds: [] };
    if (journal.status !== JOURNAL_STATUS.VALID) return { readable: true, requestIds: [] };
    return { readable: true, requestIds: (unresolvedItemIds(journal.entries).get(itemId) ?? []).map((t) => t.requestId) };
  } catch { return { readable: false, requestIds: [] }; }
}

function isTruthyState(value) {
  if (value === true || Number(value) === 1) return true;
  if (value && typeof value === "object") {
    return isTruthyState(value.value ?? value.current ?? value.active ?? value.equipped ?? value.state);
  }
  return ["true", "1", "yes", "equipped", "worn", "held", "readied", "ready", "on", "active"].includes(String(value || "").toLowerCase());
}

async function spendItemAction(actor, actionType, item, reason) {
  const result = await ActionEconomyConsumption.spend(actor, actionType, { source: "inventory-item-state", actionName: `${item?.name ?? "Item"}: ${reason}`, itemId: item?.id ?? null }, { notify: true });
  if (result?.allowed === false || result?.permitted === false) return { ok: false, result, rollback: async () => {} };
  return { ok: true, result, rollback: result?.rollback ?? (async () => {}) };
}

const isWeaponItem = (item) => ["weapon", "lightsaber"].includes(String(item?.type ?? "").toLowerCase());

async function readWeaponEntry(actor, itemId, deps = {}) {
  const readiness = readCombatReadiness(actor, deps);
  const entry = readiness.state?.weapons.find((w) => w.itemId === itemId) ?? null;
  return entry ? { ...entry, speciesEvidence: readiness.speciesEvidence.status } : null;
}

function reasonOfStatus(status, plan, outcome) {
  if (status === EQUIPMENT_OUTCOME.REJECTED_PRECONDITION) return plan?.issues?.[0]?.code ?? "rejected";
  if (status === EQUIPMENT_OUTCOME.NOT_ESTABLISHED) return "target-posture-not-established";
  return String(status).toLowerCase().replace(/_/g, "-");
}

function messageOfStatus(status, plan, outcome) {
  switch (status) {
    case EQUIPMENT_OUTCOME.CHOICE_REQUIRED: return "Choose the appendages (and grip) to use; nothing is selected automatically.";
    case EQUIPMENT_OUTCOME.NO_AUTHORITATIVE_EXECUTOR: return "Equipment changes need an authorized GM execution context; nothing was changed.";
    case EQUIPMENT_OUTCOME.REJECTED_NOT_GM: return "Only a GM client can change equipment state right now; nothing was changed.";
    case EQUIPMENT_OUTCOME.REJECTED_NOT_OWNER: return "Only the owner of this character (or a GM) can change its weapons; nothing was changed.";
    case EQUIPMENT_OUTCOME.DEFERRED_RULES_REVIEW: return "That change has no established rule yet (deferred for rules review); nothing was changed.";
    case EQUIPMENT_OUTCOME.CONFLICT_UNRESOLVED: return "That would collide with another weapon; stow or move it first. Nothing was changed.";
    case EQUIPMENT_OUTCOME.UNRESOLVED_TRANSACTION: return "An earlier equipment change for this weapon is unresolved.";
    case EQUIPMENT_OUTCOME.COMMITTED: return null;
    default: return (outcome?.issues ?? plan?.issues ?? [])[0]?.message ?? null;
  }
}


function isEnergyShield(item) {
  return isEnergyShieldItem(item);
}


async function defaultChooseShieldClass(item, shieldRating) {
  const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
  if (!DialogV2?.prompt) return null;
  return DialogV2.prompt({
    window: { title: "Choose Shield Class" },
    content: `<p>Shield Rating ${shieldRating} matches no published class (5-10 light, 15-20 medium, 25+ heavy). Choose the class this shield uses; it is recorded as a GM determination.</p><select name="cls"><option value="light">Light</option><option value="medium">Medium</option><option value="heavy">Heavy</option></select>`,
    ok: { label: "Record class", callback: (_e, button) => button.form.elements.cls.value },
    rejectClose: false,
  });
}

export class InventoryEngine {
  /**
   * Toggle equip status for an item.
   * For armor: unequip all other armor first (single equipped rule).
   * Weapons are NOT handled here: their posture is owned by the equipment-state coordinator (see requestWeaponPosture).
   */
  static async toggleEquip(actor, itemId) {
    const item = actor?.items?.get(itemId);
    if (!actor || !item) return;

    // Weapons: posture is owned by the equipment-state coordinator (Draw/Stow cost, explicit appendages and grip); never a free toggle.
    if (isWeaponItem(item)) return this.toggleWeaponReadied(actor, itemId);

    const currentEquipped = isTruthyState(item.system?.equipped)
      || isTruthyState(item.system?.isEquipped)
      || isTruthyState(item.system?.equippable?.equipped);
    const newValue = !currentEquipped;
    const isLightsaber = WeaponVisualProfileResolver.isLightsaber(item);

    const updates = [];

    // Shields are modeled as armor items and resolved through the armor SSOT.
    const itemArmor = item.type === "armor" ? resolveArmorData(item) : null;
    const isShield = itemArmor?.isEnergyShield === true;
    const isBodyArmor = item.type === "armor" && !isShield;

    // If equipping BODY armor, unequip other equipped BODY armor first.
    // Do NOT unequip shields.
    if (newValue === true && isBodyArmor) {
      const otherBodyArmor = actor.items.filter(i => {
        if (i.id === itemId) return false;
        if (i.type !== "armor") return false;
        if (i.system?.equipped !== true) return false;

        return !isEnergyShield(i);
      });

      for (const armorItem of otherBodyArmor) {
        updates.push({
          _id: armorItem.id,
          "system.equipped": false
        });
      }
    }

    // If equipping a shield, allow body armor to remain equipped.
    // Just toggle the shield itself.

    const itemUpdate = {
      _id: itemId,
      "system.equipped": newValue
    };

    // Some generated items mirror equip state in legacy/nested fields. Keep
    // those mirrors in sync so starter lightsabers and other carried weapons
    // can actually be unequipped instead of being re-read as equipped.
    if (item.system?.isEquipped !== undefined) itemUpdate["system.isEquipped"] = newValue;
    if (item.system?.equippable && typeof item.system.equippable === "object") {
      itemUpdate["system.equippable.equipped"] = newValue;
    }
    if (item.flags?.['foundryvtt-swse']?.equipped !== undefined) itemUpdate["flags.foundryvtt-swse.equipped"] = newValue;

    updates.push(itemUpdate);

    await ActorEngine.updateOwnedItems(actor, updates, {
      source: "InventoryEngine.toggleEquip"
    });

    if (isLightsaber) {
      await LightsaberLightSync.syncActorTokenLight(actor, item);
    }
  }


  /**
   * Toggle an item's active state through the inventory engine.
   *
   * V2 contract: sheets may request the toggle, but this engine owns the
   * mutation. Lightsaber token light remains a visual consumer of item state,
   * not a sheet-side effect.
   */
  static async toggleActivated(actor, itemId, options = {}) {
    const item = actor?.items?.get?.(itemId);
    if (!item) return { ok: false, reason: "missing-item" };
    const active = isEnergyShield(item) ? isPersonalShieldActive(item) : isItemActivated(item);
    return this.setActivated(actor, itemId, !active, options);
  }

  /**
   * FC-083 (SH-4): record the GM's class for a shield whose Shield Rating matches no published class (5-10 light, 15-20 medium, 25+ heavy).
   * GM only (authority read from game.user here, never from a caller flag). Stored as a custom determination with the acting GM and time,
   * never as a printed class. A shield with a published class is not overridden.
   */
  static async setShieldClass(actor, itemId, shieldClass, { deps = {} } = {}) {
    const item = actor?.items?.get?.(itemId);
    if (!actor || !item) return { ok: false, reason: "missing-item" };
    if (!game?.user?.isGM) return { ok: false, reason: "gm-only" };
    const cls = String(shieldClass || "").toLowerCase();
    if (!["light", "medium", "heavy"].includes(cls)) return { ok: false, reason: "invalid-class" };
    if (!isEnergyShield(item)) return { ok: false, reason: "not-a-shield" };
    const data = resolveArmorData(item);
    if (data.classSource === "published-band") return { ok: false, reason: "published-class" };
    // The determination is recorded SEPARATELY from the item's own data (class and rating are never rewritten), with the stated and published
    // classes for audit, and is bound to the Shield Rating it was made for.
    await ActorEngine.updateOwnedItems(actor, [{
      _id: itemId,
      "flags.foundryvtt-swse.shieldClassDetermination": { class: cls, source: "gm-override", gmUserId: game.user.id, gmName: game.user.name ?? "", at: Date.now(), shieldRating: data.shieldRating, statedClass: data.statedClass ?? String(item.system?.armorProficiencyRequired || ""), publishedClass: data.publishedClass ?? "" }
    }], { source: "InventoryEngine.setShieldClass" });
    return { ok: true, class: cls };
  }

  /**
   * Set an item's active state. A player-requested change is a Swift Action through the existing action economy;
   * `free: true` is for future automatic state changes. A failed spend mutates nothing.
   */
  static async setActivated(actor, itemId, activated, { free = false, deps = {} } = {}) {
    const item = actor?.items?.get?.(itemId);
    if (!actor || !item) return { ok: false, reason: "missing-item" };
    const next = activated === true;
    const shieldItem = isEnergyShield(item);
    // FC-083: an energy shield whose encounter has ended reads as inactive even if its stored flag is stale.
    const currentlyActive = shieldItem ? isPersonalShieldActive(item) : isItemActivated(item);
    if (currentlyActive === next) return { ok: true, changed: false, activated: next };

    const update = { _id: itemId, "system.activated": next };
    // isItemActivated() also reads legacy system.active; mirror it so a deactivated item cannot still read as active.
    if (item.system?.active !== undefined) update["system.active"] = next;
    const visualProfile = WeaponVisualProfileResolver.resolve(item, { actor });
    const shield = isEnergyShield(item);

    if (next && visualProfile.isLightsaber && !(await this.isWeaponDrawn(actor, item, { deps }))) return { ok: false, reason: "draw-before-activating" };
    if (next && shield && !isArmorItemEquipped(item)) return { ok: false, reason: "equip-before-activating" };
    // FC-083 (SH-4): a nonstandard Shield Rating gets no inferred class. Activation is refused, before any swift action or charge is spent,
    // until a GM records the class (custom determination, separate from a printed class). A GM activating is asked to choose it here.
    if (next && shield && ['unestablished', 'conflict'].includes(resolveArmorData(item).classSource)) {
      const sr = resolveArmorData(item).shieldRating;
      let chosen = null;
      if (game?.user?.isGM) {
        const choose = deps.chooseShieldClass ?? defaultChooseShieldClass;
        const cls = await choose(item, sr);
        if (cls) chosen = await this.setShieldClass(actor, itemId, cls, { deps });
      }
      if (!chosen?.ok) {
        ui?.notifications?.warn?.(`${item.name}: Shield Rating ${sr} has no resolved class (published: SR 5-10 light, 15-20 medium, 25+ heavy; a nonstandard rating, or a stated class that contradicts its rating, needs a GM determination). A GM must choose its class before it can be activated.`);
        return { ok: false, reason: "shield-class-unresolved" };
      }
      return this.setActivated(actor, itemId, activated, { free, deps });
    }
    // FC-083 (SH-5): once per encounter. Deactivating and re-activating does not bypass it; an encounter that began as a narrative encounter
    // stays the same encounter when initiative starts. No fixed duration timer: only an encounter end (combat deleted, or a GM ending the
    // narrative encounter) clears the marker.
    if (next && shield) {
      const marker = getShieldActivationMarker(item);
      if (marker && isEncounterMarkerOpen(marker)) {
        ui?.notifications?.warn?.(`${item.name} was already activated this encounter; it can be activated once per encounter.`);
        return { ok: false, reason: "already-activated-this-encounter" };
      }
      update[`flags.foundryvtt-swse.${SHIELD_ACTIVATION_FLAG}`] = { encounterKey: currentEncounterKey(), activatedAt: Date.now() };
    }

    if (visualProfile.isLightsaber && next) {
      update["flags.foundryvtt-swse.emitLight"] = true;
      update["flags.foundryvtt-swse.bladeColor"] = visualProfile.bladeColor;
    }

    if (shield) {
      const armorStats = resolveArmorData(item);
      const shieldRating = Number(armorStats.shieldRating ?? 0) || 0;
      const currentCharges = Number(armorStats.chargesCurrent ?? 0) || 0;
      if (next) {
        if (shieldRating <= 0) {
          ui?.notifications?.warn?.(`${item.name} has no Shield Rating to activate.`);
          return { ok: false, reason: "no-shield-rating" };
        }
        if (currentCharges <= 0) {
          ui?.notifications?.warn?.(`${item.name} has no charges remaining.`);
          return { ok: false, reason: "no-charges" };
        }
        update["system.currentSR"] = shieldRating;
        update["system.charges.current"] = Math.max(0, currentCharges - 1);
      } else {
        update["system.currentSR"] = 0;
      }
    }

    let spend = { ok: true, rollback: async () => {} };
    if (!free && (visualProfile.isLightsaber || shield)) {
      spend = await spendItemAction(actor, "swift", item, next ? "Activate" : "Deactivate");
      if (!spend.ok) return { ok: false, reason: "action-unavailable", actionType: "swift" };
    }

    try {
      await ActorEngine.updateOwnedItems(actor, [update], { source: "InventoryEngine.toggleActivated" });
    } catch (err) {
      await spend.rollback?.();
      throw err;
    }

    if (visualProfile.isLightsaber) await LightsaberLightSync.syncActorTokenLight(actor, item);
    return { ok: true, changed: true, activated: next };
  }

  /** FC-083 (SH-7): GM reconciliation of an interrupted HP + item-SR operation (see personal-shield-reconciliation.js). */
  static async reconcileShieldOperation(actor, options = {}) {
    return reconcilePersonalShieldOperation(actor, options);
  }

  /**
   * FC-083 (SH-5): end an encounter for personal energy shields. Clears active state (and the once-per-encounter marker) of shields
   * activated in that encounter; charges are NOT replenished. `combatId` ends that combat's shields; omit it to end the GM-defined
   * narrative encounter. Mutation goes through ActorEngine only.
   */
  static async endEncounter({ combatId = null, actors = null } = {}) {
    const key = combatId ? `combat:${combatId}` : NARRATIVE_ENCOUNTER_KEY;
    const list = Array.from(actors ?? globalThis.game?.actors ?? []);
    const ended = [];
    for (const actor of list) {
      const updates = [];
      for (const item of actor?.items ?? []) {
        if (!isEnergyShield(item)) continue;
        if (getShieldActivationMarker(item)?.encounterKey !== key) continue;
        updates.push({ _id: item.id ?? item._id, "system.activated": false, "system.currentSR": 0, [`flags.foundryvtt-swse.-=${SHIELD_ACTIVATION_FLAG}`]: null });
      }
      if (!updates.length) continue;
      await ActorEngine.updateOwnedItems(actor, updates, { source: "InventoryEngine.endEncounter" });
      ended.push({ actorId: actor.id, itemIds: updates.map((u) => u._id) });
    }
    return { ok: true, encounterKey: key, ended };
  }

  /**
   * Weapon posture: the ONLY entry point the inventory layer uses to change a weapon's posture. It builds nothing itself: the explicit intent goes
   * to the equipment-state coordinator (plan -> confirm -> journal -> field-scoped write -> verify -> spend -> finalize), which prices Draw/Stow and
   * Quick Draw through the existing action authority. No appendage or grip is ever chosen here; a missing choice comes back as
   * `{ ok:false, status:'CHOICE_REQUIRED', choices }`. Execution is local: GM context on a GM client, otherwise owner context (FC-002); the coordinator refuses a non-owner and writes nothing.
   * @param {Actor} actor
   * @param {{type:'stow'|'equip'|'ready', itemId:string, appendageIds?:string[], purpose?:string, grip?:string}} intent
   * @param {{requestId?:string, deps?:object}} [options]
   * @returns {Promise<{ok:boolean, changed:boolean, status:string, reason:string, message:string|null, plan?:object, outcome?:object, choices?:object[]}>}
   */
  static async requestWeaponPosture(actor, intent, { requestId = null, deps = undefined } = {}) {
    // G18: the request id belongs to the logical action and is fixed at the intent, BEFORE planning, so every retry of the same action (a second
    // click, a retry after an unknown or unresolved outcome, the choice dialog's follow-up) carries the same id into the coordinator.
    let identity;
    try {
      identity = acquireRequestId(actor, intent, { requestId });
    } catch (err) {
      if (!(err instanceof EquipmentIntentError)) throw err;
      return { ok: false, changed: false, status: "REJECTED_INVALID", reason: "invalid-intent", message: err.message, requestId: requestId ?? null };
    }
    const id = identity.requestId;
    let plan;
    try {
      plan = await planEquipmentIntent(actor, intent, deps);
    } catch (err) {
      settleRequestId(identity.key, id, "REJECTED_INVALID");
      if (!(err instanceof EquipmentIntentError)) throw err;
      return { ok: false, changed: false, status: "REJECTED_INVALID", reason: "invalid-intent", message: err.message, requestId: id };
    }
    const done = (status, extra = {}) => ({ changed: false, status, reason: reasonOfStatus(status, plan, extra.outcome), message: messageOfStatus(status, plan, extra.outcome), plan, requestId: id, ...extra });
    logEquipmentEvent("plan", { actorId: actor?.id, itemId: intent?.itemId, requestId: id, reused: identity.reused, intent: intent?.type, status: plan.status, planDigest: plan.planDigest ?? null });
    if (plan.status !== EQUIPMENT_OUTCOME.PLANNED) {
      // CHOICE_REQUIRED keeps the id: the follow-up with the chosen appendages/grip is a new intent (new digest) that the caller sends with this id
      settleRequestId(identity.key, id, plan.status);
      if (plan.status === EQUIPMENT_OUTCOME.NO_CHANGE) return { ok: true, ...done(plan.status) };
      return { ok: false, ...done(plan.status, { choices: plan.choices, conflicts: plan.conflicts }) };
    }
    // FC-002: a GM client executes as GM; any other client executes only as the authenticated owner of this actor. The context never carries an
    // identity: the coordinator reads game.user and the actor's permission itself and refuses a non-owner (REJECTED_NOT_OWNER).
    const context = (deps?.isGm ? deps.isGm() : globalThis.game?.user?.isGM === true) ? GM_LOCAL_CONTEXT : OWNER_LOCAL_CONTEXT;
    const outcome = await executeEquipmentIntent(actor, { requestId: id, intent, planDigest: plan.planDigest }, { context }, deps);
    settleRequestId(identity.key, id, outcome.status);
    const ok = outcome.status === EQUIPMENT_OUTCOME.COMMITTED;
    logEquipmentEvent("execute", { actorId: actor?.id, itemId: intent?.itemId, requestId: id, intent: intent?.type, status: outcome.status, phase: outcome.phase ?? null, verified: outcome.verified === true, finalized: outcome.finalized === true, spend: outcome.spend ?? null, issues: (outcome.issues ?? []).map((i) => i.code) });
    return { ok, ...done(outcome.status, { outcome, changed: ok }) };
  }

  /**
   * G36: GM-only reconciliation of an unresolved equipment request. Without `resolution` it returns the fresh evidence and the decisions it
   * admits (writes nothing); with one it applies that GM decision through the coordinator (never a replay, never an action spend or undo). When the
   * request is resolved, its id is released so the next click on the same action starts a new logical action.
   * @param {Actor} actor
   * @param {string} requestId
   * @param {{resolution?:'close-not-applied'|'finalize'|'finalize-without-spend'|'compensate', note?:string, deps?:object}} [options]
   */
  static async reconcileWeaponRequest(actor, requestId, { resolution = undefined, note = undefined, deps = undefined } = {}) {
    const result = await reconcileEquipmentTransaction(actor, requestId, { context: GM_LOCAL_CONTEXT, ...(resolution ? { resolution } : {}), ...(note ? { note } : {}) }, deps);
    if ((result.status === RECONCILE_STATUS.RECONCILED && result.resolved) || result.status === RECONCILE_STATUS.ALREADY_RESOLVED) {
      const digest = result.evidence?.intentDigest ?? result.intentDigest ?? null;
      if (digest) settleRequestId(`${actor?.id ?? ""}:${digest}`, requestId, "RECONCILED");
    }
    logEquipmentEvent("reconcile", { actorId: actor?.id, requestId, resolution: resolution ?? null, status: result.status, phaseBefore: result.phaseBefore ?? result.evidence?.phase ?? null, phaseAfter: result.phaseAfter ?? null, classification: result.evidence?.classification ?? null, spend: result.evidence?.spend ?? null });
    return result;
  }

  /** Whether a weapon is VERIFIED held (effective EQUIPPED or READIED) by the equipment-state reader. Declared posture alone is never enough. */
  static async isWeaponDrawn(actor, item, { deps = {} } = {}) {
    // the shared interface fails closed without authoritative species evidence, an unresolved transaction or uncertified identity
    return isWeaponHeld(actor, item, deps);
  }

  /**
   * Draw / stow a weapon. Stowing is a complete intent and goes to the coordinator. Drawing needs explicit appendages (and a grip for READIED) in
   * `options`; without them this returns CHOICE_REQUIRED and changes nothing. Move Action, Swift with Quick Draw: priced by the coordinator
   * through the existing action authority.
   */
  static async setWeaponReadied(actor, itemId, readied, options = {}) {
    const item = actor?.items?.get?.(itemId);
    if (!actor || !item) return { ok: false, reason: "missing-item" };
    if (!isWeaponItem(item)) return { ok: false, reason: "not-weapon" };
    const requestOptions = { requestId: options.requestId ?? null, deps: options.deps };
    if (readied !== true) return this.requestWeaponPosture(actor, { type: "stow", itemId }, requestOptions);
    const entry = await readWeaponEntry(actor, itemId, options.deps ?? {});
    // READIED is success only when it is VERIFIED (effective). A stored EQUIPPED weapon is held, not ready; a declared READIED that the canonical
    // resolvers do not establish is not ready either. A held weapon that still needs the transition falls through to the coordinator, which
    // returns DEFERRED_RULES_REVIEW (EQ-001) without writing or spending; nothing is inferred here.
    if (entry?.effectivePosture === "READIED" && !entry.pending && !(entry.gates?.length)) return { ok: true, changed: false, status: "NO_CHANGE", reason: "no-change", readied: true };
    if (entry?.record?.status === "valid" && entry.record.posture === "READIED") {
      return { ok: false, changed: false, status: "READINESS_NOT_VERIFIED", reason: "declared-readied-not-verified", readied: false, message: "This weapon is recorded as ready, but its appendages, grip or evidence are not verified, so it is not treated as ready.", gates: entry.gates ?? [], issues: [...(entry.effective?.issues ?? []), ...(entry.issues ?? [])].filter((i) => i.severity !== "info").map((i) => i.code) };
    }
    const intent = { type: "ready", itemId, ...(options.appendageIds ? { appendageIds: options.appendageIds } : {}), ...(options.grip ? { grip: options.grip } : {}) };
    return this.requestWeaponPosture(actor, intent, requestOptions);
  }

  /**
   * FC-002: an attack was asked for with a weapon that is not ready. A weapon that is cleanly STOWED (valid record, no gates) is drawn through the
   * same requestWeaponPosture route as the Draw button (owner/GM context, action cost through the action authority, journaled, idempotent by request
   * id); the caller then resumes the attack through its canonical path. Anything else (a held-but-not-ready weapon is EQ-001, gated, uncertified or
   * unrecorded) is NOT drawn here: the player is told why and nothing is written. Returns `{ ok, changed, status, readyForAttack, message }`;
   * `ok` is true only when the weapon is verified ready afterwards. CHOICE_REQUIRED is passed through so the sheet can ask for hands and grip.
   */
  static async readyForAttack(actor, itemId, options = {}) {
    const item = actor?.items?.get?.(itemId);
    if (!actor || !item) return { ok: false, changed: false, status: "REJECTED_INVALID", reason: "missing-item", readyForAttack: false, message: "That weapon is not one of this character's items." };
    if (!isWeaponItem(item)) return { ok: false, changed: false, status: "REJECTED_INVALID", reason: "not-weapon", readyForAttack: false, message: "That item is not a weapon." };
    const deps = options.deps ?? {};
    const entry = await readWeaponEntry(actor, itemId, deps);
    if (entry?.effectivePosture === "READIED" && !entry.pending && !(entry.gates?.length)) return { ok: true, changed: false, status: "NO_CHANGE", reason: "already-ready", readyForAttack: true };
    const stowedAndClean = entry && !entry.pending && !(entry.gates?.length) && entry.record?.status === "valid" && entry.effectivePosture === "STOWED";
    if (!stowedAndClean) return { ok: false, changed: false, status: "READINESS_NOT_ESTABLISHED", reason: "not-drawable-for-attack", readyForAttack: false, message: describeAttackBlock(actor, item, deps) ?? "This weapon cannot be drawn for an attack right now." };
    const result = await this.setWeaponReadied(actor, itemId, true, options);
    if (!result?.ok) return { ...result, readyForAttack: false };
    // success is claimed only when the reader VERIFIES the weapon ready afterwards, never from the write result alone
    const after = await readWeaponEntry(actor, itemId, deps);
    const verified = after?.effectivePosture === "READIED" && !after.pending && !(after.gates?.length);
    if (!verified) return { ...result, ok: false, status: "READINESS_NOT_VERIFIED", reason: "drawn-but-not-ready", readyForAttack: false, message: describeAttackBlock(actor, item, deps) ?? "The weapon was drawn but is not ready to attack with." };
    return { ...result, readyForAttack: true };
  }

  static async toggleWeaponReadied(actor, itemId, options = {}) {
    const item = actor?.items?.get?.(itemId);
    if (!item) return { ok: false, reason: "missing-item" };
    if (!isWeaponItem(item)) return { ok: false, reason: "not-weapon" };
    const entry = await readWeaponEntry(actor, itemId, options.deps ?? {});
    const held = entry?.record?.status === "valid" && entry.record.posture !== "STOWED";
    return this.setWeaponReadied(actor, itemId, !held, options);
  }

  /**
   * Draw AND ignite a lightsaber as ONE combined action (Quick Draw + Weapon Proficiency (Lightsabers), Swift). It is a single coordinator
   * `ready-ignite` intent: one plan, one journaled transaction covering the posture record, the grip and the activation fields, one spend (spend-last),
   * and usability only after FINALIZED. This layer chooses nothing: appendages and grip come from `options` (otherwise CHOICE_REQUIRED, nothing
   * written). Eligibility and cost come from the existing combined-feat authority through the coordinator.
   */
  static async drawAndActivateLightsaber(actor, itemId, options = {}) {
    const item = actor?.items?.get?.(itemId);
    if (!actor || !item) return { ok: false, reason: "missing-item" };
    if (!WeaponVisualProfileResolver.isLightsaber(item)) return { ok: false, reason: "not-lightsaber" };
    const intent = { type: "ready-ignite", itemId, ...(options.appendageIds ? { appendageIds: options.appendageIds } : {}), ...(options.grip ? { grip: options.grip } : {}) };
    const result = await this.requestWeaponPosture(actor, intent, { requestId: options.requestId ?? null, deps: options.deps });
    // light sync is a consumer of the finalized state; it never decides readiness
    if (result.ok && result.changed) await LightsaberLightSync.syncActorTokenLight(actor, item);
    return result;
  }


  /**
   * Toggle whether an equipment item explicitly counts as a Saga implant.
   * This is intentionally explicit so generic cybernetics/prostheses are not
   * swept into KOTOR-style implant drawbacks by name alone.
   */
  static async toggleImplantTag(actor, itemId) {
    const item = actor?.items?.get?.(itemId);
    if (!actor || !item || item.type !== "equipment") return;

    const current = item.system?.implantRules?.countAsImplant === true;
    const next = !current;

    const update = {
      _id: itemId,
      "system.implantRules.countAsImplant": next
    };

    if (!next) {
      update["system.installed"] = false;
      update["system.active"] = false;
      update["system.implantRules.activeByOwnership"] = false;
    }

    await ActorEngine.updateOwnedItems(actor, [update], {
      source: "InventoryEngine.toggleImplantTag"
    });
  }

  /**
   * Toggle implant installed state. Installed implies the item is a tagged
   * implant, but does not force the active state.
   */
  static async toggleImplantInstalled(actor, itemId) {
    const item = actor?.items?.get?.(itemId);
    if (!actor || !item || item.type !== "equipment") return;

    const current = item.system?.installed === true || item.system?.usage?.installed === true;
    const next = !current;

    const update = {
      _id: itemId,
      "system.implantRules.countAsImplant": true,
      "system.installed": next
    };

    if (!next) update["system.active"] = false;

    await ActorEngine.updateOwnedItems(actor, [update], {
      source: "InventoryEngine.toggleImplantInstalled"
    });
  }

  /**
   * Toggle implant active state. Active implies tagged + installed, because
   * only active/installed implants trigger penalties.
   */
  static async toggleImplantActive(actor, itemId) {
    const item = actor?.items?.get?.(itemId);
    if (!actor || !item || item.type !== "equipment") return;

    const current = item.system?.active === true || item.system?.activated === true;
    const next = !current;

    const update = {
      _id: itemId,
      "system.implantRules.countAsImplant": true,
      "system.installed": next ? true : (item.system?.installed === true),
      "system.active": next
    };

    await ActorEngine.updateOwnedItems(actor, [update], {
      source: "InventoryEngine.toggleImplantActive"
    });
  }

  /**
   * Increment quantity for stackable items.
   * Weapons and armor cannot be incremented (unique instances).
   */
  static async incrementQuantity(actor, itemId) {
    const item = actor.items.get(itemId);
    if (!item) return;

    // Only stackable types can increment
    if (!STACKABLE_TYPES.includes(item.type)) {
      return;
    }

    const current = item.system.quantity ?? 1;

    await ActorEngine.updateActor(actor, {
      [`items.${itemId}.system.quantity`]: current + 1
    }, { source: "InventoryEngine.incrementQuantity" });
  }

  /**
   * Decrement quantity for stackable items.
   * If quantity reaches 0, item is removed.
   */
  static async decrementQuantity(actor, itemId) {
    const item = actor.items.get(itemId);
    if (!item) return;

    // Only stackable types can decrement
    if (!STACKABLE_TYPES.includes(item.type)) {
      return;
    }

    const current = item.system.quantity ?? 1;

    if (current <= 1) {
      await this.removeItem(actor, itemId);
    } else {
      // Decrement
      await ActorEngine.updateActor(actor, {
        [`items.${itemId}.system.quantity`]: current - 1
      }, { source: "InventoryEngine.decrementQuantity" });
    }
  }

  /**
   * Why an owned Item must not be removed right now (equipment-journal evidence), or null. Used by removeItem and by resale, which also
   * removes Items and so must not destroy the evidence G36 compares.
   * @returns {{reason:string, message:string, requestIds?:string[]}|null}
   */
  static removalBlocker(actor, itemId) {
    const item = actor?.items?.get?.(itemId);
    if (!actor || !item) return { reason: "item-not-found", message: "The item is not owned by this actor." };
    const evidence = equipmentEvidenceFor(actor, itemId);
    if (isWeaponItem(item) && !evidence.readable) {
      return { reason: "equipment-journal-unreadable", message: `${item.name}: the actor's equipment transaction journal is unreadable, so weapons are not removed until a GM has inspected it.` };
    }
    if (evidence.requestIds.length) {
      return { reason: "unresolved-equipment-transaction", requestIds: evidence.requestIds, message: `${item.name}: an equipment change on this item did not finish. A GM must resolve it before the item can be removed.` };
    }
    return null;
  }

  /**
   * Remove an embedded item through ActorEngine authority.
   */
  static async removeItem(actor, itemId) {
    const item = actor?.items?.get?.(itemId);
    if (!actor || !item) return;
    // an unresolved equipment transaction on this Item must be reconciled first, and a weapon is not removed while the journal is unreadable:
    // deleting the Item would destroy the evidence G36 compares. (This guards this route only, not direct ActorEngine deletions.)
    const blocker = this.removalBlocker(actor, itemId);
    if (blocker) {
      globalThis.ui?.notifications?.warn?.(blocker.message);
      logEquipmentEvent("remove-refused", { actorId: actor.id, itemId, reason: blocker.reason, ...(blocker.requestIds ? { requestIds: blocker.requestIds } : {}) });
      return { ok: false, reason: blocker.reason, ...(blocker.requestIds ? { requestIds: blocker.requestIds } : {}) };
    }

    await ActorEngine.deleteEmbeddedDocuments(actor, "Item", [itemId], {
      source: "InventoryEngine.removeItem"
    });
  }
}
