/**
 * Store rail splitter
 *
 * Presentation-only drag handle between the Store inventory and the detail rail. Mirrors the progression shell's
 * rail resizer behaviour (drag, keyboard arrows, double-click reset, width remembered in localStorage) but for the
 * Store browse layout. It reads and writes no actor, cart, or catalog state.
 */
const KEY = 'swse.store.rails.detail.width';
const DEFAULT_WIDTH = 360;
const MIN_WIDTH = 260;
const MAX_WIDTH = 720;
const MIN_INVENTORY = 360;

const clampWidth = (layout, value) => {
  const room = (layout.clientWidth || 0) - MIN_INVENTORY - 18;
  const max = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, room || MAX_WIDTH));
  return Math.max(MIN_WIDTH, Math.min(max, Math.round(value)));
};

const stored = () => {
  const n = Number(globalThis.localStorage?.getItem(KEY));
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_WIDTH;
};

const apply = (layout, width, persist = false) => {
  const w = clampWidth(layout, width);
  layout.style.setProperty('--store-detail-rail-width', `${w}px`);
  if (persist) globalThis.localStorage?.setItem(KEY, String(w));
  return w;
};

export function bindStoreRailSplitter(root, signal) {
  const layout = root?.querySelector?.('.swse-store-surface__browse-layout');
  const handle = layout?.querySelector?.('.swse-store-surface__splitter');
  if (!layout || !handle) return;
  apply(layout, stored());

  const current = () => parseFloat(layout.style.getPropertyValue('--store-detail-rail-width')) || DEFAULT_WIDTH;

  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = current();
    handle.classList.add('is-dragging');
    handle.setPointerCapture?.(event.pointerId);
    const onMove = (e) => apply(layout, startWidth - (e.clientX - startX));
    const onEnd = () => {
      handle.classList.remove('is-dragging');
      handle.releasePointerCapture?.(event.pointerId);
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onEnd, true);
      window.removeEventListener('pointercancel', onEnd, true);
      apply(layout, current(), true);
    };
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onEnd, true);
    window.addEventListener('pointercancel', onEnd, true);
  }, { signal });

  handle.addEventListener('dblclick', (event) => {
    event.preventDefault();
    globalThis.localStorage?.removeItem(KEY);
    apply(layout, DEFAULT_WIDTH);
  }, { signal });

  handle.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    apply(layout, current() + (event.key === 'ArrowLeft' ? 16 : -16), true);
  }, { signal });
}
