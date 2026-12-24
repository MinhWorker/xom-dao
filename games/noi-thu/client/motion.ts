/** How things move: pure curves from 0 to 1 and the way of a tile. */
import type { Point } from '../server/game/model.js';

export const clamp = (t: number) => Math.max(0, Math.min(1, t));
export const easeOut = (t: number) => 1 - (1 - t) ** 3;
export const easeIn = (t: number) => t * t;
/** Goes a little too far and comes back. */
export const settle = (t: number) => 1 + 1.9 * (t - 1) ** 3 + 0.9 * (t - 1) ** 2;

export interface Glide {
  from: Point;
  to: Point;
  /** On the scene's clock, in seconds. */
  start: number;
  seconds: number;
  /** How far the way swings out to the side, as a share of its length. */
  bow: number;
}

export function glideAt({ from, to, start, seconds, bow }: Glide, now: number): Point {
  const t = clamp((now - start) / seconds);
  const e = bow ? t * t * (3 - 2 * t) : settle(t);
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const out = Math.sin(Math.PI * t) * bow;
  return [from[0] + dx * e - dy * out, from[1] + dy * e + dx * out];
}

const long = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export const lengthOf = (path: readonly Point[]) =>
  path.reduce((sum, p, i) => sum + (i ? long(path[i - 1] as Point, p) : 0), 0);

/** The point `at` cells along a path. */
export function along(path: readonly Point[], at: number): Point {
  let left = Math.max(0, at);
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1] as Point, path[i] as Point];
    const n = long(a, b);
    if (left <= n)
      return n ? [a[0] + ((b[0] - a[0]) * left) / n, a[1] + ((b[1] - a[1]) * left) / n] : a;
    left -= n;
  }
  return path.at(-1) as Point;
}

/** The part of a path from `from` to `to` cells along it. */
export function part(path: readonly Point[], from: number, to: number): Point[] {
  const points = [along(path, from)];
  let at = 0;
  for (let i = 1; i < path.length; i++) {
    at += long(path[i - 1] as Point, path[i] as Point);
    if (at > from && at < to) points.push(path[i] as Point);
  }
  points.push(along(path, to));
  return points;
}
