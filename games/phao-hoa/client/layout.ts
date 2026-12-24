/** Fits the sky of the rules into the window. */
export interface Layout {
  w: number;
  h: number;
  /** Pixels a unit, and where the sky's corner is. */
  scale: number;
  x: number;
  y: number;
  /** Where the land and the water meet. */
  shore: number;
  sky: { w: number; h: number };
}

export const isTall = (w: number, h: number) => h > w;

export function fitSky(w: number, h: number, sky: { w: number; h: number }): Layout {
  const tall = isTall(w, h);
  const top = tall ? Math.min(110, h * 0.13) : 6;
  const shore = Math.round(h - Math.min(170, Math.max(54, h * (tall ? 0.14 : 0.17))));
  const side = tall ? 2 : 10;
  const scale = Math.min((w - side * 2) / sky.w, (shore - top) / sky.h);
  return {
    w,
    h,
    scale,
    x: (w - sky.w * scale) / 2,
    y: top + (shore - top - sky.h * scale) / 2,
    shore,
    sky,
  };
}

export const toScreen = (l: Layout, x: number, y: number) => ({
  x: l.x + x * l.scale,
  y: l.y + y * l.scale,
});
export const toSky = (l: Layout, x: number, y: number) => ({
  x: Math.round((x - l.x) / l.scale),
  y: Math.round((y - l.y) / l.scale),
});

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Spot {
  x: number;
  y: number;
  /** The side of the label the card is on. */
  side: 'right' | 'left' | 'below' | 'above';
  /** Where along the card's edge its tail is, level with the label. */
  tail: number;
}

/** Between a label and its card: the tail and the ring around the label. */
export const CARD_GAP = 14;
/** The tail keeps this far from the card's corners. */
const TAIL_IN = 16;

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
export const shared = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/**
 * Where the card of `label` goes: the side of it, and how far along, with room for the whole card
 * where it hides the least of `others`, and `clear` only if it must.
 */
export function beside(
  label: Box,
  card: { w: number; h: number },
  room: Box,
  others: readonly Box[],
  clear: readonly Box[] = [],
): Spot {
  const mid = { x: label.x + label.w / 2, y: label.y + label.h / 2 };
  let best: Spot | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (const side of ['right', 'left', 'below', 'above'] as const) {
    const upright = side === 'right' || side === 'left';
    const edge = upright ? card.h : card.w;
    for (const tailAt of [edge / 2, TAIL_IN, edge - TAIL_IN]) {
      const at = {
        right: { x: label.x + label.w + CARD_GAP, y: mid.y - tailAt },
        left: { x: label.x - CARD_GAP - card.w, y: mid.y - tailAt },
        below: { x: mid.x - tailAt, y: label.y + label.h + CARD_GAP },
        above: { x: mid.x - tailAt, y: label.y - CARD_GAP - card.h },
      }[side];
      const x = clamp(at.x, room.x, Math.max(room.x, room.x + room.w - card.w));
      const y = clamp(at.y, room.y, Math.max(room.y, room.y + room.h - card.h));
      const box = { x, y, ...card };
      const over = (boxes: readonly Box[]) =>
        boxes.reduce((sum, other) => sum + shared(box, other), 0);
      const hides = over([label]) * 1e6 + over(clear) * 1e3 + over(others);
      if (hides >= least) continue;
      least = hides;
      best = {
        ...{ x, y, side },
        tail: clamp(upright ? mid.y - y : mid.x - x, TAIL_IN, edge - TAIL_IN),
      };
    }
  }
  return best as Spot;
}
