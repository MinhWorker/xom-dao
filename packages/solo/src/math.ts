/**
 * Arithmetic that gives the same bits in every browser and on the server. `+ - * /` and
 * `Math.sqrt`, `floor`, `round`, `abs`, `min`, `max`, `imul` are exact everywhere; `Math.sin`,
 * `cos`, `atan2`, `pow` and `exp` are not, so a run's `step` uses these instead.
 */

const TAU = 6.283185307179586;
const HALF_PI = 1.5707963267948966;

/** The sine of an angle in radians. */
export function sin(angle: number): number {
  let x = angle - Math.round(angle / TAU) * TAU;
  if (x > HALF_PI) x = TAU / 2 - x;
  else if (x < -HALF_PI) x = -TAU / 2 - x;
  const s = x * x;
  return (
    x *
    (1 -
      (s / 6) *
        (1 -
          (s / 20) *
            (1 - (s / 42) * (1 - (s / 72) * (1 - (s / 110) * (1 - (s / 156) * (1 - s / 210)))))))
  );
}

/** The cosine of an angle in radians. */
export const cos = (angle: number): number => sin(angle + HALF_PI);

/** Anything that keeps its randomness in the run's state, so a replay draws the same numbers. */
export interface Seeded {
  /** Where the random sequence is: a 32-bit whole number. */
  rng: number;
}

/** The next float in [0, 1) of the state's own sequence (mulberry32). */
export function random(state: Seeded): number {
  state.rng = (state.rng + 0x6d2b79f5) | 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * A random sequence of its own for part `n` of the run `seed` names (its 5th row, its 9th egg), so
 * what a player does before it does not change it.
 */
export function part(seed: number, n: number): Seeded {
  let h = seed ^ Math.imul(n + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return { rng: h ^ (h >>> 16) };
}

/** A whole number from 0 up to, not including, `n`. */
export const randomInt = (state: Seeded, n: number): number => Math.floor(random(state) * n);

/** One of a list's items. */
export function pick<T>(state: Seeded, items: readonly T[]): T {
  const item = items[randomInt(state, items.length)];
  if (item === undefined) throw new Error('pick: the list is empty');
  return item;
}
