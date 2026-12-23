/** The numbers that set how hard a run is; `npm run simulate` shows what a change does. */
export const TUNING = {
  /** Rows in the box at the start. */
  rows: 6,
  /** Kinds at level 1, and how many levels bring one more. */
  kinds: 4,
  levelsPerKind: 2,
  /** How far the box comes down (eggs a second), at level 1 and more each level. */
  speed: 0.05,
  speedPerLevel: 0.009,
  maxSpeed: 0.3,
  /** Above this depth the box comes down at `hurry` instead. */
  shallow: 3,
  hurry: 1.6,
  /** Eggs to take down in level 1, and more in each after. */
  goal: 35,
  goalPerLevel: 8,
  /** Chance that a new egg copies a neighbour, carries a firecracker or a clock. */
  alike: 0.42,
  crackers: 0.018,
  clocks: 0.01,
  clearPoints: 500,
};
