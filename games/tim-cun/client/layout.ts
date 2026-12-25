/** Where the field lies: a wide one is turned over its diagonal on a tall window. */
import type { Dir, Field } from '../server/game/yard.js';

export interface Spot {
  x: number;
  z: number;
}

export interface Plot {
  /** Turned over: columns of the level run across the screen. */
  over: boolean;
  /** Columns and rows on screen. */
  columns: number;
  rows: number;
  /** The middle of every cell of the level, the field's middle being 0. */
  spots: Spot[];
}

export function plotOf({ width, height }: Pick<Field, 'width' | 'height'>, tall: boolean): Plot {
  const over = tall ? width > height : height > width;
  const [columns, rows] = over ? [height, width] : [width, height];
  const spots = Array.from({ length: width * height }, (_, i) => {
    const [x, y] = [i % width, Math.floor(i / width)];
    const [column, row] = over ? [y, x] : [x, y];
    return { x: column - (columns - 1) / 2, z: row - (rows - 1) / 2 };
  });
  return { over, columns, rows, spots };
}

const OVER: Record<Dir, Dir> = { U: 'L', L: 'U', R: 'D', D: 'R' };

/** A direction on screen as one of the level, and the other way about. */
export const across = (dir: Dir, over: boolean): Dir => (over ? OVER[dir] : dir);

export const AIM: Record<Dir, Spot> = {
  U: { x: 0, z: -1 },
  R: { x: 1, z: 0 },
  D: { x: 0, z: 1 },
  L: { x: -1, z: 0 },
};

/** The way a finger has gone, once it is clear; `null` before. */
export function swipeOf(dx: number, dy: number, least = 26): Dir | null {
  const [w, h] = [Math.abs(dx), Math.abs(dy)];
  if (Math.max(w, h) < least || Math.min(w, h) > Math.max(w, h) * 0.8) return null;
  return w > h ? (dx > 0 ? 'R' : 'L') : dy > 0 ? 'D' : 'U';
}

export interface Room {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** What of the window is free for the field (px): the notes and buttons are around it. */
export function roomOf(width: number, height: number): Room {
  if (height > width) return { left: 8, right: width - 8, top: 96, bottom: height - 112 };
  const rail = Math.min(240, Math.max(132, width * 0.17));
  return { left: rail, right: width - rail * 0.82, top: 8 + height * 0.03, bottom: height - 10 };
}
