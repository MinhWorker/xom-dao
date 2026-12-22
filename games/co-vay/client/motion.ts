/** How the stones move: pure curves of time, from 0 to 1. */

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
/** A hop: height at `t`. */
export const hop = (t: number) => (t <= 0 || t >= 1 ? 0 : 4 * t * (1 - t));

/** A stone brought down by the player's own hand: its height, all of it at once. */
export const slam = (t: number) => 1 - clamp(t) ** 2.2;

/** A stone carried from its bowl: how far along the way it is and how high. It is held over its point
 * for a moment, then snaps down. */
export function carried(t: number): { along: number; up: number } {
  const k = clamp(t);
  const over = 0.78;
  if (k < over) {
    const u = k / over;
    return { along: easeOut(u) * 0.55 + ease(u) * 0.45, up: Math.sin((u * Math.PI) / 1.72) };
  }
  const held = Math.sin(Math.PI / 1.72);
  return { along: 1, up: held * (1 - ((k - over) / (1 - over)) ** 2) };
}

/** A taken stone's flight to the lid: it pops up off the board, then goes over in whole half turns. */
export function flung(t: number, turns: number): { along: number; up: number; turn: number } {
  const k = clamp(t);
  const u = clamp((k - 0.16) / 0.84);
  return {
    along: u * u * (3 - 2 * u),
    up: Math.sin(Math.PI * k ** 0.8),
    turn: easeOut(k) * turns,
  };
}

/** A shiver that dies away: sideways, from -1 to 1. */
export const shiver = (t: number) =>
  t <= 0 || t >= 1 ? 0 : Math.sin(t * Math.PI * 6) * (1 - t) ** 1.2;
