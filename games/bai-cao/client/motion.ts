/** The curves cards and chips move by, as pure functions of time. */
import { CARD_H, CARD_W } from './layout.js';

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

/** The shortest way round from one turn to another. */
export const turnTo = (from: number, to: number) => {
  const d = (to - from) % (Math.PI * 2);
  return from + (d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d);
};

/** A dealt card: thrown low off the deck, spinning, sliding the last of its way on the felt. */
export const DEAL_MS = 380;
export const DEAL_GAP = 82;
export function dealAt(k: number) {
  return {
    along: 1 - (1 - clamp01(k)) ** 2.6,
    lift: Math.sin(Math.PI * clamp01(k / 0.72)) ** 1.2 * 0.55,
    /** How much of its spin is left. */
    spin: (1 - clamp01(k)) ** 2,
  };
}

/** A card turned over: picked up by its edge, rolled in the air and put down. */
export const FLIP_MS = 430;
export const FLIP_GAP = 90;
export function flipAt(k: number) {
  const t = smooth((clamp01(k) - 0.06) / 0.84);
  return { roll: t, lift: Math.sin(Math.PI * clamp01(k)) ** 0.9 * 0.85, along: smooth(k) };
}

/** A stack of chips pushed over the felt, hopping a little off it. */
export const PUSH_MS = 460;
export const pushAt = (k: number) => ({
  along: smooth(k) * 0.55 + ease(k) * 0.45,
  lift: Math.sin(Math.PI * clamp01(k)) * 0.4,
});

/** Peeling a card up off the table: its near right corner is lifted and rolled back towards the
 * far left one, so what shows first is the side of the face with no number on it. */
export const PEEL_R = 0.2;
export const PEEL_DIR = { x: 0.6, z: 0.8 } as const;
/** How far the lifted corner is from the middle, along the way it is peeled. */
export const PEEL_REACH = (PEEL_DIR.x * CARD_W + PEEL_DIR.z * CARD_H) / 2;
/** Pulled this far (in card widths), the card turns over by itself. */
export const PEEL_FULL = 1.35;

/** Where the fold lies once the corner is pulled back by `pull`: from `PEEL_REACH` (flat) down. */
export const foldAt = (pull: number) =>
  pull <= 0 ? PEEL_REACH : PEEL_REACH - Math.min(pull, (pull + Math.PI * PEEL_R) / 2);

/** The deck riffled between rounds: how far card `i` of the shuffled few is out to its side. */
export const SHUFFLE_MS = 620;
export function shuffleAt(k: number, i: number) {
  const side = i % 2 ? 1 : -1;
  const out = smooth(k / 0.3) * (1 - smooth((k - 0.42 - i * 0.03) / 0.26));
  return { x: side * out * 0.78, lift: out * (0.1 + i * 0.035), tilt: side * out * 0.22 };
}

/** How many chips stand for a bet. */
export const chipsFor = (amount: number) =>
  amount >= 20 ? 4 : amount >= 10 ? 3 : amount > 0 ? 2 : 0;

/** How long the cards of a glow breathe before it stays still, so an idle table draws nothing. */
export const BREATHE_MS = 4400;
export const breathe = (ms: number) =>
  ms >= BREATHE_MS ? 0.75 : 0.75 - Math.cos((ms / 800) * Math.PI) * 0.25;
