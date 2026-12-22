/**
 * Detail prompts the ItemCustomizationWorkbench opens for one Modification V2 install or removal. They collect exactly what the install
 * service requires (the GM host ruling where host compatibility is not certified, the armor classification attestation, an explicitly
 * re-entered price, the check -- a Mechanics roll or a GM-entered result -- and a note); the service re-validates everything.
 * Empty fields are reported as missing (NaN / null), never defaulted.
 */
import { SWSEDialogV2 } from "/systems/foundryvtt-swse/scripts/apps/dialogs/swse-dialog-v2.js";

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (v) => (v === null || v === undefined || String(v).trim() === "" ? NaN : Number(v));
const formOf = (html) => { const root = html instanceof HTMLElement ? html : html?.[0] ?? html; return root?.querySelector?.("form") ?? root; };

/** The value fields of a shakedown install, one per ruling its review asks for (host and price reuse the ordinary fields). */
const RULING_FIELDS = {
  slotCost: (r) => `<label>Upgrade slots used <input type="number" name="ruling.slotCost" min="0" step="1"> <small>${esc(r.reason)}</small></label>`,
  dc: (r) => `<label>Mechanics DC <input type="number" name="ruling.dc" min="1" step="1"> <small>${esc(r.reason)}</small></label>`,
  time: (r) => `<label>Installation time <input type="text" name="ruling.time"> <small>${esc(r.reason)}</small></label>`,
  capacity: (r) => `<label><input type="checkbox" name="ruling.capacity" value="yes"> Allow it whatever slots are free <small>${esc(r.reason)}</small></label>`,
  repeat: (r) => `<label><input type="checkbox" name="ruling.repeat" value="yes"> Install another copy <small>${esc(r.reason)}</small></label>`,
};
const SHAKEDOWN_NEEDS = Object.freeze({ host: "confirm the host", price: "enter a price", slotCost: "enter the upgrade slots used", capacity: "allow it beyond the free slots", dc: "enter the Mechanics DC", time: "enter the installation time", repeat: "confirm another copy" });

/** Pure: the shakedown install form. Published values are shown; everything else is an empty field the GM must fill. */
export function buildShakedownContent(review, { item }) {
  const asks = new Map(review.rulings.map((r) => [r.key, r]));
  const rows = review.rulings.filter((r) => RULING_FIELDS[r.key]).map((r) => RULING_FIELDS[r.key](r)).join("");
  const known = [review.price !== null ? `${esc(review.price)} credits` : null, review.slotCost !== null ? `${esc(review.slotCost)} upgrade slot(s)` : null, review.dc !== null ? `Mechanics DC ${esc(review.dc)}, ${esc(review.time)}` : null].filter(Boolean).join("; ");
  const requires = (review.hostPrerequisites ?? []).length ? `<p>Published host requirement: ${review.hostPrerequisites.map(esc).join("; ")}.</p>` : "";
  const price = asks.has("price") ? `<label>Test price (credits) <input type="number" name="priceConfirmed" min="0" step="1"> <small>${esc(asks.get("price").reason)}</small></label>` : `<label>Confirm price (credits) <input type="number" name="priceConfirmed" min="0" step="1" placeholder="${esc(review.price)}"></label>`;
  return `<form class="swse-dialog"><p><strong>Shakedown test.</strong> ${esc(review.summary)}</p>${known ? `<p>Published: ${known}.</p>` : ""}${requires}<p>${esc(review.implementation.reason)}</p>
    <fieldset><legend>GM test rulings (recorded; not published rules)</legend><label><input type="checkbox" name="hostCompatible" value="yes"> This ${esc(item?.type)} is a compatible host</label><label>Note on the host <input type="text" name="hostNote"></label>${rows}</fieldset>${armorField(item)}${price}
    <fieldset><legend>Check</legend><label><input type="radio" name="checkMode" value="roll"> Roll Mechanics (needs training)</label><label><input type="radio" name="checkMode" value="gm-entered"> GM-entered result <input type="number" name="checkTotal" step="1"></label></fieldset><label>Note <input type="text" name="note"></label></form>`;
}

const armorField = (item) => (item?.type === "armor" ? `<fieldset><legend>Armor classification (GM attestation for slot capacity)</legend><label>Stock class <select name="stockClass"><option value="">—</option>${["light", "medium", "heavy"].map((c) => `<option value="${c}"${c === item?.system?.armorType ? " selected" : ""}>${c}</option>`).join("")}</select></label><label><input type="radio" name="powered" value="no"> Not powered</label><label><input type="radio" name="powered" value="yes"> Powered</label></fieldset>` : "");

/** Pure: the install form. */
export function buildInstallContent(review, { item }) {
  if (review.shakedown) return buildShakedownContent(review, { item });
  const host = review.hostNeedsGmRuling ? `<label><input type="checkbox" name="hostCompatible" value="yes"> GM ruling: this ${esc(item?.type)} is a compatible host (<strong>GM adjudication, not a published rule</strong>)</label><label>Host ruling note <input type="text" name="hostNote"></label>` : "";
  const armor = armorField(item);
  const accepted = (review.accepted ?? []).map((a) => `<li>${esc(a.code)}${a.detail ? ` (${esc(a.detail)})` : ""}</li>`).join("");
  return `<form class="swse-dialog"><p><strong>${esc(review.name)}</strong>: Mechanics DC ${esc(review.dc)}, ${esc(review.time)} (installer trained in Mechanics). ${esc(review.source)}.</p>${accepted ? `<details><summary>Provisional install: accepting ${review.accepted.length} uncertified item(s)</summary><ul>${accepted}</ul></details>` : ""}${host}${armor}<label>Confirm price (credits) <input type="number" name="priceConfirmed" min="0" step="1" placeholder="${esc(review.price)}"></label><fieldset><legend>Check</legend><label><input type="radio" name="checkMode" value="roll"> Roll Mechanics</label><label><input type="radio" name="checkMode" value="gm-entered"> GM-entered result <input type="number" name="checkTotal" step="1"></label></fieldset><label>Note <input type="text" name="note"></label><p><small>Effects of a provisional install are not automated. A failed check installs nothing; the attempt is recorded and its cost is left to GM adjudication, with no automatic charge (owner policies Q-021/Q-024).</small></p></form>`;
}

