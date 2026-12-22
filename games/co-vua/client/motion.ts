/** How the pieces move: pure curves of time, in squares and milliseconds. */

/** A piece's place: `x` to the right and `z` toward the player from the board's middle, `y` up. */
export interface Spot {
  x: number;
  y: number;
  z: number;
}

export const clamp = (t: number) => Math.min(1, Math.max(0, t));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Starts and stops gently, a little quicker off the mark. */
export const ease = (t: number) => {
  const k = clamp(t);
  return k < 0.4 ? (k * k) / 0.4 : 1 - ((1 - k) * (1 - k)) / 0.6;
};
export const easeOut = (t: number) => 1 - (1 - clamp(t)) ** 3;
/** Overshoots its end by a tenth, then settles. */
export const spring = (t: number) => {
  const k = clamp(t) - 1;
  return 1 + 2.7 * k ** 3 + 1.7 * k ** 2;
};
/** A dropped thing's height, from 1 to 0, with one small bounce. */
export const drop = (t: number) => {
  const k = clamp(t);
  if (k < 0.62) return 1 - (k / 0.62) ** 2;
  const u = (k - 0.62) / 0.38;
  return 0.42 * u * (1 - u);
};

/** How long a move takes: longer for a longer way, a jump a little longer still. */
export function moveMs(kind: string, from: Spot, to: Spot) {
  const way = Math.hypot(to.x - from.x, to.z - from.z);
  return Math.round(kind === 'n' ? 400 : Math.min(430, 210 + way * 34));
}

/** Where a moving piece is at `t` (0 to 1) of its move: a knight jumps, the others are lifted just
 * clear of the wood, carried and set down. */
export function carry(kind: string, from: Spot, to: Spot, t: number): Spot {
  const k = ease(t);
  const way = Math.hypot(to.x - from.x, to.z - from.z);
  const height = kind === 'n' ? 1.15 : Math.min(0.34, 0.14 + way * 0.04);
  const arc = kind === 'n' ? 4 * k * (1 - k) : Math.min(1, 5.2 * k * (1 - k));
  return {
    x: mix(from.x, to.x, k),
    y: mix(from.y, to.y, k) + arc * height,
    z: mix(from.z, to.z, k),
  };
}

/** A castling rook's leap over its king. */
export function leap(from: Spot, to: Spot, t: number): Spot {
  const k = ease(t);
  return { x: mix(from.x, to.x, k), y: 6.4 * k * (1 - k), z: mix(from.z, to.z, k) };
}

/** A knocked piece's flight to the tray at `t`: along the way, up, and in turns (whole at the end). */
export function knocked(t: number, turns: number) {
  const k = clamp(t);
  return {
    along: easeOut(k) * 0.35 + ease(k) * 0.65,
    up: 4 * k * (1 - k),
    turn: easeOut(k) * turns,
  };
}

/** How far over a felled king is at `t`: it teeters, goes, and rocks once on its side (0 to 1). */
export function felled(t: number) {
  const k = clamp(t);
  if (k < 0.3) return 0.075 * Math.sin((k / 0.3) * Math.PI);
  if (k < 0.74) return ((k - 0.3) / 0.44) ** 2.3;
  const u = (k - 0.74) / 0.26;
  return 1 - 0.085 * Math.sin(u * Math.PI) * (1 - u);
}

/** A startled or cheering hop: height at `t`. */
export const hop = (t: number) => (t <= 0 || t >= 1 ? 0 : 4 * t * (1 - t));
