/**
 * Equipment workspace listeners (Gear tab) -- UI STATE AND ROUTING ONLY.
 *
 * Selected tab / search / slot / item / inspector section are UI-only state: they live on the sheet instance, change the DOM in place (no actor
 * update, no sheet render) and are re-applied after every render so ordinary updates never reset the workspace.
 *
 * State-changing controls are never implemented here:
 *   - existing data-action buttons (draw/stow, ignite, activate, configure, power, equip, customize, ...) are handled by the sheet exactly as before
 *   - placement is assessed by the coordinator's read-only plan and submitted through InventoryEngine.requestWeaponPosture
 *     (equipment-workspace-placement.js); the UI renders the confirmed result only after that call returns
 *   - Reload routes to the sheet's existing reload workflow
 */
import { assessHand, submitPlacement, PLACEMENT_VERDICT as V } from '/systems/foundryvtt-swse/scripts/sheets/v2/character-sheet/equipment-workspace-placement.js';

/** Drag type of an owned weapon inside the Gear tab. It means "put this in a hand", never "add this Item"; the sheet's document drop ignores it. */
export const EQW_DRAG_TYPE = 'application/x-swse-equipment';
const RANK = [V.AVAILABLE, V.CURRENT, V.SETUP, V.REQUIRES_CHANGE, V.DEFERRED, V.CHOICE, V.BLOCKED, V.UNKNOWN, V.INCOMPATIBLE];
const bestOf = (results) => results.map((r) => r.verdict).sort((a, b) => RANK.indexOf(a) - RANK.indexOf(b))[0] ?? V.UNKNOWN;
const LABEL = { [V.AVAILABLE]: 'Available', [V.CURRENT]: 'Already set', [V.REQUIRES_CHANGE]: 'Requires change', [V.DEFERRED]: 'Deferred', [V.CHOICE]: 'Needs a choice', [V.BLOCKED]: 'Blocked', [V.SETUP]: 'Not set up', [V.UNKNOWN]: 'Not established', [V.INCOMPATIBLE]: 'Incompatible' };
const ACTION_LABEL = (a) => (a ? `${String(a.direction ?? 'draw').replace(/^./, (c) => c.toUpperCase())} costs a ${String(a.actionType)} action.` : 'No action cost.');
// Plain one-line reading of each coordinator verdict category for the card face; the engine's own wording sits under "Details".
const PLAIN = {
  [V.AVAILABLE]: (r) => ACTION_LABEL(r.action),
  [V.CURRENT]: () => 'Already set up this way.',
  [V.REQUIRES_CHANGE]: () => 'Another item is in the way.',
  [V.DEFERRED]: () => 'It is already in hand. To move it, stow it and draw it again.',
  [V.BLOCKED]: (r) => `Can’t be drawn right now. ${r.reasons[0]?.message ?? ''}`.trim(),
  [V.SETUP]: () => 'This weapon has no recorded position yet. Setting it up as stowed costs nothing.',
  [V.CHOICE]: () => 'Needs a choice before it can be done.',
  [V.UNKNOWN]: () => 'Can’t be confirmed right now.',
  [V.INCOMPATIBLE]: () => 'Can’t be held this way here.',
};

