/**
 * The game's data: what a Match remembers (State) and the Room's options.
 *
 * The board is 8 × 8 squares stored row by row from the top as one string: square = row * 8 +
 * col. Pieces stand on the dark squares only ((row + col) odd): `b` a black man, `B` a black
 * king, `w` a white man, `W` a white king, `.` empty. Black moves first, starts on the bottom
 * rows and its men move up.
 */
import type { ManifestOptions, PlayerId } from '@xomdao/sdk';
import type manifest from '../../manifest.js';

export type Side = 'b' | 'w';

export const SIZE = 8;
/** Rows of men each side starts with. */
export const ROWS = 3;
/** Plies without a capture or a man moving that draw the Match (40 moves each). */
export const QUIET_LIMIT = 80;

/** A move: the squares the piece stands on, from where it starts to where it ends, and the
 * squares of the pieces it takes. */
export interface Move {
  path: number[];
  captures: number[];
}

/** The last move, with the letters of the pieces it took and whether it crowned a king. */
export interface LastMove extends Move {
  taken: string[];
  crowned: boolean;
}

export type Ending = 'blocked' | 'repetition' | 'quiet' | 'agreement' | 'resign' | 'leave';

/** One Match of Cờ Đam, the same for every viewer (nothing is hidden). */
export interface State {
  board: string;
  /** players[0] plays Black (moves first), players[1] White. */
  players: [PlayerId, PlayerId];
  turn: PlayerId;
  last: LastMove | null;
  plies: number;
  /** Plies since the last capture or man move. */
  quiet: number;
  /** Keys of the positions since the last capture or man move (repetition). */
  keys: number[];
  /** Who offered a draw that the other player has not answered yet. */
  offer: PlayerId | null;
  phase: 'play' | 'over';
  /** `null` with an ending: a draw. */
  winner: PlayerId | null;
  ending: Ending | null;
  /** Matches each player won in this Room since the seats last changed, this one included. */
  wins: Record<PlayerId, number>;
}

export type Options = ManifestOptions<typeof manifest>;
export type BotLevel = Options['level'];
