/** Where everything lies on the table, in card widths, for a window's shape. */
import { type BridgeCorner, hubCorner } from '@xomdao/bridge';

/** A card, and how thick it is drawn. */
export const CARD_W = 1;
export const CARD_H = 1.4;
export const CARD_T = 0.012;
/** The table is a rounded oval: |x/a|^n + |z/b|^n = 1. */
export const ROUND = 2.5;
export const RAIL = 0.62;

export interface SeatSpot {
  side: 'near' | 'right' | 'far' | 'left';
  /** The middle of its hand. */
  x: number;
  z: number;
  /** How its owner sees it: the turn of cards that lie face down. */
  yaw: number;
  /** How large its cards are, and how far apart. */
  scale: number;
  gap: number;
  /** Where its bet (or the dealer's token) lies, and where its chips come from and go to. */
  bet: { x: number; z: number };
  home: { x: number; z: number };
}

export interface TableLayout {
  /** Half the felt's width and depth. */
  a: number;
  b: number;
  /** Taller than wide: the plates go above the hands instead of beside them. */
  tall: boolean;
  seats: SeatSpot[];
  deck: { x: number; z: number };
}

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

/** The table for a window `aspect` wide to tall, with `count` seats; `viewer` sits nearest and
 * the next to play is on their right. */
export function layoutTable(aspect: number, count: number, viewer: number): TableLayout {
  const k = clamp(aspect * 0.86, 0.5, 1.8);
  const tall = k < 1;
  const a = tall ? 4 + ((k - 0.5) / 0.5) * 0.9 : 4.8 * k;
  const b = tall ? a / k : 4.8;
  const near: SeatSpot = {
    side: 'near',
    x: 0,
    z: b - (tall ? 2.05 : 1.62),
    yaw: 0,
    scale: tall ? 1.5 : 1.62,
    gap: tall ? 1.58 : 1.72,
    bet: { x: 0, z: b - (tall ? 3.85 : 3.4) },
    home: { x: 0, z: b + 0.6 },
  };
  const far: SeatSpot = {
    side: 'far',
    x: 0,
    z: -b + 1.36,
    yaw: Math.PI,
    scale: 1.12,
    gap: 0.82,
    bet: { x: 0, z: -b + 2.98 },
    home: { x: 0, z: -b - 0.4 },
  };
  const beside = (sign: 1 | -1): SeatSpot => {
    const x = tall ? a - 1.55 : a - Math.min(3.5, 2.05 + (k - 1) * 1.9);
    const z = count === 3 ? -b * (tall ? 0.36 : 0.32) : tall ? -b * 0.12 : -0.25;
    return {
      side: sign > 0 ? 'right' : 'left',
      x: sign * x,
      z,
      yaw: (sign * Math.PI) / 2,
      scale: tall ? 1.02 : 1.12,
      gap: tall ? 0.62 : 0.82,
      bet: tall ? { x: sign * x, z: z + 1.75 } : { x: sign * (x - 2.15), z },
      home: { x: sign * (a + 0.5), z },
    };
  };
  const round =
    count === 2
      ? [near, far]
      : count === 3
        ? [near, beside(1), beside(-1)]
        : [near, beside(1), far, beside(-1)];
  return {
    a,
    b,
    tall,
    seats: Array.from(
      { length: count },
      (_, seat) => round[(seat - viewer + count) % count] as SeatSpot,
    ),
    deck: { x: 0, z: tall ? -b * 0.14 : -0.12 },
  };
}

/** The table's edge at an angle (0: nearest the viewer), `out` beyond the felt. */
export function edgeAt(a: number, b: number, angle: number, out = 0) {
  const s = Math.sin(angle);
  const c = Math.cos(angle);
  const p = 2 / ROUND;
  const x = Math.sign(s) * Math.abs(s) ** p * a;
  const z = Math.sign(c) * Math.abs(c) ** p * b;
  if (!out) return { x, z };
  const nx = Math.sign(s) * Math.abs(s) ** (2 - p) * b;
  const nz = Math.sign(c) * Math.abs(c) ** (2 - p) * a;
  const n = Math.hypot(nx, nz) || 1;
  return { x: x + (nx / n) * out, z: z + (nz / n) * out };
}

/** Where a seat's card `i` lies: face down it faces its owner, turned over it faces the viewer. */
export function cardSpot(seat: SeatSpot, i: number, up: boolean) {
  const o = i - 1;
  const lay = up || seat.side === 'near' ? 0 : seat.yaw;
  const along = seat.side === 'far' && !up ? -o : o;
  const lean = seat.side === 'near' ? 0.03 : 0.07;
  if (lay === 0 || seat.side === 'far')
    return {
      x: seat.x + along * seat.gap,
      z: seat.z + Math.abs(o) * lean * 0.9,
      yaw: lay - o * lean,
    };
  return { x: seat.x, z: seat.z + o * 0.6, yaw: lay - o * lean };
}

/** The screen's place for a seat's plate, given the box round its hand: inside the window, clear
 * of the hand, the status line and the Hub's corner. */
export function platePlace(
  side: SeatSpot['side'],
  tall: boolean,
  hand: { left: number; top: number; right: number; bottom: number },
  plate: { w: number; h: number },
  window: { w: number; h: number },
  hub: BridgeCorner = hubCorner(),
) {
  const gap = 10;
  const midX = (hand.left + hand.right) / 2;
  const midY = (hand.top + hand.bottom) / 2;
  let x = midX - plate.w / 2;
  let y = midY - plate.h / 2;
  if (side === 'far') x = hand.left - plate.w - gap;
  // Cards lying face down there stick out over the hand's box.
  else if (tall) y = hand.top - plate.h - gap * 2.6;
  else x = side === 'left' ? hand.left - plate.w - gap : hand.right + gap;
  x = clamp(x, 8, window.w - plate.w - 8);
  y = clamp(y, side === 'far' && !tall ? 8 : 44, window.h - plate.h - 8);
  const under = hub.height + 4;
  if (x + plate.w > window.w - hub.width - 4 && y < under) y = under;
  return { x, y };
}
