/** Vựa Lúa's numbers that are not in a table of `content.ts`. Times are in seconds. */

export const DAY = 20;
export const SEASON_DAYS = 9;

export const FIELD = {
  plots: 16,
  start: 3,
  /** The fourth plot costs this, and each next one `rise` times more. */
  cost: 30,
  rise: 1.85,
  /** Work of each job, in seconds of one worker or taps of a bare hand. */
  work: { cay: 3, gieo: 2, tuoi: 1, sau: 2, gat: 3 },
  /** A worker does this much work a second. */
  pace: 0.6,
  /** A tap on a plot with nothing to do speeds the crop by this much. */
  tend: 0.5,
  /** At this water a plot asks for more; at none it grows at `parched` speed. */
  thirsty: 35,
  parched: 0.25,
  /** Fertility: what a harvest takes, repeated or after another crop, and what gives it back. */
  tired: 15,
  rotated: 6,
  beans: 30,
  straw: 4,
  feed: 32,
  rest: 0.3,
  /** Yield on dead soil, against 1 on the best. */
  poor: 0.4,
  /** Ripe crops stand this long, then lose `spoil` of the yield a second, down to `spoilt`. */
  keeps: 70,
  spoil: 0.01,
  spoilt: 0.5,
  storm: 0.4,
  /** Chance a second that pests come to some growing plot, from this level on. */
  pest: 0.012,
  pestLevel: 4,
  /** What pests eat a second; each level of the duck house keeps that share of them away. */
  pestBite: 0.02,
  pestWorst: 0.45,
  ducks: 0.14,
} as const;

export const DRONE = {
  /** Taps a second of each drone, and what a rank of its rotors adds; a finger held down does 5. */
  taps: 1,
  faster: 0.5,
  /** Ticks to take off or land, and to fly past each plot. */
  lift: 3,
  flies: 2,
} as const;

export const WORKS = {
  /** A workshop's speed grows by this a level, and its price by `rise`. */
  speed: 1.34,
  rise: 2.15,
  top: 12,
  crew: 3,
  /** A batch is one recipe at levels 1 to 3, twice as large from 4 and four times from 8. */
  tiers: [4, 8],
  /** A tap on a workshop does this many seconds of work. */
  tap: 0.8,
} as const;

export const CREW = { cost: 55, rise: 2.05, top: 14 } as const;

export const STORE = { cap: 40, more: 1.5 } as const;

export const MARKET = {
  /** This many sold in one go bring the price from full to nothing, at level 1. */
  depth: 70,
  deeper: 0.16,
  floor: 0.3,
  /** Seconds for the price to climb from nothing back to full. */
  recover: 150,
  hot: 1.5,
  season: 1.4,
} as const;

export const ORDERS = {
  slots: 2,
  /** Seconds before an empty place gets its next order. */
  gap: 9,
  /** What an order is worth at market prices at level 1, and how it grows with the level. */
  worth: 17,
  rise: 1.62,
  /** Slower growth past this level. */
  late: 10,
  lateRise: 1.3,
  wait: 135,
  loyal: 0.04,
  loyalTop: 10,
  feast: 5,
  feastPays: 2,
  feastLevel: 4,
} as const;

/** Fame needed for level 2, and how much more each next level takes. */
export const FAME = { first: 28, rise: 1.42, each: 2.4, late: 1.04 } as const;

export const HEIR = {
  level: 10,
  /** Golden grains: one for each of these many times this fame, by square root. */
  fame: 90,
} as const;

export const AWAY = { share: 0.25, more: 0.15, hours: 8, least: 60 } as const;
