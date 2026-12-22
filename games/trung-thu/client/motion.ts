/** The curves the pond moves by, as pure functions of time (ms). */
import { FLY_TICKS, REEL_TICKS } from '../server/game/model.js';
import { TICK_MS } from './sync.js';

export const clamp01 = (k: number) => Math.min(1, Math.max(0, k));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Fast at first, then slowing to a stop. */
export const ease = (k: number) => 1 - (1 - clamp01(k)) ** 3;

/** Slow at both ends. */
export const smooth = (k: number) => clamp01(k) ** 2 * (3 - 2 * clamp01(k));

/** Overshoots a little before it settles. */
export const backOut = (k: number) => {
  const u = clamp01(k) - 1;
  return 1 + 2.70158 * u ** 3 + 1.70158 * u ** 2;
};

/** How far a value eases to its target in `dt` seconds, the same at any frame rate. */
export const follow = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/** A cast from the tap to the float on the water, and a line from the strike to the basket. */
export const FLY_MS = FLY_TICKS * TICK_MS;
export const REEL_MS = REEL_TICKS * TICK_MS;

/** When, in a cast, the rod is furthest back, and when the float leaves it. */
const WOUND_MS = 130;
export const RELEASE_MS = 210;
/** When, in a strike, what is on the hook leaves the water. */
export const BURST_MS = 90;

const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** How the rod is held: `lift` over the horizon (over a right angle leans back) and how much it bends. */
export interface RodPose {
  lift: number;
  bend: number;
}

export function rodAt(
  phase: 'idle' | 'fly' | 'wait' | 'bite' | 'reel',
  age: number,
  loaded: boolean,
): RodPose {
  switch (phase) {
    case 'idle':
      return { lift: rad(58 + Math.sin(age / 900) * 1.5), bend: 0.06 };
    case 'fly': {
      if (age < WOUND_MS) return { lift: lerp(rad(58), rad(128), ease(age / WOUND_MS)), bend: 0 };
      const whip = ease((age - WOUND_MS) / 150);
      const settle = smooth((age - 300) / 280);
      return {
        lift: lerp(lerp(rad(128), rad(16), whip), rad(34), settle),
        bend: Math.sin(clamp01((age - WOUND_MS) / 190) * Math.PI) * -0.45,
      };
    }
    case 'wait':
      return { lift: rad(34 + Math.sin(age / 1100) * 1.2), bend: 0.2 };
    case 'bite':
      return {
        lift: rad(38 + Math.sin(age / 31) * 2.5),
        bend: 0.5 * backOut(age / 160) + Math.sin(age / 43) * 0.09,
      };
    case 'reel': {
      const back = ease(age / 170);
      const down = smooth((age - 420) / 380);
      return {
        lift: lerp(lerp(rad(38), rad(loaded ? 112 : 84), back), rad(58), down),
        bend: (loaded ? 0.75 : 0.22) * Math.sin(clamp01(age / 420) * Math.PI),
      };
    }
  }
}

/** The float in a cast: still on the rod (`null`), or `along` the way to where it lands and how `high`. */
export function castAt(age: number) {
  if (age < RELEASE_MS) return null;
  const along = clamp01((age - RELEASE_MS) / (FLY_MS - RELEASE_MS));
  return { along, high: 4 * along * (1 - along) * 1.15 };
}

/**
 * What a line brings in: `along` the way from the water to the angler and how `high`. A catch
 * bursts out and leaps; an empty float skips over the water and only then rises.
 */
export function reelAt(age: number, loaded: boolean) {
  if (loaded) {
    const k = clamp01((age - BURST_MS) / (REEL_MS - BURST_MS));
    const along = k * 0.35 + smooth(k) * 0.65;
    return { along, high: 4 * k * (1 - k) * 2.1 };
  }
  const k = clamp01(age / REEL_MS);
  return { along: smooth(k), high: k < 0.72 ? Math.abs(Math.sin(k * 16)) * 0.07 : 0 };
}

/** How deep the float sits: it bobs while waiting, dips to a nibble and is dragged under by a bite. */
export function floatAt(phase: 'wait' | 'bite', age: number, nibbling: boolean) {
  if (phase === 'bite') return -0.17 * ease(age / 90) + Math.sin(age / 38) * 0.045;
  const landed = age < 700 ? Math.cos(age / 75) * 0.1 * (1 - age / 700) ** 2 : 0;
  const dip = nibbling ? Math.max(0, Math.sin(age / 105)) ** 3 * 0.09 : 0;
  return Math.sin(age / 420) * 0.016 - landed - dip;
}

/** A hop of `ms`, 0 to 1 and back. */
export const hop = (age: number, ms: number) =>
  age < 0 || age > ms ? 0 : Math.sin((age / ms) * Math.PI);
