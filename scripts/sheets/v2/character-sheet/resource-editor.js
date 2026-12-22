import { OVERRIDE_KEYS, buildOverrideUpdate } from '/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/reconciliation/override-provenance.js';
import { ActorEngine } from '/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js';

const STYLE_ID = 'swse-v2-character-resource-editor-style';

function number(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function ensureStyles(doc) {
  if (!doc || doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .swse-v2-quick-resources {
      display: grid;
      grid-template-columns: repeat(2, minmax(150px, 1fr));
      gap: 8px;
      width: 100%;
      margin-top: 8px;
    }
    .swse-v2-quick-resource {
      display: grid;
      grid-template-columns: auto minmax(42px, 64px) auto minmax(42px, 64px);
      align-items: center;
      gap: 6px;
      min-width: 0;
      padding: 7px 9px;
      border: 1px solid rgba(90, 220, 255, .28);
      border-radius: 9px;
      background: rgba(3, 12, 24, .82);
      box-shadow: inset 0 0 16px rgba(40, 188, 255, .05);
    }
    .swse-v2-quick-resource > strong {
      color: #d9f8ff;
      font-size: 11px;
      letter-spacing: .08em;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .swse-v2-quick-resource > span {
      color: rgba(215, 244, 255, .58);
      font-weight: 700;
    }
    .swse-v2-quick-resource input {
      box-sizing: border-box;
      width: 100% !important;
      min-width: 42px;
      height: 28px;
      margin: 0;
      padding: 3px 6px;
      text-align: center;
      color: #effcff;
      border: 1px solid rgba(104, 223, 255, .34);
      border-radius: 6px;
      background: rgba(0, 8, 18, .9);
    }
    .swse-v2-quick-resource input:focus {
      border-color: rgba(125, 255, 178, .7);
      box-shadow: 0 0 0 2px rgba(125, 255, 178, .12);
      outline: none;
    }
    .swse-v2-quick-resource.is-saving { opacity: .72; }
    .swse-v2-quick-resource.is-error { border-color: rgba(255, 92, 92, .72); }
    @media (max-width: 800px) {
      .swse-v2-quick-resources { grid-template-columns: 1fr; }
    }
  `;
  doc.head.appendChild(style);
}

function createResource(doc, {
  label,
  currentPath,
  maxPath,
  currentValue,
  maxValue,
  disabled = false
}) {
  const wrapper = doc.createElement('div');
  wrapper.className = 'swse-v2-quick-resource';
  wrapper.dataset.resourceCurrentPath = currentPath;
  wrapper.dataset.resourceMaxPath = maxPath;

  const title = doc.createElement('strong');
  title.textContent = label;

  const current = doc.createElement('input');
  current.type = 'number';
  current.step = '1';
  current.min = '0';
  current.value = String(number(currentValue, 0));
  current.dataset.resourcePath = currentPath;
  current.setAttribute('aria-label', `Current ${label}`);
  current.title = `Current ${label}`;
  current.disabled = disabled;

  const separator = doc.createElement('span');
  separator.textContent = '/';

  const maximum = doc.createElement('input');
  maximum.type = 'number';
  maximum.step = '1';
  maximum.min = '0';
  maximum.value = String(number(maxValue, 0));
  maximum.dataset.resourcePath = maxPath;
  maximum.setAttribute('aria-label', `Maximum ${label}`);
  maximum.title = `Maximum ${label}`;
  maximum.disabled = disabled;

  wrapper.append(title, current, separator, maximum);
  return wrapper;
}

/**
 * Two entry points, both on the normal sheet surface only:
 * - the character dossier gauges carry their own inputs ([data-resource-path], resource-gauge.hbs);
 * - NPC and vehicle headers opt in to the small injected editor. Never fall back to a generic element: progression and
 *   other hosted surfaces render inside the same sheet root and have their own headers.
 */
const MOUNT_SELECTOR = '[data-character-resource-mount]';
const GAUGE_INPUT_SELECTOR = '.swse-gauge__input';

function bindResourceInputs(sheet, inputs, { signal, canEdit }) {
  let committing = false;
  const commit = async (input) => {
    if (!canEdit || committing || !input?.dataset?.resourcePath) return;
    const path = input.dataset.resourcePath;
    const value = Math.max(0, Math.trunc(number(input.value, 0)));
    input.value = String(value);
    const card = input.closest('.swse-v2-quick-resource, .swse-gauge');
    card?.classList.remove('is-error');
    card?.classList.add('is-saving');
    committing = true;
    try {
      const update = { [path]: value };
      // A GM edit of a formula-governed maximum is a documented, authorized override (reconciliation owner decision D-2).
      if (path === OVERRIDE_KEYS.forcePointsMax && globalThis.game?.user?.isGM === true) {
        Object.assign(update, buildOverrideUpdate('forcePointsMax', value, globalThis.game.user));
      }
      await ActorEngine.updateActor(sheet.actor, update);
    } catch (error) {
      card?.classList.add('is-error');
      globalThis.ui?.notifications?.error?.(`Could not update ${path}: ${error?.message || error}`);
    } finally {
      committing = false;
      card?.classList.remove('is-saving');
    }
  };

  for (const input of inputs) {
    input.disabled = !canEdit;
    input.addEventListener('change', () => void commit(input), { signal });
    input.addEventListener('keydown', event => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      input.blur?.();
    }, { signal });
  }
}

export function bindCharacterResourceEditor(sheet, root, { signal } = {}) {
  if (!sheet?.actor || !root?.querySelector) return false;
  root.querySelector('.swse-v2-quick-resources')?.remove();

  // Normal sheet surface only (chargen, level-up and every other hosted surface are excluded).
  if ((sheet.shellSurface ?? sheet._shellSurface ?? 'sheet') !== 'sheet') return false;
  const canEdit = sheet.isEditable !== false && sheet.actor?.isOwner !== false;
  const gaugeInputs = Array.from(root.querySelectorAll?.(GAUGE_INPUT_SELECTOR) ?? []);
  bindResourceInputs(sheet, gaugeInputs, { signal, canEdit });

  const mount = root.querySelector(MOUNT_SELECTOR);
  if (!mount) return gaugeInputs.length > 0;

  const doc = root.ownerDocument || document;
  ensureStyles(doc);

  const system = sheet.actor.system ?? {};
  const controls = doc.createElement('section');
  controls.className = 'swse-v2-quick-resources';
  controls.setAttribute('aria-label', 'Editable character resources');
  controls.append(
    createResource(doc, {
      label: 'HP',
      currentPath: 'system.hp.value',
      maxPath: 'system.hp.max',
      currentValue: system.hp?.value,
      maxValue: system.hp?.max,
      disabled: !canEdit
    }),
    createResource(doc, {
      label: 'Force Points',
      currentPath: 'system.forcePoints.value',
      maxPath: 'system.forcePoints.max',
      currentValue: system.forcePoints?.value,
      maxValue: system.forcePoints?.max,
      disabled: !canEdit
    })
  );
  mount.appendChild(controls);
  bindResourceInputs(sheet, Array.from(controls.children).flatMap(card => Array.from(card.children).filter(node => String(node.tagName).toLowerCase() === 'input')), { signal, canEdit });

  return true;
}

export default bindCharacterResourceEditor;
