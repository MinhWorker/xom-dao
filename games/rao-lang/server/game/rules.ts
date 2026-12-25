/** The yard's rules: where an animal can step, where a fence can stand and how far home is. */
import { CELLS, type Edge, type Fence, JOINTS, type Runner, SIZE, SLOTS } from './model.js';

/** The four ways out of a plot: up, right, down, left, as bits of its walls. */
const STEP = [-SIZE, 1, SIZE, -1] as const;
/** Farther than any way home. */
export const LOST = 255;

export const rowOf = (cell: number) => Math.floor(cell / SIZE);
export const colOf = (cell: number) => cell % SIZE;

const START: Record<Edge, number> = {
  0: (SIZE - 1) * SIZE + (SIZE - 1) / 2,
  1: ((SIZE - 1) / 2) * SIZE,
  2: (SIZE - 1) / 2,
  3: ((SIZE - 1) / 2) * SIZE + SIZE - 1,
};
export const startOf = (edge: Edge) => START[edge];

/** Whether a plot is in the pen of who started from `edge`. */
export function isHome(cell: number, edge: Edge) {
  if (edge === 0) return cell < SIZE;
  if (edge === 1) return colOf(cell) === SIZE - 1;
  if (edge === 2) return cell >= CELLS - SIZE;
  return colOf(cell) === 0;
}

const HOMES = ([0, 1, 2, 3] as const).map((edge) =>
  Array.from({ length: CELLS }, (_, cell) => cell).filter((cell) => isHome(cell, edge)),
);

export const slotAt = (row: number, col: number, upright: boolean) =>
  (row * JOINTS + col) * 2 + (upright ? 1 : 0);
export const placeOf = (slot: number) => ({
  row: Math.floor((slot >> 1) / JOINTS),
  col: (slot >> 1) % JOINTS,
  upright: (slot & 1) === 1,
});

/** The closed sides of every plot, one bit per way; the yard's edge is closed. */
export type Walls = Uint8Array;

const EDGE_WALLS = Uint8Array.from({ length: CELLS }, (_, cell) => {
  const row = rowOf(cell);
  const col = colOf(cell);
  return (
    (row === 0 ? 1 : 0) |
    (col === SIZE - 1 ? 2 : 0) |
    (row === SIZE - 1 ? 4 : 0) |
    (col === 0 ? 8 : 0)
  );
});

/** Adds a fence to the walls, or takes it away again: a side is closed by one fence at most. */
export function toggle(walls: Walls, slot: number) {
  const { row, col, upright } = placeOf(slot);
  const cell = row * SIZE + col;
  const next = cell + (upright ? SIZE : 1);
  const across = upright ? 1 : SIZE;
  const near = upright ? 2 : 4;
  const far = upright ? 8 : 1;
  for (const at of [cell, next]) {
    walls[at] = (walls[at] as number) ^ near;
    walls[at + across] = (walls[at + across] as number) ^ far;
  }
}

export function wallsOf(fences: readonly Pick<Fence, 'slot'>[]): Walls {
  const walls = EDGE_WALLS.slice();
  for (const { slot } of fences) toggle(walls, slot);
  return walls;
}

const queue = new Uint8Array(CELLS);

/** How many steps every plot is from the pen across from `edge`, going round fences. */
export function distances(walls: Walls, edge: Edge, out = new Uint8Array(CELLS)): Uint8Array {
  out.fill(LOST);
  let tail = 0;
  for (const cell of HOMES[edge] as number[]) {
    out[cell] = 0;
    queue[tail++] = cell;
  }
  for (let head = 0; head < tail; head++) {
    const cell = queue[head] as number;
    const closed = walls[cell] as number;
    const steps = (out[cell] as number) + 1;
    for (let way = 0; way < 4; way++) {
      if (closed & (1 << way)) continue;
      const next = cell + (STEP[way] as number);
      if (out[next] !== LOST) continue;
      out[next] = steps;
      queue[tail++] = next;
    }
  }
  return out;
}

/** Where the animal on `from` can go: a step, a jump over the one in the way, or, when a fence, the
 * edge or a third animal stands behind that one, a plot beside it. */
export function stepsFrom(walls: Walls, from: number, others: readonly number[]): number[] {
  const to: number[] = [];
  const add = (cell: number) => {
    if (!others.includes(cell) && !to.includes(cell)) to.push(cell);
  };
  for (let way = 0; way < 4; way++) {
    if ((walls[from] as number) & (1 << way)) continue;
    const next = from + (STEP[way] as number);
    if (!others.includes(next)) {
      add(next);
      continue;
    }
    const behind = next + (STEP[way] as number);
    const closed = walls[next] as number;
    if (!(closed & (1 << way)) && !others.includes(behind)) {
      add(behind);
      continue;
    }
    for (const side of [(way + 1) % 4, (way + 3) % 4])
      if (!(closed & (1 << side))) add(next + (STEP[side] as number));
  }
  return to;
}

/** Whether a fence has room: nothing on its two gaps and no fence across its middle. */
export function hasRoom(taken: ReadonlySet<number>, slot: number) {
  if (taken.has(slot) || taken.has(slot ^ 1)) return false;
  const { row, col, upright } = placeOf(slot);
  const along = upright ? row : col;
  const step = (upright ? JOINTS : 1) * 2;
  if (along > 0 && taken.has(slot - step)) return false;
  return !(along < JOINTS - 1 && taken.has(slot + step));
}

/** Whether every animal on the yard can still reach its pen. */
export const allHaveWay = (
  walls: Walls,
  runners: readonly Pick<Runner, 'cell' | 'edge' | 'left'>[],
) => runners.every((r) => r.left || distances(walls, r.edge)[r.cell] !== LOST);

export type FenceFault = 'none-left' | 'no-room' | 'shuts-in';

type Yard = { runners: readonly Runner[]; fences: readonly Fence[] };

/** Why the runner `by` cannot build on `slot`, or null when they can. */
export function fenceFault({ runners, fences }: Yard, by: number, slot: number): FenceFault | null {
  if (!runners[by]?.fences) return 'none-left';
  if (!hasRoom(new Set(fences.map((f) => f.slot)), slot)) return 'no-room';
  const walls = wallsOf(fences);
  toggle(walls, slot);
  return allHaveWay(walls, runners) ? null : 'shuts-in';
}

/** Every plot the runner `by` can go to now. */
export function legalSteps({ runners, fences }: Yard, by: number): number[] {
  const runner = runners[by];
  if (!runner || runner.left) return [];
  const others = runners.filter((r, i) => i !== by && !r.left).map((r) => r.cell);
  return stepsFrom(wallsOf(fences), runner.cell, others);
}

/** Whether the runner `by` can do anything: animals and fences around it may leave nothing. */
export function canAct(yard: Yard, by: number) {
  if (legalSteps(yard, by).length) return true;
  for (let slot = 0; slot < SLOTS; slot++) if (!fenceFault(yard, by, slot)) return true;
  return false;
}

/** Each runner's steps to their pen, going round fences and through other animals. */
export function stepsLeft({ runners, fences }: Yard): number[] {
  const walls = wallsOf(fences);
  return runners.map((r) => distances(walls, r.edge)[r.cell] as number);
}
