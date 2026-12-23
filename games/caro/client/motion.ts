/** How the pens and the paper move: pure curves of time and the path of a pen. */

export const clamp = (t: number) => Math.min(1, Math.max(0, t));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOut = (t: number) => 1 - (1 - clamp(t)) ** 3;
/** Starts and stops gently. */
export const ease = (t: number) => {
  const k = clamp(t);
  return k * k * (3 - 2 * k);
};
/** Rises and falls back; 0 at both ends. */
export const hop = (t: number) => (t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t));

/** How a pen is held. Lengths are in pixels, but `up` is in pen lengths. */
export interface Pose {
  /** The point of the desk under its tip. */
  x: number;
  y: number;
  /** How high the tip is. */
  up: number;
  /** Which way its body points from the tip, seen from above, in radians. */
  turn: number;
  /** How far it leans up from lying flat, in radians. */
  lean: number;
}

/** The nearer way round from the angle `a` to `b`. */
const swing = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export const between = (a: Pose, b: Pose, t: number): Pose => ({
  x: mix(a.x, b.x, t),
  y: mix(a.y, b.y, t),
  up: mix(a.up, b.up, t),
  turn: a.turn + swing(a.turn, b.turn) * t,
  lean: mix(a.lean, b.lean, t),
});

/** One thing a pen does: go to a pose over an arc, or follow a path that it joins in `join` ms. */
export type Step =
  | { ms: number; to: Pose; arc?: number }
  | { ms: number; path: (t: number) => Pose; join: number };

/** A pen in someone's hand: a list of steps from where it is, and a pose at any time. */
export class Hand {
  private steps: { at: number; step: Step }[] = [];
  private free = 0;

  constructor(private pose: Pose) {}

  /** Lies still at `pose`. */
  rest(pose: Pose) {
    this.pose = pose;
    this.steps = [];
  }

  /** Drops what it was doing at `now` and does `steps` instead. */
  move(now: number, steps: readonly Step[]) {
    this.pose = this.at(now);
    this.steps = [];
    this.after(now, steps);
  }

  /** Does `steps` after everything it still has to do. */
  after(now: number, steps: readonly Step[]) {
    if (this.steps.length && !this.busy(now)) {
      this.pose = this.at(now);
      this.steps = [];
    }
    if (!this.steps.length) this.free = now;
    for (const step of steps) {
      this.steps.push({ at: this.free, step });
      this.free += step.ms;
    }
  }

  busy(now: number) {
    return this.steps.length > 0 && now < this.free;
  }

  at(now: number): Pose {
    let pose = this.pose;
    for (const { at, step } of this.steps) {
      if (now <= at) return pose;
      const t = clamp((now - at) / Math.max(1, step.ms));
      if ('to' in step) {
        const next = between(pose, step.to, ease(t));
        if (t < 1) return { ...next, up: next.up + (step.arc ?? 0) * hop(t) };
        pose = step.to;
      } else {
        const next = between(pose, step.path(t), easeOut((now - at) / Math.max(1, step.join)));
        if (t < 1) return next;
        pose = next;
      }
    }
    return pose;
  }
}
