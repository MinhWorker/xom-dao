/** How a stone moves: a track of keys, each reached from the last one in its own way. */

export interface Pose {
  x: number;
  y: number;
  /** Height over the ground, in px. */
  h: number;
  /** 1 on the board. */
  size: number;
}

export interface Key extends Pose {
  t: number;
  /** `glide` eases there, `fall` drops and bounces once, `fly` goes over in an arc of `arc` px. */
  by: 'glide' | 'fall' | 'fly';
  arc?: number;
}

const ease = (p: number) => p * p * (3 - 2 * p);
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

/** Falling from 1 to 0 with one small bounce. */
export function drop(p: number) {
  if (p < 0.62) return 1 - (p / 0.62) ** 2;
  const q = (p - 0.62) / 0.38;
  return 0.16 * 4 * q * (1 - q);
}

/** The pose at time `t` on a track, whose first key is where it starts. */
export function poseAt(track: readonly Key[], t: number): Pose {
  let from = track[0] as Key;
  for (const key of track) {
    if (key.t > t) {
      const p = Math.min(1, Math.max(0, (t - from.t) / (key.t - from.t)));
      const e = ease(p);
      const pose = {
        x: mix(from.x, key.x, e),
        y: mix(from.y, key.y, e),
        size: mix(from.size, key.size, e),
      };
      if (key.by === 'fall') {
        const slide = Math.min(1, p / 0.62);
        return {
          x: mix(from.x, key.x, slide),
          y: mix(from.y, key.y, slide),
          size: pose.size,
          h: key.h + (from.h - key.h) * drop(p),
        };
      }
      const over = key.by === 'fly' ? (key.arc ?? 0) * 4 * p * (1 - p) : 0;
      return { ...pose, h: mix(from.h, key.h, e) + over };
    }
    from = key;
  }
  return from;
}

export const endOf = (track: readonly Key[]) => (track[track.length - 1] as Key).t;
