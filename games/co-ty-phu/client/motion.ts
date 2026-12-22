/** The curves the board's moves follow, as pure functions of their progress (0 to 1), and a spring. */

export const clamp01 = (k: number) => Math.min(1, Math.max(0, k));

/** Fast at first, then slowing to a stop. */
export const ease = (k: number) => 1 - (1 - k) ** 3;

/** Slow at both ends. */
export const smooth = (k: number) => k * k * (3 - 2 * k);

/** Overshoots a little before it settles. */
export const backOut = (k: number) => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2;

/** Lands with a few bounces, like a dropped weight. */
export const bounceOut = (k: number) => {
  const n = 7.5625;
  if (k < 1 / 2.75) return n * k * k;
  if (k < 2 / 2.75) return n * (k - 1.5 / 2.75) ** 2 + 0.75;
  if (k < 2.5 / 2.75) return n * (k - 2.25 / 2.75) ** 2 + 0.9375;
  return n * (k - 2.625 / 2.75) ** 2 + 0.984375;
};

/** A roll's normal length (ms) once the dice leave the hand. */
export const ROLL_MS = 900;
/** How long the dice take to be picked up before a roll, as a share of the roll. */
export const PICK_UP = 0.2;
/** When a thrown die touches the board, as shares of the roll: it lands, bounces and settles. */
export const DIE_LANDS = [0.45, 0.72, 0.88] as const;
/** Quarter turns a die still has to roll as it is thrown and at each touch: whole ones, so it lands flat. */
const TURNS = [9, 3, 1, 0] as const;
/** How much of the way it has travelled at the same moments. */
const TRAVEL = [0, 0.68, 0.93, 1] as const;
const HOPS = [0.55, 0.1] as const;
/** How high the hand holds the dice. */
export const HAND = 1.8;

/**
 * A thrown die at `k` of its roll: `height` over the board, `travel` along its way (0 to 1) and the
 * quarter `turns` it has yet to roll. Between touches it flies free, so it turns and travels at a
 * steady speed, slower after each.
 */
export const dieAt = (k: number) => {
  const times = [0, ...DIE_LANDS];
  const leg = DIE_LANDS.findIndex((end) => k < end);
  if (leg < 0) return { height: 0, travel: 1, turns: 0 };
  const from = times[leg] as number;
  const u = (k - from) / ((times[leg + 1] as number) - from);
  const between = (values: readonly number[]) => {
    const a = values[leg] as number;
    return a + ((values[leg + 1] as number) - a) * u;
  };
  return {
    height: leg === 0 ? HAND * (1 - u * u) : (HOPS[leg - 1] as number) * 4 * u * (1 - u),
    travel: between(TRAVEL),
    turns: between(TURNS),
  };
};

/** The share of a hop a token spends crouched, before it leaves and after it lands. */
const CROUCH = 0.16;

/**
 * A token at `u` of a hop: how far `along` it is, its `lift` (0 to 1), how much it `lean`s forward
 * and its height `stretch`ed or squashed (1 at rest).
 */
export const hopAt = (u: number) => {
  const g = clamp01((u - CROUCH) / (1 - CROUCH * 1.5));
  const air = Math.sin(g * Math.PI);
  const crouch =
    u < CROUCH ? u / CROUCH : g < 0.25 ? 1 - g / 0.25 : g > 0.85 ? (g - 0.85) / 0.15 : 0;
  const end = g >= 1 ? (1 - u) / (CROUCH * 0.5) : 1;
  return {
    along: g,
    lift: 4 * g * (1 - g),
    lean: air * (1 - g * 0.6),
    stretch: 1 + air * 0.16 - crouch * end * 0.2,
  };
};

/** When a building let go over its Tile lands, as a share of its rise. */
export const BUILD_LANDS = 0.4;

/** A building at `k` of its drop: its `height` (1 to 0), then its height `stretch`ed as it settles. */
export const dropAt = (k: number) => {
  if (k < BUILD_LANDS) {
    const u = k / BUILD_LANDS;
    return { height: 1 - u * u, stretch: 1 + u * 0.12 };
  }
  const v = (k - BUILD_LANDS) / (1 - BUILD_LANDS);
  return { height: 0, stretch: 1 - Math.cos(v * Math.PI * 4) * 0.38 * (1 - v) ** 2 };
};

/** A number that glides to its target with no jolt and no overshoot, whatever the frame rate. */
export class Spring {
  private speed = 0;
  constructor(public value = 0) {}

  /** Moves for `dt` seconds towards `target`; a larger `stiff` gets there sooner. */
  to(target: number, stiff: number, dt: number) {
    const apart = this.value - target;
    const push = (this.speed + stiff * apart) * dt;
    const fade = Math.exp(-stiff * dt);
    this.speed = (this.speed - stiff * push) * fade;
    this.value = target + (apart + push) * fade;
    return this.value;
  }

  /** Puts it at `value`, still. */
  set(value: number) {
    this.value = value;
    this.speed = 0;
  }
}
