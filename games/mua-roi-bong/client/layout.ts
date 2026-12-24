/**
 * Where all lies in the window: the screen the shadows fall on, and the room before it with the lamp and the
 * things. Side by side on a wide window, one above the other on a tall one.
 */
import { WALL } from '../server/game/shadow.js';

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Layout {
  tall: boolean;
  /** The screen. */
  wall: Rect;
  /** Pixels to a unit of the screen. */
  unit: number;
  /** The room for the things. */
  room: Rect;
  /** Where a thing held straight before the lamp is, and the pixels to one unit of the room there. */
  centre: { x: number; y: number };
  zoom: number;
}

/** The bamboo around the screen (px). */
export const FRAME = 13;
/** The row of buttons at the top, the riddle below it on a tall window, and the dials at the bottom (px). */
const BAR = 58;
const RIDDLE = 48;
const DIALS = 78;
/** As high as the Hub's corner is, at the least (px). */
const HUB = 52;

export function layoutOf(width: number, height: number, barHeight = BAR): Layout {
  const bar = Math.max(BAR, barHeight + 6);
  const tall = height > width * 1.05;
  if (tall) {
    const top = bar + RIDDLE;
    const free = height - top - DIALS;
    const unit = Math.min((width - 2 * FRAME) / WALL.width, (free * 0.6) / WALL.height);
    const wall = {
      left: (width - WALL.width * unit) / 2,
      top: top + FRAME,
      width: WALL.width * unit,
      height: WALL.height * unit,
    };
    const from = wall.top + wall.height + FRAME;
    const room = { left: 0, top: from, width, height: height - DIALS - from };
    return {
      tall,
      wall,
      unit,
      room,
      centre: { x: width / 2, y: room.top + room.height * 0.46 },
      zoom: Math.min(unit * 2.3, room.height / 5, width / 5.6),
    };
  }
  // The Hub's own buttons are over the top right corner.
  const over = Math.max(HUB, barHeight) - 2;
  const unit = Math.min((height - over - 2 * FRAME - 3) / WALL.height, width / 19.4);
  const wall = {
    left: width - WALL.width * unit - FRAME - Math.max(0, width * 0.012),
    top: Math.max(over + FRAME, (height - WALL.height * unit) / 2),
    width: WALL.width * unit,
    height: WALL.height * unit,
  };
  const room = {
    left: 0,
    top: bar + 20,
    width: wall.left - FRAME,
    height: height - DIALS - bar - 20,
  };
  return {
    tall,
    wall,
    unit,
    room,
    centre: { x: room.width * 0.56, y: room.top + room.height * 0.48 },
    zoom: Math.min(unit * 1.7, room.width / 5.8, room.height / 4),
  };
}

export const toWall = ({ wall, unit }: Layout, x: number, y: number) => ({
  x: (x - wall.left) / unit - WALL.width / 2,
  y: WALL.height / 2 - (y - wall.top) / unit,
});
export const fromWall = ({ wall, unit }: Layout, x: number, y: number) => ({
  x: wall.left + (x + WALL.width / 2) * unit,
  y: wall.top + (WALL.height / 2 - y) * unit,
});

/** How far the room is seen from the side (or from above, on a tall window), in radians. */
export const SLANT = 0.62;
/** The middle of the room, from the wall. */
export const HALFWAY = 6;
/** How far the eye is from there: the smaller, the more the near things grow. */
const EYE = 13;

/**
 * The room's view as a 4×4 matrix (by columns, for WebGL) from its units to the window's clip space. The
 * lamp's side of the room is to the left, or at the bottom on a tall window.
 */
export function viewOf(layout: Layout, width: number, height: number): number[] {
  const { tall, centre, zoom } = layout;
  const [c, s] = [Math.cos(SLANT), Math.sin(SLANT)];
  const lean = 0.2;
  const [cl, sl] = [Math.cos(lean), Math.sin(lean)];
  // Rows of the turn: right, up, towards the eye.
  const right = tall ? [1, 0, 0] : [c, 0, -s];
  const near = tall ? [0, s, c] : [s * cl, sl, c * cl];
  const up = tall ? [0, c, -s] : [-s * sl, cl, -c * sl];
  const far = (row: number[]) => -(row[2] as number) * HALFWAY;
  const row = (axis: number[], size: number, at: number) => {
    // Perspective: divide by (EYE - depth).
    const k = (2 * zoom * EYE) / size;
    return [0, 1, 2]
      .map((i) => k * (axis[i] as number) - at * (near[i] as number))
      .concat(k * far(axis) + at * (EYE - far(near)));
  };
  const x = row(right, width, (2 * centre.x) / width - 1);
  const y = row(up, height, 1 - (2 * centre.y) / height);
  // Depth: nearer things have the smaller z.
  const z = near.map((n) => -n * 1.02).concat(-far(near) * 1.02 + 0.5);
  const w = near.map((n) => -n).concat(EYE - far(near));
  return [0, 1, 2, 3].flatMap((i) => [x[i], y[i], z[i], w[i]] as number[]);
}

/** Where a point of the room is in the window (px). */
export function project(
  view: readonly number[],
  width: number,
  height: number,
  p: readonly number[],
) {
  const at = (r: number) =>
    (view[r] as number) * (p[0] as number) +
    (view[4 + r] as number) * (p[1] as number) +
    (view[8 + r] as number) * (p[2] as number) +
    (view[12 + r] as number);
  const w = at(3);
  return { x: ((at(0) / w + 1) / 2) * width, y: ((1 - at(1) / w) / 2) * height };
}
