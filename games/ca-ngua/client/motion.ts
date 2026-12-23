/** The curves the horses move by, as pure functions of time: poses on the board's plane. */
import { PACE } from '../server/game/model.js';

/** Where a horse is and how it holds itself. Angles are in radians, `y` is above the board. */
export interface Pose {
  x: number;
  y: number;
  z: number;
  /** Its heading: 0 looks along +x. */
  yaw: number;
  /** Rearing (above 0) or bucking (below 0), about its hind or front hooves. */
  pitch: number;
  /** Tumbling in the air, about its own middle. */
  tumble: number;
  roll: number;
  /** Its height against its own, 1 at rest. */
  squash: number;
  /** Swing of the front and hind legs (forward above 0), nod (up above 0) and shake of the head,
   * and the tail (up below 0). */
  front: number;
  hind: number;
  nod: number;
  shake: number;
  tail: number;
}

export interface Ground {
  x: number;
  z: number;
}

export const clamp01 = (k: number) => Math.min(1, Math.max(0, k));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Fast at first, then slowing to a stop. */
export const ease = (k: number) => 1 - (1 - clamp01(k)) ** 3;
/** Slow at both ends. */
export const smooth = (k: number) => clamp01(k) ** 2 * (3 - 2 * clamp01(k));
/** Rises and falls back over k from 0 to 1; 0 outside. */
export const bump = (k: number) => (k <= 0 || k >= 1 ? 0 : Math.sin(Math.PI * k));
/** The part of `k` between `a` and `b`, from 0 to 1. */
export const part = (k: number, a: number, b: number) => clamp01((k - a) / (b - a));

/** The turn from one heading to another the short way round. */
export function turnTo(from: number, to: number) {
  const d = (to - from) % (Math.PI * 2);
  return from + (d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d);
}

export const headingOf = (from: Ground, to: Ground) => Math.atan2(-(to.z - from.z), to.x - from.x);

export const standing = (at: Ground, yaw: number): Pose => ({
  x: at.x,
  y: 0,
  z: at.z,
  yaw,
  pitch: 0,
  tumble: 0,
  roll: 0,
  squash: 1,
  front: 0,
  hind: 0,
  nod: 0,
  shake: 0,
  tail: 0,
});

/** How a horse gallops: `k` is through one bound, `power` from a trot to a full stretch. */
function bound(pose: Pose, k: number, power: number) {
  const air = Math.sin(Math.PI * k);
  pose.y += 0.4 * power * air;
  pose.pitch += 0.26 * power * Math.cos(Math.PI * k);
  pose.front += power * (1.05 * air - 0.45);
  pose.hind += power * (0.5 - 1.05 * air);
  pose.nod += power * (0.12 - 0.34 * air);
  pose.tail -= power * (0.55 + 0.3 * air);
  pose.squash *= 1 - 0.1 * power * (1 - air) ** 4;
}

/**
 * Running over `path` (the square it stands on first, then each one it passes), one bound a
 * square, `ms` since it set off. It turns into each corner as it takes off.
 */
export function runAt(path: readonly Ground[], yaw: number, ms: number): Pose {
  const steps = path.length - 1;
  const t = Math.min(steps, Math.max(0, ms / PACE.step));
  const i = Math.min(steps - 1, Math.floor(t));
  const k = t - i;
  const [a, b] = [path[i] as Ground, path[i + 1] as Ground];
  const before = i ? headingOf(path[i - 1] as Ground, a) : yaw;
  const pose = standing(
    { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k) },
    lerp(before, turnTo(before, headingOf(a, b)), smooth(k / 0.6)),
  );
  if (t < steps) bound(pose, k, i === 0 ? 0.85 : 1);
  return pose;
}

/** Coming to a stand after a run or a leap, turning to `yaw`: it digs in and tosses its head. */
export function standAt(at: Ground, from: number, yaw: number, k: number): Pose {
  const pose = standing(at, lerp(from, turnTo(from, yaw), smooth(k)));
  const left = (1 - clamp01(k)) ** 2;
  pose.squash = 1 - 0.16 * bump(k * 1.4);
  pose.front = 0.4 * left;
  pose.hind = 0.35 * left;
  pose.nod = 0.3 * bump(k);
  pose.tail = -0.5 * left;
  return pose;
}

/** A leap from one place to another, `high` at its top. */
export function leapAt(from: Ground, to: Ground, yaw: number, k: number, high: number): Pose {
  const crouch = part(k, 0, 0.2);
  const u = part(k, 0.2, 1);
  const pose = standing(
    { x: lerp(from.x, to.x, u), z: lerp(from.z, to.z, u) },
    lerp(yaw, turnTo(yaw, headingOf(from, to)), smooth(k / 0.3)),
  );
  pose.squash = 1 - 0.24 * bump(crouch) * (u ? 0 : 1);
  pose.y = high * 4 * u * (1 - u);
  const air = bump(u);
  pose.pitch = u ? 0.55 * Math.cos(Math.PI * u) * Math.min(1, u * 6) * Math.min(1, (1 - u) * 6) : 0;
  pose.front = 1.05 * air;
  pose.hind = -1.1 * air;
  pose.nod = -0.2 * air;
  pose.tail = -0.9 * air;
  return pose;
}

/** When, in a kick, the hooves strike, and when the kicker sets off for the square it has won. */
export const STRIKE_MS = 330;
const AWAY_MS = 520;
/** When the kicked horse is back in its stable. */
export const HOME_MS = 1180;

