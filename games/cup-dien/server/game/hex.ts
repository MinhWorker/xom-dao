/**
 * The hexagon grid. A cell is `(q, r)`; its six sides are numbered clockwise as seen on the
 * screen, from the lower right one. A set of sides is a mask of six bits.
 */
export const SIDES = 6;

/** The step from a cell to its neighbour on each side. */
export const STEPS: readonly (readonly [q: number, r: number])[] = [
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
];

export const opposite = (side: number) => (side + 3) % SIDES;
export const has = (mask: number, side: number) => ((mask >> side) & 1) === 1;
export const wrap = (turns: number) => ((turns % SIDES) + SIDES) % SIDES;

/** The mask after `turns` clockwise sixths of a turn. */
export function turned(mask: number, turns: number): number {
  const by = wrap(turns);
  return ((mask << by) | (mask >> (SIDES - by))) & 63;
}

export const sidesOf = (mask: number) =>
  Array.from({ length: SIDES }, (_, side) => side).filter((side) => has(mask, side));

export const keyOf = (q: number, r: number) => `${q},${r}`;
