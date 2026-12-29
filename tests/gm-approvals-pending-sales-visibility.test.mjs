import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// FC-039: GM Approvals must not read "queue is clear" while a player sale waits in `pendingSales`.
// Executes the production GMApprovalsSurfaceService.buildViewModel; sale requests stay out of approvalRequests
// (authorization of sales is gated, NEW-6/WP-41) and are surfaced as a count plus a pointer to the Store surface.
registerFoundryPathLoader();
installFoundryShimGlobals({
  game: {
    user: { isGM: true },
    settings: { get: () => null, set: () => Promise.resolve(), settings: { has: () => true }, register: () => {} },
    actors: { contents: [], get: () => null, [Symbol.iterator]: () => [][Symbol.iterator]() },
    users: []
  },
  ui: { notifications: { info() {}, warn() {}, error() {} } }
});
const { GMApprovalsSurfaceService } = await import('/systems/foundryvtt-swse/scripts/ui/shell/gm/GMApprovalsSurfaceService.js');

const host = (pendingSales) => ({
  pendingDroids: [], storeApprovals: [], pendingSales: [],
  approvalEditMode: false, approvalDenyMode: false, selectedApprovalKey: null,
  async _loadPendingDroids() {}, async _loadStorePendingApprovals() {},
  async _loadStorePendingSales() { this.pendingSales = pendingSales; }
});

let vm = await GMApprovalsSurfaceService.buildViewModel(host([{ id: 's1' }, { id: 's2' }]));
assert.equal(vm.hasApprovalRequests, false, 'sales are not merged into the packet queue');
assert.equal(vm.pendingSalesCount, 2);
assert.equal(vm.hasPendingSales, true);
assert.match(vm.pendingSalesLabel, /2 player sale requests/);

vm = await GMApprovalsSurfaceService.buildViewModel(host([{ id: 's1' }]));
assert.match(vm.pendingSalesLabel, /^1 player sale request is waiting/);

vm = await GMApprovalsSurfaceService.buildViewModel(host([]));
assert.equal(vm.hasPendingSales, false);
assert.equal(vm.pendingSalesCount, 0);

// host without the loader (legacy fake) still builds
const legacy = host([]); delete legacy._loadStorePendingSales;
vm = await GMApprovalsSurfaceService.buildViewModel(legacy);
assert.equal(vm.pendingSalesCount, 0);

// template wiring: notice is gated on hasPendingSales and routes to the existing store surface nav
const tpl = readFileSync('templates/apps/gm-datapad/surfaces/approvals/queue.hbs', 'utf8');
assert.match(tpl, /\{\{#if hasPendingSales\}\}[\s\S]*data-nav-to="store"/);
console.log('gm-approvals-pending-sales-visibility: ok');
