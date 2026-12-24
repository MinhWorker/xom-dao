/** Where all goes on the screen, in CSS px. */
import { type Point } from '../server/game/model.js';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layout {
  /** The screen is taller than wide: the board is turned over its diagonal, rows for columns. */
  tall: boolean;
  /** The side of a cell. */
  cell: number;
  /** The board's cells, without the water that ropes take around it. */
  board: Box;
  /** The HUD. */
  hud: Box[];
}

/** The Hub's buttons take this much of the top right corner. */
export const CORNER = { w: 112, h: 58 };
/** How far outside of the board a rope runs, from the middle of the outer cells, and the room it takes. */
const OUTSIDE = 0.74;
export const RING = 0.36;
const MOST_CELL = 94;

const between = (n: number, least: number, most: number) => Math.max(least, Math.min(most, n));

export function layoutOf(w: number, h: number, across: number, down: number): Layout {
  const tall = h > w;
  const [columns, rows] = tall ? [down, across] : [across, down];
  const sizeIn = (area: Box) =>
    Math.min(area.w / (columns + RING * 2), area.h / (rows + RING * 2), MOST_CELL);
  const place = (area: Box, hud: Box[]): Layout => {
    const cell = sizeIn(area);
    const board = { x: 0, y: 0, w: columns * cell, h: rows * cell };
    board.x = area.x + (area.w - board.w) / 2;
    board.y = area.y + (area.h - board.h) / 2;
    return { tall, cell, board, hud };
  };
  if (tall) {
    const top = 104;
    const foot = 74;
    return place({ x: 4, y: top, w: w - 8, h: h - top - foot }, [
      { x: 0, y: 0, w, h: top },
      { x: 0, y: h - foot, w, h: foot },
    ]);
  }
  const side = between(w * 0.18, 138, 262);
  const hud = [{ x: 0, y: 0, w: side, h }];
  // Beside the Hub's corner or below it, whichever leaves the bigger board.
  const beside = { x: side, y: 4, w: w - side - 6, h: h - 8 };
  const under = { ...beside, y: CORNER.h, h: h - CORNER.h - 4 };
  const left = place(beside, hud);
  const ring = left.cell * RING;
  const right = left.board.x + left.board.w + ring;
  if (right <= w - CORNER.w || left.board.y - ring >= CORNER.h) return left;
  const narrow = place({ ...beside, w: w - side - CORNER.w }, hud);
  const low = place(under, hud);
  return narrow.cell > low.cell ? narrow : low;
}

/** Where a point of the board (cells counted from the middle of the first) is on the screen. */
export function spotOf({ tall, cell, board }: Layout, [x, y]: Readonly<Point>) {
  const [u, v] = tall ? [y, x] : [x, y];
  return { x: board.x + (u + 0.5) * cell, y: board.y + (v + 0.5) * cell };
}

/** A rope's point, drawn in where it runs around the outside. */
export function ropeOf([x, y]: Readonly<Point>, across: number, down: number): Point {
  const pull = (at: number, n: number) => (at < 0 ? -OUTSIDE : at >= n ? n - 1 + OUTSIDE : at);
  return [pull(x, across), pull(y, down)];
}
