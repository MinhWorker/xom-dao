/** How the pieces move: pure curves of time, in steps of the board and milliseconds. */

/** A piece's place: `x` to the right and `z` toward the player from the board's middle, `y` up. */
export interface Spot {
  x: number;
  y: number;
  z: number;
}

export const clamp = (t: number) => Math.min(1, Math.max(0, t));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Starts and stops gently, a little quicker off the mark. */
export const ease = (t: number) => {
  const k = clamp(t);
  return k < 0.4 ? (k * k) / 0.4 : 1 - ((1 - k) * (1 - k)) / 0.6;
};
export const easeOut = (t: number) => 1 - (1 - clamp(t)) ** 3;
/** Overshoots its end by a tenth, then settles. */
export const spring = (t: number) => {
  const k = clamp(t) - 1;
  return 1 + 2.7 * k ** 3 + 1.7 * k ** 2;
};
/** A dropped thing's height, from 1 to 0, with one small bounce. */
export const drop = (t: number) => {
  const k = clamp(t);
  if (k < 0.62) return 1 - (k / 0.62) ** 2;
  const u = (k - 0.62) / 0.38;
  return 0.42 * u * (1 - u);
};
/** A startled or cheering hop: height at `t`. */
export const hop = (t: number) => (t <= 0 || t >= 1 ? 0 : 4 * t * (1 - t));

/**
 * How a piece goes: a chariot rushes along its line, a horse gallops round its corner, an elephant
 * bounds twice, a cannon that takes is fired over its screen, and the others are carried.
 */
export type Gait = 'rush' | 'gallop' | 'bound' | 'shot' | 'carry';

export function gaitOf(kind: string, taking: boolean): Gait {
  if (kind === 'n') return 'gallop';
  if (kind === 'b') return 'bound';
  if (kind === 'c' && taking) return 'shot';
  return kind === 'r' ? 'rush' : 'carry';
}

/** The part of a shot in which the cannon rolls back before it is fired. */
export const RECOIL = 0.26;

/** How long a move takes: longer for a longer way. */
export function moveMs(gait: Gait, from: Spot, to: Spot) {
  const way = Math.hypot(to.x - from.x, to.z - from.z);
  if (gait === 'gallop') return 400;
  if (gait === 'bound') return 460;
  if (gait === 'shot') return Math.round(560 + way * 18);
  if (gait === 'rush') return Math.round(200 + way * 24);
  return Math.round(Math.min(440, 220 + way * 32));
}

/** The height of a piece lifted off the board: up at once, and down hard when it `takes`. */
const lift = (k: number, height: number, takes: boolean) =>
  takes
    ? height * (k < 0.6 ? easeOut(k / 0.6) : 1 - ((k - 0.6) / 0.4) ** 2.4)
    : height * Math.min(1, 5.2 * k * (1 - k));

/** Where a moving piece is at `t` (0 to 1) of its move. */
export function travel(gait: Gait, from: Spot, to: Spot, t: number, takes = false): Spot {
  const k = clamp(t);
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const way = Math.hypot(dx, dz) || 1;
  const along = (u: number, y: number): Spot => ({
    x: mix(from.x, to.x, u),
    y: mix(from.y, to.y, u) + y,
    z: mix(from.z, to.z, u),
  });
  if (gait === 'gallop') {
    // Out along the long side first, then round to its point.
    const u = ease(k);
    const long = Math.abs(dx) > Math.abs(dz);
    const bend = 2 * u * (1 - u);
    const spot = along(u * u, takes ? lift(k, 1.05, true) : 4 * u * (1 - u) * 0.8);
    spot.x += bend * (long ? dx * 0.6 : 0);
    spot.z += bend * (long ? 0 : dz * 0.6);
    return spot;
  }
  if (gait === 'bound') {
    const half = k < 0.5 ? ease(k * 2) / 2 : 0.5 + ease(k * 2 - 1) / 2;
    const height = takes && k > 0.5 ? 0.8 : 0.5;
    return along(half, hop((k * 2) % 1) * height);
  }
  if (gait === 'shot') {
    if (k < RECOIL) return along((-0.2 / way) * Math.sin((k / RECOIL) * (Math.PI / 2)), 0);
    const u = (k - RECOIL) / (1 - RECOIL);
    return along(mix(-0.2 / way, 1, u), 4 * u * (1 - u) * (1.1 + way * 0.09));
  }
  const height = gait === 'rush' ? 0.12 : Math.min(0.3, 0.13 + way * 0.03);
  return along(
    gait === 'rush' && takes ? k * k * (3 - 2 * k) : ease(k),
    lift(k, takes ? 0.62 : height, takes),
  );
}

/** A taken piece's flight to the tray at `t`: along the way, up, and in turns (whole at the end). */
export function flung(t: number, turns: number) {
  const k = clamp(t);
  return {
    along: easeOut(k) * 0.35 + ease(k) * 0.65,
    up: hop(k),
    turn: easeOut(k) * turns,
  };
}

/** A disc's axes when it is turned by `angle` about the level line that points `yaw` round from the
 * right: `u` to the right of its face, `v` down its face, `n` out of its face. */
export function axes(angle: number, yaw: number): { u: Spot; v: Spot; n: Spot } {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const [ax, az] = [Math.cos(yaw), Math.sin(yaw)];
  const turn = (x: number, y: number, z: number): Spot => {
    const dot = (ax * x + az * z) * (1 - c);
    return {
      x: x * c - az * y * s + ax * dot,
      y: y * c + (az * x - ax * z) * s,
      z: z * c + ax * y * s + az * dot,
    };
  };
  return { u: turn(1, 0, 0), v: turn(0, 0, 1), n: turn(0, 1, 0) };
}

/** A beaten general at `t`: he trembles, is tossed over onto his face and rolls round on his rim until
 * he lies flat. The height is that of his middle over where it is at rest. */
export function felled(t: number): { x: number; y: number; angle: number; yaw: number } {
  const k = clamp(t);
  if (k < 0.18) return { x: Math.sin(k * 170) * 0.05 * (1 - k / 0.18), y: 0, angle: 0, yaw: 0 };
  if (k < 0.56) {
    const u = (k - 0.18) / 0.38;
    return {
      x: 0,
      y: hop(u) * 1.15 + u * onRim(TILT),
      angle: mix(0, TILT + Math.PI * 3, u),
      yaw: 0,
    };
  }
  const u = (k - 0.56) / 0.44;
  const tilt = TILT * (1 - u) ** 1.6;
  return { x: 0, y: onRim(tilt), angle: Math.PI * 3 + tilt, yaw: u * u * 15 };
}
const TILT = 0.42;
/** How far a disc's middle is raised when it leans on its rim. */
const onRim = (tilt: number) => Math.sin(tilt) * 0.36;
