/** The curves the garden moves by, as pure functions of time. */
import { BLAST_TICKS, FUSE_TICKS } from '../server/game/model.js';
import { TICK_MS } from './sync.js';

export const clamp01 = (k: number) => Math.min(1, Math.max(0, k));

/** Fast at first, then slowing to a stop. */
export const ease = (k: number) => 1 - (1 - clamp01(k)) ** 3;

/** Slow at both ends. */
export const smooth = (k: number) => clamp01(k) ** 2 * (3 - 2 * clamp01(k));

/** Overshoots a little before it settles. */
export const backOut = (k: number) => {
  const u = clamp01(k) - 1;
  return 1 + 2.70158 * u ** 3 + 1.70158 * u ** 2;
};

/** Up and back down again over `k` 0 to 1. */
export const arch = (k: number) => 4 * clamp01(k) * (1 - clamp01(k));

/** A smooth wobble between -1 and 1; `lane` makes independent ones. */
export const wobble = (ms: number, lane: number) =>
  Math.sin(ms * 0.052 + lane * 2.1) * 0.6 + Math.sin(ms * 0.083 + lane * 4.7) * 0.4;

/** How long an explosion hurts and shows (ms). */
export const BLAST_MS = BLAST_TICKS * TICK_MS;
/** How much later (ms) an explosion reaches each cell further from the bomb. */
export const SPREAD_MS = 28;

/**
 * An explosion over a cell `steps` away from the bomb, `age` ms in: its `size` (1 when full), how
 * hot it is (1 white, 0 smoke or mist) and how far it has risen. Whatever the distance it is full
 * while the cell hurts and gone when the explosion ends; `null` before it gets there.
 */
export const flameAt = (age: number, steps: number) => {
  const late = Math.min(steps, 6) * SPREAD_MS;
  if (age < late || age >= BLAST_MS) return null;
  const k = (age - late) / (BLAST_MS - late);
  const dying = clamp01((k - 0.62) / 0.38);
  return {
    size: backOut(k / 0.2) * (1 - 0.72 * dying ** 2),
    heat: 1 - 0.42 * smooth(k / 0.5) - 0.4 * dying,
    rise: 0.34 * dying,
  };
};

/** Share of the fuse left under which a bomb swells and glows. */
const SWELLS = 0.32;
/** Ticks before an explosion at which its cells turn from a warning to an alarm. */
export const ALARM_TICKS = Math.round(FUSE_TICKS * SWELLS);

/**
 * A bomb with `left` of its fuse (1 to 0), `age` ms after it was put down: how wide and tall it is
 * drawn and how much it glows. It drops in with a squash, then throbs faster and faster.
 */
export const bombAt = (left: number, age: number) => {
  const drop = age < 260 ? Math.cos((age / 260) * Math.PI * 1.5) * 0.3 * (1 - age / 260) : 0;
  // The throb's phase only ever grows as the fuse burns, so it speeds up with no jumps.
  const burnt = 1 - clamp01(left);
  const throb = Math.sin(burnt * 14 + burnt ** 3 * 34);
  const swell = clamp01((SWELLS - left) / SWELLS);
  const size = 1 + swell ** 2 * 0.2;
  return {
    wide: size * (1 + drop + throb * 0.05),
    tall: size * (1 - drop - throb * 0.05),
    glow: swell * (0.55 + 0.45 * throb),
  };
};

/** How long the ice of a frost stands (ms). */
export const FROST_MS = 1250;
/** How tall the ice on a cell `steps` from the caster stands, 0 to about 1, `age` ms after the cast. */
export const crystalAt = (age: number, steps: number) => {
  const late = steps * 55;
  if (age < late || age >= FROST_MS) return 0;
  const melting = clamp01((age - FROST_MS * 0.72) / (FROST_MS * 0.28));
  return backOut((age - late) / 210) * (1 - melting ** 2);
};

/** How long a gust shows (ms), longer than the server keeps it. */
export const GUST_MS = 720;

/** How long a knocked out buddy takes to fly up, spin and vanish (ms). */
export const KNOCKOUT_MS = 760;

/** A knocked out buddy `age` ms after the last hit: `lift` off the grass, `turn`s made and `size`. */
export const knockoutAt = (age: number) => {
  const k = clamp01(age / KNOCKOUT_MS);
  return { lift: arch(k) * 1.35, turn: ease(k) * 2, size: 1 - smooth((k - 0.7) / 0.3) };
};

/** How long the crates take to drop into the garden as a fight opens (ms). */
export const DROP_MS = 1200;
/** How high the crates drop from: low enough to stay under the camera. */
const DROP = 2.6;

/** A crate's height over its place `age` ms into the opening; those with a larger `order` (0 to 1) wait. */
export const crateDropAt = (age: number, order: number) => {
  const k = clamp01((age - order * (DROP_MS - 420)) / 420);
  if (k < 0.7) return DROP * (1 - (k / 0.7) ** 2);
  return 0.16 * arch((k - 0.7) / 0.3);
};

/** Ticks a stone of a ring is seen falling before it lands. */
export const STONE_TICKS = 9;
/** How high a stone is, `left` ticks before its ring lands: 0 once down, `null` before it shows. */
export const stoneDropAt = (left: number) => {
  if (left > STONE_TICKS) return null;
  return left <= 0 ? 0 : 9 * (left / STONE_TICKS) ** 1.6;
};
