/**
 * The game's data: what a Match remembers (State) and the Room's options.
 *
 * The yard is 9 × 9 plots stored row by row from the top: cell = row * 9 + col. A fence is one
 * number, its `slot`: (row * 8 + col) * 2, plus 1 when it stands upright, where (row, col) is the
 * plot above and left of its middle. A lying fence closes the way between rows `row` and `row + 1`
 * for two columns, an upright one between columns `col` and `col + 1` for two rows.
 */
import type { ManifestOptions, PlayerId } from '@xomdao/sdk';
import type manifest from '../../manifest.js';

export const SIZE = 9;
export const CELLS = SIZE * SIZE;
/** Places a fence's middle can be, in one row. */
export const JOINTS = SIZE - 1;
export const SLOTS = JOINTS * JOINTS * 2;

/** The edge an animal starts from, clockwise from the bottom; its pen is the edge across. */
export type Edge = 0 | 1 | 2 | 3;

/** The edges taken by 2, 3 and 4 players, in seat order. */
export const EDGES: Record<number, readonly Edge[]> = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
/** The fences each player starts with, by how many play. */
export const FENCES: Record<number, number> = { 2: 10, 3: 7, 4: 5 };
/** Turns each player has before the nearest to their pen wins. */
export const TURN_LIMIT = 75;

export interface Runner {
  id: PlayerId;
  edge: Edge;
  cell: number;
  fences: number;
  /** They left: their animal is off the yard and their turns are skipped. */
  left: boolean;
}

export interface Fence {
  slot: number;
  /** The index in `runners` of who built it. */
  by: number;
}

export type Last =
  | { kind: 'step'; by: number; from: number; to: number }
  | { kind: 'fence'; by: number; slot: number }
  | { kind: 'leave'; by: number };

export type Ending = 'home' | 'limit' | 'leave';

/** One Match of Rào Làng, the same for every viewer (nothing is hidden). */
export interface State {
  /** In seat order, which is also the order of turns. */
  runners: Runner[];
  /** The index in `runners` of who is to move. */
  turn: number;
  fences: Fence[];
  last: Last | null;
  plies: number;
  phase: 'play' | 'over';
  /** `null` with an ending: a draw. */
  winner: PlayerId | null;
  ending: Ending | null;
  /** Matches each player won in this Room since the seats last changed, this one included. */
  wins: Record<PlayerId, number>;
}

export type Options = ManifestOptions<typeof manifest>;
export type BotLevel = Options['level'];
