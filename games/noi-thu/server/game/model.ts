import { z } from 'zod';

export const TICK_RATE = 30;

/** What a cell holds when it holds no tile; a tile is its number, from 0. */
export const WATER = -1;
/** A mooring pole: always in the way. */
export const POLE = -2;
/** Water hyacinth: in the way until a pair beside it leaves. */
export const WEED = -3;

/** What a tile carries besides its animal. */
export const MARK = { none: 0, sun: 1, horn: 2 } as const;
export type Mark = (typeof MARK)[keyof typeof MARK];

/** How many animals the client can draw. */
export const ANIMALS = 24;

/** The most cells across and down a level has. */
export const MOST_W = 14;
export const MOST_H = 8;

export const HINTS = 3;
export const MIXES = 2;
/** This many unfinished levels are open at once, so that a hard one stops nobody. */
export const OPEN = 3;

/** The clock stands still this long at the start, while the boats row in. */
export const LEAD = 1.4 * TICK_RATE;
/** What a pair with a sun gives back. */
export const SUN = 10 * TICK_RATE;
/** Every this many pairs in a row, a tile gets a horn that calls all animals of its kind. */
export const HORN_EVERY = 5;
/** Above these shares of the time left, a finished level gives 3 and 2 stars. */
export const STAR_AT = [0.5, 0.25] as const;

export const PAIR_COINS = 10;
export const COMBO_COINS = 2;
export const MOST_COMBO = 15;
export const SECOND_COINS = 5;

export type Phase = 'play' | 'won' | 'lost';

export interface State {
  rng: number;
  level: number;
  phase: Phase;
  /** By cell, row after row: a tile's number, or `WATER`, `POLE`, `WEED`. */
  cells: number[];
  /** By tile: its animal, what it carries, and whether a hat hides it (1). */
  kinds: number[];
  marks: Mark[];
  hats: (0 | 1)[];
  /** Ticks until the market closes, and before the clock starts. */
  left: number;
  lead: number;
  /** Pairs in a row, and the ticks left to go on with it. */
  combo: number;
  comboLeft: number;
  /** Coins made in this level so far. */
  purse: number;
  hints: number;
  mixes: number;
  /** The pair a hint shows, until the next pair leaves. */
  tip: [number, number] | null;
  /** Which of the level's currents flows, and the pairs until the next one does. */
  flow: number;
  turnIn: number;
  /** By level: the best stars (0 when not finished yet) and coins. */
  stars: number[];
  coins: number[];
}

const cell = z
  .int()
  .min(0)
  .max(MOST_W * MOST_H - 1);

export const Input = z.discriminatedUnion('act', [
  z.object({ act: z.literal('open'), level: z.int().min(0).max(999) }),
  z.object({ act: z.literal('pair'), a: cell, b: cell }),
  z.object({ act: z.literal('hint') }),
  z.object({ act: z.literal('mix') }),
]);
export type Input = z.infer<typeof Input>;

export type Point = [x: number, y: number];

export type Event =
  | { kind: 'open' }
  /** Tiles `a` and `b` left along `path`; `herd` are the others a horn called, two by two. */
  | {
      kind: 'pair';
      a: number;
      b: number;
      path: Point[];
      herd: number[];
      coins: number;
      combo: number;
      sun: boolean;
    }
  | { kind: 'weeds'; cells: number[] }
  | { kind: 'hats'; tiles: number[] }
  /** A run of pairs put a horn on `tile`. */
  | { kind: 'horn'; tile: number }
  | { kind: 'turn' }
  | { kind: 'hint'; a: number; b: number }
  /** The animals changed places: by the player, or (`auto`) because no pair was left. */
  | { kind: 'mix'; auto: boolean }
  | { kind: 'won'; stars: number; before: number; bonus: number; coins: number; best: boolean }
  | { kind: 'lost' };
