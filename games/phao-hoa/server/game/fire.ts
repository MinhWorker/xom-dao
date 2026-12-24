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

/**
 * After how many ticks a fire first touches a mark, or 0 if it never does. `near` is how close a
 * spark has to come; `paths` are the fire's `rays`.
 */
export function touches(
  fire: Fire,
  paths: readonly (readonly [number, number])[],
  mark: Mark,
  near: number,
) {
  const { far, life, fall, pop } = fire;
  const dx = mark.x - fire.x;
  const dy = mark.y - fire.y;
  const room = Math.max(near, pop);
  if (Math.abs(dx) > far + room + 8 || dy < -far - room - 8 || dy > far + fall + room + 8) return 0;
  if (fire.n === 0) {
    const d = Math.sqrt(dx * dx + dy * dy) - near;
    for (let t = 1; t <= life; t++) if (far * swell(t / life) >= d) return t;
    return 0;
  }
  let first = 0;
  for (const [rx, ry] of paths) {
    const until = first ? first - 1 : life;
    let px = 0;
    let py = 0;
    // A spark that does not fall flies straight: most marks are nowhere near its line.
    if (!fall && !pop && Math.abs(dx * ry - dy * rx) > near + 24) continue;
    for (let t = 1; t <= until; t++) {
      const u = t / life;
      const d = far * reach(u);
      const x = rx * d;
      const y = ry * d + fall * drop(u);
      // The nearest point of the step from (px, py) to (x, y).
      const mx = dx + mark.vx * t;
      const my = dy + mark.vy * t;
      const [sx, sy] = [x - px, y - py];
      const long = sx * sx + sy * sy;
      const at = long ? Math.max(0, Math.min(1, ((mx - px) * sx + (my - py) * sy) / long)) : 0;
      const ex = mx - px - sx * at;
      const ey = my - py - sy * at;
      const r = t === life && pop ? pop : near;
      if (
        ex * ex + ey * ey <= near * near ||
        (r > near && (mx - x) ** 2 + (my - y) ** 2 <= r * r)
      ) {
        first = t;
        break;
      }
      px = x;
      py = y;
    }
  }
  return first;
}
