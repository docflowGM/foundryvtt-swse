// P5C-RATCHET-AMEND-30 (FC-028/FC-144): an unresolved droid size never produces invented damage in the chat bridge.
// Behavioral, against the real chat-interaction-bridge damage handler. Only DamageSystem.applyPacketToActor and the message are stubbed.
await import('./helpers/foundry-shim/preload.mjs');
globalThis.HTMLElement = globalThis.HTMLElement ?? class {};
const warns = [];
globalThis.ui = { notifications: { warn: m => warns.push(String(m)), info: () => {}, error: () => {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {} };
const { ChatInteractionBridge } = await import('/systems/foundryvtt-swse/scripts/ui/chat/chat-interaction-bridge.js');
const { DROID_SIZE_UNRESOLVED_NOTICE } = await import('/systems/foundryvtt-swse/scripts/domain/droids/droid-size-presentation.js');

const { SWSERoll } = await import('/systems/foundryvtt-swse/scripts/combat/rolls/enhanced-rolls.js');

const results = [];
let rolled = null;
SWSERoll.rollDamage = async (_actor, weapon) => { rolled = { damage: weapon?.system?.damage ?? null, name: weapon?.name ?? null }; };
const droid = (id, system) => ({ id, uuid: `Actor.${id}`, name: id, img: 'x.png', system: { hp: { value: 20 }, ...system }, items: { get: () => null, find: () => null } });

// Drives the real '.swse-roll-damage-btn' handler. Returns the damage dice string the roll received, or null if no roll happened.
async function click(attacker, weaponId) {
  const message = { flags: {}, getFlag: () => undefined };
  game.actors = { get: id => (id === attacker.id ? attacker : null) };
  game.user = { isGM: true }; game.i18n = { localize: k => k };
  globalThis.canvas = { tokens: { controlled: [], placeables: [] } };
  const button = { dataset: { weapon: weaponId, attacker: attacker.id } };
  const root = new HTMLElement();
  root.querySelector = () => null; root.classList = { add() {}, remove() {}, contains: () => false }; root.dataset = {};
  root.querySelectorAll = sel => (sel === '.swse-roll-damage-btn' ? [button] : []);
  button.addEventListener = (_e, fn) => { button.fire = fn; };
  ChatInteractionBridge.bind(message, root);
  rolled = null; warns.length = 0;
  await button.fire({ preventDefault() {}, stopPropagation() {} });
  return rolled;
}
async function run(name, tag, fn) { try { await fn(); results.push([name, tag, true]); } catch (e) { results.push([name, tag, false, e.message]); } }
const eq = (a, b, msg) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`); };
const SD = 'swse-droid-part-self-destruct-system';
const MSD = 'swse-droid-part-miniaturized-self-destruct-system';

await run('unresolved-size droid: no damage roll, no invented 1d6, notice shown', '[MAIN-FAILS]', async () => {
  eq(await click(droid('D1', {}), SD), null, 'nothing rolled');
  if (!warns.includes(DROID_SIZE_UNRESOLVED_NOTICE)) throw new Error('notice not shown: ' + JSON.stringify(warns));
});
await run('blank-string size is unresolved too', '[MAIN-FAILS]', async () => {
  eq(await click(droid('D2', { size: '', droidSystems: { size: '' } }), SD), null, 'nothing rolled');
});
await run('sized droid rolls the printed damage for its size (Medium 6d6)', '[MAIN-FAILS]', async () => {
  eq((await click(droid('D3', { size: 'medium' }), SD))?.damage, '6d6', 'printed damage');
});
await run('a GM-set size (override writes system.size) rolls the printed damage (Large 8d6)', '[MAIN-FAILS]', async () => {
  eq((await click(droid('D4', { size: 'large', droidSystems: { size: 'large' } }), SD))?.damage, '8d6', 'printed damage');
});
await run('miniaturized self-destruct uses its own printed table (Diminutive 4d6)', '[MAIN-FAILS]', async () => {
  eq((await click(droid('D6', { size: 'diminutive' }), MSD))?.damage, '4d6', 'printed damage');
});
await run('Fine standard self-destruct has no printed value: nothing rolled', '[MAIN-FAILS]', async () => {
  eq(await click(droid('D5', { size: 'fine' }), SD), null, 'nothing rolled');
});

await run('fixed printed damage is unaffected by size: Taser rolls its printed 2d6 for sized AND unsized droids', '[UNCHANGED]', async () => {
  const TASER = 'swse-droid-part-taser';
  eq((await click(droid('D7', { size: 'medium' }), TASER))?.damage, '2d6', 'printed Taser damage, Medium');
  eq((await click(droid('D8', { size: 'large', droidSystems: { size: 'large' } }), TASER))?.damage, '2d6', 'printed Taser damage, Large');
  eq((await click(droid('D9', { size: '' }), TASER))?.damage, '2d6', 'a fixed printed value needs no size');
  eq(warns.length, 0, 'no Size Unresolved notice for a size-independent part');
});
await run('fixed printed damage: Cutting Torch 4d10', '[UNCHANGED]', async () => {
  eq((await click(droid('D10', { size: '' }), 'swse-droid-part-high-speed-cutting-torch'))?.damage, '4d10', 'printed torch damage');
});

let failed = 0;
for (const [n, tag, ok, why] of results) { console.log(`${ok ? 'PASS' : 'FAIL'} ${tag.padEnd(14)} ${n}${ok ? '' : '  -> ' + why}`); if (!ok) failed++; }
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
