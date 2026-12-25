/** The curves things move by. `k` goes from 0 to 1. */

export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const clamp01 = (k: number) => Math.min(1, Math.max(0, k));
export const smooth = (k: number) => {
  const t = clamp01(k);
  return t * t * (3 - 2 * t);
};
export const easeOut = (k: number) => 1 - (1 - clamp01(k)) ** 3;
export const backOut = (k: number) => {
  const t = clamp01(k) - 1;
  return 1 + 2.7 * t * t * t + 1.7 * t * t;
};

/** An animal on its way: how far along, how high, and how stretched (1: as it is). */
export interface Pose {
  along: number;
  lift: number;
  tall: number;
  /** Tipped forward, in radians. */
  tip: number;
}

export const HOP_MS = 380;
/** The part of a hop spent crouching before it, and landing after. */
const CROUCH = 0.16;
const LANDING = 0.78;

/** A step is one hop, a jump over another animal a higher one. */
export const hopMs = (far: number) => HOP_MS + Math.max(0, far - 1) * 150;

export function hopAt(k: number, far: number): Pose {
  const high = 0.42 + Math.max(0, far - 1) * 0.62;
  if (k <= CROUCH) return { along: 0, lift: 0, tall: 1 - 0.2 * smooth(k / CROUCH), tip: 0 };
  if (k >= LANDING) {
    const after = (k - LANDING) / (1 - LANDING);
    return { along: 1, lift: 0, tall: 1 - 0.24 * (1 - after) * Math.cos(after * 5), tip: 0 };
  }
  const air = (k - CROUCH) / (LANDING - CROUCH);
  return {
    along: air,
    lift: 4 * air * (1 - air) * high,
    tall: 1 + 0.14 * Math.sin(air * Math.PI),
    tip: 0.32 * Math.cos(air * Math.PI) * -1,
  };
}

/** Whether the hop has touched the ground again. */
export const landed = (k: number) => k >= LANDING;

export const BUILD_MS = 460;
export const BUILD_HITS = 0.42;

/** A fence is driven into the ground: how high it hangs, and how far it still leans. */
export function buildAt(k: number) {
  if (k < BUILD_HITS) {
    const t = k / BUILD_HITS;
    return { lift: 2.1 * (1 - t * t), lean: 0.22 * (1 - t), sink: 0 };
  }
  const after = (k - BUILD_HITS) / (1 - BUILD_HITS);
  const shake = Math.cos(after * 15) * (1 - after) ** 2;
  return { lift: 0, lean: 0.09 * shake, sink: 0.07 * Math.max(0, shake) };
}

/** Hops for joy, one after another. */
export function cheerAt(ms: number) {
  const t = (ms % 520) / 520;
  return { lift: 4 * t * (1 - t) * 0.55, tall: 1 + 0.16 * Math.sin(t * Math.PI * 2) };
}

/** The shortest turn from one heading to another. */
export function headTo(from: number, to: number) {
  const full = Math.PI * 2;
  const off = (((to - from) % full) + full) % full;
  return from + (off > Math.PI ? off - full : off);
}
