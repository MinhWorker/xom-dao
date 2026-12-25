/** Where things are on the ground for a viewer, and what a point of the ground stands for. */
import { type Edge, JOINTS, SIZE } from '../server/game/model.js';
import { placeOf, slotAt } from '../server/game/rules.js';

/** A place on the ground: the yard's middle is 0, a plot is 1 wide, z grows towards the viewer. */
export interface Spot {
  x: number;
  z: number;
}

const MIDDLE = SIZE / 2;
/** How near a gap a point of a plot that can be stepped on still means the gap. */
const GAP_REACH = 0.2;

/** Turns a spot as the viewer sees it, who has their own `edge` at the bottom. */
export function turned({ x, z }: Spot, edge: number): Spot {
  let at = { x, z };
  for (let i = 0; i < ((edge % 4) + 4) % 4; i++) at = { x: at.z, z: -at.x };
  // No negative zeros, so that spots compare.
  return { x: at.x + 0, z: at.z + 0 };
}

export const cellSpot = (cell: number, viewer: Edge): Spot =>
  turned({ x: (cell % SIZE) - MIDDLE + 0.5, z: Math.floor(cell / SIZE) - MIDDLE + 0.5 }, viewer);

/** A fence's middle, and whether it runs away from the viewer. */
export function slotSpot(slot: number, viewer: Edge): Spot & { upright: boolean } {
  const { row, col, upright } = placeOf(slot);
  return {
    ...turned({ x: col + 1 - MIDDLE, z: row + 1 - MIDDLE }, viewer),
    upright: upright !== (viewer % 2 === 1),
  };
}

export type Aim = { cell: number } | { slot: number };

const clamp = (n: number) => Math.min(JOINTS - 1, Math.max(0, n));

/**
 * What a spot on the ground stands for: one of the plots in `steps`, or the fence on the nearest
 * gap; null outside the yard.
 */
export function aimAt(spot: Spot, viewer: Edge, steps: readonly number[]): Aim | null {
  const own = turned(spot, -viewer);
  const x = own.x + MIDDLE;
  const y = own.z + MIDDLE;
  const slack = 0.4;
  if (x < -slack || y < -slack || x > SIZE + slack || y > SIZE + slack) return null;
  const line = (n: number) => clamp(Math.round(n) - 1) + 1;
  const toUpright = Math.abs(x - line(x));
  const toLying = Math.abs(y - line(y));
  const inside = (n: number) => Math.min(SIZE - 1, Math.max(0, Math.floor(n)));
  const cell = inside(y) * SIZE + inside(x);
  if (steps.includes(cell) && Math.min(toUpright, toLying) > GAP_REACH) return { cell };
  return { slot: slotAt(line(y) - 1, line(x) - 1, toUpright < toLying) };
}
