/** The curves the pieces move by, as pure functions of time, and where taken pieces are laid. */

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

/** Where a moving piece is: how far `along` its way, how high, how much it leans into the way
 * it goes, and how far it has turned over (radians). */
export interface Pose {
  along: number;
  lift: number;
  lean: number;
  flip: number;
}

/** How high a picked piece floats. */
export const PICK_LIFT = 0.3;

/** A plain step, `far` squares: lifted off, carried low and set down. */
export const slideMs = (far: number) => 300 + Math.min(260, far * 45);
export function slideAt(k: number, far: number, from = 0): Pose {
  const along = smooth(clamp01((k - 0.08) / 0.8));
  const top = 0.24 + Math.min(0.2, far * 0.03);
  const up = k < 0.25 ? lerp(from, top, ease(k / 0.25)) : top;
  const down = clamp01((k - 0.7) / 0.3) ** 2;
  return {
    along,
    lift: up * (1 - down),
    lean: 0.2 * Math.sin(Math.PI * clamp01(k / 0.92)),
    flip: 0,
  };
}

/** A jump over a piece, `far` squares: a short crouch, a whole turn in the air, a hard landing. */
export const hopMs = (far: number) => 360 + Math.min(200, far * 28);
/** When, in a jump, the piece passes over the one it takes. */
export const HOP_OVER = 0.5;
export function hopAt(k: number, far: number, from = 0): Pose {
  const t = clamp01((k - 0.1) / 0.9);
  const height = 0.95 + Math.min(0.5, far * 0.07);
  return {
    along: lerp(t, smooth(t), 0.5),
    lift: 4 * t * (1 - t) * height + from * (1 - clamp01(k / 0.2)),
    lean: 0,
    flip: smooth(clamp01((t - 0.06) / 0.86)) * Math.PI * 2,
  };
}

/** A taken piece on its way to the tray: knocked up, tumbling, laid flat again. */
export const FLING_MS = 620;
export const flingAt = (k: number): Pose => ({
  along: smooth(k) * 0.6 + ease(k) * 0.4,
  lift: 4 * clamp01(k) * (1 - clamp01(k)) * 1.9,
  lean: 0,
  flip: ease(k) * Math.PI * 4,
});

/** A piece dropped `ms` ago from `height`: falls, bounces twice and lies still. */
export const DROP_MS = 640;
export function dropAt(ms: number, height: number) {
  const t = clamp01(ms / DROP_MS);
  if (t < 0.5) return height * (1 - (t / 0.5) ** 2);
  if (t < 0.8) return height * 0.09 * 4 * ((t - 0.5) / 0.3) * (1 - (t - 0.5) / 0.3);
  return height * 0.02 * 4 * ((t - 0.8) / 0.2) * (1 - (t - 0.8) / 0.2);
}
/** When, in a drop, the piece first touches the board. */
export const DROP_LANDS = 0.5;

/** How soon each piece drops as a Match opens: the far side's rows first, each along the row. */
export const dealDelay = (row: number, col: number) => row * 75 + col * 22;

/** How the board jumps under the pieces round a landing: up and back within `BUMP_MS`. */
export const BUMP_MS = 240;
export const bumpAt = (ms: number, power: number) =>
  ms <= 0 || ms >= BUMP_MS ? 0 : power * Math.sin((Math.PI * ms) / BUMP_MS);

/** The winner's pieces jump in a wave that starts at the near side and comes round again. */
export function cheerAt(ms: number, x: number, z: number) {
  const t = ms - (4 - z) * 70 - Math.abs(x) * 25;
  if (t < 0 || ms > 3000) return 0;
  const beat = (t % 760) / 420;
  return beat >= 1 ? 0 : 4 * beat * (1 - beat) * 0.5 * (1 - ms / 3400);
}

/** Taken pieces lie in stacks of three, four stacks in a tray beside the board, or in front of
 * it and behind it where the screen is tall. */
export type Trays = 'beside' | 'across';
export const TRAY_OUT = 5.35;
const STACK = 3;
export const STACK_GAP = 0.98;

/** Where the `n`-th taken piece lies (`y` in pieces): the near player's tray, or the far one's. */
export function traySpot(n: number, near: boolean, trays: Trays) {
  const stack = Math.floor(n / STACK) % 4;
  const y = n % STACK;
  const run = 0.62 + stack * STACK_GAP;
  const sign = near ? 1 : -1;
  return trays === 'beside'
    ? { x: sign * TRAY_OUT, y, z: sign * (4.18 - run) }
    : { x: sign * (4.18 - run), y, z: sign * TRAY_OUT };
}