/** Pure: the removal form. */
export function buildRemoveContent(instance) {
  return `<form class="swse-dialog"><p>Remove <strong>${esc(instance?.name ?? instance?.typedDefinitionId)}</strong>: same time as installation, DC − 5. A failed ordinary removal deactivates the upgrade (it keeps its slot).</p><label><input type="checkbox" name="expedited" value="yes"> Expedited (next lower time increment; destroyed on a failed check; not available at 10 minutes)</label><fieldset><legend>Check</legend><label><input type="radio" name="checkMode" value="roll"> Roll Mechanics</label><label><input type="radio" name="checkMode" value="gm-entered"> GM-entered result <input type="number" name="checkTotal" step="1"></label></fieldset><label>Note <input type="text" name="note"></label></form>`;
}

/** Pure: read the install form (FormData-like). */
export function readInstallForm(fd) {
  const mode = String(fd.get("checkMode") ?? "");
  const stock = fd.get("stockClass");
  return {
    priceConfirmed: num(fd.get("priceConfirmed")),
    check: mode === "gm-entered" ? { mode, total: num(fd.get("checkTotal")) } : mode === "roll" ? { mode } : null,
    hostRuling: fd.get("hostCompatible") === "yes" ? { compatible: true, note: String(fd.get("hostNote") ?? "") || null } : null,
    armor: stock !== null && stock !== undefined ? { stockClass: String(stock), powered: fd.get("powered") === "yes" ? true : fd.get("powered") === "no" ? false : null } : null,
    note: String(fd.get("note") ?? "") || null,
    rulings: {
      price: num(fd.get("priceConfirmed")), slotCost: num(fd.get("ruling.slotCost")), dc: num(fd.get("ruling.dc")), time: String(fd.get("ruling.time") ?? "").trim(),
      capacity: fd.get("ruling.capacity") === "yes", repeat: fd.get("ruling.repeat") === "yes",
    },
  };
}

/** Pure: read the removal form. */
export function readRemoveForm(fd) {
  const mode = String(fd.get("checkMode") ?? "");
  return { expedited: fd.get("expedited") === "yes", check: mode === "gm-entered" ? { mode, total: num(fd.get("checkTotal")) } : mode === "roll" ? { mode } : null, note: String(fd.get("note") ?? "") || null };
}

export async function promptInstall(review, item, { prompt = (o) => SWSEDialogV2.prompt(o) } = {}) {
  return prompt({ title: `Install ${review.name}`, content: buildInstallContent(review, { item }), label: "Install", callback: (html) => readInstallForm(new FormData(formOf(html))) });
}

export async function promptRemove(instance, { prompt = (o) => SWSEDialogV2.prompt(o) } = {}) {
  return prompt({ title: `Remove ${instance?.name ?? instance?.typedDefinitionId}`, content: buildRemoveContent(instance), label: "Remove", callback: (html) => readRemoveForm(new FormData(formOf(html))) });
}

/** Player-facing message for an install/removal outcome. */
export function describeOutcome(itemName, result) {
  const m = {
    INSTALLED: (r) => `installed (check ${r.check.total} vs DC ${r.check.dc}); ${r.review.price} credits charged.`,
    INSTALL_FAILED_CHECK: (r) => `installation failed (check ${r.check.total} vs DC ${r.check.dc}); nothing was installed. The attempt is recorded and its cost awaits GM adjudication (no automatic charge).`,
    REMOVED: (r) => `removed (check ${r.check.total} vs DC ${r.dc}); the slot is free.`,
    DESTROYED: (r) => `destroyed by a failed expedited removal (check ${r.check.total} vs DC ${r.dc}); the slot is free.`,
    DEACTIVATED: (r) => `removal failed (check ${r.check.total} vs DC ${r.dc}); the upgrade is deactivated and keeps its slot.`,
    DUPLICATE: () => "that attempt was already resolved; nothing changed.",
  }[result?.status];
  const need = /^ruling-required:(\w+)$/.exec(result?.reason ?? "")?.[1] ?? { "host-ruling-required": "host", "price-not-confirmed": "price" }[result?.reason];
  if (!m && result?.review?.shakedown && need) return { level: "warn", text: `${itemName}: nothing was installed. For this test you must ${SHAKEDOWN_NEEDS[need]}.` };
  if (result?.status === "INSTALLED" && result.review?.shakedown) return { level: "info", text: `${itemName}: ${m(result)} ${result.instance.effects.status === "not-implemented" ? "Installed for testing. Mechanical effect not yet automated." : result.review.implementation.reason}` };
  if (m) return { level: ["INSTALLED", "REMOVED"].includes(result.status) ? "info" : "warn", text: `${itemName}: ${m(result)}` };
  return { level: "warn", text: `${itemName}: not done (${result?.status}: ${result?.reason ?? ""}${result?.hard ? ` — ${result.hard.map((h) => h.code).join(", ")}` : ""}).` };
}

export default { buildInstallContent, buildShakedownContent, buildRemoveContent, readInstallForm, readRemoveForm, promptInstall, promptRemove, describeOutcome };
