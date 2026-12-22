/** Where things go in the window: how big the board can be, the bowls beside it and the stones in a lid.
 * Pure. */

/** The board's box in steps, its front face included. `up` is how much of the height is above the
 * board's middle. */
export const BOX = { w: 20.05, h: 18.15, up: 8.82 };

export type Arrangement = 'split' | 'column' | 'stack';

/** The room the panels take without their bowls: at least `side` wide each beside the board, or `high`
 * in all when they stand above and below it or in one column. */
export interface Panels {
  side: number;
  high: number;
  gap: number;
}

const fit = (w: number, h: number) => (w > 0 && h > 0 ? Math.min(w / BOX.w, h / BOX.h) : 0);

/** The size of a step in an arrangement: `split` puts a panel on each side of the board, `column`
 * both on its right, `stack` one above and one below. */
export function stepIn(arrangement: Arrangement, width: number, height: number, p: Panels) {
  if (arrangement === 'stack') return fit(width, height - p.high - 2 * p.gap);
  if (arrangement === 'column')
    return height < p.high + p.gap ? 0 : fit(width - p.side - p.gap, height);
  return fit(width - 2 * (p.side + p.gap), height);
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A bowl with its lid beside it (or below), in units of the stones in them. */
const BOWL = { w: 6.6, up: 4.35, down: 2.8 };
const LID = { w: 5.9, up: 2.75, down: 2.6 };

export interface TrayPlan {
  /** A stone's step here. */
  unit: number;
  /** The feet of the bowl and of the lid. */
  bowl: { x: number; y: number };
  lid: { x: number; y: number };
}

/** How a bowl and its lid stand in `tray`, as large as they fit; `null` where there is no room. */
export function trayPlan(tray: Box): TrayPlan | null {
  const across = Math.min(tray.w / (BOWL.w + LID.w), tray.h / (BOWL.up + BOWL.down));
  const down = Math.min(tray.w / BOWL.w, tray.h / (BOWL.up + BOWL.down + LID.up + LID.down));
  const unit = Math.max(across, down);
  if (unit < 4) return null;
  const [cx, cy] = [tray.x + tray.w / 2, tray.y + tray.h / 2];
  if (across >= down) {
    const foot = cy + ((BOWL.up - BOWL.down) / 2) * unit;
    const left = cx - ((BOWL.w + LID.w) / 2) * unit;
    return {
      unit,
      bowl: { x: left + (BOWL.w / 2) * unit, y: foot },
      lid: { x: left + (BOWL.w + LID.w / 2) * unit, y: foot },
    };
  }
  const top = cy - ((BOWL.up + BOWL.down + LID.up + LID.down) / 2) * unit;
  return {
    unit,
    bowl: { x: cx, y: top + BOWL.up * unit },
    lid: { x: cx, y: top + (BOWL.up + BOWL.down + LID.up) * unit },
  };
}

/** How many stones lie in each layer of a full lid. */
const LAYERS = [13, 9, 6, 3];
export const LID_HOLDS = LAYERS.reduce((a, b) => a + b);

/** Where the `index`th stone lies in a lid: across, up and toward the player, in stones. */
export function lidSpot(index: number): { x: number; y: number; z: number } {
  let i = index % LID_HOLDS;
  let layer = 0;
  while (i >= (LAYERS[layer] as number)) i -= LAYERS[layer++] as number;
  const n = LAYERS[layer] as number;
  const r = (1.92 - layer * 0.4) * Math.sqrt((i + 0.4) / n);
  const a = i * 2.39996 + layer * 1.1;
  return { x: Math.cos(a) * r, y: 0.36 + layer * 0.3, z: Math.sin(a) * r };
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
