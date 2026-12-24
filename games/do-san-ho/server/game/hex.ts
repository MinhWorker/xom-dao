/**
 * Hexagons standing on a corner, in rows; every second row is shifted half a cell. A cell is at
 * `(x, y)` with `x` counted in half cells, so that `x + y` is always even.
 */
export interface Hex {
  x: number;
  y: number;
}

/** The steps to the six neighbours, clockwise from the right. */
export const STEPS: readonly Hex[] = [
  { x: 2, y: 0 },
  { x: 1, y: 1 },
  { x: -1, y: 1 },
  { x: -2, y: 0 },
  { x: -1, y: -1 },
  { x: 1, y: -1 },
];

/** How many steps two cells are apart. */
export function apart(a: Hex, b: Hex): number {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return dy + Math.max(0, (dx - dy) / 2);
}
