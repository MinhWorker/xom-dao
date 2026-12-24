/** The ways and curves things move by: pure, in seconds and cells. */
import type { Spot } from './layout.js';

export const clamp = (n: number, least = 0, most = 1) => Math.max(least, Math.min(most, n));
export const smooth = (t: number) => {
  const k = clamp(t);
  return k * k * (3 - 2 * k);
};
/** Up and down again: 0 at both ends of `t` in 0..1, 1 in the middle. */
export const arch = (t: number) => (t <= 0 || t >= 1 ? 0 : 4 * t * (1 - t));
/** The shorter way round from one angle to another. */
export const turnTo = (from: number, to: number) => {
  const d = (to - from) % (Math.PI * 2);
  return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d;
};

/** Cells a second, and a second. */
export const SPEED = 15;
export const PUSH = 46;

/** How long `far` cells take from standing still, and how far one has come after `t`. */
export const timeFor = (far: number) => {
  const run = SPEED ** 2 / (2 * PUSH);
  return far < run ? Math.sqrt((2 * far) / PUSH) : SPEED / PUSH + (far - run) / SPEED;
};
export const farAfter = (t: number, far: number) => {
  const up = SPEED / PUSH;
  const s = t <= 0 ? 0 : t < up ? (PUSH * t * t) / 2 : (SPEED * up) / 2 + (t - up) * SPEED;
  return Math.min(far, s);
};

/** A line through some points with its corners rounded, walked by distance. */
export class Way {
  private readonly spots: Spot[] = [];
  private readonly far: number[] = [0];
  readonly length: number;

  constructor(points: readonly Spot[], round = 0.55) {
    const at = points.filter((p, i) => {
      const o = points[i - 1];
      return !o || Math.hypot(p.x - o.x, p.z - o.z) > 0.001;
    });
    at.forEach((p, i) => {
      const [a, b] = [at[i - 1], at[i + 1]];
      if (!a || !b) {
        this.spots.push(p);
        return;
      }
      const [la, lb] = [Math.hypot(p.x - a.x, p.z - a.z), Math.hypot(b.x - p.x, b.z - p.z)];
      const r = Math.min(round, la / 2, lb / 2);
      const from = { x: p.x + ((a.x - p.x) / la) * r, z: p.z + ((a.z - p.z) / la) * r };
      const to = { x: p.x + ((b.x - p.x) / lb) * r, z: p.z + ((b.z - p.z) / lb) * r };
      for (let n = 0; n <= 8; n++) {
        const t = n / 8;
        const [u, v, w] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
        this.spots.push({
          x: from.x * u + p.x * v + to.x * w,
          z: from.z * u + p.z * v + to.z * w,
        });
      }
    });
    for (let i = 1; i < this.spots.length; i++) {
      const [a, b] = [this.spots[i - 1] as Spot, this.spots[i] as Spot];
      this.far.push((this.far[i - 1] as number) + Math.hypot(b.x - a.x, b.z - a.z));
    }
    this.length = this.far.at(-1) ?? 0;
  }

  at(s: number): Spot {
    const { spots, far } = this;
    let i = 1;
    while (i < spots.length - 1 && (far[i] as number) < s) i++;
    const [a, b] = [spots[i - 1] as Spot, spots[i] ?? (spots[i - 1] as Spot)];
    const [fa, fb] = [far[i - 1] ?? 0, far[i] ?? 0];
    const t = fb > fa ? clamp((s - fa) / (fb - fa)) : 0;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
  }

  /** Which way it goes at `s`: an angle about the upright, 0 being to the right. */
  heading(s: number): number {
    const a = this.at(clamp(s - 0.22, 0, this.length));
    const b = this.at(clamp(s + 0.22, 0, this.length));
    return Math.atan2(a.z - b.z, b.x - a.x);
  }
}
