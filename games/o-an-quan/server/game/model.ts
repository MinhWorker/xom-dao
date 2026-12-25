/**
 * The game's data: what a Match remembers (State) and the Room's options.
 *
 * The board is a ring of 12 squares: 0 to 4 belong to players[0], 5 is a mandarin's square,
 * 6 to 10 belong to players[1] and 11 is the other mandarin's. Seen by players[0] at the bottom,
 * 0 is at the bottom left, so direction 1 goes to the right along the player's own row, and that
 * is as true for players[1] from the other side.
 */
import type { ManifestOptions, PlayerId } from '@xomdao/sdk';
import type manifest from '../../manifest.js';

export const SQUARES = 12;
export const ROW = 5;
/** Stones a square starts with, and stones dealt again to each square of an empty row. */
export const STONES = 5;
export const QUAN_SQUARES = [5, 11] as const;
/** What a mandarin is worth in stones. */
export const QUAN_WORTH = 10;
/** A mandarin with fewer stones than this beside it is young ("quan non"). */
export const YOUNG_UNDER = 5;
/** Turns without a capture that end the Match. */
export const QUIET_LIMIT = 30;

export type Dir = 1 | -1;

export interface Board {
  /** Stones in each square, mandarins not counted. */
  dan: number[];
  /** The squares that still hold their mandarin. */
  quan: number[];
}

/** What a player has taken. `dan` below zero is stones owed to the other player. */
export interface Taken {
  dan: number;
  quan: number;
}

export interface LastMove {
  /** 0 or 1: the place in `players` of who moved. */
  side: 0 | 1;
  square: number;
  dir: Dir;
  /** The row that was empty after the move and got stones again from its owner. */
  dealt: 0 | 1 | null;
  /** How long the client plays the move. */
  ms: number;
}

export type Ending = 'cleared' | 'quiet' | 'resign' | 'leave';

/** One Match of Ô Ăn Quan, the same for every viewer (nothing is hidden). */
export interface State {
  board: Board;
  /** players[0] moves first. */
  players: [PlayerId, PlayerId];
  taken: [Taken, Taken];
  turn: 0 | 1;
  last: LastMove | null;
  turns: number;
  /** Turns since the last capture. */
  quiet: number;
  /** Whether a young mandarin may be taken (the Room's option, for the client). */
  young: boolean;
  phase: 'play' | 'over';
  /** `null` with an ending: a draw. */
  winner: PlayerId | null;
  ending: Ending | null;
}

export type Options = ManifestOptions<typeof manifest>;
export type BotLevel = Options['level'];
