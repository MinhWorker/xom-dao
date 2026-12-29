/** The numbers that are not of one weapon, foe or upgrade. Run the simulator after changing one. */

/** What foes grow by each night: health, bite and what they leave. */
export const NIGHT = { hp: 1.23, bite: 1.16, bounty: 1.12 } as const;
/** From this night on health grows a little faster still. */
export const STEEP = { from: 50, hp: 1.02 } as const;

/** Foes of a night, in weights, and how long they keep coming (s). */
export const HORDE = {
  base: 8,
  more: 2.6,
  most: 78,
  seconds: 20,
  secondsMore: 0.7,
  longest: 42,
} as const;
/** Foes hurry more each night, up to a point. */
export const HURRY = { base: 1.12, more: 0.008, most: 1.5 } as const;
export const BOSS_SHARE = 0.45;

export const CITY_HP = 100;
/** Share of what a night's foes left that holding it brings on top. */
export const BONUS = 0.35;

export const BOLT = { speed: 0.62, r: 0.1, fan: 0.085 } as const;
export const HARD = 3;
export const STONE = { r: 1.25, flight: 12, perCell: 1.1 } as const;
export const FLAME = { range: 6.4, narrow: 0.93, seconds: 2.5, burn: 0.55 } as const;
export const SPARK = { near: 1.7, jump: 2.4, jumps: 2, keep: 0.75, wet: 2 } as const;
export const STORM = { seconds: 3.4, dmg: 1.6, fill: 1 / 55, perHit: 0.0022, fan: 0.24 } as const;

export const WATER = { slow: 0.5, swim: 1.35 } as const;
export const SPIKES = { dmg: 9 } as const;
export const OIL = { seconds: 4, dry: 6, dmg: 17, spread: 10 } as const;
export const MOUND = { range: 1.25, dmg: 1.35, slow: 0.75 } as const;
export const GONG = { slow: 2, stun: 0.5 } as const;
export const SLOWED = 0.5;
export const ELEPHANT = { speed: 0.16, push: 1.4 } as const;

/** A tower's next level: what it costs in prices of its kind, and does. */
export const RAISE = { cost: 1.4, grow: 2.3, dmg: 1.5, hp: 1.4, most: 8 } as const;

/** What a way costs a foe that looks for the shortest, by what lies on it. */
export const WAY = {
  block: 9,
  ram: 2.2,
  hop: 1.4,
  water: 2,
  spikes: 1.7,
  fire: 3,
  mound: 1.4,
} as const;

/** Claws the turtle gives for the nights held in a life. */
export const CLAWS = { from: 12, per: 4 } as const;
export const TRICK = { heal: 0.14, reach: 2.6, jam: 4.5, crow: 3.2, dash: 1.4, rush: 3 } as const;

/** Of a night's loot, each minute away, for so many hours; less than this many seconds is nothing. */
export const AWAY = { share: 0.02, hours: 5, least: 90 } as const;
