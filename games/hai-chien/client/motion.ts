/** How things move, as pure curves of time: ships at sea and going down, shells, the camera. */

export const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOut = (t: number) => 1 - (1 - clamp(t)) ** 3;
export const easeInOut = (t: number) => {
  const k = clamp(t);
  return k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
};
/** Rises and falls back over `t` from 0 to 1; 0 outside. */
export const bump = (t: number) => (t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t));

/** A value on its way to another, that keeps its speed when the goal changes. */
export interface Glide {
  at: number;
  speed: number;
}

/** Moves `g` towards `goal` for `dt` seconds with no overshoot; `pace` is how briskly (1/s). */
export function glide(g: Glide, goal: number, pace: number, dt: number) {
  const off = g.at - goal;
  const pull = (g.speed + pace * off) * dt;
  const fade = Math.exp(-pace * dt);
  g.at = goal + (off + pull) * fade;
  g.speed = (g.speed - pace * pull) * fade;
}

/** Whether `g` has come to rest at `goal`. */
export const rests = (g: Glide, goal: number, near = 0.004) =>
  Math.abs(g.at - goal) < near && Math.abs(g.speed) < near * 6;

/** `heading` turned by whole circles until it is the nearest to `from`. */
export const nearestTurn = (from: number, heading: number) =>
  heading + Math.round((from - heading) / (Math.PI * 2)) * Math.PI * 2;

/** How long a ship takes to go down. */
export const SINK_MS = 2400;

/** A ship going down: its back breaks, it settles in the water and rolls over, burnt. */
export interface Sinking {
  /** How far each half has turned up from the break (radians). */
  bend: number;
  /** How far it has settled (cells). */
  drop: number;
  roll: number;
  /** How burnt it is, 0 to 1. */
  char: number;
}

/** `size` in cells: a short ship turns up more, or nothing of it would show. */
export function sinking(ms: number, size: number): Sinking {
  const t = clamp(ms / SINK_MS);
  const crack = easeOut((t - 0.12) / 0.4);
  const settle = easeInOut((t - 0.2) / 0.8);
  return {
    bend: (0.27 - 0.026 * size) * crack + 0.05 * bump((t - 0.12) / 0.6),
    drop: 0.06 * crack + (0.09 + 0.035 * size) * settle,
    roll: 0.3 * settle + 0.05 * bump((t - 0.1) / 0.5),
    char: easeOut(t / 0.55),
  };
}

/** Where a shell is at `t` (0 to 1) of its flight, and where it points (its speed). */
export interface Flight {
  from: readonly [number, number, number];
  to: readonly [number, number, number];
  /** How high it climbs over the straight line. */
  high: number;
}

export function flightAt({ from, to, high }: Flight, t: number) {
  const k = clamp(t);
  const at = [0, 1, 2].map((i) => mix(from[i] as number, to[i] as number, k)) as [
    number,
    number,
    number,
  ];
  at[1] += 4 * high * k * (1 - k);
  const speed = [0, 1, 2].map((i) => (to[i] as number) - (from[i] as number)) as [
    number,
    number,
    number,
  ];
  speed[1] += 4 * high * (1 - 2 * k);
  return { at, speed };
}

/** The camera's shake at `ms` after a blow of `power`: dies away within half a second. */
export function shake(ms: number, power: number): [number, number] {
  if (ms < 0 || ms > 600) return [0, 0];
  const k = power * (1 - ms / 600) ** 2;
  return [Math.sin(ms * 0.061) * k, Math.cos(ms * 0.077) * k * 0.7];
}

/** How steeply to look down (radians) so that a square sea fills a `w` by `h` window best. */
export const pitchFor = (w: number, h: number) =>
  Math.asin(clamp((h / Math.max(1, w)) * 0.98, Math.sin(0.96), Math.sin(1.36)));
