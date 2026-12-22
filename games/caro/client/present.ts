import { at, points } from '../server/game/board.js';
import type { State } from '../server/game/model.js';

type Played = Pick<State, 'players' | 'board'>;

/** Whether `next` is the same Match as `shown`, at the same mark or later. */
export const continues = (shown: Played, next: Played) =>
  shown.players.every((id, i) => id === next.players[i]) &&
  points(shown.board).every((p) => {
    const mark = at(shown.board, p);
    return !mark || at(next.board, p) === mark;
  });
