/**
 * Where things cast their shadows. The lamps burn `REACH` before the wall and a thing is held between:
 * the nearer the lamp, the larger its shadow. A pose says where the shadow is, not the thing, because the
 * shadow is what the player looks at.
 */
import { cos, sin } from '@xomdao/solo';
import { meshOf, THINGS, type ThingId } from './things.js';

/** The wall, in units: its middle is (0, 0), y goes up. */
export const WALL = { width: 12, height: 10 };
/** From the wall to the lamps. */
export const REACH = 10;
/** How many times its own size a shadow is, halfway to the lamp. */
export const GROWTH = 2.5;
/** The size of the shadow at each step away from the wall. */
export const SIZES = [0.64, 0.74, 0.86, 1, 1.16, 1.35, 1.56] as const;
export const MIDDLE = 3;
/** Steps in a full turn. */
export const STEPS = 24;
const STEP = 6.283185307179586 / STEPS;

export interface Pose {
  /** Where the shadow's middle is; with two lamps, the middle of both shadows. */
  x: number;
  y: number;
  /** Counterclockwise steps in the plane of the wall. */
  roll: number;
  /** Steps about the thing's own axis, before `roll`. */
  turn: number;
  /** A place in `SIZES`. */
  size: number;
}

/** A pose with its steps worked out, so that the client can show what is between two steps. */
export interface Hold {
  x: number;
  y: number;
  /** Radians. */
  roll: number;
  turn: number;
  /** The shadow's size. */
  scale: number;
}

export const holdOf = (pose: Pose): Hold => ({
  x: pose.x,
  y: pose.y,
  roll: pose.roll * STEP,
  turn: pose.turn * STEP,
  scale: SIZES[pose.size] ?? 1,
});

/** The nine numbers, row by row, that turn a thing the way it is held. */
export function turnOf(thing: ThingId, { roll, turn }: Pick<Hold, 'roll' | 'turn'>): number[] {
  const [c, s, ct, st] = [cos(roll), sin(roll), cos(turn), sin(turn)];
  return THINGS[thing].axis === 'y'
    ? [c * ct, -s, c * st, s * ct, c, s * st, -st, 0, ct]
    : [c, -s * ct, s * st, s, c * ct, -c * st, 0, st, ct];
}

/** Where the thing itself is; `lamps` have their middle straight before the wall's. */
export function placeOf({ x, y, scale }: Hold) {
  const grow = GROWTH * scale;
  return { x: x / grow, y: y / grow, z: REACH * (1 - 1 / grow) };
}

/** Each corner of a thing thrown on the wall by the lamp at (`lampX`, 0). */
export function cast(thing: ThingId, hold: Hold, lampX: number): Float64Array {
  const { at } = meshOf(thing);
  const [a, b, c, d, e, f, g, h, i] = turnOf(thing, hold) as [
    ...[number, number, number],
    ...[number, number, number],
    ...[number, number, number],
  ];
  const place = placeOf(hold);
  const out = new Float64Array((at.length / 3) * 2);
  for (let n = 0, k = 0; n < at.length; n += 3, k += 2) {
    const x = (at[n] as number) / GROWTH;
    const y = (at[n + 1] as number) / GROWTH;
    const z = (at[n + 2] as number) / GROWTH;
    const grow = REACH / (REACH - place.z - (g * x + h * y + i * z));
    out[k] = lampX + (place.x + a * x + b * y + c * z - lampX) * grow;
    out[k + 1] = (place.y + d * x + e * y + f * z) * grow;
  }
  return out;
}

/** The wall as a grid of small cells, for telling shadows apart. */
export const CELL = 0.1;
export const COLS = Math.round(WALL.width / CELL);
export const ROWS = Math.round(WALL.height / CELL);
/** 1 where the wall is dark; row 0 is the lowest. */
export type Mask = Uint8Array;

export function shade(mask: Mask, thing: ThingId, hold: Hold, lampX: number) {
  const { faces } = meshOf(thing);
  const at = cast(thing, hold, lampX);
  const col = (n: number) => ((at[n * 2] as number) + WALL.width / 2) / CELL - 0.5;
  const row = (n: number) => ((at[n * 2 + 1] as number) + WALL.height / 2) / CELL - 0.5;
  for (let f = 0; f < faces.length; f += 3) {
    const [i, j, k] = [faces[f], faces[f + 1], faces[f + 2]] as [number, number, number];
    const [ax, ay, bx, by, cx, cy] = [col(i), row(i), col(j), row(j), col(k), row(k)];
    const low = Math.max(0, Math.ceil(Math.min(ay, by, cy)));
    const high = Math.min(ROWS - 1, Math.floor(Math.max(ay, by, cy)));
    for (let y = low; y <= high; y++) {
      let from = Number.POSITIVE_INFINITY;
      let to = Number.NEGATIVE_INFINITY;
      const edge = (px: number, py: number, qx: number, qy: number) => {
        if (py === qy || Math.min(py, qy) > y || Math.max(py, qy) < y) return;
        const x = px + ((qx - px) * (y - py)) / (qy - py);
        from = Math.min(from, x);
        to = Math.max(to, x);
      };
      edge(ax, ay, bx, by);
      edge(bx, by, cx, cy);
      edge(cx, cy, ax, ay);
      const last = Math.min(COLS - 1, Math.floor(to));
      for (let x = Math.max(0, Math.ceil(from)); x <= last; x++) mask[y * COLS + x] = 1;
    }
  }
}

export interface Held {
  thing: ThingId;
  pose: Pose;
}

/** The shadows of some things from all lamps together. */
export function shadowOf(held: readonly Held[], lamps: readonly number[]): Mask {
  const mask = new Uint8Array(COLS * ROWS);
  for (const { thing, pose } of held) {
    const hold = holdOf(pose);
    for (const lamp of lamps) shade(mask, thing, hold, lamp);
  }
  return mask;
}

/** The mask grown by two cells every way. */
export function grown(mask: Mask): Mask {
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!mask[y * COLS + x]) continue;
      for (let dy = -2; dy <= 2; dy++) {
        const wide = dy === 2 || dy === -2 ? 1 : 2;
        const v = y + dy;
        if (v < 0 || v >= ROWS) continue;
        for (let u = Math.max(0, x - wide); u <= Math.min(COLS - 1, x + wide); u++) {
          out[v * COLS + u] = 1;
        }
      }
    }
  }
  return out;
}

export const sizeOf = (mask: Mask) => mask.reduce((n, on) => n + on, 0);

/** How much of the two shadows, as a part of `goal`, is further than two cells from the other. */
export function misfit(mask: Mask, goal: Mask, goalGrown = grown(goal)): number {
  const near = grown(mask);
  let off = 0;
  let all = 0;
  for (let i = 0; i < mask.length; i++) {
    if (goal[i]) {
      all++;
      if (!near[i]) off++;
    } else if (mask[i] && !goalGrown[i]) off++;
  }
  return all ? off / all : 1;
}
