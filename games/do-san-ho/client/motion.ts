/** How things on the reef move, as curves of the seconds since they began. */

const clamp = (t: number) => Math.min(1, Math.max(0, t));
export const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));

/** A wave of opening cells follows the last after this long, a little less each time. */
export const waveAt = (wave: number) => 0.085 * wave ** 0.92;

/** How long a cell takes to open, its corals still growing at the end. */
export const OPENING = 1.35;

/** The bleached crust: swells for a moment, then sinks into the floor. 1 is closed, 0 is gone. */
export function crust(t: number): number {
  if (t <= 0) return 1;
  if (t < 0.07) return 1 + 0.16 * Math.sin((t / 0.07) * (Math.PI / 2));
  return Math.max(0, 1.16 * (1 - smooth((t - 0.07) / 0.2)));
}

/** A coral shooting up and swinging into its height. */
export function grow(t: number): number {
  if (t <= 0) return 0;
  return 1 - Math.exp(-6.2 * t) * Math.cos(13 * t);
}

/** Something put down from above: its height over its place. */
export function drop(t: number): number {
  if (t <= 0) return 1;
  if (t < 0.16) return 1 - (t / 0.16) ** 2;
  if (t < 0.34) return 0.16 * (1 - ((t - 0.25) / 0.09) ** 2);
  return 0;
}

/** Something leaving upwards, faster and faster. */
export const rise = (t: number) => (t <= 0 ? 0 : 3.2 * t * t + 0.5 * t);

/** A shake that dies away. */
export const shiver = (t: number) =>
  t <= 0 || t > 0.5 ? 0 : Math.sin(t * 46) * (1 - t / 0.5) ** 2;
