/** A grid is 81 numbers, row after row: 0 is an empty cell. Units are 0-8 rows, 9-17 columns, 18-26 boxes. */
export const CELLS = 81;
export const FULL = 0x1ff;

export const rowOf = (cell: number) => Math.floor(cell / 9);
export const columnOf = (cell: number) => cell % 9;
export const boxOf = (cell: number) =>
  Math.floor(rowOf(cell) / 3) * 3 + Math.floor(columnOf(cell) / 3);

const all = Array.from({ length: CELLS }, (_, i) => i);
const nine = [0, 1, 2, 3, 4, 5, 6, 7, 8];

/** The nine cells of every unit. */
export const UNITS: readonly (readonly number[])[] = [
  ...nine.map((n) => all.filter((c) => rowOf(c) === n)),
  ...nine.map((n) => all.filter((c) => columnOf(c) === n)),
  ...nine.map((n) => all.filter((c) => boxOf(c) === n)),
];

/** The row, column and box of a cell, as units. */
export const unitsOf = (cell: number) =>
  [rowOf(cell), 9 + columnOf(cell), 18 + boxOf(cell)] as const;

/** The twenty cells that share a unit with each cell. */
export const PEERS: readonly (readonly number[])[] = all.map((cell) =>
  all.filter((c) => c !== cell && unitsOf(c).some((u, i) => u === unitsOf(cell)[i])),
);

/** A digit as one bit of a set of digits. */
export const bit = (digit: number) => 1 << (digit - 1);

export function count(set: number): number {
  let n = 0;
  for (let left = set; left; left &= left - 1) n++;
  return n;
}

export const digitsOf = (set: number) =>
  [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((digit) => set & bit(digit));

/** What each empty cell could still hold by its units alone; 0 for a filled one. */
export function candidates(grid: readonly number[]): number[] {
  return grid.map((digit, cell) => {
    if (digit) return 0;
    let set = FULL;
    for (const peer of PEERS[cell] ?? []) {
      const there = grid[peer];
      if (there) set &= ~bit(there);
    }
    return set;
  });
}

/** The cells whose digit is also elsewhere in one of their units. */
export function clashes(grid: readonly number[]): Set<number> {
  const found = new Set<number>();
  grid.forEach((digit, cell) => {
    if (digit && PEERS[cell]?.some((peer) => grid[peer] === digit)) found.add(cell);
  });
  return found;
}

export const readGrid = (written: string) => [...written].map((c) => Number(c) || 0);
