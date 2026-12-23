/** The timing curves of everything that moves: `k` goes from 0 to 1. */
export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const ease = (k: number) => 1 - (1 - k) ** 3;
export const smooth = (k: number) => k * k * (3 - 2 * k);
export const hop = (k: number) => 4 * k * (1 - k);

export const DRAW_MS = 300;
export const THROW_MS = 300;
export const TAKE_MS = 420;
export const TIDY_MS = 240;
export const SHUFFLE_MS = 1350;
export const DEAL_GAP = 78;
export const DEAL_FLY = 330;
export const REVEAL_MS = 420;

/** A tile thrown down: quick across the table, high at first, a small bounce as it lands. */
export function throwAt(k: number) {
  const along = ease(clamp(k / 0.8));
  const up = k < 0.8 ? hop(clamp(k / 0.8)) : 0.13 * hop((k - 0.8) / 0.2);
  return { along, up };
}

/** Where a tile of the shuffle is: pushed round the table in two rings against each other. */
export function stirAt(k: number, i: number, n: number, x: number, z: number) {
  const ring = i % 3;
  const way = ring === 1 ? -1 : 1;
  const a = (i / n) * Math.PI * 2 * 5 + way * smooth(k) * (2.6 + ring * 0.5);
  const breath = 1 + 0.13 * Math.sin(k * Math.PI * 3 + i);
  const r = (0.45 + ring * 0.24) * breath;
  const gather = 1 - smooth(clamp((k - 0.78) / 0.22)) * 0.45;
  return {
    x: Math.cos(a) * r * x * gather,
    z: Math.sin(a) * r * z * gather,
    yaw: i * 1.7 + way * k * 5 * Math.sin(i * 2.3),
  };
}
