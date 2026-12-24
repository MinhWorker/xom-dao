import { z } from 'zod';

/** Lengths are in eggs: every egg is a circle one across, whatever is painted on it. */
export const COLS = 13;
/** Odd rows are pushed half an egg to the right. */
export const WIDTH = COLS + 0.5;
/** From one row's centre to the next. */
export const ROW_H = 0.866;
/** An egg whose centre passes this far below the top of the box ends the run. */
export const LINE_Y = 9.6;
/** Where the gun turns, and how far its muzzle is from there. */
export const GUN = { x: WIDTH / 2, y: 12, barrel: 1.75 };

export const TICK_RATE = 60;
/** How far a shot flies in one tick. */
export const SHOT_STEP = 0.42;
/** A shot sticks when it comes this near an egg: under 1, so it slips through one-egg gaps. */
export const TOUCH = 0.86;
/** The aim, in hundredths of a degree from straight up. */
export const MAX_AIM = 7800;

/** What can be painted on an egg, in the order they join the run. */
export const KINDS = [
  'dua-hau',
  'trung-ga',
  'thanh-long',
  'trung-vit',
  'dua',
  'mang-cut',
  'trung-cut',
  'cam',
] as const;
export type Kind = (typeof KINDS)[number];

/** A sticker on an egg: a firecracker bursts what is around it, a clock holds the box still. */
export const PLAIN = 0;
export const CRACKER = 1;
export const CLOCK = 2;

/** An egg as a number: its kind plus 8 × its sticker; `EMPTY` is no egg. */
export type Cell = number;
export const EMPTY = -1;
export const kindOf = (cell: Cell) => cell & 7;
export const stickerOf = (cell: Cell) => cell >> 3;
export const cellOf = (kind: number, sticker = PLAIN): Cell => kind + 8 * sticker;

export const CLOCK_TICKS = 6 * TICK_RATE;
/** Eggs this near (centre to centre) go with a firecracker. */
export const BLAST = 1.8;
export const MAX_COMBO = 5;

export interface Shot {
  x: number;
  y: number;
  dx: number;
  dy: number;
  kind: number;
}

/** A run. Rows are numbered from the bottom up, so an egg keeps its row as new ones come in on top. */
export interface State {
  /** Names the run: row `n` and the `n`th egg drawn are the same in every run of this seed. */
  seed: number;
  /** Eggs drawn for the gun so far. */
  drawn: number;
  /** The top row as it came in, before any shot. */
  fresh: Cell[];
  /** The eggs, top row first. */
  rows: Cell[][];
  /** The number of the top row. */
  top: number;
  /** Where the top row's centre is, measured down from the top of the box. */
  y: number;
  shot: Shot | null;
  /** In the gun, and next. */
  loaded: number;
  next: number;
  level: number;
  /** Eggs taken down, over the run and since the last level. */
  downed: number;
  toward: number;
  score: number;
  /** Shots in a row that took eggs down. */
  streak: number;
  bestCombo: number;
  /** Ticks the box still holds still. */
  held: number;
  over: boolean;
}

export const Input = z.discriminatedUnion('act', [
  z.object({ act: z.literal('fire'), aim: z.int().min(-MAX_AIM).max(MAX_AIM) }),
  z.object({ act: z.literal('swap') }),
]);
export type Input = z.infer<typeof Input>;

/** An egg's place: the row's number and the column. */
export interface Spot {
  row: number;
  col: number;
}
export interface Egg extends Spot {
  cell: Cell;
}

/** What the client shows and sounds. */
export type Event =
  | { kind: 'fire'; aim: number; egg: number }
  | { kind: 'swap' }
  | { kind: 'bounce'; x: number; y: number }
  | ({ kind: 'land'; x: number; y: number } & Egg)
  | { kind: 'pop'; eggs: Egg[]; points: number; combo: number }
  | { kind: 'blast'; at: Egg }
  | { kind: 'hold' }
  | { kind: 'fall'; eggs: Egg[]; points: number }
  | { kind: 'clear'; points: number }
  | { kind: 'level'; level: number; newKind: number | null }
  | { kind: 'over' };
