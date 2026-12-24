/** Where things go in a window: one egg is `unit` pixels, and the box stands on the
 * bottom edge, or in the middle of a tall window. */
import { type BridgeCorner, hubCorner } from '@xomdao/bridge';
import { GUN, LINE_Y, WIDTH } from '../server/game/model.js';

/** From the top of the box to under the gun, in eggs. */
export const HEIGHT = GUN.y + 0.95;
/** The cardboard lip over the top of the box, in eggs. */
export const LIP = 0.42;
/** Room for the notes beside the box, or over it in a tall window (px). */
const SIDE = 132;
/** The left side when the Hub's buttons push the box over. */
const LEAST_SIDE = 116;
const TOP = 104;

export interface Layout {
  width: number;
  height: number;
  unit: number;
  /** The box's top left corner (px). */
  left: number;
  top: number;
  /** The notes are beside the box (`wide`) or over it. */
  wide: boolean;
}

export function layoutOf(width: number, height: number, hub: BridgeCorner = hubCorner()): Layout {
  const sides = Math.max(2 * SIDE, LEAST_SIDE + hub.width);
  const beside = Math.min(height / HEIGHT, (width - sides) / (WIDTH + 0.6));
  const under = Math.min((height - TOP) / HEIGHT, width / (WIDTH + 0.6));
  const wide = beside >= under;
  const unit = Math.max(8, wide ? beside : under);
  const middle = (width - WIDTH * unit) / 2;
  const spare = height - HEIGHT * unit;
  const top = wide ? spare : TOP + (spare - TOP) * 0.4;
  const meets = wide && top - LIP * unit < hub.height;
  const left = meets ? Math.min(middle, width - hub.width - (WIDTH + 0.3) * unit) : middle;
  return { width, height, unit, left, top, wide };
}

/** A point of the window in eggs from the box's top left corner. */
export const toBox = ({ left, top, unit }: Layout, x: number, y: number) => ({
  x: (x - left) / unit,
  y: (y - top) / unit,
});

export const toScreen = ({ left, top, unit }: Layout, x: number, y: number) => ({
  x: left + x * unit,
  y: top + y * unit,
});

/** Below this a touch is on the gun, not in the box. */
export const GUN_ZONE = LINE_Y + 0.9;
/** The cup the next egg waits in. */
export const CUP = { x: GUN.x - 2.9, y: GUN.y + 0.2 };
