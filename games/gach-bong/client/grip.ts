/** Where a piece is held, so that the point under the finger stays there while it grows and turns. */
import { boxOf, cellsOf, type Shape } from '../server/game/shapes.js';

export interface Point {
  x: number;
  y: number;
}

/** How far inside a cell a hold that missed the tiles is moved, in cells. */
const INSET = 0.2;

/** `turn` quarter turns clockwise about the origin, whole or not. */
export function turned({ x, y }: Point, turn: number): Point {
  const a = (turn * Math.PI) / 2;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return { x: x * c - y * s, y: x * s + y * c };
}

/**
 * The point of the unturned piece, in cells from its middle, that is held by a touch `at` cells from
 * the middle of the piece as it lies at `turn`. A touch beside the tiles holds the nearest one.
 */
export function gripOf(shape: Shape, at: Point, turn: number): Point {
  const p = turned(at, -turn);
  const [w, h] = boxOf(shape, 0);
  let best = p;
  let least = Number.POSITIVE_INFINITY;
  for (const [u, v] of cellsOf(shape, 0)) {
    const dx = p.x - (u + 0.5 - w / 2);
    const dy = p.y - (v + 0.5 - h / 2);
    if (Math.max(Math.abs(dx), Math.abs(dy)) <= 0.5) return p;
    const into = (d: number) => Math.max(INSET - 0.5, Math.min(0.5 - INSET, d));
    const to = { x: p.x - dx + into(dx), y: p.y - dy + into(dy) };
    const off = Math.hypot(to.x - p.x, to.y - p.y);
    if (off < least) {
      least = off;
      best = to;
    }
  }
  return best;
}

/** Where the middle of a piece is while `grip` of it is under `finger`. */
export function middleOf(finger: Point, grip: Point, cell: number, turn: number): Point {
  const g = turned(grip, turn);
  return { x: finger.x - g.x * cell, y: finger.y - g.y * cell };
}
