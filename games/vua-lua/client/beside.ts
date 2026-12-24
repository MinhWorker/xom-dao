/** Where a card pops up: next to what was tapped, with a tail that points at it. Pure. */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Perch {
  x: number;
  y: number;
  /** The side of the thing the card is on. */
  side: 'right' | 'left' | 'below' | 'above';
  /** Where along the card's edge its tail is, level with the thing. */
  tail: number;
}

/** Between a thing and its card, for the tail. */
export const GAP = 11;
/** The tail keeps this far from the card's corners. */
const TAIL_IN = 15;

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
export const shared = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
export const boxOf = (node: Element): Box => {
  const { x, y, width: w, height: h } = node.getBoundingClientRect();
  return { x, y, w, h };
};

/**
 * The side of `thing`, and how far along it, where a whole `card` fits into `room` and hides the
 * least of `others`, never the thing itself while there is another way.
 */
export function beside(
  thing: Box,
  card: { w: number; h: number },
  room: Box,
  others: readonly Box[] = [],
): Perch {
  const mid = { x: thing.x + thing.w / 2, y: thing.y + thing.h / 2 };
  let best: Perch | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (const side of ['right', 'left', 'below', 'above'] as const) {
    const upright = side === 'right' || side === 'left';
    const edge = upright ? card.h : card.w;
    for (const tail of [edge / 2, TAIL_IN, edge - TAIL_IN]) {
      const at = {
        right: { x: thing.x + thing.w + GAP, y: mid.y - tail },
        left: { x: thing.x - GAP - card.w, y: mid.y - tail },
        below: { x: mid.x - tail, y: thing.y + thing.h + GAP },
        above: { x: mid.x - tail, y: thing.y - GAP - card.h },
      }[side];
      const x = clamp(at.x, room.x, Math.max(room.x, room.x + room.w - card.w));
      const y = clamp(at.y, room.y, Math.max(room.y, room.y + room.h - card.h));
      const box = { x, y, ...card };
      const hides = others.reduce((sum, other) => sum + shared(box, other), 0);
      const cost = shared(box, thing) * 1000 + hides;
      if (cost >= least) continue;
      least = cost;
      best = { x, y, side, tail: clamp(upright ? mid.y - y : mid.x - x, TAIL_IN, edge - TAIL_IN) };
    }
  }
  return best as Perch;
}

/** Puts a card of the window there; its look is `.perched` in style.css. */
export function perch(card: HTMLElement, { x, y, side, tail }: Perch) {
  card.dataset.side = side;
  card.style.left = `${Math.round(x)}px`;
  card.style.top = `${Math.round(y)}px`;
  card.style.setProperty('--tail', `${Math.round(tail)}px`);
}

/** Takes away what `perch` set, for a card that has a place of its own. */
export function unperch(card: HTMLElement) {
  delete card.dataset.side;
  card.removeAttribute('style');
}