/** The kicker: from `at` beside the other, it turns its back, bucks, and takes `to` for itself. */
export function kickerAt(at: Ground, to: Ground, ms: number): Pose {
  const ahead = headingOf(at, to);
  const turned = smooth(part(ms, 0, 210)) - smooth(part(ms, AWAY_MS - 120, AWAY_MS + 90));
  const k = part(ms, AWAY_MS, AWAY_MS + 260);
  const pose = standing(
    { x: lerp(at.x, to.x, smooth(k)), z: lerp(at.z, to.z, smooth(k)) },
    ahead + Math.PI * turned,
  );
  // It gathers itself, then both hind legs lash out behind.
  const wind = bump(part(ms, 60, STRIKE_MS - 40));
  const lash = part(ms, STRIKE_MS - 70, STRIKE_MS) * (1 - smooth(part(ms, STRIKE_MS + 90, 540)));
  pose.squash = 1 - 0.14 * wind;
  pose.pitch = -0.62 * lash + 0.12 * wind;
  pose.hind = 0.4 * wind - 1.5 * lash;
  pose.front = 0.35 * lash;
  pose.nod = -0.3 * lash;
  pose.tail = -0.9 * lash - 0.3 * wind;
  if (k > 0 && k < 1) bound(pose, k, 0.9);
  return pose;
}

/** The kicked horse, `ms` after the hooves struck: flung high over the board, tumbling, into its
 * stable, where it bounces once and shakes its head. */
export function kickedAt(from: Ground, home: Ground, yaw: number, back: number, ms: number): Pose {
  const flight = HOME_MS - STRIKE_MS;
  const u = part(ms, 0, flight);
  const pose = standing(
    { x: lerp(from.x, home.x, u ** 0.85), z: lerp(from.z, home.z, u ** 0.85) },
    lerp(yaw, turnTo(yaw, back), smooth(u)),
  );
  if (u < 1) {
    const far = Math.hypot(home.x - from.x, home.z - from.z);
    pose.y = (2 + far * 0.13) * 4 * u * (1 - u);
    pose.tumble = Math.PI * 4 * (0.25 * u + 0.75 * smooth(u));
    pose.roll = Math.PI * 2 * smooth(u);
    const flail = Math.min(1, u * 8) * Math.min(1, (1 - u) * 8);
    pose.front = 0.9 * flail * Math.sin(u * 40);
    pose.hind = 0.9 * flail * Math.cos(u * 36);
    pose.tail = -0.8 * flail;
    return pose;
  }
  const rest = part(ms, flight, flight + 480);
  pose.y = 0.32 * bump(part(rest, 0.08, 0.5));
  pose.squash = 1 - 0.34 * bump(part(rest, 0, 0.16)) - 0.12 * bump(part(rest, 0.46, 0.66));
  pose.shake = 0.5 * Math.sin(rest * 24) * (1 - rest) * part(rest, 0.4, 0.6);
  pose.nod = -0.35 * bump(part(rest, 0.2, 1));
  return pose;
}

/** Rearing on its hind legs and pawing the air. */
export function rearAt(pose: Pose, k: number, power = 1): Pose {
  const up = smooth(part(k, 0, 0.28)) * (1 - smooth(part(k, 0.68, 0.9)));
  pose.pitch += 0.85 * power * up;
  pose.hind -= 0.8 * power * up;
  pose.front += power * up * (0.55 + 0.5 * Math.sin(k * 26));
  pose.nod += 0.2 * power * up;
  pose.tail -= 0.5 * power * up;
  pose.squash *= 1 - 0.14 * bump(part(k, 0.86, 1));
  return pose;
}

/** A horse that may go gets restless: every `NUDGE_EVERY` ms, for `NUDGE_MS`, it prances. */
export const NUDGE_EVERY = 2400;
export const NUDGE_MS = 760;
export function prance(pose: Pose, k: number): Pose {
  const on = bump(k);
  const stamp = Math.sin(k * Math.PI * 4);
  pose.y += 0.12 * Math.abs(stamp) * on;
  pose.pitch += 0.16 * on;
  pose.front += 0.7 * Math.max(0, stamp) * on;
  pose.hind -= 0.16 * on;
  pose.nod += 0.28 * Math.sin(k * Math.PI * 4 + 0.8) * on;
  pose.tail -= 0.6 * on;
  return pose;
}

/** Nothing to do with the roll: the head goes down and from side to side. */
export function sulk(pose: Pose, k: number): Pose {
  const on = bump(k);
  pose.nod -= 0.4 * on;
  pose.shake += 0.55 * Math.sin(k * Math.PI * 5) * on;
  return pose;
}

/** Trembling, about to be kicked. */
export function tremble(pose: Pose, k: number): Pose {
  const on = bump(k);
  pose.roll += 0.07 * Math.sin(k * 70) * on;
  pose.nod -= 0.22 * on;
  pose.tail += 0.3 * on;
  return pose;
}

/** Set out at the start: each horse drops onto its place from above, one after another. */
export const DROP_MS = 460;
export function dropAt(pose: Pose, k: number): Pose {
  const u = part(k, 0, 0.62);
  pose.y += 5.5 * (1 - u * u);
  pose.y += 0.3 * bump(part(k, 0.62, 0.92));
  pose.squash *= 1 - 0.26 * bump(part(k, 0.6, 0.78));
  pose.front += 0.5 * (1 - u);
  pose.hind -= 0.5 * (1 - u);
  return pose;
}
