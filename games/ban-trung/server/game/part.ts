import type { Seeded } from '@xomdao/solo';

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
