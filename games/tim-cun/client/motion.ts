/** The curves things move by: pure, in seconds and cells. */

/** A step without and with a box in front, and a bump into one that will not move. */
export const STEP = 0.15;
export const PUSH = 0.24;
export const BUMP = 0.26;
/** A barrel's speed in cells a second, and how long it takes to come to rest. */
const ROLL = 8.5;
export const rollTime = (cells: number) => (cells <= 0 ? 0 : cells / ROLL + 0.12);
/** How far a barrel has rolled after `t`: at once at full speed, slower at the end. */
export function rollAt(t: number, cells: number): number {
  const k = clamp(t / rollTime(cells));
  return cells * (k + (k - k * k) * 0.35);
}
/** A box going down in water. */
export const SINK = 0.35;

export const clamp = (n: number, least = 0, most = 1) => Math.max(least, Math.min(most, n));
export const smooth = (t: number) => {
  const k = clamp(t);
  return k * k * (3 - 2 * k);
};
/** Up and down again: 0 at both ends of `t` in 0..1, 1 in the middle. */
export const arch = (t: number) => (t <= 0 || t >= 1 ? 0 : 4 * t * (1 - t));
/** On for the time from 0 to `long`, fading in and out by `edge`. */
export const spell = (t: number, long: number, edge = 0.12) =>
  t < 0 || t > long ? 0 : Math.min(1, smooth(t / edge), smooth((long - t) / edge));

/** The shorter way round from one angle to another. */
export const turnTo = (from: number, to: number) => {
  const d = (to - from) % (Math.PI * 2);
  return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d;
};

/** Something on a spring: it swings past where it should be and settles. */
export class Spring {
  value = 0;
  speed = 0;
  goal = 0;

  constructor(
    private readonly stiff = 260,
    private readonly damp = 14,
  ) {}

  step(dt: number) {
    // Small steps, so that a slow frame does not blow it up.
    for (let left = dt; left > 0; left -= 0.008) {
      const h = Math.min(left, 0.008);
      this.speed += ((this.goal - this.value) * this.stiff - this.speed * this.damp) * h;
      this.value += this.speed * h;
    }
    if (this.still) {
      this.value = this.goal;
      this.speed = 0;
    }
  }

  get still() {
    return Math.abs(this.goal - this.value) < 0.002 && Math.abs(this.speed) < 0.02;
  }

  rest(value = 0) {
    this.value = value;
    this.goal = value;
    this.speed = 0;
  }
}
