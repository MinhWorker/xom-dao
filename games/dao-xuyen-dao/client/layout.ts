/** Where things go in a window. Pure, so it is tested for every shape of window. */
import { MIDDLE, WIDTH } from '../server/game/tuning.js';

/** The depth column's width at the camp. */
const COLUMN = 42;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layout {
  /** The camp's pages lie on the right of a wide window and at the bottom of a tall one. */
  tall: boolean;
  /** CSS px a cell. */
  cell: number;
  panel: Box;
  /** What the panel leaves of the scene. */
  free: Box;
}

export function layoutOf(w: number, h: number): Layout {
  const tall = w < h * 1.05;
  const cell = Math.max(24, Math.min(w / (tall ? 8.6 : 11), h / (tall ? 13 : 8.4), 92));
  const panel = tall
    ? { x: 0, w, y: Math.round(h * 0.4), h: h - Math.round(h * 0.4) }
    : { w: Math.round(Math.min(620, w * 0.53)), h, y: 0, x: 0 };
  if (!tall) panel.x = w - panel.w;
  const free = tall ? { x: 0, y: 0, w, h: panel.y } : { x: 0, y: 0, w: panel.x, h };
  return { tall, cell, panel, free };
}

/** A look at the ground: the point (in cells) that lies at a point of the window (in px). */
export interface Look {
  cx: number;
  cy: number;
  ax: number;
  ay: number;
}

/** At the camp: the hole in the middle of what is free, with the ground's edge below the middle. */
export function campLook({ free }: Layout): Look {
  return { cx: MIDDLE + 0.5, cy: 0, ax: free.x + (free.w + COLUMN) / 2, ay: free.y + free.h * 0.7 };
}

/** During a dive: the digger a little above the middle, never showing more of the sides than need be. */
export function diveLook({ cell }: Layout, w: number, h: number, x: number, y: number): Look {
  const half = w / cell / 2;
  const margin = 0.8;
  const cx =
    half * 2 >= WIDTH + margin * 2
      ? WIDTH / 2
      : Math.max(half - margin, Math.min(WIDTH - half + margin, x + 0.5));
  return { cx, cy: y + 0.5, ax: w / 2, ay: h * 0.4 };
}
