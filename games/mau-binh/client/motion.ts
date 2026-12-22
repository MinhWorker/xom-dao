/** The curves the cards move by, as pure functions of time. */

export const clamp01 = (k: number) => Math.min(1, Math.max(0, k));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Fast at first, then slowing to a stop. */
export const ease = (k: number) => 1 - (1 - clamp01(k)) ** 3;
/** Slow at both ends. */
export const smooth = (k: number) => clamp01(k) ** 2 * (3 - 2 * clamp01(k));
/** Overshoots a little before it settles. */
export const backOut = (k: number) => {
  const u = clamp01(k) - 1;
  return 1 + 2.2 * u ** 3 + 1.2 * u ** 2;
};
/** Up and down again: 0 at both ends, 1 in the middle. */
export const hop = (k: number) => Math.sin(Math.PI * clamp01(k));

/** The shortest way round from one turn to another. */
export const turnTo = (from: number, to: number) => {
  const d = (to - from) % (Math.PI * 2);
  return from + (d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d);
};

/** A dealt card: thrown low off the deck, spinning, sliding the last of its way on the mat. */
export const DEAL_MS = 340;
export const DEAL_GAP = 19;
export function dealAt(k: number) {
  return {
    along: 1 - (1 - clamp01(k)) ** 2.6,
    lift: hop(k / 0.72) ** 1.2 * 0.7,
    /** How much of its spin is left. */
    spin: (1 - clamp01(k)) ** 2,
  };
}

/** A card turned over: picked up by its edge, bent as it rolls in the air, and put down. */
export const FLIP_MS = 360;
export const FLIP_GAP = 42;
export function flipAt(k: number) {
  const roll = smooth((clamp01(k) - 0.05) / 0.82);
  return { roll, lift: hop(k) ** 0.8 * 0.72, bend: hop((k - 0.02) / 0.8) * 0.16 };
}

/** A card going from one place to another over the rest. */
export const glideAt = (k: number) => ({ along: smooth(k) * 0.4 + ease(k) * 0.6, lift: hop(k) });

/** The cards of someone who lost all three chi: knocked up, then left lying askew. `i` tells one
 * card from another. */
export function knockedAt(k: number, i: number) {
  const side = Math.sin(i * 12.9898) * 43758.5453;
  const luck = (side - Math.floor(side)) * 2 - 1;
  return {
    yaw: luck * 0.24 * backOut(k),
    x: luck * 0.07 * ease(k),
    z: Math.abs(luck) * 0.08 * ease(k),
    lift: hop(k) * (0.25 + Math.abs(luck) * 0.5),
  };
}

/** The deck riffled between rounds: how far card `i` of it is out to its side. */
export const SHUFFLE_MS = 420;
export function shuffleAt(k: number, i: number) {
  const side = i % 2 ? 1 : -1;
  const out = smooth(k / 0.3) * (1 - smooth((k - 0.42 - i * 0.03) / 0.26));
  return { x: side * out * 0.78, lift: out * (0.1 + i * 0.035), tilt: side * out * 0.22 };
}
