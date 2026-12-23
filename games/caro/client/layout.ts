/** Where things lie: the sheet and the pens for the window's shape, and the rectangles to repaint. */
import type { Board } from '../server/game/model.js';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Extent = Pick<Board, 'left' | 'top' | 'cols' | 'rows'>;

/** The paper around the squares, in cells. */
export const MARGIN = 0.22;

/** How the sheet is seen: a cell's size, and where the board's point (0, 0) is. */
export interface Look {
  cell: number;
  ox: number;
  oy: number;
}

/** The largest whole cell with which the sheet fits into `room`, centred there on whole pixels. */
export function lookAt({ left, top, cols, rows }: Extent, room: Box): Look {
  const cell = Math.max(
    4,
    Math.floor(Math.min(room.w / (cols + MARGIN * 2), room.h / (rows + MARGIN * 2))),
  );
  return {
    cell,
    ox: Math.round(room.x + room.w / 2 - (left + cols / 2) * cell),
    oy: Math.round(room.y + room.h / 2 - (top + rows / 2) * cell),
  };
}

export interface Rest {
  x: number;
  y: number;
  turn: number;
}

export interface Plan {
  /** Room for the sheet. */
  room: Box;
  /** How long the pens are. */
  long: number;
  /** Where the tip of each side's pen lies, and which way its body points. */
  mine: Rest;
  theirs: Rest;
}

/**
 * Shares the `space` between the players' cards: a strip for each pen beside the sheet (over and
 * under it in portrait) and the rest for the sheet.
 */
export function planOf(space: Box, portrait: boolean, small: number): Plan {
  const { x, y, w, h } = space;
  const long = Math.round(Math.min(Math.max(small * 0.36, 118), 250, (portrait ? w : h) * 0.8));
  const strip = Math.round(long * 0.17 + 8);
  if (portrait) {
    // Clear of the cards' "Đến lượt", which hang over their edge.
    const [far, tall] = [strip / 2 + 14, strip + 16];
    return {
      room: { x, y: y + tall, w, h: h - tall * 2 },
      long,
      mine: { x: x + w / 2 - long * 0.46, y: y + h - far, turn: 0.035 },
      theirs: { x: x + w / 2 + long * 0.46, y: y + far, turn: Math.PI + 0.03 },
    };
  }
  return {
    room: { x: x + strip, y, w: w - strip * 2, h },
    long,
    mine: { x: x + strip / 2, y: y + h / 2 - long * 0.5, turn: Math.PI / 2 - 0.035 },
    theirs: { x: x + w - strip / 2, y: y + h / 2 - long * 0.5, turn: Math.PI / 2 + 0.04 },
  };
}

/** The rectangle around both points, `by` wider on every side. */
export function around(x0: number, y0: number, x1: number, y1: number, by: number): Box {
  const [x, y] = [Math.min(x0, x1) - by, Math.min(y0, y1) - by];
  return { x, y, w: Math.max(x0, x1) + by - x, h: Math.max(y0, y1) + by - y };
}

/** Whether the two boxes overlap. */
export const meets = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Boxes that cover all of `boxes` in whole pixels and do not overlap each other. */
export function merge(boxes: readonly Box[], within: { width: number; height: number }): Box[] {
  const out: Box[] = [];
  for (const b of boxes) {
    const x = Math.max(0, Math.floor(b.x) - 1);
    const y = Math.max(0, Math.floor(b.y) - 1);
    let next: Box = {
      x,
      y,
      w: Math.min(within.width, Math.ceil(b.x + b.w) + 1) - x,
      h: Math.min(within.height, Math.ceil(b.y + b.h) + 1) - y,
    };
    if (next.w <= 0 || next.h <= 0) continue;
    for (let i = 0; i < out.length; i++) {
      const o = out[i] as Box;
      if (!meets(o, next)) continue;
      const left = Math.min(o.x, next.x);
      const top = Math.min(o.y, next.y);
      next = {
        x: left,
        y: top,
        w: Math.max(o.x + o.w, next.x + next.w) - left,
        h: Math.max(o.y + o.h, next.y + next.h) - top,
      };
      out.splice(i, 1);
      i = -1;
    }
    out.push(next);
  }
  return out;
}
