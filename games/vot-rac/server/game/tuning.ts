/** The numbers of play; costs of hulls and upgrades and what bays hold are in `content.ts`. */

/** The share of its hull's own number that each level of an upgrade adds. */
export const PER_LEVEL = {
  tank: 0.08,
  thrift: 0.05,
  reach: 0.06,
  pull: 0.18,
  hold: 0.2,
  speed: 0.05,
  price: 0.12,
  crew: 0.2,
} as const;
/** Past the last hull's levels, what one more is worth: the open sea has no end. */
export const BEYOND = { from: 30, grow: 1.16 };

/** A trip: its seconds, the litres in the first tank, and what an engine at rest burns of its full thirst. */
export const TRIP = { seconds: 90, tank: 30, idle: 0.4 };
/**
 * Petrol cans afloat: how much of the tank one fills, how many there are at first and at most, the seconds until
 * the next, and how far from the boat they turn up, as shares of what is in sight.
 */
export const CAN = { share: 0.2, first: 1, most: 2, every: 17, near: 0.45, far: 1.05, room: 1.2 };

/** Seconds for the boat to take up a new way. */
export const DRAG = 0.42;

export const RAFT = { r: 4.2, reach: 3.2, seconds: 1.1 };

export const SWIRL = {
  /** Holds full of trash it takes to fill. */
  holds: 1.5,
  seconds: 3.6,
  secondsMore: 0.18,
  reach: 2,
  reachMore: 0.05,
  pull: 7,
};

/** What the small boats can do, as shares of the player's. */
export const FLEET = { speed: 0.62, hold: 0.16, wait: 0.5, sight: 60 };

/** Seconds over a find or a net until it is up, and the seconds a freed creature swims along. */
export const WORK = { find: 1.4, net: 2.2, near: 1.4, clear: 1.9 };
export const FRIEND = { seconds: 45, speed: 1.2, pull: 1.35 };

/** What finds, nets and a clean bay pay, as shares of all the trash of the bay. */
export const PAY = { find: 0.03, net: 0.025, clear: 0.12 };

/** The share cleaned that opens the next bay, and the share of pieces left that the tide takes. */
export const OPENS = 0.7;
export const TIDE = 0.025;

/** Each stretch of open sea is worth this much more than the one before. */
export const FARTHER = 2.2;

export const AWAY = { least: 60, hours: 8, share: 0.5 };
