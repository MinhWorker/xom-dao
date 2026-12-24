/**
 * Where sparks fly. A burst's sparks follow from its numbers alone, so the rules work out once, as it
 * bursts, which shells it will light and when, and keep no spark in the state; the client's shader draws
 * the same lines.
 */
import { cos, sin } from '@xomdao/solo';
import type { Fire } from './model.js';

const TAU = 6.283185307179586;

/** How far sparks have got, of their whole way, at `u` of their life. The shader has the same line. */
export const reach = (u: number) => 1 - (1 - u) * (1 - u) * (1 - u);
/** How far they have fallen, of their whole fall. */
export const drop = (u: number) => u * u;
/** How far a ring has spread. */
export const swell = (u: number) => 1 - (1 - u) * (1 - u);

const lines = new Map<number, { reach: number[]; drop: number[] }>();

/** `reach` and `drop` at each tick of a life. */
function line(life: number) {
  let found = lines.get(life);
  if (!found) {
    const us = Array.from({ length: life + 1 }, (_, t) => t / life);
    found = { reach: us.map(reach), drop: us.map(drop) };
    lines.set(life, found);
  }
  return found;
}

const fans = new Map<string, (readonly [number, number])[]>();

/** The turn (cosine, sine) from a fire's direction to each of its sparks. */
function fan(n: number, arc: number) {
  const key = `${n}/${arc}`;
  let list = fans.get(key);
  if (!list) {
    list = Array.from({ length: n }, (_, i) => {
      const a = arc ? (n > 1 ? i / (n - 1) - 0.5 : 0) * arc : (i * TAU) / n;
      return [cos(a), sin(a)] as const;
    });
    fans.set(key, list);
  }
  return list;
}

/** The directions of a fire's sparks. */
export const rays = (fire: Fire) =>
  fan(fire.n, fire.arc).map(([c, s]) => [
    (fire.dx * c - fire.dy * s) / 1024,
    (fire.dx * s + fire.dy * c) / 1024,
  ]) as [number, number][];

/** Where a spark flying along `ray` is at `u` of its life. */
export function sparkAt(fire: Fire, [rx, ry]: readonly [number, number], u: number) {
  const d = fire.far * reach(u);
  return [fire.x + rx * d, fire.y + ry * d + fire.fall * drop(u)] as const;
}

/** Something a fire may touch: where it is now and how it moves a tick. */
export interface Mark {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** Where a mark is at each tick from now on, seen from the fire: x and y by turns. */
const track = new Float64Array(2 * 256);

/**
 * After how many ticks a fire first touches a mark, or 0 if it does not `until` then. `near` is how
 * close a spark has to come; `paths` are the fire's `rays`.
 */
export function touches(
  fire: Fire,
  paths: readonly (readonly [number, number])[],
  mark: Mark,
  near: number,
  until = fire.life,
) {
  const { far, life, fall, pop } = fire;
  const dx = mark.x - fire.x;
  const dy = mark.y - fire.y;
  const room = Math.max(near, pop);
  if (Math.abs(dx) > far + room + 8 || dy < -far - room - 8 || dy > far + fall + room + 8) return 0;
  const last = Math.min(life, until);
  for (let t = 1; t <= last; t++) {
    track[2 * t] = dx + mark.vx * t;
    track[2 * t + 1] = dy + mark.vy * t;
  }
  return meets(fire, paths, near, last);
}

/** `touches` for what does not fly straight: `at` writes where it is at a tick into its last argument. */
export function touchesPath(
  fire: Fire,
  paths: readonly (readonly [number, number])[],
  at: (tick: number, out: [number, number]) => void,
  near: number,
) {
  const spot: [number, number] = [0, 0];
  for (let t = 1; t <= fire.life; t++) {
    at(t, spot);
    track[2 * t] = spot[0] - fire.x;
    track[2 * t + 1] = spot[1] - fire.y;
  }
  return meets(fire, paths, near, fire.life);
}

/** The first tick at which one of the fire's sparks is near `track`, or 0. */
function meets(
  fire: Fire,
  paths: readonly (readonly [number, number])[],
  near: number,
  last: number,
) {
  const { far, life, fall, pop } = fire;
  if (fire.n === 0) {
    for (let t = 1; t <= last; t++) {
      const x = track[2 * t] as number;
      const y = track[2 * t + 1] as number;
      const r = far * swell(t / life) + near;
      if (x * x + y * y <= r * r) return t;
    }
    return 0;
  }
  const table = line(life);
  let d0 = 0;
  let fell0 = 0;
  for (let t = 1; t <= last; t++) {
    const d = far * (table.reach[t] as number);
    const fell = fall * (table.drop[t] as number);
    const mx = track[2 * t] as number;
    const my = track[2 * t + 1] as number;
    const r = t === life && pop ? pop : near;
    // All sparks are on one circle, which grows and sinks: most of the time the mark is far off it.
    const off = my - fell;
    const out = mx * mx + off * off;
    const slack = Math.max(r, near) + d - d0 + fell - fell0;
    const inner = d - slack;
    if (out <= (d + slack) * (d + slack) && (inner <= 0 || out >= inner * inner)) {
      for (const [rx, ry] of paths) {
        const qx = mx - rx * d;
        const qy = off - ry * d;
        if (qx * qx + qy * qy > slack * slack) continue;
        const px = rx * d0;
        const py = ry * d0 + fell0;
        const x = rx * d;
        const y = ry * d + fell;
        // The nearest point of the step from (px, py) to (x, y).
        const [sx, sy] = [x - px, y - py];
        const long = sx * sx + sy * sy;
        const at = long ? Math.max(0, Math.min(1, ((mx - px) * sx + (my - py) * sy) / long)) : 0;
        const ex = mx - px - sx * at;
        const ey = my - py - sy * at;
        if (ex * ex + ey * ey <= near * near) return t;
        if (r > near && (mx - x) ** 2 + (my - y) ** 2 <= r * r) return t;
      }
    }
    d0 = d;
    fell0 = fell;
  }
  return 0;
}
