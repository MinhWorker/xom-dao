import { z } from 'zod';

export const TICK_RATE = 30;
/** Cells on a side of the board. */
export const SIDE = 4;
export const CELLS = SIDE * SIDE;
/** The tile that wins: 2^11 = 2048. Play goes on after it. */
export const GOAL = 11;
export const FIRST_UNDOS = 3;
export const MAX_UNDOS = 5;
/** Making a tile this high (2^8 = 256), or any higher one, for the first time gives an undo. */
export const UNDO_FROM = 8;

export const Dir = z.enum(['U', 'R', 'D', 'L']);
export type Dir = z.infer<typeof Dir>;

export const Input = z.discriminatedUnion('act', [
  z.object({ act: z.literal('swipe'), dir: Dir }),
  z.object({ act: z.literal('undo') }),
  z.object({ act: z.literal('end') }),
]);
export type Input = z.infer<typeof Input>;

/** The board, row by row: 0 is an empty cell, `n` the tile 2^n. */
export type Board = number[];

/** What an undo brings back. The luck comes back too, so the same swipe gives the same new tile. */
export interface Past {
  board: Board;
  score: number;
  rng: number;
}

export interface State extends Past {
  /** The positions that can still be brought back, oldest first. */
  past: Past[];
  undos: number;
  /** The highest tile of the run; an undo leaves it, so that no tile gives its undo twice. */
  top: number;
  moves: number;
  over: boolean;
}

/** One tile's way in a swipe; two that end on the same cell become one. */
export interface Slide {
  from: number;
  to: number;
  tile: number;
}

export interface Swipe {
  board: Board;
  slides: Slide[];
  /** The cells where two tiles became one. */
  merged: number[];
  gained: number;
  moved: boolean;
}

export type Event =
  | {
      kind: 'swipe';
      dir: Dir;
      slides: Slide[];
      merged: number[];
      gained: number;
      /** The cell of the new tile. */
      born: number;
      /** The highest tile, when this swipe made it for the first time. */
      top: number | null;
    }
  | { kind: 'blocked'; dir: Dir }
  | { kind: 'undo' }
  | { kind: 'stuck' };
