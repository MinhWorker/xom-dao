/** The reefs' outlines, each a test of a point from -1 to 1 both ways (`v` goes down). */

const disc = (u: number, v: number, cu: number, cv: number, ru: number, rv = ru) =>
  ((u - cu) / ru) ** 2 + ((v - cv) / rv) ** 2 <= 1;

const hexagon = (u: number, v: number) => Math.abs(u) + Math.abs(v) * 0.5 <= 1.03;

export const SHAPES = {
  block: () => true,
  hexagon,
  /** With a hole in its middle. */
  ring: (u: number, v: number) => hexagon(u, v) && !disc(u, v, 0, 0, 0.32),
  fish: (u: number, v: number) =>
    disc(u, v, -0.25, 0, 0.82, 0.95) || (u > 0.35 && Math.abs(v) < (u - 0.2) * 1.3),
  heart: (u: number, v: number) =>
    disc(u, v, -0.48, -0.5, 0.56, 0.62) ||
    disc(u, v, 0.48, -0.5, 0.56, 0.62) ||
    (v > -0.4 && Math.abs(u) < 1.02 - (v + 0.35) * 0.72),
  /** Two patches with a bridge. */
  isles: (u: number, v: number) =>
    disc(u, v, -0.55, -0.2, 0.52, 0.85) ||
    disc(u, v, 0.55, 0.2, 0.52, 0.85) ||
    (Math.abs(v) < 0.22 && Math.abs(u) < 0.6),
  shell: (u: number, v: number) =>
    (disc(u, v, 0, -0.1, 1.04, 0.95) && v < 0.6) || (v > 0.4 && Math.abs(u) < 0.4),
  wave: (u: number, v: number) => Math.abs(v - 0.42 * Math.sin(u * 3)) < 0.62,
  turtle: (u: number, v: number) =>
    disc(u, v, 0, 0, 0.72, 0.78) ||
    (Math.abs(u) < 0.2 && v < 0) ||
    (Math.abs(Math.abs(u) - 0.8) < 0.24 && Math.abs(Math.abs(v) - 0.62) < 0.2),
  crab: (u: number, v: number) =>
    disc(u, v, 0, 0.25, 0.95, 0.72) || (Math.abs(Math.abs(u) - 0.72) < 0.3 && v < 0),
  boat: (u: number, v: number) =>
    (v > 0.1 && Math.abs(u) < 1.15 - (v - 0.1) * 0.55) ||
    (v <= 0.1 && u > -0.75 + (v + 1) * -0.1 && u < 0.35 + v * 0.45 + 0.2),
  hourglass: (u: number, v: number) => Math.abs(u) < 0.42 + Math.abs(v) * 0.7,
  jelly: (u: number, v: number) =>
    (disc(u, v, 0, -0.15, 1.04, 0.85) && v < 0.15) || (v >= 0.1 && Math.cos(u * 7) > 0),
  star: (u: number, v: number) => {
    const angle = Math.atan2(u, -v);
    const slice = ((angle + Math.PI * 2.2) % (Math.PI * 0.4)) - Math.PI * 0.2;
    return Math.hypot(u, v) < 0.62 + 0.5 * Math.cos(slice * 2.5) ** 2 * 1.1 - 0.05;
  },
  octopus: (u: number, v: number) =>
    disc(u, v, 0, -0.3, 0.72, 0.72) ||
    (v > 0 && Math.abs(Math.abs(u) - 0.35 - v * 0.38) < 0.23) ||
    (v > -0.1 && v < 0.35 && Math.abs(u) < 0.9),
} satisfies Record<string, (u: number, v: number) => boolean>;
