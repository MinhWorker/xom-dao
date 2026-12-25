import { type Dir, SIDE } from '../server/game/model.js';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layout {
  tall: boolean;
  /** The tray, frame included. */
  tray: Rect;
  /** The frame's width. */
  frame: number;
  /** A cell's side and the space between two. */
  cell: number;
  gap: number;
  /** Where the sums and the undo button stand. */
  sums: Rect;
  tools: Rect;
}

const PAD = 12;
/** The narrowest column that holds the score. */
export const COLUMN = 120;
const SUMS_H = 68;
const TOOLS_H = 56;

/** Lays any window out, clear of the Hub's corner (`hub`). */
export function layoutOf(w: number, h: number, hub: { width: number; height: number }): Layout {
  const tall = h > w * 1.05;
  const top = hub.height + PAD;
  let side: number;
  let x: number;
  let y: number;
  if (tall) {
    side = Math.min(w - 2 * PAD, h - top - SUMS_H - TOOLS_H - 4 * PAD, 720);
    x = (w - side) / 2;
    const first = top + SUMS_H + PAD;
    y = first + Math.max(0, (h - first - side - TOOLS_H - 2 * PAD) * 0.4);
  } else {
    side = Math.min(h - 2 * PAD, w - hub.width - COLUMN - 4 * PAD, 860);
    x = Math.min((w - side) / 2, w - hub.width - PAD - side);
    y = (h - side) / 2;
  }
  const frame = side * 0.03;
  const gap = side * 0.018;
  const cell = (side - 2 * frame - (SIDE + 1) * gap) / SIDE;
  const tray = { x, y, w: side, h: side };
  if (tall)
    return {
      tall,
      tray,
      frame,
      gap,
      cell,
      sums: { x, y: y - SUMS_H - PAD, w: side, h: SUMS_H },
      tools: { x, y: y + side + PAD, w: side, h: TOOLS_H },
    };
  const column = Math.min(x - 2 * PAD, Math.max(260, side * 0.36));
  const tools = Math.max(TOOLS_H, side * 0.085);
  const left = Math.max(PAD, (x - column) / 2);
  return {
    tall,
    tray,
    frame,
    gap,
    cell,
    sums: { x: left, y, w: column, h: Math.min(170, side / 2) },
    tools: { x: left, y: y + side - tools, w: column, h: tools },
  };
}

/** The top left of a cell, measured from the tray's. */
export function cellSpot({ frame, gap, cell }: Layout, index: number) {
  return {
    x: frame + gap + (index % SIDE) * (cell + gap),
    y: frame + gap + Math.floor(index / SIDE) * (cell + gap),
  };
}

/** The way a finger went, once it is far enough to be sure. */
export function swipeOf(dx: number, dy: number, far = 24): Dir | null {
  const across = Math.abs(dx);
  const down = Math.abs(dy);
  if (Math.max(across, down) < far || Math.max(across, down) < 1.25 * Math.min(across, down))
    return null;
  if (across > down) return dx > 0 ? 'R' : 'L';
  return dy > 0 ? 'D' : 'U';
}
