/** Where things go in the window: how big the board can be, and the places in the trays. Pure. */

/** The board's box in squares: its frame, the crowns above the far row and the front face. `up` is
 * how much of the height is above the board's middle. */
export const BOX = { w: 8.66, h: 7.52, up: 3.84 };

export type Arrangement = 'split' | 'column' | 'stack';

/** The room the panels take: `side` wide each beside the board, or `stacked` high in all when they
 * stand above and below it, `columned` high in one column. */
export interface Panels {
  side: number;
  stacked: number;
  columned: number;
  gap: number;
}

const fit = (w: number, h: number) => (w > 0 && h > 0 ? Math.min(w / BOX.w, h / BOX.h) : 0);

/** The size of a square in an arrangement: `split` puts a panel on each side of the board, `column`
 * both on its right, `stack` one above and one below. */
export function squareIn(arrangement: Arrangement, width: number, height: number, p: Panels) {
  if (arrangement === 'stack') return fit(width, height - p.stacked - 2 * p.gap);
  if (arrangement === 'column')
    return height < p.columned + p.gap ? 0 : fit(width - p.side - p.gap, height);
  return fit(width - 2 * (p.side + p.gap), height);
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Whether the taken pieces stand in two rows. */
const tall = (tray: Box) => tray.w < tray.h * 4;

/** The size of a square for the taken pieces in `tray`. */
export const trayStep = (tray: Box) => (tall(tray) ? tray.h / 2.08 : tray.h / 1.18);

/** The foot of each of `pieces` (best first) in `tray`, left to right, a second row for the pawns when
 * the tray is tall. They close ranks when they would not fit. */
export function traySpots(pieces: readonly string[], tray: Box): { x: number; y: number }[] {
  const step = trayStep(tray);
  const two = tall(tray);
  const rows = two
    ? [pieces.filter((p) => p.toLowerCase() !== 'p'), pieces.filter((p) => p.toLowerCase() === 'p')]
    : [pieces];
  const out: { x: number; y: number }[] = [];
  rows.forEach((row, r) => {
    const inner = tray.w - step * 0.9;
    const pitch = Math.min(step * 0.74, row.length > 1 ? inner / (row.length - 1) : inner);
    row.forEach((_, i) => {
      out.push({
        x: tray.x + step * 0.45 + i * pitch,
        y: tray.y + tray.h - step * (0.3 + (two && r === 0 ? 0.86 : 0)),
      });
    });
  });
  return out;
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
