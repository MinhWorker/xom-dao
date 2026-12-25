/** The rules of sowing and capturing, for the referee, the computer and the client alike. */
import {
  type Board,
  type Dir,
  QUAN_SQUARES,
  QUAN_WORTH,
  ROW,
  SQUARES,
  STONES,
  type Taken,
  YOUNG_UNDER,
} from './model.js';

/** One thing that happens in a move, in order; the client plays them one after another. */
export type Step =
  | { kind: 'lift'; at: number; n: number }
  | { kind: 'drop'; at: number }
  | { kind: 'take'; at: number; dan: number; quan: boolean };

/** Why a move ended: two empty squares, a mandarin's square ahead, a young mandarin, a capture. */
export type Stop = 'empty' | 'quan' | 'young' | 'took';

export const startBoard = (): Board => ({
  dan: Array.from({ length: SQUARES }, (_, i) => (isQuan(i) ? 0 : STONES)),
  quan: [...QUAN_SQUARES],
});

export const isQuan = (square: number) => square === QUAN_SQUARES[0] || square === QUAN_SQUARES[1];

export const step = (square: number, dir: Dir) => (square + dir + SQUARES) % SQUARES;

/** The five squares of a side. */
export const rowOf = (side: 0 | 1) => Array.from({ length: ROW }, (_, i) => side * 6 + i);

const isEmpty = ({ dan, quan }: Board, square: number) =>
  dan[square] === 0 && !quan.includes(square);

export const rowEmpty = (board: Board, side: 0 | 1) => {
  for (let i = 0; i < ROW; i++) if (board.dan[side * 6 + i]) return false;
  return true;
};

/** Both mandarins' squares are bare: the Match is over. */
export const cleared = (board: Board) => QUAN_SQUARES.every((square) => isEmpty(board, square));

export const pointsOf = ({ dan, quan }: Taken) => dan + quan * QUAN_WORTH;

/**
 * Sows the stones of `from`: one to each square, going on with those of the next square while it
 * has any, then takes what lies beyond an empty square, again and again. `young` lets a young
 * mandarin be taken. Every step goes to `steps` when given.
 */
export function sow(before: Board, from: number, dir: Dir, young: boolean, steps?: Step[]) {
  const board: Board = { dan: before.dan.slice(), quan: before.quan.slice() };
  const { dan } = board;
  const gain: Taken = { dan: 0, quan: 0 };
  let at = from;
  for (;;) {
    let hand = dan[at] as number;
    dan[at] = 0;
    steps?.push({ kind: 'lift', at, n: hand });
    for (; hand > 0; hand--) {
      at = step(at, dir);
      dan[at] = (dan[at] as number) + 1;
      steps?.push({ kind: 'drop', at });
    }
    const next = step(at, dir);
    if (isEmpty(board, next)) break;
    if (isQuan(next)) return { board, gain, stop: 'quan' as Stop };
    at = next;
  }
  let stop: Stop = 'empty';
  for (;;) {
    const gap = step(at, dir);
    const prey = step(gap, dir);
    if (!isEmpty(board, gap) || isEmpty(board, prey)) break;
    const quan = board.quan.includes(prey);
    const stones = dan[prey] as number;
    if (quan && !young && stones < YOUNG_UNDER) {
      if (stop === 'empty') stop = 'young';
      break;
    }
    gain.dan += stones;
    dan[prey] = 0;
    if (quan) {
      gain.quan++;
      board.quan = board.quan.filter((square) => square !== prey);
    }
    steps?.push({ kind: 'take', at: prey, dan: stones, quan });
    stop = 'took';
    at = prey;
  }
  return { board, gain, stop };
}

/** Puts one stone in each square of an empty row before its owner's turn: false if none was needed. */
export function deal(board: Board, side: 0 | 1) {
  if (!rowEmpty(board, side)) return false;
  for (let i = 0; i < ROW; i++) board.dan[side * 6 + i] = 1;
  return true;
}

/** The stones left on a side's row, which go to its owner at the end. */
export const leftOn = (board: Board, side: 0 | 1) =>
  rowOf(side).reduce((sum, square) => sum + (board.dan[square] as number), 0);
