/** The curves things move by, apart from the scene so they can be tested. */

export interface Point {
  x: number;
  y: number;
}

/** A number from 0 to 1 that is always the same for a place. */
export function hash(a: number, b: number): number {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Pulls an egg knocked off its place back to it, with a small swing. Stable for any `dt`. */
export function spring(
  egg: { dx: number; dy: number; vx: number; vy: number },
  dt: number,
  stiff = 420,
  damp = 21,
) {
  const steps = Math.ceil(dt / 0.012);
  const h = dt / Math.max(1, steps);
  for (let i = 0; i < steps; i++) {
    egg.vx += (-egg.dx * stiff - egg.vx * damp) * h;
    egg.vy += (-egg.dy * stiff - egg.vy * damp) * h;
    egg.dx += egg.vx * h;
    egg.dy += egg.vy * h;
  }
}

/** The speed a knock at `from` gives an egg at `to`: away from it, weaker further off. */
export function pushFrom(from: Point, to: Point, force: number): Point {
  const x = to.x - from.x;
  const y = to.y - from.y;
  const far = Math.max(0.5, Math.hypot(x, y));
  const speed = force / (far * far);
  return { x: (x / far) * speed, y: (y / far) * speed };
}

/** The point `distance` along a bent line, and the line's whole length. */
export function alongPath(path: readonly Point[], distance: number): Point & { total: number } {
  let left = distance;
  let total = 0;
  let at: Point = path[0] ?? { x: 0, y: 0 };
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1] as Point;
    const b = path[i] as Point;
    const far = Math.hypot(b.x - a.x, b.y - a.y);
    total += far;
    if (left <= 0) continue;
    const t = far ? Math.min(1, left / far) : 1;
    at = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    left -= far;
  }
  return { ...at, total };
}
