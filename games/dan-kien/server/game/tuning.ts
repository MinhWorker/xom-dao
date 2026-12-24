/** Đàn Kiến Tha Mồi's numbers that are not in a table of `content.ts`. Times are in seconds. */

export const COLONY = {
  /** The most squads there are: past that many ants, squads grow instead. */
  workers: 150,
  soldiers: 40,
  /** Units a second. */
  speed: 66,
  /** Speed on a trail laid by scouts and with a load. */
  scout: 0.62,
  loaded: 0.88,
  /** How near a trail food is found, and how near its end. */
  reach: 34,
  sniff: 58,
  /** Seconds to take a bit. */
  grab: 0.5,
  /** A soldier's strength against a worker's. */
  major: 3,
  /** The most hands on a haul, times what it takes. */
  hands: 2.4,
} as const;

export const HAUL = {
  /** A haul's speed when just light enough, how it gains with more ants, and at most. */
  slow: 0.32,
  gain: 0.42,
  top: 0.8,
  /** Below this share of its weight in ants a food under way is put down. */
  keep: 0.55,
  /** Ants that cannot lift it gnaw it lighter: this share of their strength a second, down to `least`. */
  gnaw: 0.012,
  least: 0.6,
} as const;

export const TRAILS = { start: 2, fades: 5 } as const;

export const FALLS = { every: 3.4, most: 11, wholes: 4, first: 5 } as const;

export const STOMP = {
  every: [38, 70],
  warn: 2.6,
  r: 118,
  stun: 7,
  /** A drop of food always falls with it; after an alarm in time it is this many heaps. */
  crumbs: 2,
} as const;

export const HONEY = { every: [70, 120], stays: 22, frenzy: 14, times: 3 } as const;

export const FOE = {
  first: 45,
  again: [70, 120],
  stay: 26,
  /** A squad that was bitten is back after this. */
  gone: 9,
  /** How much of its hp a foe left alone mends a second. */
  mend: 0.04,
} as const;

export const RALLY = { lasts: 9, more: 1, wait: 80, less: 3.5, times: 2.1 } as const;

/** Seconds between two trails of the scouts, at each of their levels. */
export const SCOUTS = [0, 9, 6, 4, 2.5, 1.5, 1, 0.8, 0.6] as const;

/** Each kind of whole food in the book makes all food this much better. */
export const BOOK = 0.04;

export const HOUSE = {
  /** The queen can move once this many places are open. */
  open: 5,
  /** Jelly: the cube root of the food brought home over this. */
  food: 1_500_000,
  /** Every next house has richer and heavier food. */
  feeds: 1.35,
  weight: 2.6,
  /** Food that `von` starts a nest with, and how much more each level. */
  start: 60,
  more: 6,
} as const;

export const AWAY = { share: 0.35, hours: 8, least: 60 } as const;
