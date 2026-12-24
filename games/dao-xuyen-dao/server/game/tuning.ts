/** Đào Xuyên Đảo's numbers that are not in a table of `content.ts`. Times are in ticks of 1/60 s unless said. */

export const WIDTH = 13;
export const MIDDLE = 6;

export const GROUND = {
  /** Strikes' worth of a cell of soil in the first layer, and how much harder each next layer is. */
  hp: 2.6,
  harder: 3.6,
  /** What the first layer's plain ore sells for, and how much more each next layer's does. */
  value: 4,
  dearer: 2.6,
  /** What the core takes, in cells of its layer's soil. */
  core: 420,
  /** Each island after the first is this much harder, and pays this much more. */
  island: 2.2,
  islandPay: 1.4,
} as const;

/** By kind: strikes against soil's, and price against the plain ore's. */
export const HARD: readonly number[] = [
  0, 1, 5, 1.6, 2.4, 0.6, 1.5, 1.5, 0.4, 0.3, 0.4, 0, 3, 1.2, 1.2, 1.2, 7, 2.2, 1, 2, 0.4,
];
export const WORTH: readonly number[] = [
  0, 0.15, 0.5, 1, 3.2, 0, 0, 4, 0, 0.3, 0.08, 0, 0.4, 0.9, 0.9, 0.9, 0.6, 0.6, 0, 5, 3,
];

export const DIG = {
  power: 1,
  /** A level of the tool. */
  stronger: 1.32,
  /** Between two strikes, and how much shorter each level of `pace` makes it. */
  swing: 15,
  quicker: 0.9,
  /** Cells a tick. */
  walk: 0.16,
  crit: 5,
  luck: 0.045,
  /** Each island passed leaves the arms this much stronger. */
  veteran: 1.7,
} as const;

export const LAMP = {
  base: 24 * 60,
  more: 2.5 * 60,
  oil: 2.5 * 60,
  burn: 2 * 60,
  seam: 3 * 60,
  first: 6 * 60,
} as const;

export const STREAK = { window: 75, step: 0.025, base: 12, more: 12 } as const;

export const BOMB = {
  /** Strikes' worth of the tool, more each level of `blast`. */
  power: 8,
  stronger: 1.25,
  radius: 1.9,
  wider: 0.16,
  fuse: 30,
  /** Barrels and gas count in cells of soil around them instead. */
  barrel: 6,
  barrelRadius: 2.3,
  gasRadius: 1.6,
  chain: 6,
} as const;

export const MOLE = { share: 0.3, more: 0.12, swing: 14, walk: 0.13, sees: 5, leash: 6 } as const;

export const BEAST = {
  /** How far it smells an ore, and a thief sees the digger. */
  smells: 6,
  sees: 7,
  /** Rows from the digger where it wakes, and above which it is forgotten. */
  wakes: 9,
  forgets: 14,
  /** The share of the bag a bite takes, and a thief's. */
  bites: 0.08,
  steals: 0.2,
  /** What it ate pays this much more when it is struck down. */
  fattens: 1.25,
  /** Ticks between two bites, held by a strike, running from one, rolled up and then not. */
  rest: 200,
  stun: 9,
  flight: 45,
  rolled: 100,
  unrolled: 80,
  /** The share of a strike that goes through a rolled up one's scales. */
  armour: 0.15,
  /** How often a fiery one leaves lava behind, and the oil it gives. */
  trail: 0.2,
  ember: 3 * 60,
  /** What a star adds to every price. */
  star: 0.02,
} as const;

export const PRICE = 0.2;
export const RELIC = { bonus: 0.04, chance: 0.42 } as const;

export const RIG = {
  /** The first rig of a layer costs this many of its plain ores; each level `rise` more. */
  cost: 40,
  rise: 1.36,
  /** Ores a second. */
  yield: 0.2,
  max: 25,
  /** Every this many levels it doubles. */
  every: 5,
} as const;

/** While the player is away the rigs give this share, for at most these hours. */
export const AWAY = { share: 0.5, hours: 8, least: 60 } as const;
