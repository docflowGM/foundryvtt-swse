/**
 * Hintaro cube roll animation (presentation only). A cube animates only when its rolled content CHANGED since the previous render of the
 * same table: opening a table, or an unrelated re-render, never replays an animation. Pure and deterministic; the DOM wiring lives in
 * GamesSurfaceController. This never reads or alters game state.
 * @param {Map<string,string>|null} previous - roll id -> roll key from the last render of this table (null on the first render)
 * @param {Array<{id: string, key: string}>} cubes - the cubes in the current render
 * @returns {{animate: string[], next: Map<string,string>}}
 */
export function diffRollKeys(previous, cubes = []) {
  const next = new Map();
  const animate = [];
  for (const cube of Array.isArray(cubes) ? cubes : []) {
    if (!cube?.id) continue;
    next.set(cube.id, String(cube.key ?? ''));
    if (!(previous instanceof Map)) continue; // first render: show the table as it is
    if (previous.get(cube.id) !== String(cube.key ?? '')) animate.push(cube.id);
  }
  return { animate, next };
}
