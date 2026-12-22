import { describe, expect, it } from 'vitest';
import { BLACK, EMPTY, KOMI, SIZE, type State, WHITE } from '../server/game/model.js';
import { opening } from './demo.js';
import {
  changes,
  countedBy,
  inLid,
  KOMI_MS,
  koPoint,
  owners,
  sweepAt,
  sweepMs,
  threatened,
  tryPlay,
} from './present.js';

const at = (x: number, y: number) => y * SIZE + x;

/** Plays stones in turn from an empty board. */
function played(...points: [number, number][]): State {
  let state = opening(['b', 'w'], { b: 0, w: 0 });
  for (const [x, y] of points) {
    const next = tryPlay(state, at(x, y));
    if ('error' in next) throw new Error(next.error);
    state = next;
  }
  return state;
}

/** A ko: Black has just taken at (2, 1). */
const ko = () => played([1, 0], [2, 0], [0, 1], [3, 1], [1, 2], [2, 2], [9, 9], [1, 1], [2, 1]);

describe('tryPlay', () => {
  it('places a stone, takes what has no liberty and passes the turn', () => {
    const before = played([1, 0], [0, 0], [5, 5], [9, 9]);
    const after = tryPlay(before, at(0, 1));
    if ('error' in after) throw new Error(after.error);
    expect(changes(before.board, after.board)).toEqual({ placed: at(0, 1), taken: [at(0, 0)] });
    expect(after.captures.b).toBe(1);
    expect(after.turn).toBe('w');
    expect(after.last).toEqual({ x: 0, y: 1, stone: BLACK, captured: 1 });
  });

  it('says why a point is not allowed', () => {
    expect(tryPlay(played([3, 3]), at(3, 3))).toHaveProperty('error');
    expect(tryPlay(played([1, 0], [9, 9], [0, 1]), at(0, 0))).toHaveProperty('error');
    expect(tryPlay(ko(), at(1, 1))).toHaveProperty('error');
  });
});

describe('koPoint', () => {
  it('is where the stone was just taken, until another move', () => {
    const state = ko();
    expect(koPoint(state)).toBe(at(1, 1));
    const elsewhere = tryPlay(state, at(15, 15));
    expect(koPoint(elsewhere as State)).toBeNull();
  });

  it('is nothing when taking back is no repeat', () => {
    expect(koPoint(played([1, 0], [0, 0], [0, 1]))).toBeNull();
  });
});

it('threatened gives the stones left with one liberty by the last move', () => {
  expect(threatened(played([0, 0], [1, 0]))).toEqual([at(0, 0)]);
  expect(threatened(played([3, 3], [4, 3]))).toEqual([]);
});

describe('the final count', () => {
  // Black walls off the first column, with a dead white stone inside.
  const board = new Array(SIZE * SIZE).fill(EMPTY);
  for (let y = 0; y < SIZE; y++) {
    board[at(1, y)] = BLACK;
    board[at(2, y)] = WHITE;
  }
  board[at(0, 4)] = WHITE;
  const state: State = {
    ...opening(['b', 'w'], {}),
    board,
    captures: { b: 3, w: 2 },
    phase: 'over',
    ending: 'count',
    winner: 'w',
    dead: [at(0, 4)],
  };

  it('gives each point to who surrounds it, the dead included', () => {
    const land = owners(state);
    expect(land.get(at(0, 4))).toBe(BLACK);
    expect(land.get(at(10, 10))).toBe(WHITE);
    expect(owners({ ...state, ending: 'resign' }).size).toBe(0);
  });

  it('puts the dead in the lid of the side that took them', () => {
    expect(inLid(state, BLACK)).toBe(4);
    expect(inLid(state, WHITE)).toBe(2);
    expect(inLid({ ...state, phase: 'score' }, BLACK)).toBe(3);
  });

  it('grows from nothing to the whole, the komi last', () => {
    expect(countedBy(state, -1)).toEqual({ black: 0, white: 0 });
    const bare = countedBy(state, sweepMs(SIZE));
    expect(sweepAt(SIZE, SIZE * SIZE - 1)).toBe(sweepMs(SIZE));
    expect(bare).toEqual({ black: SIZE * 2, white: SIZE * 17 });
    expect(countedBy(state, sweepMs(SIZE) + KOMI_MS)).toMatchObject({
      black: SIZE * 2,
      white: SIZE * 17 + KOMI,
    });
  });
});
