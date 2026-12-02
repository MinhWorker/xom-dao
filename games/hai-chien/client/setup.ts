/** The player's own fleet while it is being placed: moving and turning ships, allowed or not. */
import { around, cellsOf, index, layoutProblem, onSea } from '../server/game/fleet.js';
import { FLEET, type Placement, SIZE } from '../server/game/model.js';

/** The fleet with ship `id` at `at`. */
export const withShip = (ships: readonly Placement[], id: number, at: Placement) =>
  ships.map((s, i) => (i === id ? at : s));

/** Whether ship `id` may lie at `at` among the others. */
export const fits = (ships: readonly Placement[], id: number, at: Placement) =>
  layoutProblem(withShip(ships, id, at)) === null;

/** For each ship, whether it lies off the sea, on another ship or touching one. */
export function badShips(ships: readonly Placement[]): boolean[] {
  const cells = ships.map((at, id) => cellsOf(id, at));
  const zones = cells.map((c) => new Set([...c, ...around(c)].map(index)));
  return cells.map(
    (mine, id) =>
      !mine.every(onSea) ||
      cells.some((other, j) => j !== id && other.some((c) => zones[id]?.has(index(c)))),
  );
}

/** Ship `id` placed so its `grab`-th cell lies on `cell`, kept on the sea. */
export function dragTo(
  id: number,
  at: Placement,
  grab: number,
  cell: { x: number; y: number },
): Placement {
  const size = FLEET[id]?.size ?? 1;
  const x = at.v ? cell.x : cell.x - grab;
  const y = at.v ? cell.y - grab : cell.y;
  return {
    v: at.v,
    x: Math.max(0, Math.min(at.v ? SIZE - 1 : SIZE - size, x)),
    y: Math.max(0, Math.min(at.v ? SIZE - size : SIZE - 1, y)),
  };
}

/** Ship `id` at `at` turned about its `grab`-th cell and nudged back onto the sea. */
export function turnAt(id: number, at: Placement, grab: number): Placement {
  const pivot = at.v ? { x: at.x, y: at.y + grab } : { x: at.x + grab, y: at.y };
  return dragTo(id, { ...at, v: !at.v }, grab, pivot);
}

/**
 * Ship `id` turned about its `grab`-th cell: the nearest place along the turned line that fits,
 * or, when none does, turned where it lies even though it touches another ship.
 */
export function turn(ships: readonly Placement[], id: number, grab: number): Placement | null {
  const at = ships[id];
  if (!at) return null;
  const size = FLEET[id]?.size ?? 1;
  const pivot = at.v ? { x: at.x, y: at.y + grab } : { x: at.x + grab, y: at.y };
  const v = !at.v;
  for (let shift = 0; shift < size; shift++) {
    for (const s of shift ? [shift, -shift] : [0]) {
      const start = grab + s;
      const p = v ? { v, x: pivot.x, y: pivot.y - start } : { v, x: pivot.x - start, y: pivot.y };
      if (cellsOf(id, p).every(onSea) && fits(ships, id, p)) return p;
    }
  }
  return turnAt(id, at, grab);
}

/** The cell indexes ship `id` takes at `at` (off-sea cells as -1). */
export const cellIndexes = (id: number, at: Placement) =>
  cellsOf(id, at).map((c) => (onSea(c) ? index(c) : -1));
