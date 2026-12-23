/** Where all goes on the screen, in CSS px. */
import type { Level } from '../server/game/level.js';
import { boxOf } from '../server/game/shapes.js';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layout {
  tall: boolean;
  /** The side of one cell of the floor. */
  cell: number;
  /** The floor's cells, without the numbers. */
  floor: Box;
  /** How deep the row of numbers of one colour is. */
  strip: number;
  /** The crate, and the place of each piece in it. */
  crate: Box;
  slots: Slot[];
  /** The buttons' and the title's side. */
  side: Box;
}

export interface Slot extends Box {
  /** The side of a cell of the piece that lies here. */
  cell: number;
}

/** The Hub's buttons take this much of the top right corner. */
export const CORNER = { w: 112, h: 58 };

const EDGE = 10;
const MOST_CELL = 104;
/** The numbers of one colour, in cells, and the room between them and the floor. */
const STRIP = 0.5;
const APART = 0.12;

const between = (n: number, least: number, most: number) => Math.max(least, Math.min(most, n));

export function layoutOf(w: number, h: number, level: Level): Layout {
  const tall = h > w;
  const extra = level.colours * STRIP + APART;
  if (tall) {
    const side = { x: EDGE, y: EDGE, w: w - EDGE * 2, h: 52 };
    const foot = 68;
    const top = side.y + side.h + 8;
    const room = h - top - foot;
    const cell = Math.min(
      (w - EDGE * 2) / (level.width + extra),
      (room * 0.64) / (level.height + extra),
      MOST_CELL,
    );
    const high = (level.height + extra) * cell;
    const crateTop = top + high + 14;
    const crate = { x: EDGE, y: crateTop, w: w - EDGE * 2, h: Math.min(h - foot - crateTop, 420) };
    const floor = {
      x: (w - (level.width + extra) * cell) / 2 + extra * cell,
      y: top + extra * cell,
      w: level.width * cell,
      h: level.height * cell,
    };
    return {
      tall,
      cell,
      floor,
      strip: cell * STRIP,
      crate,
      slots: slotsOf(crate, level, cell),
      side,
    };
  }
  const left = between(w * 0.19, 136, 250);
  const right = between(w * 0.28, 190, 420);
  const wide = w - left - right - EDGE * 2;
  const cell = Math.min(
    wide / (level.width + extra),
    (h - EDGE * 2) / (level.height + extra),
    MOST_CELL,
  );
  const across = (level.width + extra) * cell;
  const floor = {
    x: left + EDGE + (wide - across) / 2 + extra * cell,
    y: (h - (level.height + extra) * cell) / 2 + extra * cell,
    w: level.width * cell,
    h: level.height * cell,
  };
  const y = CORNER.h + 4;
  const high = Math.min(h - y - EDGE, 640);
  const crate = {
    x: w - right,
    y: Math.max(y, (h - high) / 2),
    w: right - EDGE,
    h: high,
  };
  return {
    tall,
    cell,
    floor,
    strip: cell * STRIP,
    crate,
    slots: slotsOf(crate, level, cell),
    side: { x: EDGE, y: EDGE, w: left - EDGE, h: h - EDGE * 2 },
  };
}

/** The crate's places: as many across as leaves each piece the most room. */
function slotsOf(crate: Box, level: Level, most: number): Slot[] {
  const pad = 12;
  const n = level.pieces.length;
  let across = 1;
  let best = 0;
  for (let c = 1; c <= n; c++) {
    const side = Math.min((crate.w - pad * 2) / c, (crate.h - pad * 2) / Math.ceil(n / c));
    if (side > best + 0.5) {
      best = side;
      across = c;
    }
  }
  const down = Math.ceil(n / across);
  const w = (crate.w - pad * 2) / across;
  const h = (crate.h - pad * 2) / down;
  const inner = Math.min(w, h) * 0.86;
  return level.pieces.map(({ shape }, i) => {
    const row = Math.floor(i / across);
    const short = row === down - 1 ? (across * down - n) * w : 0;
    const x = crate.x + pad + short / 2 + (i % across) * w;
    return {
      x,
      y: crate.y + pad + row * h,
      w,
      h,
      cell: Math.min(most, inner / 4, inner / Math.max(...boxOf(shape, 0)), 64),
    };
  });
}
