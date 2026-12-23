/**
 * Where the board lies: on a wide window the columns stand upright, on a tall one the whole board is
 * turned a quarter, so that its long side always follows the window's.
 */
import type { Level } from '../server/game/model.js';

export const ROOT3 = Math.sqrt(3);
/** From a cell's centre to the middle of a side; the corners are 1 away. */
export const REACH = ROOT3 / 2;

export interface Spot {
  x: number;
  z: number;
}

/** A cell's centre on the ground, before the board is centred. */
export function spotOf(q: number, r: number, tall: boolean): Spot {
  const x = 1.5 * q;
  const z = ROOT3 * (r + q / 2);
  return tall ? { x: -z, z: x } : { x, z };
}

/** Which way a side looks, in radians clockwise on the screen from the right. */
export const angleOf = (side: number, tall: boolean) =>
  ((30 + 60 * side + (tall ? 90 : 0)) * Math.PI) / 180;

export interface Board {
  tall: boolean;
  spots: Spot[];
  /** Half the board's size, whole cells counted. */
  half: Spot;
}

export function boardOf(level: Level, tall: boolean): Board {
  const spots = level.cells.map(({ q, r }) => spotOf(q, r, tall));
  const [wx, wz] = tall ? [REACH, 1] : [1, REACH];
  const xs = spots.map((s) => s.x);
  const zs = spots.map((s) => s.z);
  const mid = {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    z: (Math.min(...zs) + Math.max(...zs)) / 2,
  };
  return {
    tall,
    spots: spots.map(({ x, z }) => ({ x: x - mid.x, z: z - mid.z })),
    half: { x: Math.max(...xs) - mid.x + wx, z: Math.max(...zs) - mid.z + wz },
  };
}

/** The cell a point on the ground is in, -1 for none. */
export function cellAt(board: Board, x: number, z: number): number {
  let best = -1;
  let least = 1;
  board.spots.forEach((s, i) => {
    const d = Math.hypot(s.x - x, s.z - z);
    if (d < least) {
      least = d;
      best = i;
    }
  });
  return best;
}

/** The nearest of `cells` from `from` towards `(dx, dz)`, -1 for none: the arrow keys. */
export function towards(board: Board, cells: number[], from: number, dx: number, dz: number) {
  const a = board.spots[from];
  if (!a) return cells[0] ?? -1;
  let best = -1;
  let least = Number.POSITIVE_INFINITY;
  for (const i of cells) {
    const b = board.spots[i] as Spot;
    const along = (b.x - a.x) * dx + (b.z - a.z) * dz;
    const off = Math.abs((b.x - a.x) * dz - (b.z - a.z) * dx);
    if (along < 0.3 || off > along * 1.8) continue;
    const far = along + off * 1.5;
    if (far < least) {
      least = far;
      best = i;
    }
  }
  return best;
}

/** What of the window is free for the board (px): the notes and buttons are around it. */
export function roomOf(width: number, height: number) {
  const tall = height > width;
  if (tall) {
    const side = Math.max(10, width * 0.03);
    return { tall, left: side, right: width - side, top: 118, bottom: height - 104 };
  }
  const rail = Math.min(230, Math.max(134, width * 0.17));
  return {
    tall,
    left: rail,
    right: width - Math.max(96, rail * 0.62),
    top: 14,
    bottom: height - 14,
  };
}