const TABS = ['weapons', 'armor', 'shields', 'gear', 'droids', 'vehicles', 'all'];
const TAB_KEY = 'swse.eqw.tab';
/** Last category the viewer chose (per-viewer convenience only; absent/blocked storage just means the default "All"). */
function loadTab() { try { const t = globalThis.localStorage?.getItem(TAB_KEY); return TABS.includes(t) ? t : 'all'; } catch (_e) { return 'all'; } }
function saveTab(t) { try { globalThis.localStorage?.setItem(TAB_KEY, t); } catch (_e) { /* storage unavailable */ } }
/** Armor/shield/implant stations point at a browser tab (implants are general gear). */
const stationTab = (s) => (s === 'implants' ? 'gear' : s);
const EMPTY_TAB = { weapons: 'No weapons owned.', armor: 'No armor owned.', shields: 'No personal shields owned.', gear: 'No gear owned.', droids: 'No droids are linked to this character.', vehicles: 'No vehicles or starships are linked to this character.', all: 'No possessions logged.' };
const num = (v) => { if (v === undefined || v === null || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; };

function freshState() {
  return { tab: loadTab(), status: '', sort: 'default', dir: 'asc', sortSig: null, statusSig: null, search: '', focusKey: null, slotId: null, itemId: null, itab: 'details', showIncompatible: false, listScroll: 0, searchFocus: false, selStart: null, selEnd: null, verdicts: {}, busy: false, token: 0, message: null };
}

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const icon = (name) => { const i = el('i', `fa-solid ${name}`); i.setAttribute('aria-hidden', 'true'); return i; };
const btn = (cls, label, glyph) => { const b = el('button', cls); b.type = 'button'; if (glyph) b.append(icon(glyph), ' '); b.append(label); return b; };
const GRIP_LABEL = (g) => (g === 'two-handed' ? 'Two-handed' : 'One-handed');

/** Artwork that fails to load falls back to the tile's themed glyph (display only; item data is untouched). */
function markBrokenArt(img) { img?.closest?.('.swse-eqw__art, .swse-eqw__holo')?.classList.add('is-glyph'); }

/** Presentation sort over the entries' data attributes. Missing values sort last in either direction; "default" is the view model's own order. */
function sortEntries(entries, field, dir) {
  const sign = dir === 'desc' ? -1 : 1;
  const catIdx = (e) => { const i = TABS.indexOf(e.dataset.eqwCat); return i < 0 ? TABS.length : i; };
  const byName = (a, b) => String(a.dataset.eqwName ?? '').localeCompare(String(b.dataset.eqwName ?? ''));
  const byOrder = (a, b) => (num(a.dataset.eqwOrder) ?? 0) - (num(b.dataset.eqwOrder) ?? 0);
  const numeric = (key) => (a, b) => {
    const x = num(a.dataset[key]); const y = num(b.dataset[key]);
    if (x === null && y === null) return byOrder(a, b);
    if (x === null) return 1;
    if (y === null) return -1;
    return (x - y) * sign || byOrder(a, b);
  };
  const cmp = {
    default: (a, b) => byOrder(a, b) * sign,
    name: (a, b) => (byName(a, b) * sign) || byOrder(a, b),
    category: (a, b) => ((catIdx(a) - catIdx(b)) * sign) || byName(a, b),
    status: (a, b) => (String(a.dataset.eqwStatus ?? '').localeCompare(String(b.dataset.eqwStatus ?? '')) * sign) || byName(a, b),
    weight: numeric('eqwWeight'),
    quantity: numeric('eqwQty'),
  }[field] ?? byOrder;
  return [...entries].sort(cmp);
}

export function activateEquipmentWorkspace(sheet, root, { signal } = {}) {
  const ws = root?.querySelector?.('[data-eqw]');
  if (!ws || !sheet?.actor) return;
  const actor = sheet.actor;
  const st = (sheet._eqwState ??= freshState());
  st.sortSig = null; st.statusSig = null; // a fresh render restores the view model's order and status options: re-apply the viewer's sort
  st.verdicts = {}; // eligibility is authoritative state-derived: always recomputed after a render, never reused across one
  const $ = (sel, scope = ws) => scope.querySelector(sel);
  const $$ = (sel, scope = ws) => Array.from(scope.querySelectorAll(sel));
  const listEl = $('[data-eqw-list]');
  const searchEl = $('[data-eqw-search]');
  const rowName = (id) => $(`[data-eqw-row="${CSS.escape(id)}"] strong`)?.childNodes?.[0]?.textContent?.trim() ?? id;
  const catOf = (id) => $(`[data-eqw-row="${CSS.escape(id)}"]`)?.dataset.eqwCat ?? null;
  // Posture changes run on a GM client or for the authenticated OWNER of the actor (FC-002, equipment-state coordinator); other viewers (observers,
  // limited) see the outcome but get no control that must fail.
  const canAct = globalThis.game?.user?.isGM === true || actor.isOwner === true;
  const GM_ONLY = 'Only the owner of this character or a GM can draw and stow its weapons.';
  if (!canAct) $$('[data-action="toggle-weapon-readiness"], [data-action="draw-and-ignite-lightsaber"]').forEach((b) => { b.disabled = true; b.title = GM_ONLY; });
  const usableSlots = () => $$('[data-eqw-slot]').filter((b) => b.getAttribute('aria-disabled') !== 'true').map((b) => b.dataset.eqwSlot);
  const assess = (itemId, slotId) => assessHand(actor, itemId, slotId, usableSlots().filter((x) => x !== slotId));
  const slotLabel = (id) => $(`[data-eqw-slot="${CSS.escape(id)}"]`)?.dataset.eqwSlotLabel ?? id;

  // ------------------------------------------------------------------ view application (DOM only)
  function apply() {
    ws.classList.toggle('is-busy', st.busy);
    ws.setAttribute('aria-busy', st.busy ? 'true' : 'false');
    $$('[data-eqw-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.eqwTab === st.tab ? 'true' : 'false'));
    // keep the selected category visible in the (horizontally scrollable) tab rail
    const rail = $('.swse-eqw__tabs'); const cur = $('[data-eqw-tab][aria-selected="true"]');
    if (rail && cur) { const l = cur.offsetLeft; const r = l + cur.offsetWidth; if (l < rail.scrollLeft) rail.scrollLeft = Math.max(0, l - 8); else if (r > rail.scrollLeft + rail.clientWidth) rail.scrollLeft = r - rail.clientWidth + 8; }
    $$('[data-eqw-slot]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.eqwSlot === st.slotId ? 'true' : 'false'));
    $$('[data-eqw-station]').forEach((b) => b.setAttribute('aria-pressed', !st.slotId && stationTab(b.dataset.eqwStation) === st.tab && st.tab !== 'all' ? 'true' : 'false'));

    const filtering = !!st.slotId;
    const q = st.search.trim().toLowerCase();
    const entries = $$('[data-eqw-entry]');
    const inTab = (e) => st.tab === 'all' || e.dataset.eqwCat === st.tab;
    const tabEntries = entries.filter(inTab);

    // status filter options = the statuses the authorities reported for this tab's entries (nothing is inferred or enumerated here)
    const statuses = [...new Set(tabEntries.map((e) => e.dataset.eqwStatus).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    if (st.status && !statuses.includes(st.status)) st.status = '';
    const statusEl = $('[data-eqw-status]');
    const sig = statuses.join('|');
    if (statusEl && sig !== st.statusSig) {
      st.statusSig = sig; statusEl.replaceChildren();
      const all = el('option', '', 'All statuses'); all.value = ''; statusEl.append(all);
      for (const x of statuses) { const o = el('option', '', x); o.value = x; statusEl.append(o); }
    }
    if (statusEl) statusEl.value = st.status;
    const sortEl = $('[data-eqw-sort]'); if (sortEl) sortEl.value = st.sort;
    const dirEl = $('[data-eqw-dir]');
    if (dirEl) { dirEl.setAttribute('aria-pressed', st.dir === 'desc' ? 'true' : 'false'); dirEl.setAttribute('aria-label', st.dir === 'desc' ? 'Sort descending' : 'Sort ascending'); const ic = dirEl.querySelector('i'); if (ic) ic.className = `fa-solid ${st.dir === 'desc' ? 'fa-arrow-down-wide-short' : 'fa-arrow-up-short-wide'}`; }

    // order (DOM reorder only; entries are never duplicated or removed)
    const orderSig = `${st.sort}|${st.dir}`;
    if (listEl && orderSig !== st.sortSig) { st.sortSig = orderSig; listEl.append(...sortEntries(entries, st.sort, st.dir)); }

    let visible = 0; let incompatible = 0;
    entries.forEach((row) => {
      const selKey = row.dataset.eqwRow ?? (row.dataset.eqwAsset ? `asset:${row.dataset.eqwAsset}` : null);
      const id = row.dataset.eqwRow ?? null; // items only; linked droid/vehicle entries have no placement verdict
      const v = id ? st.verdicts[id] ?? null : null;
      const isIncompat = filtering && v && v.best === V.INCOMPATIBLE;
      if (isIncompat) incompatible += 1;
      const inSearch = !q || (row.dataset.eqwText ?? '').includes(q);
      const inStatus = !st.status || row.dataset.eqwStatus === st.status;
      const show = inTab(row) && inSearch && inStatus && (!isIncompat || st.showIncompatible);
      row.hidden = !show;
      if (show) visible += 1;
      if (selKey) { row.querySelector('[data-eqw-select]')?.setAttribute('aria-pressed', selKey === st.itemId ? 'true' : 'false'); row.classList.toggle('is-selected', selKey === st.itemId); }
      if (!id) return;
      const badge = $('[data-eqw-verdict]', row);
      if (badge) {
        const showBadge = filtering && v;
        badge.hidden = !showBadge;
        badge.textContent = showBadge ? LABEL[v.best] : '';
        badge.title = showBadge ? `${LABEL[v.best]} for ${slotLabel(st.slotId)}` : '';
        badge.className = `swse-eqw__verdict${showBadge ? ` is-${v.best}` : ''}`;
      }
      $('[data-eqw-select]', row)?.setAttribute('aria-pressed', id === st.itemId ? 'true' : 'false');
      row.classList.toggle('is-selected', id === st.itemId);
    });
    // every selection control (list rows, occupied armor/shield cards, implant chips) reflects the one inspected selection
    $$('[data-eqw-select]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.eqwSelect === st.itemId ? 'true' : 'false'));
    const empty = $('[data-eqw-empty]');
    if (empty) { empty.hidden = visible > 0; empty.textContent = tabEntries.length ? 'Nothing matches this category, search and filter.' : (EMPTY_TAB[st.tab] ?? EMPTY_TAB.all); }
    const count = $('[data-eqw-count]');
    if (count) count.textContent = `${visible} of ${tabEntries.length} possession${tabEntries.length === 1 ? '' : 's'}`;
    const reset = $('[data-eqw-reset]');
    if (reset) reset.disabled = !st.search && !st.status && st.sort === 'default' && st.dir === 'asc';

    const ctx = $('[data-eqw-context]');
    const clear = $('[data-eqw-clear]');
    if (ctx) { ctx.hidden = !filtering; ctx.textContent = filtering ? `Placing into ${slotLabel(st.slotId)}` : ''; }
    if (clear) clear.hidden = !filtering && !st.itemId;
    const tog = $('[data-eqw-incompat-toggle]');
    if (tog) { tog.hidden = !filtering || incompatible === 0; const c = $('[data-eqw-incompat-count]', tog); if (c) c.textContent = String(incompatible); const cb = $('input', tog); if (cb) cb.checked = st.showIncompatible; }

    // inspector
    // the inspector takes layout space only while something is selected
    const insp = $('[data-eqw-inspector]');
    ws.classList.toggle('has-selection', !!st.itemId);
    if (insp) insp.hidden = !st.itemId;
    // roving tabindex for both tab rails (arrow keys move between tabs)
    $$('[role="tablist"]').forEach((list) => { Array.from(list.querySelectorAll('[role="tab"]')).forEach((tb) => { tb.tabIndex = tb.getAttribute('aria-selected') === 'true' ? 0 : -1; }); });
    $$('[data-eqw-detail]').forEach((d) => {
      const on = d.dataset.eqwDetail === st.itemId;
      d.hidden = !on;
      if (!on) return;
      $$('[data-eqw-itab]', d).forEach((b) => b.setAttribute('aria-selected', b.dataset.eqwItab === st.itab ? 'true' : 'false'));
      $$('[data-eqw-pane]', d).forEach((p) => { p.hidden = p.dataset.eqwPane !== st.itab; });
    });
    if (searchEl && searchEl.value !== st.search) searchEl.value = st.search;
  }

  // ------------------------------------------------------------------ placement panel (renders only coordinator-plan results)
  async function renderPlacement(itemId) {
    const host = $(`[data-eqw-placement="${CSS.escape(itemId)}"]`);
    if (!host) return;
    host.replaceChildren();
    if (st.message?.itemId === itemId) host.append(el('p', `swse-eqw__result is-${st.message.tone}`, st.message.text));
    if (!st.slotId) {
      host.append(el('h4', 'swse-eqw__sub', 'Placement'));
      host.append(el('p', 'swse-eqw__hint', 'Choose a hand or appendage to check this weapon against:'));
      const row = el('div', 'swse-eqw__vblock');
      $$('[data-eqw-slot]').filter((b) => b.getAttribute('aria-disabled') !== 'true').forEach((b) => {
        const chip = btn('swse-eqw__chipbtn', b.dataset.eqwSlotLabel, 'fa-hand'); chip.dataset.eqwPlaceSlot = b.dataset.eqwSlot; row.append(chip);
      });
      host.append(row.childElementCount ? row : el('p', 'swse-eqw__empty', 'No usable hands or appendages are established.'));
      return;
    }
    const token = ++st.token;
    host.append(el('p', 'swse-eqw__hint', `Checking ${slotLabel(st.slotId)}…`));
    const results = await assess(itemId, st.slotId);
    if (token !== st.token || !host.isConnected) return;
    st.verdicts[itemId] = { best: bestOf(results), results };
    host.replaceChildren();
    if (st.message?.itemId === itemId) host.append(el('p', `swse-eqw__result is-${st.message.tone}`, st.message.text));
    host.append(el('h4', 'swse-eqw__sub', `${rowName(itemId)} → ${slotLabel(st.slotId)}`));
    // a reason that is the same for every grip is said once; grips that cannot work are left out while another can
    const usable = results.filter((r) => ![V.INCOMPATIBLE, V.UNKNOWN].includes(r.verdict));
    const shown = usable.length ? usable : results;
    const single = shown.every((r) => r.verdict === shown[0].verdict) && shown[0].verdict !== V.AVAILABLE;
    for (const r of single ? shown.slice(0, 1) : shown) host.append(verdictCard(itemId, r, { hideGrip: single }));
    apply();
    if (st.focusPlacement) { st.focusPlacement = false; const go = $('[data-eqw-place], [data-eqw-stow]', host); host.scrollIntoView?.({ block: 'nearest' }); go?.focus?.({ preventScroll: true }); }
  }

  /**
   * One compact card per coordinator result: grip + verdict label up front, a one-line summary, the authorised control (if any),
   * and every engine reason available on demand. Labels, reasons and decision ids are the coordinator's own; nothing is reinterpreted.
   */
  function verdictCard(itemId, r, { hideGrip = false } = {}) {
    const card = el('div', `swse-eqw__vcard is-${r.verdict}`);
    const head = el('div', 'swse-eqw__vhead');
    const extra = r.appendageIds.slice(1).map(slotLabel).join(' + ');
    head.append(el('strong', '', hideGrip ? rowName(itemId) : `${GRIP_LABEL(r.grip)}${extra ? ` with ${extra}` : ''}`), el('span', '', LABEL[r.verdict] ?? r.label));
    card.append(head);
    const reasons = r.reasons.map((x) => x.message).filter(Boolean);
    const summary = PLAIN[r.verdict]?.(r) ?? '';
    if (summary) card.append(el('p', 'swse-eqw__vsum', summary));
    if (!canAct && [V.AVAILABLE, V.SETUP, V.REQUIRES_CHANGE, V.DEFERRED].includes(r.verdict)) card.append(el('p', 'swse-eqw__hint', GM_ONLY));
    if (canAct && r.verdict === V.AVAILABLE) {
      const go = btn('swse-concept-btn swse-concept-btn--primary', `Draw ${GRIP_LABEL(r.grip).toLowerCase()}`, 'fa-hand');
      go.dataset.eqwPlace = `${itemId}|${r.appendageIds.join(',')}|${r.grip}`; go.disabled = st.busy; card.append(go);
    }
    if (canAct && [V.SETUP, V.DEFERRED].includes(r.verdict)) {
      const b = btn('swse-concept-btn', r.verdict === V.SETUP ? 'Set up as stowed' : 'Stow', 'fa-box-archive'); b.dataset.eqwStow = itemId; b.disabled = st.busy; card.append(b);
    }
    if (canAct && r.verdict === V.REQUIRES_CHANGE) {
      const block = el('div', 'swse-eqw__vblock');
      block.append(el('span', 'swse-eqw__hint', 'Stow first (nothing moves automatically):'));
      for (const id of r.blockingItemIds.filter((x) => x !== itemId)) {
        const b = btn('swse-eqw__chipbtn', `Stow ${rowName(id)}`, 'fa-box-archive'); b.dataset.eqwStow = id; b.disabled = st.busy; block.append(b);
      }
      card.append(block);
    }
    // the coordinator's own label, reasons and rules-decision id, collapsed by default
    const detail = [...(r.label && r.label !== LABEL[r.verdict] ? [`Result: ${r.label}`] : []), ...reasons, ...(r.decisionId ? [`Rules decision ${r.decisionId} is pending; nothing is changed.`] : [])];
    if (detail.length) {
      const d = el('details');
      d.append(el('summary', '', 'Details'));
      for (const m of detail) d.append(el('p', '', m));
      card.append(d);
    }
    return card;
  }

  // ------------------------------------------------------------------ one-click Draw: the first hand the coordinator accepts
  /** One-handed in the first legal hand (anatomy order); two hands only when no hand can hold it alone. Other grips stay in the placement panel. */
  async function prepareDraw(itemId) {
    const b = $(`[data-eqw-draw="${CSS.escape(itemId)}"]`); if (!b) return;
    const label = $('[data-eqw-draw-label]', b);
    const set = (text, title, plan = null) => { if (!b.isConnected || st.itemId !== itemId) return; if (label) label.textContent = text; b.title = title; b.disabled = !plan || st.busy; b._eqwPlan = plan; };
    if (!canAct) { set('Draw', GM_ONLY); return; }
    const all = [];
    for (const slotId of usableSlots()) {
      const results = await assess(itemId, slotId);
      const one = results.find((r) => r.grip === 'one-handed' && r.verdict === V.AVAILABLE);
      if (one) { set(`Draw · ${slotLabel(slotId)}`, ACTION_LABEL(one.action), one); return; }
      all.push(...results);
    }
    const two = all.find((r) => r.verdict === V.AVAILABLE);
    if (two) { set(`Draw · ${two.appendageIds.map(slotLabel).join(' + ')}`, ACTION_LABEL(two.action), two); return; }
    const best = bestOf(all); const why = all.find((r) => r.verdict === best);
    set('Draw', !why ? 'No usable hand is established for this character.' : best === V.REQUIRES_CHANGE ? 'No free hand: stow a weapon first.' : PLAIN[best]?.(why) ?? LABEL[best]);
  }

  // ------------------------------------------------------------------ slot-first eligibility (coordinator plan per weapon)
  async function runEligibility() {
    const slotId = st.slotId; const token = ++st.token;
    st.verdicts = {};
    apply();
    const weapons = $$('[data-eqw-row][data-eqw-cat="weapons"]').map((r) => r.dataset.eqwRow);
    for (const id of weapons) {
      const results = await assess(id, slotId);
      if (token !== st.token || slotId !== st.slotId || !ws.isConnected) return;
      st.verdicts[id] = { best: bestOf(results), results };
    }
    apply();
    if (st.itemId && catOf(st.itemId) === 'weapons') renderPlacement(st.itemId);
  }

  // ------------------------------------------------------------------ actions
  async function afterAuthoritative(ok, itemId, result, okText) {
    st.busy = false;
    if (ok) { st.message = null; await sheet.requestSurfaceRender?.({ reason: 'equipment-workspace-placement' }); return; }
    st.message = { itemId, tone: 'warn', text: result?.message || `Nothing was changed (${String(result?.reason ?? result?.status ?? 'refused').replace(/[-_]/g, ' ').toLowerCase()}).` };
    apply(); if (itemId) { prepareDraw(itemId); renderPlacement(itemId); }
  }

  /** Selection is UI state only. `keyboard` moves focus into the inspector heading so keyboard users land on what they opened. */
  function selectItem(id, { fromSlot = false, keyboard = false, assess: check = true } = {}) {
    st.itemId = id; st.message = null;
    const cat = catOf(id);
    st.itab = cat === 'weapons' && (st.slotId || fromSlot) ? 'operations' : st.itab === 'operations' && cat !== 'weapons' ? 'details' : st.itab;
    apply();
    if (cat === 'weapons') prepareDraw(id);
    if (cat === 'weapons' && check) renderPlacement(id);
    if (keyboard) $(`[data-eqw-detail="${CSS.escape(id)}"] [data-eqw-heading]`)?.focus({ preventScroll: false });
  }

  /** Close the inspector: clears only the inspected selection (category, search, status, sort and list scroll are untouched) and returns focus to where it was opened. */
  function closeInspector({ alsoSlot = false } = {}) {
    const hadFocusInside = !!$('[data-eqw-inspector]')?.contains(document.activeElement);
    st.itemId = null; st.message = null;
    if (alsoSlot) { st.slotId = null; st.verdicts = {}; st.token++; }
    apply();
    if (listEl) listEl.scrollTop = st.listScroll;
    if (hadFocusInside || alsoSlot) { const back = st.focusKey ? $(st.focusKey) : null; (back && !back.closest('[hidden]') ? back : listEl?.querySelector('[data-eqw-select]:not([hidden])') ?? ws).focus?.({ preventScroll: true }); }
  }

  ws.addEventListener('click', async (event) => {
    const t = event.target instanceof Element ? event.target : null; if (!t) return;
    let b;
    if ((b = t.closest('[data-eqw-tab]'))) {
      // choosing a category by hand leaves slot-driven filtering (selection context only; equipment state is untouched)
      st.tab = b.dataset.eqwTab; saveTab(st.tab);
      if (st.slotId) { st.slotId = null; st.verdicts = {}; st.token++; st.message = null; }
      apply(); return;
    }
    if ((b = t.closest('[data-eqw-open-asset]'))) {
      const doc = globalThis.game?.actors?.get?.(b.dataset.eqwOpenAsset);
      if (!doc?.sheet?.render) { globalThis.ui?.notifications?.warn?.('That actor has no openable sheet.'); return; }
      try { doc.sheet.render(true); } catch (err) { globalThis.ui?.notifications?.warn?.(`${doc.name} could not be opened (${err?.message ?? 'permission'}).`); }
      return;
    }
    if ((b = t.closest('[data-eqw-dir]'))) { st.dir = st.dir === 'desc' ? 'asc' : 'desc'; apply(); return; }
    if ((b = t.closest('[data-eqw-reset]'))) { st.search = ''; st.status = ''; st.sort = 'default'; st.dir = 'asc'; apply(); return; }
    if ((b = t.closest('[data-eqw-itab]'))) { st.itab = b.dataset.eqwItab; apply(); return; }
    if ((b = t.closest('[data-eqw-close]'))) { closeInspector(); return; }
    if ((b = t.closest('[data-eqw-clear]'))) { st.slotId = null; st.itemId = null; st.verdicts = {}; st.token++; st.message = null; apply(); return; }
    if ((b = t.closest('[data-eqw-station]'))) { st.slotId = null; st.verdicts = {}; st.token++; st.tab = stationTab(b.dataset.eqwStation); st.itemId = null; apply(); return; }
    if ((b = t.closest('[data-eqw-slot]'))) {
      if (b.getAttribute('aria-disabled') === 'true') return;
      st.slotId = b.dataset.eqwSlot; st.tab = 'weapons'; st.itab = 'operations';
      const held = b.dataset.eqwSlotItem;
      st.focusKey = `[data-eqw-slot="${CSS.escape(b.dataset.eqwSlot)}"]`;
      if (held) { selectItem(held, { fromSlot: true, keyboard: event.detail === 0 }); } else { st.itemId = null; apply(); }
      runEligibility(); return;
    }
    if ((b = t.closest('[data-eqw-select]'))) {
      // remember the opener so closing the inspector returns focus there; event.detail === 0 marks a keyboard activation
      st.focusKey = `[data-eqw-select="${CSS.escape(b.dataset.eqwSelect)}"]`;
      selectItem(b.dataset.eqwSelect, { keyboard: event.detail === 0 }); return;
    }
    if ((b = t.closest('[data-eqw-place-slot]'))) { st.slotId = b.dataset.eqwPlaceSlot; apply(); if (st.itemId) renderPlacement(st.itemId); runEligibility(); return; }
    if ((b = t.closest('[data-eqw-place], [data-eqw-draw]'))) {
      const plan = b._eqwPlan;
      if (st.busy || (!plan && !b.dataset.eqwPlace)) return;
      const [itemId, slotIds, grip] = plan ? [b.dataset.eqwDraw, plan.appendageIds.join(','), plan.grip] : b.dataset.eqwPlace.split('|');
      st.busy = true; apply();
      let result; try { result = await submitPlacement(actor, itemId, slotIds.split(','), grip); } catch (err) { result = { ok: false, message: String(err?.message ?? err) }; }
      await afterAuthoritative(result?.ok === true, itemId, result); return;
    }
    if ((b = t.closest('[data-eqw-stow]'))) {
      if (st.busy) return;
      st.busy = true; apply();
      const { InventoryEngine } = await import('/systems/foundryvtt-swse/scripts/engine/inventory/InventoryEngine.js');
      let result; try { result = await InventoryEngine.setWeaponReadied(actor, b.dataset.eqwStow, false); } catch (err) { result = { ok: false, message: String(err?.message ?? err) }; }
      await afterAuthoritative(result?.ok === true, st.itemId, result); return;
    }
    if (t.closest('[data-eqw-journal]')) {
      const { inspectEquipmentJournal } = await import('/systems/foundryvtt-swse/scripts/sheets/v2/equipment-reconcile-dialog.js');
      if (await inspectEquipmentJournal(actor)) await sheet.requestSurfaceRender?.({ reason: 'equipment-journal-recovered' });
      return;
    }
    if ((b = t.closest('[data-eqw-action="reload"]'))) {
      if (st.busy) return;
      const id = b.dataset.itemId; st.busy = true; apply();
      let result; try { result = await sheet._executeReloadCombatWorkflow?.({ action: { id: 'reload', weaponId: id }, weaponId: id }); } catch (err) { console.warn('[SWSE] workspace reload failed', err); }
      st.busy = false; apply();
      if (result && result.skipped !== true) await sheet.requestSurfaceRender?.({ reason: 'equipment-workspace-reload' });
    }
  }, { signal });

  // ------------------------------------------------------------------ drag an owned weapon onto a hand
  // A drop draws through the same authority as the Draw button (assessHand -> submitPlacement -> InventoryEngine.requestWeaponPosture): same
  // action cost, same permissions. One-handed in the dropped hand when the weapon allows it, otherwise two-handed (the other hand is taken
  // automatically). When no grip is available the confirmation panel opens instead, showing the engine's reasons; nothing is forced.
  let drag = null;
  const clearDrag = () => { drag = null; ws.classList.remove('is-dragging'); $$('[data-eqw-drop]').forEach((b) => { delete b.dataset.eqwDrop; b.classList.remove('is-drop-over'); }); };
  const dropSlot = (event) => { const b = event.target instanceof Element ? event.target.closest('[data-eqw-slot]') : null; return b && b.getAttribute('aria-disabled') !== 'true' ? b : null; };
  const isWeaponDrag = (event) => Array.from(event.dataTransfer?.types ?? []).includes(EQW_DRAG_TYPE);
  ws.addEventListener('dragstart', async (event) => {
    const row = event.target instanceof Element ? event.target.closest('[data-eqw-drag]') : null;
    if (!row || !event.dataTransfer) return;
    const itemId = row.dataset.eqwDrag; const token = drag = { itemId };
    event.dataTransfer.setData(EQW_DRAG_TYPE, JSON.stringify({ actorId: actor.id, itemId }));
    event.dataTransfer.effectAllowed = 'move';
    ws.classList.add('is-dragging');
    for (const slotId of usableSlots()) {
      const best = bestOf(await assess(itemId, slotId));
      if (drag !== token) return;
      const b = $(`[data-eqw-slot="${CSS.escape(slotId)}"]`); if (b) b.dataset.eqwDrop = best;
    }
  }, { signal });
  ws.addEventListener('dragover', (event) => {
    if (!isWeaponDrag(event)) return;
    const slot = dropSlot(event);
    $$('.is-drop-over').forEach((b) => { if (b !== slot) b.classList.remove('is-drop-over'); });
    if (slot) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; slot.classList.add('is-drop-over'); }
  }, { signal });
  ws.addEventListener('dragend', clearDrag, { signal });
  ws.addEventListener('drop', (event) => {
    if (!isWeaponDrag(event)) return;
    event.preventDefault(); event.stopPropagation();
    const slot = dropSlot(event);
    let data = null; try { data = JSON.parse(event.dataTransfer.getData(EQW_DRAG_TYPE)); } catch (_e) { /* not ours */ }
    clearDrag();
    if (!slot || st.busy || data?.actorId !== actor.id || catOf(data.itemId ?? '') !== 'weapons') return;
    const slotId = slot.dataset.eqwSlot; const itemId = data.itemId;
    st.slotId = slotId; st.tab = 'weapons'; st.focusKey = `[data-eqw-select="${CSS.escape(itemId)}"]`;
    const openPanel = () => { selectItem(itemId, { fromSlot: true, assess: false }); st.focusPlacement = true; runEligibility(); };
    if (!canAct) { openPanel(); return; }
    (async () => {
      st.busy = true; apply();
      let plan = null;
      try {
        const results = await assess(itemId, slotId);
        plan = results.find((r) => r.grip === 'one-handed' && r.verdict === V.AVAILABLE) ?? results.find((r) => r.verdict === V.AVAILABLE) ?? null;
      } catch (_e) { plan = null; }
      if (!plan) { st.busy = false; openPanel(); return; }
      let result; try { result = await submitPlacement(actor, itemId, plan.appendageIds, plan.grip); } catch (err) { result = { ok: false, message: String(err?.message ?? err) }; }
      st.itemId = itemId;
      await afterAuthoritative(result?.ok === true, itemId, result);
    })();
  }, { signal });

  ws.addEventListener('error', (event) => { if (event.target instanceof HTMLImageElement && event.target.matches('[data-eqw-img]')) markBrokenArt(event.target); }, { capture: true, signal });
  // images that already failed before these listeners attached
  $$('img[data-eqw-img]').forEach((img) => { if (img.complete && img.naturalWidth === 0) markBrokenArt(img); });

  ws.addEventListener('input', (event) => {
    if (event.target === searchEl) { st.search = searchEl.value; st.selStart = searchEl.selectionStart; st.selEnd = searchEl.selectionEnd; apply(); }
    else if (event.target?.matches?.('[data-eqw-show-incompatible]')) { st.showIncompatible = event.target.checked; apply(); }
  }, { signal });
  ws.addEventListener('change', (event) => {
    const t = event.target;
    if (t?.matches?.('[data-eqw-show-incompatible]')) { st.showIncompatible = t.checked; apply(); }
    else if (t?.matches?.('[data-eqw-status]')) { st.status = t.value; apply(); }
    else if (t?.matches?.('[data-eqw-sort]')) { st.sort = t.value; apply(); }
  }, { signal });
  ws.addEventListener('keydown', (event) => {
    // Escape closes the inspector and leaves slot-driven filtering (selection context only), returning focus to the opener
    if (event.key === 'Escape' && (st.slotId || st.itemId)) { event.stopPropagation(); closeInspector({ alsoSlot: true }); return; }
    // tab rails: arrow keys / Home / End move between tabs (automatic activation, roving tabindex)
    const tab = event.target instanceof Element ? event.target.closest('[role="tab"]') : null;
    if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const tabs = Array.from(tab.closest('[role="tablist"]').querySelectorAll('[role="tab"]')).filter((x) => !x.hidden);
    const i = tabs.indexOf(tab);
    const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs.at(-1) : tabs[(i + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    event.preventDefault(); next?.focus(); next?.click();
  }, { signal });
  searchEl?.addEventListener('focus', () => { st.searchFocus = true; }, { signal });
  searchEl?.addEventListener('blur', () => { st.searchFocus = false; }, { signal });
  searchEl?.addEventListener('keyup', () => { st.selStart = searchEl.selectionStart; st.selEnd = searchEl.selectionEnd; }, { signal });
  listEl?.addEventListener('scroll', () => { st.listScroll = listEl.scrollTop; }, { signal, passive: true });

  // ------------------------------------------------------------------ restore after render
  // a selection whose item or slot no longer exists (removed by another consumer) is dropped
  // Invalid-selection cleanup: the selection survives a render only while its target is still in the view model, i.e. the owned Item still exists or
  // the droid/vehicle is still a linked asset of this character (the view model lists nothing else). Otherwise the inspector closes (zero space),
  // category/search/sort/filters are kept, and focus that was inside the vanished inspector moves to the list.
  const selectionExists = (id) => (String(id).startsWith('asset:') ? !!$(`[data-eqw-asset="${CSS.escape(String(id).slice(6))}"]`) : !!$(`[data-eqw-row="${CSS.escape(id)}"]`));
  if (st.itemId && !selectionExists(st.itemId)) { st.itemId = null; st.message = null; st.focusKey = null; }
  if (st.slotId && !$(`[data-eqw-slot="${CSS.escape(st.slotId)}"]`)) st.slotId = null;
  apply();
  if (listEl) listEl.scrollTop = st.listScroll;
  if (searchEl && st.searchFocus) { searchEl.focus({ preventScroll: true }); try { searchEl.setSelectionRange(st.selStart ?? searchEl.value.length, st.selEnd ?? searchEl.value.length); } catch (_e) { /* not selectable */ } }
  if (st.itemId && catOf(st.itemId) === 'weapons') { prepareDraw(st.itemId); renderPlacement(st.itemId); }
  if (st.slotId) runEligibility();
}

export default { activateEquipmentWorkspace };
