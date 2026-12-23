import { at, points } from '../server/game/board.js';
import type { Point, State } from '../server/game/model.js';

type Played = Pick<State, 'players' | 'board'>;

/** Whether `next` is the same Match as `shown`, at the same mark or later. */
export const continues = (shown: Played, next: Played) =>
  shown.players.every((id, i) => id === next.players[i]) &&
  points(shown.board).every((p) => {
    const mark = at(shown.board, p);
    return !mark || at(next.board, p) === mark;
  });

/** The cells marked in `next` that were free in `shown`. */
export const added = (shown: Pick<State, 'board'>, next: Pick<State, 'board'>): Point[] =>
  points(next.board).filter((p) => at(next.board, p) && !at(shown.board, p));

/** Whether the board of `next` is larger than that of `shown`. */
export const grew = ({ board: a }: Pick<State, 'board'>, { board: b }: Pick<State, 'board'>) =>
  a.cols !== b.cols || a.rows !== b.rows;
