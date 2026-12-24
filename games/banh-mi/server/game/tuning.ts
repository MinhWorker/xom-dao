/** Xe Bánh Mì's numbers that are not in a table of `content.ts`. Times are in seconds. */

export const SHOP = {
  /** At each of these many counters a shop sells twice as much. */
  marks: [10, 25, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000],
  most: 1000,
  /** The three hands' wages, in first counters of the place. */
  crew: [6, 20, 60],
  /** The belt and the robots: counters needed, price in first counters, and how much faster. */
  lines: [
    { at: 25, cost: 150, times: 2 },
    { at: 75, cost: 5e4, times: 2 },
  ],
  /** A tap does this many seconds of work. */
  tap: 1,
  /** Taps a second that count. */
  taps: 12,
} as const;

export const TASTE = {
  love: 1.3,
  hate: 0.6,
  /** Meat at a place that eats none. */
  meat: 0.15,
  /** For each different tag, where all are wanted. */
  mixed: 1.3,
  /** Every recipe found makes every sandwich dearer by this. */
  known: 0.06,
  slots: 2,
} as const;

export const GUEST = {
  first: 45,
  gap: 70,
  /** Pays this many seconds' takings, or this many sandwiches if that is more. */
  pays: 60,
  sells: 8,
  /** Each recipe in the sandwich adds this share, a sandwich not to their liking pays this. */
  recipe: 0.5,
  wrong: 0.25,
} as const;

export const VAN = {
  first: 100,
  gap: 170,
  /** How long it takes to drive by. */
  stays: 11,
  rush: 20,
  times: 5,
  tapTimes: 8,
  /** The generous customer: seconds of takings. */
  gift: 60,
} as const;

export const GOAL = { pays: 15, sells: 3 } as const;

export const FRANCHISE = {
  /** The first mark is worth this much earned in a run; twice the marks take 2^6 times it. */
  first: 1e10,
  marks: 3,
  /** Each mark ever got makes everything dearer by this. */
  each: 0.05,
} as const;

export const AWAY = { share: 0.3, hours: 8, least: 60 } as const;
