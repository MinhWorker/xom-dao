/** The curves bowls and dice move by, as pure functions of time. */
export const clamp01 = (k: number) => Math.min(1, Math.max(0, k));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Fast at first, then slowing to a stop. */
export const ease = (k: number) => 1 - (1 - clamp01(k)) ** 3;
/** Slow at both ends. */
export const smooth = (k: number) => clamp01(k) ** 2 * (3 - 2 * clamp01(k));
/** Overshoots a little before it settles. */
export const backOut = (k: number) => {
  const u = clamp01(k) - 1;
  return 1 + 2.7 * u ** 3 + 1.7 * u ** 2;
};

/** Where in the shake the bowl comes down for the last time. */
export const SLAM = 0.8;
/** How often it is swung from side to side before that. */
const SWINGS = 5;

/** A bowl brought over its dice, shaken and slammed down: `come` is how far it has arrived. */
export function shakeAt(k: number) {
  const come = smooth(k / 0.16);
  const held = clamp01((k - 0.12) / (SLAM - 0.12));
  const strength = Math.sin(Math.PI * Math.min(1, held * 1.15)) ** 0.6 * (held < 0.87 ? 1 : 0);
  const swing = Math.sin(held * SWINGS * Math.PI * 2);
  const drop = smooth((k - SLAM + 0.07) / 0.07);
  const after = clamp01((k - SLAM) / (1 - SLAM));
  return {
    come,
    side: swing * strength * 0.42,
    tilt: swing * strength * 0.26,
    lift: (0.55 + Math.abs(swing) * 0.16 * strength) * come * (1 - drop),
    /** The clay's little jump once it is down. */
    squash: k > SLAM ? Math.sin(after * Math.PI * 3) * (1 - after) ** 2 * 0.07 : 0,
  };
}

/** A bowl taken off its dice: tipped back, then carried away. */
export function openAt(k: number) {
  return {
    tilt: smooth(k / 0.45) * 0.7,
    lift: Math.sin((Math.PI / 2) * clamp01(k / 0.5)) * 1.25,
    away: smooth((k - 0.22) / 0.78),
  };
}

/** A counted die's hop: up, a turn in the air and down. */
export const hopAt = (k: number) => ({
  lift: Math.sin(Math.PI * clamp01(k)) * 0.95,
  grow: 1 + Math.sin(Math.PI * clamp01(k)) * 0.22,
});

/** A lost die: it jumps, then is flicked off over the edge. */
export function loseAt(k: number) {
  const gone = clamp01((k - 0.3) / 0.7);
  return {
    lift: Math.sin(Math.PI * clamp01(k / 0.3)) * 0.5 + Math.sin(Math.PI * gone * 0.8) * 2.6,
    along: gone ** 1.35,
    spin: gone * 15,
    shake: k < 0.3 ? Math.sin(k * 90) * 0.1 : 0,
  };
}

/** The shaking of the picture after a blow, dying out over `SHAKE_MS`. */
export const SHAKE_MS = 420;
export const shakeOf = (ms: number) =>
  ms >= SHAKE_MS ? 0 : Math.sin(ms * 0.075) * (1 - ms / SHAKE_MS) ** 2;
