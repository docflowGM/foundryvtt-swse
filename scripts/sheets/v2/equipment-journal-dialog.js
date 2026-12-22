/**
 * GM inspector for an unreadable equipment transaction journal. It shows the coordinator's read-only diagnosis and, only when the original entry
 * can be reconstructed exactly, offers the recovery. The original value is downloaded and kept on the actor before anything is replaced.
 */
import { SWSEDialogV2 } from "/systems/foundryvtt-swse/scripts/apps/dialogs/swse-dialog-v2.js";
import { diagnoseEquipmentJournal, recoverEquipmentJournal, GM_LOCAL_CONTEXT } from "/systems/foundryvtt-swse/scripts/engine/equipment/equipment-state-coordinator.js";

const escapeHtml = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Pure: the inspector body for one diagnosis. */
export function buildJournalContent(diagnosis, itemName = (id) => id) {
  const issues = diagnosis.issues.map((i) => `<li>${escapeHtml(i.message)}</li>`).join("");
  const rows = diagnosis.entries.map((e) => `<li><strong>${escapeHtml(e.itemIds.map(itemName).join(", "))}</strong>: ${escapeHtml(e.phase)}${e.unresolved ? " (unfinished)" : ""}, action spend ${escapeHtml(e.spend)}${e.spendMarker === true ? " (found in the action log)" : ""}. Request ${escapeHtml(e.requestId)}.${e.observed ? ` The weapon now matches: ${escapeHtml(e.observed)}.` : ""}</li>`).join("");
  const outcome = diagnosis.recovery.status === "recoverable"
    ? `<p>${diagnosis.recovery.repaired.length} record(s) can be restored exactly from the stored data. Weapons, hands and action spends are not changed. The original is downloaded and also kept on the character.</p>`
    : diagnosis.recovery.status === "unrecoverable"
      ? `<p>The stored data does not prove what the original record was, so nothing can be repaired automatically. The weapon lock stays in place.</p><ul>${diagnosis.recovery.blockers.map((b) => `<li>${escapeHtml(b.message)}</li>`).join("")}</ul>`
      : "<p>The journal is readable; nothing needs repair.</p>";
  return `<div class="swse-dialog"><h4>What is wrong</h4><ul>${issues || "<li>Nothing.</li>"}</ul><h4>Recorded equipment changes</h4><ul>${rows || "<li>None.</li>"}</ul><h4>Recovery</h4>${outcome}</div>`;
}

/** @returns {Promise<boolean>} true when the journal was recovered */
export async function inspectEquipmentJournal(actor, deps = {}) {
  const notify = deps.notify ?? globalThis.ui?.notifications;
  if ((deps.isGm ? deps.isGm() : globalThis.game?.user?.isGM === true) !== true) { notify?.warn?.("Only a GM can inspect the equipment journal."); return false; }
  const diagnosis = await diagnoseEquipmentJournal(actor, deps.coordinatorDeps);
  const content = buildJournalContent(diagnosis, (id) => actor.items?.get?.(id)?.name ?? id);
  const title = `${actor.name} - Equipment journal`;
  if (diagnosis.recovery.status !== "recoverable") { await (deps.show ?? ((o) => SWSEDialogV2.prompt({ ...o, label: "Close", callback: () => true })))({ title, content }); return false; }
  const confirmed = await (deps.confirm ?? ((o) => SWSEDialogV2.confirm(o)))({ title, content: `${content}<p><strong>Restore the journal?</strong></p>`, defaultYes: false });
  if (confirmed !== true) return false;
  const save = deps.save ?? ((text, name) => (globalThis.foundry?.utils?.saveDataToFile ?? globalThis.saveDataToFile)(text, "application/json", name));
  save(JSON.stringify(actor.flags?.["foundryvtt-swse"]?.equipmentTxn ?? null, null, 2), `equipment-journal-${actor.id}.json`);
  const result = await recoverEquipmentJournal(actor, { context: GM_LOCAL_CONTEXT, digest: diagnosis.digest }, deps.coordinatorDeps);
  if (result.status === "RECOVERED") notify?.info?.(`${actor.name}: equipment journal restored.`);
  else notify?.warn?.(`${actor.name}: the journal was not changed (${result.message ?? result.status.replace(/_/g, " ").toLowerCase()}).`);
  return result.status === "RECOVERED";
}

export default { inspectEquipmentJournal, buildJournalContent };
