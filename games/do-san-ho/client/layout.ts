/** Where the reef lies on the sea floor and on the window. */
import type { Hex } from '../server/game/hex.js';
import type { Level } from '../server/game/level.js';

/** From a cell's centre to the middle of a side; the corners are 1 away. */
export const REACH = Math.sqrt(3) / 2;

export interface Spot {
  x: number;
  z: number;
}

export interface Board {
  spots: Spot[];
  /** Half the board's size, whole cells counted. */
  half: Spot;
}

const placeOf = ({ x, y }: Hex): Spot => ({ x: x * REACH, z: y * 1.5 });

/** Every cell's centre, around the middle of the board. */
export function boardOf({ cells }: Pick<Level, 'cells'>): Board {
  const spots = cells.map(placeOf);
  const [xs, zs] = [spots.map((s) => s.x), spots.map((s) => s.z)];
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [back, front] = [Math.min(...zs), Math.max(...zs)];
  return {
    spots: spots.map(({ x, z }) => ({ x: x - (left + right) / 2, z: z - (back + front) / 2 })),
    half: { x: (right - left) / 2 + REACH, z: (front - back) / 2 + 1 },
  };
}

/** The cell a point of the floor is in, -1 for none. */
export function cellAt({ spots }: Board, x: number, z: number): number {
  let best = -1;
  let least = 0.98;
  spots.forEach((s, i) => {
    const d = Math.hypot(s.x - x, s.z - z);
    if (d < least) {
      least = d;
      best = i;
    }
  });
  return best;
}

/** The nearest cell from `from` towards `(dx, dz)`, else `from`: the arrow keys. */
export function towards({ spots }: Board, from: number, dx: number, dz: number): number {
  const a = spots[from];
  if (!a) return 0;
  let best = from;
  let least = Number.POSITIVE_INFINITY;
  spots.forEach((b, i) => {
    const along = (b.x - a.x) * dx + (b.z - a.z) * dz;
    const off = Math.abs((b.x - a.x) * dz - (b.z - a.z) * dx);
    if (along < 0.3 || off > along) return;
    const far = along + off * 1.5;
    if (far < least - 0.01) {
      least = far;
      best = i;
    }
  });
  return best;
}

export interface Room {
  tall: boolean;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** What of the window is free for the board (px): the notes and buttons are around it. */
export function roomOf(width: number, height: number): Room {
  if (height > width) {
    return { tall: true, left: 8, right: width - 8, top: 122, bottom: height - 148 };
  }
  const rail = Math.min(250, Math.max(168, width * 0.19));
  return {
    tall: false,
    left: rail,
    right: width - Math.max(56, Math.min(rail, width * 0.08)),
    top: 10,
    bottom: height - 12,
  };
}
